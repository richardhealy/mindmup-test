'use client'

import type { MapNode } from '@/lib/mup/types'

/**
 * Surfaces notes and attachments for every node in the current frame, not just
 * the focused one. In the sample maps the nodes carrying rich content are
 * always leaves inside a folded subtree, so they are never a frame's focus —
 * keying this off the focus alone would drop their content silently.
 */
export function DetailPanel({
  nodes,
  theme = 'light',
}: {
  nodes: MapNode[]
  theme?: 'light' | 'dark'
}) {
  const enriched = nodes.filter((n) => n.note || n.attachmentName)
  if (enriched.length === 0) return null

  const dark = theme === 'dark'
  const shell = dark ? 'bg-white/10 text-white/80' : 'bg-white/95 text-stone-700'
  const label = dark ? 'text-white/50' : 'text-stone-500'

  return (
    <aside
      className={`absolute bottom-24 right-6 max-h-[45vh] max-w-sm overflow-y-auto rounded-xl p-4 text-sm shadow-lg backdrop-blur ${shell}`}
    >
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
    </aside>
  )
}
