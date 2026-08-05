'use client'

import type { Step } from '@/lib/present/style'
import { STYLES } from '@/lib/present/styles'

interface Props {
  step: Step
  index: number
  total: number
  theme: 'light' | 'dark'
  styleName: string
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
  onPrev,
  onNext,
  onExit,
  onChangeStyle,
}: Props) {
  const c = PALETTE[theme]
  const progress = total > 1 ? (index / (total - 1)) * 100 : 100

  return (
    <>
      <div className={`absolute left-0 top-0 h-1 w-full ${c.track}`}>
        <div
          className={`h-full transition-all duration-700 ease-out ${c.bar}`}
          style={{ width: `${progress}%` }}
        />
      </div>

      {/* In a tree, "where am I" is a path, not an index. */}
      <div className={`absolute left-6 top-6 max-w-[55%] text-sm ${c.muted}`}>
        {step.path.length === 0 ? (
          <span className={`font-medium ${c.strong}`}>{step.label}</span>
        ) : (
          <nav className="flex flex-wrap items-center gap-x-2 gap-y-1">
            {step.path.map((title, i) => (
              <span key={`${title}-${i}`} className="flex items-center gap-2">
                {i > 0 ? <span className={c.divider}>/</span> : null}
                <span className={i === step.path.length - 1 ? `font-medium ${c.strong}` : ''}>
                  {title}
                </span>
              </span>
            ))}
          </nav>
        )}
      </div>

      <div className="absolute right-6 top-6 flex items-center gap-2">
        {onChangeStyle ? (
          <select
            value=""
            onChange={(e) => e.target.value && onChangeStyle(e.target.value)}
            aria-label="Presentation style"
            className={`cursor-pointer rounded-lg border-0 px-3 py-1.5 text-sm outline-none ${c.pill}`}
          >
            <option value="">{styleName}</option>
            {STYLES.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        ) : null}
        <button
          onClick={onExit}
          className={`rounded-lg px-3 py-1.5 text-sm ${c.muted} ${c.hover}`}
        >
          Exit
        </button>
      </div>

      <div
        className={`absolute bottom-6 left-1/2 flex -translate-x-1/2 items-center gap-3 rounded-full px-3 py-2 shadow-lg backdrop-blur ${c.pill}`}
      >
        <button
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
