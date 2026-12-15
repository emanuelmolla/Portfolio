import { updateTag } from 'next/cache'
import { eq } from 'drizzle-orm'
import { db, hasDatabase } from '@/lib/db'
import { type Tag } from '@/lib/content/_util'
import { experienceTech, redirects, workTech } from '@/lib/schema'
import { adminOrNull } from './session'

/** Re-exported so actions import one module. Defined in lib/slug.ts because the
 *  client-side slug field needs it too and cannot import the data layer. */
export { slugify } from '@/lib/slug'

/**
 * Shared plumbing for writes.
 *
 * Four things every mutation has to do, factored out so no action can skip one:
 * check authorisation, invalidate exactly the cache tags it touched, record slug
 * history when a slug changes, and turn a constraint violation into a message a
 * human can act on.
 */

/** Declared in lib/admin/state.ts, which the client forms also import. Anything
 *  with a value export in this file would pull the driver into the browser. */
export type { ActionState } from './state'
import type { ActionState } from './state'

/**
 * Authorisation plus a usable database, as one check.
 *
 * Called at the top of every action. A server action is a POST endpoint with a
 * predictable id that exists independently of the page that rendered it, so the
 * layout's gate protects nothing here. This is the only thing standing between
 * an unauthenticated request and a write.
 *
 * Returning an ActionState rather than throwing is what lets an action answer
 * with a form state the caller can render, instead of a redirect thrown in the
 * middle of a mutation.
 */
export async function guard(): Promise<ActionState | null> {
  const admin = await adminOrNull()
  if (!admin) {
    return { ok: false, error: 'Not signed in. Reload the page and sign in again.' }
  }

  if (!hasDatabase()) {
    return {
      ok: false,
      error: 'No DATABASE_URL is configured, so there is nothing to save to.',
    }
  }

  return null
}

/**
 * Invalidate the reads that could now be stale.
 *
 * updateTag, not revalidateTag. In Next 16 those are different things:
 * revalidateTag marks a tag stale against a cache-life profile and the refresh
 * happens in the background, so the very next read can still be the old value.
 * updateTag purges immediately and is documented for exactly this case,
 * read-your-own-writes inside a server action. For a CMS that is not a
 * preference: an editor who saves and then sees the previous version concludes
 * the save failed and saves again.
 *
 * It is only callable from a server action, which every caller here is.
 */
export function revalidate(...tags: Tag[]): void {
  for (const tag of tags) updateTag(tag)
}

export function saved(): ActionState {
  return { ok: true, savedAt: new Date().toISOString() }
}

/* ------------------------------------------------------------- failures --- */

/**
 * Which form field a unique constraint belongs to.
 *
 * Drizzle names them `<table>_<column>_unique`, so the column falls out of the
 * name. The map is explicit anyway for the two that are not a straight
 * translation: `redirects_from_unique` points at a field the form calls `from`,
 * and the primary-key violation on a singleton is not a field problem at all.
 */
const CONSTRAINT_FIELDS: Record<string, string> = {
  work_slug_unique: 'slug',
  posts_slug_unique: 'slug',
  pages_slug_unique: 'slug',
  tech_slug_unique: 'slug',
  experience_slug_unique: 'slug',
  redirects_from_unique: 'from',
}

/** Postgres error fields the driver surfaces. Not typed by `pg`. */
interface PgError {
  code?: string
  constraint?: string
  detail?: string
  message?: string
}

/**
 * Find the Postgres error inside whatever Drizzle threw.
 *
 * Drizzle does not rethrow the driver's error: it wraps it in a
 * DrizzleQueryError carrying the failed SQL and the parameters, with the real
 * error on `.cause`. So reading `err.code` off the top-level object finds
 * nothing and every constraint violation falls through to the generic "Save
 * failed" branch — which is exactly the regression this whole function exists to
 * prevent, reintroduced by the ORM rather than by the schema.
 *
 * The chain is walked rather than unwrapped once, because a pool error can nest
 * one level deeper again.
 */
export function asPgError(err: unknown): PgError | null {
  let current: unknown = err

  for (let depth = 0; depth < 5 && current; depth += 1) {
    if (typeof current !== 'object') return null
    const candidate = current as PgError & { cause?: unknown }
    if (typeof candidate.code === 'string') return candidate
    current = candidate.cause
  }

  return null
}

/**
 * Turn a thrown write error into something readable.
 *
 * The duplicate-key case is worth its own message: every sluggable table has a
 * unique constraint on slug, and the Postgres text ("duplicate key value
 * violates unique constraint") is not a sentence anyone should have to read to
 * learn that two projects are called the same thing.
 *
 * This is the SQLSTATE rewrite of the old E11000 string match. Two things are
 * better than before: the code is a stable five-character value rather than a
 * substring of a message that changes between versions, and `err.constraint`
 * names the constraint exactly instead of being scraped out with a regex.
 *
 *   23505  unique_violation
 *   23503  foreign_key_violation   (a referenced row was deleted concurrently)
 *   23514  check_violation         (a second singleton, a bad status code)
 */
