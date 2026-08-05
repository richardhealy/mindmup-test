'use client'

import type { Frame } from '@/lib/present/frames'

interface Props {
  frame: Frame
  index: number
  total: number
  onPrev: () => void
  onNext: () => void
  onExit: () => void
}

export function Chrome({ frame, index, total, onPrev, onNext, onExit }: Props) {
  const progress = total > 1 ? (index / (total - 1)) * 100 : 100

  return (
    <>
      <div className="absolute left-0 top-0 h-1 w-full bg-black/10">
        <div
          className="h-full bg-[#2C2E33] transition-all duration-700 ease-out"
          style={{ width: `${progress}%` }}
        />
      </div>

      {/* In a tree, "where am I" is a path, not an index. */}
      <div className="absolute left-6 top-6 max-w-[60%] text-sm text-stone-600">
        {frame.path.length === 0 ? (
          <span className="font-medium text-stone-900">{frame.label}</span>
        ) : (
          <nav className="flex flex-wrap items-center gap-x-2 gap-y-1">
            {frame.path.map((title, i) => (
              <span key={`${title}-${i}`} className="flex items-center gap-2">
                {i > 0 ? <span className="text-stone-400">/</span> : null}
                <span
                  className={i === frame.path.length - 1 ? 'font-medium text-stone-900' : ''}
                >
                  {title}
                </span>
              </span>
            ))}
          </nav>
        )}
      </div>

      <button
        onClick={onExit}
        className="absolute right-6 top-6 rounded-lg px-3 py-1.5 text-sm text-stone-600 hover:bg-black/5"
      >
        Exit
      </button>

      <div className="absolute bottom-6 left-1/2 flex -translate-x-1/2 items-center gap-3 rounded-full bg-white/90 px-3 py-2 shadow-lg backdrop-blur">
        <button
          onClick={onPrev}
          disabled={index === 0}
          aria-label="Previous"
          className="rounded-full px-3 py-1 text-lg hover:bg-black/5 disabled:opacity-30"
        >
          &lsaquo;
        </button>
        <span className="min-w-16 text-center text-sm tabular-nums text-stone-600">
          {index + 1} / {total}
        </span>
        <button
          onClick={onNext}
          disabled={index === total - 1}
          aria-label="Next"
          className="rounded-full px-3 py-1 text-lg hover:bg-black/5 disabled:opacity-30"
        >
          &rsaquo;
        </button>
      </div>
    </>
  )
}
