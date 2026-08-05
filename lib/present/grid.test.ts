import { describe, it, expect } from 'vitest'
import { gridSpacing } from './grid'

const MIN = 18
const MAX = 56

function onScreen(scale: number) {
  return gridSpacing(scale) * scale
}

describe('gridSpacing', () => {
  it('keeps on-screen spacing comfortable across the whole zoom range', () => {
    // 0.17 is where the Critical Thinking map fits; 4 is a hard zoom-in.
    for (const scale of [0.05, 0.1, 0.17, 0.3, 0.5, 1, 1.6, 2.5, 4, 6.4]) {
      expect(onScreen(scale)).toBeGreaterThanOrEqual(MIN)
      expect(onScreen(scale)).toBeLessThanOrEqual(MAX)
    }
  })

  it('subdivides by powers of two, so the grid never shifts phase', () => {
    // Every spacing is base * 2^k, which keeps dots on the same lattice as you
    // zoom — they thin out and fill in rather than sliding.
    for (const scale of [0.05, 0.17, 1, 3]) {
      const ratio = gridSpacing(scale) / 24
      expect(Math.log2(ratio) % 1).toBeCloseTo(0)
    }
  })

  it('spreads as you zoom out and tightens as you zoom in', () => {
    expect(gridSpacing(0.1)).toBeGreaterThan(gridSpacing(1))
    expect(gridSpacing(4)).toBeLessThanOrEqual(gridSpacing(1))
  })

  it('is unchanged at scale 1 when the base already fits', () => {
    expect(gridSpacing(1)).toBe(24)
  })

  it('survives degenerate input rather than looping', () => {
    for (const scale of [0, -1, Number.NaN, Number.POSITIVE_INFINITY]) {
      const spacing = gridSpacing(scale)
      expect(Number.isFinite(spacing)).toBe(true)
      expect(spacing).toBeGreaterThan(0)
    }
  })
})
