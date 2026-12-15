import test from 'node:test'
import assert from 'node:assert/strict'
import {
  bodyFromParagraphs,
  excerptFromBody,
  messageFromV1,
  postFromBlog,
} from '../scripts/migrate-v1'
import { zPostInsert } from '../lib/schema'

/**
 * The v1 import, tested without the v1 database.
 *
 * The ETL cannot be run tonight: it needs MONGODB_URI and the Atlas credentials
 * are Emanuel's. That is a reason to test the transform harder, not a reason to
 * ship it unverified — it runs once, against data that exists nowhere else, and
 * a mapping bug found afterwards is found too late.
 *
 * The fixtures are shaped like the real documents: v1 had no schema worth the
 * name, so every field is treated as possibly absent, possibly the wrong type.
 */

/* ============================== body ==================================== */

/**
 * v1 stored `content: [String]`, an array of paragraphs. Joining with blank
 * lines is lossless for everything that shape could represent, because a
 * paragraph break is precisely what the array was encoding.
 */
test('paragraph arrays become markdown paragraphs', () => {
  assert.equal(
    bodyFromParagraphs(['First paragraph.', 'Second paragraph.']),
    'First paragraph.\n\nSecond paragraph.'
  )

  // Empty elements were common: v1's editor appended one on every save.
  assert.equal(bodyFromParagraphs(['Real.', '', '   ', 'Also real.']), 'Real.\n\nAlso real.')
  assert.equal(bodyFromParagraphs([]), '')
  assert.equal(bodyFromParagraphs(undefined), '')

  // Already a string on some documents, because v1 changed its mind once.
  assert.equal(bodyFromParagraphs('  A single string.  '), 'A single string.')
})

/* ============================== excerpt ================================= */

test('the excerpt is the first paragraph, cut on a word boundary', () => {
  assert.equal(excerptFromBody('Short enough.\n\nSecond.'), 'Short enough.')

  const long = `${'word '.repeat(60)}end`
  const excerpt = excerptFromBody(long)

  assert.ok(excerpt.length <= 181, 'capped')
  assert.ok(excerpt.endsWith('…'), 'truncation is visible')
  assert.ok(!/\bwor…$/.test(excerpt), 'cut on a space, not mid-word')
})

test('a post with no body still gets a valid excerpt', () => {
  // excerpt is NOT NULL and the zod schema requires at least one character, so
  // an empty string here would fail the insert on the one document that has no
  // content. A placeholder is honest and loads.
  const excerpt = excerptFromBody('')
  assert.ok(excerpt.length > 0)
  assert.equal(excerpt, 'Imported from the previous site.')
})

/* ============================== posts =================================== */

test('a complete v1 blog becomes a valid posts row', () => {
  const row = postFromBlog({
    _id: 'abc',
    slug: 'starting-at-bcit',
    title: 'Starting at BCIT',
    content: ['The first paragraph.', 'The second paragraph.'],
    image: 'https://res.cloudinary.com/x/image.jpg',
    published: true,
    views: 110,
    likes: 64,
    createdAt: new Date('2025-02-11T19:57:18.859Z'),
  })

  assert.ok(row)
  assert.equal(row.slug, 'starting-at-bcit')
  assert.equal(row.title, 'Starting at BCIT')
  assert.equal(row.body, 'The first paragraph.\n\nThe second paragraph.')
  assert.equal(row.excerpt, 'The first paragraph.')
  assert.equal(row.status, 'published')
  assert.equal(row.views, 110)
  assert.equal(row.likes, 64)
  assert.equal(row.publishedAt?.toISOString(), '2025-02-11T19:57:18.859Z')
  assert.equal(row.readingMinutes, 1, 'recomputed, not carried over')

  // And it actually satisfies the generated schema, which is the real check:
  // a transform that produces a shape the table rejects fails at 3am, once.
  const parsed = zPostInsert.safeParse(row)
  assert.equal(parsed.success, true, JSON.stringify(parsed.error?.issues))
})

test('an unpublished v1 blog arrives as a draft, not as published', () => {
  for (const published of [false, undefined, null, 0, 'false']) {
    const row = postFromBlog({ slug: 'a', content: ['x'], published })
    assert.equal(row?.status, 'draft', `published: ${String(published)}`)
  }

  assert.equal(postFromBlog({ slug: 'a', content: ['x'], published: true })?.status, 'published')
})

/**
 * The slug is the public URL and the key of the upsert. Inventing one from the
 * title would create a URL v1 never served, which is the opposite of what the
 * slug history in this schema exists to protect.
 */
test('a blog with no slug is skipped rather than guessed at', () => {
  assert.equal(postFromBlog({ _id: 'x', title: 'Has a title', content: ['x'] }), null)
  assert.equal(postFromBlog({ slug: '   ', title: 'Blank' }), null)
})

test('a missing title falls back to the slug rather than being empty', () => {
  const row = postFromBlog({ slug: 'untitled-post', content: ['x'] })
  assert.equal(row?.title, 'untitled-post')
})

