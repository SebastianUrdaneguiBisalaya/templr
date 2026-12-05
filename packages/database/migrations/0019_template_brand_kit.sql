ALTER TABLE "templates" ADD COLUMN "brand_kit_id" uuid;--> statement-breakpoint
ALTER TABLE "templates" ADD CONSTRAINT "templates_brand_kit_id_brand_kits_id_fk" FOREIGN KEY ("brand_kit_id") REFERENCES "public"."brand_kits"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
-- The live_templates view keeps the columns the table had when it was created: re-create it so it shows the new column.
SELECT templr_create_live_view('templates');
