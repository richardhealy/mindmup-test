'use client'

import type { MapNode } from '@/lib/mup/types'
import type { StageProps } from '@/lib/present/style'
import type { CinematicStep } from '@/lib/present/styles/cinematic'
import { fitTextSize } from '@/lib/present/typography'
import { PORTRAIT_MAX_ASPECT } from '@/lib/present/constants'

interface Box {
  width: number
  height: number
}

/**
 * A cinematic deck: one idea on screen at a time, large, on black.
 *
 * Two beats. A *cover* introduces a node — its icon, if it has one, and its
 * title. An *outline* holds the node beside its children and reveals them one
 * press at a time, so a presenter controls the pace of a branch.
 *
 * Portrait gets a different arrangement rather than a squeezed one: a phone has
 * no horizontal room to put a title beside a list, so the branch reads downward.
 */
export function CinematicStage({ model, step, viewport }: StageProps<CinematicStep>) {
  const node = model.nodesById.get(step.nodeId)
  if (!node) return null

  const portrait = viewport.width / viewport.height <= PORTRAIT_MAX_ASPECT

  return step.kind === 'cover' ? (
    <Cover key={step.id} node={node} viewport={viewport} portrait={portrait} />
  ) : (
    <Outline
      key={node.id}
      node={node}
      revealed={step.revealed}
      viewport={viewport}
      portrait={portrait}
    />
  )
}

function Cover({
  node,
  viewport,
  portrait,
}: {
  node: MapNode
  viewport: Box
  portrait: boolean
}) {
  const hasIcon = Boolean(node.imageUrl)
  const pad = portrait ? 32 : 64

  // The icon takes room from the title in landscape, but sits above it in
  // portrait, so the title's box differs by orientation.
  const boxWidth =
    viewport.width - pad * 2 - (hasIcon && !portrait ? viewport.width * 0.3 + 48 : 0)
  const boxHeight = viewport.height * (hasIcon && portrait ? 0.42 : 0.62)

  const fontSize = fitTextSize({
    text: node.title,
    boxWidth,
    boxHeight,
    maxSize: Math.min(viewport.height * 0.19, 160),
  })

  return (
    <div
      className={`cine-enter absolute inset-0 flex items-center justify-center ${
        portrait ? 'flex-col gap-8' : 'gap-12'
      }`}
      style={{ padding: pad }}
    >
      {node.imageUrl ? (
        /* eslint-disable-next-line @next/next/no-img-element */
        <img
          src={node.imageUrl}
          alt=""
          className="shrink-0 object-contain"
          style={{
            maxHeight: viewport.height * (portrait ? 0.24 : 0.32),
            maxWidth: portrait ? viewport.width * 0.55 : viewport.width * 0.3,
          }}
        />
      ) : null}
      <h1
        className="font-bold leading-[1.05] tracking-tight text-white"
        style={{ fontSize, maxWidth: boxWidth }}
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
  portrait,
}: {
  node: MapNode
  revealed: number
  viewport: Box
  portrait: boolean
}) {
  const children = node.children
  const pad = portrait ? 28 : 56

  const listHeight = viewport.height * (portrait ? 0.56 : 0.74)
  const rowHeight = Math.min(
    portrait ? 64 : 96,
    listHeight / Math.max(3, children.length),
  )

  const childBoxWidth = portrait
    ? viewport.width - pad * 2 - 28
    : viewport.width * 0.46 - pad

  // Every child is set at one size, chosen so the *longest* of them fits. Mixed
  // sizes in a list read as emphasis that isn't meant.
  const childSize = Math.min(
    portrait ? 30 : 44,
    rowHeight * 0.56,
    ...children.map((c) =>
      fitTextSize({
        text: c.title,
        boxWidth: childBoxWidth - (c.imageUrl ? rowHeight * 0.9 : 0),
        boxHeight: rowHeight,
        maxSize: portrait ? 30 : 44,
        lineHeight: 1.15,
      }),
    ),
  )

  const titleBox = portrait
    ? { width: viewport.width - pad * 2, height: viewport.height * 0.2 }
    : { width: viewport.width * 0.36 - pad, height: viewport.height * 0.7 }

  const parentSize = fitTextSize({
    text: node.title,
    boxWidth: titleBox.width,
    boxHeight: titleBox.height,
    maxSize: portrait
      ? Math.min(viewport.height * 0.075, 46)
      : Math.min(viewport.height * 0.11, 88),
  })

  const list = (
    <ul
      className="flex min-w-0 flex-col justify-center"
      style={{ width: portrait ? '100%' : undefined, flex: portrait ? undefined : 1 }}
    >
      {children.map((child, i) => {
        const shown = i < revealed
        return (
          <li
            key={child.id}
            className="flex items-center gap-4"
            style={{
              height: rowHeight,
              opacity: shown ? 1 : 0,
              transform: shown ? 'none' : 'translateY(14px)',
              transition:
                'opacity 460ms ease-out, transform 460ms cubic-bezier(0.33, 1, 0.68, 1)',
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
              className="min-w-0 text-white"
              style={{ fontSize: childSize, lineHeight: 1.15 }}
            >
              {child.title}
            </span>
          </li>
        )
      })}
    </ul>
  )

  if (portrait) {
    return (
      <div
        className="cine-enter absolute inset-0 flex flex-col justify-center gap-6"
        style={{ padding: pad }}
      >
        <h2
          className="font-bold leading-[1.05] tracking-tight text-white"
          style={{ fontSize: parentSize }}
        >
          {node.title}
        </h2>
        {/* A vertical rule rather than a brace: a curly brace at phone width is
            more decoration than structure. */}
        <div className="flex min-h-0 gap-5">
          <div className="w-px shrink-0 self-stretch bg-white/40" />
          {list}
        </div>
      </div>
    )
  }

  return (
    <div
      className="cine-enter absolute inset-0 flex items-center justify-center gap-8"
      style={{ padding: pad }}
    >
      <h2
        className="shrink-0 text-right font-bold leading-[1.05] tracking-tight text-white"
        style={{ fontSize: parentSize, width: titleBox.width }}
      >
        {node.title}
      </h2>
      <Brace height={rowHeight * children.length} />
      {list}
    </div>
  )
}

/** The curly brace joining a node to its children. */
function Brace({ height }: { height: number }) {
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
