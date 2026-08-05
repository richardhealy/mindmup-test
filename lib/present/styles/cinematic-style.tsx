import type { PresentationStyle } from '../style'
import { buildCinematicSteps, type CinematicStep } from './cinematic'
import { CinematicStage } from '../../../components/stages/CinematicStage'

export const cinematicStyle: PresentationStyle<CinematicStep> = {
  id: 'cinematic',
  name: 'Cinematic',
  description:
    'One idea at a time on black. Each branch is introduced, then its points are revealed one press at a time. Long, but built for presenting to a room.',
  theme: 'dark',
  buildSteps: (model) => buildCinematicSteps(model),
  Stage: CinematicStage,
}
