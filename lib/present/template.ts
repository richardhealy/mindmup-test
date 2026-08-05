import type { MapModel, MapNode } from '../mup/types'

/**
 * Recognising scaffolding.
 *
 * The Critical Thinking map looks like 222 ideas. It is closer to 112, plus a
 * teaching template stamped onto many of them: "Example" appears 39 times,
 * "Common Misconception" 27, "Why people believe it" 27, "Discussion Question"
 * 17 — 110 nodes, half the map, carrying four labels. 89 of its 107 leaves have
 * a title used elsewhere.
 *
 * Presented as first-class content, that scaffolding dominates: it generates its
 * own stops, competes for space on every slide, and makes the map feel vast.
 * Presented as *supporting detail attached to the idea it belongs to*, the map
 * returns to its real size.
 *
 * This is deliberately conservative. It is a heuristic, and a heuristic that
 * demotes real content is worse than one that misses some scaffolding, so it
 * requires a title to recur well above chance *and* the subtree beneath it to be
 * shallow. The SaaS map (7% repeated titles, max 3 occurrences) is untouched.
 */

export interface TemplateOptions {
  /** How many times a title must recur. Defaults to ~2% of the map, min 4. */
  minOccurrences?: number
  /** Deepest subtree a template node may head. Guards against demoting a real branch. */
  maxDepth?: number
  /** Share of a label's occurrences that must be shallow for it to read as scaffolding. */
  minShallowShare?: number
}

const DEFAULT_MAX_DEPTH = 2

/**
 * A label qualifies on the balance of its occurrences, but each *node* is judged
 * on its own depth. In the course map every scaffold label has one or two
 * outliers where the author hung real content underneath — "Why people believe
 * it" is a leaf 26 times and once has an entire sub-branch below it. Judging per
 * title would throw away 26 genuine scaffold nodes to protect one exception;
 * judging per node keeps both answers right.
 */
const DEFAULT_MIN_SHALLOW_SHARE = 0.8

function depthBelow(node: MapNode): number {
  if (node.children.length === 0) return 0
  return 1 + Math.max(...node.children.map(depthBelow))
}

export function defaultMinOccurrences(nodeCount: number): number {
  return Math.max(4, Math.ceil(nodeCount * 0.02))
}

/** Titles that recur often enough, and shallowly enough, to read as scaffolding. */
export function detectTemplateTitles(
  model: MapModel,
  options: TemplateOptions = {},
): Set<string> {
  const nodes = [...model.nodesById.values()]
  const minOccurrences = options.minOccurrences ?? defaultMinOccurrences(nodes.length)
  const maxDepth = options.maxDepth ?? DEFAULT_MAX_DEPTH
  const minShallowShare = options.minShallowShare ?? DEFAULT_MIN_SHALLOW_SHARE

  const byTitle = new Map<string, MapNode[]>()
  for (const node of nodes) {
    if (node.title.length === 0) continue
    const list = byTitle.get(node.title)
    if (list) list.push(node)
    else byTitle.set(node.title, [node])
  }

  const templates = new Set<string>()
  for (const [title, group] of byTitle) {
    if (group.length < minOccurrences) continue
    const shallow = group.filter((node) => depthBelow(node) <= maxDepth).length
    if (shallow / group.length < minShallowShare) continue
    templates.add(title)
  }
  return templates
}

/**
 * Ids of every node inside a template chain — the template-titled node itself
 * and everything beneath it. These are shown as supporting detail rather than as
 * nodes in their own right.
 *
 * A root is never demoted, however its title reads.
 */
export function templateNodeIds(
  model: MapModel,
  titles: Set<string>,
  options: TemplateOptions = {},
): Set<string> {
  const maxDepth = options.maxDepth ?? DEFAULT_MAX_DEPTH
  const ids = new Set<string>()

  const collect = (node: MapNode) => {
    ids.add(node.id)
    node.children.forEach(collect)
  }

  const walk = (node: MapNode) => {
    // Judged per node, not per title: a scaffold label heading a deep subtree is
    // an author using it for real content, and keeps its full treatment.
    const isHead =
      node.parentId !== null && titles.has(node.title) && depthBelow(node) <= maxDepth

    if (isHead) {
      collect(node)
      return
    }
    node.children.forEach(walk)
  }

  model.roots.forEach(walk)
  return ids
}

export interface PrunedMap {
  model: MapModel
  /** Trails of demoted detail, keyed by the id of the node they hang off. */
  supporting: Map<string, string[][]>
}

/**
 * Removes the scaffold from the tree, returning the map as it should be
 * *presented* plus the detail that was lifted out of it.
 *
 * Pruning the model once is far less invasive than teaching segmentation,
 * geometry, the camera and the canvas each to skip a set of ids — everything
 * downstream simply sees a smaller map, and nothing has to agree about what is
 * hidden.
 */
export function pruneTemplates(model: MapModel, templateIds: Set<string>): PrunedMap {
  if (templateIds.size === 0) {
    return { model, supporting: new Map() }
  }

  const supporting = new Map<string, string[][]>()
  const nodesById = new Map<string, MapNode>()

  const clone = (node: MapNode): MapNode => {
    const kept = node.children.filter((child) => !templateIds.has(child.id))
    const demoted = supportingDetail(node, templateIds)
    if (demoted.length > 0) {
      supporting.set(
        node.id,
        demoted.map((d) => d.trail),
      )
    }

    const copy: MapNode = { ...node, children: kept.map(clone) }
    nodesById.set(copy.id, copy)
    return copy
  }

  const roots = model.roots.map(clone)
  return {
    model: { ...model, roots, nodesById },
    supporting,
  }
}

/**
 * The supporting detail hanging off `node` — its template-headed children, each
 * with the chain beneath it flattened into a readable trail.
 */
export function supportingDetail(
  node: MapNode,
  templateIds: Set<string>,
): { id: string; trail: string[] }[] {
  return node.children
    .filter((child) => templateIds.has(child.id))
    .map((child) => {
      const trail: string[] = []
      let cursor: MapNode | undefined = child
      while (cursor) {
        trail.push(cursor.title)
        cursor = cursor.children[0]
      }
      return { id: child.id, trail }
    })
}
