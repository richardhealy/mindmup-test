/**
 * The canvas dot grid.
 *
 * The grid is anchored to the *map*, not the screen: a dot sits on a fixed map
 * coordinate, so it travels with a pan and scales with a zoom. That is what makes
 * the map feel like it is lying on a surface.
 *
 * The first attempt also stepped the spacing by powers of two to keep it legible
 * when zoomed out, and that was the mistake — each step resized the dots and
 * shifted their phase in the same instant, so zooming made the background crawl.
 * Spacing is now perfectly continuous: `GRID_BASE_PX * scale`, nothing else.
 *
 * Which leaves the problem the stepping was there to solve. At fit scale the
 * Critical Thinking map sits around 0.07–0.17, where a 26px grid lands between 2
 * and 4 screen pixels and turns to grey noise. So instead of changing the
 * spacing, the grid **fades out** as the dots crowd together. Continuous
 * everywhere, and it leaves the screen cleanly rather than becoming texture.
 */

/** Grid spacing in map coordinates. Multiply by scale for the on-screen value. */
export const GRID_BASE_PX = 26

export interface GridFadeOptions {
  /** At or below this on-screen spacing the grid is invisible. */
  fadeFrom?: number
  /** At or above this on-screen spacing the grid is at full strength. */
  fadeTo?: number
  /** Full-strength dot alpha. */
  max?: number
}

/*
 * The band is set so the grid is already present at the scales maps fit at, and
 * strengthens as the dots spread. Keeping alpha proportional to spacing holds the
 * total ink roughly constant, so a dense grid reads as faint and an open one
 * reads as crisp, rather than the dense case reading as a grey wash.
 */
const DEFAULTS = {
  fadeFrom: 6,
  fadeTo: 14,
  max: 0.26,
}

/**
 * Dot alpha for a given on-screen spacing: nothing when the dots would crowd,
 * ramping to full once they are comfortably apart.
 */
export function gridOpacity(spacingPx: number, options: GridFadeOptions = {}): number {
  const { fadeFrom, fadeTo, max } = { ...DEFAULTS, ...options }
  if (!Number.isFinite(spacingPx) || spacingPx <= fadeFrom) return 0
  if (spacingPx >= fadeTo) return max

  return (max * (spacingPx - fadeFrom)) / (fadeTo - fadeFrom)
}
