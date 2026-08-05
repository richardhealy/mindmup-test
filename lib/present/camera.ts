import type { Rect } from '../mup/types'
import {
  BASE_FONT_PX,
  FRAME_PADDING_PX,
  FRAME_PADDING_RATIO,
  MAX_SCALE,
} from './constants'

export interface Viewport {
  width: number
  height: number
}

export interface Camera {
  scale: number
  tx: number
  ty: number
}

/**
 * Padding scales down on small screens. A fixed 80px border costs a phone 41% of
 * its width, which is the difference between readable and not.
 */
export function paddingFor(viewport: Viewport): number {
  return Math.min(FRAME_PADDING_PX, viewport.width * FRAME_PADDING_RATIO)
}

/** Scale that fits `bounds` inside `viewport`, with padding, never past MAX_SCALE. */
export function fitScale(bounds: Rect, viewport: Viewport): number {
  const padding = paddingFor(viewport)
  const usableWidth = Math.max(1, viewport.width - padding * 2)
  const usableHeight = Math.max(1, viewport.height - padding * 2)

  const byWidth = usableWidth / Math.max(1, bounds.width)
  const byHeight = usableHeight / Math.max(1, bounds.height)

  return Math.min(byWidth, byHeight, MAX_SCALE)
}

/** On-screen font size once `bounds` is fitted. This is what the readability rule tests. */
export function effectiveFontPx(bounds: Rect, viewport: Viewport): number {
  return BASE_FONT_PX * fitScale(bounds, viewport)
}

/** For a wrapper with `transform-origin: 0 0`. */
export function cameraFor(bounds: Rect, viewport: Viewport): Camera {
  const scale = fitScale(bounds, viewport)
  const centreX = bounds.x + bounds.width / 2
  const centreY = bounds.y + bounds.height / 2

  return {
    scale,
    tx: viewport.width / 2 - scale * centreX,
    ty: viewport.height / 2 - scale * centreY,
  }
}
