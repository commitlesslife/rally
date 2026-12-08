/**
 * Load the Rally team's day-trip destinations (a reviewed JSON file) into the catalog.
 *
 *   npm run import:daytrips -- --file=path/to/day_trips.json            # validate only
 *   npm run import:daytrips -- --file=path/to/day_trips.json --publish  # upsert destinations + activities
 *
 * File shape: { destinations: [...], activities: [...] }, one activity per destination.
 * `evidence` (the pages checked) is required for review but not stored.
 */
import { readFileSync } from "node:fs";
import { z } from "zod";
import { getDb, getPool } from "@/db";
import { activities, destinations } from "@/db/schema";
import { CURATED_SOURCE_ID } from "@/content/seed/hyderabad-catalog";
import { ACTIVITY_CATEGORIES, AVOID_TAGS, INTEREST_TAGS, MOOD_OPTIONS } from "@/content/taxonomy";

const ids = <T extends { id: string }>(xs: readonly T[]) => xs.map((x) => x.id) as [string, ...string[]];
const nullableInt = z.number().int().min(0).max(10_000_000).nullable();
const https = z.string().url().refine((u) => u.startsWith("https://") || u.startsWith("http://"));
const checkedAt = z.string().datetime({ offset: true });

export const destinationSchema = z
  .object({
    id: z.string().regex(/^dest_[a-z0-9_]{2,60}$/),
    name: z.string().trim().min(2).max(120),
    region: z.string().trim().min(2).max(120),
    minDurationHours: z.number().int().min(3).max(24),
    maxDurationHours: z.number().int().min(3).max(36),
    approxTravelTimeLabel: z.string().max(120).nullable(),
    transportNotes: z.string().trim().min(5).max(500),
    seasonNotes: z.string().max(400).nullable(),
    officialUrl: https,
    checkedAt,
  })
  .strict()
  .refine((d) => d.minDurationHours <= d.maxDurationHours, { message: "min hours above max hours" });

export const dayTripActivitySchema = z
  .object({
    id: z.string().regex(/^act_dt_[a-z0-9_]{2,60}$/),
    destinationId: z.string().regex(/^dest_[a-z0-9_]{2,60}$/),
    title: z.string().trim().min(2).max(120),
    shortSummary: z.string().trim().min(10).max(400),
    categoryId: z.enum(ids(ACTIVITY_CATEGORIES)),
    tagIds: z.array(z.enum(ids(INTEREST_TAGS))).min(1).max(5),
    moodTags: z.array(z.enum(ids(MOOD_OPTIONS))).max(5),
    avoidConflicts: z.array(z.enum(ids(AVOID_TAGS))).max(4),
    recurringScheduleText: z.string().max(300).nullable(),
    durationMinutes: z.number().int().min(30).max(1440).nullable(),
    approxTravelMinutes: z.number().int().min(20).max(480),
    priceMinPaise: nullableInt,
    priceMaxPaise: nullableInt,
    priceUnit: z.enum(["per_person", "group_total", "free"]).nullable(),
    mandatoryFeeNote: z.string().max(300).nullable(),
    ageNote: z.string().max(300).nullable(),
    indoorOutdoor: z.enum(["indoor", "outdoor", "mixed"]).nullable(),
    bookingRequired: z.boolean().nullable(),
    officialUrl: https,
    dataStatus: z.enum(["verified_current", "source_listed", "needs_confirmation"]),
    evidence: z.array(z.unknown()).min(1),
    checkedAt: checkedAt.optional(),
  })
  .strict()
  .superRefine((r, ctx) => {
    if ((r.priceMinPaise === null) !== (r.priceUnit === null)) {
      ctx.addIssue({ code: "custom", path: ["priceUnit"], message: "priceUnit and priceMinPaise must both be set or both be null" });
    }
    if (r.priceUnit === "free" && (r.priceMinPaise !== 0 || (r.priceMaxPaise ?? 0) !== 0)) {
      ctx.addIssue({ code: "custom", path: ["priceUnit"], message: "free means 0" });
    }
    if (r.priceMinPaise !== null && r.priceMaxPaise !== null && r.priceMinPaise > r.priceMaxPaise) {
      ctx.addIssue({ code: "custom", path: ["priceMaxPaise"], message: "max below min" });
    }
  });

