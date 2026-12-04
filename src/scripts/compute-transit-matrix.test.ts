import { describe, expect, it } from "vitest";
import { unzipGtfs } from "./fetch-gtfs";
import {
  activeServices,
  averagedMinutes,
  buildTimetable,
  doorToDoor,
  parseClock,
  repairCumulativeTimes,
  type FeedInput,
} from "./transit-router";

// Synthetic line along a meridian: 0.01° lat ≈ 1112 m. Walking = 1 s per straight-line metre.
const LAT0 = 17.3;
const LNG = 78.4;
const at = (km: number) => ({ lat: LAT0 + km / 111.195, lng: LNG });

const stopsTxt = [
  "stop_id,stop_name,stop_lat,stop_lon",
  `A,A,${at(0).lat},${LNG}`,
  `B,B,${at(5).lat},${LNG}`,
  `C,C,${at(10).lat},${LNG}`,
  `C2,C2,${at(10.2).lat},${LNG}`, // 200 m from C: footpath transfer
  `D,D,${at(15).lat},${LNG}`,
].join("\n");

function feed(stopTimes: string[], calendar?: string): FeedInput {
  return {
    id: "t",
    files: {
      "stops.txt": stopsTxt,
      "calendar.txt":
        calendar ??
        "service_id,monday,tuesday,wednesday,thursday,friday,saturday,sunday,start_date,end_date\nS,1,1,1,1,1,1,1,20200101,20301231",
      "trips.txt": "route_id,service_id,trip_id\nR1,S,T1\nR2,S,T2\nR3,S,T3",
      "stop_times.txt": ["trip_id,stop_sequence,stop_id,arrival_time,departure_time", ...stopTimes].join("\n"),
    },
  };
}

const base = [
  // T1: A → B → C, every stop 10 min apart
  "T1,1,A,18:10:00,18:10:00",
  "T1,2,B,18:20:00,18:20:00",
  "T1,3,C,18:30:00,18:30:00",
  // T2 leaves from C2 (transfer via 200 m footpath) to D
  "T2,1,C2,18:40:00,18:40:00",
  "T2,2,D,18:50:00,18:50:00",
];

const build = (f: FeedInput) =>
  buildTimetable([f], { day: "wednesday", windowStartSec: 0, windowEndSec: 30 * 3600, repair: "off" });

describe("transit router (CSA)", () => {
  it("includes the initial wait at the first stop", () => {
    const tt = build(feed(base));
    const [r] = doorToDoor(tt, at(0), [at(5)], parseClock("18:00"), 3 * 3600);
    // wait 10 min + ride 10 min + 60 s alighting buffer, origin/target exactly at stops
    expect(r).toEqual({ seconds: 21 * 60, walkOnly: false });
  });

  it("transfers between trips via a footpath", () => {
    const tt = build(feed(base));
    const [r] = doorToDoor(tt, at(0), [at(15)], parseClock("18:00"), 3 * 3600);
    // arrive D 18:50 + 60 s buffer
    expect(r!.seconds).toBe(51 * 60);
    expect(r!.walkOnly).toBe(false);
  });

  it("misses a connection when the transfer walk is too slow", () => {
    // T2 leaves C2 at 18:31: arriving C 18:31 (incl. buffer) + 250 s walk is too late.
    const tight = [...base.slice(0, 3), "T2,1,C2,18:31:00,18:31:00", "T2,2,D,18:41:00,18:41:00"];
    const tt = build(feed(tight));
    const [r] = doorToDoor(tt, at(0), [at(15)], parseClock("18:00"), 3 * 3600);
    expect(!r || r.walkOnly).toBe(true);
  });

  it("falls back to walking when it beats transit", () => {
    const tt = build(feed(base));
    // 600 m away: 600 s walking (×1.25 detour at 1.25 m/s) vs a 10 min wait for T1.
    const near = { lat: LAT0 + 0.6 / 111.195, lng: LNG };
    const [r] = doorToDoor(tt, at(0), [near], parseClock("18:00"), 3 * 3600);
    expect(r!.walkOnly).toBe(true);
    expect(r!.seconds).toBeCloseTo(600, 0);
  });

  it("walks to a stop within the access radius and from the last stop", () => {
    const tt = build(feed(base));
    const origin = { lat: at(0).lat, lng: LNG + 0.005 }; // ~531 m east of A
    const [r] = doorToDoor(tt, origin, [at(10)], parseClock("18:00"), 3 * 3600);
    // walk ~531 s (531 m × 1.25 / 1.25 m/s) < 10 min wait, so catches 18:10; arrive C 18:30 + 60 s
    expect(r!.seconds).toBe(31 * 60);
  });

  it("returns null beyond the max time and averages over departures", () => {
    const tt = build(feed(base));
    expect(doorToDoor(tt, at(0), [at(15)], parseClock("18:00"), 30 * 60)).toEqual([null]);
    const [avg] = averagedMinutes(tt, at(0), [at(5)], [parseClock("18:00"), parseClock("18:05")], 3 * 3600);
    expect(avg).toEqual({ minutes: 19, walkOnly: false }); // (21 + 16) / 2 = 18.5 → 19
  });

  it("drops trips with an impossible hop", () => {
    const teleport = [...base, "T3,1,A,18:00:00,18:00:00", "T3,2,D,18:01:00,18:01:00"];
    const tt = build(feed(teleport));
    expect(tt.stats[0]!.droppedTrips).toBe(1);
    const [r] = doorToDoor(tt, at(0), [at(15)], parseClock("17:59"), 3 * 3600);
    expect(r!.seconds).toBe(52 * 60);
  });
});

