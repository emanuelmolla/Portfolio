/**
 * One-off production operations.
 *
 * Reads `.env.prod`, which is gitignored and loaded by NOTHING else: not Next,
 * not `npm run dev`, not the test suite. That is the point. Production
 * credentials living in `.env.local` would mean a routine `npm run seed` during
 * development silently overwrites the live site, because the seeder upserts on
 * slug and deletes-then-reinserts the tech joins.
 *
 * Nothing here ever prints a secret. Connection strings are reported as host
 * only, keys as a length. If you need to know whether a value is right, run
 * `check`, which tells you what it points at without showing it.
 *
 *   npm run prod:check     what is set, what is missing, where it points
 *   npm run prod:migrate   create the tables
 *   npm run prod:assets    upload images to R2, rewrite the seed URLs
 *   npm run prod:seed      write content into the database (refuses to clobber)
 *   npm run prod:env       push these values to Vercel
 */

import { readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { PutObjectCommand } from '@aws-sdk/client-s3'
import {
  contentTypeFor,
  imageFormat,
  imageSize,
  objectKey,
  publicUrl,
  r2,
  resetR2Client,
} from '../lib/uploads'

const REQUIRED = [
  'DATABASE_URL',
  'R2_ACCOUNT_ID',
  'R2_ACCESS_KEY_ID',
  'R2_SECRET_ACCESS_KEY',
  'R2_BUCKET',
  'R2_PUBLIC_BASE_URL',
  'AUTH_SECRET',
  'ADMIN_EMAILS',
  'AUTH_GOOGLE_ID',
  'AUTH_GOOGLE_SECRET',
  'REVALIDATE_SECRET',
] as const

const OPTIONAL = ['RESEND_API_KEY', 'CONTACT_FROM_EMAIL', 'CONTACT_TO_EMAIL'] as const

/** Host only. A connection string in a terminal is a leaked password. */
function describeDatabase(url: string): string {
  try {
    const u = new URL(url)
    const pooled = u.hostname.includes('-pooler')
    return `${u.hostname}${u.pathname} ${pooled ? '(pooled)' : '(DIRECT, not pooled)'}`
  } catch {
    return 'unparseable'
  }
}

function mask(value: string): string {
  return `set, ${value.length} chars`
}

async function loadEnv(): Promise<Record<string, string>> {
  const file = path.join(process.cwd(), '.env.prod')
  let raw: string
  try {
    raw = await readFile(file, 'utf8')
  } catch {
    fail(`No .env.prod. Copy .env.prod.example to .env.prod and fill it in.`)
  }

  const env: Record<string, string> = {}
  for (const line of raw!.split('\n')) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('#')) continue
    const eq = trimmed.indexOf('=')
    if (eq === -1) continue
    const key = trimmed.slice(0, eq).trim()
    let value = trimmed.slice(eq + 1).trim()
    // Tolerate quotes: people paste them in from dashboards.
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1)
    }
    if (value) env[key] = value
  }
  return env
}

function fail(message: string): never {
  console.error(`\n  ${message}\n`)
  process.exit(1)
}

/** Put the production values on process.env so the app's own modules see them. */
function apply(env: Record<string, string>): void {
  for (const [k, v] of Object.entries(env)) process.env[k] = v
  resetR2Client()
}

/**
 * Run one of the existing scripts as a child process with production values in
 * its environment, rather than importing it. They each call main() at the top
 * level and read DATABASE_URL on load, so importing would run them at the wrong
 * moment; spawning also means this file cannot accidentally reuse a pool that
 * is still pointed at the local database.
 */
function runScript(file: string, env: Record<string, string>): void {
  const result = spawnSync('npx', ['tsx', file], {
    stdio: 'inherit',
    env: { ...process.env, ...env },
  })
  if (result.status !== 0) {
    fail(`${file} exited with code ${result.status}`)
  }
}

function requireAll(env: Record<string, string>, keys: readonly string[]): void {
  const missing = keys.filter((k) => !env[k])
  if (missing.length > 0) {
    fail(`Missing in .env.prod: ${missing.join(', ')}`)
  }
}

/* ----------------------------------------------------------------- check --- */

