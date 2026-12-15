import {
  EMPTY_SEO,
  type Experience,
  type Page,
  type Post,
  type Profile,
  type Tech,
  type Work,
} from '@/lib/schema'
import {
  seedExperience,
  seedPages,
  seedPosts,
  seedProfile,
  seedTech,
  seedWork,
} from './_seed'

/**
 * Seed entries, normalised into rows.
 *
 * The no-database path exists so the site runs on a fresh clone with no
 * configuration, which matters for reviewing design work. It is not a mock: it
 * is the same content `npm run seed` writes, through the same normalisation the
 * seeder uses, so a shape that is wrong here is wrong in the database too.
 *
 * Ids are derived from the slug rather than random, so a reload does not
 * renumber everything and the tech lookups stay stable across requests.
 */

/** A stable placeholder uuid, derived from the slug so it never changes. */
export function seedId(prefix: string, slug: string): string {
  let h = 0x811c9dc5
  const input = `${prefix}:${slug}`
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i)
    h = Math.imul(h, 0x01000193) >>> 0
  }
  const hex = h.toString(16).padStart(8, '0').repeat(4).slice(0, 32)
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    hex.slice(12, 16),
    hex.slice(16, 20),
    hex.slice(20, 32),
  ].join('-')
}

/** 'YYYY-MM-DD', whichever way the seed wrote it. UTC, so nothing shifts. */
export function toDay(value: Date | string | null | undefined): string | null {
  if (!value) return null
  if (typeof value === 'string') return value.slice(0, 10)
  return value.toISOString().slice(0, 10)
}

export function toInstant(value: Date | string | null | undefined): Date | null {
  if (!value) return null
  return value instanceof Date ? value : new Date(value)
}

/** ~230 wpm is the commonly cited silent-reading rate for prose. */
export function readingMinutes(body: string): number {
  const words = String(body ?? '')
    .trim()
    .split(/\s+/)
    .filter(Boolean).length
  return words === 0 ? 0 : Math.max(1, Math.round(words / 230))
}

const STAMP = new Date('2026-12-01T00:00:00.000Z')

export const seedTechRows: Tech[] = seedTech.map((t) => ({
  id: seedId('tech', t.slug),
  slug: t.slug,
  name: t.name,
  category: t.category,
  firstEncounter: t.firstEncounter ?? null,
  note: t.note ?? null,
  rank: t.rank ?? null,
  icon: t.icon ?? { simpleIconsSlug: null, devicon: null, color: null },
  featured: t.featured ?? false,
  order: t.order ?? 0,
  createdAt: STAMP,
  updatedAt: STAMP,
}))

/** `tech_<slug>` placeholder to the id the seed rows use. */
export function seedTechIdsFor(refs: string[] | undefined): string[] {
  return (refs ?? [])
    .map((ref) => String(ref).replace(/^tech_/, ''))
    .filter((slug) => seedTech.some((t) => t.slug === slug))
    .map((slug) => seedId('tech', slug))
}

export const seedWorkRows: Work[] = seedWork.map((w) => ({
  id: seedId('work', w.slug),
  slug: w.slug,
  previousSlugs: w.previousSlugs ?? [],
  kind: w.kind,
  title: w.title,
  summary: w.summary,
  body: w.body ?? '',
  bodyFormat: w.bodyFormat ?? 'markdown',
  problem: w.problem ?? null,
  outcome: w.outcome ?? null,
  role: w.role ?? null,
  isGroup: w.isGroup ?? false,
  teamSize: w.teamSize ?? null,
  startDate: toDay(w.startDate),
  endDate: toDay(w.endDate),
  datePrecision: w.datePrecision ?? 'month',
  circa: w.circa ?? false,
  dateOverride: w.dateOverride ?? null,
  lifecycle: w.lifecycle ?? 'shipped',
  status: w.status ?? 'draft',
  publishedAt: toInstant(w.publishedAt),
  featuredOrder: w.featuredOrder ?? null,
  tags: w.tags ?? [],
  links: w.links ?? [],
  coverImage: w.coverImage ?? null,
  gallery: w.gallery ?? [],
  details: w.details ?? null,
  relatedPostId: null,
  seo: w.seo ?? EMPTY_SEO,
  createdAt: STAMP,
  updatedAt: STAMP,
}))

