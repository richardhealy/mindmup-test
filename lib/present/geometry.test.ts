import { describe, it, expect } from 'vitest'
import { parseMup } from '../mup/parse'
import {
  estimateNodeSize,
  nodeRect,
  unionRects,
  subtreeNodes,
  subtreeBounds,
  boundsOfNodes,
} from './geometry'
import type { MapNode } from '../mup/types'
import critical from '../../maps/critical-thinking.json'
import productivity from '../../maps/productivity.json'

function node(partial: Partial<MapNode>): MapNode {
  return {
    id: 'n',
    title: '',
    rank: 1,
    side: 'right',
    x: 0,
    y: 0,
    depth: 0,
    kind: 'default',
    explicitSize: null,
    note: null,
    imageUrl: null,
    attachmentName: null,
    parentId: null,
    children: [],
    ...partial,
  }
}

describe('estimateNodeSize', () => {
  it('prefers an explicit size when present', () => {
    const sticky = node({ explicitSize: { width: 172, height: 150 } })
    expect(estimateNodeSize(sticky)).toEqual({ width: 172, height: 150 })
  })

  it('grows with title length', () => {
    const short = estimateNodeSize(node({ title: 'AI' }))
    const long = estimateNodeSize(node({ title: 'Areas of Responsibility' }))
    expect(long.width).toBeGreaterThan(short.width)
  })

  it('gives every node a positive size', () => {
    const size = estimateNodeSize(node({ title: '' }))
    expect(size.width).toBeGreaterThan(0)
    expect(size.height).toBeGreaterThan(0)
  })
})

describe('unionRects', () => {
  it('covers all input rects', () => {
    const union = unionRects([
      { x: 0, y: 0, width: 10, height: 10 },
      { x: 100, y: -50, width: 10, height: 10 },
    ])
    expect(union).toEqual({ x: 0, y: -50, width: 110, height: 60 })
  })

  it('throws on empty input', () => {
    expect(() => unionRects([])).toThrow()
  })
})

describe('subtreeNodes', () => {
  it('includes the node itself and every descendant', () => {
    const model = parseMup(productivity)
    expect(subtreeNodes(model.roots[0])).toHaveLength(30)
  })
})

describe('subtreeBounds', () => {
  it('contains the node rect', () => {
    const model = parseMup(critical)
    const root = model.roots[0]
    const bounds = subtreeBounds(root)
    const own = nodeRect(root)
    expect(bounds.x).toBeLessThanOrEqual(own.x)
    expect(bounds.y).toBeLessThanOrEqual(own.y)
    expect(bounds.width).toBeGreaterThanOrEqual(own.width)
  })

  it('is larger for an ancestor than for its child', () => {
    const model = parseMup(critical)
    const root = model.roots[0]
    const child = root.children[0]
    expect(subtreeBounds(root).width).toBeGreaterThan(subtreeBounds(child).width)
  })

  it('handles a childless node', () => {
    const model = parseMup(critical)
    const sticky = model.roots[1]
    expect(sticky.children).toHaveLength(0)
    expect(subtreeBounds(sticky).width).toBeGreaterThan(0)
  })
})

describe('boundsOfNodes', () => {
  it('frames a node with only its immediate children', () => {
    const model = parseMup(productivity)
    const root = model.roots[0]
    const shallow = boundsOfNodes([root, ...root.children])
    expect(shallow.width).toBeLessThanOrEqual(subtreeBounds(root).width)
  })
})
