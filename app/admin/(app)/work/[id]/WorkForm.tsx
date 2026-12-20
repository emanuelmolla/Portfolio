'use client'

import Link from 'next/link'
import { useState } from 'react'
import { FormShell } from '@/components/admin/FormShell'
import { MarkdownEditor } from '@/components/admin/MarkdownEditor'
import { SlugField } from '@/components/admin/SlugField'
import { DeleteButton } from '@/components/admin/DeleteButton'
import { ImageFields, type ImageValue } from '@/components/admin/ImageFields'
import { GalleryRows, type GalleryItem } from '@/components/admin/GalleryRows'
import { PreviewLink } from '@/components/admin/PreviewLink'
import { LinkRows, type LinkRow } from '@/components/admin/LinkRows'
import { TechPicker, type TechOption } from '@/components/admin/TechPicker'
import {
  Area,
  Check,
  Collapse,
  Fieldset,
  Num,
  Row,
  Select,
  Text,
  enumOptions,
} from '@/components/admin/fields'
import { SeoFieldset } from '../../posts/[id]/PostForm'
import { saveWork, deleteWork } from '../actions'

/**
 * The full project editor.
 *
 * It is ordered by how often a field is touched, not by how the table is laid
 * out. Title, summary, the two URLs, the images and the tech are what every
 * project needs; dates, publishing and SEO have defaults that are right most of
 * the time and sit in closed groups. A closed group still posts its inputs (see
 * Collapse), so this is about attention, not about what gets saved.
 *
 * KIND. The enum has five variants and every row in the database is `software`.
 * Rather than make the kind the second question on the screen, software is
 * assumed and the switch lives at the bottom behind a disclosure. The cost of
 * that choice is one extra click on the day he adds a photo essay; the benefit is
 * that the other hundred times, the form does not open by asking a question with
 * a foregone answer.
 */

export interface WorkFormValues {
  _id?: string
  slug: string
  kind: string
  title: string
  summary: string
  body: string
  problem: string | null
  outcome: string | null
  role: string | null
  isGroup: boolean
  teamSize: number | null
  startDate: string
  endDate: string
  datePrecision: string
  circa: boolean
  dateOverride: string | null
  lifecycle: string
  status: string
  publishedAt: string
  featuredOrder: number | null
  techRefs: string[]
  tags: string[]
  links: LinkRow[]
  relatedPostRef: string | null
  coverImage: ImageValue | null
  gallery: GalleryItem[]
  details: Record<string, unknown> | null
  seo: {
    title: string | null
    description: string | null
    canonicalUrl: string | null
    noindex: boolean
  }
}

