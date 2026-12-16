'use client'

import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useUpload, type UploadedImage } from './useUpload'

/**
 * The one place an image enters this app.
 *
 * Three ways in, because they are the three ways a screenshot actually exists
 * when you want to put it on the site: a file you just saved (drop it), something
 * on the clipboard from a screenshot shortcut or another tab (paste it), or a
 * file you have to go and find (click). All three land in the same handler, so
 * there is one upload path and one set of progress rows.
 *
 * PASTE needs a word. A paste event goes to the focused element, and nobody
 * focuses a dropzone before hitting Cmd+V, so a zone that only listened to its
 * own element would silently never fire. This listens on the window and claims
 * the event when the pointer is over the zone or focus is inside it. Hover as a
 * qualifier is unusual, but it matches what the gesture means: you are pointing
 * at where you want the thing to go.
 *
 * The zone is a <button>, not a div with handlers. Keyboard activation, focus
 * ring and the implicit "this is clickable" all come free, and the alternative is
 * reimplementing them worse.
 */

export function ImageDrop({
  onUploaded,
  multiple = false,
  label,
  hint,
  compact = false,
  children,
}: {
  onUploaded: (images: UploadedImage[]) => void
  multiple?: boolean
  label: string
  hint?: ReactNode
  /** A single-line bar instead of a drop panel, for a field that already has a preview. */
  compact?: boolean
  /** Rendered inside the zone, below the label: a preview, usually. */
  children?: ReactNode
}) {
  const { upload, tasks, busy, error, dismiss } = useUpload()
  const picker = useRef<HTMLInputElement>(null)
  const zone = useRef<HTMLDivElement>(null)
  const hovering = useRef(false)
  const [dragging, setDragging] = useState(false)

  /** dragenter and dragleave fire for every child element, so nesting is counted. */
  const depth = useRef(0)

  const take = async (files: FileList | File[] | null) => {
    if (!files) return
    const images = await upload(multiple ? files : Array.from(files).slice(0, 1))
    if (images.length) onUploaded(images)
  }

  useEffect(() => {
    const onPaste = (event: ClipboardEvent) => {
      const el = zone.current
      if (!el) return

      const focused = el.contains(document.activeElement)
      if (!hovering.current && !focused) return

      const files = Array.from(event.clipboardData?.files ?? []).filter((f) =>
        f.type.startsWith('image/')
      )
      if (files.length === 0) return

      // Only once there is definitely an image: calling this on every paste
      // would swallow ordinary text pasting into a field inside the zone.
      event.preventDefault()
      void take(files)
    }

    window.addEventListener('paste', onPaste)
    return () => window.removeEventListener('paste', onPaste)
    // take() closes over `upload` and `onUploaded`, both of which are stable
    // enough that re-registering on every render would only add churn.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [multiple])

  const dropProps = {
    onDragEnter: (event: React.DragEvent) => {
      event.preventDefault()
      depth.current += 1
      setDragging(true)
    },
    onDragOver: (event: React.DragEvent) => {
      // Without this the browser navigates to the dropped file, which loses the
      // form. It is the single most load-bearing preventDefault in the admin.
      event.preventDefault()
      event.dataTransfer.dropEffect = 'copy'
    },
    onDragLeave: () => {
      depth.current -= 1
      if (depth.current <= 0) {
        depth.current = 0
        setDragging(false)
      }
    },
    onDrop: (event: React.DragEvent) => {
      event.preventDefault()
      depth.current = 0
      setDragging(false)
      void take(event.dataTransfer.files)
    },
    onMouseEnter: () => {
      hovering.current = true
    },
    onMouseLeave: () => {
      hovering.current = false
    },
  }

  const frame = dragging
    ? 'border-[var(--a-accent)] bg-[var(--a-accent-soft)]'
    : 'border-[var(--a-line-strong)] bg-[var(--a-panel-2)]'

  return (
    <div ref={zone} {...dropProps} className="grid gap-2">
      <input
        ref={picker}
        type="file"
        accept="image/*"
        multiple={multiple}
        className="hidden"
        onChange={(event) => {
          void take(event.target.files)
          // Cleared so choosing the same file twice in a row still fires change.
          event.target.value = ''
        }}
      />

      <button
        type="button"
        onClick={() => picker.current?.click()}
        disabled={busy}
        className={`w-full rounded border border-dashed px-3 text-left transition-colors ${frame} ${
          compact ? 'py-2' : 'py-5'
        } ${busy ? 'opacity-60' : 'hover:border-[var(--a-accent)]'}`}
      >
        <span className="block text-[13px] font-medium">{busy ? 'Uploading' : label}</span>
        <span className="a-hint mt-0.5 block">
          {hint ?? (
            <>
              Drop {multiple ? 'images' : 'an image'} here, paste from the clipboard, or click to
              choose.
            </>
          )}
        </span>
      </button>

      {children}

      {tasks.length > 0 && (
        <ul className="grid gap-1">
          {tasks.map((task) => (
            <li key={task.id} className="rounded border border-[var(--a-line)] px-2.5 py-1.5">
              <div className="flex items-baseline justify-between gap-3">
                <span className="a-mono truncate text-[11px]">{task.name}</span>
                <span className="a-hint a-mono shrink-0 text-[11px]">
                  {task.state === 'failed' ? 'failed' : `${task.percent}%`}
                </span>
              </div>
              {task.state === 'failed' ? (
                <p className="a-error mt-1">{task.error}</p>
              ) : (
                <div
                  role="progressbar"
                  aria-valuenow={task.percent}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label={`Uploading ${task.name}`}
                  className="mt-1.5 h-0.5 overflow-hidden rounded bg-[var(--a-line)]"
                >
                  <div
                    className="h-full bg-[var(--a-accent)] transition-[width] duration-150"
                    style={{ width: `${task.percent}%` }}
                  />
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      {error && (
        <p className="a-error flex items-start justify-between gap-3">
          <span>{error}</span>
          <button type="button" onClick={dismiss} className="a-btn a-btn-sm a-btn-ghost shrink-0">
            Dismiss
          </button>
        </p>
      )}
    </div>
  )
}
