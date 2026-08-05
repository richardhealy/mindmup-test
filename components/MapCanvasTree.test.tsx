import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MapCanvas } from './MapCanvas'
import { model, node, tree } from './testing/model'

function allIds(m: ReturnType<typeof tree>) {
  return new Set(m.nodesById.keys())
}

/** Root with two children, the first of which has two of its own. */
function nested() {
  return model([
    node({
      id: 'root',
      title: 'Root',
      children: [
        node({
          id: 'a',
          title: 'A',
          depth: 1,
          parentId: 'root',
          children: [
            node({ id: 'a1', title: 'A1', depth: 2, parentId: 'a' }),
            node({ id: 'a2', title: 'A2', depth: 2, parentId: 'a' }),
          ],
        }),
        node({ id: 'b', title: 'B', depth: 1, parentId: 'root' }),
      ],
    }),
  ])
}

const item = (name: string) => screen.getByRole('treeitem', { name: new RegExp(name) })

describe('MapCanvas tree semantics', () => {
  it('exposes the map as a tree named after itself', () => {
    const m = tree(2)
    render(<MapCanvas model={m} activeIds={allIds(m)} />)

    expect(screen.getByRole('tree', { name: 'Test Map' })).toBeInTheDocument()
  })

  it('exposes each node as a treeitem carrying its depth', () => {
    const m = nested()
    render(<MapCanvas model={m} activeIds={allIds(m)} />)

    expect(item('Root')).toHaveAttribute('aria-level', '1')
    expect(item('^A$')).toHaveAttribute('aria-level', '2')
    expect(item('A1')).toHaveAttribute('aria-level', '3')
  })

  it('states each node position among its siblings', () => {
    const m = nested()
    render(<MapCanvas model={m} activeIds={allIds(m)} />)

    expect(item('^A$')).toHaveAttribute('aria-posinset', '1')
    expect(item('^A$')).toHaveAttribute('aria-setsize', '2')
    expect(item('^B$')).toHaveAttribute('aria-posinset', '2')
  })

  /*
   * The whole point: the Critical Thinking map has 222 nodes, and before this
   * every one of them was a tab stop.
   */
  it('offers exactly one tab stop for the entire tree', () => {
    const m = tree(20)
    render(<MapCanvas model={m} activeIds={allIds(m)} />)

    const items = screen.getAllByRole('treeitem')
    expect(items).toHaveLength(21)
    expect(items.filter((el) => el.getAttribute('tabindex') === '0')).toHaveLength(1)
  })

  it('puts the tab stop on the first node before anything is focused', () => {
    const m = nested()
    render(<MapCanvas model={m} activeIds={allIds(m)} />)

    expect(item('Root')).toHaveAttribute('tabindex', '0')
  })

  it('marks exactly one node selected, and it is the one holding the tab stop', () => {
    const m = nested()
    render(<MapCanvas model={m} activeIds={allIds(m)} />)

    const selected = screen
      .getAllByRole('treeitem')
      .filter((el) => el.getAttribute('aria-selected') === 'true')

    expect(selected).toHaveLength(1)
    expect(selected[0]).toHaveAttribute('tabindex', '0')
  })

  /*
   * Focus moves by means other than the arrow keys — clicking a node, most
   * obviously. If the roving state does not follow, the next arrow press
   * navigates from wherever the state was left rather than from what the user
   * is looking at.
   */
  it('moves the tab stop to whatever takes focus', async () => {
    const m = nested()
    render(<MapCanvas model={m} activeIds={allIds(m)} treeNavigation />)

    await userEvent.click(item('A1'))

    expect(item('A1')).toHaveAttribute('tabindex', '0')
    expect(item('Root')).toHaveAttribute('tabindex', '-1')

    // And navigation continues from there, not from the original tab stop.
    await userEvent.keyboard('{ArrowDown}')
    expect(item('A2')).toHaveFocus()
  })
})

describe('MapCanvas tree navigation', () => {
  it('moves down the flattened order with ArrowDown', async () => {
    const m = nested()
    render(<MapCanvas model={m} activeIds={allIds(m)} treeNavigation />)

    item('Root').focus()
    await userEvent.keyboard('{ArrowDown}')

    expect(item('^A$')).toHaveFocus()
    expect(item('^A$')).toHaveAttribute('tabindex', '0')
    expect(item('Root')).toHaveAttribute('tabindex', '-1')
  })

  it('moves back up with ArrowUp', async () => {
    const m = nested()
    render(<MapCanvas model={m} activeIds={allIds(m)} treeNavigation />)

    item('A1').focus()
    await userEvent.keyboard('{ArrowUp}')

    expect(item('^A$')).toHaveFocus()
  })

  it('stops at the ends rather than wrapping', async () => {
    const m = nested()
    render(<MapCanvas model={m} activeIds={allIds(m)} treeNavigation />)

    item('Root').focus()
    await userEvent.keyboard('{ArrowUp}')

    expect(item('Root')).toHaveFocus()
  })

  it('descends to the first child with ArrowRight', async () => {
    const m = nested()
    render(<MapCanvas model={m} activeIds={allIds(m)} treeNavigation />)

    item('^A$').focus()
    await userEvent.keyboard('{ArrowRight}')

    expect(item('A1')).toHaveFocus()
  })

  it('climbs to the parent with ArrowLeft', async () => {
    const m = nested()
    render(<MapCanvas model={m} activeIds={allIds(m)} treeNavigation />)

    item('A2').focus()
    await userEvent.keyboard('{ArrowLeft}')

    expect(item('^A$')).toHaveFocus()
  })

  it('jumps to the first and last node with Home and End', async () => {
    const m = nested()
    render(<MapCanvas model={m} activeIds={allIds(m)} treeNavigation />)

    item('^A$').focus()
    await userEvent.keyboard('{End}')
    expect(item('^B$')).toHaveFocus()

    await userEvent.keyboard('{Home}')
    expect(item('Root')).toHaveFocus()
  })

  it('skips nodes hidden by a compacted frame', async () => {
    const m = nested()
    render(
      <MapCanvas
        model={m}
        activeIds={allIds(m)}
        treeNavigation
        // Only Root and A2 are placed, so A, A1 and B are hidden.
        placements={
          new Map([
            ['root', { x: 0, y: 0 }],
            ['a2', { x: 0, y: 0 }],
          ])
        }
      />,
    )

    item('Root').focus()
    await userEvent.keyboard('{ArrowDown}')

    expect(item('A2')).toHaveFocus()
  })

  /*
   * The presenter binds the arrow keys to the deck, so the map must not also
   * consume them. Navigation is opt-in for that reason.
   */
  it('leaves the arrow keys alone unless navigation is enabled', async () => {
    const m = nested()
    render(<MapCanvas model={m} activeIds={allIds(m)} />)

    item('Root').focus()
    await userEvent.keyboard('{ArrowDown}')

    expect(item('Root')).toHaveFocus()
  })

  it('still activates a node with Enter while navigating', async () => {
    const m = nested()
    const onNodeClick = vi.fn()
    render(
      <MapCanvas
        model={m}
        activeIds={allIds(m)}
        onNodeClick={onNodeClick}
        treeNavigation
      />,
    )

    item('Root').focus()
    await userEvent.keyboard('{ArrowDown}{Enter}')

    expect(onNodeClick).toHaveBeenCalledExactlyOnceWith('a')
  })
})
