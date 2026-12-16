import { test } from 'node:test'
import assert from 'node:assert/strict'
import { renderToStaticMarkup } from 'react-dom/server'

/**
 * A smoke test for the controls that were rewritten.
 *
 * It is not a replacement for using them: a drop target that rejects drops, or a
 * drag handle that does not drag, will look perfect here. What it does catch is
 * the class of mistake that takes the whole admin down rather than one control —
 * a bad import, a hook called in the wrong place, a prop destructured off
 * undefined. Those cost nothing to find here and a confusing blank screen to find
 * in the browser.
 *
 * It renders the initial state only, which is all renderToStaticMarkup can do.
 * Nothing here asserts on markup beyond the text that proves the right branch
 * ran, because asserting on class names would be a test of the stylesheet.
 */

import { TechPicker } from '../components/admin/TechPicker'
import { GalleryRows } from '../components/admin/GalleryRows'
import { ImageFields } from '../components/admin/ImageFields'
import { LinkRows } from '../components/admin/LinkRows'
import { InterestRows } from '../components/admin/InterestRows'
import { SectionRows } from '../components/admin/SectionRows'

const noErrors = () => undefined

const TECH = [
  { _id: 'a', name: 'PostgreSQL', category: 'Database' },
  { _id: 'b', name: 'Next.js', category: 'Framework' },
  { _id: 'c', name: 'TypeScript', category: 'Language' },
]

test('the tech picker renders selections in the order it was given', () => {
  const html = renderToStaticMarkup(
    <TechPicker options={TECH} defaultValue={['c', 'a']} />
  )

  assert.match(html, /2 selected, in order/)
  // Order is the contract: TypeScript was listed first, so it stays first.
  assert.ok(html.indexOf('TypeScript') < html.indexOf('PostgreSQL'))
  // And every selected id posts under the field name.
  assert.match(html, /name="techRefs" value="c"/)
  assert.match(html, /name="techRefs" value="a"/)
})

test('the tech picker drops an id that no longer resolves', () => {
  // The join cascades on delete now, so this should not happen. If it does, a
  // chip with no name is worse than no chip: it cannot be identified, so it
  // cannot be deliberately removed.
  const html = renderToStaticMarkup(<TechPicker options={TECH} defaultValue={['a', 'gone']} />)

  assert.match(html, /1 selected, in order/)
  assert.doesNotMatch(html, /value="gone"/)
})

test('the tech picker says what to do when there is no tech at all', () => {
  const html = renderToStaticMarkup(<TechPicker options={[]} />)
  assert.match(html, /Add them under Tech first/)
})

test('gallery rows post dimensions as hidden fields, not inputs to fill in', () => {
  const html = renderToStaticMarkup(
    <GalleryRows
      defaultValue={[
        {
          url: 'https://res.cloudinary.com/x/image/upload/v1/a.png',
          alt: 'The dashboard',
          width: 1280,
          height: 720,
          caption: null,
          blurDataURL: 'data:image/jpeg;base64,abc=',
        },
      ]}
    />
  )

  assert.match(html, /type="hidden" name="gallery.width" value="1280"/)
  assert.match(html, /type="hidden" name="gallery.height" value="720"/)
  assert.match(html, /type="hidden" name="gallery.blurDataURL"/)
  assert.match(html, /1280×720/)
  assert.match(html, /blur ready/)
})

test('an empty gallery invites a drop rather than reporting a void', () => {
  const html = renderToStaticMarkup(<GalleryRows />)
  assert.match(html, /Drop several at once/)
  assert.match(html, /cover image alone/)
})

test('the cover image field asks for alt text and nothing numeric', () => {
  const html = renderToStaticMarkup(
    <ImageFields
      prefix="coverImage"
      value={{ url: '/shot.png', alt: 'A shot', width: 800, height: 600, caption: null }}
      err={noErrors}
    />
  )

  assert.match(html, /type="hidden" name="coverImage.width" value="800"/)
  assert.match(html, /name="coverImage.alt"/)
  assert.match(html, /800 by 600/)
  assert.match(html, /no blur placeholder/)
  // The only visible number input would be a question with one right answer.
  assert.doesNotMatch(html, /type="number"/)
})

test('field errors reach the control that caused them', () => {
  const html = renderToStaticMarkup(
    <ImageFields
      prefix="coverImage"
      value={null}
      err={(name) => (name === 'coverImage.alt' ? 'Describe the image.' : undefined)}
    />
  )

  assert.match(html, /Describe the image\./)
})

test('the other row controls render empty and populated', () => {
  const links = renderToStaticMarkup(
    <LinkRows kinds={['repo', 'live']} defaultValue={[{ kind: 'repo', label: '', url: 'https://x' }]} />
  )
  assert.match(links, /name="link.url"/)
  assert.match(renderToStaticMarkup(<LinkRows kinds={['repo']} />), /No links\./)

  const interests = renderToStaticMarkup(
    <InterestRows defaultValue={[{ name: 'Chess', note: null, url: null }]} />
  )
  assert.match(interests, /name="interest.name"/)
  assert.match(renderToStaticMarkup(<InterestRows />), /hidden entirely/)

  const sections = renderToStaticMarkup(
    <SectionRows defaultValue={[{ heading: 'Editor', body: 'Neovim' }]} />
  )
  assert.match(sections, /name="section.heading"/)
  assert.match(renderToStaticMarkup(<SectionRows />), /just its body/)
})
