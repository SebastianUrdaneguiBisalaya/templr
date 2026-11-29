CREATE TABLE "workspace_api_settings" (
	"workspace_id" uuid PRIMARY KEY NOT NULL,
	"rate_limit_enabled" boolean DEFAULT false NOT NULL,
	"rate_limit_max" integer,
	"rate_limit_window_seconds" integer,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "workspace_api_settings_rate_limit_check" CHECK (not "workspace_api_settings"."rate_limit_enabled" or ("workspace_api_settings"."rate_limit_max" > 0 and "workspace_api_settings"."rate_limit_window_seconds" > 0))
);
--> statement-breakpoint
ALTER TABLE "workspace_api_settings" ADD CONSTRAINT "workspace_api_settings_workspace_id_organization_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;