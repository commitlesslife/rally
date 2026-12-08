/**
 * Map AllEvents API events (GET /v1/events/list_es) to Rally activities.
 * Pure functions, no network or DB, so they're easy to test.
 *
 * Rules (from AllEvents' docs and Rally's data principles):
 * - keep event_url exactly as given (UTM parameters intact)
 * - store facts only: no descriptions or images; the summary is our own wording
 * - a missing price stays unknown (never ₹0); only is_free=true means free
 * - the Hyderabad city-centre fallback point is not a real venue location
 */
import { HYDERABAD_LOCALITIES } from "@/content/taxonomy";
import { seedPoint } from "@/content/geo";
import { ALLEVENTS_SOURCE_ID } from "@/content/seed/hyderabad-catalog";

export interface AllEventsEvent {
  event_id: string;
  eventname: string;
  event_url: string;
  start_at: string;
  end_at: string | null;
  is_online: boolean;
  categories: string[];
  venue: { name?: string | null; city?: string | null; latitude?: number | null; longitude?: number | null } | null;
  price: { currency?: string | null; min?: number | null; max?: number | null; is_free?: boolean | null } | null;
  tickets: { has_tickets?: boolean | null } | null;
  display?: { short?: string | null } | null;
}

export interface EventActivity {
  id: string;
  kind: "event";
  title: string;
  shortSummary: string;
  categoryId: string;
  tagIds: string[];
  moodTags: string[];
  avoidConflicts: string[];
  cityId: "hyd";
  localityId: string | null;
  lat: number | null;
  lng: number | null;
  startAt: Date;
  endAt: Date;
  recurringScheduleText: string | null;
  durationMinutes: number | null;
  groupMin: number;
  groupMax: number | null;
  priceMinPaise: number | null;
  priceMaxPaise: number | null;
  priceUnit: "per_person" | "free" | null;
  currency: "INR";
  indoorOutdoor: "outdoor" | null;
  bookingRequired: boolean | null;
  officialUrl: string;
  sourceId: typeof ALLEVENTS_SOURCE_ID;
  sourceRecordId: string;
  sourceLicense: string;
  permissionStatus: "permitted";
  dataStatus: "source_listed";
  checkedAt: Date;
  validUntil: Date;
}

/** Categories that aren't group outings: any of these skips the event. */
const EXCLUDE = new Set([
  "education", "technology", "business", "career", "careers", "medical", "health", "health-wellness",
  "conference", "conferences", "webinar", "seminar", "networking", "startups", "startup", "real-estate",
  "shopping", "sale", "sales", "jobs", "job-fair", "finance", "investment", "religious", "spirituality",
  "kids", "parenting", "exams", "admissions",
]);

/** First match wins, so the most specific slugs come first. */
const MAP: Array<[slugs: string[], categoryId: string, tagId: string, moods: string[]]> = [
  [["comedy", "stand-up", "standup", "theatre", "theater", "plays", "drama", "dance", "improv"], "live_culture", "tag_theatre", ["social"]],
  [["music", "concerts", "concert", "live-music", "jazz", "open-mic", "poetry", "festivals", "karaoke"], "live_culture", "tag_live_music", ["social"]],
  [["workshops", "workshop", "crafts", "diy", "pottery", "painting", "art-workshop", "photography", "baking", "cooking"], "arts_making", "tag_pottery_craft", ["curious", "chill"]],
  [["art", "exhibitions", "exhibition", "museums", "film", "screenings"], "arts_making", "tag_museums", ["curious"]],
  [["gaming", "board-games", "quiz", "trivia"], "play_movement", "tag_board_games", ["social"]],
  [["sports", "running", "cycling", "marathon", "football", "cricket", "tennis", "badminton"], "play_movement", "tag_active_play", ["high_energy", "social"]],
  [["outdoor", "outdoors", "trekking", "hiking", "nature", "adventure", "camping"], "outdoors", "tag_easy_hike", ["adventurous"]],
  [["heritage", "history", "heritage-walk", "walks"], "heritage", "tag_heritage_walk", ["curious"]],
  [["food-drinks", "food", "markets", "flea-market", "food-festival"], "food_drink", "tag_casual_cafes", ["chill", "social"]],
];

const CITY_CENTRE = { lat: 17.38504, lng: 78.48667 };

function km(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const x = ((b.lng - a.lng) * Math.PI) / 180 * Math.cos((((a.lat + b.lat) / 2) * Math.PI) / 180);
  const y = ((b.lat - a.lat) * Math.PI) / 180;
  return 6371 * Math.hypot(x, y);
}

