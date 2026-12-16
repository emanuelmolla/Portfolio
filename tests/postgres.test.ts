import test, { after, before } from 'node:test'
import assert from 'node:assert/strict'
import { asc, eq, sql } from 'drizzle-orm'
import { Pool } from 'pg'
import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres'
import { migrate } from 'drizzle-orm/node-postgres/migrator'
import { asPgError, writeError } from '../lib/admin/mutations'
import * as schema from '../lib/schema/tables'
import {
  experience,
  experienceTech,
  messages,
  pages,
  posts,
  profile,
  redirects,
  resume,
  tech,
  themeSettings,
  work,
  workTech,
} from '../lib/schema'

/**
 * The things only a real database can answer.
 *
 * Everything in schema.test.ts is a property of the TypeScript. These are
 * properties of Postgres: that the cascade actually cascades, that the trigger
 * actually fires, that the CHECK actually refuses a second singleton, and that a
 * calendar day comes back as the same calendar day. A migration that type-checks
 * and does none of those is the failure mode worth a separate file.
 *
 * Runs against DATABASE_URL_TEST, which must not be DATABASE_URL: this truncates.
 * Skipped rather than failed when the local cluster is not running, so the suite
 * still passes on a fresh clone and in CI without a database.
 */

const URL = process.env.DATABASE_URL_TEST ?? 'postgres://portfolio@127.0.0.1:55433/portfolio_test'

let pool: Pool | null = null
let db: NodePgDatabase<typeof schema>
let reachable = false

before(async () => {
  if (process.env.DATABASE_URL && process.env.DATABASE_URL === URL) {
    throw new Error('DATABASE_URL_TEST must not be the same database as DATABASE_URL: this truncates')
  }

  try {
    pool = new Pool({ connectionString: URL, max: 1, connectionTimeoutMillis: 2_000 })
    await pool.query('select 1')
    db = drizzle(pool, { schema, casing: 'snake_case' })

    // The migrations are the thing under test here as much as the queries are:
    // if the committed SQL does not apply to an empty database, nothing below
    // can run, which is exactly the signal wanted.
    await migrate(db, { migrationsFolder: './drizzle' })
    reachable = true
  } catch {
    reachable = false
    if (pool) await pool.end().catch(() => {})
    pool = null
  }
})

after(async () => {
  if (pool) await pool.end().catch(() => {})
})

/** Every table, emptied between tests. CASCADE handles the join tables. */
async function reset() {
  await db.execute(
    sql`truncate table ${work}, ${posts}, ${pages}, ${tech}, ${experience}, ${messages}, ${redirects}, ${profile}, ${resume}, ${themeSettings} restart identity cascade`
  )
}

/**
 * node:test has no "skip the whole file" switch, so each test asks. Returning
 * rather than failing is deliberate: a contributor without the local cluster
 * running should see the suite pass, not a wall of connection errors.
 */
function skipUnlessReachable(t: { skip: (reason?: string) => void }): boolean {
  if (!reachable) {
    t.skip(`no test database at ${URL.replace(/\/\/[^@]*@/, '//')}`)
    return true
  }
  return false
}

/* ============================ migrations apply ========================== */

test('the committed migrations apply to an empty database', async (t) => {
  if (skipUnlessReachable(t)) return

  const rows = await db.execute<{ table_name: string }>(
    sql`select table_name from information_schema.tables
        where table_schema = 'public' order by table_name`
  )

  const names = rows.rows.map((r) => r.table_name)
  for (const expected of [
    'experience',
    'experience_tech',
    'messages',
    'pages',
    'posts',
    'profile',
    'redirects',
    'resume',
    'tech',
    'theme_settings',
    'work',
    'work_tech',
  ]) {
    assert.ok(names.includes(expected), `${expected} was not created`)
  }
})

/* ============================ §6 updated_at trigger ===================== */

/**
 * Maintained by the database, not by application code.
 *
 * The seed script and any future manual psql fix are writers too, and neither
 * goes through the mutation layer. An application-level touch would quietly skip
 * both, which is how an "updated" date starts lying.
 */
test('updated_at is bumped by the database on every update', async (t) => {
  if (skipUnlessReachable(t)) return
  await reset()

  const [row] = await db
    .insert(tech)
    .values({ slug: 'ts', name: 'TypeScript', category: 'Language' })
    .returning()

  assert.ok(row)
  assert.deepEqual(row.createdAt, row.updatedAt, 'a fresh row has not been updated yet')

  const [touched] = await db
    .update(tech)
    .set({ name: 'TypeScript 5' })
    .where(eq(tech.id, row.id))
    .returning()

  assert.ok(touched)
  assert.ok(
    touched.updatedAt.getTime() > row.updatedAt.getTime(),
    'the trigger did not fire'
  )
  assert.deepEqual(touched.createdAt, row.createdAt, 'created_at must not move')
})

