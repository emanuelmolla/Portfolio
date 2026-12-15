import { z } from 'zod'

/**
 * The embedded value objects: shapes that live inside jsonb columns.
 *
 * These are deliberately NOT normalized into tables. Media, Seo, Link,
 * sections, gallery and interests are parent-owned, never queried
 * independently and never shared. Six extra tables and a four-table join to
 * render one page would be strictly worse than what documents already do.
 * jsonb keeps the document ergonomics exactly where documents are right.
 *
 * The database guarantees each column is valid JSON. These schemas guarantee it
 * is the right shape, at the application boundary. Nothing here is duplicated as
 * a CHECK constraint: that would be the same drift problem in a new costume.
 *
 * This file used to hold a Mongoose Schema beside every zod schema. Those halves
 * are gone. What is left is the one definition.
 */

/* ---------------------------------------------------------------- media --- */

/**
 * width and height are REQUIRED, not optional. next/image cannot reserve space
 * without intrinsic dimensions, so omitting them produces layout shift on every
 * page with an image, which is a Core Web Vitals signal working directly against
 * the ranking goal. Compute them at upload: computing them later means
 * re-downloading every asset.
 *
 * alt is deliberately separate from caption. IPTC treats Alt Text
 * (Accessibility) and Description as distinct properties because they serve
 * different readers. Merging them, as some CMSs do, is worth not copying.
 */
export const zMedia = z.object({
  url: z.string(),
  alt: z.string(),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
  blurDataURL: z.string().nullable().default(null),
  caption: z.string().nullable().default(null),
})
export type Media = z.infer<typeof zMedia>

/* ------------------------------------------------------------------ seo --- */

/** Nested from day one. Flattening later means touching every read site. */
export const zSeo = z.object({
  title: z.string().nullable().default(null),
  description: z.string().max(200).nullable().default(null),
  ogImage: zMedia.nullable().default(null),
  canonicalUrl: z.string().nullable().default(null),
  noindex: z.boolean().default(false),
})
export type Seo = z.infer<typeof zSeo>

/**
 * The column default, spelled out.
 *
 * `'{}'::jsonb` would type-check and then hand the read layer a Seo whose every
 * field is undefined, which is how `seo.noindex` becomes a silent false-ish
 * instead of a real false. TypeScript enforces that this object stays complete
 * as the schema grows.
 */
export const EMPTY_SEO: Seo = {
  title: null,
  description: null,
  ogImage: null,
  canonicalUrl: null,
  noindex: false,
}

/* ------------------------------------------------------------ enum values --- */

/**
 * Every enum's values, declared once, here.
 *
 * ./tables.ts feeds these straight into pgEnum and the schemas below feed them
 * into z.enum, so one list generates the Postgres type, the TypeScript union and
 * the validator. The admin's <select> options read the same arrays.
 *
 * They live in this file rather than next to the tables because the value
 * objects in jsonb need them too, and a jsonb column has no Postgres enum to
 * borrow from: `kind` on a link is enforced by zod alone.
 */

export const PUBLISH_STATUS = ['draft', 'published'] as const
export const PAGE_STATUS = ['draft', 'published', 'unlisted'] as const
export const WORK_KINDS = ['software', 'writing', 'photo', 'chess', 'other'] as const
export const LIFECYCLE = ['active', 'shipped', 'archived', 'experiment'] as const
export const DATE_PRECISION = ['day', 'month', 'year'] as const
export const SECTIONS = [
  'work',
  'education',
  'coop',
  'award',
  'certificate',
  'volunteer',
] as const
export const SORT_MODES = ['date-desc', 'alpha'] as const
export const TECH_CATEGORIES = [
  'Language',
  'Framework',
  'Database',
  'Infrastructure',
  'Tool',
] as const
export const AVAILABILITY = ['open', 'selective', 'not-looking'] as const
export const BODY_FORMATS = ['markdown'] as const
export const LINK_KINDS = [
  'repo',
  'live',
  'demo',
  'writeup',
  'pr',
  'github',
  'linkedin',
  'email',
  'x',
  'lichess',
  'resume',
  'other',
] as const

export const zLink = z.object({
  kind: z.enum(LINK_KINDS),
  label: z.string().nullable().default(null),
  url: z.string(),
})
export type Link = z.infer<typeof zLink>

/** The profile's links carry presentation of their own: order and visibility. */
export const zProfileLink = zLink.extend({
  handle: z.string().nullable().default(null),
  order: z.number().int().default(0),
  visible: z.boolean().default(true),
})
export type ProfileLink = z.infer<typeof zProfileLink>