async function check(): Promise<void> {
  const env = await loadEnv()

  console.log('\n  .env.prod\n')
  for (const key of REQUIRED) {
    const value = env[key]
    if (!value) {
      console.log(`  ${'MISSING'.padEnd(10)} ${key}`)
      continue
    }
    const detail =
      key === 'DATABASE_URL'
        ? describeDatabase(value)
        : key === 'R2_PUBLIC_BASE_URL' || key === 'R2_BUCKET' || key === 'ADMIN_EMAILS'
          ? value
          : mask(value)
    console.log(`  ${'ok'.padEnd(10)} ${key.padEnd(22)} ${detail}`)
  }

  for (const key of OPTIONAL) {
    console.log(`  ${(env[key] ? 'ok' : 'unset').padEnd(10)} ${key}`)
  }

  const missing = REQUIRED.filter((k) => !env[k])
  console.log(
    missing.length === 0
      ? '\n  Ready. Next: npm run prod:migrate\n'
      : `\n  ${missing.length} still to fill in.\n`
  )

  if (env.DATABASE_URL && !env.DATABASE_URL.includes('-pooler')) {
    console.log(
      '  WARNING: that is not the pooled endpoint. Use the host with -pooler in\n' +
        '  it, or serverless invocations will exhaust the connection limit.\n'
    )
  }
  if (env.AUTH_SECRET && env.AUTH_SECRET === process.env.AUTH_SECRET) {
    console.log('  WARNING: AUTH_SECRET is the same as the local one. Generate a new one.\n')
  }
}

/* --------------------------------------------------------------- migrate --- */

async function migrate(): Promise<void> {
  const env = await loadEnv()
  requireAll(env, ['DATABASE_URL'])
  apply(env)

  console.log(`\n  Migrating ${describeDatabase(env.DATABASE_URL)}`)
  runScript('scripts/migrate.ts', env)
  console.log('  done\n')
}

/* ------------------------------------------------------------------ seed --- */

async function seed(force: boolean): Promise<void> {
  const env = await loadEnv()
  requireAll(env, ['DATABASE_URL'])
  apply(env)

  const { db } = await import('../lib/db')
  const { work } = await import('../lib/schema')
  const database = await db()
  const existing = await database.select({ id: work.id }).from(work)

  if (existing.length > 0 && !force) {
    fail(
      `That database already holds ${existing.length} projects.\n` +
        `  Seeding upserts on slug, so any edit made in the admin since the last\n` +
        `  seed would be overwritten. Re-run with --force if that is what you want.`
    )
  }

  console.log(`\n  Seeding ${describeDatabase(env.DATABASE_URL)}`)
  runScript('scripts/seed.ts', env)
  await purgeCache(env)
  console.log('  done\n')
}

/**
 * The seeder writes straight to Postgres, so the running app keeps serving the
 * content it cached before. Vercel's Data Cache survives redeploys, so this is
 * not self-healing: without this call the live site stays stale indefinitely.
 */
async function purgeCache(env: Record<string, string>): Promise<void> {
  const secret = env.REVALIDATE_SECRET
  const site = env.SITE_URL || 'https://www.emanuelmolla.dev'

  if (!secret) {
    console.log('  no REVALIDATE_SECRET, skipping cache purge: the live site may stay stale')
    return
  }

  try {
    const response = await fetch(`${site}/api/revalidate`, {
      method: 'POST',
      headers: { authorization: `Bearer ${secret}`, 'content-type': 'application/json' },
      body: '{}',
      signal: AbortSignal.timeout(20_000),
    })
    const detail = (await response.json().catch(() => null)) as { purged?: string[] } | null
    console.log(
      response.ok
        ? `  cache purged: ${detail?.purged?.join(', ') ?? 'all tags'}`
        : `  cache purge failed (${response.status}); the live site may stay stale`
    )
  } catch (err) {
    console.log(`  cache purge failed: ${err instanceof Error ? err.message : String(err)}`)
  }
}

/* ---------------------------------------------------------------- assets --- */

/**
 * Move every image the seed references into R2, then rewrite the seed to point
 * at the bucket.
 *
 * Two sources: files under public/shots (the screenshots) and the v1 Cloudinary
 * URLs still in the seed. Both end up in the same bucket so there is one place
 * images live, and res.cloudinary.com can leave next.config.ts.
 *
 * The seed file is SOURCE, so this rewrites it and the change gets committed.
 * Rewriting the database instead would be undone by the next seed.
 */
