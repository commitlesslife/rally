/**
 * Pure-TypeScript public-transport router over GTFS (Connection Scan Algorithm).
 * No I/O here: callers pass GTFS file contents as strings. Used by
 * compute-transit-matrix.ts and unit-tested in compute-transit-matrix.test.ts.
 *
 * Door-to-door model: walk (straight line × detour at walking speed) to any stop
 * within the access radius, ride, transfer on foot between stops within the
 * footpath radius, walk from a stop to the target. Walking the whole way is
 * always a candidate. Times include the initial wait at the first stop.
 */

export interface LatLng {
  lat: number;
  lng: number;
}

export interface WalkParams {
  speedMps: number; // 4.5 km/h = 1.25 m/s
  detour: number; // walked distance / straight-line distance
  maxAccessM: number; // max walked metres origin → first stop and last stop → target
  footpathM: number; // straight-line radius for stop ↔ stop transfers
  transferBufferSec: number; // added on every alighting (getting off, finding the next stop)
}

export const DEFAULT_WALK: WalkParams = {
  speedMps: 4.5 / 3.6,
  detour: 1.25,
  maxAccessM: 1200,
  footpathM: 300,
  transferBufferSec: 60,
};

export type DayType = "monday" | "tuesday" | "wednesday" | "thursday" | "friday" | "saturday" | "sunday";

export interface FeedInput {
  id: string; // prefix for stop/trip ids, e.g. "hmrl"
  files: Record<string, string>; // "stops.txt" → file contents
}

export interface FeedStats {
  id: string;
  services: string[];
  trips: number;
  connections: number;
  medianRawHopKmh: number | null;
  repairedCumulativeTimes: boolean;
  medianHopKmh: number | null;
  droppedTrips: number; // trips with an impossible hop (bad stop coordinates or times)
}

export interface Timetable {
  stops: Array<LatLng & { id: string; name: string }>;
  // Connections sorted by departure (seconds since service-day midnight).
  dep: Int32Array;
  arr: Int32Array;
  from: Int32Array;
  to: Int32Array;
  trip: Int32Array;
  tripCount: number;
  footpaths: Array<Array<{ to: number; sec: number }>>;
  grid: StopGrid;
  walk: WalkParams;
  stats: FeedStats[];
}

// ---------------------------------------------------------------- helpers

export function haversineM(a: LatLng, b: LatLng): number {
  const R = 6371000;
  const r = Math.PI / 180;
  const dLat = (b.lat - a.lat) * r;
  const dLng = (b.lng - a.lng) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function walkSeconds(straightM: number, walk: WalkParams): number {
  return (straightM * walk.detour) / walk.speedMps;
}

/** "25:03:10" → 90190. GTFS allows hours ≥ 24 for after-midnight service. */
export function parseGtfsTime(s: string): number | null {
  const m = /^\s*(\d{1,3}):(\d{2}):(\d{2})\s*$/.exec(s);
  if (!m) return null;
  return Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]);
}

/** "18:00" or "18:00:00" → seconds. */
export function parseClock(s: string): number {
  const t = parseGtfsTime(s.split(":").length === 2 ? `${s}:00` : s);
  if (t === null) throw new Error(`Bad time "${s}" (expected HH:MM).`);
  return t;
}

/** Minimal RFC 4180 line splitter (GTFS fields may be quoted and contain commas). */
function splitCsvLine(line: string): string[] {
  if (!line.includes('"')) return line.split(",");
  const out: string[] = [];
  let cur = "";
  let q = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (q) {
      if (ch === '"' && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else if (ch === '"') q = false;
      else cur += ch;
    } else if (ch === '"') q = true;
    else if (ch === ",") {
      out.push(cur);
      cur = "";
    } else cur += ch;
  }
  out.push(cur);
  return out;
}

/** Iterate CSV rows; `get(col)` returns "" for missing columns. */
export function forEachCsvRow(text: string, fn: (get: (col: string) => string) => void): void {
  const lines = text.replace(/^﻿/, "").split(/\r?\n/);
  const header = splitCsvLine(lines[0] ?? "").map((h) => h.trim());
  const idx = new Map(header.map((h, i) => [h, i]));
  let fields: string[] = [];
  const get = (col: string) => {
    const i = idx.get(col);
    return i === undefined ? "" : (fields[i] ?? "").trim();
  };
  for (let n = 1; n < lines.length; n++) {
    const line = lines[n];
    if (!line) continue;
    fields = splitCsvLine(line);
    fn(get);
  }
}

function median(xs: number[]): number | null {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)]!;
}

