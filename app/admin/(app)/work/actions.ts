'use server'

import { redirect } from 'next/navigation'
import { eq } from 'drizzle-orm'
import { db } from '@/lib/db'
import { work, zWorkInsert } from '@/lib/schema'
import { isUuid, readWork } from '@/lib/admin/read'
import { slugify } from '@/lib/slug'
import { TAGS } from '@/lib/content/_util'
import {
  body,
  day,
  dayString,
  flag,
  many,
  optInt,
  optText,
  parseMedia,
  parseSeo,
  rows,
  sanitizeBlur,
  text,
  tokens,
  zodFieldErrors,
} from '@/lib/admin/form'
import {
  guard,
  resolvePublishedAt,
  revalidate,
  saved,
  setTechRefs,
  trackSlugChange,
  writeError,
  type ActionState,
} from '@/lib/admin/mutations'

/**
 * The kind-specific half of a work record.
 *
 * `details` is a discriminated union, so exactly one shape is valid for the
 * selected kind and the others must not be written. Reading whichever inputs
 * happen to be present would store a software record carrying a leftover
 * `outlet` from when it was briefly set to writing.
 *
 * The fields referencing collections that do not exist yet (galleryRef, gameRefs,
 * eventRef) are not rendered by the form and default to empty here. They are in
 * the schema because the chess theme will need them; inventing an input for a
 * reference with nothing to point at would be a control that cannot work.
 */
function parseDetails(fd: FormData, kind: string): Record<string, unknown> | null {
  switch (kind) {
    case 'software':
      return {
        kind: 'software',
        stack: tokens(fd, 'details.stack'),
        architectureNotes: optText(fd, 'details.architectureNotes'),
        repoUrl: optText(fd, 'details.repoUrl'),
        liveUrl: optText(fd, 'details.liveUrl'),
      }

    case 'writing':
      return {
        kind: 'writing',
        outlet: optText(fd, 'details.outlet'),
        publishedIn: optText(fd, 'details.publishedIn'),
        wordCount: optInt(fd, 'details.wordCount'),
      }

    case 'photo':
      return {
        kind: 'photo',
        galleryRef: null,
        locationsShot: tokens(fd, 'details.locationsShot'),
      }

    case 'chess':
      return { kind: 'chess', gameRefs: [], eventRef: null }

    case 'other':
      return {
        kind: 'other',
        medium: optText(fd, 'details.medium'),
        dimensions: null,
      }

    default:
      return null
  }
}

/**
 * The screenshot rows, as parallel arrays.
 *
 * Rows with no URL are dropped, same contract as links. A row whose dimensions
 * are missing is dropped too rather than saved at 0x0: zMedia requires positive
 * integers, so keeping it would fail the whole form with an error pointing at a
 * hidden field nobody typed into. Since the upload supplies the dimensions, the
 * only way to reach that state is to add a row by URL and never let the preview
 * load, which is a row with nothing in it anyway.
 */
function galleryFrom(fd: FormData) {
  return rows(
    fd,
    {
      url: 'gallery.url',
      alt: 'gallery.alt',
      width: 'gallery.width',
      height: 'gallery.height',
      caption: 'gallery.caption',
      blurDataURL: 'gallery.blurDataURL',
    },
    'url'
  )
    .map((row) => ({
      url: row.url,
      alt: row.alt || 'Screenshot',
      width: Number(row.width),
      height: Number(row.height),
      blurDataURL: sanitizeBlur(row.blurDataURL),
      caption: row.caption || null,
    }))
    .filter(
      (m) => Number.isFinite(m.width) && Number.isFinite(m.height) && m.width > 0 && m.height > 0
    )
}

export async function saveWork(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const blocked = await guard()
  if (blocked) return blocked

  const id = String(formData.get('id') ?? '').trim()

  const cover = parseMedia(formData, 'coverImage')
  if ('error' in cover && cover.error) return { ok: false, fieldErrors: cover.error }

  const kind = text(formData, 'kind')
  const status = text(formData, 'status')

  const existing = id ? await readWork(id) : null
  if (id && !existing) return { ok: false, error: 'That project no longer exists.' }

  const parsed = zWorkInsert.safeParse({
    slug: text(formData, 'slug'),
    kind,
    title: text(formData, 'title'),
    summary: text(formData, 'summary'),
    body: body(formData, 'body'),

    problem: optText(formData, 'problem'),
    outcome: optText(formData, 'outcome'),

    role: optText(formData, 'role'),
    isGroup: flag(formData, 'isGroup'),
    teamSize: optInt(formData, 'teamSize'),

    startDate: dayString(formData, 'startDate'),
    endDate: dayString(formData, 'endDate'),
    datePrecision: text(formData, 'datePrecision') || 'month',
    circa: flag(formData, 'circa'),
    dateOverride: optText(formData, 'dateOverride'),

    lifecycle: text(formData, 'lifecycle') || 'shipped',
    status,
    publishedAt: resolvePublishedAt(status, day(formData, 'publishedAt'), existing?.publishedAt),
    featuredOrder: optInt(formData, 'featuredOrder'),

    tags: tokens(formData, 'tags'),

    links: rows(
      formData,
      { kind: 'link.kind', label: 'link.label', url: 'link.url' },
      'url'
    ).map((row) => ({ kind: row.kind, label: row.label || null, url: row.url })),

    coverImage: cover.value,

    gallery: galleryFrom(formData),

    relatedPostId: optText(formData, 'relatedPostRef'),

    details: parseDetails(formData, kind),
    seo: parseSeo(formData),
  })

  if (!parsed.success) return { ok: false, fieldErrors: zodFieldErrors(parsed.error) }

  let created: string | null = null

  try {
    const previousSlugs = await trackSlugChange(
      existing ? { slug: existing.slug, previousSlugs: existing.previousSlugs } : null,
      parsed.data.slug,
      '/projects'
    )

    const database = await db()
    const values = { ...parsed.data, previousSlugs }
    let savedId = existing?.id ?? null

    if (existing) {
      await database.update(work).set(values).where(eq(work.id, existing.id))
    } else {
      const [row] = await database.insert(work).values(values).returning({ id: work.id })
      savedId = row!.id
      created = row!.id
    }

    // A join table now, written in the order the picker shows them.
    await setTechRefs('work', savedId!, many(formData, 'techRefs'))

    // The tech tag too: a project gaining or losing a technology changes what a
    // tech-filtered view returns, and that view is cached under its own tag.
    revalidate(TAGS.work, TAGS.tech)
  } catch (err) {
    return writeError(err)
  }

  if (created) redirect(`/admin/work/${created}`)

  return saved()
}

