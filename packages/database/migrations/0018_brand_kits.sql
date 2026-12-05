CREATE TABLE "brand_kits" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"workspace_id" uuid NOT NULL,
	"name" text NOT NULL,
	"is_default" boolean DEFAULT false NOT NULL,
	"settings" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "brand_kits" ADD CONSTRAINT "brand_kits_workspace_id_organization_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "brand_kits_workspace_id_idx" ON "brand_kits" USING btree ("workspace_id");--> statement-breakpoint
CREATE UNIQUE INDEX "brand_kits_workspace_id_default_idx" ON "brand_kits" USING btree ("workspace_id") WHERE "brand_kits"."is_default" AND "brand_kits"."deleted_at" IS NULL;--> statement-breakpoint
-- Soft delete for brand kits.
SELECT templr_create_live_view('brand_kits');
