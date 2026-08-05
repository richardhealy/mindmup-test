import { describe, it, expect } from 'vitest'
import { sideOf, orderRanks } from './order'

describe('sideOf', () => {
  it('treats positive ranks as right and negative as left', () => {
    expect(sideOf(1)).toBe('right')
    expect(sideOf(7.5)).toBe('right')
    expect(sideOf(-1)).toBe('left')
    expect(sideOf(-2.5)).toBe('left')
  })
})

describe('orderRanks', () => {
  it('orders right side ascending', () => {
    expect(orderRanks([4, 1, 7.5, 2])).toEqual([1, 2, 4, 7.5])
  })

  it('orders left side by ascending absolute rank', () => {
    expect(orderRanks([-2, -1, -1.75, -1.5])).toEqual([-1, -1.5, -1.75, -2])
  })

  it('puts the whole right side before the whole left side', () => {
    // Real root ranks from the Critical Thinking map.
    const ranks = [1, 2, 4, 5, 6, 7, 8, -1, -1.5, -1.75, -2, -2.5, -3, 7.5]
    expect(orderRanks(ranks)).toEqual([
      1, 2, 4, 5, 6, 7, 7.5, 8,
      -1, -1.5, -1.75, -2, -2.5, -3,
    ])
  })

  it('does not mutate its input', () => {
    const input = [3, 1, 2]
    orderRanks(input)
    expect(input).toEqual([3, 1, 2])
  })
})
