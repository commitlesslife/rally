import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { GET as healthCheck } from "@/app/api/health/route";
import { POST as createPlan } from "./route";
import { GET as getPlan, DELETE as deletePlan, PATCH as patchPlan } from "./[shareToken]/route";
import { POST as joinPlan } from "./[shareToken]/participants/route";
import {
  GET as getMe,
  PATCH as patchMe,
  DELETE as leavePlan,
} from "./[shareToken]/participants/me/route";
import { POST as getRecommendations } from "./[shareToken]/recommendations/route";
import { POST as submitFeedback } from "./[shareToken]/feedback/route";

const originalDatabaseUrl = process.env.DATABASE_URL;

beforeEach(() => {
  delete process.env.DATABASE_URL;
});

afterEach(() => {
  if (originalDatabaseUrl === undefined) {
    delete process.env.DATABASE_URL;
  } else {
    process.env.DATABASE_URL = originalDatabaseUrl;
  }
});

let ipCounter = 0;
function req(url: string, init: { method?: string; body?: unknown; headers?: Record<string, string> } = {}) {
  ipCounter += 1;
  return new Request(`http://localhost${url}`, {
    method: init.method ?? "POST",
    headers: {
      "Content-Type": "application/json",
      "x-real-ip": `10.1.${Math.floor(ipCounter / 250)}.${ipCounter % 250}`,
      ...init.headers,
    },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
  });
}
const params = (shareToken: string) => ({ params: Promise.resolve({ shareToken }) });

const basePlan = {
  cityId: "hyd",
  outingScope: "local",
  originLocalityId: "loc_gachibowli",
  originLabel: "Gachibowli",
  durationMinutes: 180,
  groupSize: 2,
  travelMode: "cab_auto",
  maxTravelMinutes: 45,
  budgetMode: "per_person",
  budgetAmountPaise: 50000,
  transportIncluded: false,
  brokeMode: true,
  hostLabel: "You",
  hostInterests: ["tag_walks", "tag_chai_bakery"],
  hostMood: "chill",
  ageConfirmed: true,
};

async function createTestPlan(overrides: Record<string, unknown> = {}) {
  const res = await createPlan(req("/api/plans", { body: { ...basePlan, ...overrides } }));
  expect(res.status).toBe(201);
  return (await res.json()) as {
    shareToken: string;
    hostToken: string;
    hostParticipantToken: string | null;
  };
}

