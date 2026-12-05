ALTER TABLE "assets" ADD COLUMN "preview_key" text;--> statement-breakpoint
-- The live_assets view re-created so it shows the new column.
SELECT templr_create_live_view('assets');