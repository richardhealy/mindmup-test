import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach } from 'vitest'

afterEach(cleanup)

/*
 * jsdom has no ResizeObserver, and MapCanvas needs one: it measures nodes from
 * layout rather than from the file, and its connectors are drawn from those
 * measurements — unmeasured nodes have no centre, so no line is drawn between
 * them.
 *
 * So this double fires the callback on observe(), which is what the real one
 * does for the initial batch. jsdom reports every box as 0x0, so the resulting
 * geometry is degenerate; that is fine for asserting which elements exist and
 * how they are wired, and tests should not assert on jsdom coordinates.
 */
class ImmediateResizeObserver implements ResizeObserver {
  constructor(private readonly callback: ResizeObserverCallback) {}

  observe() {
    this.callback([], this)
  }

  unobserve() {}
  disconnect() {}
}

globalThis.ResizeObserver ??= ImmediateResizeObserver
