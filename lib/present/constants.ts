/** Smallest on-screen font size we consider readable by an audience. */
export const MIN_READABLE_PX = 11

/** Base node font size from the sample maps' theme (theme.node[].text.font.sizePx). */
export const BASE_FONT_PX = 19

/** Safety net against pathological geometry producing endless recursion. */
export const MAX_FRAME_DEPTH = 6

/** Never zoom in past this, or small subtrees look absurdly magnified. */
export const MAX_SCALE = 1.6

/** Breathing room around a framed subtree, in screen pixels. */
export const FRAME_PADDING_PX = 80

/** Rough advance width per character at BASE_FONT_PX, for estimating node widths. */
export const CHAR_WIDTH_PX = 8.5
