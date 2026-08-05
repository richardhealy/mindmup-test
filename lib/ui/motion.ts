/**
 * Anything driving *position* must move for this long — the camera and the nodes
 * together. Opacity fades elsewhere also happen to run at 700ms; they are not
 * bound by this and deliberately do not import it.
 */
export const MOTION_MS = 700

/**
 * easeOutCubic as a CSS timing function: the exact curve `easeOutCubic()` computes
 * in useAnimatedPlacements. These two must stay the same curve, or the camera and
 * the nodes drift against each other in flight.
 */
export const EASE_OUT_CUBIC = 'cubic-bezier(0.33, 1, 0.68, 1)'
