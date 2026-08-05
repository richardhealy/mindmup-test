'use client'

import { useState } from 'react'
import type { MapNode } from '@/lib/mup/types'

export interface SupportingEntry {
  id: string
  title: string
  trails: string[][]
}

/** Cap before the panel stops being a glance and starts being a document. */
const MAX_SUPPORTING = 6

/**
 * Distinct nodes can share a title — a chapter containing the map's deep chain
 * has three separate nodes called "Deductive Reasoning". Identical entries read
 * as a rendering bug, so collapse exact repeats while keeping genuinely
 * different detail under the same heading.
 */
function dedupe(entries: SupportingEntry[]): SupportingEntry[] {
  const seen = new Set<string>()
  return entries.filter((entry) => {
    const signature = `${entry.title} ${JSON.stringify(entry.trails)}`
    if (seen.has(signature)) return false
    seen.add(signature)
    return true
  })
}

const PALETTE = {
  light: {
    shell: 'bg-white/95 text-stone-700',
    label: 'text-stone-500',
    rule: 'border-stone-200',
    tab: 'bg-white/95 text-stone-600',
  },
  dark: {
    shell: 'bg-white/10 text-white/80',
    label: 'text-white/50',
    rule: 'border-white/15',
    tab: 'bg-white/10 text-white/70',
  },
} as const

/**
 * Everything attached to the current step that is not a node on the slide:
 * notes, attachments, and detail lifted out by template simplification.
 *
 * Rich content is keyed off the frame's whole node set rather than its focus,
 * because in the sample maps every node carrying a note or attachment is a leaf
 * inside a folded subtree and so is never a focus — keying off the focus alone
 * dropped it silently. Demoted scaffolding appears for the same reason: taking
 * it off the slide is a presentation decision, not a licence to lose it.
 *
 * On a narrow screen it starts closed. There is no room for a floating panel
 * over a phone-width column — it covered half the chapter — so it collapses to a
 * tab that says how much is behind it.
 *
 * The caller keys this component by step, so moving on resets the drawer without
 * an effect synchronising state that can simply be derived from identity.
 */
export function DetailPanel({
  nodes,
  supporting = [],
  theme = 'light',
}: {
  nodes: MapNode[]
  supporting?: SupportingEntry[]
  theme?: 'light' | 'dark'
}) {
  const [open, setOpen] = useState(false)

  const enriched = nodes.filter((n) => n.note || n.attachmentName)
  const distinct = dedupe(supporting)
  const shown = distinct.slice(0, MAX_SUPPORTING)
  const hidden = distinct.length - shown.length
  const count = enriched.length + distinct.length

  if (count === 0) return null

  const c = PALETTE[theme]

  return (
    <>
      {/* Narrow: a tab, until asked. */}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className={`absolute bottom-24 right-4 rounded-full px-3 py-1.5 text-xs shadow-lg backdrop-blur sm:hidden ${c.tab}`}
      >
        {open ? 'Hide detail' : `Detail (${count})`}
      </button>

      <aside
        className={`absolute bottom-36 right-4 max-h-[38vh] max-w-sm overflow-y-auto rounded-xl p-4 text-sm shadow-lg backdrop-blur sm:bottom-24 sm:right-6 sm:max-h-[45vh] ${
          open ? '' : 'hidden sm:block'
        } ${c.shell}`}
      >
        {enriched.length > 0 ? (
          <ul className="flex flex-col gap-3">
            {enriched.map((node) => (
              <li key={node.id}>
                <p
                  className={`mb-1 text-xs font-medium uppercase tracking-wide ${c.label}`}
                >
                  {node.title}
                </p>
                {node.note ? <p className="whitespace-pre-wrap">{node.note}</p> : null}
                {node.attachmentName ? (
                  <p className={`mt-1 ${c.label}`}>Attachment: {node.attachmentName}</p>
                ) : null}
              </li>
            ))}
          </ul>
        ) : null}

        {distinct.length > 0 ? (
          <div className={enriched.length > 0 ? `mt-3 border-t pt-3 ${c.rule}` : ''}>
            <p className={`mb-2 text-xs font-medium uppercase tracking-wide ${c.label}`}>
              Supporting detail
            </p>
            <ul className="flex flex-col gap-1.5">
              {shown.map((entry) => (
                <li key={entry.id}>
                  <span className={c.label}>{entry.title}:</span>{' '}
                  {entry.trails.map((trail, i) => (
                    // Keyed by content: dedupe() above has already removed exact
                    // repeats, and trails reorder when the map changes.
                    <span key={trail.join('/')}>
                      {i > 0 ? <span className={c.label}> · </span> : null}
                      {trail.join(' → ')}
                    </span>
                  ))}
                </li>
              ))}
            </ul>
            {hidden > 0 ? (
              <p className={`mt-2 text-xs ${c.label}`}>and {hidden} more on this step</p>
            ) : null}
          </div>
        ) : null}
      </aside>
    </>
  )
}
