import type { MapNode, Rect } from '../mup/types'
import { unionRects } from './geometry'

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

const VERTICAL_DEFAULTS = {
  /** How far children sit in from the focus. */
  indent: 44,
  /** Extra step in for the left-hand group, so the two sides stay tellable apart. */
  sideIndent: 32,
  rowGap: 14,
  /** Gap between the right-hand group and the left-hand group. */
  sideGap: 40,
  /** Gap below the focus before its children begin. */
  headGap: 26,
}

export interface VerticalOptions {
  indent?: number
  sideIndent?: number
  rowGap?: number
  sideGap?: number
  headGap?: number
}

/**
 * Portrait variant: the focus on top, its children stacked full-width beneath it.
 *
 * A phone in portrait is about 390x844 — aspect 0.46 — while a mind map is
 * inherently landscape and radial. Placing children in a column *beside* the
 * focus, as the landscape strategy does, wastes the only axis a phone has. So on
 * portrait the branch reads downward instead.
 *
 * Left/right no longer survives as position, because there is no room for it.
 * It survives as **order** (the right-hand group first, matching visit order) and
 * as two weaker cues: a larger gap between the groups, and a deeper indent on the
 * left-hand one.
 */
export function compactVertical(
  focus: MapNode,
  children: MapNode[],
  sizeOf: SizeLookup,
  options: VerticalOptions = {},
): Map<string, Placement> {
  const { indent, sideIndent, rowGap, sideGap, headGap } = {
    ...VERTICAL_DEFAULTS,
    ...options,
  }

  const placements = new Map<string, Placement>()
  placements.set(focus.id, { x: focus.x, y: focus.y })

  const right = children.filter((c) => c.side === 'right')
  const left = children.filter((c) => c.side === 'left')

  let y = focus.y + sizeOf(focus).height + headGap

  const stack = (group: MapNode[], x: number) => {
    for (const child of group) {
      placements.set(child.id, { x, y })
      y += sizeOf(child).height + rowGap
    }
  }

  stack(right, focus.x + indent)
  if (right.length > 0 && left.length > 0) y += sideGap - rowGap
  stack(left, focus.x + indent + sideIndent)

  return placements
}

const OUTLINE_DEFAULTS = {
  indent: 30,
  rowGap: 12,
}

export interface OutlineOptions {
  indent?: number
  rowGap?: number
}

/**
 * Lays an entire subtree out as an indented outline — the shape of a file tree.
 *
 * This exists so a narrow screen can still fold a whole subtree into one stop.
 * A subtree's true geometry is wide and radial and will not fit a phone, but the
 * same nodes as an indented list will, and depth is still legible as indent.
 * Visit order is preserved exactly, since the walk is the same pre-order the
 * presentation uses.
 */
export function outlinePlacements(
  root: MapNode,
  sizeOf: SizeLookup,
  options: OutlineOptions = {},
): Map<string, Placement> {
  const { indent, rowGap } = { ...OUTLINE_DEFAULTS, ...options }

  const placements = new Map<string, Placement>()
  let y = root.y

  const walk = (node: MapNode, depth: number) => {
    placements.set(node.id, { x: root.x + depth * indent, y })
    y += sizeOf(node).height + rowGap
    for (const child of node.children) walk(child, depth + 1)
  }

  walk(root, 0)
  return placements
}

/** Bounding box of `nodes` at their placed positions. */
export function placementBounds(
  nodes: MapNode[],
  placements: Map<string, Placement>,
  sizeOf: SizeLookup,
): Rect {
  const rects = nodes.flatMap<Rect>((node) => {
    const at = placements.get(node.id)
    if (!at) return []
    const size = sizeOf(node)
    return [{ x: at.x, y: at.y, width: size.width, height: size.height }]
  })
  return unionRects(rects)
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
