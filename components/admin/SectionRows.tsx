'use client'

import { useState } from 'react'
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
 * Repeatable heading-and-body sections for a page.
 *
 * The structured alternative to one markdown body, for pages where rows beat
 * prose. /uses is the case it exists for: a list of hardware, editor and
 * services reads as a set of labelled blocks, not as an essay.
 *
 * Same parallel-array naming as LinkRows, and `order` is row position rather
 * than a number to type.
 */

export interface SectionRow {
  heading: string
  body: string
}

type Row = SectionRow & Keyed

export function SectionRows({
  name = 'section',
  defaultValue = [],
}: {
  name?: string
  defaultValue?: readonly SectionRow[]
}) {
  const [rows, setRows] = useState<Row[]>(() => withKeys(defaultValue))

  const move = (from: number, to: number) => setRows((current) => moveItem(current, from, to))
  const { rowProps, handleProps } = useDragReorder(move)

  return (
    <div>
      <RowsHeader
        label="Sections"
        hint="Optional and separate from the body above. Use one or the other: a page with both renders the body and then the sections, which is rarely what anyone means."
      >
        <button
          type="button"
          className="a-btn a-btn-sm"
          onClick={() =>
            setRows((current) => [...current, { key: nextKey(), heading: '', body: '' }])
          }
        >
          Add section
        </button>
      </RowsHeader>

      {rows.length === 0 ? (
        <EmptyRows>No sections. This page is just its body.</EmptyRows>
      ) : (
        <ul className="grid gap-2">
          {rows.map((row, index) => (
            <li key={row.key} {...rowProps(index)} className={ROW_CLASS}>
              <div className="flex items-center gap-2">
                <input
                  name={`${name}.heading`}
                  defaultValue={row.heading}
                  placeholder="Heading"
                  aria-label="Section heading"
                  className="a-input"
                />
                <RowControls
                  index={index}
                  count={rows.length}
                  noun="section"
                  onMove={move}
                  onRemove={() => setRows((c) => c.filter((r) => r.key !== row.key))}
                  handleProps={handleProps}
                />
              </div>

              <textarea
                name={`${name}.body`}
                defaultValue={row.body}
                rows={3}
                placeholder="Markdown"
                aria-label="Section body"
                className="a-textarea a-code mt-2"
              />
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
