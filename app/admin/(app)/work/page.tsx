import Link from 'next/link'
import { listWork } from '@/lib/admin/read'
import { StatusBadge } from '@/components/admin/fields'
import { Empty, List, NewButton, PageHeader, formatDate } from '@/components/admin/page-parts'
import { toggleWorkStatus } from './actions'

export const dynamic = 'force-dynamic'

/**
 * What a project is still short of.
 *
 * Three things carry a project card, and all three are easy to intend to do
 * later and then not: a cover image, a screenshot or two, and the tech it was
 * built with. Stating it on the row is the difference between knowing that and
 * opening nine records to find out. Only the three are checked, because a list
 * that flags everything optional flags nothing.
 */
function missing(item: {
  coverImage: unknown
  gallery?: unknown[] | null
  techRefs?: unknown[] | null
}): string[] {
  const gaps: string[] = []
  if (!item.coverImage) gaps.push('cover')
  if (!item.gallery?.length) gaps.push('screenshots')
  if (!item.techRefs?.length) gaps.push('tech')
  return gaps
}

export default async function WorkPage() {
  const work = await listWork()

  return (
    <>
      <PageHeader
        title="Work"
        description="Projects at /work. New ones are software unless you say otherwise."
        action={<NewButton href="/admin/work/new" label="New project" />}
      />

      {work.length === 0 ? (
        <Empty>Nothing here yet. Add the two or three projects worth talking about first.</Empty>
      ) : (
        <List>
          {work.map((item) => {
            const gaps = missing(item)

            return (
              <li key={item._id} className="flex items-center gap-2 pr-3">
                <Link href={`/admin/work/${item._id}`} className="a-row min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="truncate text-[14px] font-medium">{item.title}</span>
                    <StatusBadge status={item.status} />
                    {item.featuredOrder !== null && (
                      <span className="a-badge a-badge-live">pinned {item.featuredOrder}</span>
                    )}
                  </div>
                  <div className="a-hint a-mono mt-1 flex flex-wrap gap-x-3 text-[11px]">
                    <span>/work/{item.slug}</span>
                    {item.kind !== 'software' && <span>{item.kind}</span>}
                    <span>{item.lifecycle}</span>
                    {item.startDate && <span>{formatDate(item.startDate)}</span>}
                    {gaps.length > 0 && (
                      <span className="text-[var(--a-warn)]">no {gaps.join(', ')}</span>
                    )}
                  </div>
                </Link>

                <form action={toggleWorkStatus} className="shrink-0">
                  <input type="hidden" name="id" value={item._id} />
                  <button type="submit" className="a-btn a-btn-sm">
                    {item.status === 'published' ? 'Unpublish' : 'Publish'}
                  </button>
                </form>
              </li>
            )
          })}
        </List>
      )}
    </>
  )
}
