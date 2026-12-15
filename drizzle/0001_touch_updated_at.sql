-- Hand written, not generated. Drizzle has no equivalent of Mongoose's
-- { timestamps: true }, and doing it in application code means the seed script
-- and any future manual psql fix silently skip it. A trigger is the only place
-- that catches every writer.
--
-- This is data integrity, not application policy, which is the line that decides
-- trigger vs mutation layer. Compare posts.reading_minutes: the 230-wpm rule is
-- an editorial choice and lives in lib/admin/mutations.ts.

CREATE OR REPLACE FUNCTION touch_updated_at() RETURNS trigger AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
--> statement-breakpoint
DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'tech', 'work', 'posts', 'experience', 'pages',
    'messages', 'redirects', 'profile', 'resume', 'theme_settings'
  ] LOOP
    EXECUTE format(
      'CREATE OR REPLACE TRIGGER %I BEFORE UPDATE ON %I
         FOR EACH ROW EXECUTE FUNCTION touch_updated_at()',
      t || '_touch_updated_at', t
    );
  END LOOP;
END;
$$;
