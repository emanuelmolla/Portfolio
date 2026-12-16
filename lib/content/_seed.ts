import type { Experience, Page, Post, Profile, Tech, Work } from '@/lib/models'

/**
 * Real v1 content, promoted out of code and into data.
 *
 * Everything here came from the v1 app at tag `v1-final`: src/data/projects.jsx,
 * src/data/techstack.jsx, and the identity strings that were scattered across
 * components/Home.jsx, apps/Contact/ContactCard.jsx and apps/Me/components/*.
 * The prose is Emanuel's own, not rewritten.
 *
 * Two uses, one source:
 *   1. `npm run seed` writes these into MongoDB.
 *   2. When DATABASE_URL is unset, lib/content serves them directly so the site
 *      runs with no database configured.
 *
 * Nothing here is invented. Where a real value is unknown it is left null or
 * empty rather than filled in.
 */

const T = (slug: string) => `tech_${slug}`

export const seedTech: Tech[] = [
  {
    slug: 'nodejs',
    name: 'Node.js',
    category: 'Framework',
    firstEncounter: 2024,
    note: 'My favorite for backend framework Express, REST APIs, and full control with npm.',
    rank: 1,
    icon: { simpleIconsSlug: 'nodedotjs', devicon: 'nodejs', color: '#5FA04E' },
    featured: true,
    order: 1,
  },
  {
    slug: 'python',
    name: 'Python',
    category: 'Language',
    firstEncounter: 2022,
    note: "Clean syntax and quick to prototype with. I use it for interview prep. It's just satisfying to work with.",
    rank: 2,
    icon: { simpleIconsSlug: 'python', devicon: 'python', color: '#3776AB' },
    featured: true,
    order: 2,
  },
  {
    slug: 'mongodb',
    name: 'MongoDB',
    category: 'Database',
    firstEncounter: 2024,
    note: 'Love how intuitive it is to work with documents, especially alongside Node.js.',
    rank: 3,
    icon: { simpleIconsSlug: 'mongodb', devicon: 'mongodb', color: '#47A248' },
    featured: true,
    order: 3,
  },
  {
    slug: 'javascript',
    name: 'JavaScript',
    category: 'Language',
    firstEncounter: 2023,
    note: "Started with vanilla JS, now can't imagine web dev without it.",
    rank: null,
    icon: { simpleIconsSlug: 'javascript', devicon: 'javascript', color: '#F7DF1E' },
    featured: false,
    order: 10,
  },
  {
    slug: 'typescript',
    name: 'TypeScript',
    category: 'Language',
    firstEncounter: 2025,
    note: 'The stack I am committing to. Types catch the mistakes I actually make.',
    rank: null,
    icon: { simpleIconsSlug: 'typescript', devicon: 'typescript', color: '#3178C6' },
    featured: false,
    order: 11,
  },
  {
    slug: 'react',
    name: 'React',
    category: 'Framework',
    firstEncounter: 2024,
    note: 'Hooks changed everything, functional components are so clean.',
    rank: null,
    icon: { simpleIconsSlug: 'react', devicon: 'react', color: '#61DAFB' },
    featured: false,
    order: 12,
  },
  {
    slug: 'express',
    name: 'Express',
    category: 'Framework',
    firstEncounter: 2025,
    note: 'Minimal and unopinionated, perfect for learning backend concepts.',
    rank: null,
    icon: { simpleIconsSlug: 'express', devicon: 'express', color: '#000000' },
    featured: false,
    order: 13,
  },
  {
    slug: 'tailwind',
    name: 'Tailwind CSS',
    category: 'Framework',
    firstEncounter: 2024,
    note: 'Utility-first changed how I think about styling.',
    rank: null,
    icon: { simpleIconsSlug: 'tailwindcss', devicon: 'tailwindcss', color: '#06B6D4' },
    featured: false,
    order: 14,
  },
  {
    slug: 'cpp',
    name: 'C++',
    category: 'Language',
    firstEncounter: 2020,
    note: 'First love in programming. A very strict one.',
    rank: null,
    icon: { simpleIconsSlug: 'cplusplus', devicon: 'cplusplus', color: '#00599C' },
    featured: false,
    order: 15,
  },
  {
    slug: 'postgresql',
    name: 'PostgreSQL',
    category: 'Database',
    firstEncounter: null,
    note: 'Learning next. Relational modelling and the query planner.',
    rank: null,
    icon: { simpleIconsSlug: 'postgresql', devicon: 'postgresql', color: '#4169E1' },
    featured: false,
    order: 16,
  },
  {
    slug: 'git',
    name: 'Git',
    category: 'Tool',
    firstEncounter: 2023,
    note: 'Every single project.',
    rank: null,
    icon: { simpleIconsSlug: 'git', devicon: 'git', color: '#F05032' },
    featured: false,
    order: 17,
  },
  {
    slug: 'nextjs',
    name: 'Next.js',
    category: 'Framework',
    firstEncounter: 2025,
    note: 'What this site runs on. Server components and rendering that crawlers can read.',
    rank: null,
    icon: { simpleIconsSlug: 'nextdotjs', devicon: 'nextjs', color: '#000000' },
    featured: false,
    order: 18,
  },
  {
    slug: 'flutter',
    name: 'Flutter',
    category: 'Framework',
    firstEncounter: 2026,
    note: null,
    rank: null,
    icon: { simpleIconsSlug: 'flutter', devicon: 'flutter', color: '#02569B' },
    featured: false,
    order: 19,
  },
  {
    slug: 'dart',
    name: 'Dart',
    category: 'Language',
    firstEncounter: 2026,
    note: null,
    rank: null,
    icon: { simpleIconsSlug: 'dart', devicon: 'dart', color: '#0175C2' },
    featured: false,
    order: 20,
  },
] as unknown as Tech[]

