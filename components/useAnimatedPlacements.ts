'use client'

import { useEffect, useRef, useState } from 'react'
import type { Placement } from '@/lib/present/compact'
import { MOTION_MS } from '@/lib/ui/motion'

/** Matches the `ease-out` used elsewhere in the presenter. */
function easeOutCubic(t: number): number {
  return 1 - (1 - t) ** 3
}

/**
 * Interpolates node positions toward `target` over `duration` ms.
 *
 * The point is that everything on screen reads from *one* animated source. When
 * nodes were animated by CSS transition while connectors were SVG lines drawn
 * straight at their destination coordinates, the lines snapped to their final
 * positions while the nodes were still gliding. Driving both from the same
 * per-frame interpolation keeps them attached.
 *
 * `fallback` supplies a node's resting position — its true baked-in coordinates —
 * so leaving a compacted frame animates back rather than jumping.
 */
export function useAnimatedPlacements(
  target: Map<string, Placement> | null,
  fallback: (id: string) => Placement,
  duration = MOTION_MS,
): Map<string, Placement> | null {
  const [current, setCurrent] = useState<Map<string, Placement> | null>(target)
  const currentRef = useRef<Map<string, Placement> | null>(target)
  const frameRef = useRef<number | null>(null)

  useEffect(() => {
    const from = currentRef.current
    const resolveFallback = fallback

    // Nothing has moved and nothing is moving.
    if (from === null && target === null) return

    const ids = new Set<string>([...(from?.keys() ?? []), ...(target?.keys() ?? [])])
    if (ids.size === 0) {
      currentRef.current = target
      setCurrent(target)
      return
    }

    const start = new Map<string, Placement>()
    const end = new Map<string, Placement>()
    for (const id of ids) {
      start.set(id, from?.get(id) ?? resolveFallback(id))
      end.set(id, target?.get(id) ?? resolveFallback(id))
    }

    let startedAt: number | null = null
    let settled = false

    const settle = () => {
      if (settled) return
      settled = true
      currentRef.current = target
      setCurrent(target)
    }

    const step = (now: number) => {
      if (startedAt === null) startedAt = now
      const t = Math.min(1, (now - startedAt) / duration)
      const eased = easeOutCubic(t)

      const next = new Map<string, Placement>()
      for (const id of ids) {
        const a = start.get(id)!
        const b = end.get(id)!
        next.set(id, {
          x: a.x + (b.x - a.x) * eased,
          y: a.y + (b.y - a.y) * eased,
        })
      }

      currentRef.current = next
      setCurrent(next)

      if (t < 1) {
        frameRef.current = requestAnimationFrame(step)
      } else {
        // Settle exactly on the target so no rounding drift accumulates, and
        // drop back to null when nothing is displaced any more.
        settle()
        frameRef.current = null
      }
    }

    frameRef.current = requestAnimationFrame(step)

    /*
     * requestAnimationFrame does not run while the tab is hidden, so a frame
     * change in a background tab would leave nodes frozen part-way with nothing
     * to restart them. Timers still run, so this guarantees we land on the
     * target whether or not a single frame was ever painted.
     */
    const guard = setTimeout(settle, duration + 50)

    return () => {
      if (frameRef.current !== null) cancelAnimationFrame(frameRef.current)
      frameRef.current = null
      clearTimeout(guard)
    }
    // `fallback` is memoised by the caller on the map identity, so this does not
    // restart the animation on every render.
  }, [target, duration, fallback])

  return current
}
