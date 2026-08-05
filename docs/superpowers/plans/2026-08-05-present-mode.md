# MindMup Present Mode Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a prototype Present Mode for MindMup that presents a `.mup` mind map as a slide-style presentation, where each slide is a camera position over the real map rather than an abstract text slide.

**Architecture:** The `.mup` format bakes absolute `[x, y]` coordinates into every node, so no layout engine is needed — the map renders as absolutely-positioned nodes with SVG connectors. A "slide" is a camera state (scale + translate) framing one subtree. The deck is derived from *legibility*: a subtree that stays readable at viewport size becomes one stop; one that does not splits into a shallow overview plus recursion into its children. All segmentation, ordering, geometry, and camera maths live in pure modules with unit tests; React only renders their output.

**Tech Stack:** Next.js 15 (App Router), React 19, TypeScript 5, Tailwind CSS 4, Vitest 3 (node environment — pure modules only), deployed to Vercel.

**Reference spec:** `docs/superpowers/specs/2026-08-05-mindmup-present-mode-design.md`

## Global Constraints

- **Time ceiling: 10 hours total.** If a task overruns badly, simplify it and note the simplification in the writeup — the writeup is a graded deliverable.
- **Only the structures present in the three sample maps need support.** Do not generalise the parser beyond them.
- `formatVersion` in all three samples is `3`. Parse defensively but do not branch on other versions.
- Node ids are unique UUID strings across all three maps — safe to use as React keys and map keys.
- Child order comes from the **numeric object keys** of `ideas`, not array order. Negative rank = left side.
- **All pure modules must be pure**: no DOM access, no React imports, no `Date.now()`. They are tested in Vitest's `node` environment.
- The readability threshold is one named constant `MIN_READABLE_PX = 11`, defined once in `lib/present/constants.ts`. No magic numbers scattered across modules.
- Base theme font size is `19` px (`theme.node[].text.font.sizePx` in all three samples). Defined as `BASE_FONT_PX` in the same constants file.
- Commit after every task.

---

## File Structure

| File | Responsibility |
|---|---|
| `lib/mup/types.ts` | `MapModel`, `MapNode`, `Rect`, `CrossLink` types. No logic. |
| `lib/mup/order.ts` | Child ordering rules from numeric ranks. Pure. |
| `lib/mup/parse.ts` | Raw `.mup` JSON → `MapModel`. Owns all format quirks. Pure. |
| `lib/present/constants.ts` | `MIN_READABLE_PX`, `BASE_FONT_PX`, `MAX_FRAME_DEPTH`, `MAX_SCALE`, `FRAME_PADDING_PX`, `CHAR_WIDTH_PX`. |
| `lib/present/geometry.ts` | Node size estimation, subtree bounding boxes. Pure. |
| `lib/present/frames.ts` | `MapModel` → `Frame[]`. The segmentation rule. Pure. |
| `lib/present/camera.ts` | `Frame` + viewport → `{scale, tx, ty}`. Pure. |
| `components/MapCanvas.tsx` | Renders nodes at absolute positions + SVG connectors. Knows nothing about slides. |
| `components/Presenter.tsx` | State machine: current index, keyboard, camera transform. |
| `components/Chrome.tsx` | Breadcrumb, counter, progress bar, prev/next buttons. |
| `components/DetailPanel.tsx` | Note / image / attachment overlay for the focused node. |
| `app/page.tsx` | Map picker → Presenter. |
| `maps/*.json` | The three sample maps, copied from `specs/` with `.json` extensions. |

---

## Task 1: Scaffold the project with a passing test harness

**Files:**
- Create: `package.json`, `tsconfig.json`, `next.config.ts`, `vitest.config.ts`, `app/layout.tsx`, `app/page.tsx`, `app/globals.css`
- Create: `lib/present/constants.ts`
- Test: `lib/present/constants.test.ts`

**Interfaces:**
- Consumes: nothing.
- Produces: a working `npm test` and `npm run dev`; the constants `MIN_READABLE_PX: number`, `BASE_FONT_PX: number`, `MAX_FRAME_DEPTH: number`, `MAX_SCALE: number`, `FRAME_PADDING_PX: number`, `CHAR_WIDTH_PX: number`.

- [ ] **Step 1: Initialise the Next.js app**

Run in the repo root. The `.` target installs into the current directory.

```bash
npx create-next-app@latest . --typescript --tailwind --eslint --app --no-src-dir --import-alias "@/*" --use-npm --yes
```

- [ ] **Step 2: Initialise git and make the baseline commit**

The repo is not yet a git repository, and source history is part of the deliverable.

```bash
git init
git add -A
git commit -m "chore: scaffold Next.js app"
```

- [ ] **Step 3: Install the test toolchain**

```bash
npm install -D vitest@^3 vite-tsconfig-paths@^5
```

- [ ] **Step 4: Create `vitest.config.ts`**

Node environment only — every test in this plan covers a pure module, so jsdom is unnecessary weight.

```ts
import { defineConfig } from 'vitest/config'
import tsconfigPaths from 'vite-tsconfig-paths'

export default defineConfig({
  plugins: [tsconfigPaths()],
  test: {
    environment: 'node',
    include: ['lib/**/*.test.ts'],
  },
})
```

- [ ] **Step 5: Add the test script to `package.json`**

Add to the `"scripts"` object:

```json
"test": "vitest run",
"test:watch": "vitest"
```

- [ ] **Step 6: Write the failing test**

Create `lib/present/constants.test.ts`:

```ts
import { describe, it, expect } from 'vitest'
import {
  MIN_READABLE_PX,
  BASE_FONT_PX,
  MAX_FRAME_DEPTH,
  MAX_SCALE,
  FRAME_PADDING_PX,
  CHAR_WIDTH_PX,
} from './constants'

describe('constants', () => {
  it('defines a readability threshold below the base font size', () => {
    expect(MIN_READABLE_PX).toBeGreaterThan(0)
    expect(MIN_READABLE_PX).toBeLessThan(BASE_FONT_PX)
  })

  it('defines sane framing and scale bounds', () => {
    expect(MAX_FRAME_DEPTH).toBeGreaterThanOrEqual(3)
    expect(MAX_SCALE).toBeGreaterThan(1)
    expect(FRAME_PADDING_PX).toBeGreaterThan(0)
    expect(CHAR_WIDTH_PX).toBeGreaterThan(0)
  })
})
```

- [ ] **Step 7: Run the test to verify it fails**

Run: `npm test`
Expected: FAIL — `Failed to resolve import "./constants"`.

- [ ] **Step 8: Write the implementation**

Create `lib/present/constants.ts`:

```ts
/** Smallest on-screen font size we consider readable by an audience. */
export const MIN_READABLE_PX = 11

/** Base node font size from the sample maps' theme (theme.node[].text.font.sizePx). */
export const BASE_FONT_PX = 19

/** Safety net against pathological geometry producing endless recursion. */
export const MAX_FRAME_DEPTH = 6

/** Never zoom in past this, or small subtrees look absurdly magnified. */
export const MAX_SCALE = 1.6

/** Breathing room around a framed subtree, in screen pixels. */
export const FRAME_PADDING_PX = 80

/** Rough advance width per character at BASE_FONT_PX, for estimating node widths. */
export const CHAR_WIDTH_PX = 8.5
```

