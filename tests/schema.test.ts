import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import path from 'node:path'

import {
  EMPTY_SEO,
  normalizeTag,
  zExperienceInsert,
  zMessageInput,
  zPageInsert,
  zPostInsert,
  zProfileInsert,
  zRedirectInsert,
  zTechInsert,
  zWorkInsert,
  work,
  posts,
  pages,
  tech,
  experience,
  profile,
  redirects,
  messages,
  resume,
  themeSettings,
} from '../lib/schema'
import { readingMinutes, resolvePublishedAt, writeError } from '../lib/admin/mutations'
import { day, dayString, toDayInput } from '../lib/admin/form'
import { isAdminEmail, adminEmails } from '../auth'

/**
 * The migration's own regression suite.
 *
 * SCHEMA-DESIGN.md §9 lists ten behaviours that were each fixed once and are
 * easy to break again. Six of them are already covered in admin.test.ts (the
 * resume filename, the PDF magic bytes, the preview HMAC). The rest are here,
 * along with the two properties the migration itself exists to create: one
 * definition per field, and validation that survives the trip through jsonb.
 */

const ROOT = path.join(import.meta.dirname, '..')
const read = (p: string) => readFileSync(path.join(ROOT, p), 'utf8')

/* ============================ §7 single source of truth ================== */

/**
 * Every jsonb column must have an explicit zod override.
 *
 * This is the one silent failure mode of generating validators from columns:
 * drizzle-zod types an un-overridden jsonb column as `unknown`, which
 * type-checks perfectly and accepts absolutely anything at runtime. The
 * validation we have today would be destroyed and nothing would say so.
 *
 * So rather than trusting a checklist in a comment, the test reads the table
 * definitions, finds every jsonb column, and asserts the generated schema
 * actually rejects a value of the wrong shape.
 */
test('every jsonb column is validated, not typed as unknown', () => {
  const tables = read('lib/schema/tables.ts')

  // `foo: jsonb()` — the column name is the TS key immediately before it.
  const jsonbColumns = [...tables.matchAll(/^\s{4}(\w+): jsonb\(\)/gm)].map((m) => m[1])

  assert.ok(jsonbColumns.length >= 15, `expected to find the jsonb columns, got ${jsonbColumns.length}`)

  // Nothing in the file should set a jsonb column without a $type: an untyped
  // jsonb column is `unknown` all the way down.
  const untyped = [...tables.matchAll(/^\s{4}(\w+): jsonb\(\)(?!\s*\n?\s*\.?\$type)/gm)]
    .map((m) => m[1])
    .filter((name) => !tables.includes(`${name}: jsonb()\n      .$type`))

  assert.deepEqual(untyped, [], 'these jsonb columns have no $type and are therefore unknown')
})

test('a jsonb value of the wrong shape is rejected, not stored', () => {
  // seo is jsonb. Without the zSeo override this would pass.
  const bad = zPostInsert.safeParse({
    slug: 'a',
    title: 'A',
    excerpt: 'E',
    seo: { description: 'x'.repeat(300) },
  })
  assert.equal(bad.success, false, 'a 300-character meta description must not validate')

  // coverImage is jsonb. Dimensions are required: next/image cannot reserve
  // space without them, and the layout shift is the thing this field exists
  // to prevent.
  const noDimensions = zPostInsert.safeParse({
    slug: 'a',
    title: 'A',
    excerpt: 'E',
    coverImage: { url: '/a.png', alt: 'A' },
  })
  assert.equal(noDimensions.success, false, 'an image without width and height must not validate')

  // links is jsonb. `kind` is a pgEnum that no column uses, enforced here.
  const badLink = zWorkInsert.safeParse({
    slug: 'a',
    kind: 'software',
    title: 'A',
    summary: 'S',
    links: [{ kind: 'myspace', url: 'https://example.com' }],
  })
  assert.equal(badLink.success, false, 'an unknown link kind must not validate')

  // details is jsonb and a discriminated union: the wrong variant for the kind
  // must not pass.
  const badDetails = zWorkInsert.safeParse({
    slug: 'a',
    kind: 'software',
    title: 'A',
    summary: 'S',
    details: { kind: 'software', stack: 'not-an-array' },
  })
  assert.equal(badDetails.success, false, 'a malformed details payload must not validate')
})

