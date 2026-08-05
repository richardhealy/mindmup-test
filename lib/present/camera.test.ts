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
    expect(effectiveFontPx(large, viewport)).toBeLessThan(
      effectiveFontPx(small, viewport),
    )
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
    // Real maps extend well into negative space on both axes.
    const bounds: Rect = { x: -3000, y: -2000, width: 500, height: 500 }
    const { scale, tx, ty } = cameraFor(bounds, viewport)

    expect(tx + scale * (bounds.x + bounds.width / 2)).toBeCloseTo(viewport.width / 2)
    expect(ty + scale * (bounds.y + bounds.height / 2)).toBeCloseTo(viewport.height / 2)
  })
})
