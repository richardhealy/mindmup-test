import type { MapNode } from '../mup/types'

/**
 * Flattening a tree into rows that can actually be read in a column.
 *
 * Indenting by depth is fine until a map goes deep. The Scientific Method branch
 * is ten levels of "Observation → Notice a Pattern → Ask a Question → …", and
 * indenting each level pushed the text off the right edge by level nine.
 *
 * The deeper point is that such a branch is not a hierarchy at all. Where every
 * node has exactly one child, the author is describing a **sequence** — a
 * process — and drew it as a chain because a mind map has no other way to say
 * so. Rendering it as escalating nesting misreads the content. Numbered at one
 * level, it reads the way it was meant.
 *
 * The depth cap remains as a backstop for genuinely deep *branching*, where
 * there is no sequence to collapse.
 */

export interface OutlineRow {
  node: MapNode
  /** Visual indent level, already capped. */
  depth: number
  /** 1-based position when this row is part of a sequence, else undefined. */
  sequence?: number
  /** Length of the sequence this row belongs to. */
  runLength?: number
}

export interface OutlineOptions {
  /** Shortest run worth presenting as a sequence rather than as nesting. */
  minRun?: number
  /** Indent stops increasing past this level. */
  maxDepth?: number
}

const DEFAULTS = {
  minRun: 3,
  maxDepth: 4,
}

/**
 * A node plus the run of single-child descendants beneath it, including the
 * node that ends the run (the one that branches or stops).
 */
export function chainRun(node: MapNode): MapNode[] {
  const run = [node]
  let cursor = node
  while (cursor.children.length === 1) {
    cursor = cursor.children[0]
    run.push(cursor)
  }
  return run
}

export function outlineRows(
  nodes: MapNode[],
  options: OutlineOptions = {},
): OutlineRow[] {
  const { minRun, maxDepth } = { ...DEFAULTS, ...options }
  const rows: OutlineRow[] = []

  const walk = (siblings: MapNode[], depth: number) => {
    const indent = Math.min(depth, maxDepth)

    for (const node of siblings) {
      const run = chainRun(node)

      if (run.length >= minRun) {
        /*
         * The head of a run is a heading, not step one of it. "Climate Change →
         * Evidence Review → Identify Claims → Check Sources" is a subject
         * followed by a procedure applied to it; numbering the subject as a peer
         * of the steps loses that. So the head keeps its own line and level, and
         * the tail is numbered one level in.
         */
        const [head, ...tail] = run
        rows.push({ node: head, depth: indent })

        const tailIndent = Math.min(depth + 1, maxDepth)
        tail.forEach((step, i) => {
          rows.push({
            node: step,
            depth: tailIndent,
            sequence: i + 1,
            runLength: tail.length,
          })
        })

        walk(run[run.length - 1].children, depth + 2)
        continue
      }

      rows.push({ node, depth: indent })
      walk(node.children, depth + 1)
    }
  }

  walk(nodes, 0)
  return rows
}
