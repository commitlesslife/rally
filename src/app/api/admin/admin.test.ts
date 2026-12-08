import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

// Route handlers read the session via next/headers cookies(); stub it with a jar.
const jar = new Map<string, string>();
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) => (jar.has(name) ? { name, value: jar.get(name)! } : undefined),
  }),
}));

import {
  ADMIN_COOKIE,
  createAdminSessionValue,
  isValidAdminSession,
  verifyAdminPassword,
} from "@/lib/admin-auth";
import { POST as login } from "./login/route";
import { GET as overview } from "./overview/route";
import { POST as createActivity } from "./activities/route";
import { PATCH as patchActivity } from "./activities/[id]/route";
import { PATCH as resolveReport } from "./reports/[id]/route";
import { PATCH as patchCandidates } from "./candidates/route";
import { POST as submitReport } from "@/app/api/catalog/report/route";

const PASSWORD = "correct-horse-battery";
const saved = {
  db: process.env.DATABASE_URL,
  pw: process.env.ADMIN_PASSWORD,
};

beforeAll(() => {
  delete process.env.DATABASE_URL;
  process.env.ADMIN_PASSWORD = PASSWORD;
});
afterAll(() => {
  if (saved.db === undefined) delete process.env.DATABASE_URL;
  else process.env.DATABASE_URL = saved.db;
  if (saved.pw === undefined) delete process.env.ADMIN_PASSWORD;
  else process.env.ADMIN_PASSWORD = saved.pw;
});
beforeEach(() => jar.clear());

const json = (body: unknown, method = "POST") =>
  new Request("http://localhost/api/admin", {
    method,
    headers: { "Content-Type": "application/json", "x-forwarded-for": `10.0.0.${Math.floor(Math.random() * 250)}` },
    body: JSON.stringify(body),
  });

function signIn() {
  jar.set(ADMIN_COOKIE, createAdminSessionValue().value);
}

describe("admin session", () => {
  it("verifies password and signed, expiring session values", () => {
    expect(verifyAdminPassword(PASSWORD)).toBe(true);
    expect(verifyAdminPassword("nope")).toBe(false);

    const { value } = createAdminSessionValue(Date.now());
    expect(isValidAdminSession(value)).toBe(true);
    expect(isValidAdminSession(value.replace(/.$/, value.endsWith("A") ? "B" : "A"))).toBe(false);
    expect(isValidAdminSession(createAdminSessionValue(Date.now() - 13 * 3600_000).value)).toBe(false);
    expect(isValidAdminSession(undefined)).toBe(false);
  });

  it("is fully disabled when ADMIN_PASSWORD is unset or too short", async () => {
    process.env.ADMIN_PASSWORD = "short";
    signIn();
    expect((await overview()).status).toBe(404);
    expect((await login(json({ password: "short" }))).status).toBe(404);
    process.env.ADMIN_PASSWORD = PASSWORD;
  });

  it("in production, needs a separate session secret before admin turns on", async () => {
    const env = process.env as Record<string, string | undefined>;
    const prev = { node: env.NODE_ENV, secret: env.ADMIN_SESSION_SECRET, demo: env.ALLOW_MEMORY_DEMO };
    env.NODE_ENV = "production";
    // No database in tests: allow the demo store, otherwise login (correctly) fails closed with 429.
    env.ALLOW_MEMORY_DEMO = "true";
    try {
      delete env.ADMIN_SESSION_SECRET;
      expect((await login(json({ password: PASSWORD }))).status).toBe(404);
      env.ADMIN_SESSION_SECRET = PASSWORD; // same as the password: not allowed
      expect((await login(json({ password: PASSWORD }))).status).toBe(404);
      env.ADMIN_SESSION_SECRET = "a-separate-long-random-secret";
      expect((await login(json({ password: PASSWORD }))).status).toBe(200);
    } finally {
      env.NODE_ENV = prev.node;
      if (prev.demo === undefined) delete env.ALLOW_MEMORY_DEMO;
      else env.ALLOW_MEMORY_DEMO = prev.demo;
      if (prev.secret === undefined) delete env.ADMIN_SESSION_SECRET;
      else env.ADMIN_SESSION_SECRET = prev.secret;
    }
  });
});

describe("health check", () => {
  it("shows only ok + storage mode publicly, details to signed-in admins", async () => {
    const { GET: health } = await import("@/app/api/health/route");
    const pub = (await (await health()).json()) as Record<string, unknown>;
    expect(pub.ok).toBe(true);
    expect(pub.storageMode).toBe("memory_demo");
    expect(pub).not.toHaveProperty("providers");
    expect(pub).not.toHaveProperty("catalogCount");
    signIn();
    const admin = (await (await health()).json()) as Record<string, unknown>;
    expect(admin).toHaveProperty("providers");
    expect(admin).toHaveProperty("catalogCount");
  });
});