describe("GTFS quirks", () => {
  it("repairs cumulative-twice stop times", () => {
    // true elapsed 0, 5, 12, 20 min → published as running sums 0, 5, 17, 37
    expect(repairCumulativeTimes([0, 300, 1020, 2220])).toEqual([0, 300, 720, 1200]);
  });

  it("prefers day-specific services over all-week ones", () => {
    const cal = [
      "service_id,monday,tuesday,wednesday,thursday,friday,saturday,sunday,start_date,end_date",
      "WK,1,1,1,1,1,1,1,20250101,20301231",
      "SA,0,0,0,0,0,1,0,20250101,20301231",
    ].join("\n");
    expect(activeServices(cal, "wednesday")).toEqual(["WK"]);
    expect(activeServices(cal, "saturday")).toEqual(["SA"]);
    expect(activeServices(cal, "saturday", "20310101")).toEqual([]);
  });
});

describe("unzipGtfs", () => {
  it("reads stored entries and skips paths", () => {
    const entry = (name: string, body: string) => ({ name: Buffer.from(name), data: Buffer.from(body) });
    const entries = [entry("stops.txt", "stop_id\nA"), entry("../evil.txt", "x")];
    const locals: Buffer[] = [];
    const centrals: Buffer[] = [];
    let offset = 0;
    for (const e of entries) {
      const l = Buffer.alloc(30);
      l.writeUInt32LE(0x04034b50, 0);
      l.writeUInt32LE(e.data.length, 18);
      l.writeUInt32LE(e.data.length, 22);
      l.writeUInt16LE(e.name.length, 26);
      const c = Buffer.alloc(46);
      c.writeUInt32LE(0x02014b50, 0);
      c.writeUInt32LE(e.data.length, 20);
      c.writeUInt32LE(e.data.length, 24);
      c.writeUInt16LE(e.name.length, 28);
      c.writeUInt32LE(offset, 42);
      locals.push(l, e.name, e.data);
      centrals.push(c, e.name);
      offset += 30 + e.name.length + e.data.length;
    }
    const cd = Buffer.concat(centrals);
    const eocd = Buffer.alloc(22);
    eocd.writeUInt32LE(0x06054b50, 0);
    eocd.writeUInt16LE(entries.length, 10);
    eocd.writeUInt32LE(cd.length, 12);
    eocd.writeUInt32LE(offset, 16);
    const files = unzipGtfs(Buffer.concat([...locals, cd, eocd]));
    expect([...files.keys()]).toEqual(["stops.txt"]);
    expect(files.get("stops.txt")!.toString()).toBe("stop_id\nA");
  });
});