/** Uniform lat/lng grid for radius lookups. */
export class StopGrid {
  private cells = new Map<string, number[]>();
  constructor(
    private points: LatLng[],
    private cellDeg = 0.01,
  ) {
    points.forEach((p, i) => {
      const k = this.key(Math.floor(p.lat / cellDeg), Math.floor(p.lng / cellDeg));
      const cell = this.cells.get(k);
      if (cell) cell.push(i);
      else this.cells.set(k, [i]);
    });
  }
  private key(a: number, b: number) {
    return `${a}:${b}`;
  }
  /** Indices of points within `radiusM` (straight line) of `p`, with distances. */
  within(p: LatLng, radiusM: number): Array<{ i: number; m: number }> {
    const dLat = radiusM / 111_000;
    const dLng = radiusM / (111_000 * Math.max(0.1, Math.cos((p.lat * Math.PI) / 180)));
    const out: Array<{ i: number; m: number }> = [];
    for (let a = Math.floor((p.lat - dLat) / this.cellDeg); a <= Math.floor((p.lat + dLat) / this.cellDeg); a++) {
      for (let b = Math.floor((p.lng - dLng) / this.cellDeg); b <= Math.floor((p.lng + dLng) / this.cellDeg); b++) {
        for (const i of this.cells.get(this.key(a, b)) ?? []) {
          const m = haversineM(p, this.points[i]!);
          if (m <= radiusM) out.push({ i, m });
        }
      }
    }
    return out;
  }
}

// ---------------------------------------------------------------- GTFS → timetable

const DAYS: DayType[] = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"];

/**
 * Services running on `day` (and valid on `date`, YYYYMMDD, if given).
 * Publication quirk handled: HMRL flags its weekday service "WK" for all seven
 * days while also publishing Saturday-only "SA" and Sunday-only "SU" services.
 * If any active service is day-specific, all-seven-day services are dropped.
 */
export function activeServices(calendarTxt: string, day: DayType, date?: string): string[] {
  const active: Array<{ id: string; days: number }> = [];
  forEachCsvRow(calendarTxt, (get) => {
    if (get(day) !== "1") return;
    if (date && ((get("start_date") && date < get("start_date")) || (get("end_date") && date > get("end_date")))) return;
    active.push({ id: get("service_id"), days: DAYS.filter((d) => get(d) === "1").length });
  });
  const specific = active.filter((s) => s.days < 7);
  return (specific.length ? specific : active).map((s) => s.id);
}

/**
 * Repair for stop_times written as t[i] = t[i-1] + (elapsed time from the first
 * stop to stop i), i.e. cumulative times summed twice. True elapsed time to stop
 * i is then t[i] - t[i-1]. Input/output: arrival seconds per stop, in order.
 * The result is forced non-decreasing.
 */
export function repairCumulativeTimes(times: number[]): number[] {
  if (times.length < 2) return [...times];
  const t0 = times[0]!;
  const out = [t0];
  for (let i = 1; i < times.length; i++) {
    out.push(Math.max(out[i - 1]!, t0 + (times[i]! - times[i - 1]!)));
  }
  return out;
}

export interface BuildOptions {
  day: DayType;
  date?: string; // YYYYMMDD, for calendar validity
  windowStartSec: number; // keep connections departing in [start, end]
  windowEndSec: number;
  /** "auto": repair a feed when its raw median hop speed is implausible (< 5 km/h) and the repair fixes it. */
  repair?: "auto" | "on" | "off";
  /** Trips with any hop (> 500 m) faster than this straight-line speed are dropped whole. */
  maxHopKmh?: number;
  walk?: WalkParams;
}

interface TripRows {
  seq: number[];
  stop: number[];
  arr: number[];
  dep: number[];
}

