export type { Side } from './order'
import type { Side } from './order'

export type NodeKind = 'default' | 'sticky' | 'image'

export interface Rect {
  x: number
  y: number
  width: number
  height: number
}

export interface MapNode {
  id: string
  title: string
  /** Numeric key from the parent's `ideas` object. Sign encodes the side. */
  rank: number
  side: Side
  x: number
  y: number
  /** 0 for roots. */
  depth: number
  kind: NodeKind
  /** Present only on specially-styled nodes (sticky, image). */
  explicitSize: { width: number; height: number } | null
  note: string | null
  imageUrl: string | null
  attachmentName: string | null
  parentId: string | null
  children: MapNode[]
}

export interface CrossLink {
  fromId: string
  toId: string
}

export interface MapModel {
  id: string
  title: string
  /** Ordered by rank. The Critical Thinking sample has two. */
  roots: MapNode[]
  links: CrossLink[]
  nodesById: Map<string, MapNode>
}
