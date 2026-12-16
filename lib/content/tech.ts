import { asc, eq, inArray, isNotNull } from 'drizzle-orm'
import { tech, workTech, type Tech } from '@/lib/schema'
import { TAGS, cachedQuery } from './_util'
import { seedTechRows, seedWorkRows, seedWorkTech } from './_seed-rows'

export const getTech = cachedQuery(
  ['tech', 'list'],
  [TAGS.tech],
  async (db): Promise<Tech[]> => db.select().from(tech).orderBy(asc(tech.order), asc(tech.name)),
  () => [...seedTechRows].sort((a, b) => a.order - b.order || a.name.localeCompare(b.name))
)

/**
 * The ones worth calling out, by rank. Replaces v1's separate topTechnologies
 * array: same concept, but a theme can ask for three or eight without the data
 * changing shape.
 */
export const getTopTech = cachedQuery(
  ['tech', 'top'],
  [TAGS.tech],
  async (db, n: number = 3): Promise<Tech[]> =>
    db.select().from(tech).where(isNotNull(tech.rank)).orderBy(asc(tech.rank)).limit(n),
  (n: number = 3) =>
    seedTechRows
      .filter((t) => t.rank !== null)
      .sort((a, b) => a.rank! - b.rank!)
      .slice(0, n)
)

/**
 * The tech attached to one work item, in the order the admin set.
 *
 * ORDER BY position, in SQL. The Mongo version stored `techRefs: ObjectId[]`,
 * queried them with `$in`, got them back in index order rather than argument
 * order, and rebuilt the intended order in JavaScript with a Map. It also had to
 * drop refs that resolved to nothing, because deleting a tech document left the
 * id behind on every work document that referenced it.
 *
 * ON DELETE CASCADE on work_tech removes the association along with the row, so
 * there is no such thing as a ref that resolves to nothing any more. Both the
 * re-sort and the filter are deleted, not ported.
 */
export const getTechForWork = cachedQuery(
  ['tech', 'forWork'],
  [TAGS.tech, TAGS.work],
  async (db, workId: string): Promise<Tech[]> => {
    const rows = await db
      .select({ tech })
      .from(workTech)
      .innerJoin(tech, eq(tech.id, workTech.techId))
      .where(eq(workTech.workId, workId))
      .orderBy(asc(workTech.position))

    return rows.map((r) => r.tech)
  },
  (workId: string) => {
    const slug = seedWorkRows.find((w) => w.id === workId)?.slug
    return byId(slug ? (seedWorkTech.get(slug) ?? []) : [])
  }
)

/**
 * Resolve a list of tech ids into records, preserving the order given.
 *
 * Kept for the themes, which receive ids on a work item and ask for the records.
 * Ordering is done here rather than in SQL because the argument order is the
 * editorial order and `IN (...)` does not promise it.
 */
export const getTechByIds = cachedQuery(
  ['tech', 'byIds'],
  [TAGS.tech],
  async (db, ids: string[]): Promise<Tech[]> => {
    if (ids.length === 0) return []
    const rows = await db.select().from(tech).where(inArray(tech.id, ids))
    const found = new Map(rows.map((r) => [r.id, r]))
    return ids.map((id) => found.get(id)).filter((r): r is Tech => Boolean(r))
  },
  (ids: string[]) => byId(ids)
)

function byId(ids: string[]): Tech[] {
  const found = new Map(seedTechRows.map((t) => [t.id, t]))
  return ids.map((id) => found.get(id)).filter((t): t is Tech => Boolean(t))
}