/**
 * The error messages are the visible half of the schema: they surface in the
 * admin through zodFieldErrors, keyed by field name. Losing one during the
 * migration would replace a sentence with "Invalid input".
 */
test('the hand-written error messages survived the move', () => {
  const cases: [ReturnType<typeof zPostInsert.safeParse>, string][] = [
    [zPostInsert.safeParse({ slug: 'a', title: 'A', excerpt: '' }), 'Write an excerpt'],
    [zPostInsert.safeParse({ slug: 'a', title: '', excerpt: 'E' }), 'A title is required'],
    [zPostInsert.safeParse({ slug: '', title: 'A', excerpt: 'E' }), 'A slug is required'],
  ]

  for (const [result, expected] of cases) {
    assert.equal(result.success, false)
    if (!result.success) {
      const messages = result.error.issues.map((i) => i.message).join(' | ')
      assert.ok(messages.includes(expected), `expected "${expected}" in: ${messages}`)
    }
  }

  const summary = zWorkInsert.safeParse({ slug: 'a', kind: 'software', title: 'A', summary: '' })
  assert.equal(summary.success, false)
  if (!summary.success) {
    assert.ok(summary.error.issues.some((i) => i.message.includes('one-line summary')))
  }

  const org = zExperienceInsert.safeParse({ slug: 'a', section: 'work', org: '', role: 'Dev' })
  assert.equal(org.success, false)
  if (!org.success) {
    assert.ok(org.error.issues.some((i) => i.message === 'Which organisation?'))
  }

  const headline = zProfileInsert.safeParse({ name: 'E', headline: '' })
  assert.equal(headline.success, false)
  if (!headline.success) {
    assert.ok(headline.error.issues.some((i) => i.message.includes('hiring manager')))
  }

  const bio = zProfileInsert.safeParse({
    name: 'E',
    headline: 'H',
    bio: { short: 'x'.repeat(200), long: '' },
  })
  assert.equal(bio.success, false)
  if (!bio.success) {
    assert.ok(bio.error.issues.some((i) => i.message.includes('under 155 characters')))
  }

  const code = zRedirectInsert.safeParse({ from: '/a', to: '/b', statusCode: 307 })
  assert.equal(code.success, false)
  if (!code.success) {
    assert.ok(code.error.issues.some((i) => i.message.includes('301')))
  }
})

/**
 * The normalisation transform is cheap now and expensive to retrofit.
 *
 * Note what it does and does not do. Case and punctuation runs collapse, so
 * 'NextJS' and 'nextjs' become one tag. 'Next.js' does NOT, because the dot
 * becomes a separator: it is 'next-js'. That is the existing v1 rule and it is
 * left alone — folding separators away as well would merge 'co-op' into 'coop'.
 */
test('tags are deduplicated and normalised on write', () => {
  const parsed = zPostInsert.parse({
    slug: 'a',
    title: 'A',
    excerpt: 'E',
    tags: ['nextjs', 'NextJS', '  NEXTJS  ', '  Spaced Out  ', '', '!!!'],
  })

  assert.deepEqual(parsed.tags, ['nextjs', 'spaced-out'], 'case folds, empties drop')

  assert.equal(normalizeTag('Node.js!!'), 'node-js')
  assert.equal(normalizeTag('  Client Work  '), 'client-work')
  assert.equal(normalizeTag('!!!'), '')
})

