/**
 * Precompute locality → activity metro/bus travel times from Hyderabad's public
 * GTFS feeds (HMRL metro + TGSRTC city bus) and store them in `travel_times`
 * with mode "metro_bus". No live transit API is ever called.
 *
 *   npx tsx src/scripts/fetch-gtfs.ts                                  # once / monthly
 *   DATABASE_URL=... npx tsx src/scripts/compute-transit-matrix.ts
 *   npx tsx src/scripts/compute-transit-matrix.ts --out=transit.json   # dry run, no DB
 *
 * Options:
 *   --day=weekday|saturday|sunday|monday..sunday   (default weekday = wednesday)
 *   --depart=18:00        first departure of the averaging window (default 18:00)
 *   --window=30 --step=5  average over departures every `step` min for `window` min
 *   --max=150             drop pairs slower than this many minutes
 *   --repair=auto|on|off  TGSRTC stop_times fix (see transit-router.ts)
 *
 * Stored minutes are a weekday evening-peak timetable average (incl. initial
 * wait, walking and transfers), so no extra peak multiplier is needed for them.
 *
 * Attribution required wherever these times are shown:
 *   "Contains data provided by Hyderabad Metro Rail Ltd."
 *   "Contains data provided by TGSRTC"
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { and, isNotNull } from "drizzle-orm";
import { getDb, getPool } from "@/db";
import { activities, localities, travelTimes } from "@/db/schema";
import { GTFS_DIR, FEEDS, type FeedId } from "./fetch-gtfs";
import {
  averagedMinutes,
  buildTimetable,
  parseClock,
  type DayType,
  type FeedInput,
  type LatLng,
} from "./transit-router";

export const TRANSIT_MODE = "metro_bus";
export const TRANSIT_SOURCE = "gtfs_hmrl_tgsrtc";

type Point = LatLng & { id: string };

function arg(name: string): string | undefined {
  const hit = process.argv.find((a) => a.startsWith(`--${name}=`));
  return hit?.slice(name.length + 3);
}

function loadFeed(id: FeedId): FeedInput {
  const dir = path.join(GTFS_DIR, id);
  if (!existsSync(path.join(dir, "stop_times.txt"))) {
    throw new Error(`${dir} is missing. Run: npx tsx src/scripts/fetch-gtfs.ts`);
  }
  const files: Record<string, string> = {};
  for (const name of ["stops.txt", "trips.txt", "stop_times.txt", "calendar.txt", "feed_info.txt"]) {
    const p = path.join(dir, name);
    if (existsSync(p)) files[name] = readFileSync(p, "utf8");
  }
  return { id, files };
}

async function loadPoints(dryRun: boolean): Promise<{ origins: Point[]; targets: Point[] }> {
  if (dryRun) {
    const geo = JSON.parse(
      readFileSync(path.resolve(process.cwd(), "src/content/geo/hyderabad-geo.json"), "utf8"),
    ) as { points: Record<string, LatLng> };
    const all = Object.entries(geo.points).map(([id, p]) => ({ id, lat: p.lat, lng: p.lng }));
    return {
      origins: all.filter((p) => p.id.startsWith("loc_")),
      targets: all.filter((p) => p.id.startsWith("ven_")),
    };
  }
  const db = getDb();
  if (!db) throw new Error("DATABASE_URL is not configured (or pass --out=file.json for a dry run).");
  const origins = (
    await db.select().from(localities).where(and(isNotNull(localities.lat), isNotNull(localities.lng)))
  ).map((l) => ({ id: l.id, lat: l.lat!, lng: l.lng! }));
  const targets = (
    await db
      .select({ id: activities.id, lat: activities.lat, lng: activities.lng, kind: activities.kind })
      .from(activities)
      .where(and(isNotNull(activities.lat), isNotNull(activities.lng)))
  )
    .filter((a) => a.kind !== "destination_activity")
    .map((a) => ({ id: a.id, lat: a.lat!, lng: a.lng! }));
  return { origins, targets };
}

async function main() {
  const out = arg("out");
  const dayArg = arg("day") ?? "weekday";
  const day = (dayArg === "weekday" ? "wednesday" : dayArg) as DayType;
  const first = parseClock(arg("depart") ?? "18:00");
  const windowMin = Number(arg("window") ?? 30);
  const stepMin = Number(arg("step") ?? 5);
  const maxSec = Number(arg("max") ?? 150) * 60;
  const repair = (arg("repair") ?? "auto") as "auto" | "on" | "off";
  const departures: number[] = [];
  for (let t = 0; t <= windowMin; t += stepMin) departures.push(first + t * 60);
  const today = new Date().toISOString().slice(0, 10).replace(/-/g, "");

  const t0 = Date.now();
  const tt = buildTimetable(
    (Object.keys(FEEDS) as FeedId[]).map(loadFeed),
    { day, date: today, windowStartSec: first, windowEndSec: departures.at(-1)! + maxSec, repair },
  );
  const tBuild = Date.now() - t0;
  for (const s of tt.stats) {
    console.log(
      `${s.id}: services [${s.services.join(",")}], ${s.trips} trips, ${s.connections} connections in window, ` +
        `median hop ${s.medianHopKmh} km/h, ${s.droppedTrips} trips dropped (impossible hop)` +
        (s.repairedCumulativeTimes ? ` (stop_times repaired; raw median ${s.medianRawHopKmh} km/h)` : ""),
    );
  }

  const { origins, targets } = await loadPoints(Boolean(out));
  console.log(
    `Origins: ${origins.length}, targets: ${targets.length}, ${day} departures ${departures.length} from ${arg("depart") ?? "18:00"}`,
  );

  const rows: Array<{ originLocalityId: string; activityId: string; minutes: number; walkOnly: boolean }> = [];
  let unreachable = 0;
  for (const o of origins) {
    const res = averagedMinutes(tt, o, targets, departures, maxSec);
    res.forEach((r, j) => {
      if (!r) unreachable++;
      else rows.push({ originLocalityId: o.id, activityId: targets[j]!.id, ...r });
    });
  }
  console.log(`Built timetable in ${tBuild} ms, routed in ${Date.now() - t0 - tBuild} ms.`);

  if (out) {
    writeFileSync(
      out,
      JSON.stringify(
        {
          mode: TRANSIT_MODE,
          source: TRANSIT_SOURCE,
          day,
          departures: departures.map((s) => `${Math.floor(s / 3600)}:${String((s / 60) % 60).padStart(2, "0")}`),
          feeds: tt.stats,
          attribution: Object.values(FEEDS).map((f) => f.attribution),
          rows,
        },
        null,
        2,
      ),
    );
    console.log(`Dry run: ${rows.length} pairs (${unreachable} over ${maxSec / 60} min) written to ${out}`);
    return;
  }

  const db = getDb()!;
  const computedAt = new Date();
  for (const r of rows) {
    const v = {
      originLocalityId: r.originLocalityId,
      activityId: r.activityId,
      mode: TRANSIT_MODE,
      minutes: r.minutes,
      distanceMeters: null,
      source: TRANSIT_SOURCE,
      computedAt,
    };
    await db
      .insert(travelTimes)
      .values(v)
      .onConflictDoUpdate({
        target: [travelTimes.originLocalityId, travelTimes.activityId, travelTimes.mode],
        set: { minutes: v.minutes, distanceMeters: null, source: v.source, computedAt },
      });
  }
  console.log(`Done: ${rows.length} metro/bus travel times written, ${unreachable} pairs over ${maxSec / 60} min skipped.`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => getPool()?.end());
