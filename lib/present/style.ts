import type { ComponentType } from 'react'
import type { MapModel } from '../mup/types'
import type { Viewport } from './camera'
import type { SizeLookup } from './compact'

/**
 * One beat of a presentation — one press of Next.
 *
 * Every style, however it draws itself, must be able to say which node a beat
 * is about and how you got there. That is what keeps the position indicator
 * (breadcrumb, counter, progress) and click-to-jump working for all of them.
 */
export interface Step {
  id: string
  /** Null only for a title or whole-map beat that is about no single node. */
  focusId: string | null
  /** Ancestor titles, ending at the focus. Drives the breadcrumb. */
  path: string[]
  label: string
}

export interface StyleContext {
  viewport: Viewport
  sizeOf: SizeLookup
}

export interface StageProps<S extends Step = Step> {
  model: MapModel
  step: S
  index: number
  viewport: Viewport
  onNodeClick?: (id: string) => void
}

/**
 * A presentation style owns both halves of the problem: what the beats are,
 * and how a beat is drawn. Splitting those across the boundary was the mistake
 * the first version made — the presenter knew far too much about maps.
 */
export interface PresentationStyle<S extends Step = Step> {
  id: string
  name: string
  description: string
  theme: 'light' | 'dark'
  buildSteps(model: MapModel, ctx: StyleContext): S[]
  Stage: ComponentType<StageProps<S>>
}

/** Styles are stored heterogeneously; each is internally consistent. */
// Both tools' suppressions target the *next* line, so they cannot be stacked —
// ESLint's goes inline instead.
// biome-ignore lint/suspicious/noExplicitAny: each style is internally consistent
export type AnyStyle = PresentationStyle<any> // eslint-disable-line @typescript-eslint/no-explicit-any
