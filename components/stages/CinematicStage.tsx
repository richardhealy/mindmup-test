'use client'

import type { MapNode } from '@/lib/mup/types'
import type { StageProps } from '@/lib/present/style'
import type { CinematicStep } from '@/lib/present/styles/cinematic'

/**
 * A cinematic deck: one idea on screen at a time, large, on black.
 *
 * Two beats. A *cover* introduces a node — its icon, if it has one, and its
 * title. An *outline* holds the node on the left and reveals its children on
 * the right, one per press, so a presenter controls the pace of a branch.
 */
export function CinematicStage({ model, step, viewport }: StageProps<CinematicStep>) {
  const node = model.nodesById.get(step.nodeId)
  if (!node) return null

  return step.kind === 'cover' ? (
    <Cover node={node} viewport={viewport} />
  ) : (
    <Outline node={node} revealed={step.revealed} viewport={viewport} />
  )
}

/** Long titles must not overflow, so the type scale falls as the title grows. */
function coverSize(title: string, viewport: { width: number; height: number }): number {
  const budget = viewport.width * 0.8
  const perChar = 0.56 // rough advance width at weight 700
  const ideal = budget / Math.max(6, title.length) / perChar
  return Math.max(32, Math.min(ideal, viewport.height * 0.18))
}

function Cover({
  node,
  viewport,
}: {
  node: MapNode
  viewport: { width: number; height: number }
}) {
  const fontSize = coverSize(node.title, node.imageUrl ? { ...viewport, width: viewport.width * 0.6 } : viewport)

  return (
    <div className="absolute inset-0 flex items-center justify-center gap-12 px-16">
      {node.imageUrl ? (
        /* eslint-disable-next-line @next/next/no-img-element */
        <img
          src={node.imageUrl}
          alt=""
          className="shrink-0 object-contain"
          style={{ maxHeight: viewport.height * 0.32, maxWidth: viewport.width * 0.3 }}
        />
      ) : null}
      <h1
        className="font-bold leading-[1.05] tracking-tight text-white"
        style={{ fontSize }}
      >
        {node.title}
      </h1>
    </div>
  )
}

function Outline({
  node,
  revealed,
  viewport,
}: {
  node: MapNode
  revealed: number
  viewport: { width: number; height: number }
}) {
  const children = node.children
  // The type scale has to answer to the child count: fourteen children cannot
  // use the size two would.
  const rowHeight = Math.min(96, (viewport.height * 0.72) / Math.max(3, children.length))
  const childSize = Math.max(15, Math.min(rowHeight * 0.52, 44))
  const parentSize = Math.max(childSize * 1.3, Math.min(viewport.height * 0.11, 84))

  return (
    <div className="absolute inset-0 flex items-center justify-center gap-8 px-12">
      <h2
        className="max-w-[34%] shrink-0 text-right font-bold leading-[1.05] tracking-tight text-white"
        style={{ fontSize: parentSize }}
      >
        {node.title}
      </h2>

      <Brace height={rowHeight * children.length} />

      <ul
        className="flex min-w-0 flex-1 flex-col justify-center"
        style={{ maxWidth: '52%' }}
      >
        {children.map((child, i) => (
          <li
            key={child.id}
            className="flex items-center gap-4 transition-opacity duration-500 ease-out"
            style={{
              height: rowHeight,
              opacity: i < revealed ? 1 : 0,
            }}
          >
            {child.imageUrl ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={child.imageUrl}
                alt=""
                className="shrink-0 rounded-full object-contain"
                style={{ height: childSize * 1.2, width: childSize * 1.2 }}
              />
            ) : null}
            <span
              className="truncate text-white"
              style={{ fontSize: childSize, lineHeight: 1.2 }}
            >
              {child.title}
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}

/** The curly brace joining a node to its children. */
function Brace({ height }: { height: number }) {
  const w = 26
  const h = Math.max(80, height)
  const r = Math.min(22, h / 6)

  // Two hooks at the ends, two meeting at the middle point.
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
      aria-hidden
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