export const seedProfile: Profile = {
  name: 'Emanuel Molla',
  givenName: 'Emanuel',
  familyName: 'Molla',
  alternateName: 'emanuelmolla',
  headline: 'Backend developer',
  bio: {
    /**
     * Does NOT restate the headline. The home page now renders name, then
     * headline, then this, so a bio opening with "Backend developer" would print
     * the same two words twice in a row, three lines apart.
     *
     * It is no longer the meta description either: seo.description below is set
     * explicitly, so the page copy can read naturally while the search snippet
     * still carries the name and the role together.
     */
    short:
      'Computer Systems Technology at BCIT, based in Vancouver, working mostly on the server side.',
    long: [
      'I love solving real problems with code, building tools that help people, and constantly learning how technology works behind the scenes.',
      '',
      'I grew up in Ethiopia, where I developed my love for learning and problem-solving. At 21 I moved to Canada, and I could not be more grateful for the journey.',
      '',
      'My faith through the Ethiopian Orthodox Church plays a huge role in shaping who I am. It guides my values, keeps me grounded, and reminds me to approach life with gratitude and purpose.',
    ].join('\n'),
  },
  location: { city: 'Vancouver', region: 'BC', country: 'Canada' },
  avatar: {
    url: '/image.jpg',
    alt: 'Emanuel Molla',
    width: 3024,
    height: 4032,
    blurDataURL: null,
    caption: null,
  },
  links: [
    { kind: 'github', label: 'GitHub', url: 'https://github.com/emanuelmolla', handle: 'emanuelmolla', order: 1, visible: true },
    { kind: 'linkedin', label: 'LinkedIn', url: 'https://www.linkedin.com/in/emanuel-molla', handle: 'emanuel-molla', order: 2, visible: true },
    { kind: 'email', label: 'Email', url: 'mailto:emanuelmolla@outlook.com', handle: 'emanuelmolla@outlook.com', order: 3, visible: true },
    { kind: 'resume', label: 'Resume', url: '/resume', handle: null, order: 4, visible: true },
  ],
  availability: { status: 'selective', availableFrom: null, note: null },
  resumeUrl: '/resume',
  /**
   * Two, because two is what is true. The v1 site listed five and three of them
   * were things he had not started yet.
   *
   * The chess URL is intentionally null: nobody has supplied the account, and a
   * fabricated profile link is worse than no link. Fill it in from the admin.
   */
  interests: [
    { name: 'Chess', note: 'The constant one.', url: null },
    { name: 'Cycling', note: 'Recently started.', url: null },
  ],
  knowsAbout: [
    'Backend development',
    'REST APIs',
    'Node.js',
    'TypeScript',
    'PostgreSQL',
    'MongoDB',
    'Systems design',
  ],
  knowsLanguage: ['en', 'am'],
  inLanguage: 'en',
  seo: {
    title: 'Emanuel Molla',
    /**
     * Leads with the name. This is the snippet under the blue link, and the
     * search that matters most for a personal site is someone typing the name
     * after reading it on a resume. Pairing the name with the role in one
     * sentence is what ties the two together for a reader skimming results.
     */
    description:
      'Emanuel Molla is a backend developer in Vancouver, studying Computer Systems Technology at BCIT.',
    ogImage: null,
    canonicalUrl: null,
    noindex: false,
  },
} as unknown as Profile

