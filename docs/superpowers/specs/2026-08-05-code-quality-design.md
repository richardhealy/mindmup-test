# Code quality: adopting Biome, and organising what it cannot see

**Date:** 2026-08-05
**Status:** Proposed

Two halves. A linter and formatter catch what is mechanically wrong; they say
nothing about where things live. The second half is the organisation work — extracting
isolated components, giving shared constants a single home — which no tool will
prompt for.

## Problem

The codebase is in good shape — `npm run lint`, `npm run typecheck` and all 146 tests
pass on a clean tree — but five gaps are worth closing.

**There is no formatter.** No Prettier, and ESLint's Next config carries no formatting
rules. House style (single quotes, no semicolons, 2-space) is held by hand alone, and it
has already drifted: `app/layout.tsx` is still the `create-next-app` scaffold style
(double quotes, semicolons) against 179 single-quote, semicolon-free import lines
everywhere else.

**The linter is narrow.** `eslint-config-next/core-web-vitals` plus
`eslint-config-next/typescript` covers Next.js pitfalls and the typescript-eslint
recommended set. It has nothing to say about accessibility, and a trial run of Biome
against the current tree surfaced seventeen genuine findings it never reported.

**Shared values are written by hand at every site.** The clearest case is motion.
`MapCameraStage.tsx:90` carries this comment:

> easeOutCubic, matching useAnimatedPlacements exactly — otherwise the camera and the
> nodes drift against each other in flight.

The constraint is understood and documented, and still enforced by nothing. The camera's
`cubic-bezier(0.33, 1, 0.68, 1)` at `MapCameraStage.tsx:92` and the `easeOutCubic()`
function at `useAnimatedPlacements.ts:7` are the same curve written two ways, in two
files, with a comment as the only link between them. Either can change alone.

The duration `700` is separately typed at six sites — `useAnimatedPlacements.ts:26`,
`MapCameraStage.tsx:92`, `MapCanvas.tsx:120`, `:136`, `:221`, and `Chrome.tsx:64`.

Colour is the same story: `#2C2E33` at four sites, `#F7F7F8` at two, as raw hex in both
Tailwind arbitrary values and SVG props.

**Two components duplicate viewport plumbing.** `MapExplorer.tsx` and `Presenter.tsx`
each declare an identical `FALLBACK_VIEWPORT` and an identical measure-on-mount,
remeasure-on-resize effect.

**A few self-contained components are trapped inside larger files.** `Brace` sits at the
bottom of the 258-line `CinematicStage.tsx` and depends on nothing around it; the icons
sit inside `PresentMenu.tsx`; `MapNodeView` is 80 lines inside `MapCanvas.tsx`.

## What a Biome trial actually found

Run against the working tree at `@biomejs/biome@2.5.7`, before any configuration:

| Rule | Count | Verdict |
| --- | --- | --- |
| `a11y/useButtonType` | 11 | Real. Every `<button>` in the app lacks `type`. |
| `a11y/noSvgWithoutTitle` | 4 | Real, mostly decorative SVGs needing `aria-hidden`. |
| `a11y/useKeyWithClickEvents` | 1 | Real. Map nodes are clickable with no keyboard path. |
| `a11y/noStaticElementInteractions` | 1 | Same site as above. |
| `suspicious/noArrayIndexKey` | 1 | Real, in `DetailPanel.tsx`. |
| `assist/source/organizeImports` | 27 | Cosmetic; conflicts with a deliberate hand order. |
| `style/noNonNullAssertion` | 53 | Noise. Deliberate `!` after known-populated maps. |
| `performance/noImgElement` | 3 | Already suppressed deliberately for ESLint. |
| `suspicious/noExplicitAny` | 1 | Already suppressed deliberately for ESLint. |

Two facts about fit, also established by trial rather than assumption:

- Biome's CSS parser rejects Tailwind v4's `@theme inline` in `app/globals.css` unless
  the Tailwind directives parser option is enabled.
