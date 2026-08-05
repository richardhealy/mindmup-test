'use client'

import type { MapNode } from '@/lib/mup/types'
import type { StageProps } from '@/lib/present/style'
import { chaptersOf, type ChapterStep } from '@/lib/present/styles/chapters'
import { subtreeNodes } from '@/lib/present/geometry'

/**
 * Chapters: the map at branch altitude, as a document.
 *
 * The other two styles fit each beat to the screen — a camera move, or one idea
 * set large. This one deliberately does not: a chapter is a readable column that
 * scrolls if it needs to. That is the right behaviour for the job it does
 * (reviewing, recapping, running an agenda) and it is a third distinct shape for
 * the style abstraction to accommodate, which is the real test of it.
 */
export function ChaptersStage({ model, step }: StageProps<ChapterStep>) {
  const chapters = chaptersOf(model)

  if (step.kind === 'contents') {
    return (
      <Surface>
        <p className="text-xs font-medium uppercase tracking-[0.14em] text-stone-500">
          Contents
        </p>
        <h1 className="mt-3 text-4xl font-bold leading-tight tracking-tight text-stone-900 sm:text-5xl">
          {model.title}
        </h1>
        <ol className="mt-10 flex flex-col">
          {chapters.map((chapter, i) => (
            <li
              key={chapter.id}
              className="flex items-baseline gap-4 border-b border-stone-200 py-3 last:border-0"
            >
              <span className="w-6 shrink-0 text-sm tabular-nums text-stone-400">
                {i + 1}
              </span>
              <span className="flex-1 text-lg text-stone-900">{chapter.title}</span>
              <span className="shrink-0 text-sm tabular-nums text-stone-400">
                {subtreeNodes(chapter).length - 1 || '—'}
              </span>
            </li>
          ))}
        </ol>
      </Surface>
    )
  }

  const chapter = model.nodesById.get(step.nodeId)
  if (!chapter) return null
  const position = chapters.findIndex((c) => c.id === chapter.id)

  return (
    <Surface>
      <p className="text-xs font-medium uppercase tracking-[0.14em] text-stone-500">
        Chapter {position + 1} of {chapters.length}
      </p>
      <h1 className="mt-3 text-4xl font-bold leading-tight tracking-tight text-stone-900 sm:text-5xl">
        {chapter.title}
      </h1>

      {chapter.children.length > 0 ? (
        <div className="mt-10">
          <Outline nodes={chapter.children} depth={0} />
        </div>
      ) : (
        <p className="mt-8 text-stone-500">No further detail in this chapter.</p>
      )}
    </Surface>
  )
}

function Surface({ children }: { children: React.ReactNode }) {
  return (
    <div className="absolute inset-0 overflow-y-auto bg-[#FBFBFA]">
      <div className="mx-auto max-w-2xl px-6 pb-32 pt-20 sm:px-10 sm:pt-24">
        <div className="cine-enter">{children}</div>
      </div>
    </div>
  )
}

/** Depth reads as indent and as weight, so a long chapter still has structure. */
function Outline({ nodes, depth }: { nodes: MapNode[]; depth: number }) {
  return (
    <ul className={depth === 0 ? 'flex flex-col gap-5' : 'mt-2 flex flex-col gap-1.5'}>
      {nodes.map((node) => (
        <li key={node.id}>
          <div className="flex items-baseline gap-3">
            <span
              aria-hidden
              className={`mt-2 h-1.5 w-1.5 shrink-0 rounded-full ${
                depth === 0 ? 'bg-stone-900' : 'bg-stone-300'
              }`}
            />
            <span
              className={
                depth === 0
                  ? 'text-xl font-medium text-stone-900'
                  : 'text-base text-stone-600'
              }
            >
              {node.title}
            </span>
          </div>
          {node.children.length > 0 ? (
            <div className="ml-[1.125rem] border-l border-stone-200 pl-4">
              <Outline nodes={node.children} depth={depth + 1} />
            </div>
          ) : null}
        </li>
      ))}
    </ul>
  )
}