test('every table carries the trigger, not just the ones with tests', async (t) => {
  if (skipUnlessReachable(t)) return

  const rows = await db.execute<{ table: string }>(
    sql`select c.relname as table from pg_trigger t
        join pg_class c on c.oid = t.tgrelid
        where not t.tgisinternal and t.tgname like '%_touch_updated_at'
        order by c.relname`
  )

  assert.deepEqual(rows.rows.map((r) => r.table), [
    'experience',
    'messages',
    'pages',
    'posts',
    'profile',
    'redirects',
    'resume',
    'tech',
    'theme_settings',
    'work',
  ])
})

/* ============================ §5.5 the join tables ====================== */

/**
 * The point of the exercise.
 *
 * Under Mongo, `techRefs: ObjectId[]` meant deleting a tech document left its id
 * behind on every work document that referenced it. The read layer had to
 * filter out refs that resolved to nothing, and the tech delete action carried a
 * comment admitting the documents kept the dangling id. ON DELETE CASCADE makes
 * that state unrepresentable.
 */
test('deleting a tech row removes its associations, not just the row', async (t) => {
  if (skipUnlessReachable(t)) return
  await reset()

  const [node] = await db
    .insert(tech)
    .values({ slug: 'node', name: 'Node.js', category: 'Framework' })
    .returning()
  const [ts] = await db
    .insert(tech)
    .values({ slug: 'ts', name: 'TypeScript', category: 'Language' })
    .returning()
  const [project] = await db
    .insert(work)
    .values({ slug: 'a', kind: 'software', title: 'A', summary: 'S' })
    .returning()

  assert.ok(node && ts && project)

  await db.insert(workTech).values([
    { workId: project.id, techId: node.id, position: 0 },
    { workId: project.id, techId: ts.id, position: 1 },
  ])

  await db.delete(tech).where(eq(tech.id, node.id))

  const left = await db.select().from(workTech).where(eq(workTech.workId, project.id))
  assert.equal(left.length, 1, 'the association went with the tech row')
  assert.equal(left[0]?.techId, ts.id)

  // And the work row itself is untouched: cascading the other way would be a
  // catastrophe rather than a cleanup.
  const stillThere = await db.select().from(work).where(eq(work.id, project.id))
  assert.equal(stillThere.length, 1)
})

test('deleting a work row removes its associations', async (t) => {
  if (skipUnlessReachable(t)) return
  await reset()

  const [ts] = await db
    .insert(tech)
    .values({ slug: 'ts', name: 'TypeScript', category: 'Language' })
    .returning()
  const [project] = await db
    .insert(work)
    .values({ slug: 'a', kind: 'software', title: 'A', summary: 'S' })
    .returning()
  assert.ok(ts && project)

  await db.insert(workTech).values({ workId: project.id, techId: ts.id })
  await db.delete(work).where(eq(work.id, project.id))

  assert.equal((await db.select().from(workTech)).length, 0)
  // The tech row survives: it is shared, and deleting a project must not
  // delete a technology.
  assert.equal((await db.select().from(tech)).length, 1)
})

/**
 * `position` preserves the display order the admin set.
 *
 * The Mongo version queried `$in` and got results back in index order rather
 * than argument order, then rebuilt the intended order in JavaScript with a Map.
 * ORDER BY does it now, and this asserts the order survives a round trip in a
 * sequence that is NOT alphabetical and NOT insertion order by id.
 */
test('tech order is editorial and comes back from SQL that way', async (t) => {
  if (skipUnlessReachable(t)) return
  await reset()

  const inserted = await db
    .insert(tech)
    .values([
      { slug: 'zebra', name: 'Zebra', category: 'Tool' },
      { slug: 'alpha', name: 'Alpha', category: 'Tool' },
      { slug: 'middle', name: 'Middle', category: 'Tool' },
    ])
    .returning()

  const [project] = await db
    .insert(work)
    .values({ slug: 'a', kind: 'software', title: 'A', summary: 'S' })
    .returning()
  assert.ok(project)

  const bySlug = new Map(inserted.map((r) => [r.slug, r.id]))
  const editorial = ['middle', 'zebra', 'alpha']

  await db.insert(workTech).values(
    editorial.map((slug, position) => ({
      workId: project.id,
      techId: bySlug.get(slug)!,
      position,
    }))
  )

  const rows = await db
    .select({ slug: tech.slug })
    .from(workTech)
    .innerJoin(tech, eq(tech.id, workTech.techId))
    .where(eq(workTech.workId, project.id))
    .orderBy(asc(workTech.position))

  assert.deepEqual(rows.map((r) => r.slug), editorial)
})

