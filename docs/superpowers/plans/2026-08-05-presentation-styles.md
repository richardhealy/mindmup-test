# Presentation Styles Implementation Plan

> **For agentic workers:** Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Introduce a presentation-style abstraction so a map can be presented in more than one visual language, and add a second style — a cinematic, single-node, progressively-revealed deck — alongside the existing camera-over-the-map style.

**Architecture:** Today `Presenter` hard-codes one idea of what a slide is *and* how it is drawn. A `PresentationStyle` interface separates the two: a style owns both `buildSteps(model)` (what the beats are) and a `Stage` component (how a beat is drawn). `Presenter` keeps only what is universal — the current index, keyboard and click navigation, and the position chrome — and delegates rendering.

**Tech Stack:** unchanged. Next.js 15, React 19, TypeScript, Tailwind 4, Vitest.

## Global Constraints

- The existing map-camera behaviour must survive the refactor unchanged. All 69 existing tests stay green.
- Style step-builders are **pure and unit-tested**. Only the `Stage` components are React.
- No new dependencies.
- Commit after every task.

---

## The two styles

### `map-camera` (existing, default)

A slide is a camera position over the real map. Legibility-driven segmentation, compaction of shallow frames, orientation-aware layout. Already built; this plan only relocates it behind the interface.

### `cinematic` (new)

Reconstructed from the reference frames. For a node `N`:

1. **Cover** — `N`'s icon (when it has one) and its title, huge, centred on black.
2. **Outline** — `N`'s title bold on the left, a curly brace, and its children stacked on the right, revealed **one per press**, cumulatively. One step per child.
3. **Descend** — recurse into each child in visit order.

Leaf nodes get no cover of their own: they have already been revealed in their parent's outline, so a separate slide would be redundant. Depth is capped (`CINEMATIC_MAX_DEPTH`); beyond it, descent stops. Nothing is lost — capped nodes still appear in an ancestor's outline.

**Measured step counts** (uncapped / depth ≤ 3): productivity 36/36, saas 134/104, critical 335/244. The style is inherently long; that is what a pitch of a 222-node map is. The picker shows the count so the choice is informed.

**Icons:** the sample maps carry 0, 1 and 1 icons respectively, so covers are almost always typographic. The reference deck's richness comes from per-node iconography these files do not have.

---

## File structure

| File | Responsibility |
|---|---|
| `lib/present/style.ts` | `Step`, `StyleContext`, `PresentationStyle`, `StageProps`. Types only. |
| `lib/present/styles/map-camera.tsx` | Existing behaviour behind the interface. |
| `lib/present/styles/cinematic.ts` | Cinematic step builder. Pure. |
| `components/stages/MapCameraStage.tsx` | Existing MapCanvas + camera + placements. |
| `components/stages/CinematicStage.tsx` | Cover and outline rendering. |
| `lib/present/styles/index.ts` | The registry: `STYLES`, `DEFAULT_STYLE_ID`, `styleById`. |
| `components/Presenter.tsx` | Index, keyboard, click-to-jump, chrome. Style-agnostic. |
| `components/Chrome.tsx` | Gains a `theme` prop. |
| `app/page.tsx` | Map picker plus style picker. |

---

## Task 1: The style interface and registry

**Files:** create `lib/present/style.ts`, `lib/present/styles/index.ts`; test `lib/present/style.test.ts`

**Interfaces produced:**

```ts
export interface Step {
  id: string
  focusId: string | null   // null only for a title/overview beat
  path: string[]           // ancestor titles ending at the focus
  label: string
}

export interface StyleContext { viewport: Viewport; sizeOf: SizeLookup }

export interface StageProps<S extends Step = Step> {
  model: MapModel
  step: S
  index: number
  viewport: Viewport
  onNodeClick?: (id: string) => void
}

export interface PresentationStyle<S extends Step = Step> {
  id: string
  name: string
  description: string
  theme: 'light' | 'dark'
  buildSteps(model: MapModel, ctx: StyleContext): S[]
  Stage: ComponentType<StageProps<S>>
}
```

- [ ] **Step 1:** Write `lib/present/style.ts` with the types above.
- [ ] **Step 2:** Write a test asserting every registered style has a unique non-empty id, name, description, and a valid theme, and that `buildSteps` returns at least one step with a non-empty `label` for all three sample maps.
- [ ] **Step 3:** Run it — fails, registry does not exist.
- [ ] **Step 4:** Create the registry with `map-camera` only, so the test passes before `cinematic` exists.
- [ ] **Step 5:** Commit.

## Task 2: Move the existing behaviour behind the interface

**Files:** create `lib/present/styles/map-camera.tsx`, `components/stages/MapCameraStage.tsx`; modify `components/Presenter.tsx`

