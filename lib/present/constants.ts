/** Smallest on-screen font size we consider readable by an audience. */
export const MIN_READABLE_PX = 11

/** Base node font size from the sample maps' theme (theme.node[].text.font.sizePx). */
export const BASE_FONT_PX = 19

/** Safety net against pathological geometry producing endless recursion. */
export const MAX_FRAME_DEPTH = 6

/**
 * Presentability limits, applied together. Legibility and presentability are
 * different tests — see `FrameOptions.maxDepthBelow` for why neither of these
 * works on its own.
 */
export const MAX_DEPTH_BELOW_FOCUS = 3
export const MAX_FRAME_NODES = 14

/** Never zoom in past this, or small subtrees look absurdly magnified. */
export const MAX_SCALE = 1.6

/** Breathing room around a framed subtree, in screen pixels, on a large screen. */
export const FRAME_PADDING_PX = 80

/** Padding never eats more than this fraction of the viewport's width. */
export const FRAME_PADDING_RATIO = 0.06

/** Viewports at or below this width/height ratio are treated as portrait. */
export const PORTRAIT_MAX_ASPECT = 1

/**
 * Segmentation runs against a fixed reference viewport rather than the real one,
 * so the deck is the same on every device of a given orientation. Without this,
 * resizing the window silently changes the slide count and every slide number
 * with it — map 3 gives 26 stops at 1440x900 and 52 at 809x851.
 *
 * The deck still differs between orientations, because a phone genuinely cannot
 * show as much legibly as a laptop. That is a real constraint, not an accident.
 */
export const REFERENCE_LANDSCAPE = { width: 1440, height: 810 }
export const REFERENCE_PORTRAIT = { width: 390, height: 844 }

/** Rough advance width per character at BASE_FONT_PX, for estimating node widths. */
export const CHAR_WIDTH_PX = 8.5