export const seedWork: Work[] = [
  {
    slug: 'vivid-africa',
    previousSlugs: [],
    kind: 'software',
    title: 'Vivid Africa',
    summary:
      'A safari and tour operator site running in production for a client. Server-rendered on Cloudflare Workers, with a Postgres-backed admin the owner runs himself.',
    body: [
      'A working site for a real operator, not a demo. Destinations, categories, journal entries, media and enquiries are all content the owner edits himself, so a price change or a new destination is an edit rather than a call to me.',
      '',
      '## The sibling sites',
      '',
      'Two more sites for the same operator run on the same stack and the same deployment setup. They are separate sites with their own content and their own domains rather than one site with a theme switch:',
      '',
      '- [Priceless Ethiopia Tours](https://pricelessethiopiatours.com)',
      '- [Ethiopia Birding and Trekking](https://ethiopiabirdingandtrekking.com), live since September 2026',
      '',
      'Running three of them is what turned this from a website into a pipeline: each environment migrates its own database from CI, each contact form posts to its own Worker, and a build check fails rather than shipping content that is not ready.',
      '',
      '## Notes',
      '',
      'Next.js SSR on Cloudflare Workers does not fit inside the free plan: its 10ms CPU limit is below what server rendering needs, and the pages that broke were the quiet ones nobody clicks until they do. That is a hosting decision with a real answer rather than a bug.',
    ].join('\n'),
    bodyFormat: 'markdown',
    problem:
      'A tour operator whose enquiries and itineraries lived in email and social posts, with no site he could update himself.',
    outcome:
      'Live and serving enquiries. The owner manages destinations, journal entries and media without touching code, and two sibling sites now run on the same setup.',
    role: 'Solo Developer',
    isGroup: false,
    teamSize: null,
    startDate: new Date('2026-05-16'),
    endDate: null,
    datePrecision: 'month',
    circa: false,
    dateOverride: null,
    lifecycle: 'active',
    status: 'published',
    publishedAt: new Date('2026-05-16'),
    featuredOrder: 1,
    techRefs: [T('nextjs'), T('typescript'), T('postgresql'), T('tailwind')],
    tags: ['client-work', 'production'],
    links: [{ kind: 'live', label: 'vivid.africa', url: 'https://vivid.africa' }],
    coverImage: {
      url: 'https://cdn.emanuelmolla.dev/portfolio/897a8414-2bda-4d7a-8126-871294204402-home.webp',
      alt: 'The Vivid Africa home page, with the heading Expert-led African journeys over a leopard.',
      width: 1440,
      height: 900,
      blurDataURL:
        'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDABQODxIPDRQSEBIXFRQYHjIhHhwcHj0sLiQySUBMS0dARkVQWnNiUFVtVkVGZIhlbXd7gYKBTmCNl4x9lnN+gXz/2wBDARUXFx4aHjshITt8U0ZTfHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHz/wAARCAAIAAwDASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwCqNI11RgfaScc5uB1/Oo/7H8RfwLcBe2Lgf40UVI7n/9k=',
      caption: null,
    },
    gallery: [
      {
        url: 'https://cdn.emanuelmolla.dev/portfolio/fa4b6cce-d6df-414b-9081-ad777dfdee2d-tours.webp',
        alt: 'The tours listing with filters for wildlife safaris, cultural journeys, short tours and city tours.',
        width: 1440,
        height: 900,
        blurDataURL:
          'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDABQODxIPDRQSEBIXFRQYHjIhHhwcHj0sLiQySUBMS0dARkVQWnNiUFVtVkVGZIhlbXd7gYKBTmCNl4x9lnN+gXz/2wBDARUXFx4aHjshITt8U0ZTfHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHz/wAARCAAIAAwDASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwC8dKnDsonviAcBgwwffrT4tBlkQN/aN7F/stj+hoopXA//2Q==',
        caption: 'Tours, filtered by type. Each card is content the owner edits.',
      },
      {
        url: 'https://cdn.emanuelmolla.dev/portfolio/fc7cef3c-5755-432f-9133-61ab89231a36-destinations.webp',
        alt: 'Destinations grouped by region, starting with East Africa.',
        width: 1440,
        height: 900,
        blurDataURL:
          'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDABQODxIPDRQSEBIXFRQYHjIhHhwcHj0sLiQySUBMS0dARkVQWnNiUFVtVkVGZIhlbXd7gYKBTmCNl4x9lnN+gXz/2wBDARUXFx4aHjshITt8U0ZTfHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHz/wAARCAAIAAwDASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwCzPZ20EzRteTDa23m9IP4jHWrltodvNHuW8vAAcfJckj+VFFDVhH//2Q==',
        caption: 'Destinations, grouped by region.',
      },
    ],
    mediaRefs: [],
    relatedPostRef: null,
    details: {
      kind: 'software',
      stack: [
        'Next.js',
        'TypeScript',
        'Cloudflare Workers',
        'Neon Postgres',
        'Tailwind CSS',
        'Resend',
      ],
      architectureNotes:
        'Server-rendered on Cloudflare Workers with Neon Postgres behind it. Each environment migrates its own database from CI, and each site posts its contact form to its own Worker.',
      repoUrl: null,
      liveUrl: 'https://vivid.africa',
    },
    seo: { title: null, description: null, ogImage: null, canonicalUrl: null, noindex: false },
  },
  {
    slug: 'kiyas-study-tool',
    previousSlugs: [],
    kind: 'software',
    title: "Kiya's Study Tool",
    summary:
      'A study tool I built for myself and still use. Notes, worked problems, flashcards and quizzes for a course, in one place instead of five.',
    body: [
      'I built this because my own course material was spread across PDFs, notebooks and half-finished quiz apps, and none of it was in the same place when I actually sat down to study. It went to beta in the summer and I have been using it since.',
      '',
      'It stayed because I kept using it. As of this term it holds more than one course, which is what forced the recent work: content that assumed a single course had to learn to belong to one.',
      '',
      '## The part worth talking about',
      '',
      'Everything is a page, and a page is one of four kinds: a note, a worked problem, a flashcard deck, or a quiz. They share one table and one set of routes rather than four of each, so adding a kind is a discriminator and a renderer instead of a migration.',
      '',
      'Content is published over an HTTP API with per-user keys, or through an MCP connection, which means study material can be written wherever it already lives and pushed in rather than typed into a form. In practice that means an agent writes a course straight into the app.',
    ].join('\n'),
    bodyFormat: 'markdown',
    problem:
      'My own course material lived in PDFs, notebooks and separate apps, so revising meant reassembling it every time.',
    outcome:
      'In use for more than one course, and still maintained because I am still the person using it.',
    role: 'Architecture, data model and ongoing maintenance',
    isGroup: false,
    teamSize: null,
    startDate: new Date('2026-05-30'),
    endDate: null,
    datePrecision: 'month',
    circa: false,
    dateOverride: null,
    lifecycle: 'active',
    status: 'published',
    publishedAt: new Date('2026-05-30'),
    featuredOrder: 2,
    techRefs: [T('nextjs'), T('typescript'), T('postgresql'), T('tailwind')],
    tags: ['side-project'],
    links: [{ kind: 'live', label: 'kst.molla.dev', url: 'https://kst.molla.dev' }],
    coverImage: {
      url: 'https://cdn.emanuelmolla.dev/portfolio/5dce59ef-133c-4060-a63a-87ea53ce4dbe-landing.webp',
      alt: 'The Kiya\'s Study Tool landing page in dark mode, headed \'Course notes your AI writes, organized and interactive.\'',
      width: 1440,
      height: 813,
      blurDataURL:
        'data:image/jpeg;base64,/9j/2wBDABQODxIPDRQSEBIXFRQYHjIhHhwcHj0sLiQySUBMS0dARkVQWnNiUFVtVkVGZIhlbXd7gYKBTmCNl4x9lnN+gXz/2wBDARUXFx4aHjshITt8U0ZTfHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHz/wAARCAAJABADASIAAhEBAxEB/8QAFgABAQEAAAAAAAAAAAAAAAAAAgEG/8QAGhAAAgIDAAAAAAAAAAAAAAAAAAECMRESIf/EABUBAQEAAAAAAAAAAAAAAAAAAAAB/8QAFBEBAAAAAAAAAAAAAAAAAAAAAP/aAAwDAQACEQMRAD8Ay0ca9A7EqIyD/9k=',
      caption: null,
    },
    gallery: [
      {
        url: 'https://cdn.emanuelmolla.dev/portfolio/023da52e-c192-4ea6-b718-6aec76fa0e76-course.webp',
        alt: 'The demo course Machine Learning, Visually, with tabs for chapters, extras, quizzes and flashcard decks.',
        width: 1440,
        height: 813,
        blurDataURL:
          'data:image/jpeg;base64,/9j/2wBDABQODxIPDRQSEBIXFRQYHjIhHhwcHj0sLiQySUBMS0dARkVQWnNiUFVtVkVGZIhlbXd7gYKBTmCNl4x9lnN+gXz/2wBDARUXFx4aHjshITt8U0ZTfHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHz/wAARCAAJABADASIAAhEBAxEB/8QAFgABAQEAAAAAAAAAAAAAAAAAAQAG/8QAFhABAQEAAAAAAAAAAAAAAAAAAAEx/8QAFQEBAQAAAAAAAAAAAAAAAAAAAQL/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIRAxEAPwDV3TIrpSX/2Q==',
        caption: 'The demo course is open to anyone. Chapters list their pages by kind: note, worked problem, quiz.',
      },
      {
        url: 'https://cdn.emanuelmolla.dev/portfolio/d65bd4b8-22a4-4f5b-a6ef-bfad7e29884f-widget-overfitting.webp',
        alt: 'A note on overfitting, with a sandboxed widget plotting model fit beside training and test error by polynomial degree.',
        width: 1440,
        height: 813,
        blurDataURL:
          'data:image/jpeg;base64,/9j/2wBDABQODxIPDRQSEBIXFRQYHjIhHhwcHj0sLiQySUBMS0dARkVQWnNiUFVtVkVGZIhlbXd7gYKBTmCNl4x9lnN+gXz/2wBDARUXFx4aHjshITt8U0ZTfHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHz/wAARCAAJABADASIAAhEBAxEB/8QAFgABAQEAAAAAAAAAAAAAAAAAAQAG/8QAFhABAQEAAAAAAAAAAAAAAAAAAAEC/8QAFQEBAQAAAAAAAAAAAAAAAAAAAQL/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIRAxEAPwDV6hkKSX//2Q==',
        caption: 'Pages carry sandboxed interactive widgets, not just prose and formulas.',
      },
      {
        url: 'https://cdn.emanuelmolla.dev/portfolio/f9090020-f689-4db4-b182-3c1d796b5e34-widget-roc.webp',
        alt: 'A widget showing an ROC curve in dark mode.',
        width: 1440,
        height: 813,
        blurDataURL:
          'data:image/jpeg;base64,/9j/2wBDABQODxIPDRQSEBIXFRQYHjIhHhwcHj0sLiQySUBMS0dARkVQWnNiUFVtVkVGZIhlbXd7gYKBTmCNl4x9lnN+gXz/2wBDARUXFx4aHjshITt8U0ZTfHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHz/wAARCAAJABADASIAAhEBAxEB/8QAFgABAQEAAAAAAAAAAAAAAAAAAQIG/8QAGBAAAwEBAAAAAAAAAAAAAAAAAAECETH/xAAVAQEBAAAAAAAAAAAAAAAAAAAAAf/EABQRAQAAAAAAAAAAAAAAAAAAAAD/2gAMAwEAAhEDEQA/AMrC0KeDBNdIP//Z',
        caption: 'Each widget runs in its own sandbox, so published content cannot reach the host page.',
      },
      {
        url: 'https://cdn.emanuelmolla.dev/portfolio/52fb2302-70e3-467c-b587-13b5664c4c08-quiz.webp',
        alt: 'A ten question quiz, Checkpoint: the five ideas, with an answered multiple choice question marked correct.',
        width: 1440,
        height: 813,
        blurDataURL:
          'data:image/jpeg;base64,/9j/2wBDABQODxIPDRQSEBIXFRQYHjIhHhwcHj0sLiQySUBMS0dARkVQWnNiUFVtVkVGZIhlbXd7gYKBTmCNl4x9lnN+gXz/2wBDARUXFx4aHjshITt8U0ZTfHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHz/wAARCAAJABADASIAAhEBAxEB/8QAFgABAQEAAAAAAAAAAAAAAAAAAQAG/8QAGBABAQADAAAAAAAAAAAAAAAAAAECESH/xAAUAQEAAAAAAAAAAAAAAAAAAAAA/8QAFBEBAAAAAAAAAAAAAAAAAAAAAP/aAAwDAQACEQMRAD8AymOheKCg/9k=',
        caption: 'Quizzes are a page kind, sharing the same table and routes as notes.',
      },
      {
        url: 'https://cdn.emanuelmolla.dev/portfolio/a916dffb-3518-4ffa-9ab1-d1ccbe4f03d4-phone-widget.webp',
        alt: 'An interactive gradient descent widget on a phone screen.',
        width: 750,
        height: 1136,
        blurDataURL:
          'data:image/jpeg;base64,/9j/2wBDABQODxIPDRQSEBIXFRQYHjIhHhwcHj0sLiQySUBMS0dARkVQWnNiUFVtVkVGZIhlbXd7gYKBTmCNl4x9lnN+gXz/2wBDARUXFx4aHjshITt8U0ZTfHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHz/wAARCAAYABADASIAAhEBAxEB/8QAGAAAAgMAAAAAAAAAAAAAAAAAAAIDBAb/xAAbEAADAAMBAQAAAAAAAAAAAAAAAQIDETEhYf/EABUBAQEAAAAAAAAAAAAAAAAAAAEC/8QAFxEBAQEBAAAAAAAAAAAAAAAAACEBEf/aAAwDAQACEQMRAD8AynR4yVC0mMsNOdojqGugbizhqpnbXgZaip+gAK7H/9k=',
        caption: 'Widgets stay usable at phone width.',
      },
      {
        url: 'https://cdn.emanuelmolla.dev/portfolio/340f7ee2-98cc-4400-a9e4-904b1b33be10-phone-landing.webp',
        alt: 'The landing page on a phone screen.',
        width: 750,
        height: 1136,
        blurDataURL:
          'data:image/jpeg;base64,/9j/2wBDABQODxIPDRQSEBIXFRQYHjIhHhwcHj0sLiQySUBMS0dARkVQWnNiUFVtVkVGZIhlbXd7gYKBTmCNl4x9lnN+gXz/2wBDARUXFx4aHjshITt8U0ZTfHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHz/wAARCAAYABADASIAAhEBAxEB/8QAGAAAAgMAAAAAAAAAAAAAAAAAAAMBAgb/xAAbEAACAgMBAAAAAAAAAAAAAAAAEQECAxJBMf/EABUBAQEAAAAAAAAAAAAAAAAAAAEA/8QAFREBAQAAAAAAAAAAAAAAAAAAABH/2gAMAwEAAhEDEQA/AMvGJ9ItTWB0Y51bFXtwDBvZJlZh+gBB/9k=',
        caption: null,
      },
    ],
    mediaRefs: [],
    relatedPostRef: null,
    details: {
      kind: 'software',
      stack: ['Next.js', 'TypeScript', 'Neon Postgres', 'NextAuth'],
      architectureNotes:
        'Polymorphic pages: note, worked problem, flashcard and quiz share one table and one set of routes, discriminated by kind. Content is published through an HTTP API with per-user keys or over MCP, and interactive widgets render in a sandbox so published content cannot reach the host page.',
      repoUrl: null,
      liveUrl: 'https://kst.molla.dev',
    },
    seo: { title: null, description: null, ogImage: null, canonicalUrl: null, noindex: false },
  },
  {
    slug: 'givago',
    previousSlugs: [],
    kind: 'software',
    title: 'Givago',
    summary:
      'A Flutter app for Android with its own TypeScript API. Every idea comes with a smaller version that fits the time you actually have, and what you try is kept privately on the phone.',
    body: [
      'Things you mean to try stay on the list because the full version does not fit the day you have. Givago suggests small experiences across six categories, and every idea carries a smaller version with its own steps, time and cost, so a spare half hour is enough to start. What you accept and try is saved in My Year.',
      '',
      'The API and the solo (guest) app are implemented and live. Account sign-in and backup in the app are not yet.',
      '',
      '## How it is put together',
      '',
      'Four parts in one repository: the Flutter Android app, an Express API in TypeScript over PostgreSQL with migrations and tests, an OpenAPI contract, and the static landing page at givago.app.',
      '',
      'The app downloads the catalogue from the API and caches it in SQLite, so it keeps working offline afterwards. The catalogue request carries an ETag, so an unchanged catalogue costs a 304 instead of a payload. On a first launch with no network, Explore falls back to the ideas bundled with the app and says that is what it is showing.',
      '',
      '## The part worth talking about',
      '',
      'History is frozen. Every entry in My Year keeps a copy of the exact version that was chosen, so editing the catalogue later never rewrites what somebody already did. Writes are retry-safe and carry a revision, so a repeated request does not create a second entry and a stale one is rejected rather than quietly applied.',
      '',
      'Built for COMP 3717 at BCIT.',
    ].join('\n'),
    bodyFormat: 'markdown',
    problem:
      'Suggestions are written at the size of a free afternoon, which is not the size of most free time.',
    outcome:
      'The API and the solo guest app are live, offline-capable and tested against PostgreSQL in CI. Account sign-in and backup in the app are not built yet.',
    role: 'Solo Developer',
    isGroup: false,
    teamSize: null,
    startDate: new Date('2026-10-20'),
    endDate: null,
    datePrecision: 'month',
    circa: false,
    dateOverride: null,
    lifecycle: 'active',
    status: 'published',
    publishedAt: new Date('2026-10-20'),
    featuredOrder: 3,
    techRefs: [T('flutter'), T('dart'), T('typescript'), T('express'), T('postgresql')],
    tags: ['coursework', 'mobile'],
    // The repository is private, so there is no repo link. The domain is the link.
    links: [{ kind: 'live', label: 'givago.app', url: 'https://givago.app' }],
    coverImage: {
      url: 'https://cdn.emanuelmolla.dev/portfolio/86446960-eaec-4bc6-be0d-650f7e3c93a3-site.webp',
      alt: 'The givago.app landing page, with the Android app shown on a phone beside the heading Find something worth trying.',
      width: 1440,
      height: 900,
      blurDataURL:
        'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDABQODxIPDRQSEBIXFRQYHjIhHhwcHj0sLiQySUBMS0dARkVQWnNiUFVtVkVGZIhlbXd7gYKBTmCNl4x9lnN+gXz/2wBDARUXFx4aHjshITt8U0ZTfHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHz/wAARCAAIAAwDASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwDqiXO/oFHTjmnx9D9aKKBH/9k=',
      caption: null,
    },
    gallery: [
      {
        url: 'https://cdn.emanuelmolla.dev/portfolio/ecb96f14-9181-42db-9733-3068a180a7e4-app-explore.webp',
        alt: 'The Explore tab: a scrolling feed of ideas with category chips and a filters button.',
        width: 450,
        height: 974,
        blurDataURL:
          'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDABQODxIPDRQSEBIXFRQYHjIhHhwcHj0sLiQySUBMS0dARkVQWnNiUFVtVkVGZIhlbXd7gYKBTmCNl4x9lnN+gXz/2wBDARUXFx4aHjshITt8U0ZTfHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHz/wAARCAAaAAwDASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwDqPPjjJUsBj1IFBjWY79zr2wCP8KeSin5iPxAqQEEcdKLhYjIX+IL+VSAKBwKVR87fhTl+6KSA/9k=',
        caption: 'Explore, reading the catalogue cached on the phone.',
      },
      {
        url: 'https://cdn.emanuelmolla.dev/portfolio/3238db7e-5191-4487-9858-831118154248-app-experience.webp',
        alt: 'An idea screen showing the full version, a smaller version, and numbered steps.',
        width: 450,
        height: 974,
        blurDataURL:
          'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDABQODxIPDRQSEBIXFRQYHjIhHhwcHj0sLiQySUBMS0dARkVQWnNiUFVtVkVGZIhlbXd7gYKBTmCNl4x9lnN+gXz/2wBDARUXFx4aHjshITt8U0ZTfHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHz/wAARCAAaAAwDASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwDqd5HQDHSkRhICWRcg45FPCf7TD8aeAQPWmIjUPk46fWpADjnNcPOT9om5P3m/nV/SyTbvyfv/ANBT5SeY/9k=',
        caption: 'Every idea carries a smaller version with its own steps, time and cost.',
      },
      {
        url: 'https://cdn.emanuelmolla.dev/portfolio/240aed41-f7ec-49a9-98d5-7cb965bb858a-app-my-year.webp',
        alt: 'The My Year tab with Up for it and Tried tabs over a list of accepted ideas.',
        width: 450,
        height: 974,
        blurDataURL:
          'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDABQODxIPDRQSEBIXFRQYHjIhHhwcHj0sLiQySUBMS0dARkVQWnNiUFVtVkVGZIhlbXd7gYKBTmCNl4x9lnN+gXz/2wBDARUXFx4aHjshITt8U0ZTfHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHz/wAARCAAaAAwDASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwDq1ypA4wemBSSW4dsl2HsMY/lTiCWXjj61ITSQMbS04dTSRjCDFMD/2Q==',
        caption: 'My Year: what you are up for, and what you tried.',
      },
      {
        url: 'https://cdn.emanuelmolla.dev/portfolio/fbe65236-d870-4302-bdca-0fe96323b004-app-reflection.webp',
        alt: 'A sheet asking how it went, with Did it, Tried part of it, a date and a reflection field.',
        width: 450,
        height: 974,
        blurDataURL:
          'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDABQODxIPDRQSEBIXFRQYHjIhHhwcHj0sLiQySUBMS0dARkVQWnNiUFVtVkVGZIhlbXd7gYKBTmCNl4x9lnN+gXz/2wBDARUXFx4aHjshITt8U0ZTfHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHz/wAARCAAaAAwDASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwCuMg4/pQ0eTnJH0rVGg3B/5axfmf8ACnHQLr+/D+Z/woA6BUAOdgz608dK5OaGIzSfu0+8f4R61csIoxC2EUfN2HsKfLYnmuf/2Q==',
        caption: 'Marking an idea done. The reflection is optional and stays on the device.',
      },
      {
        url: 'https://cdn.emanuelmolla.dev/portfolio/91f3736a-fb2a-43df-ae10-42fda760ecd7-app-profile.webp',
        alt: 'The profile screen showing a guest account, totals, preferences and an erase history action.',
        width: 450,
        height: 974,
        blurDataURL:
          'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDABQODxIPDRQSEBIXFRQYHjIhHhwcHj0sLiQySUBMS0dARkVQWnNiUFVtVkVGZIhlbXd7gYKBTmCNl4x9lnN+gXz/2wBDARUXFx4aHjshITt8U0ZTfHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHz/wAARCAAaAAwDASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwDq4FkCkOVJz/CMDHanmME8qCfpSr1wTx9aUgUANAxS5pKKAP/Z',
        caption: 'The guest account is saved on the device and not backed up. Sign-in is not built yet.',
      },
    ],
    mediaRefs: [],
    relatedPostRef: null,
    details: {
      kind: 'software',
      stack: [
        'Flutter',
        'Dart',
        'TypeScript',
        'Express',
        'PostgreSQL',
        'SQLite',
        'OpenAPI',
        'Railway',
        'Cloudflare Pages',
      ],
      architectureNotes:
        'An Express API in TypeScript over PostgreSQL, with migrations, integration tests and an OpenAPI contract. The app caches the catalogue in SQLite and revalidates it with an ETag, so it works offline and an unchanged catalogue costs a 304.',
      repoUrl: null,
      liveUrl: 'https://givago.app',
    },
    seo: { title: null, description: null, ogImage: null, canonicalUrl: null, noindex: false },
  },
  {
    slug: 'devnest',
    previousSlugs: [],
    kind: 'software',
    title: 'DevNest',
    summary:
      'Sprint-based project management with task tracking, notes and goals. Uses the Gemini API to generate sprint tasks and feature plans.',
    body: '',
    bodyFormat: 'markdown',
    problem: null,
    outcome: null,
    role: 'Solo Developer',
    isGroup: false,
    teamSize: null,
    startDate: new Date('2025-07-01'),
    endDate: null,
    datePrecision: 'month',
    circa: false,
    dateOverride: null,
    lifecycle: 'active',
    status: 'published',
    publishedAt: new Date('2025-07-01'),
    featuredOrder: 4,
    techRefs: [T('express'), T('mongodb'), T('react'), T('nodejs')],
    tags: ['side-project'],
    links: [
      { kind: 'repo', label: 'Repository', url: 'https://github.com/emanuelmolla/DevNest' },
      { kind: 'live', label: 'Live', url: 'https://devnest.molla.dev' },
    ],
    coverImage: {
      url: 'https://cdn.emanuelmolla.dev/portfolio/b78b181e-7ee4-4137-b325-89a8e3d31a55-devnestlanding-falgbg.png',
      alt: 'The DevNest landing page, with the heading Your Dev Productivity Sanctuary.',
      // Real pixel dimensions, read from the file rather than assumed.
      width: 1479,
      height: 998,
      blurDataURL: null,
      caption: null,
    },
    mediaRefs: [],
    relatedPostRef: null,
    details: {
      kind: 'software',
      stack: ['React', 'Express', 'MongoDB', 'Gemini API', 'JWT', 'Auth0', 'Node.js', 'Tailwind CSS'],
      architectureNotes: null,
      repoUrl: 'https://github.com/emanuelmolla/DevNest',
      liveUrl: 'https://devnest.molla.dev',
    },
    seo: { title: null, description: null, ogImage: null, canonicalUrl: null, noindex: false },
  },
  {
    slug: 'scholiast',
    previousSlugs: [],
    kind: 'software',
    title: 'Scholiast',
    summary:
      'A student productivity platform with flashcards, resource management and weekly goal tracking. I built the backend.',
    body: '',
    bodyFormat: 'markdown',
    problem: null,
    outcome: null,
    role: 'Backend Developer',
    isGroup: true,
    teamSize: null,
    startDate: new Date('2025-05-01'),
    endDate: null,
    datePrecision: 'month',
    circa: false,
    dateOverride: null,
    lifecycle: 'shipped',
    status: 'published',
    publishedAt: new Date('2025-05-01'),
    featuredOrder: 5,
    techRefs: [T('nodejs'), T('express'), T('mongodb'), T('react')],
    tags: ['team-project'],
    links: [
      { kind: 'repo', label: 'Repository', url: 'https://github.com/emanuelmolla/Scholiast' },
      { kind: 'demo', label: 'Demo video', url: 'https://youtu.be/aUjmIdcZkuk' },
    ],
    coverImage: {
      url: 'https://cdn.emanuelmolla.dev/portfolio/98f06976-b87d-46f7-9bea-1360ed680962-scholiast-fqni1l.png',
      alt: 'The Scholiast study dashboard showing flashcards and weekly goals.',
      // Real pixel dimensions, read from the file rather than assumed.
      width: 1826,
      height: 1198,
      blurDataURL: null,
      caption: null,
    },
    mediaRefs: [],
    relatedPostRef: null,
    details: {
      kind: 'software',
      stack: ['React', 'Express', 'Node.js', 'MongoDB', 'Auth0', 'Gemini API', 'Tailwind CSS'],
      architectureNotes: null,
      repoUrl: 'https://github.com/emanuelmolla/Scholiast',
      // The hosted demo is gone. A dead Live button is worse than no button.
      liveUrl: null,
    },
    seo: { title: null, description: null, ogImage: null, canonicalUrl: null, noindex: false },
  },
  {
    slug: 'bookpinion-api',
    previousSlugs: [],
    kind: 'software',
    title: 'BookPinion API',
    summary:
      'A REST API for managing book reviews. Advanced book search, review storage, and role-based access control.',
    body: '',
    bodyFormat: 'markdown',
    problem: null,
    outcome: null,
    role: 'Solo Developer',
    isGroup: false,
    teamSize: null,
    startDate: new Date('2025-06-01'),
    endDate: null,
    datePrecision: 'month',
    circa: false,
    dateOverride: null,
    lifecycle: 'shipped',
    status: 'published',
    publishedAt: new Date('2025-06-01'),
    featuredOrder: 6,
    techRefs: [T('nodejs'), T('express'), T('mongodb')],
    tags: ['api'],
    links: [
      { kind: 'repo', label: 'Repository', url: 'https://github.com/emanuelmolla/BookPinion-API' },
    ],
    coverImage: {
      url: 'https://cdn.emanuelmolla.dev/portfolio/5650d5e8-bd23-492b-8b5b-0a61b0825908-bookpinion-o5ojtv.png',
      alt: 'The BookPinion API documentation page listing the review endpoints.',
      // Real pixel dimensions, read from the file rather than assumed.
      width: 1826,
      height: 1198,
      blurDataURL: null,
      caption: null,
    },
    mediaRefs: [],
    relatedPostRef: null,
    details: {
      kind: 'software',
      stack: ['Node.js', 'Express', 'MongoDB', 'JWT', 'Mongoose'],
      architectureNotes: null,
      repoUrl: 'https://github.com/emanuelmolla/BookPinion-API',
      // The free Render instance is no longer serving. Link removed, not relabelled.
      liveUrl: null,
    },
    seo: { title: null, description: null, ogImage: null, canonicalUrl: null, noindex: false },
  },
  {
    slug: 'portfolio',
    previousSlugs: [],
    kind: 'software',
    title: 'This site',
    summary:
      'A server-rendered portfolio with a content model that any number of themes can render. The desktop theme here is the previous version of this site, rebuilt.',
    body: [
      "The site you are reading. Until December 2026 it was a client-only React SPA, so crawlers and link-preview bots received an empty div with nothing to index. Rebuilding it on Next.js was mostly about fixing that.",
      "",
      "## One content model, several themes",
      "",
      "Themes here are not stylesheets. Each one declares which content kinds it renders, and a route falls back to the canonical theme when a theme omits a kind, so every URL stays alive whichever theme is active. It is the WordPress template-hierarchy idea on a personal site: a theme differentiates by what it provides, and its omissions fall through.",
      "",
      "The choice is a cookie read on the server, so the HTML arrives already themed instead of flickering into place after hydration. A crawler sends no cookie and deterministically gets the default.",
      "",
      "## Underneath",
      "",
      "Postgres with Drizzle, where the table definitions generate both the TypeScript types and the zod validators, so a field is declared once rather than once per layer. Images are in Cloudflare R2 behind a custom domain, with dimensions and blur placeholders computed at upload so nothing is ever typed by hand. Admin sign-in is Google against an allow-list, with no password stored anywhere.",
    ].join('\n'),
    bodyFormat: 'markdown',
    problem:
      'The previous version was a client-only SPA, so there was no server-rendered content for crawlers, link previews or AI readers to see.',
    outcome: 'Server-rendered on every route, with content editable from an admin rather than by changing code.',
    role: 'Designer & Developer',
    isGroup: false,
    teamSize: null,
    startDate: new Date('2025-06-25'),
    endDate: null,
    datePrecision: 'day',
    circa: false,
    dateOverride: null,
    lifecycle: 'active',
    status: 'published',
    publishedAt: new Date('2025-06-25'),
    featuredOrder: 7,
    techRefs: [T('nextjs'), T('typescript'), T('postgresql'), T('tailwind')],
    tags: ['side-project'],
    links: [
      { kind: 'repo', label: 'Repository', url: 'https://github.com/emanuelmolla/Portfolio' },
      { kind: 'live', label: 'Live', url: 'https://emanuelmolla.dev' },
    ],
    coverImage: {
      url: 'https://cdn.emanuelmolla.dev/portfolio/f52ae6f2-b0b1-4fb5-b820-fccdbb26aaf5-desktop.webp',
      alt: 'This site in its desktop theme: a mountain wallpaper with folder icons, sticky notes and a dock along the bottom.',
      width: 1440,
      height: 900,
      blurDataURL:
        'data:image/jpeg;base64,/9j/2wBDABQODxIPDRQSEBIXFRQYHjIhHhwcHj0sLiQySUBMS0dARkVQWnNiUFVtVkVGZIhlbXd7gYKBTmCNl4x9lnN+gXz/2wBDARUXFx4aHjshITt8U0ZTfHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHz/wAARCAAKABADASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAwT/xAAdEAABBAIDAAAAAAAAAAAAAAABAAIEIRETAxIx/8QAFAEBAAAAAAAAAAAAAAAAAAAAA//EABURAQEAAAAAAAAAAAAAAAAAAAEA/9oADAMBAAIRAxEAPwA97SaCVsjjxjranigF1hM8DZ4lSEb/2Q==',
      caption: null,
    },
    gallery: [
      {
        url: 'https://cdn.emanuelmolla.dev/portfolio/6465d661-afc7-4c79-aee0-0c6ce37fbce6-minimal.webp',
        alt: 'The same page in the minimal theme, set in plain type on white.',
        width: 1440,
        height: 900,
        blurDataURL:
          'data:image/jpeg;base64,/9j/2wBDABQODxIPDRQSEBIXFRQYHjIhHhwcHj0sLiQySUBMS0dARkVQWnNiUFVtVkVGZIhlbXd7gYKBTmCNl4x9lnN+gXz/2wBDARUXFx4aHjshITt8U0ZTfHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHz/wAARCAAKABADASIAAhEBAxEB/8QAFwAAAwEAAAAAAAAAAAAAAAAAAAECBv/EABkQAQEAAwEAAAAAAAAAAAAAAAEAAhEhQf/EABUBAQEAAAAAAAAAAAAAAAAAAAAB/8QAFBEBAAAAAAAAAAAAAAAAAAAAAP/aAAwDAQACEQMRAD8A1qLlWGjsezaD/9k=',
        caption: 'The default. Everything else is opt-in.',
      },
      {
        url: 'https://cdn.emanuelmolla.dev/portfolio/410c1a4a-5554-4c67-a6e3-bff3a630a7bf-clubroom.webp',
        alt: 'The clubroom theme, with a playable chess board beside the introduction.',
        width: 1440,
        height: 900,
        blurDataURL:
          'data:image/jpeg;base64,/9j/2wBDABQODxIPDRQSEBIXFRQYHjIhHhwcHj0sLiQySUBMS0dARkVQWnNiUFVtVkVGZIhlbXd7gYKBTmCNl4x9lnN+gXz/2wBDARUXFx4aHjshITt8U0ZTfHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHx8fHz/wAARCAAKABADASIAAhEBAxEB/8QAFgABAQEAAAAAAAAAAAAAAAAABQQG/8QAHBABAAIBBQAAAAAAAAAAAAAAAQACAwQSMTRB/8QAFQEBAQAAAAAAAAAAAAAAAAAAAgP/xAAVEQEBAAAAAAAAAAAAAAAAAAAAAf/aAAwDAQACEQMRAD8A0r7IK5Q1W0Ig8MNp22TKP//Z',
        caption: 'The board replays the Opera Game of 1858, and can be played against.',
      },
    ],
    mediaRefs: [],
    relatedPostRef: null,
    details: {
      kind: 'software',
      stack: ['Next.js', 'TypeScript', 'Postgres (Neon)', 'Drizzle', 'Tailwind CSS', 'Cloudflare R2'],
      architectureNotes:
        'Four themes render one content model. A theme declares the content kinds it renders and omissions fall back to the canonical theme, so no URL dies when a theme skips a kind. Drizzle table definitions generate the types and the validators, so each field is declared once.',
      repoUrl: 'https://github.com/emanuelmolla/Portfolio',
      liveUrl: 'https://emanuelmolla.dev',
    },
    seo: { title: null, description: null, ogImage: null, canonicalUrl: null, noindex: false },
  },
] as unknown as Work[]

