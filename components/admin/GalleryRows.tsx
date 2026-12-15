'use client'

import { useState } from 'react'
import { ImageDrop } from './ImageDrop'
import {
  EmptyRows,
  ROW_CLASS,
  RowControls,
  RowsHeader,
  moveItem,
  nextKey,
  useDragReorder,
  withKeys,
  type Keyed,
} from './RowList'

/**
 * A project's screenshots.
 *
 * Parallel-array contract, same as every other row control: every row renders
 * every input, blank ones included, or the columns come apart on read.
 *
 * What is NOT an input any more: width, height and the blur placeholder. They
 * arrive with the upload and ride along as hidden fields. A gallery that asks for
 * four numbers per screenshot is a gallery that never gets filled in, which is
 * exactly what happened to this one.
 *
 * Adding is a drop, a paste or a click, and it takes several files at once,
 * because adding screenshots to a project is naturally a handful at a time.
 */

export interface GalleryItem {
  url: string
  alt: string
  width: number
  height: number
  caption: string | null
  blurDataURL?: string | null
}

type Row = GalleryItem & Keyed

export function GalleryRows({
  name = 'gallery',
  defaultValue = [],
}: {
  name?: string
  defaultValue?: readonly GalleryItem[]
}) {
  const [rows, setRows] = useState<Row[]>(() => withKeys(defaultValue))

  const move = (from: number, to: number) => setRows((current) => moveItem(current, from, to))
  const { rowProps, handleProps } = useDragReorder(move)

  const patch = (key: number, next: Partial<GalleryItem>) =>
    setRows((current) => current.map((row) => (row.key === key ? { ...row, ...next } : row)))

  return (
    <div>
      <RowsHeader
        label="Screenshots"
        hint="Extra images beyond the cover, in the order they are shown. The cover leads the sequence, so do not repeat it here."
      >
        <button
          type="button"
          className="a-btn a-btn-sm"
          onClick={() =>
            setRows((current) => [
              ...current,
              {
                key: nextKey(),
                url: '',
                alt: '',
                width: 0,
                height: 0,
                caption: '' as string | null,
                blurDataURL: null,
              },
            ])
          }
        >
          Add by URL
        </button>
      </RowsHeader>

      <div className="mb-2">
        <ImageDrop
          multiple
          label="Add screenshots"
          hint="Drop several at once, paste from the clipboard, or click to choose. Sizes and placeholders come with them."
          onUploaded={(images) =>
            setRows((current) => [
              ...current,
              ...images.map((image) => ({
                key: nextKey(),
                url: image.url,
                alt: '',
                width: image.width,
                height: image.height,
                caption: '' as string | null,
                blurDataURL: image.blurDataURL,
              })),
            ])
          }
        />
      </div>

      {rows.length === 0 ? (
        <EmptyRows>No extra screenshots. The project shows its cover image alone.</EmptyRows>
      ) : (
        <ul className="grid gap-2">
          {rows.map((row, index) => (
            <li key={row.key} {...rowProps(index)} className={ROW_CLASS}>
              <input type="hidden" name={`${name}.url`} value={row.url} />
              <input type="hidden" name={`${name}.width`} value={row.width || ''} />
              <input type="hidden" name={`${name}.height`} value={row.height || ''} />
              <input type="hidden" name={`${name}.blurDataURL`} value={row.blurDataURL ?? ''} />

              <div className="flex items-start gap-2">
                {row.url.trim() ? (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={row.url}
                    alt=""
                    className="h-14 w-20 shrink-0 rounded border border-[var(--a-line)] object-cover"
                    onLoad={(event) => {
                      const el = event.currentTarget
                      if (!row.width || !row.height) {
                        patch(row.key, { width: el.naturalWidth, height: el.naturalHeight })
                      }
                    }}
                  />
                ) : (
                  <div className="h-14 w-20 shrink-0 rounded border border-dashed border-[var(--a-line-strong)]" />
                )}

                <div className="grid min-w-0 flex-1 gap-2">
                  <div className="grid gap-2 sm:grid-cols-2">
                    <input
                      name={`${name}.alt`}
                      value={row.alt}
                      onChange={(event) => patch(row.key, { alt: event.target.value })}
                      placeholder="Alt text: what the shot shows"
                      aria-label="Alt text"
                      className="a-input"
                    />
                    <input
                      name={`${name}.caption`}
                      value={row.caption ?? ''}
                      onChange={(event) => patch(row.key, { caption: event.target.value })}
                      placeholder="Caption (optional)"
                      aria-label="Caption"
                      className="a-input"
                    />
                  </div>

                  <p className="a-hint a-mono flex flex-wrap gap-x-3 text-[11px]">
                    <span>
                      {row.width && row.height ? `${row.width}×${row.height}` : 'size unknown'}
                    </span>
                    <span>{row.blurDataURL ? 'blur ready' : 'no blur placeholder'}</span>
                  </p>

                  {/* The URL field appears only for a row that has no file yet,
                      which is the Add-by-URL path. An uploaded row has nothing
                      useful to say here and the input is one more thing to skip
                      past with the keyboard. */}
                  {!row.url.trim() && (
                    <input
                      value={row.url}
                      onChange={(event) => patch(row.key, { url: event.target.value })}
                      placeholder="https://, for an image already hosted somewhere"
                      aria-label="Screenshot URL"
                      className="a-input a-mono"
                    />
                  )}
                </div>

                <RowControls
                  index={index}
                  count={rows.length}
                  noun="screenshot"
                  onMove={move}
                  onRemove={() => setRows((c) => c.filter((r) => r.key !== row.key))}
                  handleProps={handleProps}
                />
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
