/**
 * Precompute locality → activity travel times with a self-hosted Valhalla
 * server (OpenStreetMap road network) and store them in `travel_times`.
 *
 *   VALHALLA_URL=http://localhost:8002 DATABASE_URL=... npx tsx src/scripts/compute-travel-matrix.ts
 *
 * Valhalla setup (one-time, needs Docker):
 *   docker run -dt --name valhalla -p 8002:8002 \
 *     -e tile_urls=https://download.geofabrik.de/asia/india/southern-zone-latest.osm.pbf \
 *     ghcr.io/valhalla/valhalla-scripted:latest
 *
 * Stored minutes are free-flow; peak-hour congestion is applied at query time
 * (src/domain/travel.ts). Metro/bus comes from compute-transit-matrix.ts (GTFS).
 */
import { and, isNotNull } from "drizzle-orm";
import { getDb, getPool } from "@/db";
import { activities, localities, travelTimes } from "@/db/schema";
import { TRAVEL_SOURCE } from "@/domain/travel";

const VALHALLA_URL = (process.env.VALHALLA_URL ?? "http://localhost:8002").replace(/\/$/, "");
const TARGET_BATCH = 50;

/** Rally travel profile → Valhalla costing model. */
const COSTING = {
  cab_auto: "auto",
  two_wheeler: "motor_scooter",
  walking: "pedestrian",
} as const;

interface MatrixCell {
  from_index: number;
  to_index: number;
  time: number | null; // seconds
  distance: number | null; // km
}

async function matrix(
  sources: Array<{ lat: number; lon: number }>,
  targets: Array<{ lat: number; lon: number }>,
  costing: string,
): Promise<MatrixCell[][]> {
  const res = await fetch(`${VALHALLA_URL}/sources_to_targets`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ sources, targets, costing, units: "kilometers" }),
  });
  if (!res.ok) {
    throw new Error(`Valhalla ${res.status}: ${(await res.text()).slice(0, 300)}`);
  }
  const body = (await res.json()) as { sources_to_targets: MatrixCell[][] };
  return body.sources_to_targets;
}

async function main() {
  const db = getDb();
  if (!db) throw new Error("DATABASE_URL is not configured.");

  const origins = (
    await db.select().from(localities).where(and(isNotNull(localities.lat), isNotNull(localities.lng)))
  ).map((l) => ({ id: l.id, lat: l.lat!, lon: l.lng! }));
  const dests = (
    await db
      .select({ id: activities.id, lat: activities.lat, lng: activities.lng, kind: activities.kind })
      .from(activities)
      .where(and(isNotNull(activities.lat), isNotNull(activities.lng)))
  )
    .filter((a) => a.kind !== "destination_activity")
    .map((a) => ({ id: a.id, lat: a.lat!, lon: a.lng! }));

  console.log(`Origins: ${origins.length}, destinations: ${dests.length}, Valhalla: ${VALHALLA_URL}`);
  if (!origins.length || !dests.length) {
    console.log("Nothing to compute (run the seed import / add coordinates first).");
    return;
  }

  const computedAt = new Date();
  let written = 0;
  let unreachable = 0;

  for (const [mode, costing] of Object.entries(COSTING)) {
    for (let i = 0; i < dests.length; i += TARGET_BATCH) {
      const batch = dests.slice(i, i + TARGET_BATCH);
      const rows = await matrix(
        origins.map(({ lat, lon }) => ({ lat, lon })),
        batch.map(({ lat, lon }) => ({ lat, lon })),
        costing,
      );
      const values = [];
      for (const row of rows) {
        for (const cell of row) {
          if (cell.time == null) {
            unreachable += 1;
            continue;
          }
          values.push({
            originLocalityId: origins[cell.from_index]!.id,
            activityId: batch[cell.to_index]!.id,
            mode,
            minutes: Math.max(1, Math.round(cell.time / 60)),
            distanceMeters: cell.distance == null ? null : Math.round(cell.distance * 1000),
            source: TRAVEL_SOURCE.matrix,
            computedAt,
          });
        }
      }
      for (const v of values) {
        await db
          .insert(travelTimes)
          .values(v)
          .onConflictDoUpdate({
            target: [travelTimes.originLocalityId, travelTimes.activityId, travelTimes.mode],
            set: {
              minutes: v.minutes,
              distanceMeters: v.distanceMeters,
              source: v.source,
              computedAt: v.computedAt,
            },
          });
      }
      written += values.length;
      console.log(`${mode}: ${Math.min(i + TARGET_BATCH, dests.length)}/${dests.length} destinations`);
    }
  }

  // Rows are upserted on every run; rows for deleted activities cascade away.
  console.log(`Done: ${written} travel times written, ${unreachable} unreachable pairs skipped.`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => getPool()?.end());
