import { and, asc, desc, eq, inArray, sql } from 'drizzle-orm'
import {
  experience,
  experienceTech,
  type Experience,
  type ExperienceSection,
} from '@/lib/schema'
import type { Database } from '@/lib/db'
import { TAGS, cachedQuery } from './_util'
import { seedExperienceRows, seedExperienceTech } from './_seed-rows'

export interface ExperienceFilter {
  section?: ExperienceSection
}

export type ExperienceWithTech = Experience & { techRefs: string[] }

/** One query for the page, not one per row. Same reasoning as ./work.ts. */
export async function attachExperienceTech(
  db: Database,
  rows: Experience[]
): Promise<ExperienceWithTech[]> {
  if (rows.length === 0) return []

  const links = await db
    .select({ experienceId: experienceTech.experienceId, techId: experienceTech.techId })
    .from(experienceTech)
    .where(
      inArray(
        experienceTech.experienceId,
        rows.map((r) => r.id)
      )
    )
    .orderBy(asc(experienceTech.position))

  const byEntry = new Map<string, string[]>()
  for (const link of links) {
    const list = byEntry.get(link.experienceId)
    if (list) list.push(link.techId)
    else byEntry.set(link.experienceId, [link.techId])
  }

  return rows.map((row) => ({ ...row, techRefs: byEntry.get(row.id) ?? [] }))
}

export const getExperience = cachedQuery(
  ['experience', 'list'],
  [TAGS.experience],
  async (db, filter: ExperienceFilter = {}): Promise<ExperienceWithTech[]> => {
    const where = [
      eq(experience.status, 'published'),
      filter.section ? eq(experience.section, filter.section) : undefined,
    ].filter(Boolean)

    /**
     * current entries first, then most recent. `current` beats date because an
     * ongoing role with a null endDate should not sort below a finished one that
     * happened to start later.
     *
     * NULLS LAST on startDate, explicitly: Postgres puts nulls first descending,
     * so an entry with no start date would otherwise lead the list.
     */
    const rows = await db
      .select()
      .from(experience)
      .where(and(...where))
      .orderBy(desc(experience.current), sql`${experience.startDate} desc nulls last`, asc(experience.order))

    return attachExperienceTech(db, rows)
  },
  (filter: ExperienceFilter = {}) => {
    const out = seedExperienceRows.filter(
      (e) => e.status === 'published' && (!filter.section || e.section === filter.section)
    )
    return [...out]
      .sort(
        (a, b) =>
          Number(b.current) - Number(a.current) ||
          String(b.startDate ?? '').localeCompare(String(a.startDate ?? '')) ||
          a.order - b.order
      )
      .map((row) => ({ ...row, techRefs: seedExperienceTech.get(row.slug) ?? [] }))
  }
)