export function buildTimetable(feeds: FeedInput[], opts: BuildOptions): Timetable {
  const walk = opts.walk ?? DEFAULT_WALK;
  const stops: Timetable["stops"] = [];
  const stopIndex = new Map<string, number>();
  const conns: Array<[number, number, number, number, number]> = []; // dep, arr, from, to, trip
  const stats: FeedStats[] = [];
  let tripCount = 0;

  for (const feed of feeds) {
    const f = (name: string) => feed.files[name] ?? "";
    forEachCsvRow(f("stops.txt"), (get) => {
      const lat = Number(get("stop_lat"));
      const lng = Number(get("stop_lon"));
      if (!get("stop_lat") || !Number.isFinite(lat) || !Number.isFinite(lng)) return;
      stopIndex.set(`${feed.id}:${get("stop_id")}`, stops.length);
      stops.push({ id: `${feed.id}:${get("stop_id")}`, name: get("stop_name"), lat, lng });
    });

    const services = new Set(activeServices(f("calendar.txt"), opts.day, opts.date));
    const tripActive = new Set<string>();
    forEachCsvRow(f("trips.txt"), (get) => {
      if (services.has(get("service_id"))) tripActive.add(get("trip_id"));
    });

    const trips = new Map<string, TripRows>();
    forEachCsvRow(f("stop_times.txt"), (get) => {
      const tripId = get("trip_id");
      if (!tripActive.has(tripId)) return;
      const s = stopIndex.get(`${feed.id}:${get("stop_id")}`);
      const a = parseGtfsTime(get("arrival_time")) ?? parseGtfsTime(get("departure_time"));
      const d = parseGtfsTime(get("departure_time")) ?? a;
      if (s === undefined || a === null || d === null) return;
      let t = trips.get(tripId);
      if (!t) trips.set(tripId, (t = { seq: [], stop: [], arr: [], dep: [] }));
      t.seq.push(Number(get("stop_sequence")));
      t.stop.push(s);
      t.arr.push(a);
      t.dep.push(d);
    });

    // Sort each trip by stop_sequence; sample hop speeds to detect broken times.
    const ordered: TripRows[] = [];
    const rawKmh: number[] = [];
    const fixedKmh: number[] = [];
    for (const t of trips.values()) {
      const order = t.seq.map((_, i) => i).sort((x, y) => t.seq[x]! - t.seq[y]!);
      const r: TripRows = {
        seq: order.map((i) => t.seq[i]!),
        stop: order.map((i) => t.stop[i]!),
        arr: order.map((i) => t.arr[i]!),
        dep: order.map((i) => t.dep[i]!),
      };
      ordered.push(r);
      const fixed = repairCumulativeTimes(r.arr);
      for (let i = 1; i < r.stop.length; i++) {
        const m = haversineM(stops[r.stop[i - 1]!]!, stops[r.stop[i]!]!);
        const raw = r.arr[i]! - r.dep[i - 1]!;
        const fx = fixed[i]! - fixed[i - 1]!;
        if (raw > 0) rawKmh.push((m / raw) * 3.6);
        if (fx > 0) fixedKmh.push((m / fx) * 3.6);
      }
    }
    const medRaw = median(rawKmh);
    const medFixed = median(fixedKmh);
    const mode = opts.repair ?? "auto";
    const repair =
      mode === "on" ||
      (mode === "auto" && medRaw !== null && medRaw < 5 && medFixed !== null && medFixed >= 8 && medFixed <= 60);

    const maxKmh = opts.maxHopKmh ?? 80;
    let feedConns = 0;
    let dropped = 0;
    for (const r of ordered) {
      let arr = r.arr;
      let dep = r.dep;
      if (repair) {
        const fixed = repairCumulativeTimes(r.arr);
        dep = fixed.map((x, i) => x + Math.max(0, r.dep[i]! - r.arr[i]!));
        arr = fixed;
      }
      // A trip that teleports (wrong stop coordinates / times) could be ridden
      // across the bad hop, so distrust the whole trip rather than one hop.
      let impossible = false;
      for (let i = 1; i < r.stop.length && !impossible; i++) {
        const m = haversineM(stops[r.stop[i - 1]!]!, stops[r.stop[i]!]!);
        const dt = arr[i]! - dep[i - 1]!;
        impossible = m > 500 && (dt <= 0 || (m / dt) * 3.6 > maxKmh);
      }
      if (impossible) {
        dropped++;
        continue;
      }
      const tripIdx = tripCount++;
      for (let i = 1; i < r.stop.length; i++) {
        const d = dep[i - 1]!;
        const a = Math.max(d, arr[i]!);
        if (d < opts.windowStartSec || d > opts.windowEndSec) continue;
        conns.push([d, a, r.stop[i - 1]!, r.stop[i]!, tripIdx]);
        feedConns++;
      }
    }
    const kmh = repair ? medFixed : medRaw;
    stats.push({
      id: feed.id,
      services: [...services],
      trips: ordered.length,
      connections: feedConns,
      medianRawHopKmh: medRaw === null ? null : Math.round(medRaw * 10) / 10,
      repairedCumulativeTimes: repair,
      medianHopKmh: kmh === null ? null : Math.round(kmh * 10) / 10,
      droppedTrips: dropped,
    });
  }

  // Stable sort keeps within-trip order for equal (dep, arr), which CSA needs.
  conns.sort((x, y) => x[0] - y[0] || x[1] - y[1]);
  const n = conns.length;
  const tt: Timetable = {
    stops,
    dep: new Int32Array(n),
    arr: new Int32Array(n),
    from: new Int32Array(n),
    to: new Int32Array(n),
    trip: new Int32Array(n),
    tripCount,
    footpaths: [],
    grid: new StopGrid(stops),
    walk,
    stats,
  };
  conns.forEach(([d, a, fr, to, tr], i) => {
    tt.dep[i] = d;
    tt.arr[i] = a;
    tt.from[i] = fr;
    tt.to[i] = to;
    tt.trip[i] = tr;
  });
  tt.footpaths = stops.map((s, i) =>
    tt.grid
      .within(s, walk.footpathM)
      .filter((x) => x.i !== i)
      .map((x) => ({ to: x.i, sec: Math.round(walkSeconds(x.m, walk)) })),
  );
  return tt;
}

