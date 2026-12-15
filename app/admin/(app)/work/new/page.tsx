import { techOptions } from '@/lib/admin/read'
import { PageHeader } from '@/components/admin/page-parts'
import { NewWorkForm } from './NewWorkForm'

/**
 * A literal route segment, so it wins over [id] without any 'new' check.
 *
 * The [id] screen used to branch on id === 'new' and render the full editor with
 * a blank record. Splitting it means the create path can ask fewer questions than
 * the edit path, which is the whole point, and neither screen carries an if about
 * the other.
 */
export const dynamic = 'force-dynamic'

export default async function NewWorkPage() {
  const tech = await techOptions()

  return (
    <>
      <PageHeader
        title="New project"
        description="The short version. Everything not asked for here gets a sensible default and can be filled in after."
        back={{ href: '/admin/work', label: 'Work' }}
      />
      <NewWorkForm techOptions={tech} />
    </>
  )
}
