'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { MapModel, MapNode } from '@/lib/mup/types'
import type { AnyStyle, Step } from '@/lib/present/style'
import { estimateNodeSize } from '@/lib/present/geometry'
import type { Size } from '@/lib/present/compact'
import { Chrome } from './Chrome'
import { DetailPanel } from './DetailPanel'

const FALLBACK_VIEWPORT = { width: 1440, height: 900 }

interface Props {
  model: MapModel
  style: AnyStyle
  /** Detail lifted out by template simplification, keyed by the node it hangs off. */
  supporting?: Map<string, string[][]>
  onExit: () => void
  onChangeStyle?: (styleId: string) => void
}

/**
 * Owns only what every presentation style shares: which step you are on, how
 * you move between them, and how position is communicated. What a step *is*
 * and how it is drawn belong to the style.
 */
export function Presenter({
  model,
  style,
  supporting,
  onExit,
  onChangeStyle,
}: Props) {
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

  const sizeOf = useCallback((node: MapNode): Size => estimateNodeSize(node), [])

  const steps: Step[] = useMemo(
    () => style.buildSteps(model, { viewport, sizeOf }),
    [style, model, viewport, sizeOf],
  )

  const safeIndex = Math.min(index, steps.length - 1)
  const step = steps[safeIndex]

  /*
   * Switching style mid-presentation has to preserve *place*, not index — the
   * two decks have different lengths and different beats, so step 15 of one
   * means nothing in the other. Land on the same node instead. This is also
   * the clearest demonstration that the abstraction is real: navigation and
   * position survive a complete change of visual language.
   */
  const pendingFocus = useRef<string | null>(null)
  const lastStyleId = useRef(style.id)

  const handleStyleChange = useCallback(
    (id: string) => {
      // Captured here, in the handler, while the outgoing style's step is still
      // the current one.
      pendingFocus.current = step.focusId
      onChangeStyle?.(id)
    },
    [onChangeStyle, step.focusId],
  )

  useEffect(() => {
    if (lastStyleId.current === style.id) return
    lastStyleId.current = style.id

    const focus = pendingFocus.current
    const match = focus ? steps.findIndex((s) => s.focusId === focus) : -1
    setIndex(match >= 0 ? match : 0)
  }, [style.id, steps])

  const go = useCallback(
    (delta: number) =>
      setIndex((i) => Math.max(0, Math.min(steps.length - 1, i + delta))),
    [steps.length],
  )

  const jumpToNode = useCallback(
    (nodeId: string) => {
      const focused = steps.findIndex((s) => s.focusId === nodeId)
      if (focused >= 0) setIndex(focused)
    },
    [steps],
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
        End: () => setIndex(steps.length - 1),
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
  }, [steps.length, go, onExit])

  const framedNodes = useMemo(() => {
    // Rich content is shown for whatever this step covers. Styles that expose a
    // node set say so; otherwise fall back to the focused node alone.
    const ids =
      'nodeIds' in step && Array.isArray(step.nodeIds)
        ? (step.nodeIds as string[])
        : step.focusId
          ? [step.focusId]
          : []
    return ids.flatMap((id) => model.nodesById.get(id) ?? [])
  }, [step, model])

  const framedSupporting = useMemo(() => {
    if (!supporting || supporting.size === 0) return []
    return framedNodes.flatMap((node) => {
      const trails = supporting.get(node.id)
      return trails ? [{ id: node.id, title: node.title, trails }] : []
    })
  }, [framedNodes, supporting])

  const dark = style.theme === 'dark'
  const Stage = style.Stage

  return (
    <div
      ref={shell}
      className={`relative h-screen w-screen overflow-hidden ${
        dark ? 'bg-black' : 'bg-[#F7F7F8]'
      }`}
    >
      <Stage
        model={model}
        step={step}
        index={safeIndex}
        viewport={viewport}
        onNodeClick={jumpToNode}
      />

      {/* Keyed by step so the drawer closes when you move on. */}
      <DetailPanel
        key={step.id}
        nodes={framedNodes}
        supporting={framedSupporting}
        theme={style.theme}
      />

      <Chrome
        step={step}
        index={safeIndex}
        total={steps.length}
        theme={style.theme}
        styleName={style.name}
        onPrev={() => go(-1)}
        onNext={() => go(1)}
        onExit={onExit}
        styleId={style.id}
        onChangeStyle={onChangeStyle ? handleStyleChange : undefined}
      />
    </div>
  )
}
