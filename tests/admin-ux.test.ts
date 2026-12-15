import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

/**
 * The admin's upload and ordering behaviour, plus the one security property that
 * is invisible in the UI.
 *
 * Same rule as tests/admin.test.ts: these cover the things whose failure is
 * silent. A dropzone that does not accept a drop is obvious the first time it is
 * used. A blur placeholder that lets `javascript:` through, a reorder that
 * mutates its input, and a server action missing its guard all look completely
 * fine from the screen.
 */

import { parseMedia, sanitizeBlur } from '../lib/admin/form'
import {
  blurPlaceholder,
  contentTypeFor,
  imageFormat,
  imageSize,
  objectKey,
  publicUrl,
} from '../lib/uploads'
import { moveItem } from '../components/admin/RowList'

/* --------------------------------------------------------- placeholders --- */

const REAL_BLUR = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAA=='

test('a generated blur placeholder survives the round trip', () => {
  assert.equal(sanitizeBlur(REAL_BLUR), REAL_BLUR)
  assert.equal(sanitizeBlur(`  ${REAL_BLUR}  `), REAL_BLUR)
})

test('blur placeholders that are not base64 images are dropped', () => {
  for (const input of [
    '',
    '   ',
    null,
    undefined,
    'javascript:alert(1)',
    'data:text/html;base64,PHNjcmlwdD4=',
    'data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=',
    'https://example.com/tiny.jpg',
    'data:image/jpeg;base64,not base64 at all!',
  ]) {
    assert.equal(sanitizeBlur(input), null, `should have rejected ${String(input)}`)
  }
})

test('an oversized placeholder is no placeholder', () => {
  const huge = `data:image/jpeg;base64,${'A'.repeat(9000)}`
  assert.equal(sanitizeBlur(huge), null)
})

test('parseMedia carries the placeholder through and launders a bad one', () => {
  const good = new FormData()
  good.set('coverImage.url', 'https://res.cloudinary.com/x/image/upload/v1/a.png')
  good.set('coverImage.alt', 'A screenshot of the dashboard')
  good.set('coverImage.width', '1280')
  good.set('coverImage.height', '720')
  good.set('coverImage.blurDataURL', REAL_BLUR)

  const parsed = parseMedia(good, 'coverImage')
  assert.ok('value' in parsed && parsed.value)
  assert.equal((parsed.value as Record<string, unknown>).blurDataURL, REAL_BLUR)

  const bad = new FormData()
  bad.set('coverImage.url', '/local.png')
  bad.set('coverImage.alt', 'Something')
  bad.set('coverImage.width', '100')
  bad.set('coverImage.height', '100')
  bad.set('coverImage.blurDataURL', 'data:text/html;base64,PHNjcmlwdD4=')

  const laundered = parseMedia(bad, 'coverImage')
  assert.ok('value' in laundered && laundered.value)
  assert.equal((laundered.value as Record<string, unknown>).blurDataURL, null)
})

test('an image with no dimensions is still refused', () => {
  // Dimensions are hidden fields now, so this can only happen to a hand-written
  // post. The message has to stay, because next/image cannot reserve the box.
  const fd = new FormData()
  fd.set('coverImage.url', 'https://example.com/a.png')
  fd.set('coverImage.alt', 'Alt')

  const parsed = parseMedia(fd, 'coverImage')
  assert.ok('error' in parsed && parsed.error)
  assert.match(parsed.error!['coverImage.width'], /pixel width and height/)
})

/* ---------------------------------------------------------- r2 uploads --- */

test('the object key takes its extension from the sniffed format, not the name', () => {
  // A JPEG misnamed .png must be stored as the JPEG it actually is, or R2 will
  // serve it under the wrong content type forever.
  assert.match(objectKey('shot.png', 'jpeg'), /^portfolio\/[0-9a-f-]{36}-shot\.jpeg$/)
})

test('the object key slugifies a messy screenshot name and stays unique', () => {
  const name = 'Screenshot 2026-12-15 at 09.41.22.png'
  const a = objectKey(name, 'png')
  const b = objectKey(name, 'png')

  assert.match(a, /^portfolio\/[0-9a-f-]{36}-screenshot-2026-12-15-at-09-41-22\.png$/)
  // Two uploads of the same filename must not collide.
  assert.notEqual(a, b)
})

