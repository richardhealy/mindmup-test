import { describe, it, expect } from 'vitest'
import {
  MIN_READABLE_PX,
  BASE_FONT_PX,
  MAX_FRAME_DEPTH,
  MAX_SCALE,
  FRAME_PADDING_PX,
  CHAR_WIDTH_PX,
} from './constants'

describe('constants', () => {
  it('defines a readability threshold below the base font size', () => {
    expect(MIN_READABLE_PX).toBeGreaterThan(0)
    expect(MIN_READABLE_PX).toBeLessThan(BASE_FONT_PX)
  })

  it('defines sane framing and scale bounds', () => {
    expect(MAX_FRAME_DEPTH).toBeGreaterThanOrEqual(3)
    expect(MAX_SCALE).toBeGreaterThan(1)
    expect(FRAME_PADDING_PX).toBeGreaterThan(0)
    expect(CHAR_WIDTH_PX).toBeGreaterThan(0)
  })
})
