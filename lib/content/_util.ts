import { unstable_cache } from 'next/cache'
import { db, hasDatabase, type Database } from '@/lib/db'

/**
 * Shared plumbing for the data access layer.
 *
 * One job now, where there used to be two: wrap every read in a tagged cache so
 * an admin save can invalidate exactly what it touched.
 *
 * The other job is gone. `toPlain()` existed to walk Mongoose documents and turn
 * ObjectId and Buffer instances into something React could pass across the
 * server/client boundary. node-postgres returns plain objects of strings,
 * numbers, booleans, Dates and parsed JSON, all of which serialise, so there is
 * nothing left to convert. A hundred lines of defensive recursion deleted, and
 * with it the class of bug where one nested value was missed.
 */

export { hasDatabase }

/** Cache tags. One per table, so revalidation is surgical. */
export const TAGS = {
  profile: 'profile',
  page: 'page',
  work: 'work',
  post: 'post',
  experience: 'experience',
  tech: 'tech',
} as const

export type Tag = (typeof TAGS)[keyof typeof TAGS]

/**
 * Wrap a read so it runs against the database, cached under `tags`.
 *
 * The cache is what makes both drivers work at once: pages are fully static for
 * crawlers, and an admin save calls updateTag() so an edit goes live without a
 * redeploy.
 *
 * `seed` is the no-database path. It is not a mock: it returns the same real
 * content that `npm run seed` writes into Postgres, normalised through
 * `_seed-rows.ts`. This exists so the site runs on a fresh clone with no
 * configuration, which matters for reviewing design work. The moment
 * DATABASE_URL is set, this branch is dead and every read goes to the database.
 */
export function cachedQuery<Args extends unknown[], Result>(
  keyParts: string[],
  tags: Tag[],
  fn: (database: Database, ...args: Args) => Promise<Result>,
  seed?: (...args: Args) => Result
) {
  const cached = unstable_cache(async (...args: Args) => fn(await db(), ...args), keyParts, {
    tags,
  })

  return async (...args: Args): Promise<Result> => {
    if (hasDatabase()) return cached(...args)

    if (!seed) {
      throw new Error(
        `No DATABASE_URL and no seed fallback for [${keyParts.join('/')}]. ` +
          `Either set DATABASE_URL in .env.local or add a seed resolver.`
      )
    }

    /**
     * The seed path is NOT cached, deliberately.
     *
     * unstable_cache persists to .next, so a cached seed read survives a server
     * restart: editing _seed.ts appeared to do nothing until .next was deleted,
     * which is a genuinely confusing way to lose half an hour. Seed data is an
     * in-memory array, so caching it saves nothing and costs that.
     */
    return seed(...args)
  }
}
