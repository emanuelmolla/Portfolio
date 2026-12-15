CREATE TYPE "public"."availability" AS ENUM('open', 'selective', 'not-looking');--> statement-breakpoint
CREATE TYPE "public"."body_format" AS ENUM('markdown');--> statement-breakpoint
CREATE TYPE "public"."date_precision" AS ENUM('day', 'month', 'year');--> statement-breakpoint
CREATE TYPE "public"."experience_section" AS ENUM('work', 'education', 'coop', 'award', 'certificate', 'volunteer');--> statement-breakpoint
CREATE TYPE "public"."lifecycle" AS ENUM('active', 'shipped', 'archived', 'experiment');--> statement-breakpoint
CREATE TYPE "public"."link_kind" AS ENUM('repo', 'live', 'demo', 'writeup', 'pr', 'github', 'linkedin', 'email', 'x', 'lichess', 'resume', 'other');--> statement-breakpoint
CREATE TYPE "public"."page_status" AS ENUM('draft', 'published', 'unlisted');--> statement-breakpoint
CREATE TYPE "public"."publish_status" AS ENUM('draft', 'published');--> statement-breakpoint
CREATE TYPE "public"."sort_mode" AS ENUM('date-desc', 'alpha');--> statement-breakpoint
CREATE TYPE "public"."tech_category" AS ENUM('Language', 'Framework', 'Database', 'Infrastructure', 'Tool');--> statement-breakpoint
CREATE TYPE "public"."work_kind" AS ENUM('software', 'writing', 'photo', 'chess', 'other');--> statement-breakpoint
CREATE TABLE "experience" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"section" "experience_section" NOT NULL,
	"sort_mode" "sort_mode" DEFAULT 'date-desc' NOT NULL,
	"org" text NOT NULL,
	"role" text NOT NULL,
	"location" text,
	"employment_type" text,
	"url" text,
	"start_date" date,
	"end_date" date,
	"current" boolean DEFAULT false NOT NULL,
	"summary" text,
	"highlights" text[] DEFAULT '{}' NOT NULL,
	"links" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"order" integer DEFAULT 0 NOT NULL,
	"status" "publish_status" DEFAULT 'published' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "experience_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "experience_tech" (
	"experience_id" uuid NOT NULL,
	"tech_id" uuid NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "experience_tech_experience_id_tech_id_pk" PRIMARY KEY("experience_id","tech_id")
);
--> statement-breakpoint
CREATE TABLE "messages" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"email" text NOT NULL,
	"message" text NOT NULL,
	"contact_consent" boolean DEFAULT false NOT NULL,
	"read" boolean DEFAULT false NOT NULL,
	"archived" boolean DEFAULT false NOT NULL,
	"spam" boolean DEFAULT false NOT NULL,
	"source_page" text,
	"referrer" text,
	"user_agent" text,
	"country" text,
	"ip_hash" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "pages" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"previous_slugs" text[] DEFAULT '{}' NOT NULL,
	"title" text NOT NULL,
	"body" text DEFAULT '' NOT NULL,
	"body_format" "body_format" DEFAULT 'markdown' NOT NULL,
	"sections" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"status" "page_status" DEFAULT 'draft' NOT NULL,
	"in_nav" boolean DEFAULT false NOT NULL,
	"nav_order" integer DEFAULT 0 NOT NULL,
	"show_updated_at" boolean DEFAULT false NOT NULL,
	"seo" jsonb DEFAULT '{"title":null,"description":null,"ogImage":null,"canonicalUrl":null,"noindex":false}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "pages_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "posts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"previous_slugs" text[] DEFAULT '{}' NOT NULL,
	"title" text NOT NULL,
	"excerpt" text NOT NULL,
	"body" text DEFAULT '' NOT NULL,
	"body_format" "body_format" DEFAULT 'markdown' NOT NULL,
	"cover_image" jsonb,
	"tags" text[] DEFAULT '{}' NOT NULL,
	"status" "publish_status" DEFAULT 'draft' NOT NULL,
	"published_at" timestamp with time zone,
	"reading_minutes" integer DEFAULT 0 NOT NULL,
	"featured_order" integer,
	"related_work_id" uuid,
	"canonical_url" text,
	"views" integer DEFAULT 0 NOT NULL,
	"likes" integer DEFAULT 0 NOT NULL,
	"seo" jsonb DEFAULT '{"title":null,"description":null,"ogImage":null,"canonicalUrl":null,"noindex":false}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "posts_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "profile" (
	"id" text PRIMARY KEY DEFAULT 'current' NOT NULL,
	"name" text NOT NULL,
	"given_name" text DEFAULT '' NOT NULL,
	"family_name" text DEFAULT '' NOT NULL,
	"alternate_name" text,
	"headline" text NOT NULL,
	"bio" jsonb DEFAULT '{"short":"","long":""}'::jsonb NOT NULL,
	"location" jsonb DEFAULT '{"city":"","region":null,"country":""}'::jsonb NOT NULL,
	"avatar" jsonb,
	"links" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"availability" jsonb DEFAULT '{"status":"not-looking","availableFrom":null,"note":null}'::jsonb NOT NULL,
	"resume_url" text DEFAULT '/resume' NOT NULL,
	"interests" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"knows_about" text[] DEFAULT '{}' NOT NULL,
	"knows_language" text[] DEFAULT '{}' NOT NULL,
	"in_language" text DEFAULT 'en' NOT NULL,
	"seo" jsonb DEFAULT '{"title":null,"description":null,"ogImage":null,"canonicalUrl":null,"noindex":false}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "profile_singleton_check" CHECK ("profile"."id" = 'current')
);
--> statement-breakpoint
CREATE TABLE "redirects" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"from" text NOT NULL,
	"to" text NOT NULL,
	"status_code" integer DEFAULT 301 NOT NULL,
	"note" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "redirects_from_unique" UNIQUE("from"),
	CONSTRAINT "redirects_status_code_check" CHECK ("redirects"."status_code" in (301, 302))
);
--> statement-breakpoint
CREATE TABLE "resume" (
	"id" text PRIMARY KEY DEFAULT 'current' NOT NULL,
	"data" "bytea" NOT NULL,
	"content_type" text DEFAULT 'application/pdf' NOT NULL,
	"size" integer NOT NULL,
	"original_name" text,
	"indexable" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "resume_singleton_check" CHECK ("resume"."id" = 'current')
);
--> statement-breakpoint
CREATE TABLE "tech" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"name" text NOT NULL,
	"category" "tech_category" NOT NULL,
	"first_encounter" integer,
	"note" text,
	"rank" integer,
	"icon" jsonb DEFAULT '{"simpleIconsSlug":null,"devicon":null,"color":null}'::jsonb NOT NULL,
	"featured" boolean DEFAULT false NOT NULL,
	"order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "tech_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "theme_settings" (
	"id" text PRIMARY KEY DEFAULT 'current' NOT NULL,
	"default_theme" text DEFAULT 'clean' NOT NULL,
	"enabled_themes" text[] DEFAULT '{}' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "theme_settings_singleton_check" CHECK ("theme_settings"."id" = 'current')
);
--> statement-breakpoint
CREATE TABLE "work" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"previous_slugs" text[] DEFAULT '{}' NOT NULL,
	"kind" "work_kind" NOT NULL,
	"title" text NOT NULL,
	"summary" text NOT NULL,
	"body" text DEFAULT '' NOT NULL,
	"body_format" "body_format" DEFAULT 'markdown' NOT NULL,
	"problem" text,
	"outcome" text,
	"role" text,
	"is_group" boolean DEFAULT false NOT NULL,
	"team_size" integer,
	"start_date" date,
	"end_date" date,
	"date_precision" date_precision DEFAULT 'month' NOT NULL,
	"circa" boolean DEFAULT false NOT NULL,
	"date_override" text,
	"lifecycle" "lifecycle" DEFAULT 'shipped' NOT NULL,
	"status" "publish_status" DEFAULT 'draft' NOT NULL,
	"published_at" timestamp with time zone,
	"featured_order" integer,
	"tags" text[] DEFAULT '{}' NOT NULL,
	"links" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"cover_image" jsonb,
	"gallery" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"details" jsonb,
	"related_post_id" uuid,
	"seo" jsonb DEFAULT '{"title":null,"description":null,"ogImage":null,"canonicalUrl":null,"noindex":false}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "work_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
