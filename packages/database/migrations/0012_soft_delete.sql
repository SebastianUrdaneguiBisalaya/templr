ALTER TABLE "user" DROP CONSTRAINT "user_email_unique";--> statement-breakpoint
ALTER TABLE "assets" ADD COLUMN "deleted_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "apikey" ADD COLUMN "deleted_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "member" ADD COLUMN "deleted_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "user" ADD COLUMN "deleted_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "components" ADD COLUMN "deleted_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "template_versions" ADD COLUMN "deleted_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "templates" ADD COLUMN "deleted_at" timestamp with time zone;--> statement-breakpoint
CREATE UNIQUE INDEX "user_email_unique" ON "user" USING btree ("email") WHERE "user"."deleted_at" is null;--> statement-breakpoint
-- Soft delete (see src/schema/soft-delete.ts): every DELETE on a live_<table> view sets deleted_at instead.
CREATE OR REPLACE FUNCTION "templr_soft_delete"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
	EXECUTE format('UPDATE %I SET deleted_at = now() WHERE id = $1 AND deleted_at IS NULL', TG_ARGV[0]) USING OLD.id;
	RETURN OLD;
END;
$$;--> statement-breakpoint
-- Creates (or re-creates, after a column is added to the table) the live_<table> view and its soft delete trigger.
CREATE OR REPLACE FUNCTION "templr_create_live_view"(base text) RETURNS void LANGUAGE plpgsql AS $$
BEGIN
	EXECUTE format('CREATE OR REPLACE VIEW %I AS SELECT * FROM %I WHERE deleted_at IS NULL', 'live_' || base, base);
	EXECUTE format('CREATE OR REPLACE TRIGGER %I INSTEAD OF DELETE ON %I FOR EACH ROW EXECUTE FUNCTION templr_soft_delete(%L)', 'live_' || base || '_soft_delete', 'live_' || base, base);
END;
$$;--> statement-breakpoint
SELECT templr_create_live_view('apikey');--> statement-breakpoint
SELECT templr_create_live_view('assets');--> statement-breakpoint
SELECT templr_create_live_view('components');--> statement-breakpoint
SELECT templr_create_live_view('member');--> statement-breakpoint
SELECT templr_create_live_view('template_versions');--> statement-breakpoint
SELECT templr_create_live_view('templates');--> statement-breakpoint
SELECT templr_create_live_view('user');