// ---------------------------------------------------------------- routing

/**
 * Connection Scan: earliest arrival (seconds) at every stop, given initial
 * arrival times at some stops. Arrivals after `untilSec` are not explored.
 * Arrival at a stop by vehicle includes walk.transferBufferSec.
 */
export function earliestArrival(
  tt: Timetable,
  sources: Array<{ stop: number; time: number }>,
  untilSec: number,
): Float64Array {
  const best = new Float64Array(tt.stops.length).fill(Infinity);
  let start = Infinity;
  for (const s of sources) {
    if (s.time < best[s.stop]!) best[s.stop] = s.time;
    start = Math.min(start, s.time);
  }
  if (!Number.isFinite(start)) return best;

  // First connection departing at or after the earliest source time.
  let lo = 0;
  let hi = tt.dep.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (tt.dep[mid]! < start) lo = mid + 1;
    else hi = mid;
  }

  const onTrip = new Uint8Array(tt.tripCount);
  const buffer = tt.walk.transferBufferSec;
  for (let c = lo; c < tt.dep.length; c++) {
    const dep = tt.dep[c]!;
    if (dep > untilSec) break;
    const trip = tt.trip[c]!;
    if (!onTrip[trip]) {
      if (best[tt.from[c]!]! > dep) continue;
      onTrip[trip] = 1;
    }
    const to = tt.to[c]!;
    const arr = tt.arr[c]! + buffer;
    if (arr < best[to]!) {
      best[to] = arr;
      for (const fp of tt.footpaths[to]!) {
        if (arr + fp.sec < best[fp.to]!) best[fp.to] = arr + fp.sec;
      }
    }
  }
  return best;
}

export interface TripResult {
  seconds: number; // door-to-door, from departSec
  walkOnly: boolean;
}

/** Door-to-door travel time from `origin` leaving at `departSec` to each target. null = over maxSec. */
export function doorToDoor(
  tt: Timetable,
  origin: LatLng,
  targets: LatLng[],
  departSec: number,
  maxSec: number,
): Array<TripResult | null> {
  const w = tt.walk;
  const radius = w.maxAccessM / w.detour; // straight-line radius for the walked limit
  const sources = tt.grid
    .within(origin, radius)
    .map(({ i, m }) => ({ stop: i, time: departSec + walkSeconds(m, w) }));
  const best = earliestArrival(tt, sources, departSec + maxSec);

  return targets.map((t) => {
    const walkAll = walkSeconds(haversineM(origin, t), w);
    let transit = Infinity;
    for (const { i, m } of tt.grid.within(t, radius)) {
      const at = best[i]! + walkSeconds(m, w) - departSec;
      if (at < transit) transit = at;
    }
    const seconds = Math.min(walkAll, transit);
    if (seconds > maxSec) return null;
    // +1 s: a "transit" path that never boards (walk to a stop, walk on) only ties with walking.
    return { seconds, walkOnly: walkAll <= transit + 1 };
  });
}

/**
 * Mean door-to-door minutes over several departure times (averages out the
 * luck of catching a bus just before/after it leaves). null if any departure
 * exceeds maxSec.
 */
export function averagedMinutes(
  tt: Timetable,
  origin: LatLng,
  targets: LatLng[],
  departures: number[],
  maxSec: number,
): Array<{ minutes: number; walkOnly: boolean } | null> {
  const runs = departures.map((d) => doorToDoor(tt, origin, targets, d, maxSec));
  return targets.map((_, j) => {
    let sum = 0;
    let walkOnly = true;
    for (const run of runs) {
      const r = run[j];
      if (!r) return null;
      sum += r.seconds;
      walkOnly &&= r.walkOnly;
    }
    return { minutes: Math.max(1, Math.round(sum / runs.length / 60)), walkOnly };
  });
}
