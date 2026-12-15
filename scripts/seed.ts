/**
 * Seeds Postgres from lib/content/_seed.ts.
 *
 *   npm run seed            write seed content
 *   npm run seed -- --dry   report what would happen, change nothing
 *
 * Idempotent: every write is an upsert keyed on slug, so running it twice is the
 * same as running it once. That matters because this is the script you re-run
 * after fixing a mapping, and a seeder that is only safe the first time is a
 * seeder nobody dares use.
 *
 * Requires DATABASE_URL. The v1 Atlas migration is NOT here any more: it is a
 * one-off ETL with a different risk profile and lives in scripts/migrate-v1.ts.
 */

import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { eq } from 'drizzle-orm'
import { closeDb, db } from '../lib/db'
import {
  experience,
  experienceTech,
  looksLikePdf,
  pages,
  posts,
  profile,
  resume,
  tech,
  work,
  workTech,
} from '../lib/schema'
import {
  seedExperienceRows,
  seedExperienceTech,
  seedPageRows,
  seedPostRows,
  seedProfileRow,
  seedTechRows,
  seedWorkRows,
  seedWorkTech,
} from '../lib/content/_seed-rows'

const DRY = process.argv.includes('--dry')

function log(action: string, detail: string) {
  console.log(`${DRY ? '[dry] ' : ''}${action.padEnd(10)} ${detail}`)
}

/**
 * Strip the fields a seed row carries that the database owns.
 *
 * `id` in particular: the seed rows carry a slug-derived placeholder so the
 * no-database path has stable keys, but the real table generates its own uuid
 * and an upsert must not try to change a primary key an existing row already
 * has. `createdAt` is dropped for the same reason and `updatedAt` because the
 * trigger owns it.
 */
function insertable<T extends { id?: string; createdAt?: Date; updatedAt?: Date }>(row: T) {
  const rest = { ...row }
  delete rest.id
  delete rest.createdAt
  delete rest.updatedAt
  return rest
}

async function main() {
  if (!process.env.DATABASE_URL) {
    console.error('DATABASE_URL is not set. Put it in .env.local and re-run.')
    process.exit(1)
  }

  const database = await db()
  console.log(`connected${DRY ? ' (dry run, nothing will be written)' : ''}\n`)

  /* --- tech first: the join tables reference it -------------------------- */

  const techIdBySlug = new Map<string, string>()

  for (const row of seedTechRows) {
    log('tech', row.slug)
    if (DRY) continue

    const [saved] = await database
      .insert(tech)
      .values(insertable(row))
      .onConflictDoUpdate({ target: tech.slug, set: insertable(row) })
      .returning({ id: tech.id, slug: tech.slug })

    if (saved) techIdBySlug.set(saved.slug, saved.id)
  }

  /**
   * The seed rows reference tech by the slug-derived placeholder id. Map those
   * onto the real uuids the insert above returned.
   */
  const placeholderToReal = new Map<string, string>()
  for (const row of seedTechRows) {
    const real = techIdBySlug.get(row.slug)
    if (real) placeholderToReal.set(row.id, real)
  }

  /* --- profile: a singleton, always id 'current' ------------------------- */

  log('profile', seedProfileRow.name)
  if (!DRY) {
    const values = { ...insertable(seedProfileRow), id: 'current' }
    await database
      .insert(profile)
      .values(values)
      .onConflictDoUpdate({ target: profile.id, set: insertable(seedProfileRow) })
  }

  /* --- work, then its ordered tech associations -------------------------- */

  for (const row of seedWorkRows) {
    const refs = (seedWorkTech.get(row.slug) ?? [])
      .map((placeholder) => placeholderToReal.get(placeholder))
      .filter((id): id is string => Boolean(id))

    log('work', `${row.slug} (${refs.length} tech)`)
    if (DRY) continue

    const [saved] = await database
      .insert(work)
      .values(insertable(row))
      .onConflictDoUpdate({ target: work.slug, set: insertable(row) })
      .returning({ id: work.id })

    if (!saved) continue

    /**
     * Replace rather than merge. The seed file is the source of truth for which
     * tech a seeded project claims, so a ref removed from the file has to
     * disappear from the database; merging would make removal impossible and
     * leave the order undefined.
     */
    await database.delete(workTech).where(eq(workTech.workId, saved.id))
    if (refs.length > 0) {
      await database
        .insert(workTech)
        .values(refs.map((techId, position) => ({ workId: saved.id, techId, position })))
    }
  }

  for (const row of seedExperienceRows) {
    const refs = (seedExperienceTech.get(row.slug) ?? [])
      .map((placeholder) => placeholderToReal.get(placeholder))
      .filter((id): id is string => Boolean(id))

    log('experience', `${row.slug} (${refs.length} tech)`)
    if (DRY) continue

    const [saved] = await database
      .insert(experience)
      .values(insertable(row))
      .onConflictDoUpdate({ target: experience.slug, set: insertable(row) })
      .returning({ id: experience.id })

    if (!saved) continue

    await database.delete(experienceTech).where(eq(experienceTech.experienceId, saved.id))
    if (refs.length > 0) {
      await database
        .insert(experienceTech)
        .values(
          refs.map((techId, position) => ({ experienceId: saved.id, techId, position }))
        )
    }
  }

  for (const row of seedPageRows) {
    log('page', row.slug)
    if (DRY) continue
    await database
      .insert(pages)
      .values(insertable(row))
      .onConflictDoUpdate({ target: pages.slug, set: insertable(row) })
  }

  for (const row of seedPostRows) {
    log('post', row.slug)
    if (DRY) continue
    await database
      .insert(posts)
      .values(insertable(row))
      .onConflictDoUpdate({ target: posts.slug, set: insertable(row) })
  }

  await importResume()

  console.log('\ndone')
  await closeDb()
}

/**
 * Move public/resume.pdf into the database, once.
 *
 * Only if nothing is stored yet, so re-running the seed never overwrites a newer
 * file uploaded through the admin with the older one still sitting in the repo.
 * That is the failure this guard exists for: seeding is meant to be safe to run
 * twice, and silently reverting the resume would make it the one operation that
 * is not.
 */
async function importResume() {
  const database = await db()

  const existing = await database
    .select({ id: resume.id })
    .from(resume)
    .where(eq(resume.id, 'current'))
    .limit(1)

  if (existing.length > 0) {
    log('resume', 'already stored, leaving it alone')
    return
  }

  const file = path.join(process.cwd(), 'public', 'resume.pdf')

  let bytes: Buffer
  try {
    bytes = await readFile(file)
  } catch {
    log('resume', 'no public/resume.pdf to import')
    return
  }

  if (!looksLikePdf(bytes)) {
    log('resume', 'public/resume.pdf is not a PDF, skipping')
    return
  }

  log('resume', `importing public/resume.pdf (${(bytes.byteLength / 1024).toFixed(0)} KB)`)
  if (DRY) return

  await database.insert(resume).values({
    id: 'current',
    data: bytes,
    contentType: 'application/pdf',
    size: bytes.byteLength,
    originalName: 'resume.pdf',
    indexable: false,
  })
}

main().catch(async (err) => {
  console.error(err)
  await closeDb().catch(() => {})
  process.exit(1)
})
