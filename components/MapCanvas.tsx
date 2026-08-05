'use client'

import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { MapModel, MapNode } from '@/lib/mup/types'
import type { Placement, Size } from '@/lib/present/compact'
import { useAnimatedPlacements } from './useAnimatedPlacements'

interface Props {
  model: MapModel
  activeIds: Set<string>
  onNodeClick?: (id: string) => void
  /** Reports real, laid-out node sizes so the caller can frame the camera. */
  onMeasure?: (sizes: Map<string, Size>) => void
  /**
   * Per-node position overrides for the current frame. When present the frame is
   * compacted: only the placed nodes are shown, and they animate to the given
   * positions. Null means render the map at its true baked-in coordinates.
   */
  placements?: Map<string, Placement> | null
}

function flatten(nodes: MapNode[]): MapNode[] {
  return nodes.flatMap((n) => [n, ...flatten(n.children)])
}

export function MapCanvas({
  model,
  activeIds,
  onNodeClick,
  onMeasure,
  placements = null,
}: Props) {
  const nodes = useMemo(() => flatten(model.roots), [model])
  const refs = useRef(new Map<string, HTMLElement>())
  const [sizes, setSizes] = useState(new Map<string, Size>())

  // Most nodes carry no explicit size — they are sized by their text — so real
  // geometry has to come from layout rather than from the file. A ResizeObserver
  // is the right tool: it fires once for the initial batch, again only if text
  // reflows, and its callback is a legitimate place to setState.
  useEffect(() => {
    const measure = () => {
      const next = new Map<string, Size>()
      for (const node of nodes) {
        const el = refs.current.get(node.id)
        if (el) next.set(node.id, { width: el.offsetWidth, height: el.offsetHeight })
      }
      setSizes(next)
      onMeasure?.(next)
    }

    const observer = new ResizeObserver(measure)
    for (const el of refs.current.values()) observer.observe(el)
    return () => observer.disconnect()
  }, [nodes, onMeasure])

  const compacted = placements !== null

  const restingPlace = useCallback(
    (id: string): Placement => {
      const node = model.nodesById.get(id)
      return node ? { x: node.x, y: node.y } : { x: 0, y: 0 }
    },
    [model],
  )

  // Nodes and connectors both read from this, so they move together instead of
  // the lines snapping to their destination while the nodes are still gliding.
  const animated = useAnimatedPlacements(placements, restingPlace)

  const centres = useMemo(() => {
    const map = new Map<string, { cx: number; cy: number }>()
    for (const node of nodes) {
      const size = sizes.get(node.id)
      if (!size) continue
      const at = animated?.get(node.id) ?? { x: node.x, y: node.y }
      map.set(node.id, { cx: at.x + size.width / 2, cy: at.y + size.height / 2 })
    }
    return map
  }, [nodes, sizes, animated])

  // In a compacted frame only the placed nodes have meaningful positions, so
  // everything else is hidden rather than left sitting at coordinates that no
  // longer relate to what is on screen. Hidden edges fade rather than vanish,
  // for the same reason the nodes do.
  const isVisible = (id: string) => !compacted || placements.has(id)

  const line = (fromId: string, toId: string) => {
    const a = centres.get(fromId)
    const b = centres.get(toId)
    if (!a || !b) return null
    return {
      x1: a.cx,
      y1: a.cy,
      x2: b.cx,
      y2: b.cy,
      visible: isVisible(fromId) && isVisible(toId),
    }
  }

  const edges = nodes.flatMap((parent) =>
    parent.children.map((child) => ({ from: parent.id, to: child.id })),
  )

  return (
    <div className="relative">
      {/* Decorative: the connectors picture a structure the node titles already carry. */}
      <svg
        aria-hidden="true"
        className="pointer-events-none absolute left-0 top-0 overflow-visible"
      >
        {edges.map((edge) => {
          const l = line(edge.from, edge.to)
          if (!l) return null
          const lit = activeIds.has(edge.from) && activeIds.has(edge.to)
          const { visible, ...coords } = l
          return (
            <line
              key={`${edge.from}->${edge.to}`}
              {...coords}
              stroke={lit ? 'var(--color-ink)' : 'var(--color-edge)'}
              strokeWidth={lit ? 2 : 1}
              opacity={visible ? 1 : 0}
              style={{ transition: 'opacity 700ms ease-out' }}
            />
          )
        })}
        {model.links.map((link) => {
          const l = line(link.fromId, link.toId)
          if (!l) return null
          const { visible, ...coords } = l
          return (
            <line
              key={`x:${link.fromId}->${link.toId}`}
              {...coords}
              stroke="var(--color-crosslink)"
              strokeWidth={1.5}
              strokeDasharray="6 6"
              opacity={visible ? 1 : 0}
              style={{ transition: 'opacity 700ms ease-out' }}
            />
          )
        })}
      </svg>

      {nodes.map((node) => {
        const at = animated?.get(node.id)
        return (
          <MapNodeView
            key={node.id}
            node={node}
            active={activeIds.has(node.id)}
            hidden={!isVisible(node.id)}
            offset={at ? { dx: at.x - node.x, dy: at.y - node.y } : null}
            onClick={onNodeClick}
            register={(el) => {
              if (el) refs.current.set(node.id, el)
              else refs.current.delete(node.id)
            }}
          />
        )
      })}
    </div>
  )
}

interface NodeViewProps {
  node: MapNode
  active: boolean
  hidden: boolean
  offset: { dx: number; dy: number } | null
  onClick?: (id: string) => void
  register: (el: HTMLElement | null) => void
}

/*
 * Memoised because the animation re-renders the canvas every frame while only a
 * handful of nodes are actually moving. `register` is deliberately excluded from
 * the comparison: it is an inline closure that changes identity on every render
 * and would defeat the memo entirely, and the element it captures is stable.
 */
const MapNodeView = memo(MapNodeViewImpl, (prev, next) => {
  return (
    prev.node === next.node &&
    prev.active === next.active &&
    prev.hidden === next.hidden &&
    prev.onClick === next.onClick &&
    prev.offset?.dx === next.offset?.dx &&
    prev.offset?.dy === next.offset?.dy
  )
})

function MapNodeViewImpl({
  node,
  active,
  hidden,
  offset,
  onClick,
  register,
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
      onClick={() => (hidden ? undefined : onClick?.(node.id))}
      // A node hidden in a compacted frame must not be reachable by tab while
      // it is invisible.
      tabIndex={hidden ? -1 : 0}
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