export type DayTripDestination = z.infer<typeof destinationSchema>;
export type DayTripActivity = z.infer<typeof dayTripActivitySchema>;

export function validateDayTrips(input: unknown): {
  destinations: DayTripDestination[];
  activities: DayTripActivity[];
  errors: string[];
} {
  const file = z.object({ destinations: z.array(z.unknown()), activities: z.array(z.unknown()) }).parse(input);
  const errors: string[] = [];
  const dests: DayTripDestination[] = [];
  const acts: DayTripActivity[] = [];
  const issue = (where: string, e: z.ZodError) =>
    errors.push(`${where}: ${e.issues.map((x) => `${x.path.join(".")}: ${x.message}`).join("; ")}`);

  file.destinations.forEach((raw, i) => {
    const r = destinationSchema.safeParse(raw);
    if (r.success) dests.push(r.data);
    else issue(`destination ${i}`, r.error);
  });
  file.activities.forEach((raw, i) => {
    const r = dayTripActivitySchema.safeParse(raw);
    if (r.success) acts.push(r.data);
    else issue(`activity ${i}`, r.error);
  });
  const destIds = new Set(dests.map((d) => d.id));
  if (destIds.size !== dests.length) errors.push("duplicate destination id");
  if (new Set(acts.map((a) => a.id)).size !== acts.length) errors.push("duplicate activity id");
  for (const a of acts) {
    if (!destIds.has(a.destinationId)) errors.push(`${a.id}: unknown destination ${a.destinationId}`);
  }
  return { destinations: dests, activities: acts, errors };
}

async function main() {
  const file = process.argv.find((a) => a.startsWith("--file="))?.slice("--file=".length);
  if (!file) throw new Error("Pass --file=path/to/day_trips.json");
  const { destinations: dests, activities: acts, errors } = validateDayTrips(JSON.parse(readFileSync(file, "utf8")));
  if (errors.length) throw new Error(`Validation failed:\n${errors.join("\n")}`);
  console.log(`Validated ${dests.length} destination(s), ${acts.length} day-trip activit${acts.length === 1 ? "y" : "ies"}.`);
  if (!process.argv.includes("--publish")) return;

  const db = getDb();
  if (!db) throw new Error("--publish needs DATABASE_URL.");
  const checked = new Map(dests.map((d) => [d.id, d.checkedAt]));
  for (const d of dests) {
    const values = { ...d, originCityId: "hyd", sourceId: CURATED_SOURCE_ID, checkedAt: new Date(d.checkedAt) };
    const { id: _id, ...update } = values;
    void _id;
    await db.insert(destinations).values(values).onConflictDoUpdate({ target: destinations.id, set: update });
  }
  for (const a of acts) {
    const { evidence: _evidence, checkedAt: own, ...rest } = a;
    void _evidence;
    const at = new Date(own ?? checked.get(a.destinationId)!);
    const values = {
      ...rest,
      kind: "destination_activity" as const,
      cityId: "hyd",
      localityId: null,
      venueId: null,
      startAt: null,
      endAt: null,
      lat: null,
      lng: null,
      travelEstimateSource: "Rally team road estimate from central Hyderabad",
      groupMin: null,
      groupMax: null,
      currency: "INR",
      ageMin: null,
      accessibilityTags: [] as string[],
      brandKey: null,
      sourceId: CURATED_SOURCE_ID,
      sourceRecordId: `daytrip:${a.destinationId}`,
      sourceLicense: "Rally team research (facts from official sources)",
      permissionStatus: "permitted" as const,
      checkedAt: at,
      validUntil: null, // no expiry; the checked date is shown instead
    };
    const { id: _id, ...update } = values;
    void _id;
    await db.insert(activities).values(values).onConflictDoUpdate({ target: activities.id, set: update });
  }
  console.log(`Published ${dests.length} destination(s) and ${acts.length} day-trip activities.`);
}

const isCli = process.argv[1]?.replace(/\\/g, "/").endsWith("src/scripts/import-daytrips.ts");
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
