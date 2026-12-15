import { notFound } from 'next/navigation'
import {
  DATE_PRECISION,
  LIFECYCLE,
  LINK_KINDS,
  PUBLISH_STATUS,
  WORK_KINDS,
} from '@/lib/models'
import { postOptions, readWork, techOptions } from '@/lib/admin/read'
import { toDayInput } from '@/lib/admin/form'
import { PageHeader } from '@/components/admin/page-parts'
import { WorkForm, type WorkFormValues } from './WorkForm'

export const dynamic = 'force-dynamic'

export default async function EditWorkPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params

  // No 'new' branch: work/new is its own route with its own short form, and a
  // literal segment beats a dynamic one, so this only ever sees a real id.
  const [work, tech, posts] = await Promise.all([readWork(id), techOptions(), postOptions()])
  if (!work) notFound()

  const values: WorkFormValues = {
    _id: work._id,
    slug: work.slug,
    kind: work.kind,
    title: work.title,
    summary: work.summary,
    body: work.body ?? '',
    problem: work.problem,
    outcome: work.outcome,
    role: work.role,
    isGroup: work.isGroup,
    teamSize: work.teamSize,
    startDate: toDayInput(work.startDate),
    endDate: toDayInput(work.endDate),
    datePrecision: work.datePrecision,
    circa: work.circa,
    dateOverride: work.dateOverride,
    lifecycle: work.lifecycle,
    status: work.status,
    publishedAt: toDayInput(work.publishedAt),
    featuredOrder: work.featuredOrder,
    techRefs: (work.techRefs ?? []).map(String),
    tags: work.tags ?? [],
    links: (work.links ?? []).map((link) => ({
      kind: link.kind,
      label: link.label ?? '',
      url: link.url,
    })),
    relatedPostRef: work.relatedPostRef ? String(work.relatedPostRef) : null,
    coverImage: work.coverImage
      ? {
          url: work.coverImage.url,
          alt: work.coverImage.alt,
          width: work.coverImage.width,
          height: work.coverImage.height,
          caption: work.coverImage.caption,
          blurDataURL: work.coverImage.blurDataURL ?? null,
        }
      : null,
    gallery: (work.gallery ?? []).map((m) => ({
      url: m.url,
      alt: m.alt,
      width: m.width,
      height: m.height,
      caption: m.caption,
      blurDataURL: m.blurDataURL ?? null,
    })),
    details: (work.details as Record<string, unknown> | null) ?? null,
    seo: {
      title: work.seo?.title ?? null,
      description: work.seo?.description ?? null,
      canonicalUrl: work.seo?.canonicalUrl ?? null,
      noindex: work.seo?.noindex ?? false,
    },
  }

  return (
    <>
      <PageHeader title={work.title || 'Untitled'} back={{ href: '/admin/work', label: 'Work' }} />
      <WorkForm
        values={values}
        kinds={WORK_KINDS}
        lifecycles={LIFECYCLE}
        statuses={PUBLISH_STATUS}
        precisions={DATE_PRECISION}
        linkKinds={LINK_KINDS}
        techOptions={tech}
        postOptions={posts}
      />
    </>
  )
}
