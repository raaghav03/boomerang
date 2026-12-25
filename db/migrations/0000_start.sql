CREATE TABLE "people" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"key_hash" text NOT NULL,
	"drift_key" text NOT NULL,
	"saved" jsonb NOT NULL,
	"timezone" text DEFAULT 'Asia/Kolkata' NOT NULL,
	"push" jsonb,
	"drift_id" uuid,
	"drift_at" timestamp with time zone,
	"drift_event" text,
	"nudge_day" text,
	"nudge_count" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "people_keyHash_unique" UNIQUE("key_hash"),
	CONSTRAINT "people_driftKey_unique" UNIQUE("drift_key")
);
--> statement-breakpoint
CREATE TABLE "settings" (
	"name" text PRIMARY KEY NOT NULL,
	"value" jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "spending" (
	"day" text NOT NULL,
	"who" text NOT NULL,
	"paise" integer NOT NULL,
	CONSTRAINT "spending_day_who_pk" PRIMARY KEY("day","who")
);
