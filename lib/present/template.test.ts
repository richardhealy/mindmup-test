import { describe, it, expect } from 'vitest'
import {
  detectTemplateTitles,
  templateNodeIds,
  supportingDetail,
  defaultMinOccurrences,
  pruneTemplates,
} from './template'
import { parseMup } from '../mup/parse'
import productivity from '../../maps/productivity.json'
import saas from '../../maps/saas.json'
import critical from '../../maps/critical-thinking.json'

describe('detectTemplateTitles', () => {
  it('finds the teaching scaffold in the course map', () => {
    const titles = detectTemplateTitles(parseMup(critical))
    expect([...titles].sort()).toEqual([
      'Common Misconception',
      'Discussion Question',
      'Example',
      'Why people believe it',
    ])
  })

  it('leaves maps without a template alone', () => {
    // SaaS repeats at most 3 times; productivity not at all. A heuristic that
    // fires on these would be demoting real content.
    expect(detectTemplateTitles(parseMup(saas)).size).toBe(0)
    expect(detectTemplateTitles(parseMup(productivity)).size).toBe(0)
  })

  it('scales its threshold with the map', () => {
    expect(defaultMinOccurrences(101)).toBe(4)
    expect(defaultMinOccurrences(222)).toBe(5)
    expect(defaultMinOccurrences(10)).toBe(4)
  })

  it('rejects a label whose occurrences are mostly structural', () => {
    const model = parseMup(critical)
    // 'Logic' recurs but heads real branches, so no threshold should demote it.
    const titles = detectTemplateTitles(model, { minOccurrences: 2 })
    expect(titles.has('Logic')).toBe(false)
  })
})

describe('templateNodeIds', () => {
  it('demotes most of the map without touching roots', () => {
    const model = parseMup(critical)
    const ids = templateNodeIds(model, detectTemplateTitles(model))

    expect(ids.size / model.nodesById.size).toBeGreaterThan(0.4)
    for (const id of ids) {
      expect(model.nodesById.get(id)!.parentId).not.toBeNull()
    }
  })

  it('spares the occurrences where a scaffold label heads real content', () => {
    // 'Why people believe it' is a leaf 26 times and once has a whole branch
    // beneath it. The 26 are scaffolding; the one is content.
    const model = parseMup(critical)
    const ids = templateNodeIds(model, detectTemplateTitles(model))

    const group = [...model.nodesById.values()].filter(
      (n) => n.title === 'Why people believe it',
    )
    const deep = group.filter((n) => n.children.length > 0)
    expect(deep.length).toBeGreaterThan(0)

    for (const node of deep) expect(ids.has(node.id)).toBe(false)
    for (const node of group.filter((n) => n.children.length === 0)) {
      expect(ids.has(node.id)).toBe(true)
    }
  })

  it('never demotes a root', () => {
    const model = parseMup(critical)
    const ids = templateNodeIds(model, new Set(model.roots.map((r) => r.title)))
    for (const root of model.roots) expect(ids.has(root.id)).toBe(false)
  })

  it('is empty when nothing is detected', () => {
    const model = parseMup(saas)
    expect(templateNodeIds(model, detectTemplateTitles(model)).size).toBe(0)
  })
})

describe('pruneTemplates', () => {
  it('shrinks the course map to its real size and keeps the detail', () => {
    const model = parseMup(critical)
    const ids = templateNodeIds(model, detectTemplateTitles(model))
    const { model: pruned, supporting } = pruneTemplates(model, ids)

    expect(pruned.nodesById.size).toBe(model.nodesById.size - ids.size)
    expect(pruned.nodesById.size).toBeLessThan(model.nodesById.size * 0.6)

    // Nothing is lost: every demoted node's title survives in some trail.
    const inTrails = new Set([...supporting.values()].flat().flat())
    for (const id of ids) {
      expect(inTrails.has(model.nodesById.get(id)!.title)).toBe(true)
    }
  })

  it('keeps the deep chain that is real content', () => {
    const model = parseMup(critical)
    const ids = templateNodeIds(model, detectTemplateTitles(model))
    const { model: pruned } = pruneTemplates(model, ids)

    const depth = Math.max(...[...pruned.nodesById.values()].map((n) => n.depth))
    expect(depth).toBe(10)
  })

  it('is a no-op when there is no template', () => {
    const model = parseMup(saas)
    const { model: pruned, supporting } = pruneTemplates(model, new Set())
    expect(pruned).toBe(model)
    expect(supporting.size).toBe(0)
  })

  it('leaves both roots in place', () => {
    const model = parseMup(critical)
    const ids = templateNodeIds(model, detectTemplateTitles(model))
    const { model: pruned } = pruneTemplates(model, ids)
    expect(pruned.roots).toHaveLength(2)
  })
})

describe('supportingDetail', () => {
  it('flattens a template chain into a readable trail', () => {
    const model = parseMup(critical)
    const ids = templateNodeIds(model, detectTemplateTitles(model))

    const withChain = [...model.nodesById.values()].find((n) =>
      n.children.some(
        (c) =>
          ids.has(c.id) && c.title === 'Common Misconception' && c.children.length > 0,
      ),
    )!

    const detail = supportingDetail(withChain, ids)
    const misconception = detail.find((d) => d.trail[0] === 'Common Misconception')!
    expect(misconception.trail).toEqual(['Common Misconception', 'Why people believe it'])
  })

  it('returns nothing for a node with no scaffold', () => {
    const model = parseMup(saas)
    const root = model.roots[0]
    expect(supportingDetail(root, new Set())).toEqual([])
  })
})
