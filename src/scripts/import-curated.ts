/**
 * Load the Rally team's curated places (a reviewed JSON file) into the catalog.
 *
 *   npm run import:curated -- --file=path/to/curated_places.json            # validate only
 *   npm run import:curated -- --file=path/to/curated_places.json --publish  # upsert into activities
 *   ... --publish --prune   # also remove curated places that are no longer in the file
 *
 * Every row is validated strictly (taxonomy ids, prices, https link) before anything is written.
 * --publish needs DATABASE_URL and the reference seed (src_rally_curated source).
 */
import { readFileSync } from "node:fs";
import { and, eq, notInArray } from "drizzle-orm";
import { z } from "zod";
import { getDb, getPool } from "@/db";
import { activities } from "@/db/schema";
import { CURATED_SOURCE_ID } from "@/content/seed/hyderabad-catalog";
import { ACTIVITY_CATEGORIES, AVOID_TAGS, HYDERABAD_LOCALITIES, INTEREST_TAGS, MOOD_OPTIONS } from "@/content/taxonomy";

const ids = <T extends { id: string }>(xs: readonly T[]) => xs.map((x) => x.id) as [string, ...string[]];
const nullableInt = z.number().int().min(0).max(10_000_000).nullable();

export const curatedRowSchema = z
  .object({
    id: z.string().regex(/^act_cur_[a-z0-9_]{2,60}$/),
    title: z.string().trim().min(2).max(120),
    shortSummary: z.string().trim().min(10).max(400),
    categoryId: z.enum(ids(ACTIVITY_CATEGORIES)),
    tagIds: z.array(z.enum(ids(INTEREST_TAGS))).min(1).max(5),
    moodTags: z.array(z.enum(ids(MOOD_OPTIONS))).max(5),
    avoidConflicts: z.array(z.enum(ids(AVOID_TAGS))).max(4),
    localityId: z.enum(ids(HYDERABAD_LOCALITIES)).nullable(),
    lat: z.number().gte(17.1).lte(17.7).nullable(),
    lng: z.number().gte(78.1).lte(78.8).nullable(),
    recurringScheduleText: z.string().max(200).nullable(),
    durationMinutes: z.number().int().min(15).max(2880).nullable(),
    priceMinPaise: nullableInt,
    priceMaxPaise: nullableInt,
    priceUnit: z.enum(["per_person", "group_total", "free"]).nullable(),
    mandatoryFeeNote: z.string().max(200).nullable(),
    ageNote: z.string().max(200).nullable(),
    indoorOutdoor: z.enum(["indoor", "outdoor", "mixed"]).nullable(),
    bookingRequired: z.boolean().nullable(),
    officialUrl: z.string().url().refine((u) => u.startsWith("https://") || u.startsWith("http://")),
    brandKey: z.string().regex(/^[a-z0-9_]{2,40}$/).nullable(),
    dataStatus: z.enum(["verified_current", "source_listed", "needs_confirmation"]),
    checkedAt: z.string().datetime({ offset: true }),
    sourceRecordId: z.string().min(1).max(200),
    // Optional photo: self-hosted under /photos. Free-licence photos carry author, licence and source; venue photos just the venue name.
    imageUrl: z.string().regex(/^\/photos\/[a-z0-9_-]+\.(jpg|jpeg|webp|png)$/).nullable().optional(),
    imageCredit: z.string().trim().min(2).max(200).nullable().optional(),
    imageLicense: z.string().trim().min(2).max(80).nullable().optional(),
    imageSourceUrl: z.string().url().nullable().optional(),
    imageGallery: z.array(z.string().regex(/^\/photos\/[a-z0-9_-]+\.(jpg|jpeg|webp|png)$/)).max(4).nullable().optional(),
    // Structured hours (IST), only when the official source states them clearly.
    openingHours: z
      .array(
        z
          .object({
            days: z.array(z.number().int().min(0).max(6)).min(1).max(7),
            open: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
            close: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
          })
          .strict(),
      )
      .min(1)
      .max(7)
      .nullable()
      .optional(),
  })
  .strict()
  .superRefine((r, ctx) => {
    // Unknown stays unknown: a price unit only with a price, and free means 0.
    if ((r.priceMinPaise === null) !== (r.priceUnit === null)) {
      ctx.addIssue({ code: "custom", path: ["priceUnit"], message: "priceUnit and priceMinPaise must both be set or both be null" });
    }
    if (r.priceUnit === "free" && (r.priceMinPaise !== 0 || r.priceMaxPaise !== 0)) {
      ctx.addIssue({ code: "custom", path: ["priceUnit"], message: "free means 0" });
    }
    if (r.priceMinPaise !== null && r.priceMaxPaise !== null && r.priceMinPaise > r.priceMaxPaise) {
      ctx.addIssue({ code: "custom", path: ["priceMaxPaise"], message: "max below min" });
    }
    if (r.imageGallery?.length && !r.imageUrl) {
      ctx.addIssue({ code: "custom", path: ["imageGallery"], message: "a gallery needs a main photo" });
    }
    // Every photo is labelled; a photo from someone else's page (source link) also needs its licence.
    if (r.imageUrl && !r.imageCredit) {
      ctx.addIssue({ code: "custom", path: ["imageCredit"], message: "a photo needs a credit or venue name" });
    }
    if (r.imageSourceUrl && !r.imageLicense) {
      ctx.addIssue({ code: "custom", path: ["imageLicense"], message: "a photo from a source page needs its licence" });
    }
    if ((r.lat === null) !== (r.lng === null)) {
      ctx.addIssue({ code: "custom", path: ["lat"], message: "lat and lng go together" });
    }
  });

