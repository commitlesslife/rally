import type { CatalogActivity, TravelMode } from "./types";

/**
 * Travel-time estimation. Precedence per activity (local outings only):
 *   1. precomputed road matrix (Valhalla on OSM), scaled by a peak-hour factor
 *   2. straight-line distance estimate (clearly labelled as an estimate)
 *   3. unknown (null): never invent a number when we have no coordinates
 * Day-trip activities keep their curated travel figure.
 */

export type TravelProfile = "cab_auto" | "two_wheeler" | "walking" | "metro_bus";

export interface LatLng {
  lat: number;
  lng: number;
}

export const TRAVEL_SOURCE = {
  matrix: "road_network_osm",
  /** Door-to-door metro/bus times from HMRL + TGSRTC GTFS timetables. */
  transit: "gtfs_hmrl_tgsrtc",
  distance: "distance_estimate",
} as const;

export function profileForMode(mode: TravelMode): TravelProfile {
  return mode === "any" ? "cab_auto" : mode;
}

/** Great-circle distance in km. */
export function haversineKm(a: LatLng, b: LatLng): number {
  const R = 6371;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

/**
 * Off-peak city assumptions. detour = road distance / straight-line distance;
 * overhead = fixed minutes (waiting for a cab, parking, walking to a station).
 */
const PROFILE_PARAMS: Record<TravelProfile, { kmh: number; detour: number; overheadMin: number }> = {
  cab_auto: { kmh: 24, detour: 1.35, overheadMin: 5 },
  two_wheeler: { kmh: 28, detour: 1.3, overheadMin: 3 },
  walking: { kmh: 4.5, detour: 1.25, overheadMin: 0 },
  metro_bus: { kmh: 18, detour: 1.35, overheadMin: 12 },
};

/** Hyderabad weekday peak hours (IST): 08:00–11:00 and 17:00–21:00. */
export function congestionMultiplier(profile: TravelProfile, outingStart: Date): number {
  const ist = new Date(outingStart.getTime() + 5.5 * 60 * 60 * 1000);
  const day = ist.getUTCDay(); // 0 = Sunday
  const hour = ist.getUTCHours();
  const weekday = day >= 1 && day <= 5;
  const peak = weekday && ((hour >= 8 && hour < 11) || (hour >= 17 && hour < 21));
  if (!peak) return 1;
  return { cab_auto: 1.6, two_wheeler: 1.3, metro_bus: 1.15, walking: 1 }[profile];
}

export function estimateTravelMinutes(
  origin: LatLng,
  dest: LatLng,
  profile: TravelProfile,
  outingStart: Date,
): number {
  const p = PROFILE_PARAMS[profile];
  const roadKm = haversineKm(origin, dest) * p.detour;
  const minutes = (roadKm / p.kmh) * 60 * congestionMultiplier(profile, outingStart) + p.overheadMin;
  return Math.max(1, Math.round(minutes));
}

export interface TravelContext {
  origin: LatLng | null;
  profile: TravelProfile;
  outingStart: Date;
  /** Precomputed minutes keyed by activity id (road: free-flow; transit: timetabled). */
  matrixMinutes: Map<string, number>;
  /**
   * True when matrix values come from timetables (metro/bus). Those already
   * reflect the scheduled departure, so no extra peak factor is applied.
   */
  matrixIsTimetabled?: boolean;
}

export function applyTravelEstimates(
  catalog: CatalogActivity[],
  ctx: TravelContext,
): CatalogActivity[] {
  const factor = ctx.matrixIsTimetabled ? 1 : congestionMultiplier(ctx.profile, ctx.outingStart);
  return catalog.map((a) => {
    if (a.kind === "destination_activity") return a;

    const matrix = ctx.matrixMinutes.get(a.id);
    if (matrix !== undefined) {
      return {
        ...a,
        approxTravelMinutes: Math.max(1, Math.round(matrix * factor)),
        travelEstimateSource: ctx.matrixIsTimetabled ? TRAVEL_SOURCE.transit : TRAVEL_SOURCE.matrix,
      };
    }
    if (ctx.origin && a.lat !== null && a.lng !== null) {
      return {
        ...a,
        approxTravelMinutes: estimateTravelMinutes(
          ctx.origin,
          { lat: a.lat, lng: a.lng },
          ctx.profile,
          ctx.outingStart,
        ),
        travelEstimateSource: TRAVEL_SOURCE.distance,
      };
    }
    return { ...a, approxTravelMinutes: null, travelEstimateSource: null };
  });
}
