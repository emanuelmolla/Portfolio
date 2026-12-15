'use client'

import { useState, type ReactNode } from 'react'

/**
 * The shared parts of every repeatable-row control.
 *
 * Four of them exist (links, gallery, sections, interests) and each had its own
 * copy of the same splice, the same pair of arrow buttons and the same empty
 * state. Three copies is where a bug fixed in one stops being fixed in the
 * others, so the move logic and the controls live here and the row components
 * keep only the inputs that differ.
 *
 * ORDER IS ROW POSITION, never a number to type. Every one of these posts as
 * parallel arrays read with FormData.getAll(), which preserves document order, so
 * the list IS the ordering control and an `order` column would be a second
 * opinion about the same thing.
 *
 * Two ways to reorder, deliberately. Drag is what a pointer reaches for and is
 * fast for moving something several places; the arrow buttons are what works from
 * the keyboard, on a touch screen, and when the list is taller than the window.
 * Drag alone would be a control he cannot use one-handed on a phone.
 */

export interface Keyed {
  key: number
}

let counter = 0

/** Row identity for React. Not an index: splicing renumbers indexes. */
export function nextKey(): number {
  counter += 1
  return counter
}

export function withKeys<T>(items: readonly T[]): (T & Keyed)[] {
  return items.map((item) => ({ ...item, key: nextKey() }))
}

/** Move one item and return a new array. Out-of-range moves are no-ops. */
export function moveItem<T>(list: readonly T[], from: number, to: number): T[] {
  if (from === to || from < 0 || from >= list.length || to < 0 || to >= list.length) {
    return list as T[]
  }
  const next = [...list]
  const [item] = next.splice(from, 1)
  next.splice(to, 0, item)
  return next
}

/**
 * HTML5 drag and drop, which is the right tool here for one reason: it is the
 * only reorder that needs no library and no pointer-event bookkeeping. The cost
 * is that it does not work on touch, which the arrow buttons cover.
 */
export function useDragReorder(move: (from: number, to: number) => void) {
  const [from, setFrom] = useState<number | null>(null)
  const [over, setOver] = useState<number | null>(null)

  const reset = () => {
    setFrom(null)
    setOver(null)
  }

  /** Spread onto the row element. */
  const rowProps = (index: number) => ({
    onDragOver: (event: React.DragEvent) => {
      if (from === null) return
      // The drop only lands if the dragover is cancelled. Without this the row
      // rejects the drag and the browser animates it back.
      event.preventDefault()
      event.dataTransfer.dropEffect = 'move'
      if (over !== index) setOver(index)
    },
    onDrop: (event: React.DragEvent) => {
      if (from === null) return
      event.preventDefault()
      move(from, index)
      reset()
    },
    'data-dragging': from === index ? '' : undefined,
    'data-over': over === index && from !== index ? '' : undefined,
  })

  /**
   * Spread onto the handle, not the row. Making the whole row draggable means a
   * drag that starts in a text input selects nothing and moves the row instead,
   * which is maddening when you are trying to select a URL.
   */
  const handleProps = (index: number) => ({
    draggable: true,
    onDragStart: (event: React.DragEvent) => {
      setFrom(index)
      event.dataTransfer.effectAllowed = 'move'
      // Firefox will not start a drag at all unless some data is set.
      event.dataTransfer.setData('text/plain', String(index))
    },
    onDragEnd: reset,
  })

  return { rowProps, handleProps, draggingIndex: from, overIndex: over }
}

/** The class a draggable row wears, so all four look and highlight the same. */
export const ROW_CLASS =
  'rounded border border-[var(--a-line)] bg-[var(--a-panel-2)] p-2 transition-colors data-[dragging]:opacity-40 data-[over]:border-[var(--a-accent)]'

export function RowsHeader({
  label,
  hint,
  children,
}: {
  label: string
  hint?: ReactNode
  /** The add buttons. */
  children?: ReactNode
}) {
  return (
    <>
      <div className="mb-1.5 flex items-baseline justify-between gap-3">
        <span className="a-label">{label}</span>
        {children && <span className="flex items-center gap-2">{children}</span>}
      </div>
      {hint && <p className="a-hint mb-2">{hint}</p>}
    </>
  )
}

export function EmptyRows({ children }: { children: ReactNode }) {
  return (
    <p className="a-hint rounded border border-dashed border-[var(--a-line-strong)] px-3 py-4">
      {children}
    </p>
  )
}

/**
 * Grab handle, move up, move down, remove. One component so the hit targets and
 * the labels are identical everywhere, including the screen-reader labels, which
 * is where four hand-written copies drift first.
 */
export function RowControls({
  index,
  count,
  noun,
  onMove,
  onRemove,
  handleProps,
}: {
  index: number
  count: number
  /** Singular, lower case: 'link', 'screenshot'. Used in the button labels. */
  noun: string
  onMove: (from: number, to: number) => void
  onRemove: () => void
  handleProps: (index: number) => Record<string, unknown>
}) {
  return (
    <div className="flex shrink-0 items-start gap-1">
      <span
        {...handleProps(index)}
        aria-hidden
        title={`Drag to reorder. ${index + 1} of ${count}.`}
        className="a-hint cursor-grab px-1 py-1 text-[13px] leading-none select-none active:cursor-grabbing"
      >
        {'⠿'}
      </span>
      <button
        type="button"
        onClick={() => onMove(index, index - 1)}
        disabled={index === 0}
        aria-label={`Move ${noun} up`}
        className="a-btn a-btn-sm a-btn-ghost"
      >
        {'↑'}
      </button>
      <button
        type="button"
        onClick={() => onMove(index, index + 1)}
        disabled={index === count - 1}
        aria-label={`Move ${noun} down`}
        className="a-btn a-btn-sm a-btn-ghost"
      >
        {'↓'}
      </button>
      <button
        type="button"
        onClick={onRemove}
        aria-label={`Remove ${noun}`}
        className="a-btn a-btn-sm a-btn-ghost"
      >
        {'×'}
      </button>
    </div>
  )
}
