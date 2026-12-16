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
 * Repeatable link rows.
 *
 * Inputs are named as PARALLEL ARRAYS ('link.kind', 'link.url', ...) and read
 * with FormData.getAll(), which preserves document order. The alternative,
 * indexed names like link[2].url, means renumbering every row after the one that
 * was removed, which is bookkeeping that exists only to be got wrong.
 *
 * The consequence: every row must render every input, including blank ones, or
 * the columns come apart. Which is also why `visible` is a select and not a
 * checkbox. An unchecked checkbox submits NOTHING, so one hidden row would shift
 * every following row's flag up by one. A select always submits a value.
 *
 * Reordering is drag or arrows, both from RowList, shared with the other three
 * row controls.
 */

export interface LinkRow {
  kind: string
  label: string
  url: string
  handle?: string
  visible?: boolean
}

type Row = LinkRow & Keyed

export function LinkRows({
  name = 'link',
  kinds,
  defaultValue = [],
  withHandle = false,
  hint,
}: {
  name?: string
  kinds: readonly string[]
  defaultValue?: readonly LinkRow[]
  /** Profile links carry a display handle and a visibility flag; work links do not. */
  withHandle?: boolean
  hint?: string
}) {
  const [rows, setRows] = useState<Row[]>(() => withKeys(defaultValue))

  const move = (from: number, to: number) => setRows((current) => moveItem(current, from, to))
  const { rowProps, handleProps } = useDragReorder(move)

  const add = () =>
    setRows((current) => [
      ...current,
      { key: nextKey(), kind: kinds[0] ?? 'other', label: '', url: '', handle: '', visible: true },
    ])

  return (
    <div>
      <RowsHeader label="Links" hint={hint}>
        <button type="button" onClick={add} className="a-btn a-btn-sm">
          Add link
        </button>
      </RowsHeader>

      {rows.length === 0 ? (
        <EmptyRows>No links.</EmptyRows>
      ) : (
        <ul className="grid gap-2">
          {rows.map((row, index) => (
            <li
              key={row.key}
              {...rowProps(index)}
              className={`${ROW_CLASS} grid gap-2 sm:grid-cols-[8rem_minmax(0,1fr)_auto]`}
            >
              <select
                name={`${name}.kind`}
                defaultValue={row.kind}
                aria-label="Link kind"
                className="a-select"
              >
                {kinds.map((kind) => (
                  <option key={kind} value={kind}>
                    {kind}
                  </option>
                ))}
              </select>

              <div className="grid gap-2">
                <input
                  name={`${name}.url`}
                  defaultValue={row.url}
                  placeholder="https://"
                  aria-label="URL"
                  autoComplete="off"
                  className="a-input a-mono"
                />

                <div className={`grid gap-2 ${withHandle ? 'sm:grid-cols-3' : ''}`}>
                  <input
                    name={`${name}.label`}
                    defaultValue={row.label}
                    placeholder="Label (optional)"
                    aria-label="Label"
                    autoComplete="off"
                    className="a-input"
                  />

                  {withHandle && (
                    <>
                      <input
                        name={`${name}.handle`}
                        defaultValue={row.handle ?? ''}
                        placeholder="Handle, e.g. @emanuel"
                        aria-label="Handle"
                        autoComplete="off"
                        className="a-input"
                      />
                      <select
                        name={`${name}.visible`}
                        defaultValue={row.visible === false ? 'no' : 'yes'}
                        aria-label="Shown on the site"
                        className="a-select"
                      >
                        <option value="yes">Shown</option>
                        <option value="no">Hidden</option>
                      </select>
                    </>
                  )}
                </div>
              </div>

              <RowControls
                index={index}
                count={rows.length}
                noun="link"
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
