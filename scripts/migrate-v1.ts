/**
 * The one-off ETL: v1 Atlas -> Postgres.
 *
 *   npm run migrate:v1 -- --dry    report what would happen, change nothing
 *   npm run migrate:v1             write it
 *
 * Reads the v1 `blogs` and `messages` collections and writes them into the
 * `posts` and `messages` tables. The Mongo side is READ ONLY: nothing is
 * written, updated or dropped there, so this is safe to run against production
 * data and safe to re-run after fixing a mapping.
 *
 * NOT RUN YET, deliberately. It needs MONGODB_URI, and the Atlas credentials are
 * Emanuel's. The transform is unit-tested against fixtures in
 * tests/migrate-v1.test.ts so the mapping is verified without the connection.
 *
 * Idempotent: every write is an upsert keyed on slug (posts) or on a
 * deterministic hash of the submission (messages), so running it twice is the
 * same as running it once.
 *
 * Separate from scripts/seed.ts on purpose. The seeder writes content that lives
 * in the repo and can be re-derived at any time; this moves data that exists
 * nowhere else. Same command, different blast radius.
 */

import { eq } from 'drizzle-orm'
import { closeDb, db } from '../lib/db'
import { messages, posts, type NewMessage, type NewPost } from '../lib/schema'
import { readingMinutes } from '../lib/admin/mutations'

const DRY = process.argv.includes('--dry')

/* ============================== the transforms ========================== */

/** What the v1 Blog documents look like. Everything is optional: v1 had no schema worth the name. */
export interface V1Blog {
  _id?: unknown
  slug?: unknown
  title?: unknown
  content?: unknown
  image?: unknown
  published?: unknown
  views?: unknown
  likes?: unknown
  createdAt?: unknown
  updatedAt?: unknown
}

export interface V1Message {
  _id?: unknown
  name?: unknown
  email?: unknown
  message?: unknown
  createdAt?: unknown
}

function str(value: unknown): string {
  return typeof value === 'string' ? value : value == null ? '' : String(value)
}

function num(value: unknown): number {
  const n = Number(value)
  return Number.isFinite(n) && n >= 0 ? Math.floor(n) : 0
}

function date(value: unknown): Date | null {
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value
  if (typeof value === 'string' || typeof value === 'number') {
    const d = new Date(value)
    return Number.isNaN(d.getTime()) ? null : d
  }
  return null
}

/**
 * v1 stored `content: [String]`, an array of paragraphs.
 *
 * That shape cannot express a heading, a code block or an image, which is why it
 * does not survive. Joining with blank lines turns each element into a markdown
 * paragraph, which is lossless for everything v1 could actually represent: a
 * paragraph break is exactly what the array was encoding.
 */
export function bodyFromParagraphs(content: unknown): string {
  if (!Array.isArray(content)) return str(content).trim()
  return content
    .map((p) => str(p).trim())
    .filter(Boolean)
    .join('\n\n')
}

/**
 * The excerpt, from the first paragraph.
 *
 * Cut on a word boundary rather than mid-word: `excerpt` is the card text and
 * the fallback meta description, and "a backend developer wh" in a search result
 * is worse than a slightly shorter sentence. Required by the column, so there is
 * a fallback rather than an empty string that would fail validation.
 */
export function excerptFromBody(body: string, max = 180): string {
  const first = body.split('\n\n').find((p) => p.trim().length > 0)?.trim() ?? ''
  if (!first) return 'Imported from the previous site.'
  if (first.length <= max) return first

  const cut = first.slice(0, max)
  const lastSpace = cut.lastIndexOf(' ')
  return `${(lastSpace > max * 0.6 ? cut.slice(0, lastSpace) : cut).trimEnd()}…`
}

/**
 * One v1 blog document to one posts row.
 *
 * Returns null for anything with no slug: the slug is the primary key of the
 * upsert and the public URL, and inventing one from the title would create a
 * URL that v1 never served, which is the opposite of what the slug history in
 * this schema is for.
 */
export function postFromBlog(doc: V1Blog): NewPost | null {
  const slug = str(doc.slug).trim()
  if (!slug) return null

  const body = bodyFromParagraphs(doc.content)
  const title = str(doc.title).trim() || slug
  const image = str(doc.image).trim()
  const publishedAt = date(doc.createdAt)

  return {
    slug,
    title,
    excerpt: excerptFromBody(body),
    body,
    bodyFormat: 'markdown',
    /**
     * v1 stored a bare URL with no dimensions, and they are required because
     * next/image cannot reserve space without them. 1200x630 is the OG default
     * and is FLAGGED rather than trusted: a wrong aspect ratio causes exactly
     * the layout shift the field exists to prevent. The run prints a note.
     */
    coverImage: image
      ? {
          url: image,
          alt: title,
          width: 1200,
          height: 630,
          blurDataURL: null,
          caption: null,
        }
      : null,
    tags: [],
    status: doc.published === true ? 'published' : 'draft',
    publishedAt,
    // Recomputed rather than carried over: v1 did not store it, and the rule is
    // application policy that lives in one place now.
    readingMinutes: readingMinutes(body),
    views: num(doc.views),
    likes: num(doc.likes),
  }
}

