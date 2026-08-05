'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { MapModel } from '@/lib/mup/types'
import type { Size } from '@/lib/present/compact'
import { cameraFor, type Camera } from '@/lib/present/camera'
import { estimateNodeSize, subtreeNodes, unionRects } from '@/lib/present/geometry'
import { MAX_SCALE } from '@/lib/present/constants'
import { GRID_BASE_PX, gridOpacity } from '@/lib/present/grid'
import { MapCanvas } from './MapCanvas'

const MIN_SCALE = 0.05
const FALLBACK_VIEWPORT = { width: 1440, height: 900 }

/**
 * The map itself, free to explore: scroll or pinch to zoom, drag to pan.
 *
 * This is deliberately the *unsimplified* map. Template simplification is a
 * presentation decision — what to put on a slide — and has no business hiding
 * nodes from someone looking at their own map.
 *
 * The view is derived rather than stored: `userView` is null until someone
 * actually moves, and until then the map simply renders fitted. That keeps the
 * initial fit correct when the window resizes or the sizes are re-measured,
 * without an effect racing to reset state that can be computed.
 */
export function MapExplorer({
  model,
  header,
}: {
  model: MapModel
  header: React.ReactNode
}) {
  const shell = useRef<HTMLDivElement>(null)
  const [viewport, setViewport] = useState(FALLBACK_VIEWPORT)
  const [sizes, setSizes] = useState<Map<string, Size> | null>(null)
  const [userView, setUserView] = useState<Camera | null>(null)

  const onMeasure = useCallback((next: Map<string, Size>) => setSizes(next), [])

  useEffect(() => {
    const measure = () => {
      const el = shell.current
      if (el) setViewport({ width: el.clientWidth, height: el.clientHeight })
    }
    measure()
    window.addEventListener('resize', measure)
    return () => window.removeEventListener('resize', measure)
  }, [])

  const allNodes = useMemo(() => model.roots.flatMap(subtreeNodes), [model])
  const allIds = useMemo(() => new Set(allNodes.map((n) => n.id)), [allNodes])

  const bounds = useMemo(() => {
    if (allNodes.length === 0) return null
    // Measured sizes when we have them, estimates until the first paint.
    return unionRects(
      allNodes.map((node) => {
        const size = sizes?.get(node.id) ?? estimateNodeSize(node)
        return { x: node.x, y: node.y, width: size.width, height: size.height }
      }),
    )
  }, [allNodes, sizes])

  const fitted = useMemo(
    () => (bounds ? cameraFor(bounds, viewport) : { scale: 1, tx: 0, ty: 0 }),
    [bounds, viewport],
  )

  const view = userView ?? fitted
  const gridSize = GRID_BASE_PX * view.scale
  const gridAlpha = gridOpacity(gridSize)

  const zoomAbout = useCallback(
    (factor: number, originX: number, originY: number) => {
      setUserView((current) => {
        const from = current ?? fitted
        const scale = clamp(from.scale * factor, MIN_SCALE, MAX_SCALE * 4)
        const applied = scale / from.scale
        return {
          scale,
          // Keep the point under the cursor where it is.
          tx: originX - (originX - from.tx) * applied,
          ty: originY - (originY - from.ty) * applied,
        }
      })
    },
    [fitted],
  )

  /*
   * A native, non-passive listener rather than React's `onWheel`.
   *
   * Wheel listeners are passive by default, and React attaches its own at the
   * root, so `preventDefault` from a synthetic handler does not reliably stop
   * the browser scrolling. The result was the page scrolling *as well as* the
   * map zooming, which showed up as a scrollbar appearing at the edge.
   */
  useEffect(() => {
    const el = shell.current
    if (!el) return

    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      const rect = el.getBoundingClientRect()
      // Trackpad pinch arrives as ctrl+wheel; both should zoom.
      zoomAbout(Math.exp(-e.deltaY * 0.002), e.clientX - rect.left, e.clientY - rect.top)
    }

    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [zoomAbout])

  const drag = useRef<{ x: number; y: number; tx: number; ty: number } | null>(null)

  const onPointerDown = (e: React.PointerEvent) => {
    if (e.button !== 0) return
    // Capture keeps the drag alive if the pointer leaves the element, but it
    // must never be the reason a drag fails to start.
    try {
      ;(e.target as Element).setPointerCapture?.(e.pointerId)
    } catch {
      /* capture is an optimisation, not a requirement */
    }
    drag.current = { x: e.clientX, y: e.clientY, tx: view.tx, ty: view.ty }
  }

  const onPointerMove = (e: React.PointerEvent) => {
    const start = drag.current
    if (!start) return
    setUserView({
      scale: view.scale,
      tx: start.tx + (e.clientX - start.x),
      ty: start.ty + (e.clientY - start.y),
    })
  }

  const endDrag = () => {
    drag.current = null
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === '0') setUserView(null)
      if (e.key === '+' || e.key === '=')
        zoomAbout(1.2, viewport.width / 2, viewport.height / 2)
      if (e.key === '-') zoomAbout(1 / 1.2, viewport.width / 2, viewport.height / 2)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [zoomAbout, viewport])

  /** Centre on a node when it is clicked — the cheapest way to get around a big map. */
  const focusNode = useCallback(
    (id: string) => {
      const node = model.nodesById.get(id)
      if (!node) return
      const size = sizes?.get(id) ?? estimateNodeSize(node)
      const scale = Math.max(view.scale, 0.6)
      setUserView({
        scale,
        tx: viewport.width / 2 - scale * (node.x + size.width / 2),
        ty: viewport.height / 2 - scale * (node.y + size.height / 2),
      })
    },
    [model, sizes, view.scale, viewport],
  )

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#F7F7F8]">
      {header}

      <div
        ref={shell}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        className="absolute inset-0 cursor-grab overflow-hidden overscroll-none touch-none active:cursor-grabbing"
      >
        {/*
          The grid is anchored to the map: spacing is GRID_BASE_PX * scale and the
          origin is the pan offset, so a dot sits on a fixed map coordinate and
          travels with the content.

          Spacing is continuous — no stepping. An earlier version stepped it by
          powers of two to stay legible when zoomed out, and each step resized the
          dots and shifted their phase at the same moment, which is what made
          zooming feel jarring. Instead the grid fades out as the dots crowd
          together, so it leaves the screen cleanly rather than becoming noise.

          Painted on the viewport rather than inside the transformed layer, so it
          costs the same whatever the size of the map.
        */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{
            backgroundImage:
              'radial-gradient(circle, rgb(28, 25, 23) 1.2px, transparent 1.2px)',
            backgroundSize: `${gridSize}px ${gridSize}px`,
            backgroundPosition: `${view.tx}px ${view.ty}px`,
            opacity: gridAlpha,
          }}
        />
        <div
          className="absolute left-0 top-0 origin-top-left"
          style={{
            transform: `translate(${view.tx}px, ${view.ty}px) scale(${view.scale})`,
          }}
        >
          <MapCanvas
            model={model}
            activeIds={allIds}
            onMeasure={onMeasure}
            onNodeClick={focusNode}
            placements={null}
          />
        </div>
      </div>

      <div className="pointer-events-auto absolute bottom-6 left-1/2 flex -translate-x-1/2 items-center gap-1 rounded-full bg-white/90 px-2 py-1.5 text-sm shadow-lg backdrop-blur">
        <button
          type="button"
          onClick={() => zoomAbout(1 / 1.2, viewport.width / 2, viewport.height / 2)}
          aria-label="Zoom out"
          className="rounded-full px-3 py-1 text-lg hover:bg-black/5"
        >
          −
        </button>
        <button
          type="button"
          onClick={() => setUserView(null)}
          className="rounded-full px-3 py-1 text-stone-600 hover:bg-black/5"
        >
          Fit
        </button>
        <button
          type="button"
          onClick={() => zoomAbout(1.2, viewport.width / 2, viewport.height / 2)}
          aria-label="Zoom in"
          className="rounded-full px-3 py-1 text-lg hover:bg-black/5"
        >
          +
        </button>
      </div>
    </div>
  )
}

function clamp(value: number, low: number, high: number) {
  return Math.max(low, Math.min(high, value))
}
