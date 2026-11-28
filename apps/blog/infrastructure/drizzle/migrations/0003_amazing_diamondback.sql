CREATE TYPE "public"."Source" AS ENUM('NOTION', 'MARKDOWN');--> statement-breakpoint
CREATE TABLE "content_imports" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"commit_sha" text NOT NULL,
	"format_version" integer NOT NULL,
	"upserted_count" integer NOT NULL,
	"unpublished_count" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
DROP INDEX "Post_uuid_key";--> statement-breakpoint
ALTER TABLE "Post" ADD COLUMN "source" "Source" DEFAULT 'NOTION' NOT NULL;--> statement-breakpoint
ALTER TABLE "Post" ADD COLUMN "locale" text DEFAULT 'ja' NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "Post_uuid_locale_key" ON "Post" USING btree ("uuid","locale");