export function writeError(err: unknown): ActionState {
  const pg = asPgError(err)

  if (pg?.code === '23505') {
    const field = (pg.constraint && CONSTRAINT_FIELDS[pg.constraint]) ?? 'slug'
    return {
      ok: false,
      fieldErrors: { [field]: `That ${field} is already used by another entry.` },
    }
  }

  if (pg?.code === '23503') {
    return {
      ok: false,
      error: 'Something this entry refers to was deleted. Reload and try again.',
    }
  }

  if (pg?.code === '23514') {
    return { ok: false, error: 'That value is not one the database accepts.' }
  }

  const message = err instanceof Error ? err.message : String(err)
  return { ok: false, error: `Save failed: ${message}` }
}

/* ----------------------------------------------------------------- slugs --- */

/**
 * Record a rename so the old URL keeps working.
 *
 * Two mechanisms, deliberately both: the old slug goes into previousSlugs so the
 * row is still findable at its old address, and a redirect row is written so the
 * old address can 301 to the new one. The first keeps the page alive, the second
 * is what actually transfers accumulated ranking.
 *
 * Returns the previousSlugs array to store. Called before the write, with the
 * row as it currently exists.
 */
export async function trackSlugChange(
  previous: { slug: string; previousSlugs?: string[] } | null,
  nextSlug: string,
  basePath: string
): Promise<string[]> {
  const history = previous?.previousSlugs ?? []
  if (!previous || previous.slug === nextSlug) return history

  const merged = Array.from(new Set([...history, previous.slug])).filter(
    (slug) => slug !== nextSlug
  )

  const from = `${basePath}/${previous.slug}`
  const to = `${basePath}/${nextSlug}`
  const database = await db()

  // Upserted rather than inserted: renaming a -> b -> a should not leave a
  // redirect pointing at a URL that is live again, and it must not throw on the
  // unique constraint for `from`.
  await database
    .insert(redirects)
    .values({ from, to, statusCode: 301, note: 'Recorded automatically on rename.' })
    .onConflictDoUpdate({
      target: redirects.from,
      set: { to, statusCode: 301, note: 'Recorded automatically on rename.' },
    })

  // A redirect whose source is now the live slug is dead weight and, worse, a
  // loop if it were ever followed. This is the a -> b -> a case: the row written
  // on the first rename pointed away from a path that is live again.
  await database.delete(redirects).where(eq(redirects.from, to))

  return merged
}

/* ------------------------------------------------------------ publishing --- */

/**
 * The publishedAt rule, in one place.
 *
 * status and publishedAt are separate fields (see lib/schema/shared.ts), which
 * leaves one question: what happens to the date when something is published for
 * the first time. Answer: it is stamped now if it is empty, and otherwise left
 * exactly as entered, so backdating stays possible and unpublishing does not
 * erase the original date.
 */
export function resolvePublishedAt(
  status: string,
  entered: Date | null,
  existing: Date | null | undefined
): Date | null {
  if (entered) return entered
  if (existing) return existing
  return status === 'published' ? new Date() : null
}

/* --------------------------------------------------------- reading time --- */

/**
 * Minutes to read a body, at ~230 wpm — the commonly cited silent-reading rate
 * for prose.
 *
 * This was a Mongoose `pre('save')` hook. Drizzle has no equivalent, which is
 * fine, because a hook was the wrong place for it: the word-count rule is
 * application policy, not data integrity. A database trigger would have been the
 * same mistake in SQL. It lives here, is called by the post action, and is
 * covered by a unit test.
 *
 * Compare the `touch_updated_at` trigger, which IS data integrity: every writer
 * must maintain it, including a manual psql fix, so it belongs in the database.
 */
export function readingMinutes(body: string): number {
  const words = String(body ?? '')
    .trim()
    .split(/\s+/)
    .filter(Boolean).length
  return words === 0 ? 0 : Math.max(1, Math.round(words / 230))
}

/* ------------------------------------------------------- tech ordering --- */

/**
 * Replace a row's tech associations with `techIds`, in the order given.
 *
 * Delete-then-insert rather than a diff. The table is a two-column join with at
 * most a dozen rows per parent, so computing a minimal change set would be more
 * code and more ways to be wrong than simply restating the set. ON DELETE
 * CASCADE means a tech row that disappears takes its associations with it, so
 * this never has to handle an id that no longer resolves.
 */
export async function setTechRefs(
  table: 'work' | 'experience',
  parentId: string,
  techIds: string[]
): Promise<void> {
  const database = await db()

  if (table === 'work') {
    await database.delete(workTech).where(eq(workTech.workId, parentId))
    if (techIds.length > 0) {
      await database
        .insert(workTech)
        .values(techIds.map((techId, position) => ({ workId: parentId, techId, position })))
    }
    return
  }

  await database.delete(experienceTech).where(eq(experienceTech.experienceId, parentId))
  if (techIds.length > 0) {
    await database
      .insert(experienceTech)
      .values(
        techIds.map((techId, position) => ({ experienceId: parentId, techId, position }))
      )
  }
}
