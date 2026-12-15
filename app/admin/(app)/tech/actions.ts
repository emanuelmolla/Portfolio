'use server'

import { redirect } from 'next/navigation'
import { eq } from 'drizzle-orm'
import { db } from '@/lib/db'
import { tech, zTechInsert } from '@/lib/schema'
import { isUuid, readTech } from '@/lib/admin/read'
import { TAGS } from '@/lib/content/_util'
import { flag, int, optInt, optText, text, zodFieldErrors } from '@/lib/admin/form'
import { guard, revalidate, saved, slugify, writeError, type ActionState } from '@/lib/admin/mutations'

/**
 * The tech taxonomy.
 *
 * Note what this form cannot set, because the field does not exist: proficiency.
 * Self-rated skill bars are on 12.2% of job-seeker portfolios and 0% of respected
 * personal sites. Leaving it out of the schema is what makes it impossible to
 * add a chart of your own competence in a weak moment.
 *
 * `rank` is the honest replacement: null for most, 1..N for the handful worth
 * calling out.
 */
export async function saveTech(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const blocked = await guard()
  if (blocked) return blocked

  const id = String(formData.get('id') ?? '').trim()

  const existing = id ? await readTech(id) : null
  if (id && !existing) return { ok: false, error: 'That entry no longer exists.' }

  const name = text(formData, 'name')

  const parsed = zTechInsert.safeParse({
    slug: text(formData, 'slug') || slugify(name),
    name,
    category: text(formData, 'category'),
    firstEncounter: optInt(formData, 'firstEncounter'),
    note: optText(formData, 'note'),
    rank: optInt(formData, 'rank'),
    icon: {
      simpleIconsSlug: optText(formData, 'icon.simpleIconsSlug'),
      devicon: optText(formData, 'icon.devicon'),
      color: optText(formData, 'icon.color'),
    },
    featured: flag(formData, 'featured'),
    order: int(formData, 'order'),
  })

  if (!parsed.success) return { ok: false, fieldErrors: zodFieldErrors(parsed.error) }

  let created: string | null = null

  try {
    const database = await db()

    if (existing) {
      await database.update(tech).set(parsed.data).where(eq(tech.id, existing.id))
    } else {
      const [row] = await database.insert(tech).values(parsed.data).returning({ id: tech.id })
      created = row!.id
    }

    // Work too: a renamed technology changes what a project's tech list reads,
    // and that list is cached under the work tag.
    revalidate(TAGS.tech, TAGS.work)
  } catch (err) {
    return writeError(err)
  }

  if (created) redirect(`/admin/tech/${created}`)

  return saved()
}

export async function deleteTech(formData: FormData): Promise<void> {
  const blocked = await guard()
  if (blocked) throw new Error(blocked.error ?? 'Not allowed')

  const id = String(formData.get('id') ?? '')
  if (isUuid(id)) await (await db()).delete(tech).where(eq(tech.id, id))

  // work_tech and experience_tech both cascade, so the associations go with the
  // row and nothing is left pointing at an entry that no longer exists.
  revalidate(TAGS.tech, TAGS.work)
  redirect('/admin/tech')
}