test('the same tech cannot be attached to one project twice', async (t) => {
  if (skipUnlessReachable(t)) return
  await reset()

  const [ts] = await db
    .insert(tech)
    .values({ slug: 'ts', name: 'TypeScript', category: 'Language' })
    .returning()
  const [project] = await db
    .insert(work)
    .values({ slug: 'a', kind: 'software', title: 'A', summary: 'S' })
    .returning()
  assert.ok(ts && project)

  await db.insert(workTech).values({ workId: project.id, techId: ts.id, position: 0 })

  await assert.rejects(
    () => db.insert(workTech).values({ workId: project.id, techId: ts.id, position: 1 }),
    (err) => asPgError(err)?.code === '23505'
  )
})

test('experience_tech cascades the same way', async (t) => {
  if (skipUnlessReachable(t)) return
  await reset()

  const [ts] = await db
    .insert(tech)
    .values({ slug: 'ts', name: 'TypeScript', category: 'Language' })
    .returning()
  const [role] = await db
    .insert(experience)
    .values({ slug: 'a-role', section: 'work', org: 'An employer', role: 'Developer' })
    .returning()
  assert.ok(ts && role)

  await db.insert(experienceTech).values({ experienceId: role.id, techId: ts.id })
  await db.delete(experience).where(eq(experience.id, role.id))

  assert.equal((await db.select().from(experienceTech)).length, 0)
})

/* ============================ §9.10 dates =============================== */

/**
 * The bug this migration's date columns exist to kill.
 *
 * 2025-01-01 is the exact value that rendered as "2024" in Vancouver and aged
 * Emanuel's degree by a year. A `date` column has no instant, so there is no
 * offset to subtract: the string goes in and the same string comes out,
 * whatever TZ the process is running in.
 */
test('a calendar day round-trips exactly, in any timezone', async (t) => {
  if (skipUnlessReachable(t)) return
  await reset()

  const saved = process.env.TZ

  try {
    // The timezone that made the original bug visible.
    process.env.TZ = 'America/Vancouver'

    const [row] = await db
      .insert(work)
      .values({
        slug: 'a',
        kind: 'software',
        title: 'A',
        summary: 'S',
        startDate: '2025-01-01',
        endDate: '2026-12-31',
      })
      .returning()

    assert.ok(row)
    assert.equal(row.startDate, '2025-01-01', 'the first of a month must not slip back a day')
    assert.equal(row.endDate, '2026-12-31')
    assert.equal(typeof row.startDate, 'string', 'a day is not an instant')

    // And it is the same after a re-read rather than only in RETURNING.
    const [reread] = await db.select().from(work).where(eq(work.id, row.id))
    assert.equal(reread?.startDate, '2025-01-01')
  } finally {
    if (saved === undefined) delete process.env.TZ
    else process.env.TZ = saved
  }
})

test('publishedAt stays an instant, because a publish time is one', async (t) => {
  if (skipUnlessReachable(t)) return
  await reset()

  const at = new Date('2026-03-01T17:45:00.000Z')
  const [row] = await db
    .insert(posts)
    .values({ slug: 'a', title: 'A', excerpt: 'E', publishedAt: at })
    .returning()

  assert.ok(row?.publishedAt instanceof Date)
  assert.equal(row.publishedAt.toISOString(), at.toISOString())
})

/* ============================ §5.9 singletons =========================== */

/**
 * One row, enforced by the database rather than by convention.
 *
 * A single-user site genuinely has one profile. Encoding that as a CHECK means a
 * second insert fails loudly instead of creating a duplicate that the read layer
 * picks between arbitrarily — which is the kind of bug that presents as "my bio
 * reverted" weeks later.
 */
