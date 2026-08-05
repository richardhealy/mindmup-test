import type { MapNode, Rect } from '../mup/types'
import { BASE_FONT_PX, CHAR_WIDTH_PX } from './constants'

/** Theme padding from the sample maps (theme.node[].padding), per side. */
const NODE_PADDING_PX = 16
const MIN_NODE_WIDTH_PX = 48

/**
 * Approximate rendered size. Exact sizes are only knowable after layout, and
 * these values exist purely to decide how far to zoom, so an estimate is fine.
 * Real connector endpoints are measured from the DOM in MapCanvas.
 */
export function estimateNodeSize(node: MapNode): { width: number; height: number } {
  if (node.explicitSize) return node.explicitSize

  const textWidth = node.title.length * CHAR_WIDTH_PX
  return {
    width: Math.max(MIN_NODE_WIDTH_PX, textWidth + NODE_PADDING_PX * 2),
    height: BASE_FONT_PX + NODE_PADDING_PX * 2,
  }
}

export function nodeRect(node: MapNode): Rect {
  const { width, height } = estimateNodeSize(node)
  return { x: node.x, y: node.y, width, height }
}

export function unionRects(rects: Rect[]): Rect {
  if (rects.length === 0) throw new Error('unionRects requires at least one rect')

  const left = Math.min(...rects.map((r) => r.x))
  const top = Math.min(...rects.map((r) => r.y))
  const right = Math.max(...rects.map((r) => r.x + r.width))
  const bottom = Math.max(...rects.map((r) => r.y + r.height))

  return { x: left, y: top, width: right - left, height: bottom - top }
}

export function subtreeNodes(node: MapNode): MapNode[] {
  return [node, ...node.children.flatMap(subtreeNodes)]
}

export function boundsOfNodes(nodes: MapNode[]): Rect {
  return unionRects(nodes.map(nodeRect))
}

export function subtreeBounds(node: MapNode): Rect {
  return boundsOfNodes(subtreeNodes(node))
}