describe("Plans API seam lifecycle & hardening", () => {
  it("requires 18+ confirmation to create or join a plan", async () => {
    const { ageConfirmed: _omit, ...noAge } = basePlan;
    void _omit;
    expect((await createPlan(req("/api/plans", { body: noAge }))).status).toBe(400);
    expect(
      (await createPlan(req("/api/plans", { body: { ...basePlan, ageConfirmed: false } }))).status,
    ).toBe(400);

    const plan = await createTestPlan({ groupSize: 3 });
    const joinNoAge = await joinPlan(
      req(`/api/plans/${plan.shareToken}/participants`, {
        body: { displayLabel: "Guest", interestTagIds: ["tag_walks"] },
      }),
      params(plan.shareToken),
    );
    expect(joinNoAge.status).toBe(400);
  });

  it("creates a plan, ignores client isHost, enforces groupSize capacity, validates feedback, and deletes by host token", async () => {
    const created = await createTestPlan();
    expect(created.hostParticipantToken).toBeTruthy();

    // Guest attempts to set isHost: true -> server must ignore it and store isHost: false
    const joinRes = await joinPlan(
      req(`/api/plans/${created.shareToken}/participants`, {
        body: {
          displayLabel: "Guest 2",
          isHost: true,
          mood: "curious",
          interestTagIds: ["tag_monuments", "tag_walks"],
          ageConfirmed: true,
        },
      }),
      params(created.shareToken),
    );
    expect(joinRes.status).toBe(201);
    const joinedGuest = (await joinRes.json()) as {
      id: string;
      isHost: boolean;
      participantToken: string;
    };
    expect(joinedGuest.isHost).toBe(false);
    expect(joinedGuest.participantToken).toBeTruthy();

    // Third participant exceeds groupSize=2 -> 409 Conflict
    const fullJoinRes = await joinPlan(
      req(`/api/plans/${created.shareToken}/participants`, {
        body: { displayLabel: "Guest 3", interestTagIds: ["tag_walks"], ageConfirmed: true },
      }),
      params(created.shareToken),
    );
    expect(fullJoinRes.status).toBe(409);

    const vote = (token: string | null, activityId: string, value: string) =>
      submitFeedback(
        req(`/api/plans/${created.shareToken}/feedback`, {
          body: { activityId, value },
          headers: token ? { "x-participant-token": token } : {},
        }),
        params(created.shareToken),
      );

    // Anonymous vote -> 401; forged token -> 403
    expect((await vote(null, "act_durgam_sunset", "like")).status).toBe(401);
    expect((await vote("forged-token", "act_durgam_sunset", "like")).status).toBe(403);

    // Unknown activityId -> 400
    expect((await vote(joinedGuest.participantToken, "act_does_not_exist", "like")).status).toBe(
      400,
    );

    // Valid votes; re-voting replaces rather than stacks
    expect((await vote(joinedGuest.participantToken, "act_durgam_sunset", "like")).status).toBe(201);
    expect((await vote(joinedGuest.participantToken, "act_durgam_sunset", "like")).status).toBe(201);
    expect(
      (await vote(created.hostParticipantToken, "act_durgam_sunset", "not_for_us")).status,
    ).toBe(201);

    const recRes = await getRecommendations(
      req(`/api/plans/${created.shareToken}/recommendations`),
      params(created.shareToken),
    );
    expect(recRes.status).toBe(200);
    const recs = (await recRes.json()) as {
      reactionCounts: Record<string, { like: number; not_for_us: number }>;
    };
    expect(recs.reactionCounts.act_durgam_sunset).toEqual({ like: 1, not_for_us: 1 });

    // Host delete
    const delRes = await deletePlan(
      req(`/api/plans/${created.shareToken}`, {
        method: "DELETE",
        headers: { "x-host-token": created.hostToken },
      }),
      params(created.shareToken),
    );
    expect(delRes.status).toBe(200);

    const getAfter = await getPlan(
      req(`/api/plans/${created.shareToken}`, { method: "GET" }),
      params(created.shareToken),
    );
    expect(getAfter.status).toBe(404);
  });

  it("lets a guest restore, edit, and leave with their participant token", async () => {
    const plan = await createTestPlan({ groupSize: 2 });
    const join = await joinPlan(
      req(`/api/plans/${plan.shareToken}/participants`, {
        body: {
          displayLabel: "Asha",
          interestTagIds: ["tag_walks", "tag_museums"],
          mustHaveTagIds: ["tag_museums"],
          ageConfirmed: true,
        },
      }),
      params(plan.shareToken),
    );
    const guest = (await join.json()) as { participantToken: string };
    const auth = { "x-participant-token": guest.participantToken };

    const me = await getMe(
      req(`/api/plans/${plan.shareToken}/participants/me`, { method: "GET", headers: auth }),
      params(plan.shareToken),
    );
    expect(me.status).toBe(200);
    expect(((await me.json()) as { displayLabel: string }).displayLabel).toBe("Asha");

    // Dropping an interest also drops it from must-haves
    const edited = await patchMe(
      req(`/api/plans/${plan.shareToken}/participants/me`, {
        method: "PATCH",
        headers: auth,
        body: { interestTagIds: ["tag_walks"] },
      }),
      params(plan.shareToken),
    );
    expect(edited.status).toBe(200);
    expect(((await edited.json()) as { mustHaveTagIds: string[] }).mustHaveTagIds).toEqual([]);

    // Host cannot "leave"
    const hostLeave = await leavePlan(
      req(`/api/plans/${plan.shareToken}/participants/me`, {
        method: "DELETE",
        headers: { "x-participant-token": plan.hostParticipantToken! },
      }),
      params(plan.shareToken),
    );
    expect(hostLeave.status).toBe(409);

    // Guest leaves -> frees the spot, token stops working
    const left = await leavePlan(
      req(`/api/plans/${plan.shareToken}/participants/me`, { method: "DELETE", headers: auth }),
      params(plan.shareToken),
    );
    expect(left.status).toBe(200);
    const meAfter = await getMe(
      req(`/api/plans/${plan.shareToken}/participants/me`, { method: "GET", headers: auth }),
      params(plan.shareToken),
    );
    expect(meAfter.status).toBe(403);

    const rejoin = await joinPlan(
      req(`/api/plans/${plan.shareToken}/participants`, {
        body: { displayLabel: "Ravi", interestTagIds: ["tag_walks"], ageConfirmed: true },
      }),
      params(plan.shareToken),
    );
    expect(rejoin.status).toBe(201);
  });

  it("computes travel time from the plan's starting locality", async () => {
    const travelTo = async (originLocalityId: string, activityId: string) => {
      const plan = await createTestPlan({
        originLocalityId,
        groupSize: 1,
        maxTravelMinutes: 240,
        durationMinutes: 480,
        budgetAmountPaise: 1_000_000,
        brokeMode: false,
        includeUnconfirmedPrices: true,
        hostInterests: ["tag_monuments", "tag_chai_bakery", "tag_walks"],
        // Saturday 11:00 IST: off-peak
        outingStart: "2027-01-09T11:00:00+05:30",
      });
      const res = await getRecommendations(
        req(`/api/plans/${plan.shareToken}/recommendations`),
        params(plan.shareToken),
      );
      const body = (await res.json()) as {
        featured: { activity: { id: string; approxTravelMinutes: number | null; travelEstimateSource: string | null } } | null;
        alternates: Array<{ activity: { id: string; approxTravelMinutes: number | null; travelEstimateSource: string | null } }>;
      };
      const all = [body.featured, ...body.alternates].filter(Boolean).map((r) => r!.activity);
      return all.find((a) => a.id === activityId);
    };

    const fromOldCity = await travelTo("loc_old_city", "act_charminar_chai");
    const fromGachibowli = await travelTo("loc_gachibowli", "act_charminar_chai");
    expect(fromOldCity?.travelEstimateSource).toBe("distance_estimate");
    expect(fromGachibowli?.travelEstimateSource).toBe("distance_estimate");
    expect(fromOldCity!.approxTravelMinutes!).toBeLessThan(15);
    expect(fromGachibowli!.approxTravelMinutes!).toBeGreaterThan(40);
  });

  it("host edits: group size can't drop below who joined, and moving the outing moves the expiry", async () => {
    const outing = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000);
    const plan = await createTestPlan({ groupSize: 3, outingStart: outing.toISOString() });
    const join = await joinPlan(
      req(`/api/plans/${plan.shareToken}/participants`, {
        body: { displayLabel: "Guest", interestTagIds: ["tag_walks"], ageConfirmed: true },
      }),
      params(plan.shareToken),
    );
    expect(join.status).toBe(201);

    const patch = (body: Record<string, unknown>) =>
      patchPlan(
        req(`/api/plans/${plan.shareToken}`, {
          method: "PATCH",
          body,
          headers: { "x-host-token": plan.hostToken },
        }),
        params(plan.shareToken),
      );

    // Host + 1 guest have joined: group size 1 is too small, 2 is fine.
    expect((await patch({ groupSize: 1 })).status).toBe(409);
    expect((await patch({ groupSize: 2 })).status).toBe(200);

    // Expiry follows the outing: 24h after the new time (within the 7-day cap).
    const later = new Date(outing.getTime() + 24 * 60 * 60 * 1000);
    const moved = await patch({ outingStart: later.toISOString() });
    expect(moved.status).toBe(200);
    const movedJson = (await moved.json()) as { expiresAt: string };
    expect(new Date(movedJson.expiresAt).getTime()).toBe(later.getTime() + 24 * 60 * 60 * 1000);

    const got = await getPlan(req(`/api/plans/${plan.shareToken}`, { method: "GET" }), params(plan.shareToken));
    expect(((await got.json()) as { expiresAt: string }).expiresAt).toBe(movedJson.expiresAt);

    // An outing time whose 24h window has already passed is rejected.
    const past = new Date(Date.now() - 3 * 24 * 60 * 60 * 1000);
    expect((await patch({ outingStart: past.toISOString() })).status).toBe(400);
  });

  it("refuses the in-memory store in production unless explicitly allowed", async () => {
    const env = process.env as Record<string, string | undefined>;
    const prevEnv = env.NODE_ENV;
    env.NODE_ENV = "production";
    try {
      const health = await healthCheck();
      expect(health.status).toBe(503);
      expect(((await health.json()) as { storageMode: string }).storageMode).toBe("misconfigured");
      const res = await createPlan(req("/api/plans", { body: basePlan }));
      expect(res.status).toBe(503);
    } finally {
      env.NODE_ENV = prevEnv;
    }
  });

  it("returns 503 and refuses memory fallback when DATABASE_URL is configured but unreachable", async () => {
    process.env.DATABASE_URL = "postgresql://rally:bad@127.0.0.1:59999/rally";

    const healthRes = await healthCheck();
    expect(healthRes.status).toBe(503);
    const healthJson = (await healthRes.json()) as {
      ok: boolean;
      storageMode: string;
    };
    expect(healthJson.ok).toBe(false);
    expect(healthJson.storageMode).toBe("postgres_unavailable");

    const createRes = await createPlan(req("/api/plans", { body: basePlan }));
    expect(createRes.status).toBe(503);
  });
});
