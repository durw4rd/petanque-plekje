CREATE TYPE "public"."spot_edit_kind" AS ENUM('create', 'description', 'photo_add', 'photo_remove', 'moderation');--> statement-breakpoint
CREATE TYPE "public"."spot_source" AS ENUM('amsterdam', 'community');--> statement-breakpoint
CREATE TABLE "spot_edits" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"spot_id" uuid NOT NULL,
	"user_id" text,
	"kind" "spot_edit_kind" NOT NULL,
	"before" jsonb,
	"after" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "spot_photos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"spot_id" uuid NOT NULL,
	"user_id" text NOT NULL,
	"blob_pathname" text NOT NULL,
	"width" integer NOT NULL,
	"height" integer NOT NULL,
	"status" "content_status" DEFAULT 'published' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "spot_photos_blobPathname_unique" UNIQUE("blob_pathname")
);
--> statement-breakpoint
ALTER TABLE "spots" ADD COLUMN "source" "spot_source" DEFAULT 'amsterdam' NOT NULL;--> statement-breakpoint
ALTER TABLE "spots" ADD COLUMN "added_by" text;--> statement-breakpoint
ALTER TABLE "spots" ADD COLUMN "description" text;--> statement-breakpoint
ALTER TABLE "spots" ADD COLUMN "description_updated_by" text;--> statement-breakpoint
ALTER TABLE "spots" ADD COLUMN "description_updated_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "spot_edits" ADD CONSTRAINT "spot_edits_spot_id_spots_id_fk" FOREIGN KEY ("spot_id") REFERENCES "public"."spots"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "spot_edits" ADD CONSTRAINT "spot_edits_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "spot_photos" ADD CONSTRAINT "spot_photos_spot_id_spots_id_fk" FOREIGN KEY ("spot_id") REFERENCES "public"."spots"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "spot_photos" ADD CONSTRAINT "spot_photos_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "spot_edits_spot_idx" ON "spot_edits" USING btree ("spot_id","created_at");--> statement-breakpoint
CREATE INDEX "spot_edits_user_idx" ON "spot_edits" USING btree ("user_id","created_at");--> statement-breakpoint
CREATE INDEX "spot_photos_spot_idx" ON "spot_photos" USING btree ("spot_id","created_at");--> statement-breakpoint
CREATE INDEX "spot_photos_user_idx" ON "spot_photos" USING btree ("user_id");--> statement-breakpoint
ALTER TABLE "spots" ADD CONSTRAINT "spots_added_by_user_id_fk" FOREIGN KEY ("added_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "spots" ADD CONSTRAINT "spots_description_updated_by_user_id_fk" FOREIGN KEY ("description_updated_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;