- [ ] **Step 9: Run the test to verify it passes**

Run: `npm test`
Expected: PASS — 2 tests.

- [ ] **Step 10: Copy the sample maps in as importable JSON**

Static JSON import at build time avoids any fetch/loading state.

```bash
mkdir -p maps
cp "specs/Personal Productivity System ~30 Nodes.mup" maps/productivity.json
cp "specs/Launching a SaaS Product ~100 Nodes.mup" maps/saas.json
cp "specs/Critical Thinking & Problem Solving ~200 Nodes.mup" maps/critical-thinking.json
```

- [ ] **Step 11: Enable JSON module imports**

In `tsconfig.json`, ensure `compilerOptions` contains:

```json
"resolveJsonModule": true
```

- [ ] **Step 12: Commit**

```bash
git add -A
git commit -m "test: add vitest harness and presentation constants"
```

---

## Task 2: Child ordering from numeric ranks

**Files:**
- Create: `lib/mup/order.ts`
- Test: `lib/mup/order.test.ts`

**Interfaces:**
- Consumes: nothing.
- Produces: `sideOf(rank: number): 'left' | 'right'` and `orderRanks(ranks: number[]): number[]`.

Ordering rule from the spec: right-side children (positive rank) by ascending rank, then left-side children (negative rank) by ascending absolute rank. Each side reads top-to-bottom; right side comes first.

- [ ] **Step 1: Write the failing test**

Create `lib/mup/order.test.ts`. The mixed case uses map 3's real root ranks.

```ts
import { describe, it, expect } from 'vitest'
import { sideOf, orderRanks } from './order'

describe('sideOf', () => {
  it('treats positive ranks as right and negative as left', () => {
    expect(sideOf(1)).toBe('right')
    expect(sideOf(7.5)).toBe('right')
    expect(sideOf(-1)).toBe('left')
    expect(sideOf(-2.5)).toBe('left')
  })
})

describe('orderRanks', () => {
  it('orders right side ascending', () => {
    expect(orderRanks([4, 1, 7.5, 2])).toEqual([1, 2, 4, 7.5])
  })

  it('orders left side by ascending absolute rank', () => {
    expect(orderRanks([-2, -1, -1.75, -1.5])).toEqual([-1, -1.5, -1.75, -2])
  })

  it('puts the whole right side before the whole left side', () => {
    // Real root ranks from the Critical Thinking map.
    const ranks = [1, 2, 4, 5, 6, 7, 8, -1, -1.5, -1.75, -2, -2.5, -3, 7.5]
    expect(orderRanks(ranks)).toEqual([
      1, 2, 4, 5, 6, 7, 7.5, 8,
      -1, -1.5, -1.75, -2, -2.5, -3,
    ])
  })

  it('does not mutate its input', () => {
    const input = [3, 1, 2]
    orderRanks(input)
    expect(input).toEqual([3, 1, 2])
  })
})
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npx vitest run lib/mup/order.test.ts`
Expected: FAIL — `Failed to resolve import "./order"`.

- [ ] **Step 3: Write the implementation**

Create `lib/mup/order.ts`:

```ts
export type Side = 'left' | 'right'

/** Negative ranks sit on the left of a MindMup map, positive on the right. */
export function sideOf(rank: number): Side {
  return rank < 0 ? 'left' : 'right'
}

/**
 * Reading order for a node's children: the right side top-to-bottom,
 * then the left side top-to-bottom. Within each side, MindMup orders by
 * increasing distance from zero.
 */
export function orderRanks(ranks: number[]): number[] {
  const right = ranks.filter((r) => sideOf(r) === 'right').sort((a, b) => a - b)
  const left = ranks.filter((r) => sideOf(r) === 'left').sort((a, b) => b - a)
  return [...right, ...left]
}
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `npx vitest run lib/mup/order.test.ts`
Expected: PASS — 4 tests.

- [ ] **Step 5: Commit**

```bash
git add lib/mup/order.ts lib/mup/order.test.ts
git commit -m "feat: order map children by rank, right side before left"
```

---

## Task 3: Types and the `.mup` parser

**Files:**
- Create: `lib/mup/types.ts`, `lib/mup/parse.ts`
- Test: `lib/mup/parse.test.ts`

**Interfaces:**
- Consumes: `sideOf`, `orderRanks` from `lib/mup/order.ts`.
- Produces:
  - `type Side = 'left' | 'right'` (re-exported from order)
  - `type NodeKind = 'default' | 'sticky' | 'image'`
  - `interface Rect { x: number; y: number; width: number; height: number }`
  - `interface MapNode` — fields: `id: string`, `title: string`, `rank: number`, `side: Side`, `x: number`, `y: number`, `depth: number`, `kind: NodeKind`, `explicitSize: { width: number; height: number } | null`, `note: string | null`, `imageUrl: string | null`, `attachmentName: string | null`, `parentId: string | null`, `children: MapNode[]`
  - `interface CrossLink { fromId: string; toId: string }`
  - `interface MapModel { id: string; title: string; roots: MapNode[]; links: CrossLink[]; nodesById: Map<string, MapNode> }`
  - `parseMup(raw: unknown): MapModel` — throws `Error` on unusable input.

- [ ] **Step 1: Write the failing test**

Create `lib/mup/parse.test.ts`. This tests against the real sample files, which is the point — synthetic fixtures would not have caught the two-root case.

```ts
import { describe, it, expect } from 'vitest'
import { parseMup } from './parse'
import type { MapNode } from './types'
import productivity from '../../maps/productivity.json'
import saas from '../../maps/saas.json'
import critical from '../../maps/critical-thinking.json'

function countNodes(nodes: MapNode[]): number {
  return nodes.reduce((n, node) => n + 1 + countNodes(node.children), 0)
}

function maxDepth(nodes: MapNode[]): number {
  return nodes.reduce((d, node) => Math.max(d, node.depth, maxDepth(node.children)), 0)
}