export const seedExperience: Experience[] = [
  {
    slug: 'caracal',
    section: 'work',
    sortMode: 'date-desc',
    org: 'Caracal',
    role: 'Software Developer',
    location: null,
    // One entry, not three. The arrangement changed (part-time, then full-time
    // through the co-op term, then part-time again) but the employer and the
    // work did not. Splitting a continuous run into three rows makes a long
    // tenure read as three short jobs, which is strictly worse.
    employmentType: 'Part-time, full-time during co-op',
    url: null,
    startDate: new Date('2025-11-01'),
    endDate: null,
    current: true,
    summary: null,
    highlights: [],
    techRefs: [],
    links: [],
    order: 1,
    status: 'published',
  },
  {
    slug: 'bcit-cst',
    section: 'education',
    sortMode: 'date-desc',
    org: 'British Columbia Institute of Technology',
    role: 'Computer Systems Technology',
    location: 'Burnaby, BC',
    employmentType: null,
    url: 'https://www.bcit.ca',
    // January 2025, confirmed from his own post "Starting My Journey at BCIT".
    startDate: new Date('2025-01-01'),
    endDate: null,
    current: true,
    summary: null,
    highlights: [],
    techRefs: [],
    links: [],
    order: 2,
    status: 'published',
  },
  {
    slug: 'bahir-dar-university',
    section: 'education',
    sortMode: 'date-desc',
    org: 'Bahir Dar University',
    /**
     * The programme, not a euphemism. This read "Studied in Ethiopia", which is
     * vague enough to sound like something being avoided, and it hid a real
     * three years of a computing degree.
     *
     * The summary exists for exactly one reason: naming the degree without it
     * would let a reader assume it was completed. It states the fact and stops
     * there. Why he left is nobody's business and reads as an excuse on a page
     * where none was asked for.
     */
    role: 'BSc Information Systems',
    location: 'Bahir Dar, Ethiopia',
    employmentType: null,
    url: null,
    startDate: new Date('2021-07-01'),
    endDate: new Date('2023-07-01'),
    current: false,
    summary: 'Completed 3 of the 4 years.',
    highlights: [],
    techRefs: [T('cpp')],
    links: [],
    order: 4,
    status: 'published',
  },
] as unknown as Experience[]

