'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import type { MapModel, MapNode, Rect } from '@/lib/mup/types'

interface Props {
  model: MapModel
  activeIds: Set<string>
  onNodeClick?: (id: string) => void
  /**
   * Reports real, laid-out node rects. The caller needs these to frame the
   * camera accurately: estimated sizes are good enough to decide *whether* to
   * zoom, but not to decide exactly where to stop.
   */
  onMeasure?: (rects: Map<string, Rect>) => void
}

function flatten(nodes: MapNode[]): MapNode[] {
  return nodes.flatMap((n) => [n, ...flatten(n.children)])
}

export function MapCanvas({ model, activeIds, onNodeClick, onMeasure }: Props) {
  const nodes = useMemo(() => flatten(model.roots), [model])
  const refs = useRef(new Map<string, HTMLElement>())
  const [rects, setRects] = useState(new Map<string, Rect>())

  // Most nodes carry no explicit size — they are sized by their text, which
  // wraps — so real geometry has to come from layout rather than from the file.
  // A ResizeObserver is the right tool: it fires once for the initial batch and
  // again only if text reflows, and its callback is a legitimate place to
  // setState (unlike measuring directly in an effect body).
  useEffect(() => {
    const measure = () => {
      const next = new Map<string, Rect>()
      for (const node of nodes) {
        const el = refs.current.get(node.id)
        if (!el) continue
        next.set(node.id, {
          x: node.x,
          y: node.y,
          width: el.offsetWidth,
          height: el.offsetHeight,
        })
      }
      setRects(next)
      onMeasure?.(next)
    }

    const observer = new ResizeObserver(measure)
    for (const el of refs.current.values()) observer.observe(el)
    return () => observer.disconnect()
  }, [nodes, onMeasure])

  const centres = useMemo(() => {
    const map = new Map<string, { cx: number; cy: number }>()
    for (const [id, r] of rects) {
      map.set(id, { cx: r.x + r.width / 2, cy: r.y + r.height / 2 })
    }
    return map
  }, [rects])

  const edges = nodes.flatMap((parent) =>
    parent.children.map((child) => ({ from: parent.id, to: child.id })),
  )

  const line = (fromId: string, toId: string) => {
    const a = centres.get(fromId)
    const b = centres.get(toId)
    return a && b ? { x1: a.cx, y1: a.cy, x2: b.cx, y2: b.cy } : null
  }

  return (
    <div className="relative">
      <svg className="pointer-events-none absolute left-0 top-0 overflow-visible">
        {edges.map((edge) => {
          const l = line(edge.from, edge.to)
          if (!l) return null
          const lit = activeIds.has(edge.from) && activeIds.has(edge.to)
          return (
            <line
              key={`${edge.from}->${edge.to}`}
              {...l}
              stroke={lit ? '#2C2E33' : '#D4D6DB'}
              strokeWidth={lit ? 2 : 1}
              className="transition-[stroke] duration-500"
            />
          )
        })}
        {model.links.map((link) => {
          const l = line(link.fromId, link.toId)
          if (!l) return null
          return (
            <line
              key={`x:${link.fromId}->${link.toId}`}
              {...l}
              stroke="#9AA0AA"
              strokeWidth={1.5}
              strokeDasharray="6 6"
            />
          )
        })}
      </svg>

      {nodes.map((node) => (
        <MapNodeView
          key={node.id}
          node={node}
          active={activeIds.has(node.id)}
          onClick={onNodeClick}
          register={(el) => {
            if (el) refs.current.set(node.id, el)
            else refs.current.delete(node.id)
          }}
        />
      ))}
    </div>
  )
}

function MapNodeView({
  node,
  active,
  onClick,
  register,
}: {
  node: MapNode
  active: boolean
  onClick?: (id: string) => void
  register: (el: HTMLElement | null) => void
}) {
  const size = node.explicitSize ?? undefined
  const isRoot = node.depth === 0 && node.kind === 'default'

  // The baked-in coordinates space siblings ~80px apart, which assumes
  // single-line nodes sized to their text. Wrapping a title makes the node
  // taller than its slot and it collides with its neighbour, so ordinary nodes
  // must not wrap. Stickies and images carry explicit dimensions and do wrap
  // inside them.
  const wraps = size !== undefined

  const palette =
    node.kind === 'sticky'
      ? 'bg-amber-100 text-stone-800 shadow-md'
      : isRoot
        ? 'bg-[#2C2E33] text-white shadow-md'
        : 'bg-white text-[#2C2E33] shadow-sm'

  return (
    <div
      ref={register}
      onClick={() => onClick?.(node.id)}
      className={`absolute cursor-pointer rounded-xl px-4 py-3 transition-opacity duration-500 ${palette} ${
        active ? 'opacity-100' : 'opacity-15'
      }`}
      style={{
        left: node.x,
        top: node.y,
        width: size?.width,
        minHeight: size?.height,
        fontSize: 19,
        lineHeight: 1.25,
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
    </div>
  )
}