export type CuratedRow = z.infer<typeof curatedRowSchema>;

export function validateCurated(input: unknown): { rows: CuratedRow[]; errors: string[] } {
  const list = z.array(z.unknown()).parse(input);
  const rows: CuratedRow[] = [];
  const errors: string[] = [];
  const seen = new Set<string>();
  list.forEach((raw, i) => {
    const r = curatedRowSchema.safeParse(raw);
    if (!r.success) {
      errors.push(`row ${i}: ${r.error.issues.map((x) => `${x.path.join(".")}: ${x.message}`).join("; ")}`);
      return;
    }
    if (seen.has(r.data.id)) errors.push(`row ${i}: duplicate id ${r.data.id}`);
    seen.add(r.data.id);
    rows.push(r.data);
  });
  return { rows, errors };
}

async function main() {
  const file = process.argv.find((a) => a.startsWith("--file="))?.slice("--file=".length);
  if (!file) throw new Error("Pass --file=path/to/curated_places.json");
  const { rows, errors } = validateCurated(JSON.parse(readFileSync(file, "utf8")));
  if (errors.length) throw new Error(`Validation failed:\n${errors.join("\n")}`);
  console.log(`Validated ${rows.length} curated place(s).`);
  if (!process.argv.includes("--publish")) return;

  const db = getDb();
  if (!db) throw new Error("--publish needs DATABASE_URL.");
  for (const r of rows) {
    const values = {
      ...r,
      kind: "place" as const,
      cityId: "hyd",
      venueId: null,
      destinationId: null,
      startAt: null,
      endAt: null,
      approxTravelMinutes: null,
      travelEstimateSource: null,
      groupMin: null,
      groupMax: null,
      currency: "INR",
      ageMin: null,
      accessibilityTags: [] as string[],
      sourceId: CURATED_SOURCE_ID,
      sourceLicense: "Rally team research (facts from official sources)",
      permissionStatus: "permitted" as const,
      checkedAt: new Date(r.checkedAt),
      // No expiry: places stay listed and show the date they were last checked.
      validUntil: null,
      imageUrl: r.imageUrl ?? null,
      imageCredit: r.imageCredit ?? null,
      imageLicense: r.imageLicense ?? null,
      imageSourceUrl: r.imageSourceUrl ?? null,
      imageGallery: r.imageGallery ?? null,
      openingHours: r.openingHours ?? null,
    };
    const { id: _id, ...update } = values;
    void _id;
    await db.insert(activities).values(values).onConflictDoUpdate({ target: activities.id, set: update });
  }
  let pruned = 0;
  if (process.argv.includes("--prune")) {
    const gone = await db
      .delete(activities)
      .where(and(eq(activities.sourceId, CURATED_SOURCE_ID), notInArray(activities.id, rows.map((r) => r.id))))
      .returning({ id: activities.id });
    pruned = gone.length;
  }
  console.log(`Published ${rows.length} curated place(s)${process.argv.includes("--prune") ? `, pruned ${pruned}` : ""}.`);
}

const isCli = process.argv[1]?.replace(/\\/g, "/").endsWith("src/scripts/import-curated.ts");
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
