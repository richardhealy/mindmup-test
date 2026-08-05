# MindMup Present Mode — prototype

Presents a MindMup `.mup` mind map as a slide-style presentation. Each slide is a
**camera position over the real map** rather than an abstract text slide: the map
stays on screen, the current branch is framed and lit, everything else dims.

**Live demo:** _see note in [docs/walkthrough.md](docs/walkthrough.md#hosted-demo) — Deployment Protection must be
turned off before the URL is publicly reachable._

## Running it

```bash
npm install
npm run dev
```

Then pick one of the three bundled sample maps.

**Controls:** `→` / `↓` / `Space` next · `←` / `↑` previous · `Home` / `End` first
and last · `Esc` exit · **click any node** to jump to its stop.

## Verifying it

```bash
npm test
```

51 tests over the pure logic. Also `npm run typecheck` and `npm run lint`.

## How it works

The interesting file is [`lib/present/frames.ts`](lib/present/frames.ts) — it decides what a slide *is*.
The short version: a subtree that stays readable when fitted to the viewport
becomes one stop; one that does not becomes a shallow overview of the node plus
its immediate children, and each child is then visited in turn. Slide count is
bounded by legibility rather than by tree depth.

| Module | Responsibility |
|---|---|
| `lib/mup/parse.ts` | `.mup` JSON → typed `MapModel`. Owns all format quirks. |
| `lib/mup/order.ts` | Child ordering from the numeric ranks. |
| `lib/present/frames.ts` | Segmentation. The heart of the thing. |
| `lib/present/camera.ts` | Frame + viewport → transform. |
| `lib/present/geometry.ts` | Size estimates and subtree bounds. |
| `components/MapCanvas.tsx` | Nodes at absolute positions + SVG connectors. |
| `components/Presenter.tsx` | State machine: one index, everything derives. |
| `components/Chrome.tsx` | Breadcrumb, counter, progress, prev/next. |
| `components/DetailPanel.tsx` | Notes and attachments in the current frame. |

Everything above `components/` is pure and unit-tested; React only renders it.

See [docs/walkthrough.md](docs/walkthrough.md) for the decisions and reasoning.
