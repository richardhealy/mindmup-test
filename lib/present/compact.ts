import type { MapNode } from '../mup/types'

export interface Size {
  width: number
  height: number
}

export interface Placement {
  x: number
  y: number
}

export type SizeLookup = (node: MapNode) => Size

export interface CompactOptions {
  /** Horizontal distance from the focus to its child column. */
  columnGap?: number
  /** Vertical gap between stacked siblings. */
  rowGap?: number
  /** Wrap into another column once a stack would exceed this height. */
  maxColumnHeight?: number
}

const DEFAULTS = {
  columnGap: 110,
  rowGap: 26,
  maxColumnHeight: 720,
}

/**
 * Re-lay-out a focus node and its immediate children into a compact arrangement.
 *
 * Why this exists: in the baked-in layout, siblings are spread far apart because
 * their *subtrees* need that room — not because the parent-child relationship
 * does. A frame showing only a node and its immediate children therefore has an
 * enormous bounding box holding a handful of nodes, so fitting it to the viewport
 * leaves the content marooned in empty space and barely legible.
 *
 * What we preserve: which side of the map each child sits on, and the order the
 * presentation will visit them in. What we discard: the absolute distances, which
 * carry no meaning at this zoom level. The shape reads the same; the dead space
 * is gone.
 *
 * Children are stacked in a column beside the focus and wrapped into further
 * columns if one would grow taller than `maxColumnHeight`, so a wide fan-out
 * stays roughly viewport-shaped rather than becoming a tall ribbon.
 */
export function compactPlacements(
  focus: MapNode,
  children: MapNode[],
  sizeOf: SizeLookup,
  options: CompactOptions = {},
): Map<string, Placement> {
  const { columnGap, rowGap, maxColumnHeight } = { ...DEFAULTS, ...options }

  const placements = new Map<string, Placement>()
  const focusSize = sizeOf(focus)
  placements.set(focus.id, { x: focus.x, y: focus.y })

  const focusCentreY = focus.y + focusSize.height / 2

  for (const side of ['right', 'left'] as const) {
    // Filtering preserves the incoming order, which is the order the
    // presentation visits these children in — so the stack reads top-to-bottom
    // in the same order the audience will see them.
    const group = children.filter((child) => child.side === side)
    if (group.length === 0) continue

    const columns = splitIntoColumns(group, sizeOf, rowGap, maxColumnHeight)
    let offset = columnGap

    for (const column of columns) {
      const columnWidth = Math.max(...column.map((child) => sizeOf(child).width))
      const stackHeight = heightOf(column, sizeOf, rowGap)

      const x =
        side === 'right'
          ? focus.x + focusSize.width + offset
          : focus.x - offset - columnWidth

      let y = focusCentreY - stackHeight / 2
      for (const child of column) {
        const size = sizeOf(child)
        placements.set(child.id, { x, y })
        y += size.height + rowGap
      }

      offset += columnWidth + columnGap
    }
  }

  return placements
}

function heightOf(nodes: MapNode[], sizeOf: SizeLookup, rowGap: number): number {
  const total = nodes.reduce((sum, node) => sum + sizeOf(node).height, 0)
  return total + rowGap * Math.max(0, nodes.length - 1)
}

function splitIntoColumns(
  nodes: MapNode[],
  sizeOf: SizeLookup,
  rowGap: number,
  maxColumnHeight: number,
): MapNode[][] {
  const columns: MapNode[][] = []
  let current: MapNode[] = []
  let height = 0

  for (const node of nodes) {
    const nodeHeight = sizeOf(node).height
    const grown = current.length === 0 ? nodeHeight : height + rowGap + nodeHeight

    if (current.length > 0 && grown > maxColumnHeight) {
      columns.push(current)
      current = [node]
      height = nodeHeight
    } else {
      current.push(node)
      height = grown
    }
  }

  if (current.length > 0) columns.push(current)
  return columns
}