- Biome's default format (double quotes, semicolons, width 80) is not this codebase's
  style. Configured to match — single quotes, semicolons as needed, width 90 — it lands
  close to what is already written. Line lengths measure p95 = 81 and p99 = 89, so
  width 90 reflects the wrapping the code already has.

## Answer to "can we use Biome?"

Yes, for formatting and as the primary linter. Not as a total ESLint replacement.

Biome does have a Next.js rule domain, auto-enabled by detecting `next >= 14.0.0` in
dependencies, and it covers the App Router rules that matter here —
`noNextAsyncClientComponent`, `noImgElement`, `useExhaustiveDependencies`. But its
coverage of `@next/next`'s 21 rules is partial. Most of the gap is Pages Router material
(`no-document-import-in-page`, `no-head-import-in-document`, `no-duplicate-head`,
`no-title-in-document-head`, `no-styled-jsx-in-document`, `no-html-link-for-pages`) and
therefore dead weight for this App Router codebase. Some of it is not
(`no-sync-scripts`, `no-css-tags`, `google-font-display`, `inline-script-id`), and
`app/layout.tsx` already uses `next/font/google`.

Keeping ESLint solely for `eslint-config-next` costs one dev-dependency and one CI step,
and keeps that coverage. That is the design.

## Design

### Tooling split

- **Biome** — formatter for everything, and the general linter: correctness, a11y,
  suspicious, performance.
- **ESLint** — retained unchanged, for Next.js-specific rules only.

They do not conflict on formatting, because ESLint's Next config has no formatting rules.
Where their lint rules overlap, the duplicate diagnostic is accepted rather than
engineered around; the overlap is small.

### `biome.json`

```json
{
  "$schema": "https://biomejs.dev/schemas/2.5.7/schema.json",
  "vcs": { "enabled": true, "clientKind": "git", "useIgnoreFile": true },
  "formatter": { "indentStyle": "space", "indentWidth": 2, "lineWidth": 90 },
  "javascript": {
    "formatter": {
      "quoteStyle": "single",
      "semicolons": "asNeeded",
      "jsxQuoteStyle": "double"
    }
  },
  "css": { "parser": { "tailwindDirectives": true } },
  "linter": {
    "rules": {
      "style": { "noNonNullAssertion": "off" },
      "performance": { "noImgElement": "off" }
    }
  },
  "assist": { "actions": { "source": { "organizeImports": "off" } } }
}
```

Three of those settings are decisions, not defaults:

- **`noNonNullAssertion: off`.** 53 hits, overwhelmingly `map.get(id)!` against a map the
  surrounding code just populated. The assertions are correct and the rule is a style
  preference; leaving it on trains people to ignore warnings.
- **`noImgElement: off`.** The three `<img>` uses render icon URLs that arrive as
  arbitrary remote strings in map data. They are already deliberately suppressed for
  ESLint at each site. Turning the rule off replaces three inline suppressions with one
  stated decision.
- **`organizeImports: off`.** Imports are currently grouped by meaning — React, then
  types, then `lib`, then components. Biome's sort would flatten that grouping for no
  gain.

`css.parser.tailwindDirectives` is not optional — without it Biome fails to parse
`app/globals.css` at the `@theme inline` block. Verified against 2.5.7: with it set, the
parse error goes away. Biome's default indent is a tab, hence the explicit
`indentStyle: "space"`.

The single deliberate `any` — `AnyStyle` in `lib/present/style.ts` — keeps
`noExplicitAny` enabled and gains a `// biome-ignore` line beside its existing
`// eslint-disable-next-line`, so both tools see the same stated intent.

### Scripts

```json
"format": "biome format --write .",
"lint": "biome check . && eslint",
"lint:fix": "biome check --write .",
"check": "npm run typecheck && npm run lint && npm run test"
```

`check` is the new single gate. `typecheck` and `test` are unchanged.

### Code fixes

Only what the trial actually surfaced. The duplication and extraction work is separate,
under Organisation below.

1. **`type="button"` on all 11 buttons** — `app/page.tsx` (2), `components/Chrome.tsx`
   (3), `components/MapExplorer.tsx` (3), `components/PresentMenu.tsx` (2),
   `components/DetailPanel.tsx` (1). Mechanical; guards against a button inside a future
   form silently submitting it.