test('a very long name is truncated so the key stays a sane length', () => {
  const key = objectKey('a'.repeat(200) + '.png', 'png')
  const stem = key.split('-').pop()!.replace('.png', '')
  assert.equal(stem.length, 48)
})

test('a name with nothing slugifiable still yields a usable key', () => {
  assert.match(objectKey('...', 'webp'), /^portfolio\/[0-9a-f-]{36}\.webp$/)
})

test('the public URL joins without doubling or dropping the slash', () => {
  const previous = process.env.R2_PUBLIC_BASE_URL
  try {
    process.env.R2_PUBLIC_BASE_URL = 'https://cdn.example.com/'
    assert.equal(publicUrl('portfolio/a.png'), 'https://cdn.example.com/portfolio/a.png')
    process.env.R2_PUBLIC_BASE_URL = 'https://cdn.example.com'
    assert.equal(publicUrl('portfolio/a.png'), 'https://cdn.example.com/portfolio/a.png')
  } finally {
    if (previous === undefined) delete process.env.R2_PUBLIC_BASE_URL
    else process.env.R2_PUBLIC_BASE_URL = previous
  }
})

test('jpeg keeps its real media type rather than becoming image/jpg', () => {
  assert.equal(contentTypeFor('jpeg'), 'image/jpeg')
  assert.equal(contentTypeFor('webp'), 'image/webp')
})

test('dimensions and the blur are read from real image bytes', async () => {
  // A real file from public/, because the whole point of moving off Cloudinary is
  // that these two values are now derived here instead of returned by the store.
  const bytes = new Uint8Array(
    await readFile(new URL('../public/shots/vivid-africa/home.webp', import.meta.url))
  )

  assert.equal(imageFormat(bytes), 'webp')
  assert.deepEqual(await imageSize(bytes), { width: 1440, height: 900 })

  const blur = await blurPlaceholder(bytes)
  assert.ok(blur, 'a real screenshot should produce a placeholder')
  assert.match(blur!, /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/)
  // Must stay small enough to inline in the HTML on every render.
  assert.ok(blur!.length < 4096, `placeholder was ${blur!.length} characters`)
})

test('a file that is not an image produces no dimensions and no placeholder', async () => {
  const notAnImage = new Uint8Array(Buffer.from('This is plainly not a PNG, whatever it is named.'))

  assert.equal(imageFormat(notAnImage), null)
  assert.equal(await imageSize(notAnImage), null)
  // Never throws: a missing placeholder costs a plain box, not a failed upload.
  assert.equal(await blurPlaceholder(notAnImage), null)
})

/* --------------------------------------------------------------- order --- */

test('moveItem reorders without mutating the array it was given', () => {
  const original = ['a', 'b', 'c', 'd']

  assert.deepEqual(moveItem(original, 0, 2), ['b', 'c', 'a', 'd'])
  assert.deepEqual(moveItem(original, 3, 0), ['d', 'a', 'b', 'c'])
  assert.deepEqual(moveItem(original, 2, 1), ['a', 'c', 'b', 'd'])
  assert.deepEqual(original, ['a', 'b', 'c', 'd'])
})

test('a move off either end of the list changes nothing', () => {
  const original = ['a', 'b', 'c']

  // This is what the arrow buttons rely on: they are disabled at the ends, and
  // this is the second line of defence if that ever regresses.
  assert.deepEqual(moveItem(original, 0, -1), original)
  assert.deepEqual(moveItem(original, 2, 3), original)
  assert.deepEqual(moveItem(original, 1, 1), original)
  assert.deepEqual(moveItem(original, 9, 0), original)
})

/* ---------------------------------------------------------------- guard --- */

/**
 * Every server action calls guard() first.
 *
 * A server action is a separately addressable POST endpoint. The admin layout
 * gate never runs for one, so an action without this line accepts a write from
 * anybody who can find its id. There is no way to see the mistake on the screen,
 * which is exactly why it is worth a test that reads the source.
 *
 * Static, not behavioural, deliberately: calling the real actions needs a
 * database and a session, and the thing being protected against is a line going
 * missing during an edit, which the text catches directly.
 */
