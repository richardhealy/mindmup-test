import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MapCanvas } from './MapCanvas'
import { model, node, tree } from './testing/model'

/** Every node id in the model, which is what "all nodes are active" means. */
function allIds(m: ReturnType<typeof tree>) {
  return new Set(m.nodesById.keys())
}

describe('MapCanvas', () => {
  it('renders every node in the model', () => {
    const m = tree(3)
    render(<MapCanvas model={m} activeIds={allIds(m)} />)

    expect(screen.getByText('Root')).toBeInTheDocument()
    expect(screen.getByText('Child 0')).toBeInTheDocument()
    expect(screen.getByText('Child 2')).toBeInTheDocument()
  })

  it('reports a click with the node id', async () => {
    const m = tree(2)
    const onNodeClick = vi.fn()
    render(<MapCanvas model={m} activeIds={allIds(m)} onNodeClick={onNodeClick} />)

    await userEvent.click(screen.getByText('Child 1'))

    expect(onNodeClick).toHaveBeenCalledExactlyOnceWith('root-child-1')
  })

  /*
   * The gap that made the node a button in the first place: before that change
   * a node was a div with onClick and no keyboard path at all.
   */
  it('activates a node from the keyboard', async () => {
    const m = tree(2)
    const onNodeClick = vi.fn()
    render(<MapCanvas model={m} activeIds={allIds(m)} onNodeClick={onNodeClick} />)

    screen.getByRole('treeitem', { name: /Child 0/ }).focus()
    await userEvent.keyboard('{Enter}')

    expect(onNodeClick).toHaveBeenCalledExactlyOnceWith('root-child-0')
  })

  it('activates a node with Space as well as Enter', async () => {
    const m = tree(1)
    const onNodeClick = vi.fn()
    render(<MapCanvas model={m} activeIds={allIds(m)} onNodeClick={onNodeClick} />)

    screen.getByRole('treeitem', { name: /Child 0/ }).focus()
    await userEvent.keyboard(' ')

    expect(onNodeClick).toHaveBeenCalledExactlyOnceWith('root-child-0')
  })

  it('does not report clicks on nodes hidden by a compacted frame', async () => {
    const m = tree(2)
    const onNodeClick = vi.fn()
    // A placement map covering only the root hides everything else.
    render(
      <MapCanvas
        model={m}
        activeIds={allIds(m)}
        onNodeClick={onNodeClick}
        placements={new Map([['root', { x: 0, y: 0 }]])}
      />,
    )

    const hidden = screen.getByRole('treeitem', { name: /Child 0/ })
    hidden.focus()
    await userEvent.keyboard('{Enter}')

    expect(onNodeClick).not.toHaveBeenCalled()
  })

  it('draws a connector for each parent-child edge', () => {
    const m = tree(3)
    const { container } = render(<MapCanvas model={m} activeIds={allIds(m)} />)

    // Three edges, and no cross-links in this model.
    expect(container.querySelectorAll('line')).toHaveLength(3)
  })

  it('draws cross-links in addition to hierarchy edges', () => {
    const m = model(
      [
        node({
          id: 'root',
          children: [
            node({ id: 'a', depth: 1, parentId: 'root' }),
            node({ id: 'b', depth: 1, parentId: 'root' }),
          ],
        }),
      ],
      [{ fromId: 'a', toId: 'b' }],
    )
    const { container } = render(<MapCanvas model={m} activeIds={allIds(m)} />)

    // Two hierarchy edges plus one cross-link.
    expect(container.querySelectorAll('line')).toHaveLength(3)
  })

  it('hides the connector layer from assistive technology', () => {
    const m = tree(1)
    const { container } = render(<MapCanvas model={m} activeIds={allIds(m)} />)

    expect(container.querySelector('svg')).toHaveAttribute('aria-hidden', 'true')
  })
})
