'use client'

import { FormShell } from '@/components/admin/FormShell'
import { SlugField } from '@/components/admin/SlugField'
import { ImageFields } from '@/components/admin/ImageFields'
import { GalleryRows } from '@/components/admin/GalleryRows'
import { TechPicker, type TechOption } from '@/components/admin/TechPicker'
import { Area, Fieldset, Row, Text } from '@/components/admin/fields'
import { createWork } from '../actions'

/**
 * Adding a project: six questions, then it is on the site.
 *
 * This screen exists because the full editor is the wrong shape for the job. It
 * renders every column of a thirty-field table, including the ones for the four
 * work kinds that nothing on this site uses, and it leaves the new record a
 * draft, so publishing means finding a select several screens down and saving a
 * second time. Nothing about that is broken, and all of it is friction, and
 * friction is why the gallery on every existing project is empty.
 *
 * So the short form asks only for what cannot be defaulted or derived:
 *
 *   Title      the one thing only he knows
 *   Slug       derived from the title, editable because it is a URL forever
 *   Summary    the card text; a project with no summary renders as a blank card
 *   Repo, Live what a reader clicks, and both may legitimately be blank
 *   Images     drop or paste; sizes and placeholders ride along
 *   Tech       ordered, because the first three are what a reader takes away
 *
 * Everything else is decided in createWork and written down there. The full
 * editor is one redirect away for the day a project needs a case study.
 *
 * TWO SUBMIT BUTTONS, not a status field. "Publish now" and "Save as draft" are
 * the only two things anyone does at the end of this screen, and naming them is
 * shorter to read than a select whose two options mean the same thing.
 */
export function NewWorkForm({ techOptions }: { techOptions: TechOption[] }) {
  return (
    <FormShell action={createWork} saveLabel="Publish now" aside={<DraftButton />}>
      {(err) => (
        <>
          {/* Read by the action to tell the two buttons apart. The default is
              publish, matching the primary button; the draft button overrides it
              with its own formAction-less value attribute. */}
          <input type="hidden" name="intent" value="publish" id="intent" />

          <Fieldset legend="The project">
            <Text
              label="Title"
              name="title"
              required
              defaultValue=""
              error={err('title')}
              placeholder="Givago"
            />

            <SlugField sourceId="title" basePath="/projects" original={null} error={err('slug')} />

            <Area
              label="Summary"
              name="summary"
              required
              rows={2}
              defaultValue=""
              error={err('summary')}
              hint="One or two sentences, card sized. What it is, for someone who has never heard of it."
              placeholder="A Flutter app for Android with its own TypeScript API."
            />

            <Row>
              <Text
                label="Repository URL"
                name="details.repoUrl"
                type="url"
                defaultValue=""
                hint="Blank for a private repository."
              />
              <Text
                label="Live URL"
                name="details.liveUrl"
                type="url"
                defaultValue=""
                hint="Blank if there is nothing to visit."
              />
            </Row>
          </Fieldset>

          <Fieldset legend="Cover image">
            <ImageFields
              prefix="coverImage"
              value={null}
              err={err}
              legendHint="The one image on the card and at the top of the page. Optional, and the thing most worth doing while the project is fresh in mind."
            />
          </Fieldset>

          <Fieldset legend="Screenshots">
            <GalleryRows />
          </Fieldset>

          <Fieldset legend="Technologies">
            <TechPicker options={techOptions} error={err('techRefs')} />
          </Fieldset>

          <p className="a-hint max-w-prose">
            Dates, role, case study, tags and SEO are not asked for here. The project is created as
            a finished piece of software with no dates, and the full editor opens next if any of
            that needs filling in.
          </p>
        </>
      )}
    </FormShell>
  )
}

/**
 * The secondary way out.
 *
 * It rewrites the hidden intent field and then submits, rather than being a
 * second <button name="intent" value="draft">. Both work; this one keeps the
 * value in exactly one place, so there is no chance of the two buttons
 * disagreeing about what the field is called.
 */
function DraftButton() {
  return (
    <button
      type="submit"
      className="a-btn"
      onClick={() => {
        const field = document.getElementById('intent') as HTMLInputElement | null
        if (field) field.value = 'draft'
      }}
    >
      Save as draft
    </button>
  )
}