2. **Keyboard access to map nodes** — `components/MapCanvas.tsx:218` is a `<div>` with
   `onClick` and no keyboard equivalent, so map navigation is mouse-only. The node
   becomes `<button type="button">` carrying the same classes plus `text-left`.

   This is a trade-off worth stating rather than hiding: the Critical Thinking sample has
   222 nodes, so every node becoming focusable adds 222 tab stops. The correct fix for a
   tree of that size is a roving `tabindex` under `role="tree"`, which is a larger piece
   of work and **out of scope here**. Between many tab stops and no keyboard access at
   all, this design takes many tab stops and records the better fix as follow-up.

3. **`DetailPanel.tsx:128` array-index key** — keyed by the trail's content instead.

4. **Decorative SVGs get `aria-hidden`** — the edges layer at `MapCanvas.tsx:107` and the
   other three sites. `Brace` in `CinematicStage.tsx` already has it; sites that turn out
   to be meaningful get a `<title>` rather than a blanket hide.

`app/layout.tsx`'s scaffold style needs no separate work — the formatter sweep fixes it.

### Organisation

The rule applied throughout: extract on **two real uses or a documented must-match
constraint**, not on the feeling that something could theoretically be shared. What is
deliberately left alone is listed at the end, and that list is as much a part of the
design as the extractions.

#### Design tokens live in `@theme`, not in TypeScript

The obvious move — a `COLOURS` object in a `.ts` file — does not work here, and the reason
is worth stating so nobody tries it. Tailwind v4 discovers classes by scanning source
text, so `bg-[${INK}]` generates nothing. A JS constant can reach the SVG `stroke` props
but not the Tailwind classes, which would leave the value defined twice.

Tailwind's own `@theme` reaches both. Added to `app/globals.css` beside the existing
`@theme inline` block, as a plain `@theme` since these are literals rather than
indirections through `:root`:

```css
@theme {
  --color-ink: #2c2e33;       /* root node fill, node text, lit connectors, progress bar */
  --color-edge: #d4d6db;      /* unlit connectors */
  --color-crosslink: #9aa0aa; /* the dashed non-hierarchical links */
  --color-canvas: #f7f7f8;    /* explorer and presenter shell */
  --color-paper: #fbfbfa;     /* the chapters reading surface */
}
```

Each token then has one definition and two ways to reach it: Tailwind generates `bg-ink`
/ `text-ink` / `stroke-edge` from the `--color-*` namespace, and anything needing a raw
value uses `var(--color-ink)`. So `bg-[#2C2E33]` becomes `bg-ink`, and
`stroke={lit ? '#2C2E33' : '#D4D6DB'}` becomes `className={lit ? 'stroke-ink' :
'stroke-edge'}`.

Colours only. **Tailwind v4 has no `--duration-*` theme namespace** — `duration-700` is a
bare-number utility, not a token lookup — so a `--duration-motion` entry would generate no
class and silently do nothing. Motion is handled in TypeScript instead, below.

#### `lib/ui/motion.ts`

The must-match constraint is narrower than it first looks, and the design should match its
actual shape rather than sweep up everything that happens to say 700.

Two things genuinely have to agree: the camera's CSS transform and the JavaScript position
interpolation. If their curves differ, connectors visibly detach from nodes mid-flight —
the failure `MapCameraStage.tsx:90` warns about. Everything else at 700ms is an opacity
fade, where a curve mismatch is imperceptible. So:

```ts
/** Anything driving *position* must move for this long — camera and nodes together. */
export const MOTION_MS = 700

/**
 * easeOutCubic as a CSS timing function: the exact curve `easeOutCubic()` computes in
 * useAnimatedPlacements. These two must stay the same curve or the camera and the nodes
 * drift against each other in flight.
 */
export const EASE_OUT_CUBIC = 'cubic-bezier(0.33, 1, 0.68, 1)'
```