/** The contact form lowercases, which was a Mongoose option before. */
test('a submitted email is trimmed and lowercased', () => {
  const parsed = zMessageInput.parse({
    name: '  Ada  ',
    email: '  ADA@Example.COM ',
    message: 'Ten characters at least, here.',
  })

  assert.equal(parsed.email, 'ada@example.com')
  assert.equal(parsed.name, 'Ada')
  assert.equal(parsed.contactConsent, false)
})

test('the contact form will not accept server-owned fields', () => {
  // read, spam, archived and ipHash are set by the server. Accepting them from
  // the request would let anyone mark their own message read or spoof an origin.
  const keys = Object.keys(zMessageInput.shape)
  assert.deepEqual(keys.sort(), [
    'contactConsent',
    'email',
    'message',
    'name',
    'website',
  ])
})

/**
 * The structural claim of the whole migration: no field name is typed twice.
 *
 * `lib/schema/index.ts` is allowed to name a column only to attach a message or
 * a jsonb shape to it. If it ever contains a bare `z.string()` or `z.boolean()`
 * for something the column already describes, the duplication is back.
 */
test('the validators do not restate column types', () => {
  const index = read('lib/schema/index.ts')

  // Every real column name, from the tables themselves.
  const columnNames = new Set(
    [work, posts, pages, tech, experience, profile, redirects, messages].flatMap((t) =>
      Object.keys(t)
    )
  )

  // A bare primitive declaration for something that IS a column is the
  // duplication coming back. A declaration for something that is not a column
  // (a jsonb interior field, the honeypot) is the schema doing its actual job.
  const restated = [...index.matchAll(/^\s+(\w+): z\.(string|boolean|number)\(\)/gm)]
    .map((m) => m[1])
    .filter((name) => columnNames.has(name))

  assert.deepEqual(restated, [], 'these column types are declared twice')
})

/* ============================ §9.1 guard() in every action ============== */

/**
 * The single most important security property of the admin, and invisible in
 * the UI.
 *
 * A server action compiles to its own POST endpoint with a stable id, callable
 * by anyone who has read the page source. The layout's auth gate never runs for
 * that request. So every exported action has to check authorisation itself, and
 * forgetting it in one action is the whole hole.
 *
 * This walks the action files rather than testing one of them, because the risk
 * is not that an action is wrong today — it is that a NEW action is added
 * without a gate and nothing complains.
 *
 * Three gates count, because they answer three different questions:
 *   guard()        signed in AND a database to write to. The default.
 *   requireAdmin() signed in, redirecting rather than returning a form state.
 *   adminOrNull()  signed in, for an action that needs no database.
 *
 * An action may also delegate to a private helper in the same file that calls
 * one of them, which is what the message triage actions do.
 */

/**
 * The actions that are deliberately ungated, each for a stated reason.
 *
 * This list is the point of the test: an action is either gated or it is here
 * with a justification, and adding a name to it is a visible decision in a diff
 * rather than an omission nobody notices.
 */
const PUBLIC_ACTIONS: Record<string, string> = {
  'app/admin/actions.ts -> signInWith': 'the sign-in action itself; gating it would lock everyone out',
  'app/admin/actions.ts -> signOutAction': 'signing out must work even with a broken session',
  'app/contact/actions.ts -> submitMessage': 'the public contact form; validated and rate-limitable, not gated',
}

const GATES = ['guard()', 'requireAdmin(', 'adminOrNull()']

test('every exported server action checks authorisation', () => {
  const files = actionFiles()
  assert.ok(files.length >= 8, `expected to find the action files, found ${files.length}`)

  const ungated: string[] = []

  for (const file of files) {
    const source = read(file)
    if (!source.includes("'use server'")) continue

    // Helpers in the same file that gate on behalf of their callers.
    const gatingHelpers = allFunctions(source)
      .filter((fn) => GATES.some((gate) => fn.body.includes(gate)))
      .map((fn) => fn.name)

    for (const fn of exportedFunctions(source)) {
      const key = `${file} -> ${fn.name}`
      if (key in PUBLIC_ACTIONS) continue

      const gated =
        GATES.some((gate) => fn.body.includes(gate)) ||
        gatingHelpers.some((helper) => new RegExp(`\\b${helper}\\s*\\(`).test(fn.body))

      if (!gated) ungated.push(key)
    }
  }

  assert.deepEqual(ungated, [], 'these server actions reach data with no authorisation check')
})

