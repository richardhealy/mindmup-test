'use client'

import { useEffect, useRef, useState } from 'react'
import { STYLES } from '@/lib/present/styles'
import { ChevronIcon, PlayIcon } from '@/components/ui/icons'

interface Props {
  /** Steps each style would produce for the current map, keyed by style id. */
  stepCounts: Map<string, number>
  simplify: boolean
  simplifyLabel: string | null
  onSimplifyChange: (value: boolean) => void
  onPresent: (styleId: string) => void
}

/**
 * Presenting is an action you take *from* a map, not a mode you commit to before
 * seeing it. So this lives in the map's toolbar: one button that says what it
 * does, and a menu that makes the choice of style — and its cost in steps —
 * legible before you commit.
 */
export function PresentMenu({
  stepCounts,
  simplify,
  simplifyLabel,
  onSimplifyChange,
  onPresent,
}: Props) {
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div ref={root} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="menu"
        className="flex items-center gap-2 rounded-lg bg-stone-900 px-3 py-2 text-sm font-medium text-white transition hover:bg-stone-700"
      >
        <PlayIcon />
        <span>Present</span>
        <ChevronIcon open={open} />
      </button>

      {open ? (
        <div
          role="menu"
          className="absolute right-0 z-10 mt-2 w-80 overflow-hidden rounded-xl bg-white shadow-xl ring-1 ring-black/5"
        >
          <ul>
            {STYLES.map((style) => (
              <li key={style.id}>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setOpen(false)
                    onPresent(style.id)
                  }}
                  className="w-full border-b border-stone-100 px-4 py-3 text-left transition hover:bg-stone-50"
                >
                  <span className="flex items-baseline justify-between gap-3">
                    <span className="font-medium text-stone-900">{style.name}</span>
                    <span className="shrink-0 text-xs tabular-nums text-stone-400">
                      {stepCounts.get(style.id)} steps
                    </span>
                  </span>
                  <span className="mt-0.5 block text-xs leading-relaxed text-stone-500">
                    {style.description}
                  </span>
                </button>
              </li>
            ))}
          </ul>

          {simplifyLabel ? (
            <label className="flex cursor-pointer items-start gap-2.5 bg-stone-50 px-4 py-3">
              <input
                type="checkbox"
                checked={simplify}
                onChange={(e) => onSimplifyChange(e.target.checked)}
                className="mt-0.5"
              />
              <span className="text-xs leading-relaxed text-stone-600">
                {simplifyLabel}
              </span>
            </label>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}
