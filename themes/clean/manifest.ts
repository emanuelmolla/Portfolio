import type { ThemeManifest } from '@/lib/theme/contract'

/**
 * The default theme: a genuinely clean, modern site.
 *
 * This is the canonical theme. It owns the bare URLs, it is what Googlebot
 * receives (cookies are cleared between page loads for crawlers, so a stateless
 * client always gets the default), and it is the one theme that must render
 * every content kind.
 */
const manifest: ThemeManifest = {
  /**
   * `id` stays 'clean' while the display name is 'Minimal'. The id is the stable
   * key: it is what the theme cookie stores and what the registry and the drift
   * checks key on, so renaming it would silently reset the preference of anyone
   * already carrying that cookie. The name is the only part anyone reads.
   */
  id: 'clean',
  name: 'Minimal',
  version: '0.1.0',
  description: 'Minimal and typographic. The default.',

  renders: {
    profile: ['full'],
    page: ['full'],
    work: ['full', 'summary'],
    post: ['full', 'summary'],
    experience: ['full'],
    contact: ['full'],
  },
  omits: [],

  routes: {
    page: { pattern: '/:slug' },
    work: { pattern: '/projects/:slug', indexPattern: '/projects' },
    post: { pattern: '/blog/:slug', indexPattern: '/blog' },
    experience: { pattern: '/experience' },
    contact: { pattern: '/contact' },
    profile: { pattern: '/about' },
  },

  settings: {},

  canonical: true,
}

export default manifest
