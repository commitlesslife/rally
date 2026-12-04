CREATE TABLE "activities" (
	"id" text PRIMARY KEY NOT NULL,
	"kind" text NOT NULL,
	"title" text NOT NULL,
	"short_summary" text NOT NULL,
	"category_id" text NOT NULL,
	"tag_ids" jsonb NOT NULL,
	"mood_tags" jsonb NOT NULL,
	"avoid_conflicts" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"venue_id" text,
	"city_id" text NOT NULL,
	"locality_id" text,
	"destination_id" text,
	"lat" double precision,
	"lng" double precision,
	"start_at" timestamp with time zone,
	"end_at" timestamp with time zone,
	"recurring_schedule_text" text,
	"duration_minutes" integer,
	"approx_travel_minutes" integer,
	"travel_estimate_source" text,
	"group_min" integer,
	"group_max" integer,
	"price_min_paise" integer,
	"price_max_paise" integer,
	"price_unit" text,
	"currency" text DEFAULT 'INR' NOT NULL,
	"mandatory_fee_note" text,
	"age_min" integer,
	"age_note" text,
	"accessibility_tags" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"indoor_outdoor" text,
	"booking_required" boolean,
	"official_url" text NOT NULL,
	"source_id" text NOT NULL,
	"source_record_id" text NOT NULL,
	"source_license" text NOT NULL,
	"permission_status" text NOT NULL,
	"checked_at" timestamp with time zone NOT NULL,
	"valid_until" timestamp with time zone,
	"data_status" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "catalog_candidates" (
	"id" text PRIMARY KEY NOT NULL,
	"source_id" text NOT NULL,
	"source_license" text NOT NULL,
	"name" text NOT NULL,
	"suggested_category_id" text,
	"raw_tags" jsonb NOT NULL,
	"lat" double precision NOT NULL,
	"lng" double precision NOT NULL,
	"website" text,
	"opening_hours" text,
	"fee_tag" text,
	"status" text DEFAULT 'pending' NOT NULL,
	"promoted_activity_id" text,
	"imported_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "catalog_reports" (
	"id" text PRIMARY KEY NOT NULL,
	"activity_id" text NOT NULL,
	"field_name" text NOT NULL,
	"note" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"resolved_at" timestamp with time zone,
	"resolution_note" text
);
--> statement-breakpoint
CREATE TABLE "cities" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"country" text NOT NULL,
	"timezone" text NOT NULL,
	"default_currency" text DEFAULT 'INR' NOT NULL,
	"display_names" jsonb NOT NULL,
	"active" boolean DEFAULT true NOT NULL
);
--> statement-breakpoint
CREATE TABLE "destinations" (
	"id" text PRIMARY KEY NOT NULL,
	"origin_city_id" text NOT NULL,
	"name" text NOT NULL,
	"region" text NOT NULL,
	"min_duration_hours" integer NOT NULL,
	"max_duration_hours" integer NOT NULL,
	"approx_travel_time_label" text,
	"transport_notes" text NOT NULL,
	"season_notes" text,
	"official_url" text NOT NULL,
	"source_id" text NOT NULL,
	"checked_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "feedback" (
	"id" text PRIMARY KEY NOT NULL,
	"plan_id" text NOT NULL,
	"participant_id" text,
	"activity_id" text NOT NULL,
	"value" text NOT NULL,
	"reason_code" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "localities" (
	"id" text PRIMARY KEY NOT NULL,
	"city_id" text NOT NULL,
	"name" text NOT NULL,
	"area_type" text NOT NULL,
	"provenance_note" text NOT NULL,
	"lat" double precision,
	"lng" double precision
);
--> statement-breakpoint
CREATE TABLE "participants" (
	"id" text PRIMARY KEY NOT NULL,
	"plan_id" text NOT NULL,
	"display_label" text NOT NULL,
	"token_hash" text,
	"is_host" boolean DEFAULT false NOT NULL,
	"mood" text,
	"interest_tag_ids" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"must_have_tag_ids" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"avoid_tag_ids" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"optional_hint_text" text,
	"joined_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "plans" (
	"id" text PRIMARY KEY NOT NULL,
	"share_token_hash" text NOT NULL,
	"host_token_hash" text NOT NULL,
	"city_id" text NOT NULL,
	"outing_scope" text NOT NULL,
	"origin_locality_id" text,
	"origin_label" text NOT NULL,
	"outing_start" timestamp with time zone NOT NULL,
	"outing_end" timestamp with time zone,
	"duration_minutes" integer NOT NULL,
	"group_size" integer NOT NULL,
	"travel_mode" text NOT NULL,
	"max_travel_minutes" integer NOT NULL,
	"budget_mode" text NOT NULL,
	"budget_amount_paise" integer NOT NULL,
	"budget_currency" text DEFAULT 'INR' NOT NULL,
	"transport_included" boolean DEFAULT false NOT NULL,
	"broke_mode" boolean DEFAULT false NOT NULL,
	"include_unconfirmed_prices" boolean DEFAULT false NOT NULL,
	"status" text DEFAULT 'active' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	CONSTRAINT "plans_share_token_hash_unique" UNIQUE("share_token_hash")
);
--> statement-breakpoint
CREATE TABLE "rate_limits" (
	"key" text NOT NULL,
	"window_start" timestamp with time zone NOT NULL,
	"count" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "rate_limits_key_window_start_pk" PRIMARY KEY("key","window_start")
);
--> statement-breakpoint
CREATE TABLE "sources" (
	"id" text PRIMARY KEY NOT NULL,
	"provider_name" text NOT NULL,
	"source_type" text NOT NULL,
	"terms_url" text,
	"allowed_fields" jsonb NOT NULL,
	"retention_policy" text NOT NULL,
	"attribution_text" text NOT NULL,
	"permission_state" text NOT NULL,
	"checked_at" timestamp with time zone NOT NULL,
	"notes" text
);
--> statement-breakpoint
CREATE TABLE "travel_times" (
	"origin_locality_id" text NOT NULL,
	"activity_id" text NOT NULL,
	"mode" text NOT NULL,
	"minutes" integer NOT NULL,
	"distance_meters" integer,
	"source" text NOT NULL,
	"computed_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "travel_times_origin_locality_id_activity_id_mode_pk" PRIMARY KEY("origin_locality_id","activity_id","mode")
);
--> statement-breakpoint
CREATE TABLE "venues" (
	"id" text PRIMARY KEY NOT NULL,
	"city_id" text NOT NULL,
	"locality_id" text,
	"name" text NOT NULL,
	"category" text NOT NULL,
	"address_label" text NOT NULL,
	"official_url" text NOT NULL,
	"source_id" text NOT NULL,
	"license" text NOT NULL,
	"checked_at" timestamp with time zone NOT NULL,
	"accessibility_notes" text,
	"operating_notes" text
);
--> statement-breakpoint
ALTER TABLE "activities" ADD CONSTRAINT "activities_venue_id_venues_id_fk" FOREIGN KEY ("venue_id") REFERENCES "public"."venues"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "activities" ADD CONSTRAINT "activities_city_id_cities_id_fk" FOREIGN KEY ("city_id") REFERENCES "public"."cities"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "activities" ADD CONSTRAINT "activities_locality_id_localities_id_fk" FOREIGN KEY ("locality_id") REFERENCES "public"."localities"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "activities" ADD CONSTRAINT "activities_destination_id_destinations_id_fk" FOREIGN KEY ("destination_id") REFERENCES "public"."destinations"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "activities" ADD CONSTRAINT "activities_source_id_sources_id_fk" FOREIGN KEY ("source_id") REFERENCES "public"."sources"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "catalog_reports" ADD CONSTRAINT "catalog_reports_activity_id_activities_id_fk" FOREIGN KEY ("activity_id") REFERENCES "public"."activities"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "destinations" ADD CONSTRAINT "destinations_origin_city_id_cities_id_fk" FOREIGN KEY ("origin_city_id") REFERENCES "public"."cities"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "destinations" ADD CONSTRAINT "destinations_source_id_sources_id_fk" FOREIGN KEY ("source_id") REFERENCES "public"."sources"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "feedback" ADD CONSTRAINT "feedback_plan_id_plans_id_fk" FOREIGN KEY ("plan_id") REFERENCES "public"."plans"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "feedback" ADD CONSTRAINT "feedback_participant_id_participants_id_fk" FOREIGN KEY ("participant_id") REFERENCES "public"."participants"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "feedback" ADD CONSTRAINT "feedback_activity_id_activities_id_fk" FOREIGN KEY ("activity_id") REFERENCES "public"."activities"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "localities" ADD CONSTRAINT "localities_city_id_cities_id_fk" FOREIGN KEY ("city_id") REFERENCES "public"."cities"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "participants" ADD CONSTRAINT "participants_plan_id_plans_id_fk" FOREIGN KEY ("plan_id") REFERENCES "public"."plans"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "plans" ADD CONSTRAINT "plans_city_id_cities_id_fk" FOREIGN KEY ("city_id") REFERENCES "public"."cities"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "plans" ADD CONSTRAINT "plans_origin_locality_id_localities_id_fk" FOREIGN KEY ("origin_locality_id") REFERENCES "public"."localities"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "travel_times" ADD CONSTRAINT "travel_times_origin_locality_id_localities_id_fk" FOREIGN KEY ("origin_locality_id") REFERENCES "public"."localities"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "travel_times" ADD CONSTRAINT "travel_times_activity_id_activities_id_fk" FOREIGN KEY ("activity_id") REFERENCES "public"."activities"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "venues" ADD CONSTRAINT "venues_city_id_cities_id_fk" FOREIGN KEY ("city_id") REFERENCES "public"."cities"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "venues" ADD CONSTRAINT "venues_locality_id_localities_id_fk" FOREIGN KEY ("locality_id") REFERENCES "public"."localities"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "venues" ADD CONSTRAINT "venues_source_id_sources_id_fk" FOREIGN KEY ("source_id") REFERENCES "public"."sources"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "activities_city_status_idx" ON "activities" USING btree ("city_id","data_status");--> statement-breakpoint
CREATE INDEX "activities_valid_until_idx" ON "activities" USING btree ("valid_until");--> statement-breakpoint
CREATE INDEX "catalog_candidates_status_idx" ON "catalog_candidates" USING btree ("status");--> statement-breakpoint
CREATE INDEX "feedback_plan_activity_idx" ON "feedback" USING btree ("plan_id","activity_id");--> statement-breakpoint
CREATE UNIQUE INDEX "feedback_one_vote_idx" ON "feedback" USING btree ("plan_id","participant_id","activity_id");--> statement-breakpoint
CREATE INDEX "participants_plan_id_idx" ON "participants" USING btree ("plan_id");--> statement-breakpoint
CREATE UNIQUE INDEX "participants_token_hash_idx" ON "participants" USING btree ("token_hash");--> statement-breakpoint
CREATE INDEX "plans_expires_at_idx" ON "plans" USING btree ("expires_at");