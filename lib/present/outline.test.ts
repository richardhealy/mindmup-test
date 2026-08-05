import { describe, it, expect } from 'vitest'
import { outlineRows, chainRun } from './outline'
import { parseMup } from '../mup/parse'
import { detectTemplateTitles, templateNodeIds, pruneTemplates } from './template'
import { subtreeNodes } from './geometry'
import critical from '../../maps/critical-thinking.json'

function simplified() {
  const raw = parseMup(critical)
  return pruneTemplates(raw, templateNodeIds(raw, detectTemplateTitles(raw))).model
}

function nodeByTitle(title: string) {
  return [...simplified().nodesById.values()].find((n) => n.title === title)!
}

describe('chainRun', () => {
  it('collects a run of single-child descendants, ending where it branches', () => {
    const observation = nodeByTitle('Observation')
    expect(chainRun(observation).map((n) => n.title)).toEqual([
      'Observation',
      'Notice a Pattern',
      'Ask a Question',
      'Research Existing Knowledge',
    ])
  })

  it('is just the node itself when it branches immediately', () => {
    const logic = nodeByTitle('Logic')
    expect(chainRun(logic)).toHaveLength(1)
  })
})

describe('outlineRows', () => {
  it('numbers a chain as a sequence instead of nesting it', () => {
    // The bug this fixes: ten levels of "Observation → Notice a Pattern → …"
    // indented until the text left the screen. It is a process, not a hierarchy.
    const method = nodeByTitle('Scientific Method')
    const rows = outlineRows(method.children)

    const sequence = rows.filter((r) => r.sequence !== undefined)
    expect(sequence.map((r) => r.node.title)).toEqual([
      'Notice a Pattern',
      'Ask a Question',
      'Research Existing Knowledge',
    ])
    expect(sequence.map((r) => r.sequence)).toEqual([1, 2, 3])
    // Every step of the run sits at one indent level.
    expect(new Set(sequence.map((r) => r.depth)).size).toBe(1)
  })

  it('keeps the head of a run as a heading, not as step one', () => {
    // "Climate Change → Evidence Review → Identify Claims → Check Sources" is a
    // subject followed by a procedure. Numbering the subject as a peer of the
    // steps reads as though the case study were itself a step.
    const caseStudies = nodeByTitle('Case Studies')
    const rows = outlineRows(caseStudies.children)

    const climate = rows.find((r) => r.node.title === 'Climate Change')!
    expect(climate.sequence).toBeUndefined()
    expect(climate.depth).toBe(0)

    const evidence = rows.find((r) => r.node.title === 'Evidence Review')!
    expect(evidence.sequence).toBe(1)
    expect(evidence.depth).toBeGreaterThan(climate.depth)
  })

  it('never indents past the cap, however deep the map goes', () => {
    const method = nodeByTitle('Scientific Method')
    const rows = outlineRows(method.children, { maxDepth: 4 })
    expect(Math.max(...rows.map((r) => r.depth))).toBeLessThanOrEqual(4)
  })

  it('keeps every node in the subtree exactly once', () => {
    // No silent drops, and none duplicated by the chain handling.
    for (const title of ['Scientific Method', 'Logic', 'Case Studies']) {
      const node = nodeByTitle(title)
      const rows = outlineRows(node.children)
      const expected = subtreeNodes(node).length - 1

      expect(rows).toHaveLength(expected)
      expect(new Set(rows.map((r) => r.node.id)).size).toBe(expected)
    }
  })

  it('preserves reading order', () => {
    const logic = nodeByTitle('Logic')
    const rows = outlineRows(logic.children)
    expect(rows[0].node.title).toBe(logic.children[0].title)
  })

  it('leaves shallow branching structure nested as before', () => {
    const logic = nodeByTitle('Logic')
    const rows = outlineRows(logic.children)
    // Its children branch rather than chain, so they are ordinary rows.
    const top = rows.filter((r) => r.depth === 0)
    expect(top.length).toBeGreaterThan(1)
  })
})
