import { arrayContains, eq, or } from 'drizzle-orm'
import { db, hasDatabase } from '@/lib/db'
import { pages, posts, work, type Page, type Post } from '@/lib/schema'
import { attachTech, type WorkWithTech } from './work'
import { seedPageRows, seedPostRows, seedWorkRows, seedWorkTech } from './_seed-rows'

/**
 * Slug reads that include drafts, for preview mode only.
 *
 * Two things separate these from the functions next to them in this directory,
 * and both are deliberate:
 *
 *   NOT CACHED. A preview exists to show the current state of something being
 *   edited. Serving it from unstable_cache would show the version before the
 *   last save, which is the one thing a preview must never do.
 *
 *   NO STATUS FILTER. That is the entire point.
 *
 * These are reachable only from a route that has already verified a signed
 * preview cookie (lib/preview.ts). Nothing in themes/ imports this module, and
 * nothing should: the public reads in this directory are the ones that are safe
 * by construction, and these are the ones that are safe by check.
 */

export async function previewPost(slug: string): Promise<Post | null> {
  if (!hasDatabase()) {
    return seedPostRows.find((p) => p.slug === slug || p.previousSlugs.includes(slug)) ?? null
  }

  const rows = await (await db())
    .select()
    .from(posts)
    .where(or(eq(posts.slug, slug), arrayContains(posts.previousSlugs, [slug])))
    .limit(1)

  return rows[0] ?? null
}

export async function previewWork(slug: string): Promise<WorkWithTech | null> {
  if (!hasDatabase()) {
    const row = seedWorkRows.find((w) => w.slug === slug || w.previousSlugs.includes(slug))
    return row ? { ...row, techRefs: seedWorkTech.get(row.slug) ?? [] } : null
  }

  const database = await db()
  const rows = await database
    .select()
    .from(work)
    .where(or(eq(work.slug, slug), arrayContains(work.previousSlugs, [slug])))
    .limit(1)

  if (rows.length === 0) return null
  return (await attachTech(database, rows))[0] ?? null
}

export async function previewPage(slug: string): Promise<Page | null> {
  if (!hasDatabase()) {
    return seedPageRows.find((p) => p.slug === slug || p.previousSlugs.includes(slug)) ?? null
  }

  const rows = await (await db())
    .select()
    .from(pages)
    .where(or(eq(pages.slug, slug), arrayContains(pages.previousSlugs, [slug])))
    .limit(1)

  return rows[0] ?? null
}