/**
 * Empty for now. /about, /work, /blog and /contact are core content kinds with
 * their own routes, so they are not Page rows. This collection is for the
 * genuinely arbitrary ones (/uses, /colophon, /now) which are added from the
 * admin without a deploy. That is the whole point of the collection existing.
 */
export const seedPages: Page[] = []

/**
 * Real posts, pulled from the live v1 API (api.emanuelmolla.dev/blogs/public)
 * on 2026-08-31. Bodies were `content: [String]` arrays of paragraphs; joining
 * with blank lines makes each a markdown paragraph, which is lossless for what
 * v1 could represent. Inline JSX anchors were converted to markdown links.
 *
 * Nothing here is written by anyone but Emanuel.
 */
export const seedPosts: Post[] = [
  {
    slug: "devnest",
    previousSlugs: [],
    title: "DevNest: My 6-Week Journey Building a Sprint Planner",
    excerpt: "Over 6 weeks and 4 iterations, I built DevNest, a sprint-based project management app designed for developers.",
    body: "Over 6 weeks and 4 iterations, I built **DevNest**, a sprint-based project management app designed for developers. What started as a simple task manager grew into a tool with **JWT/Auth0 authentication,** Markdown notes, and **Gemini API** integration for auto-generating sprint tasks and feature goals.\n\nThis project taught me to think more like an engineer, making system design decisions, structuring a database that could scale, and balancing frontend vs backend responsibilities. Just as importantly, I learned to accept user feedback and turn it into real improvements, which made DevNest better after each iteration.\n\nA big thank-you to everyone who tested and shared feedback, you helped shape this project into something I\u2019m proud of.\n\n\ud83d\udc49 Try it live: [https://devnest.molla.dev](https://devnest.molla.dev)",
    bodyFormat: 'markdown',
    coverImage: {
      url: 'https://cdn.emanuelmolla.dev/portfolio/101a7708-685e-4f93-bf61-311baf11d65a-landing-hhto35.png',
      alt: "DevNest: My 6-Week Journey Building a Sprint Planner",
      // Real pixel dimensions, read from the file. v1 stored a bare URL
      // with no dimensions and the migration assumed 1200x630, which none
      // of these are: a wrong ratio causes exactly the layout shift the
      // required width/height exists to prevent.
      width: 1477,
      height: 793,
      blurDataURL: null,
      caption: null,
    },
    tags: [],
    status: 'published',
    publishedAt: new Date('2025-08-13T07:33:21.466Z'),
    readingMinutes: 1,
    featuredOrder: 1,
    relatedWorkRef: null,
    canonicalUrl: null,
    stats: { views: 49, likes: 27 },
    seo: { title: null, description: null, ogImage: null, canonicalUrl: null, noindex: false },
  },
  {
    slug: "scholiast-bcit-award",
    previousSlugs: [],
    title: "Scholiast: Winning at Innovation and Teamwork",
    excerpt: "June 30th was a huge day for our team, our project Scholiast officially made it into the BCIT spotlight.",
    body: "June 30th was a huge day for our team, our project *Scholiast* officially made it into the BCIT spotlight.\n\nWe were awarded **Most Innovative** and **Best Teamwork** out of all the student projects this term. Competing against some really talented teams, winning 2 out of 3 award categories was surreal.\n\nScholiast is a productivity-focused learning assistant. It transforms raw study materials into quizzes, flashcards, and structured summaries using active recall and spaced repetition. We built it from the ground up with React on the frontend and Express on the backend.\n\nPersonally, I focused heavily on the backend: designing RESTful API routes, managing database logic, and ensuring smooth communication between the client and server. It was my first time owning an entire backend module in a real group setting.\n\nWhat made this project so memorable wasn\u2019t just the tech, it was the team. Everyone pushed their limits, communicated well, and stayed committed till the last sprint. We weren\u2019t just coding, we were building something real together.\n\nScholiast taught me a lot about what it takes to work in a high-performing team, and I\u2019ll carry those lessons into every future project I touch.\n\nProject Demo: [https://youtu.be/aUjmIdcZkuk ](https://youtu.be/aUjmIdcZkuk)",
    bodyFormat: 'markdown',
    coverImage: {
      url: 'https://cdn.emanuelmolla.dev/portfolio/24c060ab-2e42-46db-bf5f-cde450e04432-bcit-news-mc0xee.png',
      alt: "Scholiast: Winning at Innovation and Teamwork",
      // Real pixel dimensions, read from the file. v1 stored a bare URL
      // with no dimensions and the migration assumed 1200x630, which none
      // of these are: a wrong ratio causes exactly the layout shift the
      // required width/height exists to prevent.
      width: 1648,
      height: 709,
      blurDataURL: null,
      caption: null,
    },
    tags: [],
    status: 'published',
    publishedAt: new Date('2025-06-30T20:19:02.936Z'),
    readingMinutes: 1,
    featuredOrder: 2,
    relatedWorkRef: null,
    canonicalUrl: null,
    stats: { views: 110, likes: 64 },
    seo: { title: null, description: null, ogImage: null, canonicalUrl: null, noindex: false },
  },
  {
    slug: "starting-my-journey-at-bcit-where-learning-gets-real",
    previousSlugs: [],
    title: "Starting My Journey at BCIT: Where Learning Gets Real",
    excerpt: "In January 2025, I began the Computer Systems Technology program at BCIT, and it\u2019s already been a game-changer.",
    body: "In January 2025, I began the Computer Systems Technology program at BCIT, and it\u2019s already been a game-changer.\n\nAfter years of theory and self-taught projects, I wanted something more practical. BCIT delivered. From day one, it\u2019s been about building real projects, working in teams, and solving problems that feel like actual industry work.\n\nThe program is fast-paced and intense, but that\u2019s what I love about it. Every deadline, bug, and group project is helping me grow into the developer I want to become.\n\nWhat really stands out is how the instructors focus on why things work, not just how to use them. You\u2019re expected to think deeply and take ownership of your learning, and that\u2019s exactly what I was looking for.\n\nThis is just the beginning, but I\u2019m already confident: I\u2019m in the right place.",
    bodyFormat: 'markdown',
    coverImage: {
      url: 'https://cdn.emanuelmolla.dev/portfolio/b953a261-fadd-4baa-a652-41cbc404c32f-bcit-blog-ywskd4.png',
      alt: "Starting My Journey at BCIT: Where Learning Gets Real",
      // Real pixel dimensions, read from the file. v1 stored a bare URL
      // with no dimensions and the migration assumed 1200x630, which none
      // of these are: a wrong ratio causes exactly the layout shift the
      // required width/height exists to prevent.
      width: 1949,
      height: 805,
      blurDataURL: null,
      caption: null,
    },
    tags: [],
    status: 'published',
    publishedAt: new Date('2025-02-11T19:57:18.859Z'),
    readingMinutes: 1,
    featuredOrder: null,
    relatedWorkRef: null,
    canonicalUrl: null,
    stats: { views: 66, likes: 46 },
    seo: { title: null, description: null, ogImage: null, canonicalUrl: null, noindex: false },
  },
] as unknown as Post[]