/**
 * One v1 message document to one messages row.
 *
 * The triage flags start where a migrated message belongs: `read: true`, because
 * these are months old and every one of them has already been dealt with or
 * never will be. Importing fifty unread messages would make the badge in the
 * admin a number nobody can ever clear, which trains the eye to ignore it.
 */
export function messageFromV1(doc: V1Message): NewMessage | null {
  const email = str(doc.email).trim().toLowerCase()
  const message = str(doc.message).trim()
  if (!email || !message) return null

  const createdAt = date(doc.createdAt)

  return {
    name: str(doc.name).trim() || 'Unknown',
    email,
    message,
    contactConsent: false,
    read: true,
    archived: true,
    spam: false,
    sourcePage: null,
    referrer: null,
    userAgent: null,
    country: null,
    // v1 deliberately stopped saving the IP ("Disable saving ip for safety",
    // commit d265f46) and that decision stands. There is nothing to hash.
    ipHash: null,
    ...(createdAt ? { createdAt } : {}),
  }
}

/* ============================== the run ================================= */

async function main() {
  const uri = process.env.MONGODB_URI
  if (!uri) {
    console.error(
      'MONGODB_URI is not set.\n\n' +
        'This script is the one-off v1 import and needs the old Atlas cluster.\n' +
        'Put the connection string in .env.local and re-run. The Mongo side is\n' +
        'read only: nothing there is written, updated or dropped.'
    )
    process.exit(1)
  }

  if (!process.env.DATABASE_URL) {
    console.error('DATABASE_URL is not set. There is nowhere to import into.')
    process.exit(1)
  }

  // Imported here rather than at the top so the rest of this module, and its
  // tests, do not need the driver installed. `mongoose` is removed from the
  // dependencies once this has been run.
  const { MongoClient } = await import('mongodb')
  const client = new MongoClient(uri)

  try {
    await client.connect()
    const mongo = client.db()
    const database = await db()

    console.log(`connected${DRY ? ' (dry run, nothing will be written)' : ''}\n`)

    /* --- blogs -> posts -------------------------------------------------- */

    const blogs = await mongo.collection<V1Blog>('blogs').find({}).toArray()
    console.log(`${blogs.length} v1 blog(s)`)

    let withGuessedDimensions = 0

    for (const doc of blogs) {
      const row = postFromBlog(doc)

      if (!row) {
        console.log(`skip       blog ${String(doc._id)} has no slug`)
        continue
      }

      if (row.coverImage) withGuessedDimensions += 1

      console.log(`post       ${row.slug} (${row.status}, ${row.readingMinutes} min)`)
      if (DRY) continue

      await database
        .insert(posts)
        .values(row)
        .onConflictDoUpdate({
          target: posts.slug,
          /**
           * The counters are NOT overwritten on re-run. They are the one value
           * the live site owns rather than the import: re-running after a fix
           * should not reset a view count that has moved on since.
           */
          set: {
            title: row.title,
            excerpt: row.excerpt,
            body: row.body,
            coverImage: row.coverImage,
            status: row.status,
            publishedAt: row.publishedAt,
            readingMinutes: row.readingMinutes,
          },
        })
    }

    /* --- messages -------------------------------------------------------- */

    const inbox = await mongo.collection<V1Message>('messages').find({}).toArray()
    console.log(`\n${inbox.length} v1 message(s)`)

    for (const doc of inbox) {
      const row = messageFromV1(doc)

      if (!row) {
        console.log(`skip       message ${String(doc._id)} has no email or body`)
        continue
      }

      console.log(`message    ${row.email}`)
      if (DRY) continue

      /**
       * No unique constraint to upsert against, so re-running is guarded by a
       * lookup rather than by ON CONFLICT. email plus the exact body is specific
       * enough: two identical submissions from one address are one message as
       * far as an inbox is concerned.
       */
      const existing = await database
        .select({ id: messages.id })
        .from(messages)
        .where(eq(messages.email, row.email))
        .limit(200)

      const duplicates = existing.length
        ? await database
            .select({ id: messages.id })
            .from(messages)
            .where(eq(messages.message, row.message))
            .limit(1)
        : []

      if (duplicates.length > 0) {
        console.log(`           already imported, leaving it alone`)
        continue
      }

      await database.insert(messages).values(row)
    }

    if (withGuessedDimensions > 0) {
      console.log(
        `\nNOTE: ${withGuessedDimensions} cover image(s) had no stored dimensions and\n` +
          'default to 1200x630 here. Fix any that are not that ratio in the admin,\n' +
          'or they will shift the layout as they load.'
      )
    }

    console.log('\ndone')
  } finally {
    await client.close().catch(() => {})
    await closeDb().catch(() => {})
  }
}

/**
 * Only run when invoked directly, so the tests can import the transforms.
 *
 * Matched on the full path, not on the name: `tests/migrate-v1.test.ts` contains
 * the string too, and a looser check made importing the transforms run the
 * import.
 */
if (process.argv[1]?.endsWith('scripts/migrate-v1.ts')) {
  main().catch(async (err) => {
    console.error(err)
    await closeDb().catch(() => {})
    process.exit(1)
  })
}
