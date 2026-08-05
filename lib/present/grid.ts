/**
 * Spacing for the canvas dot grid.
 *
 * The grid has to travel with the map — pan it and the dots move, zoom and they
 * spread — otherwise it reads as wallpaper behind the map rather than a surface
 * the map sits on. But a fixed spacing in map coordinates is unusable at the
 * extremes: the Critical Thinking map fits at scale 0.17, where a 24px grid
 * would be 4px on screen and turn to mush.
 *
 * So the spacing steps by powers of two, choosing whichever multiple of `base`
 * lands in a comfortable on-screen band. Zooming makes the grid subdivide the
 * way a map or a design tool does, instead of dissolving.
 */

export interface GridOptions {
  /** Grid spacing in map coordinates at scale 1. */
  base?: number
  /** Comfortable on-screen spacing, in CSS pixels. */
  min?: number
  max?: number
}

const DEFAULTS = {
  base: 24,
  min: 18,
  max: 56,
}

/** Spacing in *map* coordinates. Multiply by scale for the on-screen value. */
export function gridSpacing(scale: number, options: GridOptions = {}): number {
  const { base, min, max } = { ...DEFAULTS, ...options }
  if (!Number.isFinite(scale) || scale <= 0) return base

  let spacing = base
  // Bounded rather than `while (true)`: 40 doublings covers every scale the
  // camera can produce, and guarantees this returns even on absurd input.
  for (let i = 0; i < 40 && spacing * scale < min; i++) spacing *= 2
  for (let i = 0; i < 40 && spacing * scale > max; i++) spacing /= 2

  return spacing
}