/**
 * The exemption list must not rot: every name on it has to still exist. An
 * entry for a deleted action is a standing permission for whatever is written
 * under that name next.
 */
test('the public-action exemptions all still exist', () => {
  for (const key of Object.keys(PUBLIC_ACTIONS)) {
    const [file, name] = key.split(' -> ')
    const names = exportedFunctions(read(file)).map((fn) => fn.name)
    assert.ok(names.includes(name), `${key} is exempted but no longer exists`)
  }
})

/** The gate must come FIRST, before anything reads or writes. */
test('authorisation is checked before any data access', () => {
  const late: string[] = []

  for (const file of actionFiles()) {
    const source = read(file)
    if (!source.includes("'use server'")) continue

    for (const fn of exportedFunctions(source)) {
      const gateAt = Math.min(
        ...GATES.map((gate) => fn.body.indexOf(gate)).filter((i) => i !== -1),
        Number.MAX_SAFE_INTEGER
      )
      if (gateAt === Number.MAX_SAFE_INTEGER) continue

      const before = fn.body.slice(0, gateAt)
      // A read or a write before the gate is the bug. `formData.get` is fine:
      // it touches nothing but the request.
      if (/\bdb\(\)|\bawait\s+(read|list)[A-Z]/.test(before)) {
        late.push(`${file} -> ${fn.name}`)
      }
    }
  }

  assert.deepEqual(late, [], 'these actions touch data before checking authorisation')
})

/* ============================ §9.2 updateTag, not revalidateTag ========= */

/**
 * In Next 16 these are different things. revalidateTag takes a cache-life
 * profile and expires eventually, refreshing in the background, so the very
 * next read can still return the old value. updateTag purges immediately with
 * read-your-own-writes semantics.
 *
 * A CMS needs the latter, and not as a preference: an editor who saves and then
 * sees the previous version concludes the save failed and saves again.
 */
