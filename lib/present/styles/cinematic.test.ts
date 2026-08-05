import { describe, it, expect } from 'vitest'
import {
  buildCinematicSteps,
  CINEMATIC_MAX_DEPTH,
  type CinematicStep,
} from './cinematic'
import { parseMup } from '../../mup/parse'
import type { MapNode } from '../../mup/types'
import productivity from '../../../maps/productivity.json'
import saas from '../../../maps/saas.json'
import critical from '../../../maps/critical-thinking.json'

const maps = [
  { name: 'productivity', raw: productivity },
  { name: 'saas', raw: saas },
  { name: 'critical', raw: critical },
]

describe('buildCinematicSteps', () => {
  it('opens on a cover for the first root', () => {
    const model = parseMup(critical)
    const steps = buildCinematicSteps(model)
    expect(steps[0].kind).toBe('cover')
    expect(steps[0].nodeId).toBe(model.roots[0].id)
  })

  it('gives a cover to every root', () => {
    const model = parseMup(critical)
    const steps = buildCinematicSteps(model)
    for (const root of model.roots) {
      expect(steps.some((s) => s.kind === 'cover' && s.nodeId === root.id)).toBe(true)
    }
  })

  it('emits one outline step per child, revealing cumulatively in order', () => {
    const model = parseMup(productivity)
    const root = model.roots[0]
    const outlines = buildCinematicSteps(model).filter(
      (s): s is Extract<CinematicStep, { kind: 'outline' }> =>
        s.kind === 'outline' && s.nodeId === root.id,
    )

    expect(outlines).toHaveLength(root.children.length)
    expect(outlines.map((s) => s.revealed)).toEqual(
      root.children.map((_, i) => i + 1),
    )
  })

  it('does not give childless nodes a cover of their own', () => {
    // A leaf has already been revealed in its parent's outline; a slide of its
    // own would repeat it.
    const model = parseMup(productivity)
    const steps = buildCinematicSteps(model)
    const covered = new Set(steps.filter((s) => s.kind === 'cover').map((s) => s.nodeId))

    for (const node of model.nodesById.values()) {
      if (node.children.length === 0 && node.parentId !== null) {
        expect(covered.has(node.id)).toBe(false)
      }
    }
  })

  it.each(maps.map((m) => [m.name, m.raw] as const))(
    'shows every node somewhere in %s',
    (_name, raw) => {
      // The no-silent-drops invariant, as for the map style: a node must appear
      // either as a cover or inside some outline's revealed set.
      const model = parseMup(raw)
      const steps = buildCinematicSteps(model)

      const seen = new Set<string>()
      for (const step of steps) {
        if (step.kind === 'cover') {
          seen.add(step.nodeId)
          continue
        }
        const parent = model.nodesById.get(step.nodeId)!
        for (const child of parent.children.slice(0, step.revealed)) seen.add(child.id)
        seen.add(parent.id)
      }

      const missing = [...model.nodesById.keys()].filter((id) => !seen.has(id))
      expect(missing).toEqual([])
    },
  )

  it('visits in map reading order: right side before left', () => {
    const model = parseMup(critical)
    const labels = buildCinematicSteps(model).map((s) => s.label)
    expect(labels.indexOf('Logic')).toBeLessThan(labels.indexOf('Case Studies'))
  })

  it('places a cover immediately before its own outline steps', () => {
    const model = parseMup(saas)
    const steps = buildCinematicSteps(model)
    const root = model.roots[0]

    const coverAt = steps.findIndex((s) => s.kind === 'cover' && s.nodeId === root.id)
    const firstOutlineAt = steps.findIndex(
      (s) => s.kind === 'outline' && s.nodeId === root.id,
    )
    expect(coverAt).toBeLessThan(firstOutlineAt)
  })

  it('respects the depth cap without losing content', () => {
    const model = parseMup(critical)
    const shallow = buildCinematicSteps(model, { maxDepth: 2 })
    const deep = buildCinematicSteps(model, { maxDepth: CINEMATIC_MAX_DEPTH })

    expect(shallow.length).toBeLessThan(deep.length)

    // Capped nodes still surface in an ancestor's outline.
    const seen = new Set<string>()
    for (const step of shallow) {
      if (step.kind === 'cover') seen.add(step.nodeId)
      else {
        const parent = model.nodesById.get(step.nodeId)!
        for (const c of parent.children.slice(0, step.revealed)) seen.add(c.id)
      }
    }
    const depth1 = [...model.nodesById.values()].filter((n: MapNode) => n.depth <= 1)
    for (const node of depth1) expect(seen.has(node.id)).toBe(true)
  })

  it.each(maps.map((m) => [m.name, m.raw] as const))(
    'gives every step a unique id and a breadcrumb ending at its focus in %s',
    (_name, raw) => {
      const model = parseMup(raw)
      const steps = buildCinematicSteps(model)

      expect(new Set(steps.map((s) => s.id)).size).toBe(steps.length)
      for (const step of steps) {
        expect(step.focusId).not.toBeNull()
        expect(step.path.at(-1)).toBe(model.nodesById.get(step.focusId!)!.title)
      }
    },
  )
})
