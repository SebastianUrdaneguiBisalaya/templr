CREATE TABLE "billing_tiers" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"key" text NOT NULL,
	"name" text NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	"max_workspaces" integer,
	"max_editors_per_workspace" integer,
	"max_templates_per_workspace" integer,
	"max_api_keys_per_workspace" integer,
	"max_renders_per_month" integer,
	"max_rate_limit_per_minute" integer,
	"max_storage_bytes" bigint,
	"audit_retention_days" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "billing_tiers_key_unique" UNIQUE("key")
);
--> statement-breakpoint
ALTER TABLE "billing_plans" ADD COLUMN "tier_id" uuid;--> statement-breakpoint
ALTER TABLE "billing_subscriptions" ADD COLUMN "paid_until" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "billing_plans" ADD CONSTRAINT "billing_plans_tier_id_billing_tiers_id_fk" FOREIGN KEY ("tier_id") REFERENCES "public"."billing_tiers"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
-- Until now the end of the paid period was the next charge.
UPDATE "billing_subscriptions" SET "paid_until" = "next_payment_at" WHERE "status" <> 'cancelled';--> statement-breakpoint
-- The initial tiers; their quotas can be changed later with `billing:upsert-tier`.
INSERT INTO "billing_tiers" ("key", "name", "position", "max_workspaces", "max_editors_per_workspace", "max_templates_per_workspace", "max_api_keys_per_workspace", "max_renders_per_month", "max_rate_limit_per_minute", "max_storage_bytes", "audit_retention_days") VALUES
	('pro', 'Pro', 0, 3, 5, 100, 10, 50000, 600, 2147483648, 90),
	('agency', 'Agency', 1, 15, 25, NULL, NULL, 500000, 3000, 21474836480, 365)
ON CONFLICT ("key") DO NOTHING;
