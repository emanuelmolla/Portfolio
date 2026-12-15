/**
 * A compatibility shim, and nothing else. Types only, no runtime export.
 *
 * `lib/models/` held twelve Mongoose schemas, each of which declared every field
 * a second time beside the zod schema that validated it. Those are gone; the
 * single definition now lives in `lib/schema/tables.ts` and the validators are
 * generated from it by drizzle-zod.
 *
 * This file survives for exactly one importer: `lib/content/_seed.ts`, which is
 * a hand-maintained content file and is being edited in parallel. Repointing its
 * import is a one-line change with nothing behind it, so it waits until that
 * work has landed rather than causing a conflict in a 700-line data file.
 *
 * The names below resolve to the SEED types (dates widened, `tech_<slug>`
 * placeholders tolerated), not the row types, because that is what the seed file
 * is written in. Everything else imports from `@/lib/schema` and gets the exact
 * row types.
 *
 * DELETE THIS FILE once `_seed.ts` imports `./_seed-types` directly.
 */

export type {
  SeedExperience as Experience,
  SeedPage as Page,
  SeedPost as Post,
  SeedProfile as Profile,
  SeedTech as Tech,
  SeedWork as Work,
} from '@/lib/content/_seed-types'

/**
 * The value objects pass straight through: they live inside jsonb and are the
 * same shape whether they came from the seed file or from a row. Two theme files
 * that another agent is editing tonight import `Media` from here; this keeps
 * them compiling without a conflicting one-line change.
 */
export type { Link, Media, Seo } from '@/lib/schema'

/**
 * The enum value lists and the resume helpers, re-exported unchanged.
 *
 * These are the same arrays `lib/schema/shared.ts` feeds into pgEnum, so this is
 * a forwarding address rather than a second list. Six admin screens import them
 * from here to populate <select> options; forwarding costs one line and saves a
 * conflicting edit in each of six files that another agent is rewriting tonight.
 *
 * Unlike the type aliases above, there is nothing wrong with these — they just
 * want a shorter import path. Repoint them to `@/lib/schema` with the rest.
 */
export {
  AVAILABILITY,
  BODY_FORMATS,
  DATE_PRECISION,
  LIFECYCLE,
  LINK_KINDS,
  MAX_RESUME_BYTES,
  PAGE_STATUS,
  PUBLISH_STATUS,
  SECTIONS,
  SORT_MODES,
  TECH_CATEGORIES,
  WORK_KINDS,
  looksLikePdf,
} from '@/lib/schema'
