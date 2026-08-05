import { describe, it, expect } from 'vitest'
import { fitTextSize, textFits } from './typography'

const box = { boxWidth: 500, boxHeight: 300, maxSize: 120 }

function fits(text: string, size: number, width = box.boxWidth, height = box.boxHeight) {
  return textFits(size, {
    text,
    boxWidth: width,
    boxHeight: height,
    maxSize: box.maxSize,
    minSize: 13,
    charRatio: 0.56,
    lineHeight: 1.08,
  })
}

describe('fitTextSize', () => {
  it('never exceeds the requested maximum', () => {
    expect(fitTextSize({ text: 'Hi', ...box })).toBe(box.maxSize)
  })

  it('shrinks long text', () => {
    const short = fitTextSize({ text: 'Logic', ...box })
    const long = fitTextSize({
      text: 'Critical Thinking & Problem Solving',
      ...box,
    })
    expect(long).toBeLessThan(short)
  })

  it('is driven by the longest unbreakable word, not the total length', () => {
    // Same character count; one can wrap, the other cannot.
    const wrappable = fitTextSize({ text: 'aaaa aaaa aaaa aaaa', ...box })
    const single = fitTextSize({ text: 'aaaaaaaaaaaaaaaaaaa', ...box })
    expect(single).toBeLessThan(wrappable)
  })

  it('produces a size that actually fits', () => {
    for (const text of [
      'Common Misconception',
      'Critical Thinking & Problem Solving',
      'AI',
      'Areas of Responsibility',
      'Why people believe it',
    ]) {
      const size = fitTextSize({ text, ...box })
      expect(fits(text, size)).toBe(true)
    }
  })

  it('grows with the box', () => {
    const text = 'Common Misconception'
    const small = fitTextSize({ text, boxWidth: 300, boxHeight: 200, maxSize: 200 })
    const large = fitTextSize({ text, boxWidth: 900, boxHeight: 600, maxSize: 200 })
    expect(large).toBeGreaterThan(small)
  })

  it('never returns below the floor, even in an impossible box', () => {
    const size = fitTextSize({
      text: 'Misconception',
      boxWidth: 20,
      boxHeight: 12,
      maxSize: 120,
      minSize: 13,
    })
    expect(size).toBe(13)
  })

  it('handles empty text without dividing by zero', () => {
    expect(fitTextSize({ text: '', ...box })).toBe(box.maxSize)
  })

  it('keeps the real problem case inside its column', () => {
    // The desktop bug: "Misconception" overran a 34%-of-1642px column at 84px.
    const column = 1642 * 0.34
    const size = fitTextSize({
      text: 'Common Misconception',
      boxWidth: column,
      boxHeight: 900 * 0.7,
      maxSize: 84,
    })
    expect(size).toBeLessThan(84)
    expect(fits('Common Misconception', size, column, 900 * 0.7)).toBe(true)
  })
})
