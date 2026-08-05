'use client'

import type { MapNode } from '@/lib/mup/types'
import type { StageProps } from '@/lib/present/style'
import { chaptersOf, type ChapterStep } from '@/lib/present/styles/chapters'
import { subtreeNodes } from '@/lib/present/geometry'
import { outlineRows } from '@/lib/present/outline'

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
          <Outline nodes={chapter.children} />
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

const INDENT_REM = 1.15

/**
 * Rows rather than nested lists. `outlineRows` has already decided which runs
 * are sequences and capped the indent, so this only has to draw them — depth as
 * a left offset, and a step number where a run was recognised as a process.
 */
function Outline({ nodes }: { nodes: MapNode[] }) {
  const rows = outlineRows(nodes)

  return (
    <ul className="flex flex-col">
      {rows.map((row) => {
        const top = row.depth === 0
        const starts = row.sequence === 1
        return (
          <li
            key={row.node.id}
            className={top || starts ? 'mt-4 first:mt-0' : 'mt-1.5'}
            style={{ paddingLeft: `${row.depth * INDENT_REM}rem` }}
          >
            <div className="flex items-baseline gap-3">
              {row.sequence !== undefined ? (
                <span className="w-6 shrink-0 text-right text-sm tabular-nums text-stone-400">
                  {row.sequence}
                </span>
              ) : (
                <span
                  aria-hidden
                  className={`h-1.5 w-1.5 shrink-0 translate-y-[-0.15em] rounded-full ${
                    top ? 'bg-stone-900' : 'bg-stone-300'
                  }`}
                />
              )}
              <span
                className={
                  top && !row.sequence
                    ? 'text-xl font-medium text-stone-900'
                    : row.sequence !== undefined
                      ? 'text-base text-stone-700'
                      : 'text-base text-stone-600'
                }
              >
                {row.node.title}
              </span>
            </div>
          </li>
        )
      })}
    </ul>
  )
}
