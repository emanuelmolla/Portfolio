import { timingSafeEqual } from 'node:crypto'
import { NextResponse } from 'next/server'
import { updateTag } from 'next/cache'
import { TAGS, type Tag } from '@/lib/content/_util'

export const dynamic = 'force-dynamic'

/**
 * Purge the content cache from outside the app.
 *
 * WHY THIS HAS TO EXIST. Reads are wrapped in a tagged cache, and an admin save
 * calls updateTag() in the same request, so editing through the UI is already
 * consistent. Anything that writes to the database WITHOUT going through a
 * server action is not: scripts/seed.ts connects to Postgres directly, so the
 * running app keeps serving whatever it cached before. On Vercel that is worse
 * than it sounds, because the Data Cache persists ACROSS deployments, so even
 * redeploying does not clear it. The site then serves stale content with no
 * obvious cause and no expiry in sight.
 *
 * updateTag rather than revalidateTag, for the same reason as everywhere else
 * in this app: revalidateTag marks a tag stale against a cache-life profile and
 * refreshes in the background, so the next read can still be the old value.
 *
 * Auth is a shared secret compared in constant time. It is not user identity,
 * so there is no session here; it is a machine calling a machine. Without
 * REVALIDATE_SECRET set the route refuses everything rather than defaulting to
 * open, the same rule the admin allow-list follows.
 */

function authorised(request: Request): boolean {
  const expected = process.env.REVALIDATE_SECRET
  if (!expected) return false

  const header = request.headers.get('authorization') ?? ''
  const provided = header.startsWith('Bearer ') ? header.slice(7) : ''
  if (!provided) return false

  // Compare hashes of equal length: timingSafeEqual throws on a length
  // mismatch, and that throw would itself leak the expected length.
  const a = Buffer.from(provided)
  const b = Buffer.from(expected)
  if (a.length !== b.length) return false
  return timingSafeEqual(a, b)
}

export async function POST(request: Request) {
  if (!authorised(request)) {
    return NextResponse.json({ error: 'Not authorised.' }, { status: 401 })
  }

  let requested: unknown = null
  try {
    const body = await request.json()
    requested = (body as { tags?: unknown })?.tags
  } catch {
    // No body means every tag, which is the common case after a seed.
  }

  const all = Object.values(TAGS) as Tag[]
  const tags = Array.isArray(requested)
    ? all.filter((t) => (requested as unknown[]).includes(t))
    : all

  for (const tag of tags) updateTag(tag)

  return NextResponse.json({ purged: tags })
}
