'use client'

import { useMemo, useState } from 'react'
import { parseMup } from '@/lib/mup/parse'
import { Presenter } from '@/components/Presenter'
import { MapExplorer } from '@/components/MapExplorer'
import { PresentMenu } from '@/components/PresentMenu'
import { STYLES, styleById } from '@/lib/present/styles'
import {
  detectTemplateTitles,
  templateNodeIds,
  pruneTemplates,
} from '@/lib/present/template'
import { estimateNodeSize } from '@/lib/present/geometry'
import { REFERENCE_LANDSCAPE } from '@/lib/present/constants'
import productivity from '@/maps/productivity.json'
import saas from '@/maps/saas.json'
import critical from '@/maps/critical-thinking.json'

const SAMPLES = [
  {
    key: 'productivity',
    label: 'Personal Productivity System',
    hint: '30 nodes, depth 2',
    raw: productivity,
  },
  {
    key: 'saas',
    label: 'Launching a SaaS Product',
    hint: '101 nodes, depth 4',
    raw: saas,
  },
  {
    key: 'critical',
    label: 'Critical Thinking & Problem Solving',
    hint: '222 nodes, depth 10, two roots',
    raw: critical,
  },
]

/**
 * Three screens: choose a map, explore it, present it.
 *
 * Presenting is an action taken *from* a map rather than a mode chosen before
 * seeing one — you open a map, look at it, and then decide to present. That also
 * puts the choice of style at the moment it means something, next to the map it
 * applies to.
 */
export default function Home() {
  const [selected, setSelected] = useState<string | null>(null)
  const [styleId, setStyleId] = useState<string | null>(null)
  const [simplify, setSimplify] = useState(true)

  const sample = SAMPLES.find((s) => s.key === selected)

  const parsed = useMemo(() => {
    if (!sample) return null
    try {
      return parseMup(sample.raw)
    } catch {
      return null
    }
  }, [sample])

  /*
   * Some maps are mostly scaffolding: the Critical Thinking map repeats
   * "Example", "Common Misconception", "Why people believe it" and "Discussion
   * Question" across roughly half its nodes. That is worth lifting out of a
   * presentation — but not out of the map itself, so the explorer always shows
   * everything and simplification applies only to the deck.
   */
  const templates = useMemo(
    () => (parsed ? detectTemplateTitles(parsed) : new Set<string>()),
    [parsed],
  )

  const demotedCount = useMemo(
    () => (parsed ? templateNodeIds(parsed, templates).size : 0),
    [parsed, templates],
  )

  const { model: presentModel, supporting } = useMemo(() => {
    if (!parsed) return { model: null, supporting: new Map<string, string[][]>() }
    if (!simplify) return { model: parsed, supporting: new Map<string, string[][]>() }
    return pruneTemplates(parsed, templateNodeIds(parsed, templates))
  }, [parsed, templates, simplify])

  const stepCounts = useMemo(() => {
    if (!presentModel) return new Map<string, number>()
    const ctx = { viewport: REFERENCE_LANDSCAPE, sizeOf: estimateNodeSize }
    return new Map(
      STYLES.map((s) => {
        try {
          return [s.id, s.buildSteps(presentModel, ctx).length] as const
        } catch {
          return [s.id, 0] as const
        }
      }),
    )
  }, [presentModel])

  const style = styleId ? styleById(styleId) : null

  if (style && presentModel) {
    return (
      <Presenter
        model={presentModel}
        style={style}
        supporting={supporting}
        onExit={() => setStyleId(null)}
        onChangeStyle={(id) => setStyleId(id)}
      />
    )
  }

  if (parsed) {
    return (
      <MapExplorer
        model={parsed}
        header={
          <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex items-start gap-4 p-4 sm:p-6">
            <div className="pointer-events-auto flex min-w-0 flex-1 items-center gap-3">
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="shrink-0 rounded-lg px-2 py-1.5 text-sm text-stone-600 hover:bg-black/5"
              >
                ← Maps
              </button>
              <span className="truncate text-sm font-medium text-stone-900">
                {parsed.title}
              </span>
            </div>
            <div className="pointer-events-auto shrink-0">
              <PresentMenu
                stepCounts={stepCounts}
                simplify={simplify}
                simplifyLabel={
                  demotedCount > 0
                    ? `Simplify repeated detail — this map repeats ${[...templates]
                        .slice(0, 2)
                        .join(
                          ', ',
                        )} and others across ${demotedCount} nodes. Shown as supporting detail instead.`
                    : null
                }
                onSimplifyChange={setSimplify}
                onPresent={(id) => setStyleId(id)}
              />
            </div>
          </div>
        }
      />
    )
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-2xl flex-col justify-center gap-8 bg-white p-8">
      <div>
        <h1 className="text-2xl font-medium text-stone-900">MindMup Present Mode</h1>
        <p className="mt-2 text-stone-600">
          Open a map to explore it, then present it in whichever style suits.
        </p>
        {selected && !parsed ? (
          <p className="mt-3 text-sm text-red-600">That map could not be parsed.</p>
        ) : null}
      </div>

      <ul className="flex flex-col gap-3">
        {SAMPLES.map((s) => (
          <li key={s.key}>
            <button
              type="button"
              onClick={() => {
                setStyleId(null)
                setSelected(s.key)
              }}
              className="w-full rounded-xl border border-stone-200 bg-white px-5 py-4 text-left transition hover:border-stone-400"
            >
              <span className="block font-medium text-stone-900">{s.label}</span>
              <span className="block text-sm text-stone-500">{s.hint}</span>
            </button>
          </li>
        ))}
      </ul>
    </main>
  )
}
