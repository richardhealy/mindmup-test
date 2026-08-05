import type { MapModel, MapNode } from '../../mup/types'
import type { Step } from '../style'

/**
 * No depth cap by default.
 *
 * A capped deck was the first design, on the assumption that a node beyond the
 * cap would still surface in its parent's outline. That is false: a node's
 * children are revealed *only* by its own outline, so cutting descent drops
 * every node below the cut — 39 of them on the Critical Thinking map at depth 4.
 *
 * The cost of not capping is length: that map runs to 335 steps. That is the
 * honest shape of a node-by-node pitch through 222 nodes, and the picker shows
 * the count up front. `maxDepth` remains available for a deliberately shorter
 * deck, and it does lose the nodes below it.
 */
export const CINEMATIC_MAX_DEPTH = Number.POSITIVE_INFINITY

export type CinematicStep = Step &
  (
    | { kind: 'cover'; nodeId: string }
    | { kind: 'outline'; nodeId: string; revealed: number }
  )

export interface CinematicOptions {
  maxDepth?: number
}

/**
 * Builds the beats of a cinematic deck. For a node N:
 *
 *   1. a cover — N's icon and title, alone on screen
 *   2. one outline step per child, revealing them cumulatively
 *   3. descend into each child in visit order
 *
 * Childless nodes produce nothing: they have already been revealed in their
 * parent's outline, so a slide of their own would just repeat it.
 */
export function buildCinematicSteps(
  model: MapModel,
  options: CinematicOptions = {},
): CinematicStep[] {
  const maxDepth = options.maxDepth ?? CINEMATIC_MAX_DEPTH
  const steps: CinematicStep[] = []

  const visit = (node: MapNode, path: string[], depth: number) => {
    const trail = [...path, node.title]
    const label = node.title || '(untitled)'

    steps.push({
      id: `cover:${node.id}`,
      kind: 'cover',
      nodeId: node.id,
      focusId: node.id,
      path: trail,
      label,
    })

    if (node.children.length === 0) return

    node.children.forEach((_, i) => {
      steps.push({
        id: `outline:${node.id}:${i + 1}`,
        kind: 'outline',
        nodeId: node.id,
        revealed: i + 1,
        focusId: node.id,
        path: trail,
        label,
      })
    })

    if (depth + 1 >= maxDepth) return
    for (const child of node.children) {
      if (child.children.length > 0) visit(child, trail, depth + 1)
    }
  }

  for (const root of model.roots) visit(root, [], 0)
  return steps
}
