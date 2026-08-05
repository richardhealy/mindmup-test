'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { MapModel, MapNode, Rect } from '@/lib/mup/types'
import { buildFrames } from '@/lib/present/frames'
import { cameraFor } from '@/lib/present/camera'
import { estimateNodeSize, unionRects } from '@/lib/present/geometry'
import {
  compactPlacements,
  compactVertical,
  outlinePlacements,
  placementBounds,
  type Size,
} from '@/lib/present/compact'
import { subtreeNodes } from '@/lib/present/geometry'
import {
  PORTRAIT_MAX_ASPECT,
  REFERENCE_LANDSCAPE,
  REFERENCE_PORTRAIT,
} from '@/lib/present/constants'
import { paddingFor } from '@/lib/present/camera'
import { MapCanvas } from './MapCanvas'
import { Chrome } from './Chrome'
import { DetailPanel } from './DetailPanel'

const FALLBACK_VIEWPORT = { width: 1440, height: 900 }

export function Presenter({ model, onExit }: { model: MapModel; onExit: () => void }) {
  const shell = useRef<HTMLDivElement>(null)
  const [viewport, setViewport] = useState(FALLBACK_VIEWPORT)
  const [index, setIndex] = useState(0)
  const [sizes, setSizes] = useState<Map<string, Size> | null>(null)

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

  const portrait = viewport.width / viewport.height <= PORTRAIT_MAX_ASPECT

  /*
   * Segmentation runs against a fixed reference viewport for the orientation,
   * not the live one. Otherwise resizing the window silently renumbers every
   * slide — map 3 gives 26 stops at 1440x900 and 52 at 809x851, so a shared
   * "slide 14" would mean different things to different people.
   *
   * The two orientations still get different decks, because a phone genuinely
   * cannot show as much legibly as a laptop. Stable within a form factor is the
   * honest promise; stable across all of them would be a lie.
   */
  const reference = portrait ? REFERENCE_PORTRAIT : REFERENCE_LANDSCAPE

  const frames = useMemo(() => {
    if (!portrait) return buildFrames(model, reference)

    // Portrait renders subtrees as indented outlines, so segmentation has to be
    // judged on those bounds. Measured against true geometry instead, map 3
    // shatters into 149 stops because almost nothing radial fits a 390px screen.
    return buildFrames(model, reference, {
      measureSubtree: (node) =>
        placementBounds(
          subtreeNodes(node),
          outlinePlacements(node, estimateNodeSize),
          estimateNodeSize,
        ),
    })
  }, [model, reference, portrait])

  const safeIndex = Math.min(index, frames.length - 1)
  const frame = frames[safeIndex]

  // Real laid-out sizes when we have them; estimates until the first measure.
  const sizeOf = useCallback(
    (node: MapNode): Size => sizes?.get(node.id) ?? estimateNodeSize(node),
    [sizes],
  )

  /*
   * Shallow frames are the ones that look bad untouched. They show a node and
   * its immediate children, but those children sit at the extremes of the baked
   * layout — spread apart because their *subtrees* need the room, not because
   * the parent-child relationship does. The Critical Thinking root frame spans
   * 816x4056px for 15 nodes, which fits a 1440x900 viewport at scale 0.18: about
   * 3.5px of text.
   *
   * So those frames get re-laid-out into a compact arrangement that keeps each
   * child's side and visit order but drops the dead space between them. Subtree
   * frames are left alone: they already fit legibly, and their true geometry is
   * worth showing.
   */
  const placements = useMemo(() => {
    if (frame.kind === 'overview' || !frame.focusId) return null
    const focus = model.nodesById.get(frame.focusId)
    if (!focus) return null

    if (portrait) {
      // A tall screen reads the branch downward; a column beside the focus would
      // waste the only axis it has. Subtrees become indented outlines, and the
      // node-plus-children stops keep their left/right grouping.
      return frame.kind === 'subtree'
        ? outlinePlacements(focus, sizeOf)
        : compactVertical(focus, focus.children, sizeOf)
    }

    // Landscape leaves subtree frames at their true coordinates — they already
    // fit legibly, and the real geometry is the thing worth showing.
    if (frame.kind === 'subtree') return null

    return compactPlacements(focus, focus.children, sizeOf, {
      maxColumnHeight: Math.max(320, viewport.height - paddingFor(viewport) * 2),
    })
  }, [frame, model, sizeOf, portrait, viewport])

  const bounds = useMemo(() => {
    const rects = frame.nodeIds.flatMap<Rect>((id) => {
      const node = model.nodesById.get(id)
      if (!node) return []
      const at = placements?.get(id) ?? { x: node.x, y: node.y }
      const size = sizeOf(node)
      return [{ x: at.x, y: at.y, width: size.width, height: size.height }]
    })
    return rects.length > 0 ? unionRects(rects) : frame.bounds
  }, [frame, model, placements, sizeOf])

  const camera = cameraFor(bounds, viewport)
  const activeIds = useMemo(() => new Set(frame.nodeIds), [frame])

  const go = useCallback(
    (delta: number) =>
      setIndex((i) => Math.max(0, Math.min(frames.length - 1, i + delta))),
    [frames.length],
  )

  const jumpToNode = useCallback(
    (nodeId: string) => {
      // Prefer the frame focused on this node; otherwise the smallest
      // non-overview frame containing it.
      const focused = frames.findIndex((f) => f.focusId === nodeId)
      if (focused >= 0) {
        setIndex(focused)
        return
      }
      const candidates = frames
        .map((f, i) => ({ f, i }))
        .filter(({ f }) => f.kind !== 'overview' && f.nodeIds.includes(nodeId))
        .sort((a, b) => a.f.nodeIds.length - b.f.nodeIds.length)
      if (candidates.length > 0) setIndex(candidates[0].i)
    },
    [frames],
  )

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const actions: Record<string, () => void> = {
        ArrowRight: () => go(1),
        ArrowDown: () => go(1),
        ' ': () => go(1),
        PageDown: () => go(1),
        ArrowLeft: () => go(-1),
        ArrowUp: () => go(-1),
        PageUp: () => go(-1),
        Home: () => setIndex(0),
        End: () => setIndex(frames.length - 1),
        Escape: onExit,
      }
      const action = actions[e.key]
      if (action) {
        e.preventDefault()
        action()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [frames.length, go, onExit])

  const framedNodes = useMemo(
    () => frame.nodeIds.flatMap((id) => model.nodesById.get(id) ?? []),
    [frame, model],
  )

  return (
    <div ref={shell} className="relative h-screen w-screen overflow-hidden bg-[#F7F7F8]">
      <div
        className="absolute left-0 top-0 origin-top-left"
        style={{
          transform: `translate(${camera.tx}px, ${camera.ty}px) scale(${camera.scale})`,
          // easeOutCubic, matching useAnimatedPlacements exactly — otherwise the
          // camera and the nodes drift against each other in flight.
          transition: 'transform 700ms cubic-bezier(0.33, 1, 0.68, 1)',
        }}
      >
        <MapCanvas
          model={model}
          activeIds={activeIds}
          onNodeClick={jumpToNode}
          onMeasure={onMeasure}
          placements={placements}
        />
      </div>

      <DetailPanel nodes={framedNodes} />

      <Chrome
        frame={frame}
        index={safeIndex}
        total={frames.length}
        onPrev={() => go(-1)}
        onNext={() => go(1)}
        onExit={onExit}
      />
    </div>
  )
}
