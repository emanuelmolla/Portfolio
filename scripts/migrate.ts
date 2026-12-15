/**
 * Apply every migration in drizzle/, in order.
 *
 *   npm run db:migrate
 *
 * Its own script rather than `drizzle-kit migrate` because the hand-written
 * trigger migration has to run through the same journal as the generated ones,
 * and because production applies migrations with the app's own driver rather
 * than with a dev dependency.
 */

import { Pool } from 'pg'
import { drizzle } from 'drizzle-orm/node-postgres'
import { migrate } from 'drizzle-orm/node-postgres/migrator'

const url = process.env.DATABASE_URL
if (!url) {
  console.error('DATABASE_URL is not set. Put it in .env.local and re-run.')
  process.exit(1)
}

async function main() {
  const pool = new Pool({ connectionString: url, max: 1 })
  try {
    await migrate(drizzle(pool), { migrationsFolder: './drizzle' })
    console.log('migrations applied')
  } finally {
    await pool.end()
  }
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
