import { and, arrayContains, asc, eq, inArray, or } from 'drizzle-orm'
import { pages, type Page } from '@/lib/schema'
import { TAGS, cachedQuery } from './_util'
import { seedPageRows } from './_seed-rows'

export const getPage = cachedQuery(
  ['pages', 'item'],
  [TAGS.page],
  async (db, slug: string): Promise<Page | null> => {
    const rows = await db
      .select()
      .from(pages)
      .where(
        and(
          // 'unlisted' is included: the page is reachable by URL, just absent
          // from nav and feeds. That is what unlisted means, as distinct from
          // draft.
          inArray(pages.status, ['published', 'unlisted']),
          or(eq(pages.slug, slug), arrayContains(pages.previousSlugs, [slug]))
        )
      )
      .limit(1)

    return rows[0] ?? null
  },
  (slug: string) =>
    seedPageRows.find((p) => p.slug === slug || p.previousSlugs.includes(slug)) ?? null
)

/** Nav membership is data. This is what makes adding a page a CMS edit. */
export const getNavPages = cachedQuery(
  ['pages', 'nav'],
  [TAGS.page],
  async (db): Promise<Pick<Page, 'slug' | 'title' | 'navOrder'>[]> =>
    db
      .select({ slug: pages.slug, title: pages.title, navOrder: pages.navOrder })
      .from(pages)
      .where(and(eq(pages.status, 'published'), eq(pages.inNav, true)))
      .orderBy(asc(pages.navOrder)),
  () =>
    seedPageRows
      .filter((p) => p.status === 'published' && p.inNav)
      .sort((a, b) => a.navOrder - b.navOrder)
      .map(({ slug, title, navOrder }) => ({ slug, title, navOrder }))
)

export const getPageSlugs = cachedQuery(
  ['pages', 'slugs'],
  [TAGS.page],
  async (db): Promise<string[]> => {
    const rows = await db
      .select({ slug: pages.slug })
      .from(pages)
      .where(eq(pages.status, 'published'))
    return rows.map((r) => r.slug)
  },
  () => seedPageRows.map((p) => p.slug)
)