In a new `lib/ui/`, alongside the existing `lib/mup/` and `lib/present/`. Consumed by
`useAnimatedPlacements` (as its default duration) and `MapCameraStage` (in its inline
transition), which are exactly the two sites under the constraint. The comment at
`MapCameraStage.tsx:90` stays — it explains *why*, which a constant name cannot — but it
now points at something shared rather than at a number to copy.

The four opacity sites keep their literal `700ms` / `duration-700` and their plain
`ease-out`. Worth being explicit about why, because routing them through `MOTION_MS`
looks tidier: they use a different curve already (CSS `ease-out`, and Tailwind's
`--ease-out`, are both different curves from `easeOutCubic`), and `Chrome.tsx:64` is a
progress bar that has nothing to do with map motion. Binding them to a constant named for
a constraint they are not under would assert a coupling that does not exist.

#### `components/ui/`

Three extractions, all pure and prop-driven:

- **`Brace.tsx`** — moved verbatim from `CinematicStage.tsx:226`. Currently used once, so
  the justification is isolation rather than reuse: it is 33 lines of SVG path arithmetic
  with no connection to its surroundings, sitting in the largest file in the project.
- **`icons.tsx`** — `PlayIcon` and `ChevronIcon` from `PresentMenu.tsx`. `ChevronIcon`
  already takes an `open` prop and is generic.
- **`FloatingBar.tsx`** — the bottom-centre pill shell. `MapExplorer.tsx:221` and
  `Chrome.tsx:122` currently repeat `absolute bottom-6 left-1/2 flex -translate-x-1/2
  items-center rounded-full shadow-lg backdrop-blur` with only spacing and background
  differing. The shell is extracted and takes `children` plus a `className` for those
  differences. **The buttons inside are not extracted** — one pair zooms, the other pages
  through steps, and merging them would mean a component with two unrelated modes.

#### Relocations

- **`MapNodeView`** moves to `components/MapNodeView.tsx` with its `NodeViewProps`. It is
  80 lines and leaves `MapCanvas.tsx` doing measurement and connectors, which is enough
  for one file. The memo comparator moves with it.
- **`useViewport`** to `components/useViewport.ts` — the `FALLBACK_VIEWPORT` constant and
  the measure-on-mount, remeasure-on-resize effect duplicated in `MapExplorer.tsx` and
  `Presenter.tsx`, following the existing `components/useAnimatedPlacements.ts`
  convention. `MapExplorer` keeps its own `shell` ref for the wheel and drag handlers; the
  hook returns the measured size only.

#### Deliberately left alone

- **`Surface` and `Outline` in `ChaptersStage.tsx`**, and **`Cover` and `Outline` in
  `CinematicStage.tsx`**. Each is used only within its own file and encodes that style's
  visual language. Hoisting them to `components/ui/` would put four things named after
  layout in a shared folder while every one of them has exactly one caller.
- **The two `PALETTE` maps** in `Chrome.tsx` and `DetailPanel.tsx`. They look alike —
  both `{ light, dark }` — but the key sets differ (`track`/`bar`/`divider` against
  `shell`/`rule`/`tab`) because the components need different things. Merging them yields
  a type where neither consumer uses all the fields. Only the one raw hex inside them
  (`bg-[#2C2E33]`) is tokenised.
- **`flatten` in `MapCanvas.tsx`** versus `subtreeNodes` in `lib/present/geometry.ts`.
  These are near-identical and consolidating them is tempting, but `subtreeNodes` takes a
  single node and `flatten` takes an array, and geometry is presentation-side while
  `MapCanvas` serves the explorer too. Left as a noted follow-up rather than folded into
  a change already touching this many files.

### Sequencing

Seven commits, in order. The separation is the point: a formatting sweep mixed into
semantic changes cannot be reviewed, and neither can a file move mixed into a rewrite.

1. Add Biome, `biome.json`, and scripts. **No source file changes.**
2. Formatter sweep across the tree. Verified by `git diff -w` being empty for this
   commit — whitespace-and-quotes only, nothing semantic.
3. Lint configuration and the `biome-ignore` on `AnyStyle`.
4. The four code fixes above.
5. Design tokens: the `@theme` colour block, `lib/ui/motion.ts`, and the call sites
   switched to them. Pure substitution — no file moves.