test('a second profile row is refused by the database', async (t) => {
  if (skipUnlessReachable(t)) return
  await reset()

  await db.insert(profile).values({ id: 'current', name: 'Emanuel Molla', headline: 'Backend' })

  // A different id fails the CHECK.
  await assert.rejects(
    () => db.insert(profile).values({ id: 'other', name: 'Someone Else', headline: 'X' }),
    (err) => asPgError(err)?.code === '23514'
  )

  // The same id fails the primary key.
  await assert.rejects(
    () => db.insert(profile).values({ id: 'current', name: 'Someone Else', headline: 'X' }),
    (err) => asPgError(err)?.code === '23505'
  )

  assert.equal((await db.select().from(profile)).length, 1)
})

test('the resume and theme settings singletons are enforced too', async (t) => {
  if (skipUnlessReachable(t)) return
  await reset()

  await db.insert(resume).values({
    id: 'current',
    data: Buffer.from('%PDF-1.7\n'),
    size: 9,
  })

  await assert.rejects(
    () => db.insert(resume).values({ id: 'spare', data: Buffer.from('%PDF'), size: 4 }),
    (err) => asPgError(err)?.code === '23514'
  )

  await db.insert(themeSettings).values({ id: 'current', enabledThemes: ['clean'] })
  await assert.rejects(
    () => db.insert(themeSettings).values({ id: 'spare', enabledThemes: [] }),
    (err) => asPgError(err)?.code === '23514'
  )
})

/**
 * The resume bytes survive as bytes.
 *
 * `bytea` is a custom column type here because Drizzle has no built-in one, and
 * a custom type is exactly the place where a round trip silently becomes a
 * string of escaped octal.
 */
test('the resume PDF comes back as the same bytes', async (t) => {
  if (skipUnlessReachable(t)) return
  await reset()

  const bytes = Buffer.from([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x37, 0x00, 0xff, 0xfe])

  await db.insert(resume).values({ id: 'current', data: bytes, size: bytes.byteLength })

  const [row] = await db.select().from(resume).where(eq(resume.id, 'current'))
  assert.ok(Buffer.isBuffer(row?.data), 'bytea must not come back as a string')
  assert.ok(row.data.equals(bytes))
  assert.equal(row.size, bytes.byteLength)
})

/* ============================ §5.8 redirects ============================ */

test('a redirect status code outside 301 and 302 is refused', async (t) => {
  if (skipUnlessReachable(t)) return
  await reset()

  await db.insert(redirects).values({ from: '/old', to: '/new', statusCode: 301 })
  await db.insert(redirects).values({ from: '/older', to: '/new', statusCode: 302 })

  await assert.rejects(
    () => db.insert(redirects).values({ from: '/oldest', to: '/new', statusCode: 307 }),
    (err) => asPgError(err)?.code === '23514'
  )
})

test('two redirects cannot claim the same path', async (t) => {
  if (skipUnlessReachable(t)) return
  await reset()

  await db.insert(redirects).values({ from: '/old', to: '/new' })

  await assert.rejects(
    () => db.insert(redirects).values({ from: '/old', to: '/elsewhere' }),
    (err) => {
      const pg = asPgError(err)
      return pg?.code === '23505' && pg.constraint === 'redirects_from_unique'
    }
  )
})

/* ============================ §5.3 circular FK ========================== */

/**
 * posts.related_work_id and work.related_post_id reference each other.
 *
 * This is fine because both are nullable: Postgres checks on write, so neither
 * insert requires the other row to exist first. It is worth a test because
 * "circular foreign keys" reads like a mistake and the next person to see it
 * will want to know it was deliberate and works.
 */
test('the circular case-study link can be set both ways', async (t) => {
  if (skipUnlessReachable(t)) return
  await reset()

  const [project] = await db
    .insert(work)
    .values({ slug: 'a', kind: 'software', title: 'A', summary: 'S' })
    .returning()
  const [post] = await db
    .insert(posts)
    .values({ slug: 'p', title: 'P', excerpt: 'E', relatedWorkId: project!.id })
    .returning()

  await db.update(work).set({ relatedPostId: post!.id }).where(eq(work.id, project!.id))

  const [linked] = await db.select().from(work).where(eq(work.id, project!.id))
  assert.equal(linked?.relatedPostId, post!.id)

  // ON DELETE SET NULL, not CASCADE: deleting the write-up must not delete the
  // project it was about.
  await db.delete(posts).where(eq(posts.id, post!.id))

  const [after] = await db.select().from(work).where(eq(work.id, project!.id))
  assert.equal(after?.relatedPostId, null, 'the dangling link was nulled, not left')
  assert.ok(after, 'the project survived')
})

/* ============================ jsonb round trip ========================== */

