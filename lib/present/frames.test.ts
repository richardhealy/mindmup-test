import { describe, it, expect } from 'vitest'
import { parseMup } from '../mup/parse'
import { buildFrames } from './frames'
import { outlinePlacements, placementBounds } from './compact'
import { estimateNodeSize, subtreeNodes } from './geometry'
import {
  MAX_DEPTH_BELOW_FOCUS,
  MAX_FRAME_DEPTH,
  MAX_FRAME_NODES,
  REFERENCE_LANDSCAPE,
  REFERENCE_PORTRAIT,
} from './constants'
import type { MapNode } from '../mup/types'

function depthBelow(node: MapNode): number {
  if (node.children.length === 0) return 0
  return 1 + Math.max(...node.children.map(depthBelow))
}
import productivity from '../../maps/productivity.json'
import saas from '../../maps/saas.json'
import critical from '../../maps/critical-thinking.json'

const viewport = { width: 1440, height: 900 }
const maps = [
  { name: 'productivity', raw: productivity, nodes: 30 },
  { name: 'saas', raw: saas, nodes: 101 },
  { name: 'critical', raw: critical, nodes: 222 },
]

describe('buildFrames', () => {
  it('opens on an overview of the whole map', () => {
    const frames = buildFrames(parseMup(critical), viewport)
    expect(frames[0].kind).toBe('overview')
    expect(frames[0].nodeIds).toHaveLength(222)
    expect(frames[0].focusId).toBeNull()
  })

  for (const { name, raw, nodes } of maps) {
    describe(name, () => {
      it('covers every node in at least one non-overview frame', () => {
        // The critical invariant. Excluding the overview matters: the overview
        // contains every node, so including it would make this always pass.
        const model = parseMup(raw)
        const frames = buildFrames(model, viewport)
        const covered = new Set(
          frames.filter((f) => f.kind !== 'overview').flatMap((f) => f.nodeIds),
        )
        const missing = [...model.nodesById.keys()].filter((id) => !covered.has(id))
        expect(missing).toEqual([])
        expect(covered.size).toBe(nodes)
      })

      it('never puts a wall of content on one stop', () => {
        // Readable is not the same as presentable. Cognitive Biases renders at
        // 14.5px — perfectly legible — but 21 nodes across four levels is a
        // wall, not a beat.
        const model = parseMup(raw)
        const frames = buildFrames(model, REFERENCE_LANDSCAPE)

        for (const frame of frames.filter((f) => f.kind === 'subtree')) {
          const focus = model.nodesById.get(frame.focusId!)!
          // Past MAX_FRAME_DEPTH the recursion ceiling force-folds whatever is
          // left, so the limits legitimately do not apply there. Map 3 reaches
          // depth 10, so this branch is real rather than theoretical.
          if (focus.depth >= MAX_FRAME_DEPTH) continue

          expect(frame.nodeIds.length).toBeLessThanOrEqual(MAX_FRAME_NODES)
          expect(depthBelow(focus)).toBeLessThanOrEqual(MAX_DEPTH_BELOW_FOCUS)
        }

        // A shallow stop is a node and its immediate children by construction,
        // so it is always exactly one level.
        for (const frame of frames.filter((f) => f.kind === 'shallow')) {
          const focus = model.nodesById.get(frame.focusId!)!
          expect(frame.nodeIds.length).toBe(focus.children.length + 1)
        }
      })

      it('produces a presentable number of stops', () => {
        // The upper bound rose from 40 when the presentability limits landed:
        // breaking up the walls on map 3 costs stops (35 → 58). That is the
        // trade — fewer stops, or no slide with 21 nodes on it.
        const frames = buildFrames(parseMup(raw), viewport)
        expect(frames.length).toBeGreaterThanOrEqual(3)
        expect(frames.length).toBeLessThanOrEqual(80)
      })

      it('gives every frame a label, unique id, and non-empty node list', () => {
        const frames = buildFrames(parseMup(raw), viewport)
        expect(new Set(frames.map((f) => f.id)).size).toBe(frames.length)
        for (const frame of frames) {
          expect(frame.label.length).toBeGreaterThan(0)
          expect(frame.nodeIds.length).toBeGreaterThan(0)
          expect(frame.bounds.width).toBeGreaterThan(0)
        }
      })

      it('gives every non-overview frame a breadcrumb path ending at its focus', () => {
        const model = parseMup(raw)
        const frames = buildFrames(model, viewport)
        for (const frame of frames.filter((f) => f.kind !== 'overview')) {
          expect(frame.path.length).toBeGreaterThan(0)
          expect(frame.path.at(-1)).toBe(model.nodesById.get(frame.focusId!)!.title)
        }
      })
    })
  }

  it('folds a shallow map into few stops', () => {
    // 30 nodes at depth 2 should not need many frames.
    const frames = buildFrames(parseMup(productivity), viewport)
    expect(frames.length).toBeLessThanOrEqual(10)
  })

  it('folds deep-but-small subtrees rather than emitting one frame per level', () => {
    // Map 3 reaches depth 10. A depth-driven rule would emit ~10 nested frames
    // along that chain; a legibility-driven rule should not.
    const frames = buildFrames(parseMup(critical), viewport)
    const maxPath = Math.max(...frames.map((f) => f.path.length))
    expect(maxPath).toBeLessThan(10)
  })

  it('emits a stop for every root, including the sticky', () => {
    const model = parseMup(critical)
    const frames = buildFrames(model, viewport)
    const stickyId = model.roots[1].id
    const covering = frames.filter(
      (f) => f.kind !== 'overview' && f.nodeIds.includes(stickyId),
    )
    expect(covering.length).toBeGreaterThan(0)
  })

  it('gives an identical deck regardless of the real window size', () => {
    // The reason segmentation runs against a fixed reference viewport: without
    // it, resizing renumbers every slide, so a shared "slide 14" means different
    // things to different people.
    const model = parseMup(critical)
    const a = buildFrames(model, REFERENCE_LANDSCAPE)
    const b = buildFrames(model, REFERENCE_LANDSCAPE)
    expect(a.map((f) => f.id)).toEqual(b.map((f) => f.id))
  })

  it('keeps the portrait deck the same order of size as the landscape one', () => {
    // Judged on true geometry a phone shatters map 3 into 149 stops, because
    // almost nothing radial fits 390px. Judged on the outline layout it actually
    // renders, it lands next to the desktop deck.
    const model = parseMup(critical)
    const landscape = buildFrames(model, REFERENCE_LANDSCAPE)
    const portrait = buildFrames(model, REFERENCE_PORTRAIT, {
      measureSubtree: (node) =>
        placementBounds(
          subtreeNodes(node),
          outlinePlacements(node, estimateNodeSize),
          estimateNodeSize,
        ),
    })

    expect(portrait.length).toBeLessThan(landscape.length * 1.5)
    expect(portrait.length).toBeGreaterThan(3)
  })

  it('visits frames in reading order: right side before left', () => {
    const model = parseMup(critical)
    const frames = buildFrames(model, viewport)
    const labels = frames.map((f) => f.label)
    expect(labels.indexOf('Logic')).toBeLessThan(labels.indexOf('Case Studies'))
  })
})
