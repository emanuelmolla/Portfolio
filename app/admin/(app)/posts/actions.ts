'use server'

import { redirect } from 'next/navigation'
import { eq } from 'drizzle-orm'
import { db } from '@/lib/db'
import { posts, zPostInsert } from '@/lib/schema'
import { isUuid, readPost } from '@/lib/admin/read'
import { TAGS } from '@/lib/content/_util'
import {
  body,
  day,
  optInt,
  optText,
  parseMedia,
  parseSeo,
  text,
  tokens,
  zodFieldErrors,
} from '@/lib/admin/form'
import {
  guard,
  readingMinutes,
  resolvePublishedAt,
  revalidate,
  saved,
  trackSlugChange,
  writeError,
  type ActionState,
} from '@/lib/admin/mutations'

/**
 * Create and update a post.
 *
 * ONE action for both, keyed on whether an id came through. A separate create
 * action would be the same forty lines with `new` instead of `findById`, and the
 * two would drift the first time a field was added to only one of them.
 *
 * readingMinutes used to be computed in a Mongoose pre('save') hook. Drizzle has
 * no document middleware, so it is computed here instead, from the body on the way
 * in. That is the right home for it anyway: word count is application policy, not
 * data integrity, so it does not belong in a database trigger either.
 */
export async function savePost(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const blocked = await guard()
  if (blocked) return blocked

  const id = String(formData.get('id') ?? '').trim()

  const cover = parseMedia(formData, 'coverImage')
  if ('error' in cover && cover.error) return { ok: false, fieldErrors: cover.error }

  const status = text(formData, 'status')

  const existing = id ? await readPost(id) : null
  if (id && !existing) return { ok: false, error: 'That post no longer exists.' }

  const parsed = zPostInsert.safeParse({
    slug: text(formData, 'slug'),
    title: text(formData, 'title'),
    excerpt: text(formData, 'excerpt'),
    body: body(formData, 'body'),
    coverImage: cover.value,
    tags: tokens(formData, 'tags'),
    status,
    publishedAt: resolvePublishedAt(status, day(formData, 'publishedAt'), existing?.publishedAt),
    featuredOrder: optInt(formData, 'featuredOrder'),
    relatedWorkId: optText(formData, 'relatedWorkRef'),
    canonicalUrl: optText(formData, 'canonicalUrl'),
    // Read counters are not editable. They are written by the site, and a form
    // that can set them is a form that can quietly invent numbers.
    views: existing?.views ?? 0,
    likes: existing?.likes ?? 0,
    seo: parseSeo(formData),
  })

  if (!parsed.success) return { ok: false, fieldErrors: zodFieldErrors(parsed.error) }

  let created: string | null = null

  try {
    const previousSlugs = await trackSlugChange(
      existing ? { slug: existing.slug, previousSlugs: existing.previousSlugs } : null,
      parsed.data.slug,
      '/blog'
    )

    const database = await db()
    const values = {
      ...parsed.data,
      previousSlugs,
      readingMinutes: readingMinutes(parsed.data.body ?? ''),
    }

    if (existing) {
      await database.update(posts).set(values).where(eq(posts.id, existing.id))
    } else {
      const [row] = await database.insert(posts).values(values).returning({ id: posts.id })
      created = row!.id
    }

    revalidate(TAGS.post)
  } catch (err) {
    return writeError(err)
  }

  // Outside the try on purpose: redirect() signals by throwing, so calling it
  // inside would be caught by the handler above and reported as a save failure.
  //
  // A newly created post has no URL until it has an id, so the form has to move
  // to the one it just got. Without this the next save creates a second post,
  // because the form it posted from still carries no id.
  if (created) redirect(`/admin/posts/${created}`)

  return saved()
}

export async function deletePost(formData: FormData): Promise<void> {
  const blocked = await guard()
  if (blocked) throw new Error(blocked.error ?? 'Not allowed')

  const id = String(formData.get('id') ?? '')
  if (isUuid(id)) await (await db()).delete(posts).where(eq(posts.id, id))

  revalidate(TAGS.post)
  redirect('/admin/posts')
}

/** Publish or unpublish from the list, without opening the post. */
export async function togglePostStatus(formData: FormData): Promise<void> {
  const blocked = await guard()
  if (blocked) throw new Error(blocked.error ?? 'Not allowed')

  const id = String(formData.get('id') ?? '')
  const existing = id ? await readPost(id) : null
  if (!existing) return

  const status = existing.status === 'published' ? 'draft' : 'published'
  const publishedAt =
    status === 'published' && !existing.publishedAt ? new Date() : existing.publishedAt

  await (await db()).update(posts).set({ status, publishedAt }).where(eq(posts.id, existing.id))

  revalidate(TAGS.post)
}
