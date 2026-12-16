import {
  EMPTY_SEO,
  zPageInsert,
  type Experience,
  type Page,
  type Post,
  type Tech,
  type Work,
} from '../lib/schema'

/**
 * Row fixtures for the tests.
 *
 * Why these exist rather than `zPageInsert.parse({...})`: drizzle-zod makes a
 * column with a database default OPTIONAL, not defaulted, which is correct —
 * the default lives in Postgres and zod has no business restating it. So
 * parsing a partial object gives back a partial object, and a view that takes a
 * full row rightly refuses it. These builders fill the gaps once instead of in
 * every test.
 *
 * They are a convenience, not a source of truth: `validPage()` still runs its
 * input through the generated schema, so a field the table does not have is
 * still rejected here.
 */

const STAMP = new Date('2026-12-01T00:00:00.000Z')

export function validPage(overrides: Partial<Page> = {}): Page {
  const parsed = zPageInsert.parse({
    slug: overrides.slug ?? 'uses',
    title: overrides.title ?? 'Uses',
    body: overrides.body ?? '',
    sections: overrides.sections ?? [],
    seo: overrides.seo ?? EMPTY_SEO,
  })

  return {
    id: '00000000-0000-4000-8000-000000000001',
    previousSlugs: [],
    bodyFormat: 'markdown',
    status: 'published',
    inNav: false,
    navOrder: 0,
    showUpdatedAt: false,
    createdAt: STAMP,
    updatedAt: STAMP,
    ...parsed,
    body: parsed.body ?? '',
    sections: parsed.sections ?? [],
    seo: parsed.seo ?? EMPTY_SEO,
    ...overrides,
  } as Page
}

export function validTech(overrides: Partial<Tech> = {}): Tech {
  return {
    id: '00000000-0000-4000-8000-000000000002',
    slug: 'typescript',
    name: 'TypeScript',
    category: 'Language',
    firstEncounter: null,
    note: null,
    rank: null,
    icon: { simpleIconsSlug: null, devicon: null, color: null },
    featured: false,
    order: 0,
    createdAt: STAMP,
    updatedAt: STAMP,
    ...overrides,
  }
}

export function validWork(overrides: Partial<Work> = {}): Work {
  return {
    id: '00000000-0000-4000-8000-000000000003',
    slug: 'a-project',
    previousSlugs: [],
    kind: 'software',
    title: 'A project',
    summary: 'One line.',
    body: '',
    bodyFormat: 'markdown',
    problem: null,
    outcome: null,
    role: null,
    isGroup: false,
    teamSize: null,
    startDate: null,
    endDate: null,
    datePrecision: 'month',
    circa: false,
    dateOverride: null,
    lifecycle: 'shipped',
    status: 'published',
    publishedAt: null,
    featuredOrder: null,
    tags: [],
    links: [],
    coverImage: null,
    gallery: [],
    details: null,
    relatedPostId: null,
    seo: EMPTY_SEO,
    createdAt: STAMP,
    updatedAt: STAMP,
    ...overrides,
  }
}

export function validPost(overrides: Partial<Post> = {}): Post {
  return {
    id: '00000000-0000-4000-8000-000000000004',
    slug: 'a-post',
    previousSlugs: [],
    title: 'A post',
    excerpt: 'The card text.',
    body: '',
    bodyFormat: 'markdown',
    coverImage: null,
    tags: [],
    status: 'published',
    publishedAt: null,
    readingMinutes: 0,
    featuredOrder: null,
    relatedWorkId: null,
    canonicalUrl: null,
    views: 0,
    likes: 0,
    seo: EMPTY_SEO,
    createdAt: STAMP,
    updatedAt: STAMP,
    ...overrides,
  }
}

export function validExperience(overrides: Partial<Experience> = {}): Experience {
  return {
    id: '00000000-0000-4000-8000-000000000005',
    slug: 'a-role',
    section: 'work',
    sortMode: 'date-desc',
    org: 'An employer',
    role: 'Developer',
    location: null,
    employmentType: null,
    url: null,
    startDate: null,
    endDate: null,
    current: false,
    summary: null,
    highlights: [],
    links: [],
    order: 0,
    status: 'published',
    createdAt: STAMP,
    updatedAt: STAMP,
    ...overrides,
  }
}
