import type { PresentationStyle } from '../style'
import { buildChapterSteps, type ChapterStep } from './chapters'
import { ChaptersStage } from '../../../components/stages/ChaptersStage'

export const chaptersStyle: PresentationStyle<ChapterStep> = {
  id: 'chapters',
  name: 'Chapters',
  description:
    'One stop per top-level branch, each laid out as a readable outline. Turns a large map into a short deck — good for a recap, an agenda, or reading it back on a phone.',
  theme: 'light',
  buildSteps: (model) => buildChapterSteps(model),
  Stage: ChaptersStage,
}