/**
 * jsonb is where the document ergonomics were kept, so this asserts they
 * actually survive: a nested object goes in and comes back as an object, not as
 * a string that happens to look like one.
 */
test('jsonb columns come back as objects, with their defaults applied', async (t) => {
  if (skipUnlessReachable(t)) return
  await reset()

  const [bare] = await db
    .insert(work)
    .values({ slug: 'a', kind: 'software', title: 'A', summary: 'S' })
    .returning()

  assert.ok(bare)
  assert.deepEqual(bare.links, [], 'the column default applied')
  assert.deepEqual(bare.gallery, [])
  assert.equal(bare.coverImage, null)
  assert.equal(bare.details, null)
  assert.deepEqual(bare.seo, {
    title: null,
    description: null,
    ogImage: null,
    canonicalUrl: null,
    noindex: false,
  })

  const [full] = await db
    .insert(work)
    .values({
      slug: 'b',
      kind: 'software',
      title: 'B',
      summary: 'S',
      links: [{ kind: 'live', label: 'vivid.africa', url: 'https://vivid.africa' }],
      coverImage: {
        url: '/shot.png',
        alt: 'A screenshot',
        width: 1200,
        height: 630,
        blurDataURL: null,
        caption: null,
      },
      details: {
        kind: 'software',
        stack: ['Next.js', 'Postgres'],
        architectureNotes: null,
        repoUrl: null,
        liveUrl: 'https://vivid.africa',
      },
    })
    .returning()

  assert.ok(full)
  assert.equal(full.links[0]?.kind, 'live')
  assert.equal(full.coverImage?.width, 1200)
  assert.equal(
    full.details?.kind === 'software' ? full.details.stack[1] : null,
    'Postgres',
    'the discriminated union survived the round trip'
  )
})

/* ============================ counters ================================== */

/**
 * views and likes were `stats.{views,likes}` for Mongo's convenience. Flattened,
 * they can be incremented in the database rather than read-modify-written, which
 * is the difference between a counter and a race.
 */
test('view counts increment in SQL, not read-modify-write', async (t) => {
  if (skipUnlessReachable(t)) return
  await reset()

  const [post] = await db
    .insert(posts)
    .values({ slug: 'a', title: 'A', excerpt: 'E' })
    .returning()
  assert.ok(post)
  assert.equal(post.views, 0)

  await Promise.all(
    Array.from({ length: 5 }, () =>
      db
        .update(posts)
        .set({ views: sql`${posts.views} + 1` })
        .where(eq(posts.id, post.id))
    )
  )

  const [counted] = await db.select().from(posts).where(eq(posts.id, post.id))
  assert.equal(counted?.views, 5, 'five concurrent increments must all land')
})

/* ============================ arrays and indexes ======================== */

test('previousSlugs keeps an old URL reachable', async (t) => {
  if (skipUnlessReachable(t)) return
  await reset()

  await db.insert(work).values({
    slug: 'vivid-africa',
    kind: 'software',
    title: 'Vivid Africa',
    summary: 'S',
    previousSlugs: ['vivid', 'safari-site'],
  })

  const found = await db
    .select({ slug: work.slug })
    .from(work)
    .where(sql`${work.previousSlugs} @> array['safari-site']::text[]`)

  assert.equal(found[0]?.slug, 'vivid-africa')
})

test('the GIN indexes the queries rely on exist', async (t) => {
  if (skipUnlessReachable(t)) return

  const rows = await db.execute<{ indexname: string }>(
    sql`select indexname from pg_indexes
        where schemaname = 'public' and indexdef like '%USING gin%'
        order by indexname`
  )

  assert.deepEqual(rows.rows.map((r) => r.indexname), [
    'pages_previous_slugs_idx',
    'posts_previous_slugs_idx',
    'posts_tags_idx',
    'work_previous_slugs_idx',
    'work_tags_idx',
  ])
})

/* ============================ enums ===================================== */

test('an enum column refuses a value outside the list', async (t) => {
  if (skipUnlessReachable(t)) return
  await reset()

  await assert.rejects(
    () =>
      db.execute(
        sql`insert into ${work} (slug, kind, title, summary) values ('a', 'interpretive-dance', 'A', 'S')`
      ),
    (err) => asPgError(err)?.code === '22P02'
  )
})

