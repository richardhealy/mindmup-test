'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { MapModel } from '@/lib/mup/types'
import { buildFrames } from '@/lib/present/frames'
import { cameraFor } from '@/lib/present/camera'
import { MapCanvas } from './MapCanvas'
import { Chrome } from './Chrome'
import { DetailPanel } from './DetailPanel'

const FALLBACK_VIEWPORT = { width: 1440, height: 900 }

export function Presenter({ model, onExit }: { model: MapModel; onExit: () => void }) {
  const shell = useRef<HTMLDivElement>(null)
  const [viewport, setViewport] = useState(FALLBACK_VIEWPORT)
  const [index, setIndex] = useState(0)

  useEffect(() => {
    const measure = () => {
      const el = shell.current
      if (el) setViewport({ width: el.clientWidth, height: el.clientHeight })
    }
    measure()
    window.addEventListener('resize', measure)
    return () => window.removeEventListener('resize', measure)
  }, [])

  const frames = useMemo(() => buildFrames(model, viewport), [model, viewport])
  const safeIndex = Math.min(index, frames.length - 1)
  const frame = frames[safeIndex]
  const camera = cameraFor(frame.bounds, viewport)
  const activeIds = useMemo(() => new Set(frame.nodeIds), [frame])

  const go = useCallback(
    (delta: number) =>
      setIndex((i) => Math.max(0, Math.min(frames.length - 1, i + delta))),
    [frames.length],
  )

  const jumpToNode = useCallback(
    (nodeId: string) => {
      // Prefer the frame focused on this node; otherwise the smallest
      // non-overview frame containing it.
      const focused = frames.findIndex((f) => f.focusId === nodeId)
      if (focused >= 0) {
        setIndex(focused)
        return
      }
      const candidates = frames
        .map((f, i) => ({ f, i }))
        .filter(({ f }) => f.kind !== 'overview' && f.nodeIds.includes(nodeId))
        .sort((a, b) => a.f.nodeIds.length - b.f.nodeIds.length)
      if (candidates.length > 0) setIndex(candidates[0].i)
    },
    [frames],
  )

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const actions: Record<string, () => void> = {
        ArrowRight: () => go(1),
        ArrowDown: () => go(1),
        ' ': () => go(1),
        PageDown: () => go(1),
        ArrowLeft: () => go(-1),
        ArrowUp: () => go(-1),
        PageUp: () => go(-1),
        Home: () => setIndex(0),
        End: () => setIndex(frames.length - 1),
        Escape: onExit,
      }
      const action = actions[e.key]
      if (action) {
        e.preventDefault()
        action()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [frames.length, go, onExit])

  const focused = frame.focusId ? model.nodesById.get(frame.focusId) ?? null : null

  return (
    <div ref={shell} className="relative h-screen w-screen overflow-hidden bg-[#F7F7F8]">
      <div
        className="absolute left-0 top-0 origin-top-left transition-transform duration-700 ease-out"
        style={{
          transform: `translate(${camera.tx}px, ${camera.ty}px) scale(${camera.scale})`,
        }}
      >
        <MapCanvas model={model} activeIds={activeIds} onNodeClick={jumpToNode} />
      </div>

      <DetailPanel node={focused} />

      <Chrome
        frame={frame}
        index={safeIndex}
        total={frames.length}
        onPrev={() => go(-1)}
        onNext={() => go(1)}
        onExit={onExit}
      />
    </div>
  )
}
