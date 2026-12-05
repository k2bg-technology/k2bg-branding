CREATE TYPE "public"."AffiliateType" AS ENUM('BANNER', 'PRODUCT', 'TEXT', 'SUB_PROVIDER');--> statement-breakpoint
CREATE TYPE "public"."MediaType" AS ENUM('IMAGE', 'VIDEO');--> statement-breakpoint
CREATE TABLE "affiliates" (
	"id" uuid PRIMARY KEY NOT NULL,
	"source" "Source" NOT NULL,
	"type" "AffiliateType" NOT NULL,
	"name" text NOT NULL,
	"target_url" text NOT NULL,
	"provider" text NOT NULL,
	"provider_color" text,
	"image_provider" text,
	"image_source_url" text,
	"image_width" bigint,
	"image_height" bigint,
	"sub_provider_ids" uuid[],
	"archived_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone NOT NULL,
	CONSTRAINT "affiliates_has_image_check" CHECK ("affiliates"."type" NOT IN ('BANNER', 'PRODUCT') OR (
        "affiliates"."image_source_url" IS NOT NULL AND "affiliates"."image_width" IS NOT NULL
        AND "affiliates"."image_height" IS NOT NULL
      )),
	CONSTRAINT "affiliates_has_provider_color_check" CHECK ("affiliates"."type" NOT IN ('PRODUCT', 'SUB_PROVIDER') OR "affiliates"."provider_color" IS NOT NULL),
	CONSTRAINT "affiliates_has_product_fields_check" CHECK ("affiliates"."type" <> 'PRODUCT' OR (
        "affiliates"."image_provider" IS NOT NULL AND "affiliates"."sub_provider_ids" IS NOT NULL
      ))
);
--> statement-breakpoint
CREATE TABLE "media" (
	"id" uuid PRIMARY KEY NOT NULL,
	"source" "Source" NOT NULL,
	"type" "MediaType" NOT NULL,
	"name" text NOT NULL,
	"source_file" text,
	"source_url" text,
	"target_url" text,
	"extension" text,
	"width" bigint NOT NULL,
	"height" bigint NOT NULL,
	"archived_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone NOT NULL,
	CONSTRAINT "media_has_source_check" CHECK ("media"."source_file" IS NOT NULL OR "media"."source_url" IS NOT NULL)
);