describe("admin API (memory mode)", () => {
  it("bulk candidate review accepts one id or a list, never both or empty", async () => {
    signIn();
    const patch = (body: unknown) => patchCandidates(json(body, "PATCH"));
    expect((await patch({ id: "osm:node/1", ids: ["osm:node/2"], status: "rejected" })).status).toBe(400);
    expect((await patch({ ids: [], status: "rejected" })).status).toBe(400);
    expect((await patch({ status: "rejected" })).status).toBe(400);
    expect((await patch({ ids: Array.from({ length: 101 }, (_, i) => `osm:node/${i}`), status: "rejected" })).status).toBe(400);
    // Valid shapes reach the store (no queue without Postgres, so nothing is found).
    expect((await patch({ ids: ["osm:node/1", "osm:node/2"], status: "rejected" })).status).toBe(404);
  });

  it("rejects unauthenticated requests and bad passwords", async () => {
    expect((await overview()).status).toBe(401);
    expect((await login(json({ password: "wrong-password" }))).status).toBe(401);

    const ok = await login(json({ password: PASSWORD }));
    expect(ok.status).toBe(200);
    const setCookie = ok.headers.get("set-cookie") ?? "";
    expect(setCookie).toContain(`${ADMIN_COOKIE}=`);
    expect(setCookie.toLowerCase()).toContain("httponly");
  });

  it("lists catalog, edits with provenance guardrails, creates and resolves reports", async () => {
    signIn();
    const res = await overview();
    expect(res.status).toBe(200);
    const data = (await res.json()) as {
      overview: { activities: number; demoOnlyActivities: number };
      activities: Array<{ id: string; title: string; officialUrl: string }>;
    };
    expect(data.overview.activities).toBeGreaterThan(0);
    const target = data.activities.find((a) => a.id === "act_kbr_walk")!;
    expect(target).toBeDefined();

    const params = (id: string) => ({ params: Promise.resolve({ id }) });

    // Guardrail: demo_only can never be verified_current (checked against the merged record).
    const bad = await patchActivity(json({ dataStatus: "verified_current" }, "PATCH"), params(target.id));
    expect(bad.status).toBe(400);

    // Guardrail: permitted needs a non-placeholder URL.
    const placeholder = await patchActivity(
      json({ permissionStatus: "permitted" }, "PATCH"),
      params("act_boardgame_session"),
    );
    expect(placeholder.status).toBe(400);

    // Unknown fields are rejected.
    expect((await patchActivity(json({ cityId: "blr" }, "PATCH"), params(target.id))).status).toBe(400);

    const good = await patchActivity(
      json({ title: "KBR Park morning walk", priceMinPaise: 0, priceMaxPaise: 0, priceUnit: "free", markVerified: true }, "PATCH"),
      params(target.id),
    );
    expect(good.status).toBe(200);
    expect((await patchActivity(json({ title: "x".repeat(3) }, "PATCH"), params("act_missing"))).status).toBe(404);

    const created = await createActivity(
      json({
        kind: "place",
        title: "Test lake walk",
        shortSummary: "A test record created from the admin page.",
        categoryId: "outdoors",
        tagIds: ["tag_walks"],
        moodTags: ["chill"],
        avoidConflicts: [],
        localityId: "loc_gachibowli",
        recurringScheduleText: null,
        durationMinutes: 90,
        approxTravelMinutes: 20,
        groupMin: 1,
        groupMax: 10,
        priceMinPaise: 0,
        priceMaxPaise: 0,
        priceUnit: "free",
        mandatoryFeeNote: null,
        ageMin: null,
        ageNote: null,
        indoorOutdoor: "outdoor",
        bookingRequired: false,
        officialUrl: "https://www.openstreetmap.org/",
        permissionStatus: "demo_only",
        dataStatus: "needs_confirmation",
        validUntil: null,
        sourceId: "src_rally_demo_hyd",
        sourceLicense: "Rally curated",
      }),
    );
    expect(created.status).toBe(201);
    const { id: newId } = (await created.json()) as { id: string };

    // Public report → appears in admin queue → resolve.
    const rep = await submitReport(json({ activityId: newId, fieldName: "hours", note: "Closed Mondays" }));
    expect(rep.status).toBe(201);
    const { reportId } = (await rep.json()) as { reportId: string };

    const after = (await (await overview()).json()) as {
      overview: { openReports: number };
      activities: Array<{ id: string; title: string }>;
      reports: Array<{ id: string; activityTitle: string | null; resolvedAt: string | null }>;
    };
    expect(after.activities.find((a) => a.id === target.id)?.title).toBe("KBR Park morning walk");
    expect(after.activities.some((a) => a.id === newId)).toBe(true);
    expect(after.reports.find((r) => r.id === reportId)?.activityTitle).toBe("Test lake walk");
    const openBefore = after.overview.openReports;

    const resolved = await resolveReport(json({ resolutionNote: "Updated hours" }, "PATCH"), params(reportId));
    expect(resolved.status).toBe(200);
    const final = (await (await overview()).json()) as { overview: { openReports: number } };
    expect(final.overview.openReports).toBe(openBefore - 1);
  });
});
