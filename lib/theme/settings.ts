import { unstable_cache } from 'next/cache'
import { eq } from 'drizzle-orm'
import { db, hasDatabase } from '@/lib/db'
import { themeSettings } from '@/lib/schema'
import { themes } from '@/themes/registry'
import {
  enabledThemeIds,
  requireThemeDatabase,
  validateEnabledThemes,
} from './policy'

export const THEME_SETTINGS_TAG = 'theme-settings'
const registered = Object.keys(themes)

const loadSettings = unstable_cache(
  async () => {
    const rows = await (await db())
      .select({ enabledThemes: themeSettings.enabledThemes })
      .from(themeSettings)
      .where(eq(themeSettings.id, 'current'))
      .limit(1)

    return enabledThemeIds(registered, rows[0]?.enabledThemes)
  },
  ['theme-settings-v1', ...registered],
  { tags: [THEME_SETTINGS_TAG] }
)

export async function getEnabledThemeIds(): Promise<string[]> {
  return hasDatabase() ? loadSettings() : enabledThemeIds(registered)
}

/** Caller must authenticate; the admin action owns cache invalidation. */
export async function persistEnabledThemes(value: unknown): Promise<void> {
  requireThemeDatabase(hasDatabase())
  const enabledThemes = validateEnabledThemes(value, registered)

  await (await db())
    .insert(themeSettings)
    .values({ id: 'current', enabledThemes })
    .onConflictDoUpdate({ target: themeSettings.id, set: { enabledThemes } })
}
