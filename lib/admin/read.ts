import { and, asc, count, desc, eq, sql } from 'drizzle-orm'
import { db, hasDatabase } from '@/lib/db'
import { attachTech, type WorkWithTech } from '@/lib/content/work'
import { attachExperienceTech, type ExperienceWithTech } from '@/lib/content/experience'
import {
  experience,
  messages,
  pages,
  posts,
  profile,
  redirects,
  resume,
  tech,
  work,
  type Message,
  type Page,
  type Post,
  type Profile,
  type Redirect,
  type Tech,
} from '@/lib/schema'

/**
 * Reads for the admin. Separate from lib/content for two reasons, both of which
 * would be bugs if this shared that module:
 *
 *   1. NOT CACHED. lib/content wraps every read in unstable_cache so the public
 *      site is static. An editor that reads through the same cache shows the
 *      version before the save it just made, which reads as "the save did not
 *      work" and invites a second save on stale data.
 *
 *   2. DRAFTS INCLUDED. Every public read filters status: 'published'. The whole
 *      point of a draft is that this is the only place it is visible.
 *
 * Nothing here is exported to themes. The public site cannot reach drafts by
 * construction rather than by remembering to pass a flag.
 */

/**
 * The forms address rows by `_id`, inherited from Mongo.
 *
 * Kept as an alias of `id` rather than renamed, because renaming it means
 * touching every form, every route param and every delete button for no
 * behavioural gain — and the admin agent is rewriting those screens in parallel.
 * The database column is `id`; this is presentation.
 */
export type Doc<T> = T & { _id: string }

function withDocId<T extends { id: string }>(row: T): Doc<T> {
  return { ...row, _id: row.id }
}

/**
 * Without a connection string there is nothing to read. Returning empty rather
 * than throwing keeps the admin navigable so the UI can explain the situation,
 * which is more useful than a stack trace on every screen.
 */
function ready(): boolean {
  return hasDatabase()
}

/* -------------------------------------------------------------- profile --- */

export async function readProfile(): Promise<Doc<Profile> | null> {
  if (!ready()) return null
  const rows = await (await db())
    .select()
    .from(profile)
    .where(eq(profile.id, 'current'))
    .limit(1)
  return rows[0] ? { ...rows[0], _id: rows[0].id } : null
}

/* ----------------------------------------------------------------- work --- */

/** Pinned first, then newest. NULLS LAST, as in lib/content/work.ts. */
const workOrder = [sql`${work.featuredOrder} asc nulls last`, desc(work.startDate)]

export async function listWork(): Promise<Doc<WorkWithTech>[]> {
  if (!ready()) return []
  const database = await db()
  // Same order the public index uses, so "first in the list" means the same
  // thing in both places. Drafts sort in among the rest rather than into their
  // own block: a draft that will be pinned should preview where it will land.
  const rows = await database.select().from(work).orderBy(...workOrder)
  return (await attachTech(database, rows)).map(withDocId)
}

export async function readWork(id: string): Promise<Doc<WorkWithTech> | null> {
  if (!ready() || !isUuid(id)) return null
  const database = await db()
  const rows = await database.select().from(work).where(eq(work.id, id)).limit(1)
  if (rows.length === 0) return null
  const [withTech] = await attachTech(database, rows)
  return withTech ? withDocId(withTech) : null
}

/* ---------------------------------------------------------------- posts --- */

export async function listPosts(): Promise<Doc<Post>[]> {
  if (!ready()) return []
  const rows = await (await db())
    .select()
    .from(posts)
    .orderBy(sql`${posts.publishedAt} desc nulls last`, desc(posts.updatedAt))
  return rows.map(withDocId)
}

export async function readPost(id: string): Promise<Doc<Post> | null> {
  if (!ready() || !isUuid(id)) return null
  const rows = await (await db()).select().from(posts).where(eq(posts.id, id)).limit(1)
  return rows[0] ? withDocId(rows[0]) : null
}

/* ---------------------------------------------------------------- pages --- */

export async function listPages(): Promise<Doc<Page>[]> {
  if (!ready()) return []
  const rows = await (await db())
    .select()
    .from(pages)
    .orderBy(asc(pages.navOrder), asc(pages.title))
  return rows.map(withDocId)
}