test('junk counters become zero, never NaN', () => {
  const row = postFromBlog({
    slug: 'a',
    content: ['x'],
    views: 'lots',
    likes: -5,
  })

  assert.equal(row?.views, 0)
  assert.equal(row?.likes, 0, 'a negative count is not a count')
})

test('a bad date becomes null rather than Invalid Date', () => {
  // An Invalid Date reaches the driver and fails the whole insert with a message
  // that names neither the document nor the field.
  assert.equal(postFromBlog({ slug: 'a', content: ['x'], createdAt: 'nonsense' })?.publishedAt, null)
  assert.equal(postFromBlog({ slug: 'a', content: ['x'], createdAt: {} })?.publishedAt, null)

  const fromString = postFromBlog({
    slug: 'a',
    content: ['x'],
    createdAt: '2025-06-30T20:19:02.936Z',
  })
  assert.equal(fromString?.publishedAt?.toISOString(), '2025-06-30T20:19:02.936Z')
})

/**
 * v1 stored a bare image URL with no dimensions. They are required because
 * next/image cannot reserve space without them, so the import supplies the OG
 * default and the run prints a note rather than pretending it knows.
 */
test('a v1 cover image gets flagged default dimensions, not zeros', () => {
  const row = postFromBlog({
    slug: 'a',
    title: 'A title',
    content: ['x'],
    image: 'https://example.com/a.jpg',
  })

  assert.deepEqual(row?.coverImage, {
    url: 'https://example.com/a.jpg',
    alt: 'A title',
    width: 1200,
    height: 630,
    blurDataURL: null,
    caption: null,
  })

  // Zeros would fail zMedia's positive-integer check and take the whole import
  // down on one document.
  assert.equal(zPostInsert.safeParse(row).success, true)
})

test('no image means no coverImage, not an empty one', () => {
  assert.equal(postFromBlog({ slug: 'a', content: ['x'] })?.coverImage, null)
  assert.equal(postFromBlog({ slug: 'a', content: ['x'], image: '  ' })?.coverImage, null)
})

/* ============================== messages ================================ */

/**
 * Migrated messages arrive read and archived.
 *
 * These are months old and have each either been dealt with or never will be.
 * Importing fifty unread messages makes the badge in the admin a number nobody
 * can clear, which trains the eye to ignore it — and an inbox indicator that is
 * always wrong is worse than none.
 */
test('a migrated message arrives filed, not unread', () => {
  const row = messageFromV1({
    name: 'Ada Lovelace',
    email: '  ADA@Example.COM ',
    message: 'I would like to talk about the engine.',
    createdAt: new Date('2025-03-04T00:00:00.000Z'),
  })

  assert.ok(row)
  assert.equal(row.email, 'ada@example.com', 'trimmed and lowercased, as the column expects')
  assert.equal(row.name, 'Ada Lovelace')
  assert.equal(row.read, true)
  assert.equal(row.archived, true)
  assert.equal(row.spam, false)
  assert.equal(row.createdAt?.toISOString(), '2025-03-04T00:00:00.000Z')
})

test('the raw IP is not reconstructed, because v1 stopped storing it', () => {
  const row = messageFromV1({ email: 'a@b.co', message: 'Hello there' })
  assert.equal(row?.ipHash, null)
  assert.equal(row?.userAgent, null)
  assert.equal(row?.country, null)
})

test('a message with no address or no body is skipped', () => {
  assert.equal(messageFromV1({ message: 'Anonymous' }), null)
  assert.equal(messageFromV1({ email: 'a@b.co' }), null)
  assert.equal(messageFromV1({ email: '  ', message: '  ' }), null)
})

test('a missing name becomes Unknown rather than an empty column', () => {
  const row = messageFromV1({ email: 'a@b.co', message: 'Hello there' })
  assert.equal(row?.name, 'Unknown')
})

test('a message with no date is left to the column default', () => {
  const row = messageFromV1({ email: 'a@b.co', message: 'Hello there', createdAt: 'nonsense' })
  assert.ok(row)
  assert.equal('createdAt' in row, false, 'omitted, so now() applies rather than null')
})

/* ============================== safety ================================== */

/**
 * The Mongo side is read only. This reads the script rather than running it,
 * because the whole point is that it has not been run: the assertion worth
 * making before it touches production data is that it contains no write.
 */
test('the ETL contains no write against the Mongo side', async () => {
  const { readFileSync } = await import('node:fs')
  const path = await import('node:path')
  const source = readFileSync(
    path.join(import.meta.dirname, '..', 'scripts', 'migrate-v1.ts'),
    'utf8'
  )

  for (const write of [
    'insertOne',
    'insertMany',
    'updateOne',
    'updateMany',
    'deleteOne',
    'deleteMany',
    'drop(',
    'dropCollection',
    'findOneAndUpdate',
    'findOneAndDelete',
    'bulkWrite',
    'renameCollection',
  ]) {
    assert.ok(!source.includes(write), `the ETL calls ${write} on the source database`)
  }

  // And it only ever reads the two collections it documents.
  const collections = [...source.matchAll(/\.collection<\w+>\('(\w+)'\)/g)].map((m) => m[1])
  assert.deepEqual(collections.sort(), ['blogs', 'messages'])
})
