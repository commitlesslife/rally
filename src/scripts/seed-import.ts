import { getDb, getPool } from "@/db";
import {
  cities,
  localities,
  sources,
  venues,
  destinations,
  activities,
} from "@/db/schema";
import { SUPPORTED_CITIES, HYDERABAD_LOCALITIES } from "@/content/taxonomy";
import {
  SEED_SOURCES,
  SEED_VENUES,
  SEED_DESTINATIONS,
  SEED_ACTIVITIES,
  type SeedActivity,
  type SeedSource,
} from "@/content/seed/hyderabad-catalog";
import { validateCatalogSeed } from "./seed-validate";
import { seedPoint } from "@/content/geo";

/**
 * demo: everything incl. demo places (local dev).
 * pilot: refuses any demo/placeholder record.
 * reference: only the city, localities and real (non-demo) sources, no places.
 *   Use it to prepare a production database for imports (OSM, Overture, AllEvents).
 */
export type CatalogSeedMode = "demo" | "pilot" | "reference";

export function resolveSeedMode(argv: string[] = process.argv.slice(2)): CatalogSeedMode {
  const modeArg = argv.find((arg) => arg.startsWith("--mode="));
  const raw = modeArg ? modeArg.slice("--mode=".length) : (process.env.CATALOG_MODE ?? "demo");
  if (raw === "demo" || raw === "pilot" || raw === "reference") {
    return raw;
  }
  throw new Error(`Invalid catalog seed mode "${raw}". Expected "demo", "pilot" or "reference".`);
}

