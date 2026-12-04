CREATE TABLE "billing_render_usage" (
	"user_id" uuid NOT NULL,
	"month" date NOT NULL,
	"renders" integer DEFAULT 0 NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "billing_render_usage_user_id_month_pk" PRIMARY KEY("user_id","month")
);
--> statement-breakpoint
ALTER TABLE "billing_render_usage" ADD CONSTRAINT "billing_render_usage_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;