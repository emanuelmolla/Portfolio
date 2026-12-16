'use client'

import { useState } from 'react'
import { ImageDrop } from './ImageDrop'

/**
 * One image: the file, what it shows, and its intrinsic size.
 *
 * Width and height are required by the media schema because next/image cannot
 * reserve the box without them, and the layout shift that follows is a Core Web
 * Vitals signal working directly against the ranking this rebuild is for.
 *
 * THEY ARE NEVER TYPED. They used to be two number inputs with a Measure button,
 * which is a question with exactly one correct answer being asked of someone who
 * has to go and look it up. Now they arrive with the upload, or are read off a
 * pasted URL by the browser, and travel as hidden inputs. A number with only one
 * right value is not a decision and should not be a field.
 *
 * Upload is the primary path. Pasting a URL still works for an image that already
 * lives somewhere, and that path measures in the browser: loading the URL into an
 * Image and reading naturalWidth is exact, needs no round trip, and is unaffected
 * by CORS because nothing here touches a canvas. What it cannot produce is a blur
 * placeholder, which needs the bytes. That is one more reason uploading is better.
 */

export interface ImageValue {
  url: string
  alt: string
  width: number
  height: number
  caption: string | null
  blurDataURL?: string | null
}

export function ImageFields({
  prefix,
  legendHint,
  value,
  err,
}: {
  /** Field name prefix: 'coverImage' or 'avatar'. */
  prefix: string
  legendHint?: string
  value: ImageValue | null
  err: (name: string) => string | undefined
}) {
  const [url, setUrl] = useState(value?.url ?? '')
  const [width, setWidth] = useState(value?.width ?? 0)
  const [height, setHeight] = useState(value?.height ?? 0)
  const [blur, setBlur] = useState(value?.blurDataURL ?? '')
  const [status, setStatus] = useState<string | null>(null)

  /** Read the pixel size off a URL that was typed. Uploads already know theirs. */
  const measure = (src: string) => {
    const target = src.trim()
    if (!target) return

    setStatus('Reading the image')
    const img = new window.Image()
    img.onload = () => {
      setWidth(img.naturalWidth)
      setHeight(img.naturalHeight)
      setStatus(`${img.naturalWidth} by ${img.naturalHeight}`)
    }
    img.onerror = () => setStatus('That URL did not load as an image.')
    img.src = target
  }

  const clear = () => {
    setUrl('')
    setWidth(0)
    setHeight(0)
    setBlur('')
    setStatus(null)
  }

  const sized = width > 0 && height > 0

  return (
    <>
      {legendHint && <p className="a-hint -mt-1">{legendHint}</p>}

      {/* The size and the placeholder are data, not questions. They post as
          hidden fields, so the server contract is exactly what it was. */}
      <input type="hidden" name={`${prefix}.url`} value={url} />
      <input type="hidden" name={`${prefix}.width`} value={width || ''} />
      <input type="hidden" name={`${prefix}.height`} value={height || ''} />
      <input type="hidden" name={`${prefix}.blurDataURL`} value={blur} />

      <ImageDrop
        label={url ? 'Replace this image' : 'Add an image'}
        compact={Boolean(url)}
        onUploaded={([image]) => {
          if (!image) return
          setUrl(image.url)
          setWidth(image.width)
          setHeight(image.height)
          setBlur(image.blurDataURL ?? '')
          setStatus(`${image.width} by ${image.height}`)
        }}
      >
        {url.trim() && (
          <figure className="rounded border border-[var(--a-line)] bg-[var(--a-panel-2)] p-3">
            {/* A plain img, not next/image. This is an arbitrary URL being looked
                at inside an admin screen; routing it through the optimiser would
                mean a remote-pattern allow-list entry for every host ever pasted
                from, to optimise a preview only he will ever see. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={url}
              alt=""
              className="mx-auto max-h-48 w-auto rounded"
              onLoad={(event) => {
                const el = event.currentTarget
                if (!sized) {
                  setWidth(el.naturalWidth)
                  setHeight(el.naturalHeight)
                }
              }}
            />
            <figcaption className="a-hint a-mono mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <span>
                {sized ? `${width} by ${height}` : 'size unknown'}
                {blur ? ' · blur ready' : ' · no blur placeholder'}
              </span>
              <button type="button" onClick={clear} className="a-btn a-btn-sm a-btn-ghost">
                Remove
              </button>
            </figcaption>
          </figure>
        )}
      </ImageDrop>

      {err(`${prefix}.url`) && <p className="a-error">{err(`${prefix}.url`)}</p>}
      {err(`${prefix}.width`) && <p className="a-error">{err(`${prefix}.width`)}</p>}

      {status && (
        <p aria-live="polite" className="a-hint a-mono -mt-1">
          {status}
        </p>
      )}

      <div>
        <label className="a-label mb-1.5" htmlFor={`${prefix}.alt`}>
          Alt text
          {url && (
            <span aria-hidden className="ml-1 text-[var(--a-danger)]">
              *
            </span>
          )}
        </label>
        <input
          id={`${prefix}.alt`}
          name={`${prefix}.alt`}
          defaultValue={value?.alt ?? ''}
          autoComplete="off"
          className="a-input"
        />
        {err(`${prefix}.alt`) ? (
          <p className="a-error mt-1.5">{err(`${prefix}.alt`)}</p>
        ) : (
          <p className="a-hint mt-1.5">
            What the image shows, for someone who cannot see it. Not a caption, and not a repeat of
            the title.
          </p>
        )}
      </div>

      <div>
        <label className="a-label mb-1.5" htmlFor={`${prefix}.caption`}>
          Caption
        </label>
        <input
          id={`${prefix}.caption`}
          name={`${prefix}.caption`}
          defaultValue={value?.caption ?? ''}
          autoComplete="off"
          placeholder="Optional, shown under the image"
          className="a-input"
        />
      </div>

      {/* Behind a disclosure, because it is the path for images already hosted
          somewhere else, and that is now the exception rather than the norm. */}
      <details>
        <summary className="a-hint cursor-pointer select-none">Use a URL instead</summary>
        <div className="mt-2 flex items-center gap-2">
          <input
            value={url}
            onChange={(event) => setUrl(event.target.value)}
            onBlur={(event) => measure(event.target.value)}
            placeholder="https://, or /me.jpg for a file in public/"
            autoComplete="off"
            aria-label="Image URL"
            className="a-input a-mono"
          />
          <button
            type="button"
            onClick={() => measure(url)}
            disabled={!url.trim()}
            className="a-btn a-btn-sm shrink-0"
          >
            Read size
          </button>
        </div>
        <p className="a-hint mt-1.5">
          An uploaded image gets a blurred placeholder. A pasted URL cannot, because making one
          needs the file itself.
        </p>
      </details>
    </>
  )
}
