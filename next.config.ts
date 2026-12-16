import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async redirects() {
    return [
      { source: '/projects', destination: '/work', permanent: true },
      { source: '/projects/:slug', destination: '/work/:slug', permanent: true },
    ]
  },
  images: {
    /**
     * Scoped to the one R2 bucket's public hostname, not a wildcard.
     * remotePatterns is an allow-list for the image optimiser, and the optimiser
     * will fetch and re-serve anything it matches; a wildcard host turns it into
     * an open proxy someone else can push traffic through.
     *
     * Cloudinary is gone: every image moved to R2 on 2026-12-16.
     */
    remotePatterns: process.env.R2_PUBLIC_BASE_URL
      ? [
          {
            protocol: 'https' as const,
            hostname: new URL(process.env.R2_PUBLIC_BASE_URL).hostname,
            pathname: '/portfolio/**',
          },
        ]
      : [],
  },

  experimental: {
    /**
     * Server actions cap request bodies at 1MB by default, which is the right
     * default and the wrong one for the single action that carries a file. The
     * resume upload validates its own limit at 5MB (lib/models/resume.ts); this
     * has to sit above that so an oversized file reaches the action and gets a
     * readable message instead of being rejected by the framework as a 413.
     */
    serverActions: { bodySizeLimit: '6mb' },
  },
};

export default nextConfig;
