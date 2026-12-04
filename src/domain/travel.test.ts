import { describe, expect, it } from "vitest";
import {
  TRAVEL_SOURCE,
  applyTravelEstimates,
  congestionMultiplier,
  estimateTravelMinutes,
  haversineKm,
  profileForMode,
} from "./travel";
import type { CatalogActivity } from "./types";

const GACHIBOWLI = { lat: 17.44362, lng: 78.35196 };
const CHARMINAR = { lat: 17.3616, lng: 78.47464 };
const DURGAM = { lat: 17.43106, lng: 78.38973 };

// Saturday 11:00 IST (off-peak) and Monday 18:00 IST (peak)
const SAT_OFFPEAK = new Date("2026-12-05T11:00:00+05:30");
const MON_PEAK = new Date("2026-12-07T18:00:00+05:30");

function activity(overrides: Partial<CatalogActivity>): CatalogActivity {
  return {
    id: "act_x",
    kind: "place",
    lat: null,
    lng: null,
    approxTravelMinutes: 30,
    travelEstimateSource: "legacy",
    ...overrides,
  } as CatalogActivity;
}

describe("travel estimation", () => {
  it("computes great-circle distance", () => {
    // Gachibowli → Charminar is ~15.7 km as the crow flies
    expect(haversineKm(GACHIBOWLI, CHARMINAR)).toBeGreaterThan(15);
    expect(haversineKm(GACHIBOWLI, CHARMINAR)).toBeLessThan(16.5);
    expect(haversineKm(DURGAM, DURGAM)).toBe(0);
  });

  it("maps 'any' to cab/auto", () => {
    expect(profileForMode("any")).toBe("cab_auto");
    expect(profileForMode("walking")).toBe("walking");
  });

  it("applies weekday peak congestion only to motorised modes", () => {
    expect(congestionMultiplier("cab_auto", SAT_OFFPEAK)).toBe(1);
    expect(congestionMultiplier("cab_auto", MON_PEAK)).toBe(1.6);
    expect(congestionMultiplier("walking", MON_PEAK)).toBe(1);
  });

  it("gives plausible, ordered estimates", () => {
    const near = estimateTravelMinutes(GACHIBOWLI, DURGAM, "cab_auto", SAT_OFFPEAK);
    const far = estimateTravelMinutes(GACHIBOWLI, CHARMINAR, "cab_auto", SAT_OFFPEAK);
    const farPeak = estimateTravelMinutes(GACHIBOWLI, CHARMINAR, "cab_auto", MON_PEAK);
    expect(near).toBeLessThan(far);
    expect(far).toBeGreaterThan(45); // ~21 km of road at 24 km/h + 5 min
    expect(far).toBeLessThan(70);
    expect(farPeak).toBeGreaterThan(far);
    expect(estimateTravelMinutes(GACHIBOWLI, CHARMINAR, "walking", SAT_OFFPEAK)).toBeGreaterThan(200);
  });

  it("prefers matrix, then distance estimate, then unknown; leaves day trips alone", () => {
    const catalog = [
      activity({ id: "matrix", ...DURGAM }),
      activity({ id: "coords", ...CHARMINAR }),
      activity({ id: "nocoords" }),
      activity({ id: "trip", kind: "destination_activity", approxTravelMinutes: 150 }),
    ];
    const out = applyTravelEstimates(catalog, {
      origin: GACHIBOWLI,
      profile: "cab_auto",
      outingStart: MON_PEAK,
      matrixMinutes: new Map([["matrix", 10]]),
    });
    const byId = Object.fromEntries(out.map((a) => [a.id, a]));
    expect(byId.matrix!.approxTravelMinutes).toBe(16); // 10 free-flow × 1.6 peak
    expect(byId.matrix!.travelEstimateSource).toBe(TRAVEL_SOURCE.matrix);
    expect(byId.coords!.travelEstimateSource).toBe(TRAVEL_SOURCE.distance);
    expect(byId.nocoords!.approxTravelMinutes).toBeNull();
    expect(byId.trip!.approxTravelMinutes).toBe(150);
  });

  it("returns unknown (not a fake number) when the origin is unknown", () => {
    const out = applyTravelEstimates([activity({ ...CHARMINAR })], {
      origin: null,
      profile: "cab_auto",
      outingStart: SAT_OFFPEAK,
      matrixMinutes: new Map(),
    });
    expect(out[0]!.approxTravelMinutes).toBeNull();
  });
});
