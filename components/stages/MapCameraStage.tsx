'use client'

import { useCallback, useMemo, useState } from 'react'
import type { MapNode, Rect } from '@/lib/mup/types'
import type { StageProps } from '@/lib/present/style'
import type { Frame } from '@/lib/present/frames'
import { cameraFor, paddingFor } from '@/lib/present/camera'
import { estimateNodeSize, unionRects } from '@/lib/present/geometry'
import {
  compactPlacements,
  compactVertical,
  outlinePlacements,
  type Size,
} from '@/lib/present/compact'
import { PORTRAIT_MAX_ASPECT } from '@/lib/present/constants'
import { EASE_OUT_CUBIC, MOTION_MS } from '@/lib/ui/motion'
import { MapCanvas } from '../MapCanvas'

/**
 * The original style: the real map stays on screen and each beat is a camera
 * position over it. Everything map-specific lives here, so the presenter does
 * not need to know that maps have coordinates at all.
 */
export function MapCameraStage({
  model,
  step,
  viewport,
  onNodeClick,
}: StageProps<Frame>) {
  const [sizes, setSizes] = useState<Map<string, Size> | null>(null)
  const onMeasure = useCallback((next: Map<string, Size>) => setSizes(next), [])

  const portrait = viewport.width / viewport.height <= PORTRAIT_MAX_ASPECT

  const sizeOf = useCallback(
    (node: MapNode): Size => sizes?.get(node.id) ?? estimateNodeSize(node),
    [sizes],
  )

  /*
   * Shallow frames show a node and its immediate children, but those children
   * sit at the extremes of the baked layout — spread apart because their
   * subtrees need the room, not because the parent-child relationship does.
   * Untouched, the Critical Thinking root frame spans 816x4056px for 15 nodes,
   * which fits 1440x900 at scale 0.18: about 3.5px of text. So those frames get
   * re-laid-out, keeping each child's side and visit order but dropping the
   * dead space. Subtree frames keep their true geometry — in landscape they
   * already fit, and the real shape is worth showing.
   */
  const placements = useMemo(() => {
    if (step.kind === 'overview' || !step.focusId) return null
    const focus = model.nodesById.get(step.focusId)
    if (!focus) return null

    if (portrait) {
      return step.kind === 'subtree'
        ? outlinePlacements(focus, sizeOf)
        : compactVertical(focus, focus.children, sizeOf)
    }

    if (step.kind === 'subtree') return null

    return compactPlacements(focus, focus.children, sizeOf, {
      maxColumnHeight: Math.max(320, viewport.height - paddingFor(viewport) * 2),
    })
  }, [step, model, sizeOf, portrait, viewport])

  // Frame from real laid-out rects once we have them: the estimates used for
  // segmentation are accurate enough to choose which nodes belong to a beat,
  // but not to aim the camera — a wrapped title is much taller than a one-line
  // estimate, which clips the bottom of a frame.
  const bounds = useMemo(() => {
    const rects = step.nodeIds.flatMap<Rect>((id) => {
      const node = model.nodesById.get(id)
      if (!node) return []
      const at = placements?.get(id) ?? { x: node.x, y: node.y }
      const size = sizeOf(node)
      return [{ x: at.x, y: at.y, width: size.width, height: size.height }]
    })
    return rects.length > 0 ? unionRects(rects) : step.bounds
  }, [step, model, placements, sizeOf])

  const camera = cameraFor(bounds, viewport)
  const activeIds = useMemo(() => new Set(step.nodeIds), [step])

  return (
    <div
      className="absolute left-0 top-0 origin-top-left"
      style={{
        transform: `translate(${camera.tx}px, ${camera.ty}px) scale(${camera.scale})`,
        // easeOutCubic, matching useAnimatedPlacements exactly — otherwise the
        // camera and the nodes drift against each other in flight.
        transition: `transform ${MOTION_MS}ms ${EASE_OUT_CUBIC}`,
      }}
    >
      <MapCanvas
        model={model}
        activeIds={activeIds}
        onNodeClick={onNodeClick}
        onMeasure={onMeasure}
        placements={placements}
      />
    </div>
  )
}
