import type { MapModel, MapNode, Rect } from '../mup/types'
import {
  MAX_DEPTH_BELOW_FOCUS,
  MAX_FRAME_DEPTH,
  MAX_FRAME_NODES,
  MIN_READABLE_PX,
} from './constants'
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

/** Levels of descendants beneath `node`. A leaf is 0, a parent of leaves is 1. */
function depthBelow(node: MapNode): number {
  if (node.children.length === 0) return 0
  return 1 + Math.max(...node.children.map(depthBelow))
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

  /**
   * How many levels below its focus a single stop may show.
   *
   * Legibility alone turned out not to be enough. The Cognitive Biases subtree
   * renders at 14.5px — comfortably readable — so the readability rule folded
   * all 21 of its nodes into one stop, which is a wall rather than a beat.
   * Readable and presentable are different questions.
   *
   * Neither measure works alone. Capping *nodes* alone shatters the SaaS map
   * from 11 stops into 32, because a parent with thirteen leaf children is one
   * idea — a list — not thirteen. Capping *levels* alone at 2 takes the
   * Critical Thinking map to 104 stops with a median of 2 nodes each, because
   * that map is full of `topic → subtopic → misconception → why` chains that
   * each collapse into a scatter of tiny slides.
   *
   * A slide is too much when it is *both* deep and large, so both limits apply
   * together.
   */
  maxDepthBelow?: number

  /** Most nodes one stop may show. Applies together with `maxDepthBelow`. */
  maxFrameNodes?: number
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
  const maxDepthBelow = options.maxDepthBelow ?? MAX_DEPTH_BELOW_FOCUS
  const maxFrameNodes = options.maxFrameNodes ?? MAX_FRAME_NODES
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

    // A stop must be readable *and* presentable. Those are different tests:
    // Cognitive Biases passes the first at 14.5px and fails the second, being
    // 21 nodes across four levels.
    const presentable =
      depthBelow(node) <= maxDepthBelow && subtreeNodes(node).length <= maxFrameNodes

    const foldable =
      node.children.length === 0 ||
      depth >= MAX_FRAME_DEPTH ||
      (isReadable(full, viewport) && presentable)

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
