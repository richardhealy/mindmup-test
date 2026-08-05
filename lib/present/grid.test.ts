import { describe, it, expect } from 'vitest'
import { gridOpacity, GRID_BASE_PX } from './grid'

describe('gridOpacity', () => {
  it('hides the grid when the dots would crowd into noise', () => {
    // The Critical Thinking map fits around scale 0.07–0.17, which puts a 26px
    // grid at 2–4 screen pixels. That should read as nothing, not as texture.
    for (const scale of [0.05, 0.07, 0.17, 0.22]) {
      expect(gridOpacity(GRID_BASE_PX * scale)).toBe(0)
    }
  })

  it('is already visible at the scales maps fit at', () => {
    // The smaller samples fit around 0.35, and the grid should be there — faint,
    // but present, not waiting for someone to zoom in.
    expect(gridOpacity(GRID_BASE_PX * 0.355)).toBeGreaterThan(0)
  })

  it('is at full strength once the dots are comfortably apart', () => {
    for (const scale of [0.6, 1, 1.6, 3]) {
      expect(gridOpacity(GRID_BASE_PX * scale)).toBeCloseTo(0.26)
    }
  })

  it('ramps continuously across the fade band, with no jumps', () => {
    // The whole point: no discontinuity anywhere, since a step in the grid is
    // exactly what made zooming feel jarring.
    let previous = gridOpacity(0)
    for (let spacing = 0; spacing <= 30; spacing += 0.25) {
      const current = gridOpacity(spacing)
      expect(current).toBeGreaterThanOrEqual(previous)
      expect(current - previous).toBeLessThan(0.02)
      previous = current
    }
  })

  it('stays within bounds', () => {
    for (let spacing = 0; spacing <= 200; spacing += 1) {
      const alpha = gridOpacity(spacing)
      expect(alpha).toBeGreaterThanOrEqual(0)
      expect(alpha).toBeLessThanOrEqual(0.26)
    }
  })

  it('honours a custom band', () => {
    expect(gridOpacity(10, { fadeFrom: 10, fadeTo: 20, max: 1 })).toBe(0)
    expect(gridOpacity(20, { fadeFrom: 10, fadeTo: 20, max: 1 })).toBe(1)
    expect(gridOpacity(15, { fadeFrom: 10, fadeTo: 20, max: 1 })).toBeCloseTo(0.5)
  })

  it('survives degenerate input', () => {
    for (const spacing of [Number.NaN, -5, Number.POSITIVE_INFINITY]) {
      const alpha = gridOpacity(spacing)
      expect(Number.isFinite(alpha)).toBe(true)
      expect(alpha).toBeGreaterThanOrEqual(0)
    }
  })
})