6. Component extractions and relocations: `components/ui/`, `MapNodeView.tsx`,
   `useViewport.ts`. **Moves only.** Each extracted body is expected to arrive byte-identical
   apart from its import lines, so review is a matter of confirming nothing was rewritten
   in transit.
7. `FloatingBar` adopted by `MapExplorer` and `Chrome`. Separate from commit 6 because
   this one genuinely rewrites two call sites rather than moving code.

Commits 5 and 6 are the ones most likely to hide a mistake behind a large diff, which is
why they are split by kind — substitutions in one, moves in the other.

## Testing

No behaviour changes are intended, so the existing suite is the guard.

- Commits 2 and 3 must leave all 146 tests passing, unchanged.
- Commits 4 through 7 touch components, which `vitest.config.ts` does not cover — its
  `include` is `lib/**/*.test.ts` and its environment is `node`. They are verified by
  `npm run check` plus loading each of the three sample maps and confirming that map-node
  clicks still focus, that a node can now be reached and activated by keyboard, and that
  present mode still opens and navigates.
- Commit 5 carries a specific regression risk that `npm run check` cannot catch: a
  mistyped Tailwind token silently produces no style rather than an error. All eight
  colour substitutions are checked visually against the current build — lit and unlit
  connectors, the dashed cross-links, the root node fill and node text, the explorer and
  presenter shells, the chapters surface, and the progress bar. The motion change is
  checked by watching a camera move in the Map Camera style: connectors must stay attached
  to nodes throughout the transition, which is the drift the shared constant prevents.
- Commit 6 is verified by `git show --stat` matching expectation and by the moved bodies
  diffing clean against their originals.
- Adding a jsdom environment and component tests is **out of scope**; it is a real gap and
  is recorded as follow-up.

## Rejected alternatives

**Biome replaces ESLint entirely.** One tool, one config, one CI step, and most of the
lost rules are Pages Router rules this codebase cannot trip. Rejected because
`app/layout.tsx` uses `next/font/google`, which `google-font-display` and
`google-font-preconnect` exist to police, and dropping working coverage to remove a
dev-dependency is a poor trade. Worth revisiting when Biome's Next domain reaches parity.

**Prettier plus the existing ESLint.** The conventional pairing, and it would fix the
formatting gap alone. Rejected because it needs `eslint-config-prettier` to stop the two
fighting, runs slower, and leaves the accessibility gap wide open — which is where the
trial found everything real.

**Fix the code without adopting a linter.** The seventeen findings could be applied by
hand today. Rejected because nothing then stops them recurring.

## Follow-up

**Done after the fact**, in the two commits following the seven above:

- ~~A jsdom vitest project and component tests.~~ Two vitest projects — `lib` on `node`,
  `components` on `jsdom` — with 24 component tests. The `ResizeObserver` double has to
  fire on `observe()`, because `MapCanvas` draws connectors between *measured* centres and
  a noop observer renders none.
- ~~Roving `tabindex` with `role="tree"` for map navigation.~~ The map is a `role="tree"`
  holding one tab stop; arrows move it, with right/left walking into and out of a branch.
  222 tab stops on the Critical Thinking map became 1. Arrow navigation is opt-in and
  only the explorer opts in — the presenter binds arrows to the deck.

  Writing those tests first was what caught the key handler reading the current node from
  React state rather than from what was actually focused, so a click followed by an arrow
  press would have navigated from the wrong node.

**Still out of scope:**

- Revisiting the ESLint dependency once Biome's Next.js domain covers
  `eslint-config-next`'s App Router rules.
- Consolidating `flatten` in `MapCanvas.tsx` with `subtreeNodes` in
  `lib/present/geometry.ts`, which needs a decision about where tree-walking helpers
  belong when both the explorer and the presenter want them.
- Deleting the five unreferenced `create-next-app` SVGs in `public/`.
- A real browser check. Everything here is verified by jsdom, the compiled CSS and the
  type checker; nobody has yet looked at the running app with their eyes.
