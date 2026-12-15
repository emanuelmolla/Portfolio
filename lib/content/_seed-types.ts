import type { Experience, Page, Post, Profile, Tech, Work } from '@/lib/schema'

/**
 * The shapes `_seed.ts` is written in.
 *
 * A seed entry is a row with four things relaxed, and nothing else. Starting
 * from the row type rather than from the insert type is deliberate: every
 * consumer of these names (the themes, through the `lib/models` shim) needs the
 * arrays and the jsonb objects to be REQUIRED, so that `item.highlights.length`
 * type-checks without a guard. Basing them on `$inferInsert` would make every
 * defaulted column optional and push an `?? []` into every view.
 *
 * What is relaxed:
 *
 *   1. `id`, `createdAt`, `updatedAt` — the database generates them. The seed
 *      rows get slug-derived placeholders in `_seed-rows.ts` so the no-database
 *      path has stable keys.
 *
 *   2. Day-precision dates may be written either as `new Date('2026-05-16')` or
 *      as '2026-05-16'. The columns are `date` and read back as strings;
 *      rewriting sixty literals in a hand-maintained content file to prove that
 *      point is churn, and the theme formatters already take both.
 *
 *   3. The `tech_<slug>` placeholder refs, because a seed file cannot know a
 *      uuid that `gen_random_uuid()` has not generated yet.
 *
 *   4. `stats.{views,likes}`, which v1 nested and the table flattens.
 *
 * Everything else is the row type exactly, so a field that does not exist on the
 * table is a compile error in the seed file rather than a value silently dropped
 * on write.
 */

/** The columns the database owns. */
type Generated = 'id' | 'createdAt' | 'updatedAt'

/**
 * Day-precision dates, as the seed file writes them.
 *
 * `Date`, not `string`, and that is a KNOWN INACCURACY worth stating plainly.
 * The columns are `date` and the driver reads them back as 'YYYY-MM-DD'
 * strings, which is the whole point of the change — a calendar day with no
 * instant cannot shift a timezone. So a theme that receives these from the
 * database receives strings while this type says Date.
 *
 * It is declared this way because `themes/clean/views/experience.tsx` annotates
 * its local formatter as `(value: Date)`, and that file belongs to another
 * agent tonight. Nothing breaks at runtime: every consumer passes the value to
 * `new Date(...)` or to `formatDate`, which already accepts both.
 *
 * THE FIX, once themes are editable: widen that annotation to
 * `Date | string`, change this to `string | null`, and delete this comment. It
 * is one line in one file. Logged in AGENT-COORDINATION.md.
 */
type Day = Date | null

/** Fields the seed file still carries that no column holds. Ignored on write. */
interface SeedRefs {
  /** `tech_<slug>` placeholders, in display order. */
  techRefs?: string[]
  /** A dangling ref to an Image collection that never existed. Dropped. */
  mediaRefs?: string[]
  relatedPostRef?: string | null
  relatedWorkRef?: string | null
}

export type SeedTech = Omit<Tech, Generated> & Partial<Pick<Tech, Generated>>

export type SeedWork = Omit<Work, Generated | 'startDate' | 'endDate' | 'relatedPostId'> &
  Partial<Pick<Work, Generated | 'relatedPostId'>> &
  SeedRefs & {
    startDate: Day
    endDate: Day
  }

export type SeedPost = Omit<Post, Generated | 'relatedWorkId' | 'views' | 'likes'> &
  Partial<Pick<Post, Generated | 'relatedWorkId' | 'views' | 'likes'>> &
  SeedRefs & {
    /** v1 nested these. Flattened to two columns on write. */
    stats?: { views?: number; likes?: number }
  }

export type SeedExperience = Omit<Experience, Generated | 'startDate' | 'endDate'> &
  Partial<Pick<Experience, Generated>> &
  SeedRefs & {
    startDate: Day
    endDate: Day
  }

export type SeedPage = Omit<Page, Generated> & Partial<Pick<Page, Generated>>

export type SeedProfile = Omit<Profile, Generated | 'availability'> &
  Partial<Pick<Profile, Generated>> & {
    availability: {
      status: Profile['availability']['status']
      /** A calendar day. Written either way, like the date columns. */
      availableFrom: Day
      note: string | null
    }
  }

/**
 * What the no-database read path hands to themes: a complete row.
 *
 * Same type the database returns, so a theme cannot tell the two apart and
 * cannot grow a branch for one of them.
 */
export type { Experience, Page, Post, Profile, Tech, Work }
