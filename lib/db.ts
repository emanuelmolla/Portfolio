import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres'
import { Pool } from 'pg'
import * as schema from '@/lib/schema/tables'

/**
 * The database handle, cached for serverless.
 *
 * Every Vercel invocation runs in a container that may be reused (warm) or
 * created fresh (cold). Constructing a Pool per request would open new
 * connections each time and exhaust the limit under any real traffic. The cache
 * hangs off globalThis rather than module scope because module scope is
 * re-evaluated across hot reloads in dev and across some bundler boundaries in
 * production, which would silently create a second pool.
 *
 * WHY node-postgres AND NOT @neondatabase/serverless. Neon's pooled endpoint
 * speaks the standard Postgres wire protocol, so this one driver works
 * identically against the local cluster and against Neon. No `if (process.env
 * .VERCEL)` anywhere in the data layer, and local tests exercise the same code
 * path that runs in production. What we give up is Neon's HTTP driver, which
 * only matters on the Edge runtime — and this app is on the Node runtime anyway,
 * because /resume reads a bytea column.
 *
 * WHY max: 1. Each serverless instance handles one request at a time, so a pool
 * of ten per instance multiplies out to ten times the instances and nothing is
 * gained. One connection per instance, and Neon's pgBouncer does the real
 * pooling. Getting this wrong is how you hit the connection limit under crawl
 * load, which is precisely the traffic this rebuild is trying to attract.
 */

export type Database = NodePgDatabase<typeof schema>

interface DbCache {
  pool: Pool | null
  db: Database | null
  url: string | null
}

declare global {
  var _pgCache: DbCache | undefined
}

const cached: DbCache = globalThis._pgCache ?? { pool: null, db: null, url: null }
globalThis._pgCache = cached

/**
 * Read the connection string here rather than at module load, so importing this
 * file during a build with no secrets present does not throw.
 */
export function databaseUrl(): string | undefined {
  return process.env.DATABASE_URL || undefined
}

/** No connection string configured means the site runs off the seed module. */
export function hasDatabase(): boolean {
  return Boolean(databaseUrl())
}

export function getDb(): Database {
  const url = databaseUrl()
  if (!url) throw new Error('DATABASE_URL is not set')

  // A changed URL means a changed database, which a cached pool would quietly
  // keep ignoring. Only really happens in tests, which is exactly where a stale
  // handle is hardest to spot.
  if (cached.db && cached.url === url) return cached.db

  if (cached.pool && cached.url !== url) void cached.pool.end().catch(() => {})

  const pool = new Pool({
    connectionString: url,
    max: 1,
    // Fail fast rather than queueing. A dead database should be an immediate
    // error, not a request that hangs until the function times out.
    connectionTimeoutMillis: 10_000,
    idleTimeoutMillis: 30_000,
  })

  // An idle client erroring (Neon closing it, a network blip) must not take the
  // process down. The pool discards it and the next query gets a fresh one.
  pool.on('error', (err) => console.error('[db] idle client error:', err.message))

  cached.pool = pool
  cached.url = url
  cached.db = drizzle(pool, { schema, casing: 'snake_case' })

  return cached.db
}

/**
 * The query entry point.
 *
 * Async and awaited at every call site even though it does no I/O, because the
 * previous Mongoose `connectDB()` did and keeping the shape means the read layer
 * reads the same. It also leaves room to add a real readiness check later
 * without touching sixty call sites.
 */
export async function db(): Promise<Database> {
  return getDb()
}

/** Tests and scripts only. Nothing in the app should close the pool. */
export async function closeDb(): Promise<void> {
  if (cached.pool) await cached.pool.end()
  cached.pool = null
  cached.db = null
  cached.url = null
}