/**
 * Sign-in and sign-out are the one exception, because they by definition run
 * before there is an admin to guard. Named rather than pattern-matched, so
 * adding a second exception is a deliberate edit to this list.
 */
const UNGUARDED = ['app/admin/actions.ts']

function actionFiles(dir: string, found: string[] = []): string[] {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) actionFiles(path, found)
    else if (entry.name.endsWith('actions.ts') && !UNGUARDED.includes(path)) found.push(path)
  }
  return found
}

test('every server action reaches a gate before touching the database', () => {
  const files = actionFiles('app/admin')
  assert.ok(files.length >= 9, `expected to find the action files, found ${files.length}`)

  const checked: string[] = []

  for (const file of files) {
    const source = readFileSync(file, 'utf8')
    assert.match(source, /^'use server'/, `${file} is not marked 'use server'`)

    /**
     * Three accepted spellings of the same idea, and no more.
     *
     * guard() is the normal one: it checks the session AND the database and
     * hands back an ActionState to return. diagnostics-actions.ts checks the
     * session alone on purpose, because sending a test email needs an admin but
     * not a database, and refusing it when the database is down would remove the
     * one diagnostic that still works. settings/actions.ts uses requireAdmin,
     * which redirects rather than returning, because the theme settings screen
     * has somewhere sensible to send you.
     *
     * The list is literal on purpose. A new spelling should have to be added
     * here, by someone who has looked at what it actually checks.
     */
    const GATES = ['await guard()', 'await adminOrNull()', 'await requireAdmin(']

    const isGate = (line: string | undefined) =>
      Boolean(line) && GATES.some((gate) => line!.includes(gate))

    const firstStatementOf = (chunk: string) =>
      chunk
        .slice(chunk.indexOf('{') + 1)
        .split('\n')
        .map((line) => line.trim())
        .find((line) => line.length > 0 && !line.startsWith('//') && !line.startsWith('*'))

    /**
     * Private helpers that are themselves gated.
     *
     * messages/actions.ts is four one-line exports over a shared update(), which
     * is where its guard lives. That is correct, and a rule that only looked at
     * the exported function would either fail it or have to be weakened for
     * everyone. So a thin delegation is allowed, but only to a helper in the same
     * file that is gated itself.
     */
    const gatedHelpers = new Set<string>()
    for (const chunk of source.split(/\nasync function /).slice(1)) {
      if (isGate(firstStatementOf(chunk))) gatedHelpers.add(chunk.slice(0, chunk.indexOf('(')))
    }

    const chunks = source.split(/export async function /).slice(1)
    assert.ok(chunks.length > 0, `${file} exports no actions`)

    for (const chunk of chunks) {
      const name = chunk.slice(0, chunk.indexOf('('))
      const body = chunk.slice(chunk.indexOf('{') + 1)

      /**
       * The real rule is "gated before it touches anything", not "gated on line
       * one". setArchived reads one boolean off the form first, which is fine;
       * reading a field cannot write to the database. So this compares positions
       * instead of matching the first line, which is both stricter about what
       * matters and quieter about what does not.
       */
      const positions = [
        ...GATES.map((gate) => body.indexOf(gate)),
        ...[...gatedHelpers].map((helper) => body.indexOf(`await ${helper}(`)),
      ].filter((at) => at !== -1)

      assert.ok(positions.length > 0, `${file}: ${name} never reaches a gate`)

      const gate = Math.min(...positions)
      const write = body.search(/\w*Model\.|\.save\(\)/)

      assert.ok(
        write === -1 || gate < write,
        `${file}: ${name} touches the database before it is gated`
      )
      checked.push(`${file}:${name}`)
    }
  }

  assert.ok(checked.length >= 20, `only checked ${checked.length} actions`)
})

test('the only unguarded actions are sign-in and sign-out', () => {
  const source = readFileSync('app/admin/actions.ts', 'utf8')
  const exported = [...source.matchAll(/export async function (\w+)/g)].map((match) => match[1])

  // If this file ever grows a third export, that export is an admin write with
  // no gate in front of it and this failure is the only thing that will say so.
  assert.deepEqual(exported.sort(), ['signInWith', 'signOutAction'])
})
