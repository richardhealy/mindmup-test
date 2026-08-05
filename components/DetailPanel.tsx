'use client'

import type { MapNode } from '@/lib/mup/types'

/**
 * Surfaces notes and attachments for every node in the current frame, not just
 * the focused one. In the sample maps the nodes carrying rich content are
 * always leaves inside a folded subtree, so they are never a frame's focus —
 * keying this off the focus alone would drop their content silently.
 */
export function DetailPanel({ nodes }: { nodes: MapNode[] }) {
  const enriched = nodes.filter((n) => n.note || n.attachmentName)
  if (enriched.length === 0) return null

  return (
    <aside className="absolute bottom-24 right-6 max-h-[45vh] max-w-sm overflow-y-auto rounded-xl bg-white/95 p-4 text-sm shadow-lg backdrop-blur">
      <ul className="flex flex-col gap-3">
        {enriched.map((node) => (
          <li key={node.id}>
            <p className="mb-1 text-xs font-medium uppercase tracking-wide text-stone-500">
              {node.title}
            </p>
            {node.note ? (
              <p className="whitespace-pre-wrap text-stone-700">{node.note}</p>
            ) : null}
            {node.attachmentName ? (
              <p className="mt-1 text-stone-500">Attachment: {node.attachmentName}</p>
            ) : null}
          </li>
        ))}
      </ul>
    </aside>
  )
}