async function assets(): Promise<void> {
  const env = await loadEnv()
  requireAll(env, [
    'R2_ACCOUNT_ID',
    'R2_ACCESS_KEY_ID',
    'R2_SECRET_ACCESS_KEY',
    'R2_BUCKET',
    'R2_PUBLIC_BASE_URL',
  ])
  apply(env)

  const seedPath = path.join(process.cwd(), 'lib', 'content', '_seed.ts')
  let source = await readFile(seedPath, 'utf8')

  // Both quote styles: the v1 blog covers were imported with double quotes.
  const localRefs = [
    ...new Set([...source.matchAll(/["'](\/shots\/[^"']+)["']/g)].map((m) => m[1])),
  ]
  const remoteRefs = [
    ...new Set(
      [...source.matchAll(/["'](https:\/\/res\.cloudinary\.com\/[^"']+)["']/g)].map((m) => m[1])
    ),
  ]

  console.log(
    `\n  ${localRefs.length} local images, ${remoteRefs.length} Cloudinary images -> ${env.R2_BUCKET}\n`
  )

  const mapping = new Map<string, string>()

  for (const ref of [...localRefs, ...remoteRefs]) {
    // Already migrated. Re-running must not mint a second copy under a new key.
    if (ref.startsWith(process.env.R2_PUBLIC_BASE_URL as string)) {
      console.log(`  skip  ${ref.split('/').pop()} (already on the bucket)`)
      continue
    }
    const isLocal = ref.startsWith('/')
    const bytes = isLocal
      ? new Uint8Array(await readFile(path.join(process.cwd(), 'public', ref)))
      : new Uint8Array(await (await fetch(ref)).arrayBuffer())

    const format = imageFormat(bytes)
    if (!format) {
      console.log(`  SKIP  ${ref} (not a recognised image)`)
      continue
    }

    const name = path.basename(ref.split('?')[0])
    const key = objectKey(name, format)

    await r2().send(
      new PutObjectCommand({
        Bucket: process.env.R2_BUCKET,
        Key: key,
        Body: bytes,
        ContentType: contentTypeFor(format),
        CacheControl: 'public, max-age=31536000, immutable',
      })
    )

    const url = publicUrl(key)
    mapping.set(ref, url)

    const size = await imageSize(bytes)
    console.log(`  ok    ${name.padEnd(28)} ${size?.width}x${size?.height} -> ${key}`)
  }

  for (const [from, to] of mapping) {
    source = source.split(`'${from}'`).join(`'${to}'`)
    source = source.split(`"${from}"`).join(`'${to}'`)
  }
  await writeFile(seedPath, source)

  console.log(
    `\n  Rewrote ${mapping.size} URLs in lib/content/_seed.ts.\n` +
      `  Commit that, then run: npm run prod:seed -- --force\n`
  )
}

/* ------------------------------------------------------------------- env --- */

/**
 * Push the same values to Vercel, so there is no manual paste step.
 *
 * `vercel login` and `vercel link` are interactive and have to be done once by
 * hand; everything after that is this command.
 */
async function pushEnv(): Promise<void> {
  const env = await loadEnv()
  requireAll(env, REQUIRED)

  const keys = [...REQUIRED, ...OPTIONAL].filter((k) => env[k])

  /**
   * Stored as Secrets rather than Config, so they cannot be read back out of
   * the dashboard. Only the genuinely secret ones: the rest stay readable so
   * a misconfiguration can be diagnosed by looking.
   */
  const SECRET = new Set([
    'DATABASE_URL',
    'R2_SECRET_ACCESS_KEY',
    'AUTH_SECRET',
    'AUTH_GOOGLE_SECRET',
    'RESEND_API_KEY',
    'REVALIDATE_SECRET',
  ])

  // Preview too: a preview deployment with no variables cannot be used to
  // rehearse the real thing, which is the entire reason to make one.
  const targets = ['production', 'preview']

  console.log(`\n  Pushing ${keys.length} variables to ${targets.join(' and ')}\n`)

  for (const key of keys) {
    const results = targets.map((target) => {
      const args = ['vercel', 'env', 'add', key, '--environment', target, '--force']
      if (SECRET.has(key)) args.push('--sensitive')
      return spawnSync('npx', args, {
        input: env[key],
        stdio: ['pipe', 'ignore', 'pipe'],
        encoding: 'utf8',
      })
    })
    const ok = results.every((r) => r.status === 0)
    const note = SECRET.has(key) ? 'secret' : 'config'
    console.log(`  ${(ok ? 'ok' : 'FAILED').padEnd(8)} ${key.padEnd(22)} ${note}`)
    if (!ok) {
      const err = results.find((r) => r.status !== 0)?.stderr
      if (err) console.log(`           ${err.trim().split('\n')[0]}`)
    }
  }

  console.log('\n  done. Rehearse with: npx vercel deploy\n')
}

/* ------------------------------------------------------------------ main --- */

const [command, ...rest] = process.argv.slice(2)
const force = rest.includes('--force')

const commands: Record<string, () => Promise<void>> = {
  check,
  migrate,
  seed: () => seed(force),
  assets,
  env: pushEnv,
}

const run = commands[command ?? '']
if (!run) {
  console.error(`\n  Usage: npm run prod:<${Object.keys(commands).join('|')}>\n`)
  process.exit(1)
}

run()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error(`\n  ${err instanceof Error ? err.message : String(err)}\n`)
    process.exit(1)
  })
