'use client'

import { useEffect, useState } from 'react'

/**
 * A size to lay out against before the element has been measured. Server render
 * and first paint both need one, and a landscape desktop is the better guess.
 */
const FALLBACK_VIEWPORT = { width: 1440, height: 900 }

/**
 * The measured size of `ref`'s element, remeasured on resize.
 *
 * Returns the size only, never the ref: callers that also need the element for
 * their own listeners already hold it.
 */
export function useViewport(ref: React.RefObject<HTMLElement | null>) {
  const [viewport, setViewport] = useState(FALLBACK_VIEWPORT)

  useEffect(() => {
    const measure = () => {
      const el = ref.current
      if (el) setViewport({ width: el.clientWidth, height: el.clientHeight })
    }
    measure()
    window.addEventListener('resize', measure)
    return () => window.removeEventListener('resize', measure)
  }, [ref])

  return viewport
}