export const seedPostRows: Post[] = seedPosts.map((p) => ({
  id: seedId('post', p.slug),
  slug: p.slug,
  previousSlugs: p.previousSlugs ?? [],
  title: p.title,
  excerpt: p.excerpt,
  body: p.body ?? '',
  bodyFormat: p.bodyFormat ?? 'markdown',
  coverImage: p.coverImage ?? null,
  tags: p.tags ?? [],
  status: p.status ?? 'draft',
  publishedAt: toInstant(p.publishedAt),
  readingMinutes: p.readingMinutes ?? readingMinutes(p.body ?? ''),
  featuredOrder: p.featuredOrder ?? null,
  relatedWorkId: null,
  canonicalUrl: p.canonicalUrl ?? null,
  views: p.views ?? p.stats?.views ?? 0,
  likes: p.likes ?? p.stats?.likes ?? 0,
  seo: p.seo ?? EMPTY_SEO,
  createdAt: STAMP,
  updatedAt: STAMP,
}))

export const seedExperienceRows: Experience[] = seedExperience.map((e) => ({
  id: seedId('experience', e.slug),
  slug: e.slug,
  section: e.section,
  sortMode: e.sortMode ?? 'date-desc',
  org: e.org,
  role: e.role,
  location: e.location ?? null,
  employmentType: e.employmentType ?? null,
  url: e.url ?? null,
  startDate: toDay(e.startDate),
  endDate: toDay(e.endDate),
  current: e.current ?? false,
  summary: e.summary ?? null,
  highlights: e.highlights ?? [],
  links: e.links ?? [],
  order: e.order ?? 0,
  status: e.status ?? 'published',
  createdAt: STAMP,
  updatedAt: STAMP,
}))

export const seedPageRows: Page[] = seedPages.map((p) => ({
  id: seedId('page', p.slug),
  slug: p.slug,
  previousSlugs: p.previousSlugs ?? [],
  title: p.title,
  body: p.body ?? '',
  bodyFormat: p.bodyFormat ?? 'markdown',
  sections: p.sections ?? [],
  status: p.status ?? 'draft',
  inNav: p.inNav ?? false,
  navOrder: p.navOrder ?? 0,
  showUpdatedAt: p.showUpdatedAt ?? false,
  seo: p.seo ?? EMPTY_SEO,
  createdAt: STAMP,
  updatedAt: STAMP,
}))

export const seedProfileRow: Profile = {
  id: 'current',
  name: seedProfile.name,
  givenName: seedProfile.givenName ?? '',
  familyName: seedProfile.familyName ?? '',
  alternateName: seedProfile.alternateName ?? null,
  headline: seedProfile.headline,
  bio: seedProfile.bio ?? { short: '', long: '' },
  location: seedProfile.location ?? { city: '', region: null, country: '' },
  avatar: seedProfile.avatar ?? null,
  links: seedProfile.links ?? [],
  availability: {
    status: seedProfile.availability?.status ?? 'not-looking',
    availableFrom: toDay(seedProfile.availability?.availableFrom),
    note: seedProfile.availability?.note ?? null,
  },
  resumeUrl: seedProfile.resumeUrl ?? '/resume',
  interests: seedProfile.interests ?? [],
  knowsAbout: seedProfile.knowsAbout ?? [],
  knowsLanguage: seedProfile.knowsLanguage ?? [],
  inLanguage: seedProfile.inLanguage ?? 'en',
  seo: seedProfile.seo ?? EMPTY_SEO,
  createdAt: STAMP,
  updatedAt: STAMP,
}

/** Work slug to its ordered tech ids, for the no-database read path. */
export const seedWorkTech = new Map<string, string[]>(
  seedWork.map((w) => [w.slug, seedTechIdsFor(w.techRefs)])
)

export const seedExperienceTech = new Map<string, string[]>(
  seedExperience.map((e) => [e.slug, seedTechIdsFor(e.techRefs)])
)
