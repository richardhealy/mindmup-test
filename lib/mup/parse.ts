import { orderRanks, sideOf } from './order'
import type { CrossLink, MapModel, MapNode, NodeKind } from './types'

type Json = Record<string, unknown>

function asObject(value: unknown): Json | null {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as Json)
    : null
}

function kindOf(attr: Json): NodeKind {
  const kind = attr.kind
  return kind === 'sticky' || kind === 'image' ? kind : 'default'
}

function explicitSizeOf(attr: Json): MapNode['explicitSize'] {
  const style = asObject(attr.style)
  const width = style?.width
  const height = style?.height
  return typeof width === 'number' && typeof height === 'number'
    ? { width, height }
    : null
}

function noteOf(attr: Json): string | null {
  const note = asObject(attr.note)
  return typeof note?.text === 'string' ? note.text : null
}

function imageUrlOf(attr: Json): string | null {
  const icon = asObject(attr.icon)
  return typeof icon?.url === 'string' ? icon.url : null
}

function attachmentNameOf(attr: Json): string | null {
  const attachment = asObject(attr.attachment)
  return typeof attachment?.name === 'string' ? attachment.name : null
}

function parseNode(
  raw: Json,
  rank: number,
  depth: number,
  parentId: string | null,
  index: Map<string, MapNode>,
): MapNode {
  const attr = asObject(raw.attr) ?? {}
  const position = Array.isArray(attr.position) ? attr.position : []
  const id = typeof raw.id === 'string' ? raw.id : `node-${index.size}`

  const node: MapNode = {
    id,
    title: typeof raw.title === 'string' ? raw.title : '',
    rank,
    side: sideOf(rank),
    x: typeof position[0] === 'number' ? position[0] : 0,
    y: typeof position[1] === 'number' ? position[1] : 0,
    depth,
    kind: kindOf(attr),
    explicitSize: explicitSizeOf(attr),
    note: noteOf(attr),
    imageUrl: imageUrlOf(attr),
    attachmentName: attachmentNameOf(attr),
    parentId,
    children: [],
  }

  index.set(id, node)
  node.children = parseChildren(raw.ideas, depth + 1, id, index)
  return node
}

function parseChildren(
  ideas: unknown,
  depth: number,
  parentId: string | null,
  index: Map<string, MapNode>,
): MapNode[] {
  const bag = asObject(ideas)
  if (!bag) return []

  // Keys are the numeric ranks. Keep the original string so lookup survives
  // any key that does not round-trip through Number (e.g. "1.50").
  const entries = Object.keys(bag)
    .map((key) => ({ key, rank: Number(key) }))
    .filter(({ rank }) => Number.isFinite(rank))

  const byRank = new Map(entries.map(({ key, rank }) => [rank, key]))

  return orderRanks(entries.map((e) => e.rank)).flatMap((rank) => {
    const key = byRank.get(rank)
    const child = key === undefined ? null : asObject(bag[key])
    return child ? [parseNode(child, rank, depth, parentId, index)] : []
  })
}

function parseLinks(raw: unknown): CrossLink[] {
  if (!Array.isArray(raw)) return []
  return raw.flatMap((entry) => {
    const link = asObject(entry)
    return typeof link?.ideaIdFrom === 'string' && typeof link.ideaIdTo === 'string'
      ? [{ fromId: link.ideaIdFrom, toId: link.ideaIdTo }]
      : []
  })
}

export function parseMup(raw: unknown): MapModel {
  const doc = asObject(raw)
  if (!doc) throw new Error('Not a MindMup map: expected a JSON object')
  if (!asObject(doc.ideas)) throw new Error('Not a MindMup map: missing `ideas`')

  const nodesById = new Map<string, MapNode>()
  const roots = parseChildren(doc.ideas, 0, null, nodesById)
  if (roots.length === 0) throw new Error('Map has no root ideas')

  return {
    id: typeof doc.id === 'string' ? doc.id : 'map',
    title: typeof doc.title === 'string' ? doc.title : 'Untitled map',
    roots,
    links: parseLinks(doc.links),
    nodesById,
  }
}
