import { and, arrayContains, asc, desc, eq, inArray, isNotNull, or, sql } from 'drizzle-orm'
import {
  work,
  workTech,
  type Work,
  type WorkKind,
} from '@/lib/schema'
import type { Database } from '@/lib/db'
import { TAGS, cachedQuery } from './_util'
import { seedWorkRows, seedWorkTech } from './_seed-rows'

/**
 * Reads for the work table.
 *
 * Every filter is a parameter rather than a separate function, because that is
 * what lets each theme ask for what it wants from one contract: the clean theme
 * calls getWork({ featured: true, limit: 4 }), the chess theme calls
 * getWork({ kind: 'chess' }), the desktop theme calls getWork({}).
 */

/**
 * A work row plus its tech, as ordered ids.
 *
 * The ids rather than the records, because a work index renders thirty items and
 * loading every tech record thirty times over is thirty joins for data the page
 * then dedupes. Themes pass these to getTechByIds; the detail page uses
 * getTechForWork, which is one join.
 */
export type WorkWithTech = Work & { techRefs: string[] }

export interface WorkFilter {
  kind?: WorkKind
  featured?: boolean
  tag?: string
  limit?: number
  /** Drafts are never returned unless explicitly asked for, by the admin. */
  includeDrafts?: boolean
}

/**
 * Attach the ordered tech ids to a page of work rows, in one query.
 *
 * One query for the whole page rather than one per row: thirty items used to
 * mean thirty lookups, and the N+1 is the thing a join table is for.
 */
export async function attachTech(db: Database, rows: Work[]): Promise<WorkWithTech[]> {
  if (rows.length === 0) return []

  const links = await db
    .select({ workId: workTech.workId, techId: workTech.techId })
    .from(workTech)
    .where(
      inArray(
        workTech.workId,
        rows.map((r) => r.id)
      )
    )
    .orderBy(asc(workTech.position))

  const byWork = new Map<string, string[]>()
  for (const link of links) {
    const list = byWork.get(link.workId)
    if (list) list.push(link.techId)
    else byWork.set(link.workId, [link.techId])
  }

  return rows.map((row) => ({ ...row, techRefs: byWork.get(row.id) ?? [] }))
}

/** The same thing for the no-database path, keyed on slug instead of id. */
function seedWithTech(rows: Work[]): WorkWithTech[] {
  return rows.map((row) => ({ ...row, techRefs: seedWorkTech.get(row.slug) ?? [] }))
}

/**
 * featuredOrder ascending puts pinned items first, then date descending.
 *
 * NULLS LAST is explicit. Postgres sorts nulls FIRST in ascending order, which
 * is the opposite of Mongo and would have put every unpinned item above every
 * pinned one — the exact inversion of what this ordering is for.
 */
const workOrder = [sql`${work.featuredOrder} asc nulls last`, desc(work.startDate)]

const seedWorkOrder = (a: Work, b: Work) =>
  (a.featuredOrder ?? Number.MAX_SAFE_INTEGER) - (b.featuredOrder ?? Number.MAX_SAFE_INTEGER) ||
  String(b.startDate ?? '').localeCompare(String(a.startDate ?? ''))

export const getWork = cachedQuery(
  ['work', 'list'],
  [TAGS.work],
  async (db, filter: WorkFilter = {}): Promise<WorkWithTech[]> => {
    const where = [
      filter.includeDrafts ? undefined : eq(work.status, 'published'),
      filter.kind ? eq(work.kind, filter.kind) : undefined,
      filter.tag ? arrayContains(work.tags, [filter.tag]) : undefined,
      filter.featured ? isNotNull(work.featuredOrder) : undefined,
    ].filter(Boolean)

    const rows = await db
      .select()
      .from(work)
      .where(where.length ? and(...where) : undefined)
      .orderBy(...workOrder)
      .limit(filter.limit ?? Number.MAX_SAFE_INTEGER)

    return attachTech(db, rows)
  },
  (filter: WorkFilter = {}) => {
    let out = seedWorkRows.filter((w) => filter.includeDrafts || w.status === 'published')
    if (filter.kind) out = out.filter((w) => w.kind === filter.kind)
    if (filter.tag) out = out.filter((w) => w.tags.includes(filter.tag!))
    if (filter.featured) out = out.filter((w) => w.featuredOrder !== null)
    out = [...out].sort(seedWorkOrder)
    return seedWithTech(filter.limit ? out.slice(0, filter.limit) : out)
  }
)

export const getWorkItem = cachedQuery(
  ['work', 'item'],
  [TAGS.work],
  async (db, slug: string): Promise<WorkWithTech | null> => {
    const rows = await db
      .select()
      .from(work)
      .where(
        and(
          eq(work.status, 'published'),
          // previousSlugs is matched too, so a renamed item stays reachable at
          // its old URL rather than 404ing while the redirect is sorted out.
          or(eq(work.slug, slug), arrayContains(work.previousSlugs, [slug]))
        )
      )
      .limit(1)

    if (rows.length === 0) return null
    return (await attachTech(db, rows))[0] ?? null
  },
  (slug: string) => {
    const row = seedWorkRows.find((w) => w.slug === slug || w.previousSlugs.includes(slug))
    return row ? (seedWithTech([row])[0] ?? null) : null
  }
)

/**
 * The item before and after this one, in the same order the index uses.
 *
 * Returns nulls at the ends rather than wrapping around. A "next" link that
 * silently loops back to the first item makes a short list feel infinite and
 * hides from the visitor that they have seen everything.
 */
export const getAdjacentWork = cachedQuery(
  ['work', 'adjacent'],
  [TAGS.work],
  async (db, slug: string): Promise<{ prev: Work | null; next: Work | null }> => {
    const all = await db
      .select()
      .from(work)
      .where(eq(work.status, 'published'))
      .orderBy(...workOrder)

    return neighbours(all, slug)
  },
  (slug: string) =>
    neighbours([...seedWorkRows].filter((w) => w.status === 'published').sort(seedWorkOrder), slug)
)

function neighbours(all: Work[], slug: string) {
  const i = all.findIndex((w) => w.slug === slug)
  if (i === -1) return { prev: null, next: null }
  return { prev: all[i - 1] ?? null, next: all[i + 1] ?? null }
}

/** Slugs for generateStaticParams. Cheap projection, no bodies. */
export const getWorkSlugs = cachedQuery(
  ['work', 'slugs'],
  [TAGS.work],
  async (db): Promise<string[]> => {
    const rows = await db
      .select({ slug: work.slug })
      .from(work)
      .where(eq(work.status, 'published'))
    return rows.map((r) => r.slug)
  },
  () => seedWorkRows.map((w) => w.slug)
)
