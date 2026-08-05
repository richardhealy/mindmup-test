/**
 * Type sizing for the composed styles.
 *
 * These styles set text at display sizes into fixed boxes, so a title that is
 * merely *long* is not the hard case — a single long **word** is. "Misconception"
 * cannot be broken across lines, so it sets the smallest size the box can accept,
 * regardless of how much room the rest of the title needs.
 *
 * Sizing has to happen before layout (the value feeds the camera and the box
 * geometry), so this estimates rather than measures. Estimates are fine here:
 * being 10% conservative costs a little elegance, while overflowing costs
 * legibility.
 */

export interface FitOptions {
  text: string
  boxWidth: number
  boxHeight: number
  maxSize: number
  minSize?: number
  /** Advance width of an average glyph, as a fraction of font size. */
  charRatio?: number
  lineHeight?: number
}

const DEFAULTS = {
  minSize: 13,
  charRatio: 0.56,
  lineHeight: 1.08,
}

function longestWordLength(text: string): number {
  return text
    .split(/\s+/)
    .reduce((longest, word) => Math.max(longest, word.length), 0)
}

/** Does `text` fit the box when set at `size`? */
export function textFits(size: number, o: Required<FitOptions>): boolean {
  const { text, boxWidth, boxHeight, charRatio, lineHeight } = o

  // An unbreakable word must fit on one line.
  if (longestWordLength(text) * charRatio * size > boxWidth) return false

  const charsPerLine = Math.max(1, Math.floor(boxWidth / (charRatio * size)))
  const lines = Math.max(1, Math.ceil(text.length / charsPerLine))
  return lines * size * lineHeight <= boxHeight
}

/**
 * Largest size, up to `maxSize`, at which `text` fits the box. Never returns
 * below `minSize` — past that the honest answer is that the box is too small,
 * and the caller should give it more room rather than set unreadable type.
 */
export function fitTextSize(options: FitOptions): number {
  const o = { ...DEFAULTS, ...options } as Required<FitOptions>
  if (o.text.length === 0) return o.maxSize

  let low = o.minSize
  let high = o.maxSize
  if (textFits(high, o)) return high

  // Binary search: monotonic, so 18 halvings land well inside a pixel.
  for (let i = 0; i < 18; i++) {
    const mid = (low + high) / 2
    if (textFits(mid, o)) low = mid
    else high = mid
  }
  return Math.max(o.minSize, low)
}
