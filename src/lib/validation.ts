import { z } from "zod";

/** Rally is 18+ only: every person creating or joining a plan must confirm it. */
export const ageConfirmedField = z.literal(true, {
  errorMap: () => ({ message: "Rally is for adults only. Please confirm you are 18 or older." }),
});

export const createPlanSchema = z.object({
  cityId: z.string().min(1).max(32).default("hyd"),
  outingScope: z.enum(["local", "day_trip"]),
  originLocalityId: z.string().max(64).nullable().optional(),
  originLabel: z.string().trim().min(2, "Choose a starting area or landmark").max(120),
  outingStart: z.string().datetime({ offset: true }).optional(),
  durationMinutes: z.number().int().min(60).max(2880),
  groupSize: z.number().int().min(1).max(20),
  travelMode: z
    .enum(["cab_auto", "metro_bus", "two_wheeler", "walking", "any"])
    .default("any"),
  maxTravelMinutes: z.number().int().min(10).max(480).default(45),
  budgetMode: z.enum(["per_person", "group_total"]).default("per_person"),
  budgetAmountPaise: z.number().int().min(0).max(10_000_000),
  transportIncluded: z.boolean().default(false),
  brokeMode: z.boolean().default(false),
  rainPlan: z.boolean().default(false),
  includeUnconfirmedPrices: z.boolean().default(false),
  hostInterests: z.array(z.string().min(1).max(64)).max(5).optional(),
  hostMood: z.string().max(32).nullable().optional(),
  hostLabel: z.string().trim().min(1).max(40).optional(),
  ageConfirmed: ageConfirmedField,
});

export const updatePlanSchema = z.object({
  durationMinutes: z.number().int().min(60).max(2880).optional(),
  groupSize: z.number().int().min(1).max(20).optional(),
  maxTravelMinutes: z.number().int().min(10).max(480).optional(),
  budgetMode: z.enum(["per_person", "group_total"]).optional(),
  budgetAmountPaise: z.number().int().min(0).max(10_000_000).optional(),
  transportIncluded: z.boolean().optional(),
  brokeMode: z.boolean().optional(),
  rainPlan: z.boolean().optional(),
  includeUnconfirmedPrices: z.boolean().optional(),
  outingStart: z.string().datetime({ offset: true }).optional(),
});

export const joinParticipantSchema = z.object({
  displayLabel: z.string().trim().min(1, "Add a nickname").max(40),
  mood: z.string().max(32).nullable().optional(),
  interestTagIds: z.array(z.string().min(1).max(64)).max(5),
  mustHaveTagIds: z.array(z.string().min(1).max(64)).max(3).optional().default([]),
  avoidTagIds: z.array(z.string().min(1).max(64)).max(4).optional().default([]),
  optionalHintText: z.string().trim().max(120).nullable().optional(),
  ageConfirmed: ageConfirmedField,
});

export const updateParticipantSchema = z
  .object({
    displayLabel: z.string().trim().min(1).max(40),
    mood: z.string().max(32).nullable(),
    interestTagIds: z.array(z.string().min(1).max(64)).max(5),
    mustHaveTagIds: z.array(z.string().min(1).max(64)).max(3),
    avoidTagIds: z.array(z.string().min(1).max(64)).max(4),
    optionalHintText: z.string().trim().max(120).nullable(),
  })
  .partial()
  .strict();

export const feedbackSchema = z.object({
  activityId: z.string().min(1).max(64),
  value: z.enum(["like", "pass", "not_for_us"]),
  reasonCode: z.string().max(64).nullable().optional(),
});

export const reportSchema = z.object({
  activityId: z.string().min(1).max(64),
  fieldName: z.enum(["price", "hours", "closed", "age_rule", "link", "other"]),
  note: z.string().trim().max(300).nullable().optional(),
});

// ---------- Admin ----------

const nullableInt = (max: number) => z.number().int().min(0).max(max).nullable();
const tagList = z.array(z.string().min(1).max(64)).max(20);

