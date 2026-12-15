import { and, arrayContains, desc, eq, isNotNull, or, sql } from 'drizzle-orm'
import { posts, type Post } from '@/lib/schema'
import { TAGS, cachedQuery } from './_util'
import { seedPostRows } from './_seed-rows'

export interface PostFilter {
  tag?: string
  limit?: number
  includeDrafts?: boolean
  /** Only posts with a featuredOrder. Used by the home page. */
  featured?: boolean
}

/** Pinned first, then newest. NULLS LAST: see the note in ./work.ts. */
const postOrder = [sql`${posts.featuredOrder} asc nulls last`, desc(posts.publishedAt)]

const seedPostOrder = (a: Post, b: Post) =>
  (a.featuredOrder ?? Number.MAX_SAFE_INTEGER) - (b.featuredOrder ?? Number.MAX_SAFE_INTEGER) ||
  (b.publishedAt?.getTime() ?? 0) - (a.publishedAt?.getTime() ?? 0)

export const getPosts = cachedQuery(
  ['posts', 'list'],
  [TAGS.post],
  async (db, filter: PostFilter = {}): Promise<Post[]> => {
    const where = [
      filter.includeDrafts ? undefined : eq(posts.status, 'published'),
      filter.tag ? arrayContains(posts.tags, [filter.tag]) : undefined,
      filter.featured ? isNotNull(posts.featuredOrder) : undefined,
    ].filter(Boolean)

    return db
      .select()
      .from(posts)
      .where(where.length ? and(...where) : undefined)
      .orderBy(...postOrder)
      .limit(filter.limit ?? Number.MAX_SAFE_INTEGER)
  },
  (filter: PostFilter = {}) => {
    let out = seedPostRows.filter((p) => filter.includeDrafts || p.status === 'published')
    if (filter.tag) out = out.filter((p) => p.tags.includes(filter.tag!))
    if (filter.featured) out = out.filter((p) => p.featuredOrder !== null)
    out = [...out].sort(seedPostOrder)
    return filter.limit ? out.slice(0, filter.limit) : out
  }
)

export const getPost = cachedQuery(
  ['posts', 'item'],
  [TAGS.post],
  async (db, slug: string): Promise<Post | null> => {
    const rows = await db
      .select()
      .from(posts)
      .where(
        and(
          eq(posts.status, 'published'),
          or(eq(posts.slug, slug), arrayContains(posts.previousSlugs, [slug]))
        )
      )
      .limit(1)

    return rows[0] ?? null
  },
  (slug: string) =>
    seedPostRows.find((p) => p.slug === slug || p.previousSlugs.includes(slug)) ?? null
)

export const getPostSlugs = cachedQuery(
  ['posts', 'slugs'],
  [TAGS.post],
  async (db): Promise<string[]> => {
    const rows = await db
      .select({ slug: posts.slug })
      .from(posts)
      .where(eq(posts.status, 'published'))
    return rows.map((r) => r.slug)
  },
  () => seedPostRows.map((p) => p.slug)
)

/**
 * All tags in use, for a tag index.
 *
 * `unnest` in SQL rather than loading every row and flattening in JavaScript:
 * the whole point of the GIN index on tags is that the database can answer this
 * without reading the bodies.
 */
export const getPostTags = cachedQuery(
  ['posts', 'tags'],
  [TAGS.post],
  async (db): Promise<string[]> => {
    const rows = await db
      .select({ tag: sql<string>`distinct unnest(${posts.tags})` })
      .from(posts)
      .where(eq(posts.status, 'published'))
    return rows.map((r) => r.tag).sort()
  },
  () => Array.from(new Set(seedPostRows.flatMap((p) => p.tags))).sort()
)
