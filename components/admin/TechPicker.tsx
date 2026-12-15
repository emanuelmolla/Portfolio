'use client'

import { useMemo, useState } from 'react'
import { moveItem, useDragReorder } from './RowList'

/**
 * The ordered many-to-many between a project and the tech it uses.
 *
 * It replaces a native <select multiple>, which was the right call when the join
 * was an unordered array of ids: no JavaScript, free keyboard behaviour, and
 * getAll() read it directly. The join table now carries a `position` column, so
 * order is real data and a native multi-select cannot express it — it reports
 * selections in DOM order, which is whatever order the options happen to be
 * rendered in, not the order they were picked.
 *
 * So: two lists. The left one is the answer, in order, and the right one is
 * everything else. Posting is a hidden input per selected row, in order, read by
 * `many()` with getAll(), which preserves document order. Position is the row's
 * index on save; nothing here asks for a number.
 *
 * Also gone: tolerating a ref that resolves to nothing. Deleting a tech row used
 * to leave a dangling id behind, so the read layer filtered unresolvable ones out
 * on every read. The join's `on delete cascade` means that cannot happen now, and
 * the filter went with it.
 */

export interface TechOption {
  _id: string
  name: string
  category: string
}

export function TechPicker({
  name = 'techRefs',
  options,
  defaultValue = [],
  error,
}: {
  name?: string
  options: readonly TechOption[]
  defaultValue?: readonly string[]
  error?: string
}) {
  const byId = useMemo(() => new Map(options.map((option) => [option._id, option])), [options])

  // Only ids that resolve. A stale id would otherwise render as a blank chip
  // that cannot be identified and therefore cannot be deliberately removed.
  const [picked, setPicked] = useState<string[]>(() => defaultValue.filter((id) => byId.has(id)))
  const [query, setQuery] = useState('')

  const move = (from: number, to: number) => setPicked((current) => moveItem(current, from, to))
  const { rowProps, handleProps } = useDragReorder(move)

  const chosen = new Set(picked)
  const needle = query.trim().toLowerCase()

  const available = options.filter((option) => {
    if (chosen.has(option._id)) return false
    if (!needle) return true
    return (
      option.name.toLowerCase().includes(needle) || option.category.toLowerCase().includes(needle)
    )
  })

  /** Grouped, because scanning two dozen flat names for "the database one" is work. */
  const groups = useMemo(() => {
    const out = new Map<string, TechOption[]>()
    for (const option of available) {
      const list = out.get(option.category)
      if (list) list.push(option)
      else out.set(option.category, [option])
    }
    return [...out.entries()]
  }, [available])

  return (
    <div>
      <div className="mb-1.5 flex items-baseline justify-between gap-3">
        <span className="a-label">Technologies</span>
        <span className="a-hint a-mono text-[11px]">
          {picked.length === 0 ? 'none' : `${picked.length} selected, in order`}
        </span>
      </div>

      {options.length === 0 ? (
        <p className="a-hint rounded border border-dashed border-[var(--a-line-strong)] px-3 py-4">
          No tech records yet. Add them under Tech first, then they appear here.
        </p>
      ) : (
        <div className="grid gap-3 lg:grid-cols-2">
          <div>
            <p className="a-hint mb-1.5">
              Shown on the project in this order, so the first two or three are the ones a reader
              takes away. Drag a handle or use the arrows.
            </p>

            {picked.length === 0 ? (
              <p className="a-hint rounded border border-dashed border-[var(--a-line-strong)] px-3 py-4">
                Nothing picked. Choose from the list beside this one.
              </p>
            ) : (
              <ol className="grid gap-1">
                {picked.map((id, index) => {
                  const option = byId.get(id)
                  if (!option) return null

                  return (
                    <li
                      key={id}
                      {...rowProps(index)}
                      className="flex items-center gap-2 rounded border border-[var(--a-line)] bg-[var(--a-panel-2)] px-2 py-1.5 transition-colors data-[dragging]:opacity-40 data-[over]:border-[var(--a-accent)]"
                    >
                      <input type="hidden" name={name} value={id} />

                      <span
                        {...handleProps(index)}
                        aria-hidden
                        title={`Drag to reorder. ${index + 1} of ${picked.length}.`}
                        className="a-hint cursor-grab px-0.5 text-[13px] leading-none select-none active:cursor-grabbing"
                      >
                        {'⠿'}
                      </span>
                      <span className="a-hint a-mono w-5 shrink-0 text-right text-[11px]">
                        {index + 1}
                      </span>
                      <span className="min-w-0 flex-1 truncate text-[13px]">{option.name}</span>
                      <span className="a-hint shrink-0 text-[11px]">{option.category}</span>

                      <span className="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          onClick={() => move(index, index - 1)}
                          disabled={index === 0}
                          aria-label={`Move ${option.name} up`}
                          className="a-btn a-btn-sm a-btn-ghost"
                        >
                          {'↑'}
                        </button>
                        <button
                          type="button"
                          onClick={() => move(index, index + 1)}
                          disabled={index === picked.length - 1}
                          aria-label={`Move ${option.name} down`}
                          className="a-btn a-btn-sm a-btn-ghost"
                        >
                          {'↓'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setPicked((c) => c.filter((item) => item !== id))}
                          aria-label={`Remove ${option.name}`}
                          className="a-btn a-btn-sm a-btn-ghost"
                        >
                          {'×'}
                        </button>
                      </span>
                    </li>
                  )
                })}
              </ol>
            )}
          </div>

          <div>
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Filter by name or category"
              aria-label="Filter technologies"
              // Enter in a lone text input submits the form, which here means
              // saving a half-filled project because you were narrowing a list.
              onKeyDown={(event) => {
                if (event.key === 'Enter') event.preventDefault()
              }}
              className="a-input mb-2"
            />

            <div className="max-h-72 overflow-y-auto rounded border border-[var(--a-line)] p-2">
              {groups.length === 0 ? (
                <p className="a-hint px-1 py-2">
                  {needle ? 'Nothing matches that.' : 'Everything is already picked.'}
                </p>
              ) : (
                groups.map(([category, items]) => (
                  <div key={category} className="mb-2 last:mb-0">
                    <p className="a-hint a-mono mb-1 text-[11px]">{category}</p>
                    <div className="flex flex-wrap gap-1">
                      {items.map((option) => (
                        <button
                          key={option._id}
                          type="button"
                          onClick={() => setPicked((current) => [...current, option._id])}
                          className="a-btn a-btn-sm"
                        >
                          {option.name}
                        </button>
                      ))}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {error && <p className="a-error mt-1.5">{error}</p>}
    </div>
  )
}