The existing `Frame` becomes the map-camera style's `Step` (it already has `focusId`, `path` and `label`). `MapCameraStage` takes over everything currently in `Presenter` that is map-specific: reference viewport selection, orientation, `placements`, `bounds`, the camera transform and `MapCanvas`.

`Presenter` keeps: `index`, keyboard handling, `jumpToNode`, `DetailPanel`, `Chrome`, and viewport measurement.

- [ ] **Step 1:** Extract the map-specific rendering into `MapCameraStage`, taking `{model, step, viewport, onNodeClick}`.
- [ ] **Step 2:** Define the style object with `buildSteps` wrapping `buildFrames` (including the portrait outline-bounds measure).
- [ ] **Step 3:** Rewrite `Presenter` to be style-driven.
- [ ] **Step 4:** `npm test && npx tsc --noEmit && npm run lint && npm run build` — all green, 69 tests still passing.
- [ ] **Step 5:** Verify in the browser that all three maps behave exactly as before.
- [ ] **Step 6:** Commit.

## Task 3: Theme-aware chrome

**Files:** modify `components/Chrome.tsx`, `components/DetailPanel.tsx`

Chrome currently hard-codes light colours. Add a `theme: 'light' | 'dark'` prop and derive the palette from it. `Presenter` passes `style.theme` and sets the page background accordingly.

- [ ] **Step 1:** Add the prop and a small palette map.
- [ ] **Step 2:** Typecheck, lint, build.
- [ ] **Step 3:** Commit.

## Task 4: The cinematic step builder

**Files:** create `lib/present/styles/cinematic.ts`; test `lib/present/styles/cinematic.test.ts`

```ts
export type CinematicStep = Step & (
  | { kind: 'cover'; nodeId: string }
  | { kind: 'outline'; nodeId: string; revealed: number }
)
```

Recursive builder: `cover(N)`, then `outline(N, 1..k)`, then recurse each child while `depth < CINEMATIC_MAX_DEPTH`. Childless nodes produce nothing (already revealed by the parent's outline). Roots always get a cover.

**Tests:**
- Every non-leaf node reachable within the depth cap has exactly one cover step.
- Outline steps for a node number exactly its child count, with `revealed` running 1..k in order.
- Every node in the map appears either as a cover or inside some outline's revealed set — nothing is silently dropped.
- Step order is depth-first and matches map visit order (right side before left).
- Step counts land in the measured ranges for all three maps.
- Both roots of map 3 produce covers.

- [ ] **Step 1:** Write the tests.
- [ ] **Step 2:** Run — fail.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Run — pass. Record real counts.
- [ ] **Step 5:** Commit.

## Task 5: The cinematic stage

**Files:** create `components/stages/CinematicStage.tsx`; modify `lib/present/styles/index.ts`

- **Cover:** flex row, centred. Icon (if `imageUrl`) at a fixed size on the left, title right, weight 700, size scaled to fit the viewport with a clamp.
- **Outline:** three columns — parent title (bold, right-aligned), a curly brace drawn as SVG sized to the children block, and the children stacked. Children beyond `revealed` are `opacity-0`; revealed ones fade in over ~450ms.
- Type scale must adapt: a node with 14 children cannot use the same size as one with 2. Derive from child count and viewport height.
- Dark theme throughout.

- [ ] **Step 1:** Build the component.
- [ ] **Step 2:** Register the style.
- [ ] **Step 3:** Typecheck, lint, build.
- [ ] **Step 4:** Verify in the browser across all three maps, including the 14-child root of map 3 and a leaf-heavy branch.
- [ ] **Step 5:** Commit.

## Task 6: Style picker

**Files:** modify `app/page.tsx`, `components/Presenter.tsx`

- Home page: choose a map, then a style. Each style shows its name, description and the step count it would produce for the chosen map.
- In-presentation switching: a control that swaps style while **preserving the focused node** — find the new style's first step whose `focusId` matches, else fall back to index 0. This is the clearest demonstration that the abstraction is real.

- [ ] **Step 1:** Style picker on the home page with live step counts.
- [ ] **Step 2:** In-presenter switcher preserving focus.
- [ ] **Step 3:** Verify both in the browser.
- [ ] **Step 4:** Commit.

## Task 7: Documentation

- [ ] Update `README.md` (styles table, how to add one) and `docs/walkthrough.md` (why the abstraction, what the cinematic grammar is, the step-count and icon caveats).
- [ ] Commit.

---

## Self-review notes

**Risk — the interface may be wrong.** Two styles is the minimum needed to know whether an abstraction is real; one of them existing already helps, because the interface must accommodate a design that was not written for it. The clearest evidence it works is Task 6's style switch preserving position.

**Deliberately excluded:** transitions *between* styles, per-style theming beyond light/dark, authoring or reordering of steps, and persisting the chosen style. All are additive later.

**Accepted:** `Stage` components remain untested by unit tests, consistent with the existing trade — the step builders carry the logic and are tested.