export function WorkForm({
  values,
  kinds,
  lifecycles,
  statuses,
  precisions,
  linkKinds,
  techOptions,
  postOptions,
}: {
  values: WorkFormValues
  kinds: readonly string[]
  lifecycles: readonly string[]
  statuses: readonly string[]
  precisions: readonly string[]
  linkKinds: readonly string[]
  techOptions: TechOption[]
  postOptions: { _id: string; title: string }[]
}) {
  const isNew = !values._id

  // The only controlled field on the form. `details` is a discriminated union, so
  // which sub-fields exist depends on this value, and rendering all five sets at
  // once would offer inputs that are thrown away on save.
  const [kind, setKind] = useState(values.kind)

  const detail = (key: string): string =>
    values.details && values.details.kind === kind ? String(values.details[key] ?? '') : ''

  const detailList = (key: string): string => {
    if (!values.details || values.details.kind !== kind) return ''
    const value = values.details[key]
    return Array.isArray(value) ? value.join(', ') : ''
  }

  return (
    <FormShell
      action={saveWork}
      saveLabel={isNew ? 'Create project' : 'Save project'}
      aside={
        !isNew && (
          <>
            <PreviewLink to={`/projects/${values.slug}`} />
            {values.status === 'published' && (
              <Link href={`/projects/${values.slug}`} target="_blank" rel="noreferrer" className="a-btn">
                View live
              </Link>
            )}
            <DeleteButton action={deleteWork} id={values._id as string} />
          </>
        )
      }
    >
      {(err) => (
        <>
          <input type="hidden" name="id" value={values._id ?? ''} />

          <Fieldset legend="Project">
            <Text
              label="Title"
              name="title"
              required
              defaultValue={values.title}
              error={err('title')}
            />

            <SlugField
              sourceId="title"
              basePath="/projects"
              defaultValue={values.slug}
              original={values._id ? values.slug : null}
              error={err('slug')}
            />

            <Area
              label="Summary"
              name="summary"
              required
              rows={2}
              defaultValue={values.summary}
              error={err('summary')}
              hint="One or two sentences, card sized. What it is, for someone who has never heard of it."
            />
          </Fieldset>

          {kind === 'software' && (
            <Fieldset
              legend="Where it lives"
              hint="These two are what a reader clicks. A link that 404s is worse than no link, so leave one blank rather than pointing it at something dead."
            >
              <Row>
                <Text
                  label="Repository URL"
                  name="details.repoUrl"
                  type="url"
                  defaultValue={detail('repoUrl')}
                  hint="Blank for a private repository."
                />
                <Text
                  label="Live URL"
                  name="details.liveUrl"
                  type="url"
                  defaultValue={detail('liveUrl')}
                />
              </Row>
            </Fieldset>
          )}

          <Fieldset legend="Cover image">
            <ImageFields
              prefix="coverImage"
              value={values.coverImage}
              err={err}
              legendHint="The one image on the card and at the top of the page. Its size and blurred placeholder come with the upload."
            />
          </Fieldset>

          <Fieldset legend="Screenshots">
            <GalleryRows defaultValue={values.gallery} />
          </Fieldset>

          <Fieldset legend="Technologies">
            <TechPicker
              options={techOptions}
              defaultValue={values.techRefs}
              error={err('techRefs')}
            />
          </Fieldset>

          <Fieldset legend="Links">
            <LinkRows
              kinds={linkKinds}
              defaultValue={values.links}
              hint="Anything beyond the repository and the live site: a demo video, a write-up, a pull request worth reading."
            />
          </Fieldset>

          <Collapse
            legend="Problem and outcome"
            summary={values.problem || values.outcome ? 'written' : 'empty'}
            hint="Both optional, and both are the fields most portfolios skip. An empty outcome is fine; an invented number is not."
          >
            <Area
              label="Problem"
              name="problem"
              rows={3}
              defaultValue={values.problem}
              error={err('problem')}
              hint="What was actually wrong, before the project existed."
            />
            <Area
              label="Outcome"
              name="outcome"
              rows={3}
              defaultValue={values.outcome}
              error={err('outcome')}
              hint="What changed. Only what you can point at."
            />
          </Collapse>

          <Collapse
            legend="Case study"
            summary={values.body ? `${values.body.length} characters` : 'empty'}
            hint="The long version. Worth writing for the two or three projects that carry the portfolio, and not for the rest."
          >
            <MarkdownEditor
              name="body"
              label="Body"
              defaultValue={values.body}
              error={err('body')}
            />
          </Collapse>

          {kind === 'software' && (
            <Collapse
              legend="How it is built"
              summary={detailList('stack') || detail('architectureNotes') ? 'written' : 'empty'}
            >
              <Text
                label="Stack"
                name="details.stack"
                defaultValue={detailList('stack')}
                hint="Comma separated, free text. Separate from the tech records above, which are the ones that link across projects."
              />
              <Area
                label="Architecture notes"
                name="details.architectureNotes"
                rows={3}
                defaultValue={detail('architectureNotes')}
                hint="How it is put together and why. The part a repository link does not communicate."
              />
            </Collapse>
          )}

          <Collapse
            legend="Credit and dates"
            summary={[
              values.role || 'no role',
              values.startDate || 'no start date',
              values.lifecycle,
            ].join(' · ')}
          >
            <Row cols={3}>
              <Text label="Role" name="role" defaultValue={values.role} error={err('role')} />
              <Num
                label="Team size"
                name="teamSize"
                defaultValue={values.teamSize}
                error={err('teamSize')}
              />
              <Select
                label="Lifecycle"
                name="lifecycle"
                options={enumOptions(lifecycles)}
                defaultValue={values.lifecycle}
                error={err('lifecycle')}
                hint="The project's own state, not whether it is published."
              />
            </Row>

            <Check
              label="Group project"
              name="isGroup"
              defaultChecked={values.isGroup}
              hint="Saying so is better than being asked in an interview."
            />

            <Row cols={3}>
              <Text
                label="Start"
                name="startDate"
                type="date"
                mono
                defaultValue={values.startDate}
                error={err('startDate')}
              />
              <Text
                label="End"
                name="endDate"
                type="date"
                mono
                defaultValue={values.endDate}
                error={err('endDate')}
                hint="Empty means ongoing."
              />
              <Select
                label="Date precision"
                name="datePrecision"
                options={enumOptions(precisions)}
                defaultValue={values.datePrecision}
                error={err('datePrecision')}
                hint="How much of the date to show."
              />
            </Row>

            <Row>
              <Check
                label="Approximate"
                name="circa"
                defaultChecked={values.circa}
                hint="Renders as circa rather than an exact date."
              />
              <Text
                label="Date override"
                name="dateOverride"
                defaultValue={values.dateOverride}
                error={err('dateOverride')}
                hint="Replaces the formatted date entirely, for the odd case the fields cannot express."
              />
            </Row>
          </Collapse>

          <Collapse
            legend="Publishing"
            open={!isNew && values.status === 'draft'}
            summary={[
              values.status,
              values.featuredOrder === null ? 'not pinned' : `pinned ${values.featuredOrder}`,
              values.tags.length ? `${values.tags.length} tags` : 'no tags',
            ].join(' · ')}
          >
            <Row cols={3}>
              <Select
                label="Status"
                name="status"
                options={enumOptions(statuses)}
                defaultValue={values.status}
                error={err('status')}
              />
              <Text
                label="Published on"
                name="publishedAt"
                type="date"
                mono
                defaultValue={values.publishedAt}
                error={err('publishedAt')}
                hint="Filled in on first publish if left blank."
              />
              <Num
                label="Featured order"
                name="featuredOrder"
                defaultValue={values.featuredOrder}
                error={err('featuredOrder')}
                hint="A number pins it to the home page."
              />
            </Row>

            <Row>
              <Text
                label="Tags"
                name="tags"
                defaultValue={values.tags.join(', ')}
                error={err('tags')}
                hint="Comma separated."
              />
              <Select
                label="Case study post"
                name="relatedPostRef"
                includeBlank
                blankLabel="No write-up"
                options={postOptions.map((item) => ({ value: item._id, label: item.title }))}
                defaultValue={values.relatedPostRef}
                error={err('relatedPostRef')}
              />
            </Row>
          </Collapse>

          <SeoFieldset values={values.seo} err={err} />

          {/*
            The kind switch, last and closed.

            Everything on the portfolio is software. Opening with a five-way
            choice whose answer is the same every time is a question asked for the
            schema's benefit rather than the editor's, so it sits here, open only
            when the record is already something else.
          */}
          <Collapse
            legend="Not a software project"
            open={kind !== 'software'}
            summary={kind}
            hint="The kind decides which extra fields apply. Changing it discards the details belonging to the old kind, because only one shape is valid at a time."
          >
            <Select
              label="Kind"
              name="kind"
              options={enumOptions(kinds)}
              defaultValue={kind}
              onChange={setKind}
              error={err('kind')}
            />

            {kind === 'writing' && (
              <Row cols={3}>
                <Text label="Outlet" name="details.outlet" defaultValue={detail('outlet')} />
                <Text
                  label="Published in"
                  name="details.publishedIn"
                  defaultValue={detail('publishedIn')}
                />
                <Num
                  label="Word count"
                  name="details.wordCount"
                  defaultValue={detail('wordCount')}
                />
              </Row>
            )}

            {kind === 'photo' && (
              <Text
                label="Locations"
                name="details.locationsShot"
                defaultValue={detailList('locationsShot')}
                hint="Comma separated."
              />
            )}

            {kind === 'chess' && (
              <p className="a-hint">
                Game and event references need tables that do not exist yet. Nothing to fill in here
                until the chess theme is built.
              </p>
            )}

            {kind === 'other' && (
              <Text
                label="Medium"
                name="details.medium"
                defaultValue={detail('medium')}
                hint="Free text. A real medium reads like a sentence, not an enum."
              />
            )}
          </Collapse>
        </>
      )}
    </FormShell>
  )
}
