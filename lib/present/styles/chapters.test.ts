import { describe, it, expect } from 'vitest'
import { buildChapterSteps, chaptersOf } from './chapters'
import { parseMup } from '../../mup/parse'
import { detectTemplateTitles, templateNodeIds, pruneTemplates } from '../template'
import productivity from '../../../maps/productivity.json'
import saas from '../../../maps/saas.json'
import critical from '../../../maps/critical-thinking.json'

const maps = [
  { name: 'productivity', raw: productivity },
  { name: 'saas', raw: saas },
  { name: 'critical', raw: critical },
]

describe('chaptersOf', () => {
  it('takes the children of each root', () => {
    const model = parseMup(saas)
    expect(chaptersOf(model).map((c) => c.title)).toEqual(
      model.roots[0].children.map((c) => c.title),
    )
  })

  it('treats a childless root as a chapter in its own right', () => {
    // Map 3's second root is a detached sticky. It heads nothing, so it is a
    // chapter rather than a heading over chapters.
    const model = parseMup(critical)
    const chapters = chaptersOf(model)
    expect(chapters.some((c) => c.title === 'Simple sticky')).toBe(true)
    expect(chapters).toHaveLength(model.roots[0].children.length + 1)
  })
})

describe('buildChapterSteps', () => {
  it('opens on a contents step listing every chapter', () => {
    const model = parseMup(critical)
    const steps = buildChapterSteps(model)

    expect(steps[0].kind).toBe('contents')
    expect(steps[0].focusId).toBeNull()
    if (steps[0].kind === 'contents') {
      expect(steps[0].chapterIds).toHaveLength(chaptersOf(model).length)
    }
  })

  it('gives exactly one step to each chapter, in map order', () => {
    const model = parseMup(critical)
    const steps = buildChapterSteps(model)
    const chapterSteps = steps.filter((s) => s.kind === 'chapter')

    expect(chapterSteps).toHaveLength(chaptersOf(model).length)
    expect(chapterSteps.map((s) => s.label)).toEqual(
      chaptersOf(model).map((c) => c.title),
    )
  })

  it('turns a large map into a short deck', () => {
    // The whole point of the style: 222 nodes in about sixteen stops.
    const model = parseMup(critical)
    expect(buildChapterSteps(model).length).toBeLessThan(20)
  })

  it.each(maps.map((m) => [m.name, m.raw] as const))(
    'covers every node across its chapters in %s',
    (_name, raw) => {
      // No silent drops: each node belongs to some chapter's subtree, or is a
      // root named on the contents.
      const model = parseMup(raw)
      const steps = buildChapterSteps(model)
      const seen = new Set(steps.flatMap((s) => s.nodeIds))

      const missing = [...model.nodesById.keys()].filter((id) => !seen.has(id))
      expect(missing).toEqual([])
    },
  )

  it.each(maps.map((m) => [m.name, m.raw] as const))(
    'gives every step a unique id and a breadcrumb ending at its focus in %s',
    (_name, raw) => {
      const model = parseMup(raw)
      const steps = buildChapterSteps(model)

      expect(new Set(steps.map((s) => s.id)).size).toBe(steps.length)
      for (const step of steps) {
        expect(step.label.length).toBeGreaterThan(0)
        if (step.focusId !== null) {
          expect(step.path.at(-1)).toBe(model.nodesById.get(step.focusId)!.title)
        }
      }
    },
  )

  it('keeps working on a simplified map', () => {
    const model = parseMup(critical)
    const { model: pruned } = pruneTemplates(
      model,
      templateNodeIds(model, detectTemplateTitles(model)),
    )
    const steps = buildChapterSteps(pruned)
    expect(steps.length).toBe(buildChapterSteps(model).length)

    const seen = new Set(steps.flatMap((s) => s.nodeIds))
    expect([...pruned.nodesById.keys()].every((id) => seen.has(id))).toBe(true)
  })
})