/* ------------------------------------------------------------ interests --- */

/**
 * Structured, not a sentence in the bio, for one reason: an interest can carry a
 * link, and a line of prose has nowhere to put it.
 *
 * Deliberately NOT the v1 shape, which had a self-rated `level` on each entry
 * ("Intermediate", "Goal", "Dream"), three of them for things not yet started.
 * A name, an optional line, an optional link. Two honest entries beat five.
 */
export const zInterest = z.object({
  name: z.string(),
  note: z.string().nullable().default(null),
  url: z.string().nullable().default(null),
})
export type Interest = z.infer<typeof zInterest>

/* ------------------------------------------------------------- sections --- */

export const zSection = z.object({
  heading: z.string(),
  body: z.string(),
  order: z.number().int().default(0),
})
export type Section = z.infer<typeof zSection>

/* ------------------------------------------------------------- profile --- */

export const zBio = z.object({
  /** Doubles as the meta description, hence the cap. */
  short: z
    .string()
    .min(1, 'A short bio is required. It doubles as the meta description.')
    .max(155, 'Keep this under 155 characters.'),
  long: z.string().default(''),
})

export const zLocation = z.object({
  city: z.string().min(1, 'Which city?'),
  region: z.string().nullable().default(null),
  country: z.string().min(1, 'Which country?'),
})

export const zAvailability = z.object({
  status: z.enum(AVAILABILITY).default('not-looking'),
  /** A calendar day, as 'YYYY-MM-DD'. No instant, so nothing to shift. */
  availableFrom: zDayString().nullable().default(null),
  note: z.string().nullable().default(null),
})

/* -------------------------------------------------------- work details --- */

/**
 * The one place where document shape is genuinely correct: five mutually
 * exclusive payloads keyed by `kind`.
 *
 * `galleryRef`, `gameRefs` and `eventRef` were dangling references to
 * collections that never existed. They stay in the union because they are inert
 * and every real row is kind 'software', but no admin UI is built for them.
 */
export const zWorkDetails = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('software'),
    stack: z.array(z.string()).default([]),
    architectureNotes: z.string().nullable().default(null),
    repoUrl: z.string().nullable().default(null),
    liveUrl: z.string().nullable().default(null),
  }),
  z.object({
    kind: z.literal('writing'),
    outlet: z.string().nullable().default(null),
    publishedIn: z.string().nullable().default(null),
    wordCount: z.number().int().nullable().default(null),
  }),
  z.object({
    kind: z.literal('photo'),
    galleryRef: z.string().nullable().default(null),
    locationsShot: z.array(z.string()).default([]),
  }),
  z.object({
    kind: z.literal('chess'),
    gameRefs: z.array(z.string()).default([]),
    eventRef: z.string().nullable().default(null),
  }),
  z.object({
    kind: z.literal('other'),
    /** Free text, never an enum. A real medium reads "two spotlights, tripod, gobos". */
    medium: z.string().nullable().default(null),
    dimensions: z
      .object({ h: z.number(), w: z.number(), d: z.number().nullable(), unit: z.string() })
      .nullable()
      .default(null),
  }),
])
export type WorkDetails = z.infer<typeof zWorkDetails>

/* ------------------------------------------------------------------ util --- */

/**
 * A calendar day as a string, which is how `date` columns are read.
 *
 * Declared as a function rather than a constant because zod schemas are
 * stateful once `.nullable()` or `.default()` is chained; sharing one instance
 * across a dozen columns invites the kind of bug that only shows up in one of
 * them.
 */
export function zDayString() {
  return z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use a calendar date, as YYYY-MM-DD.')
}

/**
 * Tags are normalized on write. Deduplicating "Next.js" / "nextjs" / "NextJS"
 * across fifty documents later is real work; doing it here costs nothing.
 */
export function normalizeTag(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

export const zTags = z
  .array(z.string())
  .default([])
  .transform((tags) => Array.from(new Set(tags.map(normalizeTag).filter(Boolean))))

/** The largest resume upload accepted. No resume is bigger. */
export const MAX_RESUME_BYTES = 5 * 1024 * 1024

/**
 * Every PDF starts with the bytes %PDF-.
 *
 * Checked instead of trusting the browser's Content-Type, which is derived from
 * the file extension on most platforms and is therefore a claim about the name
 * rather than about the contents. Renaming notes.txt to notes.pdf is enough to
 * pass a MIME check and not enough to pass this one.
 */
export function looksLikePdf(bytes: Uint8Array): boolean {
  return (
    bytes.length > 4 &&
    bytes[0] === 0x25 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x44 &&
    bytes[3] === 0x46
  )
}