export async function readPage(id: string): Promise<Doc<Page> | null> {
  if (!ready() || !isUuid(id)) return null
  const rows = await (await db()).select().from(pages).where(eq(pages.id, id)).limit(1)
  return rows[0] ? withDocId(rows[0]) : null
}

/* ----------------------------------------------------------- experience --- */

export async function listExperience(): Promise<Doc<ExperienceWithTech>[]> {
  if (!ready()) return []
  const database = await db()
  const rows = await database
    .select()
    .from(experience)
    .orderBy(
      desc(experience.current),
      sql`${experience.startDate} desc nulls last`,
      asc(experience.order)
    )
  return (await attachExperienceTech(database, rows)).map(withDocId)
}

export async function readExperience(id: string): Promise<Doc<ExperienceWithTech> | null> {
  if (!ready() || !isUuid(id)) return null
  const database = await db()
  const rows = await database.select().from(experience).where(eq(experience.id, id)).limit(1)
  if (rows.length === 0) return null
  const [withTech] = await attachExperienceTech(database, rows)
  return withTech ? withDocId(withTech) : null
}

/* ----------------------------------------------------------------- tech --- */

export async function listTech(): Promise<Doc<Tech>[]> {
  if (!ready()) return []
  const rows = await (await db())
    .select()
    .from(tech)
    .orderBy(sql`${tech.rank} asc nulls last`, asc(tech.order), asc(tech.name))
  return rows.map(withDocId)
}

export async function readTech(id: string): Promise<Doc<Tech> | null> {
  if (!ready() || !isUuid(id)) return null
  const rows = await (await db()).select().from(tech).where(eq(tech.id, id)).limit(1)
  return rows[0] ? withDocId(rows[0]) : null
}

/* ------------------------------------------------------------- messages --- */

export type StoredMessage = Doc<Message>

export type MessageBox = 'inbox' | 'archived' | 'spam'

export async function listMessages(box: MessageBox = 'inbox'): Promise<StoredMessage[]> {
  if (!ready()) return []

  const where =
    box === 'inbox'
      ? and(eq(messages.archived, false), eq(messages.spam, false))
      : box === 'archived'
        ? and(eq(messages.archived, true), eq(messages.spam, false))
        : eq(messages.spam, true)

  const rows = await (await db())
    .select()
    .from(messages)
    .where(where)
    .orderBy(desc(messages.createdAt))
    .limit(200)

  return rows.map(withDocId)
}

export async function readMessage(id: string): Promise<StoredMessage | null> {
  if (!ready() || !isUuid(id)) return null
  const rows = await (await db()).select().from(messages).where(eq(messages.id, id)).limit(1)
  return rows[0] ? withDocId(rows[0]) : null
}

/* ------------------------------------------------------------ redirects --- */

export async function listRedirects(): Promise<Doc<Redirect>[]> {
  if (!ready()) return []
  const rows = await (await db()).select().from(redirects).orderBy(asc(redirects.from))
  return rows.map(withDocId)
}

export async function readRedirect(id: string): Promise<Doc<Redirect> | null> {
  if (!ready() || !isUuid(id)) return null
  const rows = await (await db()).select().from(redirects).where(eq(redirects.id, id)).limit(1)
  return rows[0] ? withDocId(rows[0]) : null
}

/* --------------------------------------------------------------- resume --- */

export interface ResumeMeta {
  size: number
  originalName: string | null
  indexable: boolean
  updatedAt: Date
}

/**
 * Everything about the stored resume EXCEPT the bytes.
 *
 * The projection is not an optimisation, it is a correctness requirement. A
 * Buffer handed to a server component gets serialised key by key and arrives as
 * an object with a hundred thousand numeric properties, which is both useless
 * and large enough to matter in the payload. Under Drizzle the projection is an
 * explicit column list, which is better than Mongo's `{ data: 0 }`: forgetting
 * it is now a visible choice rather than an omission.
 *
 * The file itself is only ever read by app/resume/route.ts, which does not go
 * through this module.
 */
export async function readResumeMeta(): Promise<ResumeMeta | null> {
  if (!ready()) return null

  const rows = await (await db())
    .select({
      size: resume.size,
      originalName: resume.originalName,
      indexable: resume.indexable,
      updatedAt: resume.updatedAt,
    })
    .from(resume)
    .where(eq(resume.id, 'current'))
    .limit(1)

  return rows[0] ?? null
}

