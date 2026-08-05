import type { MapModel, MapNode } from '@/lib/mup/types'

/**
 * A node with sensible defaults, so a test states only what it cares about.
 * Mirrors the `node()` helpers in the lib suite rather than inventing a
 * different shape for components.
 */
export function node(partial: Partial<MapNode> & { id: string }): MapNode {
  return {
    title: partial.id,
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

/**
 * Builds a model from root nodes, deriving `nodesById` the way `parseMup` does
 * so components see the same invariants they see in the app.
 */
export function model(roots: MapNode[], links: MapModel['links'] = []): MapModel {
  const nodesById = new Map<string, MapNode>()
  const walk = (n: MapNode) => {
    nodesById.set(n.id, n)
    n.children.forEach(walk)
  }
  roots.forEach(walk)
  return { id: 'test-map', title: 'Test Map', roots, links, nodesById }
}

/**
 * A parent with `count` children, wired up with parent ids, depths and the
 * ~80px vertical spacing the real maps bake in.
 */
export function tree(count: number, parentId = 'root'): MapModel {
  const children = Array.from({ length: count }, (_, i) =>
    node({
      id: `${parentId}-child-${i}`,
      title: `Child ${i}`,
      depth: 1,
      parentId,
      x: 200,
      y: i * 80,
    }),
  )
  return model([node({ id: parentId, title: 'Root', children })])
}
