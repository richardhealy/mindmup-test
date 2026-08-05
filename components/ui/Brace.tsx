'use client'

/** The curly brace joining a node to its children. */
export function Brace({ height }: { height: number }) {
  const w = 26
  const h = Math.max(80, height)
  const r = Math.min(22, h / 6)

  const d = [
    `M ${w} 1`,
    `H ${r} A ${r} ${r} 0 0 0 ${r / 2} ${r}`,
    `V ${h / 2 - r} A ${r} ${r} 0 0 1 0 ${h / 2}`,
    `A ${r} ${r} 0 0 1 ${r / 2} ${h / 2 + r}`,
    `V ${h - r} A ${r} ${r} 0 0 0 ${r} ${h - 1}`,
    `H ${w}`,
  ].join(' ')

  return (
    <svg
      width={w}
      height={h}
      viewBox={`0 0 ${w} ${h}`}
      fill="none"
      className="shrink-0"
      aria-hidden="true"
    >
      <path
        d={d}
        stroke="white"
        strokeWidth={3}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}
