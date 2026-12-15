import type {
  Experience,
  NewExperience,
  NewPage,
  NewPost,
  NewProfile,
  NewTech,
  NewWork,
  Page,
  Post,
  Profile,
  Tech,
  Work,
} from '@/lib/schema'

/**
 * The shapes `_seed.ts` is written in.
 *
 * Seed entries are not rows. Two differences, both deliberate:
 *
 *   1. They reference tech by the placeholder `tech_<slug>`, because a seed file
 *      cannot know a uuid that `gen_random_uuid()` has not generated yet. The
 *      seeder resolves those into work_tech rows; the no-database read path
 *      resolves them against the seed array.
 *
 *   2. Day-precision dates may be written as `new Date('2026-05-16')` or as
 *      '2026-05-16'. The columns are `date` and read as strings, and rewriting
 *      sixty literals in a hand-maintained content file to prove a point is
 *      churn. `_seed-rows.ts` normalises both.
 *
 * Everything else is the real insert type, so a field that does not exist on the
 * table is a compile error in the seed file rather than a value silently dropped
 * on write.
 */

/** Day-precision dates, written either way. */
type Day = Date | string | null

/** Fields the seed file still carries that no column holds. Ignored on write. */
interface SeedRefs {
  /** `tech_<slug>` placeholders, in display order. */
  techRefs?: string[]
  /** A dangling ref to an Image collection that never existed. Dropped. */
  mediaRefs?: string[]
  relatedPostRef?: string | null
  relatedWorkRef?: string | null
}

export type SeedTech = NewTech

export type SeedWork = Omit<NewWork, 'startDate' | 'endDate' | 'publishedAt'> &
  SeedRefs & {
    startDate?: Day
    endDate?: Day
    publishedAt?: Date | string | null
  }

export type SeedPost = Omit<NewPost, 'publishedAt' | 'views' | 'likes'> &
  SeedRefs & {
    publishedAt?: Date | string | null
    /** v1 nested these under `stats`. Flattened on write. */
    stats?: { views?: number; likes?: number }
    views?: number
    likes?: number
  }

export type SeedExperience = Omit<NewExperience, 'startDate' | 'endDate'> &
  SeedRefs & {
    startDate?: Day
    endDate?: Day
  }

export type SeedPage = NewPage

export type SeedProfile = NewProfile

/**
 * What the no-database read path hands to themes: a complete row.
 *
 * Same type the database returns, so a theme cannot tell the two apart and
 * cannot grow a branch for one of them.
 */
export type { Experience, Page, Post, Profile, Tech, Work }
