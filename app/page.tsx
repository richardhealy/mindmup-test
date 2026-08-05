'use client'

import { useMemo, useState } from 'react'
import { parseMup } from '@/lib/mup/parse'
import { Presenter } from '@/components/Presenter'
import { STYLES, DEFAULT_STYLE_ID, styleById } from '@/lib/present/styles'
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

export default function Home() {
  const [selected, setSelected] = useState<string | null>(null)
  const [styleId, setStyleId] = useState(DEFAULT_STYLE_ID)
  const [presenting, setPresenting] = useState(false)

  const model = useMemo(() => {
    const sample = SAMPLES.find((s) => s.key === selected)
    if (!sample) return null
    try {
      return parseMup(sample.raw)
    } catch {
      return null
    }
  }, [selected])

  // Step counts differ enormously between styles, so show them before choosing
  // rather than letting someone discover a 335-step deck by walking into it.
  const stepCounts = useMemo(() => {
    if (!model) return new Map<string, number>()
    const ctx = { viewport: REFERENCE_LANDSCAPE, sizeOf: estimateNodeSize }
    return new Map(
      STYLES.map((s) => {
        try {
          return [s.id, s.buildSteps(model, ctx).length] as const
        } catch {
          return [s.id, 0] as const
        }
      }),
    )
  }, [model])

  const style = styleById(styleId)

  if (presenting && model && style) {
    return (
      <Presenter
        model={model}
        style={style}
        onExit={() => setPresenting(false)}
        onChangeStyle={(id) => setStyleId(id)}
      />
    )
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-2xl flex-col justify-center gap-8 bg-white p-8">
      <div>
        <h1 className="text-2xl font-medium text-stone-900">MindMup Present Mode</h1>
        <p className="mt-2 text-stone-600">
          Pick a map, then a presentation style. Arrow keys or space to advance,
          Escape to exit.
        </p>
        {selected && !model ? (
          <p className="mt-3 text-sm text-red-600">That map could not be parsed.</p>
        ) : null}
      </div>

      <section>
        <h2 className="mb-3 text-xs font-medium uppercase tracking-wide text-stone-500">
          Map
        </h2>
        <ul className="flex flex-col gap-2">
          {SAMPLES.map((sample) => (
            <li key={sample.key}>
              <button
                onClick={() => setSelected(sample.key)}
                aria-pressed={selected === sample.key}
                className={`w-full rounded-xl border px-5 py-4 text-left transition ${
                  selected === sample.key
                    ? 'border-stone-900 bg-stone-50'
                    : 'border-stone-200 bg-white hover:border-stone-400'
                }`}
              >
                <span className="block font-medium text-stone-900">{sample.label}</span>
                <span className="block text-sm text-stone-500">{sample.hint}</span>
              </button>
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h2 className="mb-3 text-xs font-medium uppercase tracking-wide text-stone-500">
          Style
        </h2>
        <ul className="flex flex-col gap-2">
          {STYLES.map((s) => (
            <li key={s.id}>
              <button
                onClick={() => setStyleId(s.id)}
                aria-pressed={styleId === s.id}
                className={`w-full rounded-xl border px-5 py-4 text-left transition ${
                  styleId === s.id
                    ? 'border-stone-900 bg-stone-50'
                    : 'border-stone-200 bg-white hover:border-stone-400'
                }`}
              >
                <span className="flex items-baseline justify-between gap-3">
                  <span className="font-medium text-stone-900">{s.name}</span>
                  {model ? (
                    <span className="shrink-0 text-sm tabular-nums text-stone-500">
                      {stepCounts.get(s.id)} steps
                    </span>
                  ) : null}
                </span>
                <span className="mt-1 block text-sm text-stone-500">{s.description}</span>
              </button>
            </li>
          ))}
        </ul>
      </section>

      <button
        onClick={() => setPresenting(true)}
        disabled={!model}
        className="rounded-xl bg-stone-900 px-5 py-3 font-medium text-white transition hover:bg-stone-700 disabled:opacity-30"
      >
        {model ? 'Present' : 'Choose a map to begin'}
      </button>
    </main>
  )
}
