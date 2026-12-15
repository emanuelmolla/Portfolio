import { createInsertSchema, createSelectSchema } from 'drizzle-zod'
import { z } from 'zod'
import {
  experience,
  messages,
  pages,
  posts,
  profile,
  redirects,
  tech,
  themeSettings,
  work,
} from './tables'
import {
  zAvailability,
  zBio,
  zDayString,
  zInterest,
  zLocation,
  zMedia,
  zProfileLink,
  zSection,
  zSeo,
  zLink,
  zTags,
  zWorkDetails,
} from './shared'

/**
 * The validators, generated from the tables.
 *
 * THE RULE, and the reason this migration happened: no field name is typed
 * twice. drizzle-zod reads the column definitions and produces the schema; the
 * overrides below say only what a column type cannot express — a human-readable
 * error message, or the shape inside a jsonb blob.
 *
 * If you find yourself writing `z.string()` for a column that is already
 * `text().notNull()`, stop. That is the duplication this file exists to remove,
 * and it is exactly how `interests` got added to zod, missed in the admin, and
 * silently wiped on the next save.
 *
 * EVERY jsonb column gets an explicit override. Without one drizzle-zod types it
 * as `unknown`, which type-checks fine and destroys the validation we have today.
 * That is the one failure mode of this approach and it is silent, so the list of
 * overrides per table below should be read as a checklist against ./tables.ts.
 */

/* ----------------------------------------------------------------- tech --- */

const techJson = {
  icon: z.object({
    simpleIconsSlug: z.string().nullable().default(null),
    devicon: z.string().nullable().default(null),
    color: z.string().nullable().default(null),
  }),
}

export const zTechInsert = createInsertSchema(tech, {
  slug: (s) => s.min(1, 'A slug is required.'),
  name: (s) => s.min(1, 'A name is required.'),
  ...techJson,
})
export const zTechSelect = createSelectSchema(tech, techJson)

/* ----------------------------------------------------------------- work --- */

const workJson = {
  links: z.array(zLink),
  coverImage: zMedia.nullable(),
  gallery: z.array(zMedia),
  details: zWorkDetails.nullable(),
  seo: zSeo,
}

export const zWorkInsert = createInsertSchema(work, {
  slug: (s) => s.min(1, 'A slug is required.'),
  title: (s) => s.min(1, 'A title is required.'),
  summary: (s) => s.min(1, 'Write a one-line summary. It is the card text on the index.'),
  startDate: () => zDayString().nullable(),
  endDate: () => zDayString().nullable(),
  tags: () => zTags,
  ...workJson,
})
export const zWorkSelect = createSelectSchema(work, workJson)

/* ---------------------------------------------------------------- posts --- */

const postJson = {
  coverImage: zMedia.nullable(),
  seo: zSeo,
}

export const zPostInsert = createInsertSchema(posts, {
  slug: (s) => s.min(1, 'A slug is required.'),
  title: (s) => s.min(1, 'A title is required.'),
  excerpt: (s) =>
    s.min(1, 'Write an excerpt. It is the card text and the fallback meta description.'),
  tags: () => zTags,
  ...postJson,
})
export const zPostSelect = createSelectSchema(posts, postJson)

/* ----------------------------------------------------------- experience --- */

const experienceJson = {
  links: z.array(zLink),
}

export const zExperienceInsert = createInsertSchema(experience, {
  slug: (s) => s.min(1, 'A slug is required.'),
  org: (s) => s.min(1, 'Which organisation?'),
  role: (s) => s.min(1, 'What was the role called?'),
  startDate: () => zDayString().nullable(),
  endDate: () => zDayString().nullable(),
  ...experienceJson,
})
export const zExperienceSelect = createSelectSchema(experience, experienceJson)

/* ---------------------------------------------------------------- pages --- */

const pageJson = {
  sections: z.array(zSection),
  seo: zSeo,
}

export const zPageInsert = createInsertSchema(pages, {
  slug: (s) => s.min(1, 'A slug is required.'),
  title: (s) => s.min(1, 'A title is required.'),
  ...pageJson,
})
export const zPageSelect = createSelectSchema(pages, pageJson)

/* -------------------------------------------------------------- profile --- */

const profileJson = {
  bio: zBio,
  location: zLocation,
  avatar: zMedia.nullable(),
  links: z.array(zProfileLink),
  availability: zAvailability,
  interests: z.array(zInterest),
  seo: zSeo,
}

export const zProfileInsert = createInsertSchema(profile, {
  name: (s) => s.min(1, 'A name is required.'),
  headline: (s) =>
    s.min(1, 'A headline is required. It is the first thing a hiring manager reads.'),
  ...profileJson,
})
export const zProfileSelect = createSelectSchema(profile, profileJson)

/* ------------------------------------------------------------ redirects --- */

export const zRedirectInsert = createInsertSchema(redirects, {
  from: (s) => s.min(1, 'Which path is moving?'),
  to: (s) => s.min(1, 'Where should it go?'),
  /**
   * The CHECK on the column accepts 301 and 302; this is the same rule stated
   * where a human will read the failure. It is the one place a value is repeated
   * between the column and the validator, and it is repeated because an HTTP
   * status code is not a domain enum and should not become a TypeScript union.
   */
  statusCode: () =>
    z.union([z.literal(301), z.literal(302)], {
      error: 'A redirect is either 301 (permanent) or 302 (temporary).',
    }),
})
export const zRedirectSelect = createSelectSchema(redirects)

/* ------------------------------------------------------------- messages --- */

/**
 * What the contact form posts, which is NOT what the row holds.
 *
 * The triage flags, the attribution fields and the IP hash are all set by the
 * server; accepting them from the request would let anyone mark their own
 * message read or spoof a referrer. So the three visitor-supplied fields are
 * taken from the generated schema's shape rather than retyped here, which keeps
 * the validation attached to the columns while narrowing what the endpoint will
 * accept.
 */
const zMessageRow = createInsertSchema(messages, {
  name: (s) => s.trim().min(1, 'Name is required').max(120),
  email: () => z.email('That email address does not look right').max(200).toLowerCase(),
  message: (s) => s.trim().min(10, 'Tell me a little more').max(5000),
})

export const zMessageInput = z.object({
  name: zMessageRow.shape.name,
  email: zMessageRow.shape.email,
  message: zMessageRow.shape.message,
  contactConsent: z.boolean().default(false),
  /** Honeypot. Real people never fill this; bots usually do. */
  website: z.string().max(0).optional(),
})

export const zMessageSelect = createSelectSchema(messages)

/* -------------------------------------------------------- theme settings --- */

export const zThemeSettingsInsert = createInsertSchema(themeSettings)

/* ------------------------------------------------------------- inferred --- */

export type TechInput = z.input<typeof zTechInsert>
export type WorkInput = z.input<typeof zWorkInsert>
export type PostInput = z.input<typeof zPostInsert>
export type ExperienceInput = z.input<typeof zExperienceInsert>
export type PageInput = z.input<typeof zPageInsert>
export type ProfileInput = z.input<typeof zProfileInsert>
export type RedirectInput = z.input<typeof zRedirectInsert>
export type MessageInput = z.infer<typeof zMessageInput>

/* -------------------------------------------------------------- re-export --- */

export * from './shared'
export * from './tables'

/**
 * Lowercasing of `email` was a Mongoose `lowercase: true` option. It now happens
 * in the zod input schema above, which is where the trim already happens.
 */
