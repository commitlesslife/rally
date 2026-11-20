import { describe, expect, it } from "vitest";
import { SEED_ACTIVITIES, SEED_SOURCES } from "@/content/seed/hyderabad-catalog";
import { validateCatalogSeed } from "./seed-validate";

describe("Catalog seed validation", () => {
  it("accepts the demo Hyderabad catalog in default mode", () => {
    const res = validateCatalogSeed(SEED_SOURCES, SEED_ACTIVITIES);
    expect(res.valid).toBe(true);
    expect(res.errors).toHaveLength(0);
  });

  it("rejects demo_only records labeled verified_current", () => {
    const badActivity = {
      ...SEED_ACTIVITIES[0]!,
      id: "act_bad_verified",
      permissionStatus: "demo_only" as const,
      dataStatus: "verified_current" as const,
    };
    const res = validateCatalogSeed(SEED_SOURCES, [badActivity]);
    expect(res.valid).toBe(false);
    expect(res.errors.some((e) => e.includes("verified_current"))).toBe(true);
  });

  it("rejects demo_only records and example.org URLs in pilotMode", () => {
    const res = validateCatalogSeed(SEED_SOURCES, SEED_ACTIVITIES, {
      pilotMode: true,
    });
    expect(res.valid).toBe(false);
    expect(res.errors.some((e) => e.includes("pilotMode"))).toBe(true);
    expect(res.errors.some((e) => e.includes("example.org"))).toBe(true);
  });
});
