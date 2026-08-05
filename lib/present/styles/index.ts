import type { AnyStyle } from '../style'
import { mapCameraStyle } from './map-camera'
import { cinematicStyle } from './cinematic-style'
import { chaptersStyle } from './chapters-style'

/**
 * The style library. Adding a presentation style means writing a step builder
 * and a Stage component, then adding it here — nothing in the presenter,
 * chrome or navigation needs to change.
 */
export const STYLES: AnyStyle[] = [mapCameraStyle, chaptersStyle, cinematicStyle]

export const DEFAULT_STYLE_ID = mapCameraStyle.id

export function styleById(id: string): AnyStyle | undefined {
  return STYLES.find((style) => style.id === id)
}