describe('parseMup', () => {
  it('parses the simple map', () => {
    const model = parseMup(productivity)
    expect(model.title).toBe('Personal Productivity System ~30 Nodes')
    expect(model.roots).toHaveLength(1)
    expect(countNodes(model.roots)).toBe(30)
    expect(maxDepth(model.roots)).toBe(2)
  })

  it('parses the medium map', () => {
    const model = parseMup(saas)
    expect(model.roots).toHaveLength(1)
    expect(countNodes(model.roots)).toBe(101)
    expect(maxDepth(model.roots)).toBe(4)
  })

  it('parses the complex map, including its second root', () => {
    const model = parseMup(critical)
    expect(model.roots).toHaveLength(2)
    expect(countNodes(model.roots)).toBe(222)
    expect(maxDepth(model.roots)).toBe(10)
    expect(model.roots[1].title).toBe('Simple sticky')
    expect(model.roots[1].kind).toBe('sticky')
  })

  it('indexes every node by id', () => {
    const model = parseMup(critical)
    expect(model.nodesById.size).toBe(222)
    expect(model.nodesById.get(model.roots[0].id)?.title).toBe(
      'Critical Thinking & Problem Solving',
    )
  })

  it('orders root children right side before left side', () => {
    const model = parseMup(critical)
    const titles = model.roots[0].children.map((c) => c.title)
    expect(titles[0]).toBe('Course Overview')
    expect(titles.at(-1)).toBe('AI')
    // 'Decision Making' has rank 7.5, so it sorts between 'Research' (7) and 8.
    expect(titles.indexOf('Decision Making')).toBeLessThan(titles.indexOf('Case Studies'))
  })

  it('extracts rich content', () => {
    const model = parseMup(critical)
    const withNote = [...model.nodesById.values()].filter((n) => n.note !== null)
    expect(withNote).toHaveLength(1)
    expect(withNote[0].title).toBe('Primary Sources')
    expect(withNote[0].note).toContain('simple note')

    const withImage = [...model.nodesById.values()].filter((n) => n.imageUrl !== null)
    expect(withImage).toHaveLength(1)
    expect(withImage[0].kind).toBe('image')
    expect(withImage[0].imageUrl).toMatch(/^data:image\//)

    const withAttachment = [...model.nodesById.values()].filter(
      (n) => n.attachmentName !== null,
    )
    expect(withAttachment).toHaveLength(1)
    expect(withAttachment[0].attachmentName).toBe('test.txt')
  })

  it('reads cross links', () => {
    expect(parseMup(critical).links).toHaveLength(2)
    expect(parseMup(productivity).links).toHaveLength(0)
  })

  it('sets parent ids and depths coherently', () => {
    const model = parseMup(saas)
    const root = model.roots[0]
    expect(root.parentId).toBeNull()
    expect(root.depth).toBe(0)
    for (const child of root.children) {
      expect(child.parentId).toBe(root.id)
      expect(child.depth).toBe(1)
    }
  })

  it('throws on unusable input', () => {
    expect(() => parseMup(null)).toThrow()
    expect(() => parseMup({})).toThrow()
    expect(() => parseMup({ ideas: 'nope' })).toThrow()
  })
})
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npx vitest run lib/mup/parse.test.ts`
Expected: FAIL — `Failed to resolve import "./parse"`.

- [ ] **Step 3: Write the types**

Create `lib/mup/types.ts`:

```ts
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
  /** Ordered by rank. Map 3 has two. */
  roots: MapNode[]
  links: CrossLink[]
  nodesById: Map<string, MapNode>
}
```

- [ ] **Step 4: Write the parser**

Create `lib/mup/parse.ts`:

```ts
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

  const ranks = Object.keys(bag)
    .map(Number)
    .filter((rank) => Number.isFinite(rank))

  return orderRanks(ranks).flatMap((rank) => {
    // Object keys are strings; recover the original key for lookup.
    const child = asObject(bag[String(rank)])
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
```

- [ ] **Step 5: Run the test to verify it passes**

Run: `npx vitest run lib/mup/parse.test.ts`
Expected: PASS — 9 tests.

Note the numeric-key round-trip in `parseChildren`: keys like `"-1.75"` survive `String(Number(k))`, but a key written `"1.50"` would not. No sample map has such a key; if a test fails here, that is the cause.

- [ ] **Step 6: Commit**

```bash
git add lib/mup/types.ts lib/mup/parse.ts lib/mup/parse.test.ts
git commit -m "feat: parse .mup files into a typed MapModel"
```

---

## Task 4: Node size estimation and subtree bounds

**Files:**
- Create: `lib/present/geometry.ts`
- Test: `lib/present/geometry.test.ts`

**Interfaces:**
- Consumes: `MapNode`, `Rect` from `lib/mup/types.ts`; constants from `lib/present/constants.ts`.
- Produces:
  - `estimateNodeSize(node: MapNode): { width: number; height: number }`
  - `nodeRect(node: MapNode): Rect`
  - `unionRects(rects: Rect[]): Rect` — throws on empty input
  - `subtreeNodes(node: MapNode): MapNode[]` — the node plus all descendants, pre-order
  - `subtreeBounds(node: MapNode): Rect`
  - `boundsOfNodes(nodes: MapNode[]): Rect`

These estimates only need to be good enough to drive a zoom decision — exact connector endpoints are measured from the DOM in Task 7.

- [ ] **Step 1: Write the failing test**

Create `lib/present/geometry.test.ts`:

```ts
import { describe, it, expect } from 'vitest'
import { parseMup } from '../mup/parse'
import {
  estimateNodeSize,
  nodeRect,
  unionRects,
  subtreeNodes,
  subtreeBounds,
  boundsOfNodes,
} from './geometry'
import type { MapNode } from '../mup/types'
import critical from '../../maps/critical-thinking.json'
import productivity from '../../maps/productivity.json'

function node(partial: Partial<MapNode>): MapNode {
  return {
    id: 'n', title: '', rank: 1, side: 'right', x: 0, y: 0, depth: 0,
    kind: 'default', explicitSize: null, note: null, imageUrl: null,
    attachmentName: null, parentId: null, children: [],
    ...partial,
  }
}

describe('estimateNodeSize', () => {
  it('prefers an explicit size when present', () => {
    const sticky = node({ explicitSize: { width: 172, height: 150 } })
    expect(estimateNodeSize(sticky)).toEqual({ width: 172, height: 150 })
  })

  it('grows with title length', () => {
    const short = estimateNodeSize(node({ title: 'AI' }))
    const long = estimateNodeSize(node({ title: 'Areas of Responsibility' }))
    expect(long.width).toBeGreaterThan(short.width)
  })

  it('gives every node a positive size', () => {
    const size = estimateNodeSize(node({ title: '' }))
    expect(size.width).toBeGreaterThan(0)
    expect(size.height).toBeGreaterThan(0)
  })
})

describe('unionRects', () => {
  it('covers all input rects', () => {
    const union = unionRects([
      { x: 0, y: 0, width: 10, height: 10 },
      { x: 100, y: -50, width: 10, height: 10 },
    ])
    expect(union).toEqual({ x: 0, y: -50, width: 110, height: 60 })
  })

  it('throws on empty input', () => {
    expect(() => unionRects([])).toThrow()
  })
})

describe('subtreeNodes', () => {
  it('includes the node itself and every descendant', () => {
    const model = parseMup(productivity)
    expect(subtreeNodes(model.roots[0])).toHaveLength(30)
  })
})

describe('subtreeBounds', () => {
  it('contains the node rect', () => {
    const model = parseMup(critical)
    const root = model.roots[0]
    const bounds = subtreeBounds(root)
    const own = nodeRect(root)
    expect(bounds.x).toBeLessThanOrEqual(own.x)
    expect(bounds.y).toBeLessThanOrEqual(own.y)
    expect(bounds.width).toBeGreaterThanOrEqual(own.width)
  })

  it('is larger for an ancestor than for its child', () => {
    const model = parseMup(critical)
    const root = model.roots[0]
    const child = root.children[0]
    expect(subtreeBounds(root).width).toBeGreaterThan(subtreeBounds(child).width)
  })

  it('handles a childless node', () => {
    const model = parseMup(critical)
    const sticky = model.roots[1]
    expect(sticky.children).toHaveLength(0)
    expect(subtreeBounds(sticky).width).toBeGreaterThan(0)
  })
})

describe('boundsOfNodes', () => {
  it('frames a node with only its immediate children', () => {
    const model = parseMup(productivity)
    const root = model.roots[0]
    const shallow = boundsOfNodes([root, ...root.children])
    expect(shallow.width).toBeLessThanOrEqual(subtreeBounds(root).width)
  })
})
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npx vitest run lib/present/geometry.test.ts`
Expected: FAIL — `Failed to resolve import "./geometry"`.

- [ ] **Step 3: Write the implementation**

Create `lib/present/geometry.ts`:

```ts
import type { MapNode, Rect } from '../mup/types'
import { BASE_FONT_PX, CHAR_WIDTH_PX } from './constants'

/** Theme padding from the sample maps (theme.node[].padding), both sides. */
const NODE_PADDING_PX = 16
const MIN_NODE_WIDTH_PX = 48

/**
 * Approximate rendered size. Exact sizes are only knowable after layout, and
 * these values exist purely to decide how far to zoom, so an estimate is fine.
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
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `npx vitest run lib/present/geometry.test.ts`
Expected: PASS — 9 tests.

- [ ] **Step 5: Commit**

```bash
git add lib/present/geometry.ts lib/present/geometry.test.ts
git commit -m "feat: estimate node sizes and subtree bounds"
```

---

## Task 5: The camera

**Files:**
- Create: `lib/present/camera.ts`
- Test: `lib/present/camera.test.ts`

**Interfaces:**
- Consumes: `Rect` from `lib/mup/types.ts`; `FRAME_PADDING_PX`, `MAX_SCALE`, `BASE_FONT_PX` from constants.
- Produces:
  - `interface Viewport { width: number; height: number }`
  - `interface Camera { scale: number; tx: number; ty: number }`
  - `fitScale(bounds: Rect, viewport: Viewport): number`
  - `effectiveFontPx(bounds: Rect, viewport: Viewport): number`
  - `cameraFor(bounds: Rect, viewport: Viewport): Camera`

The camera is built for a wrapper with `transform-origin: 0 0` and `transform: translate(tx px, ty px) scale(scale)`.

- [ ] **Step 1: Write the failing test**

Create `lib/present/camera.test.ts`:

```ts
import { describe, it, expect } from 'vitest'
import { fitScale, effectiveFontPx, cameraFor } from './camera'
import { MAX_SCALE, BASE_FONT_PX } from './constants'
import type { Rect } from '../mup/types'

const viewport = { width: 1200, height: 800 }

describe('fitScale', () => {
  it('shrinks content larger than the viewport', () => {
    const huge: Rect = { x: 0, y: 0, width: 12000, height: 8000 }
    expect(fitScale(huge, viewport)).toBeLessThan(1)
  })

  it('never exceeds the maximum scale', () => {
    const tiny: Rect = { x: 0, y: 0, width: 10, height: 10 }
    expect(fitScale(tiny, viewport)).toBeLessThanOrEqual(MAX_SCALE)
  })

  it('is constrained by the tighter of the two axes', () => {
    const wide: Rect = { x: 0, y: 0, width: 100000, height: 10 }
    const tall: Rect = { x: 0, y: 0, width: 10, height: 100000 }
    expect(fitScale(wide, viewport)).toBeLessThan(0.05)
    expect(fitScale(tall, viewport)).toBeLessThan(0.05)
  })

  it('always returns a positive finite scale', () => {
    const degenerate: Rect = { x: 0, y: 0, width: 0, height: 0 }
    const scale = fitScale(degenerate, viewport)
    expect(scale).toBeGreaterThan(0)
    expect(Number.isFinite(scale)).toBe(true)
  })
})

describe('effectiveFontPx', () => {
  it('reports the on-screen font size after fitting', () => {
    const small: Rect = { x: 0, y: 0, width: 100, height: 100 }
    expect(effectiveFontPx(small, viewport)).toBeCloseTo(BASE_FONT_PX * MAX_SCALE)
  })

  it('falls as content grows', () => {
    const small: Rect = { x: 0, y: 0, width: 1000, height: 700 }
    const large: Rect = { x: 0, y: 0, width: 20000, height: 14000 }
    expect(effectiveFontPx(large, viewport)).toBeLessThan(effectiveFontPx(small, viewport))
  })
})

describe('cameraFor', () => {
  it('centres the bounds in the viewport', () => {
    const bounds: Rect = { x: 100, y: 200, width: 400, height: 300 }
    const { scale, tx, ty } = cameraFor(bounds, viewport)

    const centreX = tx + scale * (bounds.x + bounds.width / 2)
    const centreY = ty + scale * (bounds.y + bounds.height / 2)

    expect(centreX).toBeCloseTo(viewport.width / 2)
    expect(centreY).toBeCloseTo(viewport.height / 2)
  })

  it('centres bounds with negative coordinates', () => {
    const bounds: Rect = { x: -3000, y: -2000, width: 500, height: 500 }
    const { scale, tx, ty } = cameraFor(bounds, viewport)
    const centreX = tx + scale * (bounds.x + bounds.width / 2)
    expect(centreX).toBeCloseTo(viewport.width / 2)
  })
})
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npx vitest run lib/present/camera.test.ts`
Expected: FAIL — `Failed to resolve import "./camera"`.

- [ ] **Step 3: Write the implementation**

Create `lib/present/camera.ts`:

```ts
import type { Rect } from '../mup/types'
import { BASE_FONT_PX, FRAME_PADDING_PX, MAX_SCALE } from './constants'

export interface Viewport {
  width: number
  height: number
}

export interface Camera {
  scale: number
  tx: number
  ty: number
}

/** Scale that fits `bounds` inside `viewport`, with padding, never zooming past MAX_SCALE. */
export function fitScale(bounds: Rect, viewport: Viewport): number {
  const usableWidth = Math.max(1, viewport.width - FRAME_PADDING_PX * 2)
  const usableHeight = Math.max(1, viewport.height - FRAME_PADDING_PX * 2)

  const byWidth = usableWidth / Math.max(1, bounds.width)
  const byHeight = usableHeight / Math.max(1, bounds.height)

  return Math.min(byWidth, byHeight, MAX_SCALE)
}

/** On-screen font size once `bounds` is fitted. This is what the readability rule tests. */
export function effectiveFontPx(bounds: Rect, viewport: Viewport): number {
  return BASE_FONT_PX * fitScale(bounds, viewport)
}

/** For a wrapper with `transform-origin: 0 0`. */
export function cameraFor(bounds: Rect, viewport: Viewport): Camera {
  const scale = fitScale(bounds, viewport)
  const centreX = bounds.x + bounds.width / 2
  const centreY = bounds.y + bounds.height / 2

  return {
    scale,
    tx: viewport.width / 2 - scale * centreX,
    ty: viewport.height / 2 - scale * centreY,
  }
}
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `npx vitest run lib/present/camera.test.ts`
Expected: PASS — 6 tests.

- [ ] **Step 5: Commit**

```bash
git add lib/present/camera.ts lib/present/camera.test.ts
git commit -m "feat: add fit-to-viewport camera maths"
```

---

## Task 6: Legibility-driven segmentation

**Files:**
- Create: `lib/present/frames.ts`
- Test: `lib/present/frames.test.ts`

**Interfaces:**
- Consumes: `MapModel`, `MapNode`, `Rect`; `subtreeNodes`, `subtreeBounds`, `boundsOfNodes` from geometry; `effectiveFontPx`, `Viewport` from camera; `MIN_READABLE_PX`, `MAX_FRAME_DEPTH` from constants.
- Produces:
  - `type FrameKind = 'overview' | 'subtree' | 'shallow'`
  - `interface Frame { id: string; kind: FrameKind; focusId: string | null; nodeIds: string[]; bounds: Rect; path: string[]; label: string }` — `path` is node **titles** from root to focus, for the breadcrumb.
  - `buildFrames(model: MapModel, viewport: Viewport): Frame[]`

The rule, from the spec: frame a whole subtree when it stays readable; otherwise emit a shallow frame (node + immediate children) and recurse into children.

**This is the task the whole prototype is judged on. Get the tests right first.**

- [ ] **Step 1: Write the failing test**

Create `lib/present/frames.test.ts`. Note the deliberate design of the coverage test — it excludes the overview frame, which would otherwise make the invariant vacuously true since the overview contains every node.

```ts
import { describe, it, expect } from 'vitest'
import { parseMup } from '../mup/parse'
import { buildFrames } from './frames'
import productivity from '../../maps/productivity.json'
import saas from '../../maps/saas.json'
import critical from '../../maps/critical-thinking.json'

const viewport = { width: 1440, height: 900 }
const maps = [
  { name: 'productivity', raw: productivity, nodes: 30 },
  { name: 'saas', raw: saas, nodes: 101 },
  { name: 'critical', raw: critical, nodes: 222 },
]

describe('buildFrames', () => {
  it('opens on an overview of the whole map', () => {
    const frames = buildFrames(parseMup(critical), viewport)
    expect(frames[0].kind).toBe('overview')
    expect(frames[0].nodeIds).toHaveLength(222)
    expect(frames[0].focusId).toBeNull()
  })

  for (const { name, raw, nodes } of maps) {
    describe(name, () => {
      it('covers every node in at least one non-overview frame', () => {
        // The critical invariant. Excluding the overview matters: the overview
        // contains every node, so including it would make this always pass.
        const model = parseMup(raw)
        const frames = buildFrames(model, viewport)
        const covered = new Set(
          frames.filter((f) => f.kind !== 'overview').flatMap((f) => f.nodeIds),
        )
        const missing = [...model.nodesById.keys()].filter((id) => !covered.has(id))
        expect(missing).toEqual([])
        expect(covered.size).toBe(nodes)
      })

      it('produces a presentable number of stops', () => {
        const frames = buildFrames(parseMup(raw), viewport)
        expect(frames.length).toBeGreaterThanOrEqual(3)
        expect(frames.length).toBeLessThanOrEqual(40)
      })

      it('gives every frame a label, unique id, and non-empty node list', () => {
        const frames = buildFrames(parseMup(raw), viewport)
        expect(new Set(frames.map((f) => f.id)).size).toBe(frames.length)
        for (const frame of frames) {
          expect(frame.label.length).toBeGreaterThan(0)
          expect(frame.nodeIds.length).toBeGreaterThan(0)
          expect(frame.bounds.width).toBeGreaterThan(0)
        }
      })

      it('gives every non-overview frame a breadcrumb path ending at its focus', () => {
        const model = parseMup(raw)
        const frames = buildFrames(model, viewport)
        for (const frame of frames.filter((f) => f.kind !== 'overview')) {
          expect(frame.path.length).toBeGreaterThan(0)
          expect(frame.path.at(-1)).toBe(model.nodesById.get(frame.focusId!)!.title)
        }
      })
    })
  }

  it('folds a shallow map into few stops', () => {
    // 30 nodes at depth 2 should not need many frames.
    const frames = buildFrames(parseMup(productivity), viewport)
    expect(frames.length).toBeLessThanOrEqual(10)
  })

  it('folds deep-but-small subtrees rather than emitting one frame per level', () => {
    // Map 3 reaches depth 10. A depth-driven rule would emit ~10 nested frames
    // along that chain; a legibility-driven rule should not.
    const frames = buildFrames(parseMup(critical), viewport)
    const maxPath = Math.max(...frames.map((f) => f.path.length))
    expect(maxPath).toBeLessThan(10)
  })

  it('emits a stop for every root, including the sticky', () => {
    const model = parseMup(critical)
    const frames = buildFrames(model, viewport)
    const stickyId = model.roots[1].id
    const covering = frames.filter(
      (f) => f.kind !== 'overview' && f.nodeIds.includes(stickyId),
    )
    expect(covering.length).toBeGreaterThan(0)
  })

  it('visits frames in reading order: right side before left', () => {
    const model = parseMup(critical)
    const frames = buildFrames(model, viewport)
    const labels = frames.map((f) => f.label)
    expect(labels.indexOf('Logic')).toBeLessThan(labels.indexOf('Case Studies'))
  })
})
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npx vitest run lib/present/frames.test.ts`
Expected: FAIL — `Failed to resolve import "./frames"`.

- [ ] **Step 3: Write the implementation**

Create `lib/present/frames.ts`:

```ts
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

/**
 * Segment the map into stops. A subtree that stays readable at viewport size
 * becomes a single stop; one that does not becomes a shallow overview of the
 * node and its immediate children, and each child is then visited in turn.
 */
export function buildFrames(model: MapModel, viewport: Viewport): Frame[] {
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
    const full = subtreeBounds(node)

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
```

- [ ] **Step 4: Run the tests**

Run: `npx vitest run lib/present/frames.test.ts`

**If the count or fold tests fail, that is expected the first time — this is the tuning step, not a bug hunt.** The dials, in order of preference:

1. `MIN_READABLE_PX` in `constants.ts` — lower it (say 9) to fold more aggressively and produce fewer stops; raise it for more, tighter stops.
2. `MAX_FRAME_DEPTH` — lower it to hard-cap recursion.

Print the real numbers before turning any dial:

```bash
npx vitest run lib/present/frames.test.ts --reporter=verbose
```

Record the final counts per map — they go in the writeup as evidence the rule works across all three.

- [ ] **Step 5: Verify all tests pass**

Run: `npm test`
Expected: PASS — every suite green.

- [ ] **Step 6: Commit**

```bash
git add lib/present/frames.ts lib/present/frames.test.ts lib/present/constants.ts
git commit -m "feat: segment maps into frames by legibility rather than depth"
```

---

## Task 7: Render the map

**Files:**
- Create: `components/MapCanvas.tsx`
- Modify: `app/globals.css`

**Interfaces:**
- Consumes: `MapModel`, `MapNode` from types.
- Produces: `<MapCanvas model activeIds onNodeClick />` where `activeIds: Set<string>`, `onNodeClick?: (id: string) => void`. Renders in the map's own coordinate space — the caller applies the camera transform.

Note this component does **not** use `estimateNodeSize`. Estimates exist only to drive zoom decisions in `frames.ts`; real rendering uses the browser's own layout and measures it, which is why connector endpoints come from `offsetWidth`/`offsetHeight`.

Nodes are positioned absolutely from their baked-in coordinates. Connectors are drawn from measured DOM rects, because most nodes have no explicit size.

- [ ] **Step 1: Write the component**

Create `components/MapCanvas.tsx`:

```tsx
'use client'

import { useLayoutEffect, useRef, useState } from 'react'
import type { MapModel, MapNode } from '@/lib/mup/types'

interface Props {
  model: MapModel
  activeIds: Set<string>
  onNodeClick?: (id: string) => void
}

interface Measured {
  cx: number
  cy: number
}

function flatten(nodes: MapNode[]): MapNode[] {
  return nodes.flatMap((n) => [n, ...flatten(n.children)])
}

export function MapCanvas({ model, activeIds, onNodeClick }: Props) {
  const nodes = flatten(model.roots)
  const refs = useRef(new Map<string, HTMLElement>())
  const [centres, setCentres] = useState(new Map<string, Measured>())

  // Most nodes carry no explicit size, so connector endpoints must be measured
  // after layout rather than computed from the file.
  useLayoutEffect(() => {
    const next = new Map<string, Measured>()
    for (const node of nodes) {
      const el = refs.current.get(node.id)
      if (!el) continue
      next.set(node.id, {
        cx: node.x + el.offsetWidth / 2,
        cy: node.y + el.offsetHeight / 2,
      })
    }
    setCentres(next)
  }, [model])

  const edges = nodes.flatMap((parent) =>
    parent.children.map((child) => ({ from: parent.id, to: child.id })),
  )

  const line = (fromId: string, toId: string) => {
    const a = centres.get(fromId)
    const b = centres.get(toId)
    return a && b ? { x1: a.cx, y1: a.cy, x2: b.cx, y2: b.cy } : null
  }

  return (
    <div className="relative">
      <svg className="pointer-events-none absolute overflow-visible" style={{ left: 0, top: 0 }}>
        {edges.map((edge) => {
          const l = line(edge.from, edge.to)
          if (!l) return null
          const lit = activeIds.has(edge.from) && activeIds.has(edge.to)
          return (
            <line
              key={`${edge.from}->${edge.to}`}
              {...l}
              stroke={lit ? '#2C2E33' : '#C9CBD1'}
              strokeWidth={lit ? 2 : 1}
            />
          )
        })}
        {model.links.map((link) => {
          const l = line(link.fromId, link.toId)
          if (!l) return null
          return (
            <line
              key={`x:${link.fromId}->${link.toId}`}
              {...l}
              stroke="#9AA0AA"
              strokeWidth={1.5}
              strokeDasharray="6 6"
            />
          )
        })}
      </svg>

      {nodes.map((node) => (
        <MapNodeView
          key={node.id}
          node={node}
          active={activeIds.has(node.id)}
          onClick={onNodeClick}
          register={(el) => {
            if (el) refs.current.set(node.id, el)
            else refs.current.delete(node.id)
          }}
        />
      ))}
    </div>
  )
}

function MapNodeView({
  node,
  active,
  onClick,
  register,
}: {
  node: MapNode
  active: boolean
  onClick?: (id: string) => void
  register: (el: HTMLElement | null) => void
}) {
  const size = node.explicitSize ?? undefined
  const isRoot = node.depth === 0 && node.kind === 'default'

  const palette = node.kind === 'sticky'
    ? 'bg-amber-100 text-stone-800'
    : isRoot
      ? 'bg-[#2C2E33] text-white'
      : 'bg-white text-[#2C2E33]'

  return (
    <div
      ref={register}
      onClick={() => onClick?.(node.id)}
      className={`absolute cursor-pointer rounded-xl px-4 py-3 shadow-sm transition-opacity duration-500 ${palette} ${
        active ? 'opacity-100' : 'opacity-20'
      }`}
      style={{
        left: node.x,
        top: node.y,
        width: size?.width,
        minHeight: size?.height,
        fontSize: 19,
        lineHeight: 1.25,
        maxWidth: size?.width ?? 320,
      }}
    >
      {node.imageUrl ? (
        /* eslint-disable-next-line @next/next/no-img-element */
        <img src={node.imageUrl} alt={node.title} className="mb-2 w-full rounded" />
      ) : null}
      <span className="whitespace-pre-wrap">{node.title}</span>
      {node.note || node.attachmentName ? (
        <span className="ml-2 align-super text-xs opacity-60">•</span>
      ) : null}
    </div>
  )
}
```

- [ ] **Step 2: Verify it compiles**

Run: `npx tsc --noEmit`
Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add components/MapCanvas.tsx app/globals.css
git commit -m "feat: render maps from baked-in coordinates with measured connectors"
```

---

## Task 8: The presenter

**Files:**
- Create: `components/Presenter.tsx`

**Interfaces:**
- Consumes: `MapModel`; `buildFrames`, `Frame` from frames; `cameraFor`, `Viewport` from camera; `MapCanvas`; `Chrome` (Task 9); `DetailPanel` (Task 10).
- Produces: `<Presenter model onExit />`.

State is a single index. Everything else derives from it.

- [ ] **Step 1: Write the component**

Create `components/Presenter.tsx`. Chrome and DetailPanel land in Tasks 9 and 10; import them now and create stubs if needed to compile.

```tsx
'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import type { MapModel } from '@/lib/mup/types'
import { buildFrames } from '@/lib/present/frames'
import { cameraFor } from '@/lib/present/camera'
import { MapCanvas } from './MapCanvas'
import { Chrome } from './Chrome'
import { DetailPanel } from './DetailPanel'

const FALLBACK_VIEWPORT = { width: 1440, height: 900 }

export function Presenter({ model, onExit }: { model: MapModel; onExit: () => void }) {
  const shell = useRef<HTMLDivElement>(null)
  const [viewport, setViewport] = useState(FALLBACK_VIEWPORT)
  const [index, setIndex] = useState(0)

  useEffect(() => {
    const measure = () => {
      const el = shell.current
      if (el) setViewport({ width: el.clientWidth, height: el.clientHeight })
    }
    measure()
    window.addEventListener('resize', measure)
    return () => window.removeEventListener('resize', measure)
  }, [])

  const frames = useMemo(() => buildFrames(model, viewport), [model, viewport])
  const frame = frames[Math.min(index, frames.length - 1)]
  const camera = cameraFor(frame.bounds, viewport)
  const activeIds = useMemo(() => new Set(frame.nodeIds), [frame])

  const go = (delta: number) =>
    setIndex((i) => Math.max(0, Math.min(frames.length - 1, i + delta)))

  const jumpToNode = (nodeId: string) => {
    // Prefer the tightest frame focused on this node; otherwise the smallest
    // non-overview frame containing it.
    const focused = frames.findIndex((f) => f.focusId === nodeId)
    if (focused >= 0) {
      setIndex(focused)
      return
    }
    const candidates = frames
      .map((f, i) => ({ f, i }))
      .filter(({ f }) => f.kind !== 'overview' && f.nodeIds.includes(nodeId))
      .sort((a, b) => a.f.nodeIds.length - b.f.nodeIds.length)
    if (candidates.length > 0) setIndex(candidates[0].i)
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const keys: Record<string, () => void> = {
        ArrowRight: () => go(1),
        ArrowDown: () => go(1),
        ' ': () => go(1),
        PageDown: () => go(1),
        ArrowLeft: () => go(-1),
        ArrowUp: () => go(-1),
        PageUp: () => go(-1),
        Home: () => setIndex(0),
        End: () => setIndex(frames.length - 1),
        Escape: onExit,
      }
      const action = keys[e.key]
      if (action) {
        e.preventDefault()
        action()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [frames.length, onExit])

  const focused = frame.focusId ? model.nodesById.get(frame.focusId) ?? null : null

  return (
    <div ref={shell} className="relative h-screen w-screen overflow-hidden bg-[#F7F7F8]">
      <div
        className="absolute left-0 top-0 origin-top-left transition-transform duration-700 ease-out"
        style={{ transform: `translate(${camera.tx}px, ${camera.ty}px) scale(${camera.scale})` }}
      >
        <MapCanvas model={model} activeIds={activeIds} onNodeClick={jumpToNode} />
      </div>

      <DetailPanel node={focused} />

      <Chrome
        frame={frame}
        index={frames.indexOf(frame)}
        total={frames.length}
        onPrev={() => go(-1)}
        onNext={() => go(1)}
        onExit={onExit}
      />
    </div>
  )
}
```

- [ ] **Step 2: Commit after Tasks 9 and 10 make it compile**

Chrome and DetailPanel do not exist yet, so `tsc` will fail. Complete Tasks 9 and 10, then:

```bash
git add components/Presenter.tsx
git commit -m "feat: add presenter state machine with keyboard navigation"
```

---

## Task 9: Position indication and navigation chrome

**Files:**
- Create: `components/Chrome.tsx`

**Interfaces:**
- Consumes: `Frame` from `lib/present/frames.ts`.
- Produces: `<Chrome frame index total onPrev onNext onExit />`.

Three layers of position, per the spec: breadcrumb path, counter, progress bar.

- [ ] **Step 1: Write the component**

Create `components/Chrome.tsx`:

```tsx
'use client'

import type { Frame } from '@/lib/present/frames'

interface Props {
  frame: Frame
  index: number
  total: number
  onPrev: () => void
  onNext: () => void
  onExit: () => void
}

export function Chrome({ frame, index, total, onPrev, onNext, onExit }: Props) {
  const progress = total > 1 ? (index / (total - 1)) * 100 : 100

  return (
    <>
      <div className="absolute left-0 top-0 h-1 w-full bg-black/10">
        <div
          className="h-full bg-[#2C2E33] transition-all duration-700 ease-out"
          style={{ width: `${progress}%` }}
        />
      </div>

      {/* In a tree, "where am I" is a path, not an index. */}
      <div className="absolute left-6 top-6 max-w-[60%] text-sm text-stone-600">
        {frame.path.length === 0 ? (
          <span className="font-medium text-stone-900">{frame.label}</span>
        ) : (
          <nav className="flex flex-wrap items-center gap-x-2 gap-y-1">
            {frame.path.map((title, i) => (
              <span key={`${title}-${i}`} className="flex items-center gap-2">
                {i > 0 ? <span className="text-stone-400">/</span> : null}
                <span className={i === frame.path.length - 1 ? 'font-medium text-stone-900' : ''}>
                  {title}
                </span>
              </span>
            ))}
          </nav>
        )}
      </div>

      <button
        onClick={onExit}
        className="absolute right-6 top-6 rounded-lg px-3 py-1.5 text-sm text-stone-600 hover:bg-black/5"
      >
        Exit
      </button>

      <div className="absolute bottom-6 left-1/2 flex -translate-x-1/2 items-center gap-3 rounded-full bg-white/90 px-3 py-2 shadow-lg backdrop-blur">
        <button
          onClick={onPrev}
          disabled={index === 0}
          aria-label="Previous"
          className="rounded-full px-3 py-1 text-lg disabled:opacity-30 hover:bg-black/5"
        >
          ‹
        </button>
        <span className="min-w-16 text-center text-sm tabular-nums text-stone-600">
          {index + 1} / {total}
        </span>
        <button
          onClick={onNext}
          disabled={index === total - 1}
          aria-label="Next"
          className="rounded-full px-3 py-1 text-lg disabled:opacity-30 hover:bg-black/5"
        >
          ›
        </button>
      </div>
    </>
  )
}
```

- [ ] **Step 2: Commit**

```bash
git add components/Chrome.tsx
git commit -m "feat: add breadcrumb, counter, progress bar, and nav controls"
```

---

## Task 10: Rich content panel

**Files:**
- Create: `components/DetailPanel.tsx`

**Interfaces:**
- Consumes: `MapNode` from types.
- Produces: `<DetailPanel node />` where `node: MapNode | null`. Renders nothing unless the node has a note or an attachment.

Only three nodes across 353 have rich content, so this is deliberately small — its purpose is that map 3's content is not silently dropped.

- [ ] **Step 1: Write the component**

Create `components/DetailPanel.tsx`:

```tsx
'use client'

import type { MapNode } from '@/lib/mup/types'

export function DetailPanel({ node }: { node: MapNode | null }) {
  if (!node) return null
  if (!node.note && !node.attachmentName) return null

  return (
    <aside className="absolute bottom-24 right-6 max-w-sm rounded-xl bg-white/95 p-4 text-sm shadow-lg backdrop-blur">
      <p className="mb-2 text-xs font-medium uppercase tracking-wide text-stone-500">
        {node.title}
      </p>
      {node.note ? <p className="whitespace-pre-wrap text-stone-700">{node.note}</p> : null}
      {node.attachmentName ? (
        <p className="mt-2 text-stone-500">Attachment: {node.attachmentName}</p>
      ) : null}
    </aside>
  )
}
```

- [ ] **Step 2: Verify the whole app compiles**

Run: `npx tsc --noEmit`
Expected: no errors. Presenter's imports now all resolve.

- [ ] **Step 3: Commit**

```bash
git add components/DetailPanel.tsx
git commit -m "feat: show notes and attachments for the focused node"
```

---

## Task 11: Map picker page

**Files:**
- Modify: `app/page.tsx`

**Interfaces:**
- Consumes: `parseMup`; `Presenter`; the three JSON maps.
- Produces: the app entry point.

- [ ] **Step 1: Write the page**

Replace `app/page.tsx` entirely:

```tsx
'use client'

import { useMemo, useState } from 'react'
import { parseMup } from '@/lib/mup/parse'
import { Presenter } from '@/components/Presenter'
import productivity from '@/maps/productivity.json'
import saas from '@/maps/saas.json'
import critical from '@/maps/critical-thinking.json'

const SAMPLES = [
  { key: 'productivity', label: 'Personal Productivity System', hint: '30 nodes, depth 2', raw: productivity },
  { key: 'saas', label: 'Launching a SaaS Product', hint: '101 nodes, depth 4', raw: saas },
  { key: 'critical', label: 'Critical Thinking & Problem Solving', hint: '222 nodes, depth 10, two roots', raw: critical },
]

export default function Home() {
  const [selected, setSelected] = useState<string | null>(null)

  const model = useMemo(() => {
    if (!selected) return null
    const sample = SAMPLES.find((s) => s.key === selected)
    if (!sample) return null
    try {
      return parseMup(sample.raw)
    } catch {
      return null
    }
  }, [selected])

  if (selected && model) {
    return <Presenter model={model} onExit={() => setSelected(null)} />
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-2xl flex-col justify-center gap-8 p-8">
      <div>
        <h1 className="text-2xl font-medium text-stone-900">MindMup Present Mode</h1>
        <p className="mt-2 text-stone-600">
          A prototype. Each slide is a camera position over the real map, not a text
          slide. Arrow keys or space to advance, click any node to jump, Escape to exit.
        </p>
        {selected && !model ? (
          <p className="mt-3 text-sm text-red-600">That map could not be parsed.</p>
        ) : null}
      </div>

      <ul className="flex flex-col gap-3">
        {SAMPLES.map((sample) => (
          <li key={sample.key}>
            <button
              onClick={() => setSelected(sample.key)}
              className="w-full rounded-xl border border-stone-200 bg-white px-5 py-4 text-left transition hover:border-stone-400"
            >
              <span className="block font-medium text-stone-900">{sample.label}</span>
              <span className="block text-sm text-stone-500">{sample.hint}</span>
            </button>
          </li>
        ))}
      </ul>
    </main>
  )
}
```

- [ ] **Step 2: Run the app and walk all three maps**

```bash
npm run dev
```

Check each map at http://localhost:3000, confirming: the opening overview frames the whole map; advancing moves and zooms smoothly; inactive nodes dim; the breadcrumb tracks descent; the counter and progress bar advance; clicking a node jumps to it; Escape returns to the picker; map 3 shows the note, the image, the attachment marker, the sticky, and dashed cross-links.

**Expect camera tuning here.** If text is too small on map 3, lower `MIN_READABLE_PX`. If frames feel cramped, raise `FRAME_PADDING_PX`.

- [ ] **Step 3: Verify tests and types still pass**

```bash
npm test && npx tsc --noEmit && npm run build
```

Expected: all green.

- [ ] **Step 4: Commit**

```bash
git add -A
git commit -m "feat: add map picker and wire up the presenter"
```

---

## Task 12: Deploy and write the deliverables

**Files:**
- Create: `README.md`, `docs/walkthrough.md`

- [ ] **Step 1: Deploy to Vercel**

```bash
npx vercel --prod
```

Record the URL. If Vercel CLI login is awkward, push to GitHub and import the repo at vercel.com instead.

- [ ] **Step 2: Verify the deployed build**

Open the production URL and walk all three maps as in Task 11 Step 2. A local pass does not guarantee a production pass.

- [ ] **Step 3: Write `README.md`**

Cover: what it is, the live URL, `npm install && npm run dev`, `npm test`, and a short "how it works" pointing at `lib/present/frames.ts` as the interesting file.

- [ ] **Step 4: Write `docs/walkthrough.md`**

This is a graded deliverable. Cover, in this order:

1. **What I built** — one paragraph.
2. **The key decision: slides as camera positions.** Why the map stays on screen; why an abstract deck was rejected.
3. **The key decision: segmentation by legibility, not depth.** The rule, why depth caps fail across maps ranging from depth 2 to depth 10, and **the real frame counts per map** recorded in Task 6 Step 4.
4. **Smaller decisions** — right-side-before-left ordering; including map 3's second root and why the cross-link to it supports that; drawing cross-links but not traversing them; the breadcrumb as a better position indicator than a counter.
5. **What the format gave me for free** — the absolute coordinates finding, and how it changed the approach.
6. **Testing** — the coverage invariant, and specifically why it excludes the overview frame.
7. **Time breakdown** — actual hours by activity, against the plan's estimates.
8. **If I had another week** — suggestions: presenter-authored slide order and emphasis; progressive child reveal within a stop; cross-link traversal as optional "see also" jumps; speaker notes on a second screen; measured rather than estimated bounds for exact framing; mobile and touch; PDF/deck export; testing on real user maps at 1000+ nodes.

- [ ] **Step 5: Commit and push**

```bash
git add -A
git commit -m "docs: add readme and implementation walkthrough"
```

---

## Self-Review Notes

**Spec coverage** — §3 camera approach → Tasks 5, 7, 8. §4 segmentation, sequence, child order, multi-root, cross-links → Tasks 2, 6 (order test, root test, sticky test), 7 (dashed links). §5 position indication → Task 9. §6 navigation including click-to-jump → Task 8 (`jumpToNode`), Task 9. §7 architecture → the file structure table; module boundaries match. §8 error handling → Task 3 (`parseMup` throws), Task 11 (picker catches). §9 testing → Tasks 2–6, with the coverage invariant in Task 6. §10 budget → tasks are ordered so that cutting late tasks degrades gracefully. §11 scope → drag-drop stretch item is **not** a task, by design; it is surplus-only. §12 deliverables → Task 12.

**Known gap, accepted:** `MapCanvas`, `Presenter`, `Chrome`, and `DetailPanel` have no automated tests — they are verified by the manual walkthrough in Task 11 Step 2 and Task 12 Step 2. Adding jsdom and React Testing Library would cost roughly an hour of the ten for a prototype whose components are thin renderers over already-tested pure logic. This is a deliberate trade, and worth stating in the walkthrough rather than hiding.

**Type consistency** — `Frame`, `Camera`, `Viewport`, `MapNode`, `MapModel`, and `Rect` field names are consistent across Tasks 3–11. `frame.path` holds titles (not ids) everywhere it is used. `activeIds` is a `Set<string>` in both `Presenter` and `MapCanvas`.

**One deliberate ordering wrinkle:** Task 8 does not compile until Tasks 9 and 10 land. This is called out in Task 8 Step 2 rather than hidden, because splitting the presenter from its chrome across tasks is worth more than a clean per-task build.