const adminActivityFields = {
  title: z.string().trim().min(2).max(120),
  /** Outlets of one brand share a key, e.g. "starbucks". Lowercase letters, digits, underscores. */
  brandKey: z
    .string()
    .trim()
    .regex(/^[a-z0-9_]{2,40}$/, "Use lowercase letters, digits and underscores")
    .nullable()
    .optional(),
  shortSummary: z.string().trim().min(10).max(400),
  categoryId: z.string().min(1).max(64),
  tagIds: tagList,
  moodTags: tagList,
  avoidConflicts: tagList,
  localityId: z.string().max(64).nullable(),
  lat: z.number().gte(-90).lte(90).nullable().optional(),
  lng: z.number().gte(-180).lte(180).nullable().optional(),
  recurringScheduleText: z.string().trim().max(200).nullable(),
  durationMinutes: nullableInt(2880),
  approxTravelMinutes: nullableInt(600),
  groupMin: nullableInt(500),
  groupMax: nullableInt(500),
  priceMinPaise: nullableInt(10_000_000),
  priceMaxPaise: nullableInt(10_000_000),
  priceUnit: z.enum(["per_person", "group_total", "free"]).nullable(),
  mandatoryFeeNote: z.string().trim().max(200).nullable(),
  ageMin: z.number().int().min(0).max(99).nullable(),
  ageNote: z.string().trim().max(200).nullable(),
  indoorOutdoor: z.enum(["indoor", "outdoor", "mixed"]).nullable(),
  bookingRequired: z.boolean().nullable(),
  officialUrl: z
    .string()
    .url()
    .refine((u) => u.startsWith("https://") || u.startsWith("http://"), "Must be an http(s) URL"),
  permissionStatus: z.enum(["demo_only", "permitted", "revoked"]),
  dataStatus: z.enum(["verified_current", "source_listed", "needs_confirmation", "expired"]),
  validUntil: z.string().datetime({ offset: true }).nullable(),
  /** Sets checkedAt = now. */
  markVerified: z.boolean().optional(),
};

type ProvenanceCheck = {
  permissionStatus?: string;
  dataStatus?: string;
  officialUrl?: string;
  priceMinPaise?: number | null;
  priceMaxPaise?: number | null;
};

function checkProvenance(v: ProvenanceCheck, ctx: z.RefinementCtx) {
  if (v.permissionStatus === "demo_only" && v.dataStatus === "verified_current") {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["dataStatus"],
      message: "Demo-only records can never be marked verified_current.",
    });
  }
  if (v.permissionStatus === "permitted" && v.officialUrl?.includes("example.org")) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["officialUrl"],
      message: "Permitted records need a real official URL, not a placeholder.",
    });
  }
  if (
    v.priceMinPaise != null &&
    v.priceMaxPaise != null &&
    v.priceMinPaise > v.priceMaxPaise
  ) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["priceMaxPaise"],
      message: "Max price must be ≥ min price.",
    });
  }
}

export const adminActivityPatchSchema = z
  .object(adminActivityFields)
  .partial()
  .strict()
  .superRefine(checkProvenance);

export const adminActivityCreateSchema = z
  .object({
    ...adminActivityFields,
    kind: z.enum(["place", "event", "recurring_activity"]),
    sourceId: z.string().min(1).max(64),
    sourceLicense: z.string().trim().min(2).max(120),
    /** When promoting an imported record (e.g. "osm:way/123"). */
    candidateId: z.string().max(200).optional(),
  })
  .strict()
  .superRefine(checkProvenance);

export const adminCandidateStatusSchema = z.object({
  status: z.enum(["pending", "rejected"]),
});

export const adminLoginSchema = z.object({
  password: z.string().min(1).max(256),
});

export const adminResolveReportSchema = z.object({
  resolutionNote: z.string().trim().max(300).nullable().optional(),
});

export type AdminActivityPatch = z.infer<typeof adminActivityPatchSchema>;
export type AdminActivityCreate = z.infer<typeof adminActivityCreateSchema>;