/**
 * Creating a project, from the short form.
 *
 * A second action rather than a flag on saveWork, because the two answer
 * different questions. saveWork parses thirty fields and trusts the form to have
 * rendered all of them; this one parses six and DECIDES the rest. Sharing them
 * would mean saveWork reading a field the short form never renders and writing
 * zod's default over whatever was there, which is the exact bug the interest-rows
 * comment documents.
 *
 * The defaults are not neutral, they are the common case made explicit:
 *
 *   kind          software   every row in the table is software
 *   lifecycle     shipped    a project worth adding is one that got finished
 *   datePrecision month      a portfolio shows "March 2026", never the 14th
 *   startDate     null       unknown, and better empty than guessed
 *
 * Anything else is left to the full editor, which the redirect lands on.
 */
export async function createWork(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const blocked = await guard()
  if (blocked) return blocked

  const cover = parseMedia(formData, 'coverImage')
  if ('error' in cover && cover.error) return { ok: false, fieldErrors: cover.error }

  // Two submit buttons share this action and are told apart by their value. The
  // alternative, a status select, is a third thing to read on a screen whose
  // entire point is that there is almost nothing to read.
  const publish = text(formData, 'intent') === 'publish'
  const status = publish ? 'published' : 'draft'

  const title = text(formData, 'title')
  const parsed = zWorkInsert.safeParse({
    slug: text(formData, 'slug') || slugify(title),
    kind: 'software',
    title,
    summary: text(formData, 'summary'),
    body: '',

    problem: null,
    outcome: null,

    role: null,
    isGroup: false,
    teamSize: null,

    startDate: null,
    endDate: null,
    datePrecision: 'month',
    circa: false,
    dateOverride: null,

    lifecycle: 'shipped',
    status,
    publishedAt: resolvePublishedAt(status, null, null),
    featuredOrder: null,

    tags: [],
    links: [],

    coverImage: cover.value,
    gallery: galleryFrom(formData),

    relatedPostId: null,

    details: {
      kind: 'software',
      stack: [],
      architectureNotes: null,
      repoUrl: optText(formData, 'details.repoUrl'),
      liveUrl: optText(formData, 'details.liveUrl'),
    },
    seo: { title: null, description: null, ogImage: null, canonicalUrl: null, noindex: false },
  })

  if (!parsed.success) return { ok: false, fieldErrors: zodFieldErrors(parsed.error) }

  let created: string

  try {
    const [row] = await (await db())
      .insert(work)
      .values({ ...parsed.data, previousSlugs: [] })
      .returning({ id: work.id })
    created = row!.id

    await setTechRefs('work', created, many(formData, 'techRefs'))

    revalidate(TAGS.work, TAGS.tech)
  } catch (err) {
    return writeError(err)
  }

  // Straight into the full editor, which is where the fields this form chose not
  // to ask about live. Publishing happened already if that button was used, so
  // the project is on the site by the time this page renders.
  redirect(`/admin/work/${created}`)
}

export async function deleteWork(formData: FormData): Promise<void> {
  const blocked = await guard()
  if (blocked) throw new Error(blocked.error ?? 'Not allowed')

  const id = String(formData.get('id') ?? '')
  if (isUuid(id)) await (await db()).delete(work).where(eq(work.id, id))

  revalidate(TAGS.work)
  redirect('/admin/work')
}

export async function toggleWorkStatus(formData: FormData): Promise<void> {
  const blocked = await guard()
  if (blocked) throw new Error(blocked.error ?? 'Not allowed')

  const id = String(formData.get('id') ?? '')
  const existing = id ? await readWork(id) : null
  if (!existing) return

  const status = existing.status === 'published' ? 'draft' : 'published'
  const publishedAt =
    status === 'published' && !existing.publishedAt ? new Date() : existing.publishedAt

  await (await db()).update(work).set({ status, publishedAt }).where(eq(work.id, existing.id))

  revalidate(TAGS.work)
}