/* ------------------------------------------------------------ dashboard --- */

export interface AdminCounts {
  unread: number
  inbox: number
  work: { total: number; drafts: number }
  posts: { total: number; drafts: number }
  pages: { total: number; drafts: number }
  experience: number
  tech: number
  hasProfile: boolean
}

/**
 * All the dashboard numbers in one round trip.
 *
 * COUNT(*) rather than fetching and measuring length: the counts are the only
 * thing wanted, and pulling every post body across the wire to call .length on
 * the array is the kind of waste that is invisible at three posts and obvious at
 * three hundred.
 *
 * `count(*) filter (where ...)` puts the draft counts in the same scan as the
 * totals, so each table is read once instead of twice.
 */
export async function readCounts(): Promise<AdminCounts> {
  const empty: AdminCounts = {
    unread: 0,
    inbox: 0,
    work: { total: 0, drafts: 0 },
    posts: { total: 0, drafts: 0 },
    pages: { total: 0, drafts: 0 },
    experience: 0,
    tech: 0,
    hasProfile: false,
  }

  if (!ready()) return empty

  const database = await db()
  const drafts = (column: typeof work.status | typeof posts.status | typeof pages.status) =>
    sql<number>`count(*) filter (where ${column} = 'draft')::int`

  const [messageCounts, workCounts, postCounts, pageCounts, experienceCount, techCount, profileRow] =
    await Promise.all([
      database
        .select({
          inbox: sql<number>`count(*) filter (where not ${messages.archived} and not ${messages.spam})::int`,
          unread: sql<number>`count(*) filter (where not ${messages.read} and not ${messages.archived} and not ${messages.spam})::int`,
        })
        .from(messages),
      database.select({ total: count(), drafts: drafts(work.status) }).from(work),
      database.select({ total: count(), drafts: drafts(posts.status) }).from(posts),
      database.select({ total: count(), drafts: drafts(pages.status) }).from(pages),
      database.select({ total: count() }).from(experience),
      database.select({ total: count() }).from(tech),
      database.select({ id: profile.id }).from(profile).where(eq(profile.id, 'current')).limit(1),
    ])

  return {
    unread: messageCounts[0]?.unread ?? 0,
    inbox: messageCounts[0]?.inbox ?? 0,
    work: { total: workCounts[0]?.total ?? 0, drafts: workCounts[0]?.drafts ?? 0 },
    posts: { total: postCounts[0]?.total ?? 0, drafts: postCounts[0]?.drafts ?? 0 },
    pages: { total: pageCounts[0]?.total ?? 0, drafts: pageCounts[0]?.drafts ?? 0 },
    experience: experienceCount[0]?.total ?? 0,
    tech: techCount[0]?.total ?? 0,
    hasProfile: profileRow.length > 0,
  }
}

/**
 * Tech records for the reference pickers on work and experience. Projected down
 * to what a picker needs, because a <select> does not care about icons or notes.
 */
export async function techOptions(): Promise<{ _id: string; name: string; category: string }[]> {
  if (!ready()) return []
  const rows = await (await db())
    .select({ _id: tech.id, name: tech.name, category: tech.category })
    .from(tech)
    .orderBy(asc(tech.name))
  return rows
}

/** Posts for the case-study link on work, and work for the reverse link. */
export async function postOptions(): Promise<{ _id: string; title: string }[]> {
  if (!ready()) return []
  return (await db())
    .select({ _id: posts.id, title: posts.title })
    .from(posts)
    .orderBy(asc(posts.title))
}

export async function workOptions(): Promise<{ _id: string; title: string }[]> {
  if (!ready()) return []
  return (await db())
    .select({ _id: work.id, title: work.title })
    .from(work)
    .orderBy(asc(work.title))
}

/* ------------------------------------------------------------------ util --- */

/**
 * Reject a malformed id before it reaches the database.
 *
 * Postgres raises `invalid input syntax for type uuid` on a bad value, which
 * surfaces as a 500 on what should be a 404. Mongo's ObjectId cast failed the
 * same way; the fix is the same and belongs here rather than in each route.
 */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function isUuid(value: string): boolean {
  return UUID.test(value)
}
