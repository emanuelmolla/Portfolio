import { eq } from 'drizzle-orm'
import { profile, type Profile } from '@/lib/schema'
import { TAGS, cachedQuery } from './_util'
import { seedProfileRow } from './_seed-rows'

/**
 * The identity singleton. Fetched on essentially every page, so it is cached
 * hard and revalidated only when the admin saves it.
 */
export const getProfile = cachedQuery(
  ['profile'],
  [TAGS.profile],
  async (db): Promise<Profile | null> => {
    const rows = await db.select().from(profile).where(eq(profile.id, 'current')).limit(1)
    return rows[0] ?? null
  },
  () => seedProfileRow
)
