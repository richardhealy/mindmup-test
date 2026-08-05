import type { MapModel, MapNode } from '../../mup/types'
import type { Step } from '../style'
import { subtreeNodes } from '../geometry'

/**
 * Chapters: one stop per top-level branch.
 *
 * The other two styles walk a map at the altitude of a single idea, which is
 * right for presenting but makes a large map long — 34 stops in the guided map,
 * 157 in cinematic. Sometimes the useful altitude is the branch: "here are the
 * fourteen things this course covers, and here is what is inside each one."
 *
 * That turns a 222-node map into about sixteen stops, and it is the shape you
 * want for a review, a recap, or an agenda rather than a full delivery.
 */
export type ChapterStep = Step &
  (
    | { kind: 'contents'; chapterIds: string[]; nodeIds: string[] }
    | { kind: 'chapter'; nodeId: string; nodeIds: string[] }
  )

/**
 * The chapters of a map: every child of every root, plus any root that has no
 * children of its own (the detached sticky in the sample map is a chapter in
 * itself rather than a heading over others).
 */
export function chaptersOf(model: MapModel): MapNode[] {
  return model.roots.flatMap((root) =>
    root.children.length > 0 ? root.children : [root],
  )
}

export function buildChapterSteps(model: MapModel): ChapterStep[] {
  const chapters = chaptersOf(model)
  const rootTitleOf = (chapter: MapNode) =>
    model.roots.find((root) => root.id === chapter.parentId)?.title

  const steps: ChapterStep[] = [
    {
      id: 'contents',
      kind: 'contents',
      chapterIds: chapters.map((c) => c.id),
      nodeIds: model.roots.map((r) => r.id),
      focusId: null,
      path: [],
      label: model.title,
    },
  ]

  for (const chapter of chapters) {
    const root = rootTitleOf(chapter)
    steps.push({
      id: `chapter:${chapter.id}`,
      kind: 'chapter',
      nodeId: chapter.id,
      nodeIds: subtreeNodes(chapter).map((n) => n.id),
      focusId: chapter.id,
      // A chapter that *is* a root has no parent to name above it.
      path: root ? [root, chapter.title] : [chapter.title],
      label: chapter.title || '(untitled)',
    })
  }

  return steps
}
