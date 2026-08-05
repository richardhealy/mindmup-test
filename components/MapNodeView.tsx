'use client'

import { memo } from 'react'
import type { MapNode } from '@/lib/mup/types'

export interface NodeViewProps {
  node: MapNode
  active: boolean
  hidden: boolean
  offset: { dx: number; dy: number } | null
  onClick?: (id: string) => void
  register: (el: HTMLElement | null) => void
  /** Position among siblings, 1-based, and how many there are. */
  posInSet: number
  setSize: number
  /** True for the single node holding the tree's one tab stop. */
  tabbable: boolean
}

/*
 * Memoised because the animation re-renders the canvas every frame while only a
 * handful of nodes are actually moving. `register` is deliberately excluded from
 * the comparison: it is an inline closure that changes identity on every render
 * and would defeat the memo entirely, and the element it captures is stable.
 */
export const MapNodeView = memo(MapNodeViewImpl, (prev, next) => {
  return (
    prev.node === next.node &&
    prev.active === next.active &&
    prev.hidden === next.hidden &&
    prev.onClick === next.onClick &&
    prev.offset?.dx === next.offset?.dx &&
    prev.offset?.dy === next.offset?.dy &&
    prev.posInSet === next.posInSet &&
    prev.setSize === next.setSize &&
    prev.tabbable === next.tabbable
  )
})

function MapNodeViewImpl({
  node,
  active,
  hidden,
  offset,
  onClick,
  register,
  posInSet,
  setSize,
  tabbable,
}: NodeViewProps) {
  const size = node.explicitSize ?? undefined
  const isRoot = node.depth === 0 && node.kind === 'default'

  // The baked-in coordinates space siblings ~80px apart, which assumes
  // single-line nodes sized to their text. Wrapping a title makes the node
  // taller than its slot and it collides with its neighbour, so ordinary nodes
  // must not wrap. Stickies and images carry explicit dimensions and do wrap.
  const wraps = size !== undefined

  const palette =
    node.kind === 'sticky'
      ? 'bg-amber-100 text-stone-800 shadow-md'
      : isRoot
        ? 'bg-ink text-white shadow-md'
        : 'bg-white text-ink shadow-sm'

  const opacity = hidden ? 'opacity-0' : active ? 'opacity-100' : 'opacity-15'

  // Only opacity transitions on this element: position is driven per-frame by
  // useAnimatedPlacements, and a CSS transform transition would fight it.
  return (
    <button
      type="button"
      ref={register}
      role="treeitem"
      // Lets the tree map a focus or key event back to the node it came from,
      // without searching the ref map for the active element.
      data-node-id={node.id}
      aria-level={node.depth + 1}
      aria-posinset={posInSet}
      aria-setsize={setSize}
      // Selection follows focus, the usual single-select tree pattern: the one
      // node holding the tab stop is the one announced as current. It tracks
      // `tabbable` because in this tree they are the same node by construction.
      aria-selected={tabbable}
      onClick={() => (hidden ? undefined : onClick?.(node.id))}
      /*
       * Roving tabindex: exactly one node in the whole map is tabbable, and the
       * arrow keys move which one. The largest sample map has 222 nodes, so a
       * tab stop each would bury everything after the map in the tab order.
       */
      tabIndex={tabbable && !hidden ? 0 : -1}
      className={`absolute rounded-xl px-4 py-3 text-left transition-opacity duration-700 ease-out ${palette} ${opacity} ${
        hidden ? 'pointer-events-none' : 'cursor-pointer'
      }`}
      style={{
        left: node.x,
        top: node.y,
        width: size?.width,
        minHeight: size?.height,
        fontSize: 19,
        lineHeight: 1.25,
        transform: offset ? `translate(${offset.dx}px, ${offset.dy}px)` : undefined,
      }}
    >
      {node.imageUrl ? (
        /* eslint-disable-next-line @next/next/no-img-element */
        <img src={node.imageUrl} alt={node.title} className="mb-2 w-full rounded" />
      ) : null}
      <span className={wraps ? 'whitespace-pre-wrap' : 'whitespace-nowrap'}>
        {node.title}
      </span>
      {node.note || node.attachmentName ? (
        <span className="ml-1.5 align-super text-xs opacity-50">●</span>
      ) : null}
    </button>
  )
}