test('the mutation layer purges with updateTag, never revalidateTag', () => {
  const mutations = read('lib/admin/mutations.ts')

  assert.ok(mutations.includes('updateTag'), 'updateTag is the one to use')
  assert.ok(
    !/[^a-zA-Z]revalidateTag\s*\(/.test(mutations),
    'revalidateTag expires eventually; a CMS needs an immediate purge'
  )
})

test('no action reaches around the mutation layer to revalidate', () => {
  for (const file of [...actionFiles(), 'lib/admin/messages.ts', 'lib/theme/settings.ts']) {
    const source = read(file)
    assert.ok(
      !/[^a-zA-Z]revalidateTag\s*\(/.test(source),
      `${file} calls revalidateTag directly`
    )
  }
})

/* ============================ §9.3 duplicate key -> field error ========= */

/**
 * The Postgres rewrite of the old E11000 string match.
 *
 * Two things are better than before: SQLSTATE is a stable five-character code
 * rather than a substring of a message that changes between versions, and
 * `err.constraint` names the constraint exactly instead of being scraped out
 * with a regex.
 */
test('a unique violation becomes a message on the right field', () => {
  const onSlug = writeError({
    code: '23505',
    constraint: 'work_slug_unique',
    message: 'duplicate key value violates unique constraint "work_slug_unique"',
  })

  assert.equal(onSlug.ok, false)
  assert.deepEqual(onSlug.fieldErrors, {
    slug: 'That slug is already used by another entry.',
  })

  // Every sluggable table maps the same way.
  for (const constraint of [
    'posts_slug_unique',
    'pages_slug_unique',
    'tech_slug_unique',
    'experience_slug_unique',
  ]) {
    const result = writeError({ code: '23505', constraint })
    assert.ok(result.fieldErrors?.slug, `${constraint} should land on slug`)
  }

  // The redirect table's unique column is not called slug.
  const onFrom = writeError({ code: '23505', constraint: 'redirects_from_unique' })
  assert.deepEqual(onFrom.fieldErrors, {
    from: 'That from is already used by another entry.',
  })
})

test('the other constraint classes get their own message, not a stack trace', () => {
  const fk = writeError({ code: '23503', constraint: 'work_tech_tech_id_tech_id_fk' })
  assert.equal(fk.ok, false)
  assert.ok(fk.error?.includes('deleted'))
  assert.equal(fk.fieldErrors, undefined)

  const check = writeError({ code: '23514', constraint: 'redirects_status_code_check' })
  assert.equal(check.ok, false)
  assert.ok(check.error?.includes('not one the database accepts'))
})

test('a plain error still reaches the editor as a sentence', () => {
  const result = writeError(new Error('connection terminated'))
  assert.equal(result.ok, false)
  assert.ok(result.error?.includes('connection terminated'))
})

/* ============================ §9.5 resolvePublishedAt ================== */

/**
 * status and publishedAt are separate fields deliberately. Overloading
 * "publishedAt is null means draft" makes scheduled publishing impossible and
 * cannot tell "never published" from "unpublished".
 */
test('publishedAt is stamped once, never overwritten, never erased', () => {
  const entered = new Date('2026-01-01T00:00:00.000Z')
  const existing = new Date('2025-06-01T00:00:00.000Z')

  // What the editor typed always wins, so backdating works.
  assert.equal(resolvePublishedAt('published', entered, existing), entered)
  assert.equal(resolvePublishedAt('draft', entered, null), entered)

  // Nothing typed, already published once: the original date stands.
  assert.equal(resolvePublishedAt('published', null, existing), existing)

  // Unpublishing does not erase the date.
  assert.equal(resolvePublishedAt('draft', null, existing), existing)

  // First publish with nothing entered gets stamped now.
  const stamped = resolvePublishedAt('published', null, null)
  assert.ok(stamped instanceof Date)

  // A draft that has never been published has no date.
  assert.equal(resolvePublishedAt('draft', null, null), null)
})

/* ============================ reading time ============================== */

/**
 * This was a Mongoose pre('save') hook. Hooks have no Drizzle equivalent, which
 * is fine, because a hook was the wrong home: the word-count rule is editorial
 * policy, not data integrity, so it belongs in the mutation layer rather than in
 * a database trigger. Compare touch_updated_at, which IS data integrity.
 */
test('reading time is recomputed, not stored by hand', () => {
  assert.equal(readingMinutes(''), 0)
  assert.equal(readingMinutes('   '), 0)
  // Anything with words rounds up to at least a minute: "0 min read" is worse
  // than slightly generous.
  assert.equal(readingMinutes('one two three'), 1)
  assert.equal(readingMinutes(Array(230).fill('word').join(' ')), 1)
  assert.equal(readingMinutes(Array(920).fill('word').join(' ')), 4)
})

/* ============================ §9.10 dates render in the right year ====== */

/**
 * The structural fix, tested at the boundary that used to lose a day.
 *
 * A `date` column has no instant and no zone. The admin posts ten characters,
 * stores ten characters, and reads back ten characters — there is no conversion
 * left in which an offset could be subtracted. The old path parsed to a Date
 * and formatted it in the viewer's timezone, which rendered 2025-01-01 as
 * "2024" in Vancouver and quietly aged a degree by a year.
 */
test('a calendar day survives the form round trip unchanged', () => {
  const fd = new FormData()
  fd.set('startDate', '2025-01-01')

  const stored = dayString(fd, 'startDate')
  assert.equal(stored, '2025-01-01', 'no parsing, so nothing to shift')
  assert.equal(toDayInput(stored), '2025-01-01')

  // Including on the boundary that used to break: the first of a month, read
  // back from the database as a bare string.
  assert.equal(toDayInput('2025-01-01'), '2025-01-01')
  assert.equal(new Date('2025-01-01').getUTCFullYear(), 2025)
})

test('a malformed day is null rather than a stored empty string', () => {
  const fd = new FormData()
  fd.set('a', '')
  fd.set('b', 'not a date')
  fd.set('c', '2025-13-45')

  assert.equal(dayString(fd, 'a'), null)
  assert.equal(dayString(fd, 'b'), null)
  // Shape-valid but nonsense: Postgres rejects it, which is the right layer.
  assert.equal(dayString(fd, 'c'), '2025-13-45')
  assert.equal(toDayInput(null), '')
  assert.equal(toDayInput(undefined), '')
})

test('publishedAt is still an instant, because publish time is one', () => {
  const fd = new FormData()
  fd.set('publishedAt', '2026-03-01')

  const value = day(fd, 'publishedAt')
  assert.ok(value instanceof Date)
  assert.equal(value?.toISOString(), '2026-03-01T00:00:00.000Z')
})

/* ============================ §9.9 empty allow-list denies ============== */

test('an empty admin allow-list denies everyone', () => {
  const saved = [process.env.ADMIN_EMAILS, process.env.ADMIN_EMAIL]

  try {
    delete process.env.ADMIN_EMAILS
    delete process.env.ADMIN_EMAIL
    assert.deepEqual(adminEmails(), [])
    assert.equal(isAdminEmail('anyone@example.com'), false, 'unset must not mean allow all')

    process.env.ADMIN_EMAILS = '  '
    assert.equal(isAdminEmail('anyone@example.com'), false, 'blank must not mean allow all')

    process.env.ADMIN_EMAILS = 'Owner@Example.com'
    assert.equal(isAdminEmail('owner@example.com'), true)
    assert.equal(isAdminEmail(' OWNER@EXAMPLE.COM '), true)
    assert.equal(isAdminEmail('someone@example.com'), false)
    assert.equal(isAdminEmail(null), false)
  } finally {
    if (saved[0] === undefined) delete process.env.ADMIN_EMAILS
    else process.env.ADMIN_EMAILS = saved[0]
    if (saved[1] === undefined) delete process.env.ADMIN_EMAIL
    else process.env.ADMIN_EMAIL = saved[1]
  }
})

/* ============================ schema shape ============================== */

test('the tables carry the columns the contract promises', () => {
  const columns = (table: object) => Object.keys(table).sort()

  // stats.{views,likes} flattened: a counter wants `set views = views + 1`.
  assert.ok(columns(posts).includes('views'))
  assert.ok(columns(posts).includes('likes'))
  assert.ok(!columns(posts).includes('stats'))

  // meta.{userAgent,country} flattened: two scalars nested for no reason.
  assert.ok(columns(messages).includes('userAgent'))
  assert.ok(columns(messages).includes('country'))
  assert.ok(!columns(messages).includes('meta'))

  // bio and location stay nested: every read site destructures them as a unit.
  assert.ok(columns(profile).includes('bio'))
  assert.ok(columns(profile).includes('location'))

  // mediaRefs is gone. It was ObjectId[] ref 'Image' and there has never been an
  // Image collection, so it was a dangling reference from the day it was added.
  assert.ok(!columns(work).includes('mediaRefs'))

  // techRefs is gone as a column: it is a join table now.
  assert.ok(!columns(work).includes('techRefs'))
  assert.ok(!columns(experience).includes('techRefs'))

  // The singletons are keyed on a text id, not a uuid.
  for (const table of [profile, resume, themeSettings]) {
    assert.ok(Object.keys(table).includes('id'))
  }

  assert.ok(columns(tech).includes('order'))
  assert.ok(columns(pages).includes('navOrder'))
  assert.ok(columns(redirects).includes('from'))
})

test('no table declares proficiency, and it should stay that way', () => {
  // Self-rated skill levels appear on a lot of job-seeker portfolios and no
  // respected personal sites. v1 had `proficiency: 'Intermediate'` on every
  // entry. If the field does not exist, the bar chart of one's own competence
  // cannot be rendered.
  assert.ok(!Object.keys(tech).includes('proficiency'))
})

test('the empty SEO default is complete, not {}', () => {
  // '{}'::jsonb would type-check and hand the read layer a Seo whose every field
  // is undefined, which is how noindex becomes a silent almost-false.
  assert.deepEqual(Object.keys(EMPTY_SEO).sort(), [
    'canonicalUrl',
    'description',
    'noindex',
    'ogImage',
    'title',
  ])
  assert.equal(EMPTY_SEO.noindex, false)
})

/* ============================ migrations ================================ */

test('the trigger migration is in the journal and covers every table', () => {
  const journal = JSON.parse(read('drizzle/meta/_journal.json')) as {
    entries: { tag: string }[]
  }

  const tags = journal.entries.map((e) => e.tag)
  assert.ok(tags.includes('0001_touch_updated_at'), 'the hand-written migration must be journalled')

  const sqlFile = read('drizzle/0001_touch_updated_at.sql')
  for (const table of [
    'tech',
    'work',
    'posts',
    'experience',
    'pages',
    'messages',
    'redirects',
    'profile',
    'resume',
    'theme_settings',
  ]) {
    assert.ok(sqlFile.includes(`'${table}'`), `${table} has no updated_at trigger`)
  }
})

test('every migration in the folder is journalled, and vice versa', () => {
  const journal = JSON.parse(read('drizzle/meta/_journal.json')) as {
    entries: { tag: string }[]
  }
  const onDisk = readdirSync(path.join(ROOT, 'drizzle'))
    .filter((f) => f.endsWith('.sql'))
    .map((f) => f.replace(/\.sql$/, ''))
    .sort()

  assert.deepEqual(journal.entries.map((e) => e.tag).sort(), onDisk)
})

/* ============================ helpers =================================== */

/** Every admin action file, found rather than listed, so a new one is covered. */
function actionFiles(): string[] {
  const out: string[] = []

  const walk = (dir: string) => {
    for (const entry of readdirSync(path.join(ROOT, dir), { withFileTypes: true })) {
      const rel = path.join(dir, entry.name)
      if (entry.isDirectory()) walk(rel)
      else if (entry.name === 'actions.ts' || entry.name.endsWith('-actions.ts')) out.push(rel)
    }
  }

  walk('app')
  return out.sort()
}

/** Every function declaration in a module, exported or not. */
function allFunctions(source: string): { name: string; body: string }[] {
  return [
    ...exportedFunctions(source),
    ...bodiesFor(source, /(?<!export\s)(?<!export\s{1,8})async\s+function\s+(\w+)\s*\(/g),
  ]
}

/**
 * The exported function declarations in a module, with their bodies.
 *
 * Brace counting rather than a parser: the suite has no dependencies beyond
 * node:test on purpose, and the shapes here are all `export async function
 * name(...) { ... }`.
 */
function exportedFunctions(source: string): { name: string; body: string }[] {
  return bodiesFor(source, /export\s+async\s+function\s+(\w+)\s*\(/g)
}

function bodiesFor(source: string, pattern: RegExp): { name: string; body: string }[] {
  const out: { name: string; body: string }[] = []

  for (const match of source.matchAll(pattern)) {
    const name = match[1]
    const open = source.indexOf('{', match.index + match[0].length)
    if (open === -1) continue

    let depth = 0
    let end = open
    for (let i = open; i < source.length; i += 1) {
      if (source[i] === '{') depth += 1
      else if (source[i] === '}') {
        depth -= 1
        if (depth === 0) {
          end = i
          break
        }
      }
    }

    out.push({ name, body: source.slice(open, end + 1) })
  }

  return out
}
