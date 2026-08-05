import type { MapModel } from '../../mup/types'
import type { PresentationStyle, StyleContext } from '../style'
import { buildFrames, type Frame } from '../frames'
import { outlinePlacements, placementBounds } from '../compact'
import { estimateNodeSize, subtreeNodes } from '../geometry'
import {
  PORTRAIT_MAX_ASPECT,
  REFERENCE_LANDSCAPE,
  REFERENCE_PORTRAIT,
} from '../constants'
import { MapCameraStage } from '../../../components/stages/MapCameraStage'

function buildSteps(model: MapModel, { viewport }: StyleContext): Frame[] {
  const portrait = viewport.width / viewport.height <= PORTRAIT_MAX_ASPECT

  /*
   * Segmentation runs against a fixed reference viewport for the orientation,
   * not the live one — otherwise resizing silently renumbers every slide, and
   * a shared "slide 14" means different things to different people.
   */
  const reference = portrait ? REFERENCE_PORTRAIT : REFERENCE_LANDSCAPE
  if (!portrait) return buildFrames(model, reference)

  // Portrait renders subtrees as indented outlines, so segmentation has to be
  // judged on those bounds. Measured against true geometry instead, map 3
  // shatters into 149 steps because almost nothing radial fits 390px.
  return buildFrames(model, reference, {
    measureSubtree: (node) =>
      placementBounds(
        subtreeNodes(node),
        outlinePlacements(node, estimateNodeSize),
        estimateNodeSize,
      ),
  })
}

export const mapCameraStyle: PresentationStyle<Frame> = {
  id: 'map-camera',
  name: 'Guided map',
  description:
    'The real map stays on screen and each step is a camera move over it. Keeps the spatial relationships that make the content a mind map.',
  theme: 'light',
  buildSteps,
  Stage: MapCameraStage,
}