export async function runSeedImport(options: {
  mode: CatalogSeedMode;
  sources?: SeedSource[];
  activities?: SeedActivity[];
}): Promise<{
  mode: CatalogSeedMode;
  activitiesCount: number;
}> {
  const reference = options.mode === "reference";
  const targetSources = (options.sources ?? SEED_SOURCES).filter(
    (s) => !reference || s.permissionState === "permitted",
  );
  const targetActivities = reference ? [] : (options.activities ?? SEED_ACTIVITIES);

  const check = validateCatalogSeed(targetSources, targetActivities, {
    pilotMode: options.mode === "pilot",
  });
  if (!reference && !check.valid) {
    throw new Error(
      `Seed validation failed (${options.mode} mode):\n${check.errors.join("\n")}`,
    );
  }

  const db = getDb();
  if (!db) {
    throw new Error(
      "DATABASE_URL is not configured. Set it in .env before running db:seed.",
    );
  }

  for (const c of SUPPORTED_CITIES) {
    await db
      .insert(cities)
      .values({
        id: c.id,
        name: c.name,
        country: c.country,
        timezone: c.timezone,
        defaultCurrency: c.defaultCurrency,
        displayNames: { ...c.displayNames },
        active: c.active,
      })
      .onConflictDoUpdate({
        target: cities.id,
        set: { name: c.name, displayNames: { ...c.displayNames }, active: c.active },
      });
  }

  for (const loc of HYDERABAD_LOCALITIES) {
    await db
      .insert(localities)
      .values({ ...loc, ...(seedPoint(loc.id) ?? {}) })
      .onConflictDoUpdate({
        target: localities.id,
        set: {
          name: loc.name,
          areaType: loc.areaType,
          provenanceNote: loc.provenanceNote,
          lat: seedPoint(loc.id)?.lat ?? null,
          lng: seedPoint(loc.id)?.lng ?? null,
        },
      });
  }

  for (const s of targetSources) {
    await db
      .insert(sources)
      .values({
        ...s,
        checkedAt: new Date(s.checkedAt),
      })
      .onConflictDoUpdate({
        target: sources.id,
        set: {
          providerName: s.providerName,
          attributionText: s.attributionText,
          permissionState: s.permissionState,
          checkedAt: new Date(s.checkedAt),
        },
      });
  }

  if (reference) {
    return { mode: options.mode, activitiesCount: 0 };
  }

  for (const v of SEED_VENUES) {
    await db
      .insert(venues)
      .values({
        ...v,
        checkedAt: new Date(v.checkedAt),
      })
      .onConflictDoUpdate({
        target: venues.id,
        set: {
          name: v.name,
          addressLabel: v.addressLabel,
          officialUrl: v.officialUrl,
          checkedAt: new Date(v.checkedAt),
        },
      });
  }

  for (const d of SEED_DESTINATIONS) {
    await db
      .insert(destinations)
      .values({
        ...d,
        checkedAt: new Date(d.checkedAt),
      })
      .onConflictDoUpdate({
        target: destinations.id,
        set: {
          name: d.name,
          approxTravelTimeLabel: d.approxTravelTimeLabel,
          transportNotes: d.transportNotes,
          checkedAt: new Date(d.checkedAt),
        },
      });
  }

  for (const a of targetActivities) {
    await db
      .insert(activities)
      .values({
        id: a.id,
        kind: a.kind,
        title: a.title,
        shortSummary: a.shortSummary,
        categoryId: a.categoryId,
        tagIds: a.tagIds,
        moodTags: a.moodTags,
        avoidConflicts: a.avoidConflicts ?? [],
        venueId: a.venueId,
        lat: seedPoint(a.venueId)?.lat ?? null,
        lng: seedPoint(a.venueId)?.lng ?? null,
        cityId: a.cityId,
        localityId: a.localityId,
        destinationId: a.destinationId,
        startAt: a.startAt ? new Date(a.startAt) : null,
        endAt: a.endAt ? new Date(a.endAt) : null,
        recurringScheduleText: a.recurringScheduleText,
        durationMinutes: a.durationMinutes,
        approxTravelMinutes: a.approxTravelMinutes,
        travelEstimateSource: a.travelEstimateSource,
        groupMin: a.groupMin,
        groupMax: a.groupMax,
        priceMinPaise: a.priceMinPaise,
        priceMaxPaise: a.priceMaxPaise,
        priceUnit: a.priceUnit,
        currency: a.currency,
        mandatoryFeeNote: a.mandatoryFeeNote,
        ageMin: a.ageMin,
        ageNote: a.ageNote,
        accessibilityTags: a.accessibilityTags,
        indoorOutdoor: a.indoorOutdoor,
        bookingRequired: a.bookingRequired,
        officialUrl: a.officialUrl,
        brandKey: a.brandKey ?? null,
        sourceId: a.sourceId,
        sourceRecordId: a.sourceRecordId,
        sourceLicense: a.sourceLicense,
        permissionStatus: a.permissionStatus,
        checkedAt: new Date(a.checkedAt),
        validUntil: a.validUntil ? new Date(a.validUntil) : null,
        dataStatus: a.dataStatus,
      })
      .onConflictDoUpdate({
        target: activities.id,
        set: {
          title: a.title,
          shortSummary: a.shortSummary,
          avoidConflicts: a.avoidConflicts ?? [],
          lat: seedPoint(a.venueId)?.lat ?? null,
          lng: seedPoint(a.venueId)?.lng ?? null,
          dataStatus: a.dataStatus,
          checkedAt: new Date(a.checkedAt),
          validUntil: a.validUntil ? new Date(a.validUntil) : null,
        },
      });
  }

  return {
    mode: options.mode,
    activitiesCount: targetActivities.length,
  };
}

const isCliEntry =
  typeof process !== "undefined" &&
  Array.isArray(process.argv) &&
  process.argv[1]?.replace(/\\/g, "/").endsWith("src/scripts/seed-import.ts");

if (isCliEntry) {
  const mode = resolveSeedMode();
  runSeedImport({ mode })
    .then(async (res) => {
      console.log(
        `Seeded (${res.mode} mode): ${SUPPORTED_CITIES.length} city, ${HYDERABAD_LOCALITIES.length} localities, ${SEED_SOURCES.length} sources, ${SEED_VENUES.length} venues, ${SEED_DESTINATIONS.length} destinations, ${res.activitiesCount} activities.`,
      );
      await getPool()?.end();
    })
    .catch(async (err: unknown) => {
      console.error(err instanceof Error ? err.message : err);
      await getPool()?.end();
      process.exit(1);
    });
}
