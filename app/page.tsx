'use client'

import { useMemo, useState } from 'react'
import { parseMup } from '@/lib/mup/parse'
import { Presenter } from '@/components/Presenter'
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

  const model = useMemo(() => {
    if (!selected) return null
    const sample = SAMPLES.find((s) => s.key === selected)
    if (!sample) return null
    try {
      return parseMup(sample.raw)
    } catch {
      return null
    }
  }, [selected])

  if (selected && model) {
    return <Presenter model={model} onExit={() => setSelected(null)} />
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-2xl flex-col justify-center gap-8 bg-white p-8">
      <div>
        <h1 className="text-2xl font-medium text-stone-900">MindMup Present Mode</h1>
        <p className="mt-2 text-stone-600">
          A prototype. Each slide is a camera position over the real map, not a text
          slide. Arrow keys or space to advance, click any node to jump, Escape to exit.
        </p>
        {selected && !model ? (
          <p className="mt-3 text-sm text-red-600">That map could not be parsed.</p>
        ) : null}
      </div>

      <ul className="flex flex-col gap-3">
        {SAMPLES.map((sample) => (
          <li key={sample.key}>
            <button
              onClick={() => setSelected(sample.key)}
              className="w-full rounded-xl border border-stone-200 bg-white px-5 py-4 text-left transition hover:border-stone-400"
            >
              <span className="block font-medium text-stone-900">{sample.label}</span>
              <span className="block text-sm text-stone-500">{sample.hint}</span>
            </button>
          </li>
        ))}
      </ul>
    </main>
  )
}
