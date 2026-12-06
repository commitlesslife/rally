import { afterEach, describe, expect, it } from "vitest";
import { checkRateLimit, getClientIp } from "./rate-limit";

const env = process.env as Record<string, string | undefined>;
const saved = { TRUST_PROXY: env.TRUST_PROXY, VERCEL: env.VERCEL, DATABASE_URL: env.DATABASE_URL };

afterEach(() => {
  for (const [k, v] of Object.entries(saved)) {
    if (v === undefined) delete env[k];
    else env[k] = v;
  }
});

const withHeaders = (headers: Record<string, string>) =>
  new Request("http://localhost/api/x", { headers });

describe("getClientIp", () => {
  it("ignores spoofable IP headers unless a trusted proxy sets them", () => {
    delete env.TRUST_PROXY;
    delete env.VERCEL;
    const a = getClientIp(withHeaders({ "x-forwarded-for": "1.1.1.1" }));
    const b = getClientIp(withHeaders({ "x-forwarded-for": "2.2.2.2", "x-real-ip": "3.3.3.3" }));
    // Rotating the header must not create a fresh rate-limit bucket.
    expect(a).toBe(b);
  });

  it("uses the headers on Vercel or with TRUST_PROXY=true", () => {
    delete env.TRUST_PROXY;
    env.VERCEL = "1";
    expect(getClientIp(withHeaders({ "x-real-ip": "9.9.9.9" }))).toBe("9.9.9.9");

    delete env.VERCEL;
    env.TRUST_PROXY = "true";
    expect(getClientIp(withHeaders({ "x-forwarded-for": "8.8.8.8, 10.0.0.1" }))).toBe("8.8.8.8");
  });
});

describe("checkRateLimit when the counter store is down", () => {
  it("fails open by default but closed when asked", async () => {
    env.DATABASE_URL = "postgresql://rally:bad@127.0.0.1:59999/rally";
    const open = await checkRateLimit(`t-open-${Date.now()}`, 5);
    expect(open.allowed).toBe(true);
    const closed = await checkRateLimit(`t-closed-${Date.now()}`, 5, 60_000, { failClosed: true });
    expect(closed.allowed).toBe(false);
    expect(closed.retryAfterSeconds).toBeGreaterThan(0);
  });
});
