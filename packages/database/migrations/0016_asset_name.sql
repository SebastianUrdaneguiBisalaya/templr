ALTER TABLE "assets" ADD COLUMN "name" text;--> statement-breakpoint
-- The live_assets view keeps the columns the table had when it was created: re-create it so it shows the new column.
SELECT templr_create_live_view('assets');