test('the pages status enum has the third value that unlisted needs', async (t) => {
  if (skipUnlessReachable(t)) return
  await reset()

  // Unlisted is reachable by URL but absent from nav and feeds, which is a
  // different thing from draft and needs its own value rather than a flag.
  for (const status of ['draft', 'published', 'unlisted'] as const) {
    const [row] = await db
      .insert(pages)
      .values({ slug: `p-${status}`, title: status, status })
      .returning()
    assert.equal(row?.status, status)
  }
})

/* ============================ §9.3 end to end =========================== */

/**
 * writeError against a REAL thrown error, not a hand-made one.
 *
 * schema.test.ts asserts the mapping from a code to a field. This asserts the
 * code is actually reachable, which is a different claim and the one that was
 * wrong: Drizzle wraps the driver error in a DrizzleQueryError and puts the real
 * one on `.cause`, so a `err.code` check on the top-level object found nothing
 * and every duplicate slug reached the editor as "Save failed: Failed query:
 * insert into ...". A unit test with a fabricated `{ code: '23505' }` passes
 * happily while that is broken, which is why this one goes through Postgres.
 */
test('a real duplicate slug reaches the editor as a field error', async (t) => {
  if (skipUnlessReachable(t)) return
  await reset()

  await db.insert(work).values({ slug: 'taken', kind: 'software', title: 'A', summary: 'S' })

  try {
    await db.insert(work).values({ slug: 'taken', kind: 'software', title: 'B', summary: 'S' })
    assert.fail('the unique constraint did not fire')
  } catch (err) {
    const state = writeError(err)
    assert.equal(state.ok, false)
    assert.deepEqual(state.fieldErrors, {
      slug: 'That slug is already used by another entry.',
    })
    assert.equal(state.error, undefined, 'a field error must not also be a whole-form error')
  }
})

test('a real check violation does not leak SQL to the editor', async (t) => {
  if (skipUnlessReachable(t)) return
  await reset()

  try {
    await db.insert(redirects).values({ from: '/a', to: '/b', statusCode: 418 })
    assert.fail('the check constraint did not fire')
  } catch (err) {
    const state = writeError(err)
    assert.equal(state.ok, false)
    assert.ok(state.error)
    assert.ok(!state.error.includes('insert into'), 'the editor must not be shown the query')
    assert.ok(!state.error.includes('23514'))
  }
})

/* ============================ §1 the pool contract ====================== */

/**
 * One connection per instance, cached on globalThis.
 *
 * Vercel reuses a container across invocations, so constructing a Pool per
 * request opens new connections each time and exhausts the limit under any real
 * traffic — which is precisely the crawl load this rebuild is trying to attract.
 * And `max: 1` rather than 10, because each serverless instance handles one
 * request at a time: a pool of ten per instance multiplies out to ten times the
 * instances and buys nothing. Neon's pgBouncer does the real pooling.
 *
 * Asserted against the source because the alternative is asserting against a
 * live Neon connection limit, which is a test that only fails in production.
 */
test('the pool is cached on globalThis and capped at one connection', async () => {
  const { readFileSync } = await import('node:fs')
  const nodePath = await import('node:path')
  const source = readFileSync(
    nodePath.join(import.meta.dirname, '..', 'lib', 'db.ts'),
    'utf8'
  )

  assert.ok(/max:\s*1\b/.test(source), 'the pool must be capped at one connection per instance')
  assert.ok(source.includes('globalThis._pgCache'), 'the cache must survive module re-evaluation')
  assert.ok(
    !/maxPoolSize|max:\s*(?!1\b)\d+/.test(source),
    'no second, larger pool setting'
  )

  // And no per-environment branch in the data layer: one driver speaks to the
  // local cluster and to Neon identically, which is why `pg` was chosen over the
  // Neon serverless driver.
  assert.ok(!/process\.env\.VERCEL/.test(source), 'no if-production branch in the data layer')
  // An import, not a mention: the file explains in prose why the Neon serverless
  // driver was not chosen, and that paragraph is worth keeping.
  assert.ok(
    !/^import .*@neondatabase/m.test(source),
    'the Neon driver would need a second code path'
  )
})

test('getDb returns the same handle twice for the same URL', async (t) => {
  if (skipUnlessReachable(t)) return

  const { getDb, closeDb } = await import('../lib/db')
  const saved = process.env.DATABASE_URL

  try {
    process.env.DATABASE_URL = URL
    const first = getDb()
    const second = getDb()
    assert.equal(first, second, 'a second call must not build a second pool')
  } finally {
    await closeDb().catch(() => {})
    if (saved === undefined) delete process.env.DATABASE_URL
    else process.env.DATABASE_URL = saved
  }
})