function nearestLocality(p: { lat: number; lng: number }): string | null {
  let best: { id: string; d: number } | null = null;
  for (const l of HYDERABAD_LOCALITIES) {
    const q = seedPoint(l.id);
    if (!q) continue;
    const d = km(p, q);
    if (!best || d < best.d) best = { id: l.id, d };
  }
  return best && best.d <= 10 ? best.id : null;
}

export type MapResult = { ok: true; activity: EventActivity } | { ok: false; reason: string };

export function mapAllEventsEvent(e: AllEventsEvent, now: Date = new Date()): MapResult {
  if (e.is_online) return { ok: false, reason: "online event" };
  const cats = (e.categories ?? []).map((c) => c.toLowerCase());
  const excluded = cats.find((c) => EXCLUDE.has(c));
  if (excluded) return { ok: false, reason: `not an outing (${excluded})` };
  const match = MAP.find(([slugs]) => slugs.some((s) => cats.includes(s)));
  if (!match) return { ok: false, reason: `no matching category (${cats.join(", ") || "none"})` };
  const [, categoryId, tagId, moods] = match;

  if (!/^https?:\/\//.test(e.event_url ?? "")) return { ok: false, reason: "missing event link" };
  const start = new Date(e.start_at);
  if (Number.isNaN(start.getTime())) return { ok: false, reason: "bad start time" };
  const end = e.end_at ? new Date(e.end_at) : new Date(start.getTime() + 3 * 3600_000);
  if (end.getTime() <= now.getTime()) return { ok: false, reason: "already ended" };

  const lat = e.venue?.latitude ?? null;
  const lng = e.venue?.longitude ?? null;
  const hasPoint = lat !== null && lng !== null && km({ lat, lng }, CITY_CENTRE) > 0.2;
  const point = hasPoint ? { lat: lat!, lng: lng! } : null;

  const free = e.price?.is_free === true;
  const inr = (e.price?.currency ?? "INR").toUpperCase() === "INR";
  const min = !free && inr && typeof e.price?.min === "number" ? e.price.min : null;
  const max = !free && inr && typeof e.price?.max === "number" ? e.price.max : min;
  const minutes = Math.round((end.getTime() - start.getTime()) / 60_000);

  const venueName = (e.venue?.name ?? "").split(",")[0]?.trim() || "a Hyderabad venue";
  const kindWord = { live_culture: "Live show", arts_making: "Workshop or exhibition", play_movement: "Game or sport", outdoors: "Outdoor outing", heritage: "Heritage walk", food_drink: "Food event" }[categoryId] ?? "Event";

  const avoid: string[] = [];
  const paidTickets = !free && e.tickets?.has_tickets === true;
  if (paidTickets) avoid.push("avoid_booking");
  if (tagId === "tag_live_music") avoid.push("avoid_loud");
  if (categoryId === "outdoors") avoid.push("avoid_sun");

  return {
    ok: true,
    activity: {
      id: `act_ae_${e.event_id}`,
      kind: "event",
      title: e.eventname.trim().slice(0, 120),
      shortSummary: `${kindWord} at ${venueName}. Check the time, price and tickets on AllEvents before you go.`.slice(0, 400),
      categoryId,
      tagIds: [tagId],
      moodTags: moods,
      avoidConflicts: avoid,
      cityId: "hyd",
      localityId: point ? nearestLocality(point) : null,
      lat: point?.lat ?? null,
      lng: point?.lng ?? null,
      startAt: start,
      endAt: end,
      recurringScheduleText: e.display?.short?.trim() || null,
      durationMinutes: minutes > 0 && minutes <= 12 * 60 ? minutes : null,
      groupMin: 1,
      groupMax: null,
      priceMinPaise: free ? 0 : min !== null ? Math.round(min * 100) : null,
      priceMaxPaise: free ? 0 : max !== null ? Math.round(max * 100) : null,
      priceUnit: free ? "free" : min !== null ? "per_person" : null,
      currency: "INR",
      indoorOutdoor: categoryId === "outdoors" ? "outdoor" : null,
      bookingRequired: paidTickets ? true : null,
      officialUrl: e.event_url,
      sourceId: ALLEVENTS_SOURCE_ID,
      sourceRecordId: e.event_id,
      sourceLicense: "AllEvents API (written permission)",
      permissionStatus: "permitted",
      dataStatus: "source_listed",
      checkedAt: now,
      validUntil: end,
    },
  };
}

/** Category slugs to request from the API (saves credits on events we'd drop). */
export const REQUEST_CATEGORIES = [...new Set(MAP.flatMap(([slugs]) => slugs))];
