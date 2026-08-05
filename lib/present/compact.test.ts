import { describe, it, expect } from 'vitest'
import { compactPlacements, type SizeLookup } from './compact'
import { parseMup } from '../mup/parse'
import { estimateNodeSize, unionRects, boundsOfNodes } from './geometry'
import { effectiveFontPx } from './camera'
import { MIN_READABLE_PX } from './constants'
import type { MapNode } from '../mup/types'
import critical from '../../maps/critical-thinking.json'
import saas from '../../maps/saas.json'
import productivity from '../../maps/productivity.json'

const sizeOf: SizeLookup = estimateNodeSize

function node(partial: Partial<MapNode>): MapNode {
  return {
    id: 'n', title: 'Node', rank: 1, side: 'right', x: 0, y: 0, depth: 0,
    kind: 'default', explicitSize: null, note: null, imageUrl: null,
    attachmentName: null, parentId: null, children: [],
    ...partial,
  }
}

function placedBounds(
  nodes: MapNode[],
  placements: Map<string, { x: number; y: number }>,
) {
  return unionRects(
    nodes.map((n) => {
      const p = placements.get(n.id)!
      const s = sizeOf(n)
      return { x: p.x, y: p.y, width: s.width, height: s.height }
    }),
  )
}

describe('compactPlacements', () => {
  it('places every node in the frame', () => {
    const focus = node({ id: 'f', title: 'Focus' })
    const children = [
      node({ id: 'a', title: 'A', side: 'right', y: -4000 }),
      node({ id: 'b', title: 'B', side: 'right', y: 4000 }),
    ]
    const placements = compactPlacements(focus, children, sizeOf)
    expect([...placements.keys()].sort()).toEqual(['a', 'b', 'f'])
  })

  it('keeps right children right of the focus and left children left of it', () => {
    const focus = node({ id: 'f', x: 0, y: 0 })
    const children = [
      node({ id: 'r', side: 'right', rank: 1, y: -3000 }),
      node({ id: 'l', side: 'left', rank: -1, y: 3000 }),
    ]
    const placements = compactPlacements(focus, children, sizeOf)
    expect(placements.get('r')!.x).toBeGreaterThan(placements.get('f')!.x)
    expect(placements.get('l')!.x).toBeLessThan(placements.get('f')!.x)
  })

  it('preserves visit order top-to-bottom within a side', () => {
    const focus = node({ id: 'f' })
    // Deliberately scrambled original y values: order must come from the
    // incoming array, not from the baked geometry.
    const children = [
      node({ id: 'first', side: 'right', y: 900 }),
      node({ id: 'second', side: 'right', y: -900 }),
      node({ id: 'third', side: 'right', y: 40 }),
    ]
    const p = compactPlacements(focus, children, sizeOf)
    expect(p.get('first')!.y).toBeLessThan(p.get('second')!.y)
    expect(p.get('second')!.y).toBeLessThan(p.get('third')!.y)
  })

  it('does not overlap consecutive siblings', () => {
    const focus = node({ id: 'f' })
    const children = Array.from({ length: 8 }, (_, i) =>
      node({ id: `c${i}`, title: `Child ${i}`, side: 'right', y: i * 1000 }),
    )
    const p = compactPlacements(focus, children, sizeOf)

    for (let i = 0; i < children.length - 1; i++) {
      const a = p.get(`c${i}`)!
      const b = p.get(`c${i + 1}`)!
      if (a.x !== b.x) continue // different column after wrapping
      expect(b.y).toBeGreaterThanOrEqual(a.y + sizeOf(children[i]).height)
    }
  })

  it('wraps a tall fan-out into extra columns instead of one long ribbon', () => {
    const focus = node({ id: 'f' })
    const children = Array.from({ length: 40 }, (_, i) =>
      node({ id: `c${i}`, side: 'right', y: i * 100 }),
    )
    const p = compactPlacements(focus, children, sizeOf, { maxColumnHeight: 400 })
    const columns = new Set([...children].map((c) => p.get(c.id)!.x))
    expect(columns.size).toBeGreaterThan(1)

    const bounds = placedBounds([focus, ...children], p)
    expect(bounds.height).toBeLessThanOrEqual(500)
  })

  it('centres a single child on the focus', () => {
    const focus = node({ id: 'f', x: 0, y: 0 })
    const child = node({ id: 'c', side: 'right', y: -5000 })
    const p = compactPlacements(focus, [child], sizeOf)

    const focusCentre = p.get('f')!.y + sizeOf(focus).height / 2
    const childCentre = p.get('c')!.y + sizeOf(child).height / 2
    expect(childCentre).toBeCloseTo(focusCentre)
  })

  it('collapses vertical spread while leaving the horizontal shape alone', () => {
    // Height is what throttles the fit scale: the Critical Thinking root frame
    // is 816x4056, so fitting it to 1440x900 lands at scale 0.18 — about 3.5px
    // text. Collapsing the height is the whole fix. Width should barely move,
    // because that is the part of the shape worth preserving.
    for (const raw of [critical, saas, productivity]) {
      const model = parseMup(raw)
      const root = model.roots[0]
      const frame = [root, ...root.children]

      const original = boundsOfNodes(frame)
      const compacted = placedBounds(frame, compactPlacements(root, root.children, sizeOf))

      expect(compacted.height).toBeLessThan(original.height / 3)
      expect(compacted.width).toBeLessThan(original.width * 1.3)
    }
  })

  it('lifts the fitted font size into readable territory', () => {
    const model = parseMup(critical)
    const root = model.roots[0]
    const frame = [root, ...root.children]
    const viewport = { width: 1440, height: 900 }

    const before = effectiveFontPx(boundsOfNodes(frame), viewport)
    const after = effectiveFontPx(
      placedBounds(frame, compactPlacements(root, root.children, sizeOf)),
      viewport,
    )

    expect(before).toBeLessThan(MIN_READABLE_PX)
    expect(after).toBeGreaterThanOrEqual(MIN_READABLE_PX)
  })

  it('keeps compacted root frames close to a presentable aspect ratio', () => {
    const model = parseMup(critical)
    const root = model.roots[0]
    const bounds = placedBounds(
      [root, ...root.children],
      compactPlacements(root, root.children, sizeOf),
    )
    // Neither a tall ribbon nor an endless strip.
    const aspect = bounds.width / bounds.height
    expect(aspect).toBeGreaterThan(0.3)
    expect(aspect).toBeLessThan(6)
  })
})
