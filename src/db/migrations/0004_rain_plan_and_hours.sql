ALTER TABLE "activities" ADD COLUMN "opening_hours" jsonb;--> statement-breakpoint
ALTER TABLE "plans" ADD COLUMN "rain_plan" boolean DEFAULT false NOT NULL;