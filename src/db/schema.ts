import type { OpeningHours } from "@/domain/hours";
import {
  pgTable,
  text,
  integer,
  boolean,
  timestamp,
  jsonb,
  index,
  primaryKey,
  uniqueIndex,
  doublePrecision,
} from "drizzle-orm/pg-core";

export const cities = pgTable("cities", {
  id: text("id").primaryKey(), // e.g. "hyd"
  name: text("name").notNull(),
  country: text("country").notNull(),
  timezone: text("timezone").notNull(), // e.g. "Asia/Kolkata"
  defaultCurrency: text("default_currency").notNull().default("INR"),
  displayNames: jsonb("display_names").$type<Record<string, string>>().notNull(),
  active: boolean("active").notNull().default(true),
});

export const localities = pgTable("localities", {
  id: text("id").primaryKey(),
  cityId: text("city_id")
    .notNull()
    .references(() => cities.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  areaType: text("area_type").notNull(), // "neighborhood" | "landmark" | "hub"
  provenanceNote: text("provenance_note").notNull(),
  lat: doublePrecision("lat"),
  lng: doublePrecision("lng"),
});

export const sources = pgTable("sources", {
  id: text("id").primaryKey(),
  providerName: text("provider_name").notNull(),
  sourceType: text("source_type").notNull(), // "demo_fixture" | "organizer_submitted" | "official_tourism" | "osm_odbl" | "overture_cdla" | "event_partner" | "rally_research"
  termsUrl: text("terms_url"),
  allowedFields: jsonb("allowed_fields").$type<string[]>().notNull(),
  retentionPolicy: text("retention_policy").notNull(),
  attributionText: text("attribution_text").notNull(),
  permissionState: text("permission_state").notNull(), // "demo_only" | "permitted" | "pending" | "revoked"
  checkedAt: timestamp("checked_at", { withTimezone: true }).notNull(),
  notes: text("notes"),
});

export const venues = pgTable("venues", {
  id: text("id").primaryKey(),
  cityId: text("city_id")
    .notNull()
    .references(() => cities.id, { onDelete: "cascade" }),
  localityId: text("locality_id").references(() => localities.id, {
    onDelete: "set null",
  }),
  name: text("name").notNull(),
  category: text("category").notNull(),
  addressLabel: text("address_label").notNull(),
  officialUrl: text("official_url").notNull(),
  sourceId: text("source_id")
    .notNull()
    .references(() => sources.id),
  license: text("license").notNull(),
  checkedAt: timestamp("checked_at", { withTimezone: true }).notNull(),
  accessibilityNotes: text("accessibility_notes"),
  operatingNotes: text("operating_notes"),
});

export const destinations = pgTable("destinations", {
  id: text("id").primaryKey(),
  originCityId: text("origin_city_id")
    .notNull()
    .references(() => cities.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  region: text("region").notNull(),
  minDurationHours: integer("min_duration_hours").notNull(),
  maxDurationHours: integer("max_duration_hours").notNull(),
  approxTravelTimeLabel: text("approx_travel_time_label"),
  transportNotes: text("transport_notes").notNull(),
  seasonNotes: text("season_notes"),
  officialUrl: text("official_url").notNull(),
  sourceId: text("source_id")
    .notNull()
    .references(() => sources.id),
  checkedAt: timestamp("checked_at", { withTimezone: true }).notNull(),
});

export const activities = pgTable(
  "activities",
  {
    id: text("id").primaryKey(),
    kind: text("kind").notNull(), // "place" | "event" | "recurring_activity" | "destination_activity"
    title: text("title").notNull(),
    shortSummary: text("short_summary").notNull(),
    categoryId: text("category_id").notNull(),
    tagIds: jsonb("tag_ids").$type<string[]>().notNull(),
    moodTags: jsonb("mood_tags").$type<string[]>().notNull(),
    avoidConflicts: jsonb("avoid_conflicts").$type<string[]>().notNull().default([]),
    venueId: text("venue_id").references(() => venues.id, { onDelete: "set null" }),
    cityId: text("city_id")
      .notNull()
      .references(() => cities.id, { onDelete: "cascade" }),
    localityId: text("locality_id").references(() => localities.id, {
      onDelete: "set null",
    }),
    destinationId: text("destination_id").references(() => destinations.id, {
      onDelete: "set null",
    }),
    lat: doublePrecision("lat"),
    lng: doublePrecision("lng"),
    startAt: timestamp("start_at", { withTimezone: true }),
    endAt: timestamp("end_at", { withTimezone: true }),
    recurringScheduleText: text("recurring_schedule_text"),
    durationMinutes: integer("duration_minutes"),
    approxTravelMinutes: integer("approx_travel_minutes"),
    travelEstimateSource: text("travel_estimate_source"),
    groupMin: integer("group_min"),
    groupMax: integer("group_max"),
    // Money stored strictly in integer minor units (paise), nullable if unknown
    priceMinPaise: integer("price_min_paise"),
    priceMaxPaise: integer("price_max_paise"),
    priceUnit: text("price_unit"), // "per_person" | "group_total" | "free" | null
    currency: text("currency").notNull().default("INR"),
    mandatoryFeeNote: text("mandatory_fee_note"),
    ageMin: integer("age_min"),
    ageNote: text("age_note"),
    accessibilityTags: jsonb("accessibility_tags").$type<string[]>().notNull().default([]),
    indoorOutdoor: text("indoor_outdoor"), // "indoor" | "outdoor" | "mixed" | null
    bookingRequired: boolean("booking_required"),
    officialUrl: text("official_url").notNull(),
    // Outlets of one brand share this key; ranking shows only the nearest eligible one.
    brandKey: text("brand_key"),
    // Photo (self-hosted under /photos) and its required credit: author, licence, original page.
    imageUrl: text("image_url"),
    imageCredit: text("image_credit"),
    imageLicense: text("image_license"),
    imageSourceUrl: text("image_source_url"),
    // Extra photos (same credit as imageUrl), shown in the details popup
    imageGallery: jsonb("image_gallery").$type<string[]>(),
    // [{ days: [0..6], open: "HH:MM", close: "HH:MM" }] in IST; null = not confirmed
    openingHours: jsonb("opening_hours").$type<OpeningHours>(),
    sourceId: text("source_id")
      .notNull()
      .references(() => sources.id),
    sourceRecordId: text("source_record_id").notNull(),
    sourceLicense: text("source_license").notNull(),
    permissionStatus: text("permission_status").notNull(), // "demo_only" | "permitted" | "revoked"
    checkedAt: timestamp("checked_at", { withTimezone: true }).notNull(),
    validUntil: timestamp("valid_until", { withTimezone: true }),
    dataStatus: text("data_status").notNull(), // "verified_current" | "source_listed" | "needs_confirmation" | "expired"
  },
  (table) => [
    index("activities_city_status_idx").on(table.cityId, table.dataStatus),
    index("activities_valid_until_idx").on(table.validUntil),
  ],
);

export const plans = pgTable(
  "plans",
  {
    id: text("id").primaryKey(),
    shareTokenHash: text("share_token_hash").notNull().unique(),
    hostTokenHash: text("host_token_hash").notNull(),
    cityId: text("city_id")
      .notNull()
      .references(() => cities.id),
    outingScope: text("outing_scope").notNull(), // "local" | "day_trip"
    originLocalityId: text("origin_locality_id").references(() => localities.id, {
      onDelete: "set null",
    }),
    originLabel: text("origin_label").notNull(),
    outingStart: timestamp("outing_start", { withTimezone: true }).notNull(),
    outingEnd: timestamp("outing_end", { withTimezone: true }),
    durationMinutes: integer("duration_minutes").notNull(),
    groupSize: integer("group_size").notNull(),
    travelMode: text("travel_mode").notNull(), // "cab_auto" | "metro_bus" | "two_wheeler" | "walking" | "any"
    maxTravelMinutes: integer("max_travel_minutes").notNull(),
    budgetMode: text("budget_mode").notNull(), // "per_person" | "group_total"
    budgetAmountPaise: integer("budget_amount_paise").notNull(),
    budgetCurrency: text("budget_currency").notNull().default("INR"),
    transportIncluded: boolean("transport_included").notNull().default(false),
    brokeMode: boolean("broke_mode").notNull().default(false),
    rainPlan: boolean("rain_plan").notNull().default(false),
    includeUnconfirmedPrices: boolean("include_unconfirmed_prices").notNull().default(false),
    status: text("status").notNull().default("active"), // "active" | "deleted" | "expired"
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  },
  (table) => [index("plans_expires_at_idx").on(table.expiresAt)],
);

export const participants = pgTable(
  "participants",
  {
    id: text("id").primaryKey(),
    planId: text("plan_id")
      .notNull()
      .references(() => plans.id, { onDelete: "cascade" }),
    displayLabel: text("display_label").notNull(),
    // SHA-256 of the participant's private token (lets them edit/leave/vote).
    tokenHash: text("token_hash"),
    isHost: boolean("is_host").notNull().default(false),
    mood: text("mood"),
    interestTagIds: jsonb("interest_tag_ids").$type<string[]>().notNull().default([]),
    mustHaveTagIds: jsonb("must_have_tag_ids").$type<string[]>().notNull().default([]),
    avoidTagIds: jsonb("avoid_tag_ids").$type<string[]>().notNull().default([]),
    optionalHintText: text("optional_hint_text"),
    joinedAt: timestamp("joined_at", { withTimezone: true }).notNull().defaultNow(),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
  },
  (table) => [
    index("participants_plan_id_idx").on(table.planId),
    uniqueIndex("participants_token_hash_idx").on(table.tokenHash),
  ],
);

export const feedback = pgTable(
  "feedback",
  {
    id: text("id").primaryKey(),
    planId: text("plan_id")
      .notNull()
      .references(() => plans.id, { onDelete: "cascade" }),
    participantId: text("participant_id").references(() => participants.id, {
      onDelete: "set null",
    }),
    activityId: text("activity_id")
      .notNull()
      .references(() => activities.id, { onDelete: "cascade" }),
    value: text("value").notNull(), // "like" | "pass" | "not_for_us"
    reasonCode: text("reason_code"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("feedback_plan_activity_idx").on(table.planId, table.activityId),
    // One vote per participant per activity (a new vote replaces the old one).
    uniqueIndex("feedback_one_vote_idx").on(table.planId, table.participantId, table.activityId),
  ],
);

export const catalogReports = pgTable("catalog_reports", {
  id: text("id").primaryKey(),
  activityId: text("activity_id")
    .notNull()
    .references(() => activities.id, { onDelete: "cascade" }),
  fieldName: text("field_name").notNull(), // "price" | "hours" | "closed" | "age_rule" | "link" | "other"
  note: text("note"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  resolvedAt: timestamp("resolved_at", { withTimezone: true }),
  resolutionNote: text("resolution_note"),
});

/** Fixed-window rate-limit counters (shared across serverless instances). */
export const rateLimits = pgTable(
  "rate_limits",
  {
    key: text("key").notNull(),
    windowStart: timestamp("window_start", { withTimezone: true }).notNull(),
    count: integer("count").notNull().default(0),
  },
  (table) => [primaryKey({ columns: [table.key, table.windowStart] })],
);

/** Precomputed origin-locality → activity travel times (minutes) per mode. */
export const travelTimes = pgTable(
  "travel_times",
  {
    originLocalityId: text("origin_locality_id")
      .notNull()
      .references(() => localities.id, { onDelete: "cascade" }),
    activityId: text("activity_id")
      .notNull()
      .references(() => activities.id, { onDelete: "cascade" }),
    mode: text("mode").notNull(), // "cab_auto" | "two_wheeler" | "walking" | "metro_bus"
    minutes: integer("minutes").notNull(),
    distanceMeters: integer("distance_meters"),
    source: text("source").notNull(), // e.g. "valhalla_osm"
    computedAt: timestamp("computed_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.originLocalityId, table.activityId, table.mode] }),
  ],
);

/** Raw records pulled from open datasets, awaiting admin review before entering the catalog. */
export const catalogCandidates = pgTable(
  "catalog_candidates",
  {
    id: text("id").primaryKey(), // e.g. "osm:node/123"
    sourceId: text("source_id").notNull(), // e.g. "src_osm"
    sourceLicense: text("source_license").notNull(),
    name: text("name").notNull(),
    suggestedCategoryId: text("suggested_category_id"),
    rawTags: jsonb("raw_tags").$type<Record<string, string>>().notNull(),
    lat: doublePrecision("lat").notNull(),
    lng: doublePrecision("lng").notNull(),
    website: text("website"),
    openingHours: text("opening_hours"),
    feeTag: text("fee_tag"),
    status: text("status").notNull().default("pending"), // "pending" | "promoted" | "rejected"
    promotedActivityId: text("promoted_activity_id"),
    importedAt: timestamp("imported_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("catalog_candidates_status_idx").on(table.status)],
);
