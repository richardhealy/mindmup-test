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
