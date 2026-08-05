# Code quality tooling: adopting Biome

**Date:** 2026-08-05
**Status:** Proposed

## Problem

The codebase is in good shape — `npm run lint`, `npm run typecheck` and all 146 tests
pass on a clean tree — but three gaps are worth closing.

**There is no formatter.** No Prettier, and ESLint's Next config carries no formatting
rules. House style (single quotes, no semicolons, 2-space) is held by hand alone, and it
has already drifted: `app/layout.tsx` is still the `create-next-app` scaffold style
(double quotes, semicolons) against 179 single-quote, semicolon-free import lines
everywhere else.

**The linter is narrow.** `eslint-config-next/core-web-vitals` plus
`eslint-config-next/typescript` covers Next.js pitfalls and the typescript-eslint
recommended set. It has nothing to say about accessibility, and a trial run of Biome
against the current tree surfaced fifteen genuine findings it never reported.

**Two components duplicate viewport plumbing.** `MapExplorer.tsx` and `Presenter.tsx`
each declare an identical `FALLBACK_VIEWPORT` and an identical measure-on-mount,
remeasure-on-resize effect.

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

Only what the trial actually surfaced, plus the one duplication already identified.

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

5. **Extract `useViewport()`** — the duplicated `FALLBACK_VIEWPORT` plus measure-and-
   resize effect moves to `components/useViewport.ts`, following the existing
   `components/useAnimatedPlacements.ts` convention. `MapExplorer.tsx` keeps its `shell`
   ref for the wheel and drag handlers; the hook returns the size only.

`app/layout.tsx`'s scaffold style needs no separate work — the formatter sweep fixes it.

### Sequencing

Four commits, in order. The separation is the point: a formatting sweep mixed into
semantic changes cannot be reviewed.

1. Add Biome, `biome.json`, and scripts. **No source file changes.**
2. Formatter sweep across the tree. Verified by `git diff -w` being empty for this
   commit — whitespace-and-quotes only, nothing semantic.
3. Lint configuration and the `biome-ignore` on `AnyStyle`.
4. The five code fixes above.

## Testing

No behaviour changes are intended, so the existing suite is the guard.

- Commits 2 and 3 must leave all 146 tests passing, unchanged.
- Commit 4 touches components, which `vitest.config.ts` does not cover — its `include` is
  `lib/**/*.test.ts` and its environment is `node`. The fixes are verified by
  `npm run check` plus loading each of the three sample maps and confirming that map-node
  clicks still focus, that a node can now be reached and activated by keyboard, and that
  present mode still opens and navigates.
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

**Fix the code without adopting a linter.** The fifteen findings could be applied by hand
today. Rejected because nothing then stops them recurring.

## Follow-up, explicitly out of scope

- Roving `tabindex` with `role="tree"` for map navigation.
- A jsdom vitest project and component tests.
- Revisiting the ESLint dependency once Biome's Next.js domain covers
  `eslint-config-next`'s App Router rules.
