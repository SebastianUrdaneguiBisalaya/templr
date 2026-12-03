CREATE TABLE "platform_templates" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"key" text NOT NULL,
	"category" text NOT NULL,
	"subject" text NOT NULL,
	"document" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "platform_templates_key_unique" UNIQUE("key")
);
--> statement-breakpoint
CREATE INDEX "platform_templates_category_idx" ON "platform_templates" USING btree ("category");