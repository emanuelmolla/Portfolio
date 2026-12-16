import { getExperience, getPosts, getProfile, getWork } from '@/lib/content'
import { ThemedPage, resolveHome } from '@/components/ThemedPage'
import { personJsonLd } from '@/lib/jsonld'
import { JsonLd } from '@/components/JsonLd'

/** Regenerate hourly as a floor; admin saves revalidate by tag immediately. */
export const revalidate = 3600

export default async function HomePage() {
  // Featured only on both. Adding a project or a post no longer changes the
  // home page: it appears on /work or /blog, and reaches the home page only by
  // being given a featuredOrder in the CMS.
  const [profile, work, posts, experience, Home] = await Promise.all([
    getProfile(),
    getWork({ featured: true, limit: 4 }),
    getPosts({ featured: true, limit: 3 }),
    getExperience({}),
    resolveHome(),
  ])

  return (
    <ThemedPage path="/">
      {/* The Person node lives here as well as on /about. The home page is what
          a search for the name actually lands on, and leaving the entity only on
          a subpage means the ranking URL carries no identity markup. Same @id,
          so this is one entity described twice, not two people. */}
      <JsonLd data={personJsonLd(profile)} />
      <Home profile={profile} work={work} posts={posts} experience={experience} />
    </ThemedPage>
  )
}
