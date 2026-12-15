import { relations, sql } from 'drizzle-orm'
import {
  boolean,
  check,
  customType,
  date,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core'
import type { Interest, Link, Media, ProfileLink, Seo, WorkDetails } from './shared'

/**
 * Every table, every enum, every relation. The single source of truth.
 *
 * Nothing in this file is repeated anywhere else. The TypeScript types come from
 * these definitions via Drizzle's inference, and the zod validators come from the
 * same definitions via drizzle-zod in ./index.ts. That is the entire reason this
 * migration happened: under Mongoose every field was declared twice, once for
 * persistence and once for validation, and the two drifted.
 *
 * Column names are snake_case in the database and camelCase in TypeScript. The
 * mapping is done by `casing: 'snake_case'`, set both in drizzle.config.ts and in
 * lib/db.ts, so generated SQL and runtime queries cannot disagree. Columns are
 * only named explicitly where the identifier needs quoting.
 */

/* ---------------------------------------------------------------- enums --- */

/**
 * Each of these generates two things at once: the CHECK-equivalent in Postgres
 * and the TypeScript union. Adding a value is one generated migration, which is
 * friction worth having — an enum value is a product decision, not a typo.
 */

export const publishStatus = pgEnum('publish_status', ['draft', 'published'])
export const pageStatus = pgEnum('page_status', ['draft', 'published', 'unlisted'])
export const workKind = pgEnum('work_kind', ['software', 'writing', 'photo', 'chess', 'other'])
export const lifecycle = pgEnum('lifecycle', ['active', 'shipped', 'archived', 'experiment'])
export const datePrecision = pgEnum('date_precision', ['day', 'month', 'year'])
export const experienceSection = pgEnum('experience_section', [
  'work',
  'education',
  'coop',
  'award',
  'certificate',
  'volunteer',
])
export const sortMode = pgEnum('sort_mode', ['date-desc', 'alpha'])
export const techCategory = pgEnum('tech_category', [
  'Language',
  'Framework',
  'Database',
  'Infrastructure',
  'Tool',
])
export const availability = pgEnum('availability', ['open', 'selective', 'not-looking'])

/**
 * Declared as a pgEnum even though no column uses it: links live inside jsonb
 * arrays, so the value is enforced by zod. Declaring it here anyway means one
 * list generates both, which is the rule this file exists to keep.
 */
export const linkKind = pgEnum('link_kind', [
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
])

export const bodyFormat = pgEnum('body_format', ['markdown'])

/* --------------------------------------------------------------- shared --- */

/**
 * `date` columns, read as 'YYYY-MM-DD' strings rather than as Date objects.
 *
 * This is the structural fix for the bug that rendered every boundary date a
 * year early. A calendar day has no instant and no timezone; turning it into a
 * Date forces one, and formatting that Date anywhere west of Greenwich subtracts
 * the offset and lands on the previous day. A string cannot shift.
 *
 * `timestamptz` columns stay Date objects, because a publish time genuinely is
 * an instant.
 */
const day = () => date({ mode: 'string' })

const createdAt = () => timestamp({ withTimezone: true }).notNull().defaultNow()
/** Maintained by the touch_updated_at trigger, not by application code. */
const updatedAt = () => timestamp({ withTimezone: true }).notNull().defaultNow()

/** The singleton key. The CHECK is what makes a second row fail loudly. */
const singletonId = () => text().primaryKey().default('current')

/**
 * `bytea`, as a Node Buffer. Drizzle has no built-in bytea column, and the
 * alternatives (text with an encoding step, or a blob store) both cost more than
 * eleven lines.
 */
const bytea = customType<{ data: Buffer; driverData: Buffer }>({
  dataType: () => 'bytea',
})

/* ----------------------------------------------------------------- tech --- */

export const tech = pgTable(
  'tech',
  {
    id: uuid().primaryKey().defaultRandom(),
    slug: text().notNull().unique(),
    name: text().notNull(),
    category: techCategory().notNull(),
    /** A year, not a date. "2024" is the honest precision. */
    firstEncounter: integer(),
    note: text(),
    /** null for most; 1..N for the ones worth calling out. */
    rank: integer(),
    icon: jsonb()
      .$type<{ simpleIconsSlug: string | null; devicon: string | null; color: string | null }>()
      .notNull()
      .default({ simpleIconsSlug: null, devicon: null, color: null }),
    featured: boolean().notNull().default(false),
    order: integer('order').notNull().default(0),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index('tech_featured_order_idx').on(t.featured, t.order)]
)

/* ----------------------------------------------------------------- work --- */

export const work = pgTable(
  'work',
  {
    id: uuid().primaryKey().defaultRandom(),
    slug: text().notNull().unique(),
    previousSlugs: text().array().notNull().default(sql`'{}'`),

    kind: workKind().notNull(),
    title: text().notNull(),
    summary: text().notNull(),
    body: text().notNull().default(''),
    bodyFormat: bodyFormat().notNull().default('markdown'),

    /** Nullable on purpose: an empty outcome beats an invented metric. */
    problem: text(),
    outcome: text(),

    role: text(),
    isGroup: boolean().notNull().default(false),
    teamSize: integer(),

    startDate: day(),
    endDate: day(),
    datePrecision: datePrecision().notNull().default('month'),
    circa: boolean().notNull().default(false),
    dateOverride: text(),

    lifecycle: lifecycle().notNull().default('shipped'),
    status: publishStatus().notNull().default('draft'),
    /** A real instant: this one orders the feed. */
    publishedAt: timestamp({ withTimezone: true }),

    featuredOrder: integer(),
    tags: text().array().notNull().default(sql`'{}'`),

    links: jsonb().$type<Link[]>().notNull().default([]),
    coverImage: jsonb().$type<Media | null>(),
    gallery: jsonb().$type<Media[]>().notNull().default([]),
    /** Five mutually-exclusive payloads keyed by `kind`. Validated by zod. */
    details: jsonb().$type<WorkDetails | null>(),

    /**
     * Circular with posts.relatedWorkId, and that is fine: both are nullable, so
     * Postgres checks on write and neither insert needs the other to exist.
     */
    relatedPostId: uuid().references((): any => posts.id, { onDelete: 'set null' }),

    seo: jsonb().$type<Seo>().notNull().default({}),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    /**
     * kind FIRST in both compound indexes. Without that, a query for one kind
     * scans rows of every other kind, which is the single way the
     * one-table-per-discriminator design goes wrong.
     */
    index('work_kind_status_published_idx').on(t.kind, t.status, t.publishedAt.desc()),
    index('work_kind_featured_idx').on(t.kind, t.featuredOrder),
    index('work_tags_idx').using('gin', t.tags),
    index('work_previous_slugs_idx').using('gin', t.previousSlugs),
  ]
)

/* ---------------------------------------------------------------- posts --- */

export const posts = pgTable(
  'posts',
  {
    id: uuid().primaryKey().defaultRandom(),
    slug: text().notNull().unique(),
    previousSlugs: text().array().notNull().default(sql`'{}'`),
    title: text().notNull(),
    excerpt: text().notNull(),
    body: text().notNull().default(''),
    bodyFormat: bodyFormat().notNull().default('markdown'),
    coverImage: jsonb().$type<Media | null>(),
    tags: text().array().notNull().default(sql`'{}'`),
    status: publishStatus().notNull().default('draft'),
    publishedAt: timestamp({ withTimezone: true }),
    /** Recomputed in lib/admin/mutations.ts on every body change. */
    readingMinutes: integer().notNull().default(0),
    featuredOrder: integer(),
    relatedWorkId: uuid().references((): any => work.id, { onDelete: 'set null' }),
    canonicalUrl: text(),
    /**
     * Was stats.{views,likes}. Flattened because nothing reads it as an object
     * and a counter wants `set views = views + 1`, not read-modify-write.
     */
    views: integer().notNull().default(0),
    likes: integer().notNull().default(0),
    seo: jsonb().$type<Seo>().notNull().default({}),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index('posts_status_published_idx').on(t.status, t.publishedAt.desc()),
    index('posts_tags_idx').using('gin', t.tags),
    index('posts_previous_slugs_idx').using('gin', t.previousSlugs),
  ]
)

/* ----------------------------------------------------------- experience --- */

export const experience = pgTable(
  'experience',
  {
    id: uuid().primaryKey().defaultRandom(),
    slug: text().notNull().unique(),
    section: experienceSection().notNull(),
    /** Per-section: awards list alphabetically, everything else by date. */
    sortMode: sortMode().notNull().default('date-desc'),

    org: text().notNull(),
    role: text().notNull(),
    location: text(),
    employmentType: text(),
    url: text(),

    startDate: day(),
    /** null means ongoing. Never a "Present" string: that cannot be sorted. */
    endDate: day(),
    current: boolean().notNull().default(false),

    summary: text(),
    /** Resume-style bullets. The same records that feed the PDF. */
    highlights: text().array().notNull().default(sql`'{}'`),
    links: jsonb().$type<Link[]>().notNull().default([]),

    order: integer('order').notNull().default(0),
    status: publishStatus().notNull().default('published'),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index('experience_section_start_idx').on(t.section, t.startDate.desc())]
)

/* ------------------------------------------------------- tech join tables --- */

/**
 * The point of the exercise.
 *
 * These replace `techRefs: ObjectId[]`. Two things follow that could not be had
 * before: ON DELETE CASCADE means deleting a tech row removes its associations
 * instead of leaving a dangling ObjectId that the read layer had to filter out,
 * and `position` means the editorial order is ordered by SQL rather than
 * re-sorted in JavaScript after an $in query returns them in index order.
 */
export const workTech = pgTable(
  'work_tech',
  {
    workId: uuid()
      .notNull()
      .references(() => work.id, { onDelete: 'cascade' }),
    techId: uuid()
      .notNull()
      .references(() => tech.id, { onDelete: 'cascade' }),
    position: integer().notNull().default(0),
  },
  (t) => [
    primaryKey({ columns: [t.workId, t.techId] }),
    index('work_tech_tech_idx').on(t.techId),
  ]
)

export const experienceTech = pgTable(
  'experience_tech',
  {
    experienceId: uuid()
      .notNull()
      .references(() => experience.id, { onDelete: 'cascade' }),
    techId: uuid()
      .notNull()
      .references(() => tech.id, { onDelete: 'cascade' }),
    position: integer().notNull().default(0),
  },
  (t) => [
    primaryKey({ columns: [t.experienceId, t.techId] }),
    index('experience_tech_tech_idx').on(t.techId),
  ]
)

/* ---------------------------------------------------------------- pages --- */

export const pages = pgTable(
  'pages',
  {
    id: uuid().primaryKey().defaultRandom(),
    slug: text().notNull().unique(),
    previousSlugs: text().array().notNull().default(sql`'{}'`),
    title: text().notNull(),
    body: text().notNull().default(''),
    bodyFormat: bodyFormat().notNull().default('markdown'),
    /** Structured variant, for pages where rows beat prose. */
    sections: jsonb()
      .$type<{ heading: string; body: string; order: number }[]>()
      .notNull()
      .default([]),
    status: pageStatus().notNull().default('draft'),
    /** Nav membership is DATA. That is what makes adding a page a CMS edit. */
    inNav: boolean().notNull().default(false),
    navOrder: integer().notNull().default(0),
    showUpdatedAt: boolean().notNull().default(false),
    seo: jsonb().$type<Seo>().notNull().default({}),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index('pages_status_nav_idx').on(t.status, t.inNav, t.navOrder),
    index('pages_previous_slugs_idx').using('gin', t.previousSlugs),
  ]
)

/* ------------------------------------------------------------- messages --- */

export const messages = pgTable(
  'messages',
  {
    id: uuid().primaryKey().defaultRandom(),
    name: text().notNull(),
    email: text().notNull(),
    message: text().notNull(),
    contactConsent: boolean().notNull().default(false),

    read: boolean().notNull().default(false),
    archived: boolean().notNull().default(false),
    spam: boolean().notNull().default(false),

    /** Cheap attribution: tells you which page actually converts. */
    sourcePage: text(),
    referrer: text(),
    /** Was meta.{userAgent,country}. Two scalars, nested for no reason. */
    userAgent: text(),
    country: text(),
    /** Never the raw IP. Enough to spot a flood, useless as personal data. */
    ipHash: text(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index('messages_read_idx').on(t.read),
    index('messages_ip_hash_idx').on(t.ipHash),
    index('messages_created_idx').on(t.createdAt.desc()),
  ]
)

/* ------------------------------------------------------------ redirects --- */

export const redirects = pgTable(
  'redirects',
  {
    id: uuid().primaryKey().defaultRandom(),
    from: text('from').notNull().unique(),
    to: text('to').notNull(),
    /**
     * A CHECK rather than an enum: the value is an HTTP status code, not a
     * domain concept, so it should not grow a TypeScript union.
     */
    statusCode: integer().notNull().default(301),
    note: text(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [check('redirects_status_code_check', sql`${t.statusCode} in (301, 302)`)]
)

/* ----------------------------------------------------------- singletons --- */

/**
 * One row, enforced by the database rather than by convention. A single-user
 * site genuinely has one profile; encoding that as a CHECK means a second insert
 * fails loudly instead of creating a duplicate the read layer picks between
 * arbitrarily.
 */

export const profile = pgTable(
  'profile',
  {
    id: singletonId(),
    name: text().notNull(),
    givenName: text().notNull().default(''),
    familyName: text().notNull().default(''),
    /** Google's ProfilePage guidance: real name in `name`, handles here. */
    alternateName: text(),
    headline: text().notNull(),
    /**
     * bio and location stay jsonb rather than being flattened. They are cohesive
     * sub-objects that every read site destructures as a unit, which is exactly
     * the test that `stats` and `meta` failed.
     */
    bio: jsonb().$type<{ short: string; long: string }>().notNull().default({ short: '', long: '' }),
    location: jsonb()
      .$type<{ city: string; region: string | null; country: string }>()
      .notNull()
      .default({ city: '', region: null, country: '' }),
    avatar: jsonb().$type<Media | null>(),
    links: jsonb().$type<ProfileLink[]>().notNull().default([]),
    availability: jsonb()
      .$type<{
        status: (typeof availability.enumValues)[number]
        availableFrom: string | null
        note: string | null
      }>()
      .notNull()
      .default({ status: 'not-looking', availableFrom: null, note: null }),
    resumeUrl: text().notNull().default('/resume'),
    interests: jsonb().$type<Interest[]>().notNull().default([]),
    knowsAbout: text().array().notNull().default(sql`'{}'`),
    knowsLanguage: text().array().notNull().default(sql`'{}'`),
    inLanguage: text().notNull().default('en'),
    seo: jsonb().$type<Seo>().notNull().default({}),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [check('profile_singleton_check', sql`${t.id} = 'current'`)]
)

export const resume = pgTable(
  'resume',
  {
    id: singletonId(),
    /** Never selected by list queries. See readResumeMeta() in lib/admin/read.ts. */
    data: bytea().notNull(),
    contentType: text().notNull().default('application/pdf'),
    size: integer().notNull(),
    originalName: text(),
    /**
     * Defaults to false, which is the cautious answer rather than the obvious
     * one. A resume is a phone number and an email address in plain text, and an
     * indexed PDF is a scrapeable copy of both.
     */
    indexable: boolean().notNull().default(false),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [check('resume_singleton_check', sql`${t.id} = 'current'`)]
)

export const themeSettings = pgTable(
  'theme_settings',
  {
    id: singletonId(),
    defaultTheme: text().notNull().default('clean'),
    enabledThemes: text().array().notNull().default(sql`'{}'`),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [check('theme_settings_singleton_check', sql`${t.id} = 'current'`)]
)

/* ------------------------------------------------------------ relations --- */

export const workRelations = relations(work, ({ one, many }) => ({
  tech: many(workTech),
  relatedPost: one(posts, { fields: [work.relatedPostId], references: [posts.id] }),
}))

export const postsRelations = relations(posts, ({ one }) => ({
  relatedWork: one(work, { fields: [posts.relatedWorkId], references: [work.id] }),
}))

export const experienceRelations = relations(experience, ({ many }) => ({
  tech: many(experienceTech),
}))

export const techRelations = relations(tech, ({ many }) => ({
  work: many(workTech),
  experience: many(experienceTech),
}))

export const workTechRelations = relations(workTech, ({ one }) => ({
  work: one(work, { fields: [workTech.workId], references: [work.id] }),
  tech: one(tech, { fields: [workTech.techId], references: [tech.id] }),
}))

export const experienceTechRelations = relations(experienceTech, ({ one }) => ({
  experience: one(experience, {
    fields: [experienceTech.experienceId],
    references: [experience.id],
  }),
  tech: one(tech, { fields: [experienceTech.techId], references: [tech.id] }),
}))

/* ---------------------------------------------------- inferred TS types --- */

/**
 * Inferred, never hand-written. These are the types the whole app uses, and they
 * cannot drift from the columns above because they ARE the columns above.
 */

export type Tech = typeof tech.$inferSelect
export type Work = typeof work.$inferSelect
export type Post = typeof posts.$inferSelect
export type Experience = typeof experience.$inferSelect
export type Page = typeof pages.$inferSelect
export type Message = typeof messages.$inferSelect
export type Redirect = typeof redirects.$inferSelect
export type Profile = typeof profile.$inferSelect
export type Resume = typeof resume.$inferSelect
export type ThemeSettings = typeof themeSettings.$inferSelect

export type NewTech = typeof tech.$inferInsert
export type NewWork = typeof work.$inferInsert
export type NewPost = typeof posts.$inferInsert
export type NewExperience = typeof experience.$inferInsert
export type NewPage = typeof pages.$inferInsert
export type NewMessage = typeof messages.$inferInsert
export type NewRedirect = typeof redirects.$inferInsert
export type NewProfile = typeof profile.$inferInsert

/** The enum unions, derived from the pgEnum values. Declared once, above. */
export type PublishStatus = (typeof publishStatus.enumValues)[number]
export type PageStatus = (typeof pageStatus.enumValues)[number]
export type WorkKind = (typeof workKind.enumValues)[number]
export type Lifecycle = (typeof lifecycle.enumValues)[number]
export type DatePrecision = (typeof datePrecision.enumValues)[number]
export type ExperienceSection = (typeof experienceSection.enumValues)[number]
export type SortMode = (typeof sortMode.enumValues)[number]
export type TechCategory = (typeof techCategory.enumValues)[number]
export type Availability = (typeof availability.enumValues)[number]
export type LinkKind = (typeof linkKind.enumValues)[number]

/* -------------------------------------------------- enum value re-exports --- */

/** For <select> options in the admin. One list, used by both halves. */
export const PUBLISH_STATUS = publishStatus.enumValues
export const PAGE_STATUS = pageStatus.enumValues
export const WORK_KINDS = workKind.enumValues
export const LIFECYCLE = lifecycle.enumValues
export const DATE_PRECISION = datePrecision.enumValues
export const SECTIONS = experienceSection.enumValues
export const SORT_MODES = sortMode.enumValues
export const TECH_CATEGORIES = techCategory.enumValues
export const AVAILABILITY = availability.enumValues
export const LINK_KINDS = linkKind.enumValues
export const BODY_FORMATS = bodyFormat.enumValues
