/**
 * Import upcoming Hyderabad events from the AllEvents API (shown with written
 * permission from AllEvents; see the src_allevents source).
 *
 *   npm run import:allevents -- --out=events.json      # dry run: fetch + map, write a file, no DB
 *   npm run import:allevents -- --publish              # upsert into activities, remove ended/vanished events
 *
 * Options: --days=7 (window from today), --max-pages=10 (credit cap: 1 credit per page of up to 10 events),
 * --sort=popular|date. Hyderabad lists far more than 100 events a week, so the default takes the
 * ~100 most popular events of the coming week for ~10 credits (run it weekly).
 * Needs ALLEVENTS_API_KEY (server/scripts only). --publish also needs DATABASE_URL and the reference
 * seed (`npm run db:seed:reference`) so the city, localities and src_allevents source exist.
 */
import { writeFileSync } from "node:fs";
import { and, eq, gte, lt, lte, notInArray } from "drizzle-orm";
import { getDb, getPool } from "@/db";
import { activities } from "@/db/schema";
import { ALLEVENTS_SOURCE_ID } from "@/content/seed/hyderabad-catalog";
import { type AllEventsEvent, type EventActivity, REQUEST_CATEGORIES, mapAllEventsEvent } from "./allevents-map";

const BASE = "https://developer.allevents.in/v1/events/list_es";

function arg(name: string): string | undefined {
  return process.argv.find((a) => a.startsWith(`--${name}=`))?.split("=").slice(1).join("=");
}

function istDate(offsetDays: number): string {
  return new Date(Date.now() + 5.5 * 3600_000 + offsetDays * 86_400_000).toISOString().slice(0, 10);
}

async function fetchPage(key: string, page: number, sdate: string, edate: string, sort: string) {
  const q = new URLSearchParams({
    city: "Hyderabad",
    state: "Telangana",
    country: "India",
    sdate,
    edate,
    category: REQUEST_CATEGORIES.join(","),
    sort,
    reqRows: "10",
    page: String(page),
  });
  for (let attempt = 0; attempt < 3; attempt++) {
    const res = await fetch(`${BASE}?${q}`, { headers: { "X-API-Key": key } });
    if (res.status === 429) {
      const wait = Number(res.headers.get("retry-after") ?? 10);
      console.warn(`Rate limited; waiting ${wait}s…`);
      await new Promise((r) => setTimeout(r, wait * 1000));
      continue;
    }
    const body = (await res.json().catch(() => ({}))) as { data?: AllEventsEvent[]; error?: number; message?: string; credits_used?: number };
    if (!res.ok) throw new Error(`AllEvents ${res.status}: ${body.message ?? "request failed"}`);
    return { events: body.data ?? [], credits: body.credits_used ?? 0 };
  }
  throw new Error("AllEvents kept rate-limiting; try again later.");
}

async function main() {
  const key = process.env.ALLEVENTS_API_KEY?.trim();
  if (!key) throw new Error("Set ALLEVENTS_API_KEY in .env first.");
  const days = Number(arg("days") ?? 7);
  const maxPages = Number(arg("max-pages") ?? 10);
  const sort = arg("sort") === "date" ? "date" : "popular";
  const out = arg("out");
  const publish = process.argv.includes("--publish");
  if (!out && !publish) throw new Error("Choose --out=file.json (dry run) or --publish.");

  const sdate = istDate(0);
  const edate = istDate(days);
  const now = new Date();
  const kept: EventActivity[] = [];
  const dropped: Record<string, number> = {};
  let credits = 0;
  let pages = 0;
  let complete = false;

  for (let page = 0; page < maxPages; page++) {
    const { events, credits: c } = await fetchPage(key, page, sdate, edate, sort);
    credits += c;
    pages += 1;
    if (events.length === 0) {
      complete = true; // their docs: stop when a page comes back empty
      break;
    }
    for (const e of events) {
      const r = mapAllEventsEvent(e, now);
      if (r.ok) kept.push(r.activity);
      else dropped[r.reason.replace(/\(.*\)/, "").trim()] = (dropped[r.reason.replace(/\(.*\)/, "").trim()] ?? 0) + 1;
    }
  }
  const unique = [...new Map(kept.map((a) => [a.id, a])).values()];
  console.log(`Fetched ${pages} page(s) for ${sdate}..${edate}, ${credits} credit(s). Kept ${unique.length}; dropped:`, dropped);
  if (!complete) console.warn(`Stopped at the --max-pages=${maxPages} cap; vanished-event cleanup is skipped for this run.`);

  if (out) {
    writeFileSync(out, JSON.stringify(unique, null, 1));
    console.log(`Wrote ${out}`);
  }
  if (!publish) return;

  const db = getDb();
  if (!db) throw new Error("--publish needs DATABASE_URL.");
  for (const a of unique) {
    await db
      .insert(activities)
      .values({ ...a, venueId: null, destinationId: null, approxTravelMinutes: null, travelEstimateSource: null, mandatoryFeeNote: null, ageMin: null, ageNote: null, accessibilityTags: [] })
      .onConflictDoUpdate({
        target: activities.id,
        set: {
          title: a.title, shortSummary: a.shortSummary, categoryId: a.categoryId, tagIds: a.tagIds, moodTags: a.moodTags,
          avoidConflicts: a.avoidConflicts, localityId: a.localityId, lat: a.lat, lng: a.lng, startAt: a.startAt, endAt: a.endAt,
          recurringScheduleText: a.recurringScheduleText, durationMinutes: a.durationMinutes, priceMinPaise: a.priceMinPaise,
          priceMaxPaise: a.priceMaxPaise, priceUnit: a.priceUnit, bookingRequired: a.bookingRequired, officialUrl: a.officialUrl,
          checkedAt: a.checkedAt, validUntil: a.validUntil,
        },
      });
  }

  // AllEvents' terms: ended events must be removed from what we store.
  const ended = await db
    .delete(activities)
    .where(and(eq(activities.sourceId, ALLEVENTS_SOURCE_ID), lt(activities.endAt, now)))
    .returning({ id: activities.id });
  // Events inside this window that AllEvents no longer returns (cancelled/hidden). Only after a complete fetch.
  let vanished: { id: string }[] = [];
  if (complete) {
    const windowStart = new Date(`${sdate}T00:00:00+05:30`);
    const windowEnd = new Date(`${edate}T23:59:59+05:30`);
    const inWindow = and(eq(activities.sourceId, ALLEVENTS_SOURCE_ID), gte(activities.startAt, windowStart), lte(activities.startAt, windowEnd));
    vanished = await db
      .delete(activities)
      .where(unique.length ? and(inWindow, notInArray(activities.id, unique.map((a) => a.id))) : inWindow)
      .returning({ id: activities.id });
  }
  console.log(`Published ${unique.length} event(s); removed ${ended.length} ended and ${vanished.length} vanished.`);
}

const isCli = process.argv[1]?.replace(/\\/g, "/").endsWith("src/scripts/import-allevents.ts");
if (isCli) {
  main()
    .catch((err: unknown) => {
      console.error(err instanceof Error ? err.message : err);
      process.exitCode = 1;
    })
    .finally(async () => {
      await getPool()?.end();
    });
}
