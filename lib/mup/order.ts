export type Side = 'left' | 'right'

/** Negative ranks sit on the left of a MindMup map, positive on the right. */
export function sideOf(rank: number): Side {
  return rank < 0 ? 'left' : 'right'
}

/**
 * Reading order for a node's children: the right side top-to-bottom, then the
 * left side top-to-bottom. Within each side, MindMup orders by increasing
 * distance from zero.
 */
export function orderRanks(ranks: number[]): number[] {
  const right = ranks.filter((r) => sideOf(r) === 'right').sort((a, b) => a - b)
  const left = ranks.filter((r) => sideOf(r) === 'left').sort((a, b) => b - a)
  return [...right, ...left]
}
