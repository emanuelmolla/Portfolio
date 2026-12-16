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
 * Things he does that are not work, edited as rows.
 *
 * Same parallel-array contract as LinkRows: every row renders every input,
 * including blank ones, or the columns come apart on read.
 *
 * This exists because adding `interests` to the profile without an editor would
 * have been worse than not adding it at all. The save action parses the whole
 * profile and assigns the result, so a field the form does not submit comes back
 * from zod as its default and overwrites what was there. The first profile save
 * would have silently deleted them.
 */

export interface InterestItem {
  name: string
  note: string | null
  url: string | null
}

type Row = InterestItem & Keyed

export function InterestRows({
  name = 'interest',
  defaultValue = [],
}: {
  name?: string
  defaultValue?: readonly InterestItem[]
}) {
  const [rows, setRows] = useState<Row[]>(() => withKeys(defaultValue))

  const move = (from: number, to: number) => setRows((current) => moveItem(current, from, to))
  const { rowProps, handleProps } = useDragReorder(move)

  return (
    <div>
      <RowsHeader
        label="Outside work"
        hint="Shown on /about. The link is optional and makes the name clickable, which is the point of having one: a chess profile is something a reader can go and look at."
      >
        <button
          type="button"
          className="a-btn a-btn-sm"
          onClick={() =>
            setRows((current) => [...current, { key: nextKey(), name: '', note: '', url: '' }])
          }
        >
          Add
        </button>
      </RowsHeader>

      {rows.length === 0 ? (
        <EmptyRows>Nothing listed. The section is hidden entirely when this is empty.</EmptyRows>
      ) : (
        <ul className="grid gap-2">
          {rows.map((row, index) => (
            <li
              key={row.key}
              {...rowProps(index)}
              className={`${ROW_CLASS} grid gap-2 sm:grid-cols-[10rem_minmax(0,1fr)_auto]`}
            >
              <input
                name={`${name}.name`}
                defaultValue={row.name}
                placeholder="Chess"
                aria-label="Name"
                className="a-input"
              />
              <div className="grid gap-2">
                <input
                  name={`${name}.note`}
                  defaultValue={row.note ?? ''}
                  placeholder="One line. Optional."
                  aria-label="Note"
                  className="a-input"
                />
                <input
                  name={`${name}.url`}
                  defaultValue={row.url ?? ''}
                  placeholder="https://chess.com/member/… (optional)"
                  aria-label="Link"
                  className="a-input a-mono"
                />
              </div>
              <RowControls
                index={index}
                count={rows.length}
                noun="interest"
                onMove={move}
                onRemove={() => setRows((c) => c.filter((r) => r.key !== row.key))}
                handleProps={handleProps}
              />
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
