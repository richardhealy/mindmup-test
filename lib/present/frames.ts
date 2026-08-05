import type { MapModel, MapNode, Rect } from '../mup/types'
import { MAX_FRAME_DEPTH, MIN_READABLE_PX } from './constants'
import { boundsOfNodes, subtreeBounds, subtreeNodes } from './geometry'
import { effectiveFontPx, type Viewport } from './camera'

export type FrameKind = 'overview' | 'subtree' | 'shallow'

export interface Frame {
  id: string
  kind: FrameKind
  /** null only for the opening overview. */
  focusId: string | null
  nodeIds: string[]
  bounds: Rect
  /** Node titles from root to focus, for the breadcrumb. */
  path: string[]
  label: string
}

function isReadable(bounds: Rect, viewport: Viewport): boolean {
  return effectiveFontPx(bounds, viewport) >= MIN_READABLE_PX
}

export interface FrameOptions {
  /**
   * How big a subtree will actually be *once rendered*. Defaults to its true
   * baked-in geometry, which is right when we draw the real map. Portrait draws
   * subtrees as indented outlines instead, and must be judged on those bounds —
   * otherwise the rule rejects layouts it was never going to draw and shatters
   * the deck into hundreds of stops.
   */
  measureSubtree?: (node: MapNode) => Rect
}

/**
 * Segment the map into stops. A subtree that stays readable at viewport size
 * becomes a single stop; one that does not becomes a shallow overview of the
 * node and its immediate children, and each child is then visited in turn.
 *
 * The deck's shape is therefore derived from readability rather than from how
 * deeply the author happened to nest things — which matters because the sample
 * maps range from depth 2 to depth 10.
 */
export function buildFrames(
  model: MapModel,
  viewport: Viewport,
  options: FrameOptions = {},
): Frame[] {
  const measureSubtree = options.measureSubtree ?? subtreeBounds
  const allNodes = model.roots.flatMap(subtreeNodes)
  const frames: Frame[] = [
    {
      id: 'overview',
      kind: 'overview',
      focusId: null,
      nodeIds: allNodes.map((n) => n.id),
      bounds: boundsOfNodes(allNodes),
      path: [],
      label: model.title,
    },
  ]

  const visit = (node: MapNode, path: string[], depth: number): void => {
    const trail = [...path, node.title]
    const full = measureSubtree(node)

    const foldable =
      node.children.length === 0 ||
      depth >= MAX_FRAME_DEPTH ||
      isReadable(full, viewport)

    if (foldable) {
      const nodes = subtreeNodes(node)
      frames.push({
        id: `subtree:${node.id}`,
        kind: 'subtree',
        focusId: node.id,
        nodeIds: nodes.map((n) => n.id),
        bounds: full,
        path: trail,
        label: node.title || '(untitled)',
      })
      return
    }

    const shallow = [node, ...node.children]
    frames.push({
      id: `shallow:${node.id}`,
      kind: 'shallow',
      focusId: node.id,
      nodeIds: shallow.map((n) => n.id),
      bounds: boundsOfNodes(shallow),
      path: trail,
      label: node.title || '(untitled)',
    })

    for (const child of node.children) visit(child, trail, depth + 1)
  }

  for (const root of model.roots) visit(root, [], 0)
  return frames
}