CREATE TABLE "work_tech" (
	"work_id" uuid NOT NULL,
	"tech_id" uuid NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "work_tech_work_id_tech_id_pk" PRIMARY KEY("work_id","tech_id")
);
--> statement-breakpoint
ALTER TABLE "experience_tech" ADD CONSTRAINT "experience_tech_experience_id_experience_id_fk" FOREIGN KEY ("experience_id") REFERENCES "public"."experience"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "experience_tech" ADD CONSTRAINT "experience_tech_tech_id_tech_id_fk" FOREIGN KEY ("tech_id") REFERENCES "public"."tech"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "posts" ADD CONSTRAINT "posts_related_work_id_work_id_fk" FOREIGN KEY ("related_work_id") REFERENCES "public"."work"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "work" ADD CONSTRAINT "work_related_post_id_posts_id_fk" FOREIGN KEY ("related_post_id") REFERENCES "public"."posts"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "work_tech" ADD CONSTRAINT "work_tech_work_id_work_id_fk" FOREIGN KEY ("work_id") REFERENCES "public"."work"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "work_tech" ADD CONSTRAINT "work_tech_tech_id_tech_id_fk" FOREIGN KEY ("tech_id") REFERENCES "public"."tech"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "experience_section_start_idx" ON "experience" USING btree ("section","start_date" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "experience_tech_tech_idx" ON "experience_tech" USING btree ("tech_id");--> statement-breakpoint
CREATE INDEX "messages_read_idx" ON "messages" USING btree ("read");--> statement-breakpoint
CREATE INDEX "messages_ip_hash_idx" ON "messages" USING btree ("ip_hash");--> statement-breakpoint
CREATE INDEX "messages_created_idx" ON "messages" USING btree ("created_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "pages_status_nav_idx" ON "pages" USING btree ("status","in_nav","nav_order");--> statement-breakpoint
CREATE INDEX "pages_previous_slugs_idx" ON "pages" USING gin ("previous_slugs");--> statement-breakpoint
CREATE INDEX "posts_status_published_idx" ON "posts" USING btree ("status","published_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "posts_tags_idx" ON "posts" USING gin ("tags");--> statement-breakpoint
CREATE INDEX "posts_previous_slugs_idx" ON "posts" USING gin ("previous_slugs");--> statement-breakpoint
CREATE INDEX "tech_featured_order_idx" ON "tech" USING btree ("featured","order");--> statement-breakpoint
CREATE INDEX "work_kind_status_published_idx" ON "work" USING btree ("kind","status","published_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "work_kind_featured_idx" ON "work" USING btree ("kind","featured_order");--> statement-breakpoint
CREATE INDEX "work_tags_idx" ON "work" USING gin ("tags");--> statement-breakpoint
CREATE INDEX "work_previous_slugs_idx" ON "work" USING gin ("previous_slugs");--> statement-breakpoint
CREATE INDEX "work_tech_tech_idx" ON "work_tech" USING btree ("tech_id");