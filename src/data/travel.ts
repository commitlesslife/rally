import { and, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { localities, travelTimes } from "@/db/schema";
import { seedPoint } from "@/content/geo";
import { applyTravelEstimates, profileForMode, type LatLng } from "@/domain/travel";
import type { CatalogActivity, PlanConstraints } from "@/domain/types";
import { PersistenceError, listCatalogActivities, shouldUsePostgres } from "./store";

async function loadOriginAndMatrix(
  originLocalityId: string | null | undefined,
  profile: string,
): Promise<{ origin: LatLng | null; matrix: Map<string, number> }> {
  const matrix = new Map<string, number>();
  if (!originLocalityId) return { origin: null, matrix };

  if (shouldUsePostgres()) {
    const db = getDb();
    if (!db) throw new PersistenceError("Database is configured but unavailable.");
    try {
      const [[loc], rows] = await Promise.all([
        db
          .select({ lat: localities.lat, lng: localities.lng })
          .from(localities)
          .where(eq(localities.id, originLocalityId))
          .limit(1),
        db
          .select({ activityId: travelTimes.activityId, minutes: travelTimes.minutes })
          .from(travelTimes)
          .where(
            and(
              eq(travelTimes.originLocalityId, originLocalityId),
              eq(travelTimes.mode, profile),
            ),
          ),
      ]);
      for (const r of rows) matrix.set(r.activityId, r.minutes);
      const origin =
        loc?.lat != null && loc?.lng != null ? { lat: loc.lat, lng: loc.lng } : seedPoint(originLocalityId);
      return { origin, matrix };
    } catch (err) {
      throw new PersistenceError("Failed to load travel times.", err);
    }
  }

  return { origin: seedPoint(originLocalityId), matrix };
}

/** The city catalog with per-plan travel times (origin + mode + time of day). */
export async function getTravelAdjustedCatalog(
  constraints: PlanConstraints,
): Promise<CatalogActivity[]> {
  const profile = profileForMode(constraints.travelMode);
  const [catalog, { origin, matrix }] = await Promise.all([
    listCatalogActivities(constraints.cityId),
    loadOriginAndMatrix(constraints.originLocalityId, profile),
  ]);
  return applyTravelEstimates(catalog, {
    origin,
    profile,
    outingStart: constraints.outingStart,
    matrixMinutes: matrix,
    matrixIsTimetabled: profile === "metro_bus",
  });
}
