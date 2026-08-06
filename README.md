# MindMup Present Mode — prototype

Presents a MindMup `.mup` mind map as a slide-style presentation. Each slide is a
**camera position over the real map** rather than an abstract text slide: the map
stays on screen, the current branch is framed and lit, everything else dims.

**Live demo:** <https://mindmup-test.vercel.app>

## Running it

```bash
npm install
npm run dev
```

Pick a map, explore it, then present it.

- **Picker** — the three bundled sample maps.
- **Map** — drag to pan, scroll or pinch to zoom, click a node to centre it.
  `+` / `-` zoom, `0` fits. **Present** in the toolbar chooses a style.
- **Presentation** — `→` / `↓` / `Space` next · `←` / `↑` previous · `Home` /
  `End` first and last · `Esc` back to the map · **click any node** to jump to
  its stop.

## Verifying it

```bash
npm test
```

170 tests — the pure logic under `lib/`, plus jsdom coverage of the canvas.
Also `npm run typecheck` and `npm run lint`.

## Presentation styles

A map can be presented in more than one visual language. Choose one from
**Present** in the map toolbar, or switch mid-presentation — the switch preserves
the node you are on, not the slide number.

| Style | What it is | Steps (map 3) |
|---|---|---|
| **Guided map** | The real map stays on screen; each step is a camera move over it. | 34 |
| **Chapters** | One stop per top-level branch, each as a readable outline. A large map as a short deck. | 16 |
| **Cinematic** | One idea at a time on black; branches introduced, then revealed point by point. | 157 |

The three sit at different altitudes — an idea, a branch, a single point — so the
same map is 34, 16 or 157 steps depending on what you are doing with it. Counts
are with **Simplify repeated detail** on (see below); without it they are 58, 16
and 336.

## Large maps

Some maps are mostly scaffolding. The Critical Thinking sample repeats `Example`,
`Common Misconception`, `Why people believe it` and `Discussion Question` across
107 of its 222 nodes — half the map is a teaching template rather than ideas.

The **Present** menu offers **Simplify repeated detail**, which lifts that scaffolding out
of the slides and shows it as supporting detail beside them instead. It is
detected, not configured: a title has to recur far above chance *and* head a
shallow subtree, judged per node so the occasional occurrence carrying real
content keeps its full treatment. Maps without a template are untouched — the
SaaS and Productivity samples are byte-identical either way.

Adding a style means writing a step builder and a `Stage` component and adding it
to [`lib/present/styles/index.ts`](lib/present/styles/index.ts). Nothing in the presenter, navigation or
position chrome needs to change — see [`lib/present/style.ts`](lib/present/style.ts) for the contract.

## How it works

The interesting file is [`lib/present/frames.ts`](lib/present/frames.ts) — it decides what a slide *is* for
the guided-map style.
The short version: a subtree that stays readable when fitted to the viewport
becomes one stop; one that does not becomes a shallow overview of the node plus
its immediate children, and each child is then visited in turn. Slide count is
bounded by legibility rather than by tree depth.

| Module | Responsibility |
|---|---|
| `lib/mup/parse.ts` | `.mup` JSON → typed `MapModel`. Owns all format quirks. |
| `lib/mup/order.ts` | Child ordering from the numeric ranks. |
| `lib/present/style.ts` | The `PresentationStyle` contract. |
| `lib/present/styles/` | The style library and its step builders. |
| `lib/present/frames.ts` | Guided-map segmentation. The heart of that style. |
| `lib/present/camera.ts` | Frame + viewport → transform. |
| `lib/present/compact.ts` | Re-layout of frames that are too spread out to read. |
| `lib/present/geometry.ts` | Size estimates and subtree bounds. |
| `components/stages/` | One `Stage` per style — how a beat is drawn. |
| `components/MapCanvas.tsx` | Nodes at absolute positions + SVG connectors. |
| `components/Presenter.tsx` | Index, navigation, chrome. Style-agnostic. |
| `components/Chrome.tsx` | Breadcrumb, counter, progress, prev/next, style switch. |
| `components/DetailPanel.tsx` | Notes and attachments in the current step. |

Everything above `components/` is pure and unit-tested; React only renders it.

See [docs/architecture.md](docs/architecture.md) for diagrams of the system, the presentation
pipeline, and the process; [docs/issues.md](docs/issues.md) for before/after screenshots of the four
problems that only showed up on screen; and [docs/walkthrough.md](docs/walkthrough.md) for the
decisions and reasoning.
