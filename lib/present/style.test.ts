import { describe, it, expect } from 'vitest'
import { STYLES, DEFAULT_STYLE_ID, styleById } from './styles'
import { parseMup } from '../mup/parse'
import { estimateNodeSize } from './geometry'
import { REFERENCE_LANDSCAPE } from './constants'
import productivity from '../../maps/productivity.json'
import saas from '../../maps/saas.json'
import critical from '../../maps/critical-thinking.json'

const ctx = { viewport: REFERENCE_LANDSCAPE, sizeOf: estimateNodeSize }
const maps = [
  { name: 'productivity', raw: productivity },
  { name: 'saas', raw: saas },
  { name: 'critical', raw: critical },
]

describe('style registry', () => {
  it('has at least one style and a valid default', () => {
    expect(STYLES.length).toBeGreaterThan(0)
    expect(styleById(DEFAULT_STYLE_ID)).toBeDefined()
  })

  it('gives every style a unique id and usable metadata', () => {
    expect(new Set(STYLES.map((s) => s.id)).size).toBe(STYLES.length)
    for (const style of STYLES) {
      expect(style.id).toMatch(/^[a-z0-9-]+$/)
      expect(style.name.length).toBeGreaterThan(0)
      expect(style.description.length).toBeGreaterThan(0)
      expect(['light', 'dark']).toContain(style.theme)
    }
  })

  it('returns undefined for an unknown id rather than throwing', () => {
    expect(styleById('does-not-exist')).toBeUndefined()
  })
})

describe.each(STYLES.map((s) => [s.id, s] as const))('style: %s', (_id, style) => {
  it.each(maps.map((m) => [m.name, m.raw] as const))(
    'builds usable steps for %s',
    (_name, raw) => {
      const model = parseMup(raw)
      const steps = style.buildSteps(model, ctx)

      expect(steps.length).toBeGreaterThan(0)
      expect(new Set(steps.map((s) => s.id)).size).toBe(steps.length)

      for (const step of steps) {
        expect(step.label.length).toBeGreaterThan(0)
        // A focus must be a real node, and its breadcrumb must end at it.
        if (step.focusId !== null) {
          const node = model.nodesById.get(step.focusId)
          expect(node).toBeDefined()
          expect(step.path.at(-1)).toBe(node!.title)
        }
      }
    },
  )
})
