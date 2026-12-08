import { z } from "zod";

export const seedSourceSchema = z.object({
  id: z.string().min(1),
  providerName: z.string().min(1),
  sourceType: z.enum(["demo_fixture", "organizer_submitted", "official_tourism", "osm_odbl", "overture_cdla", "event_partner", "rally_research"]),
  termsUrl: z.string().url().nullable(),
  allowedFields: z.array(z.string()).min(1),
  retentionPolicy: z.string().min(1),
  attributionText: z.string().min(1),
  permissionState: z.enum(["demo_only", "permitted"]),
  checkedAt: z.string().datetime({ offset: true }),
  notes: z.string(),
});

export const seedActivitySchema = z.object({
  id: z.string().min(1),
  kind: z.enum(["place", "event", "recurring_activity", "destination_activity"]),
  title: z.string().min(1),
  shortSummary: z.string().min(1),
  categoryId: z.string().min(1),
  tagIds: z.array(z.string()).min(1),
  moodTags: z.array(z.string()),
  cityId: z.string().min(1),
  priceMinPaise: z.number().int().min(0).nullable(),
  priceMaxPaise: z.number().int().min(0).nullable(),
  priceUnit: z.enum(["per_person", "group_total", "free"]).nullable(),
  officialUrl: z.string().url(),
  sourceId: z.string().min(1),
  sourceRecordId: z.string().min(1),
  sourceLicense: z.string().min(1),
  permissionStatus: z.enum(["demo_only", "permitted", "revoked"]),
  checkedAt: z.string().datetime({ offset: true }),
  validUntil: z.string().datetime({ offset: true }).nullable(),
  dataStatus: z.enum(["verified_current", "source_listed", "needs_confirmation", "expired"]),
});

export function validateCatalogSeed(
  sources: unknown[],
  activities: unknown[],
  options: { pilotMode?: boolean } = {},
): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  const sourceMap = new Map<string, z.infer<typeof seedSourceSchema>>();

  for (const [idx, s] of sources.entries()) {
    const parsed = seedSourceSchema.safeParse(s);
    if (!parsed.success) {
      errors.push(`Source[${idx}]: ${parsed.error.issues.map((i) => i.message).join("; ")}`);
    } else {
      if (options.pilotMode && parsed.data.permissionState === "demo_only") {
        errors.push(`Source[${idx}] (${parsed.data.id}): demo_only source is not allowed in pilotMode.`);
      }
      sourceMap.set(parsed.data.id, parsed.data);
    }
  }

  for (const [idx, a] of activities.entries()) {
    const parsed = seedActivitySchema.safeParse(a);
    if (!parsed.success) {
      errors.push(`Activity[${idx}]: ${parsed.error.issues.map((i) => i.message).join("; ")}`);
      continue;
    }

    const act = parsed.data;
    const src = sourceMap.get(act.sourceId);
    if (!src) {
      errors.push(`Activity[${idx}] (${act.id}): unknown sourceId "${act.sourceId}"`);
    } else if (src.permissionState === "demo_only" && act.permissionStatus === "permitted") {
      errors.push(
        `Activity[${idx}] (${act.id}): cannot mark permissionStatus "permitted" under a demo_only source.`,
      );
    }

    // Demo-only records must never be labeled verified_current
    if (act.permissionStatus === "demo_only" && act.dataStatus === "verified_current") {
      errors.push(
        `Activity[${idx}] (${act.id}): demo_only record cannot have dataStatus "verified_current".`,
      );
    }

    // Pilot / production catalog rejects demo_only and example.org placeholder URLs
    if (options.pilotMode) {
      if (act.permissionStatus === "demo_only") {
        errors.push(
          `Activity[${idx}] (${act.id}): demo_only record is rejected in pilotMode.`,
        );
      }
      if (act.officialUrl.includes("example.org")) {
        errors.push(
          `Activity[${idx}] (${act.id}): placeholder example.org URL is rejected in pilotMode.`,
        );
      }
    }

    // Price field consistency checks
    if (act.priceUnit === "free") {
      if (act.priceMinPaise !== 0 || act.priceMaxPaise !== 0) {
        errors.push(
          `Activity[${idx}] (${act.id}): priceUnit "free" requires priceMinPaise=0 and priceMaxPaise=0.`,
        );
      }
    } else if (act.priceUnit !== null) {
      if (act.priceMinPaise === null) {
        errors.push(
          `Activity[${idx}] (${act.id}): priceUnit "${act.priceUnit}" requires non-null priceMinPaise.`,
        );
      } else if (act.priceMaxPaise !== null && act.priceMaxPaise < act.priceMinPaise) {
        errors.push(
          `Activity[${idx}] (${act.id}): priceMaxPaise cannot be less than priceMinPaise.`,
        );
      }
    }
  }

  return { valid: errors.length === 0, errors };
}
