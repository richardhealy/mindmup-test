'use client'

import type { Step } from '@/lib/present/style'
import { STYLES } from '@/lib/present/styles'

interface Props {
  step: Step
  index: number
  total: number
  theme: 'light' | 'dark'
  styleName: string
  styleId: string
  onPrev: () => void
  onNext: () => void
  onExit: () => void
  onChangeStyle?: (styleId: string) => void
}

const PALETTE = {
  light: {
    track: 'bg-black/10',
    bar: 'bg-[#2C2E33]',
    muted: 'text-stone-600',
    strong: 'text-stone-900',
    divider: 'text-stone-400',
    pill: 'bg-white/90 text-stone-700',
    hover: 'hover:bg-black/5',
  },
  dark: {
    track: 'bg-white/10',
    bar: 'bg-white',
    muted: 'text-white/50',
    strong: 'text-white',
    divider: 'text-white/30',
    pill: 'bg-white/10 text-white/80',
    hover: 'hover:bg-white/10',
  },
} as const

export function Chrome({
  step,
  index,
  total,
  theme,
  styleName,
  styleId,
  onPrev,
  onNext,
  onExit,
  onChangeStyle,
}: Props) {
  const c = PALETTE[theme]
  const progress = total > 1 ? (index / (total - 1)) * 100 : 100

  // A step with no path (a title or whole-map beat) is described by its label.
  const segments = step.path.length > 0 ? step.path : [step.label]
  const ancestors = segments.slice(0, -1)
  const current = segments[segments.length - 1]

  return (
    <>
      <div className={`absolute left-0 top-0 h-1 w-full ${c.track}`}>
        <div
          className={`h-full transition-all duration-700 ease-out ${c.bar}`}
          style={{ width: `${progress}%` }}
        />
      </div>

      {/*
        In a tree, "where am I" is a path, not an index — but only the last
        segment actually answers the question. Truncating *that* to "Commo…",
        as the first version did, threw away the answer and kept the context.
        So ancestors give up their width first (a much higher flex-shrink), and
        below `sm` they collapse to a single ellipsis. The top bar is one flex
        row rather than two absolutely-positioned blocks, so the path and the
        controls cannot overlap however long the titles get.
      */}
      <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start gap-4 p-4 sm:p-6">
        <nav
          className={`flex min-w-0 flex-1 items-center gap-2 pt-1.5 text-sm ${c.muted}`}
          aria-label="Location in map"
        >
          {ancestors.length > 0 ? (
            <>
              <span
                className="hidden min-w-0 truncate sm:inline"
                style={{ flexShrink: 100 }}
              >
                {ancestors.join(' / ')}
              </span>
              <span className={`shrink-0 sm:hidden ${c.divider}`}>…</span>
              <span className={`shrink-0 ${c.divider}`}>/</span>
            </>
          ) : null}
          <span className={`min-w-0 truncate font-medium ${c.strong}`}>{current}</span>
        </nav>

        <div className="pointer-events-auto flex shrink-0 items-center gap-1 sm:gap-2">
          {onChangeStyle ? (
            <select
              value={styleId}
              onChange={(e) => onChangeStyle(e.target.value)}
              aria-label={`Presentation style: ${styleName}`}
              className={`cursor-pointer rounded-lg border-0 px-2 py-1.5 text-sm outline-none sm:px-3 ${c.pill}`}
            >
              {STYLES.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          ) : null}
          <button
            type="button"
            onClick={onExit}
            className={`rounded-lg px-2 py-1.5 text-sm sm:px-3 ${c.muted} ${c.hover}`}
          >
            Exit
          </button>
        </div>
      </div>

      <div
        className={`absolute bottom-6 left-1/2 flex -translate-x-1/2 items-center gap-3 rounded-full px-3 py-2 shadow-lg backdrop-blur ${c.pill}`}
      >
        <button
          type="button"
          onClick={onPrev}
          disabled={index === 0}
          aria-label="Previous"
          className={`rounded-full px-3 py-1 text-lg disabled:opacity-30 ${c.hover}`}
        >
          &lsaquo;
        </button>
        <span className="min-w-16 text-center text-sm tabular-nums">
          {index + 1} / {total}
        </span>
        <button
          type="button"
          onClick={onNext}
          disabled={index === total - 1}
          aria-label="Next"
          className={`rounded-full px-3 py-1 text-lg disabled:opacity-30 ${c.hover}`}
        >
          &rsaquo;
        </button>
      </div>
    </>
  )
}
