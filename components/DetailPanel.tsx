'use client'

import type { MapNode } from '@/lib/mup/types'

export interface SupportingEntry {
  title: string
  trails: string[][]
}

/**
 * Everything attached to the current step that is not a node on the slide:
 * notes, attachments, and detail lifted out by template simplification.
 *
 * Both exist for the same reason. Rich content is keyed off the frame's whole
 * node set rather than its focus, because in the sample maps every node
 * carrying a note or attachment is a leaf inside a folded subtree and so is
 * never a focus — keying off the focus alone dropped it silently. Demoted
 * scaffolding is shown here for the same reason: taking it off the slide is a
 * presentation decision, not a licence to lose it.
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
  const enriched = nodes.filter((n) => n.note || n.attachmentName)
  if (enriched.length === 0 && supporting.length === 0) return null

  const dark = theme === 'dark'
  const shell = dark ? 'bg-white/10 text-white/80' : 'bg-white/95 text-stone-700'
  const label = dark ? 'text-white/50' : 'text-stone-500'
  const rule = dark ? 'border-white/15' : 'border-stone-200'

  return (
    <aside
      className={`absolute bottom-24 right-4 max-h-[45vh] max-w-sm overflow-y-auto rounded-xl p-4 text-sm shadow-lg backdrop-blur sm:right-6 ${shell}`}
    >
      {enriched.length > 0 ? (
        <ul className="flex flex-col gap-3">
          {enriched.map((node) => (
            <li key={node.id}>
              <p className={`mb-1 text-xs font-medium uppercase tracking-wide ${label}`}>
                {node.title}
              </p>
              {node.note ? <p className="whitespace-pre-wrap">{node.note}</p> : null}
              {node.attachmentName ? (
                <p className={`mt-1 ${label}`}>Attachment: {node.attachmentName}</p>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}

      {supporting.length > 0 ? (
        <div className={enriched.length > 0 ? `mt-3 border-t pt-3 ${rule}` : ''}>
          <p className={`mb-2 text-xs font-medium uppercase tracking-wide ${label}`}>
            Supporting detail
          </p>
          <ul className="flex flex-col gap-1.5">
            {supporting.map((entry) => (
              <li key={entry.title}>
                <span className={label}>{entry.title}:</span>{' '}
                {entry.trails.map((trail, i) => (
                  <span key={i}>
                    {i > 0 ? <span className={label}> · </span> : null}
                    {trail.join(' → ')}
                  </span>
                ))}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </aside>
  )
}
