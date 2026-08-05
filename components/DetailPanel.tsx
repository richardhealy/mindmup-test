'use client'

import type { MapNode } from '@/lib/mup/types'

export function DetailPanel({ node }: { node: MapNode | null }) {
  if (!node) return null
  if (!node.note && !node.attachmentName) return null

  return (
    <aside className="absolute bottom-24 right-6 max-w-sm rounded-xl bg-white/95 p-4 text-sm shadow-lg backdrop-blur">
      <p className="mb-2 text-xs font-medium uppercase tracking-wide text-stone-500">
        {node.title}
      </p>
      {node.note ? <p className="whitespace-pre-wrap text-stone-700">{node.note}</p> : null}
      {node.attachmentName ? (
        <p className="mt-2 text-stone-500">Attachment: {node.attachmentName}</p>
      ) : null}
    </aside>
  )
}
