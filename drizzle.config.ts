import { defineConfig } from 'drizzle-kit'

/**
 * `generate`, never `push`.
 *
 * push diffs the schema straight against a live database. It is pleasant
 * locally and wrong for anything deployed: there is no artifact recording what
 * ran, so a production database has no history and no way to replay. Generated
 * SQL is committed, reviewed in the diff, and applied in order.
 */
export default defineConfig({
  dialect: 'postgresql',
  schema: './lib/schema/tables.ts',
  out: './drizzle',
  dbCredentials: {
    url: process.env.DATABASE_URL ?? 'postgres://portfolio@127.0.0.1:55433/portfolio',
  },
  // snake_case in the database, camelCase in TypeScript. Set here as well as in
  // drizzle() so generated SQL and runtime queries cannot disagree.
  casing: 'snake_case',
  strict: true,
  verbose: true,
})
