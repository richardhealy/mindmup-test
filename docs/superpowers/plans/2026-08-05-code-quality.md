# Code Quality Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Adopt Biome for formatting and general linting, fix the accessibility and correctness issues it surfaces, and give shared constants and self-contained components a single home.

**Architecture:** Biome handles formatting and general lint; ESLint stays for Next.js-specific rules only. Colour becomes Tailwind `@theme` tokens; the motion constraint becomes two TypeScript constants. Self-contained components move to `components/ui/`. Seven commits, split by *kind* of change — config, formatting, substitution, moves — so each is reviewable on its own.

**Tech Stack:** Next.js 16.3.0 (App Router), React 19.2.8, TypeScript 5, Tailwind CSS v4, Vitest 3, Biome 2.5.7.

**Spec:** `docs/superpowers/specs/2026-08-05-code-quality-design.md`

## Global Constraints

- **No behaviour changes.** All 146 existing tests must pass unchanged after every task.
- **Biome version is exactly `2.5.7`.** Pin it; the `$schema` URL must match.
- **House style is single quotes, no semicolons, 2-space indent, width 90.** Biome's defaults are none of these — the config must set all four.
- **`css.parser.tailwindDirectives` must be `true`** or Biome cannot parse `app/globals.css`.
- **Tailwind v4 has no `--duration-*` theme namespace.** Never add one; it silently generates nothing. Colour uses `@theme`, duration uses TypeScript.
- **`aria-hidden` bare does not satisfy Biome's `noSvgWithoutTitle`.** It must be written `aria-hidden="true"`.
- **Never mix a formatting change into a semantic commit.** Tasks 2 and 6 are mechanical; if either produces a semantic diff, stop and investigate.
- Existing scripts `typecheck` (`tsc --noEmit`) and `test` (`vitest run`) are unchanged throughout.
- **Line numbers in this plan are as of the pre-Task-2 tree.** The formatter sweep in Task 2 shifts them, and each later task shifts them again. Treat every `file.tsx:NNN` as an approximate anchor and the **quoted code as authoritative** — search for the quoted text rather than jumping to the line.

---

## File Structure

**Created:**
- `biome.json` — Biome formatter, CSS parser, and linter configuration.
- `lib/ui/motion.ts` — the two motion constants under the camera/node must-match constraint.
- `components/ui/Brace.tsx` — the curly brace SVG, moved out of `CinematicStage.tsx`.
- `components/ui/icons.tsx` — `PlayIcon` and `ChevronIcon`, moved out of `PresentMenu.tsx`.
- `components/ui/FloatingBar.tsx` — the bottom-centre pill shell shared by explorer and presenter.
- `components/MapNodeView.tsx` — the node renderer, moved out of `MapCanvas.tsx`.
- `components/useViewport.ts` — viewport measurement, deduplicated from two components.

**Modified:**
- `package.json` — dev-dependency and scripts.
- `app/globals.css` — the `@theme` colour token block.
- `app/page.tsx`, `components/Chrome.tsx`, `components/DetailPanel.tsx`, `components/MapCanvas.tsx`, `components/MapExplorer.tsx`, `components/PresentMenu.tsx`, `components/Presenter.tsx`, `components/stages/CinematicStage.tsx`, `components/stages/ChaptersStage.tsx`, `components/stages/MapCameraStage.tsx`, `components/useAnimatedPlacements.ts`, `lib/present/style.ts`.

**Not created:** no test files. The spec scopes component tests out — `vitest.config.ts` includes only `lib/**/*.test.ts` in a `node` environment, and adding a jsdom project is recorded as follow-up. Verification for component work is `npm run check` plus the explicit manual checks in each task.

---

### Task 1: Install Biome with formatter configuration

Formatter configuration only. The linter rules arrive in Task 3, so that Task 2's sweep is a pure formatting diff with nothing else mixed in.

**Files:**
- Create: `biome.json`
- Modify: `package.json`

**Interfaces:**
- Consumes: nothing.
- Produces: `npm run format`, `npm run lint:fix`, and `npm run check` scripts; a `biome.json` that Task 3 extends with a `linter` block.

- [ ] **Step 1: Install Biome as an exact-pinned dev dependency**

```bash
npm install --save-dev --save-exact @biomejs/biome@2.5.7
```

- [ ] **Step 2: Create `biome.json`**

Note there is no `linter` key yet — that is Task 3.

```json
{
  "$schema": "https://biomejs.dev/schemas/2.5.7/schema.json",
  "vcs": { "enabled": true, "clientKind": "git", "useIgnoreFile": true },
  "files": {
    "ignoreUnknown": true,
    "includes": ["**", "!maps/**", "!public/**"]
  },
  "formatter": {
    "enabled": true,
    "indentStyle": "space",
    "indentWidth": 2,
    "lineWidth": 90
  },
  "javascript": {
    "formatter": {
      "quoteStyle": "single",
      "jsxQuoteStyle": "double",
      "semicolons": "asNeeded"
    }
  },
  "css": {
    "parser": { "tailwindDirectives": true },
    "formatter": { "enabled": true }
  }
}
```

- [ ] **Step 3: Verify Biome parses every file, including the Tailwind CSS**

Run: `npx biome check --formatter-enabled=false --linter-enabled=false .`

Expected: no `parse` diagnostics. Specifically, **no** error mentioning `Tailwind-specific syntax is disabled` against `app/globals.css`. If that error appears, `css.parser.tailwindDirectives` is not being read — fix it before continuing, because Task 2 cannot format a file it cannot parse.

Two directories are excluded by `files.includes`, both established by trial:
- `maps/**` — 5,000 lines of `.mup` fixture data across three files. Biome would reformat all of it, swamping Task 2's diff and destroying the `git diff -w` check, for no benefit. It is input data, not source.
- `public/**` — five `create-next-app` SVGs (`file`, `globe`, `next`, `vercel`, `window`), none referenced anywhere in `app/`, `components/` or `lib/`. Biome flags each for `noSvgWithoutTitle`; they are static assets, not source. (Deleting them as dead scaffold is a reasonable separate cleanup, deliberately not done here.)

Confirm both took effect:

```bash
npx biome check --max-diagnostics=200 . 2>&1 | grep -cE "^(maps|public)/"
```

Expected: `0`.

- [ ] **Step 4: Add the scripts to `package.json`**

Replace the existing `"scripts"` block with this. `lint` is deliberately still ESLint-only — Biome's linter joins it in Task 3.

```json
  "scripts": {
    "dev": "next dev",
    "build": "next build",
    "start": "next start",
    "format": "biome format --write .",
    "lint": "eslint",
    "lint:fix": "biome check --write .",
    "test": "vitest run",
    "test:watch": "vitest",
    "typecheck": "tsc --noEmit",
    "check": "npm run typecheck && npm run lint && npm run test"
  },
```

- [ ] **Step 5: Verify the gate passes and nothing regressed**

Run: `npm run check`

Expected: `tsc` silent, `eslint` silent, then `Test Files 14 passed (14)` and `Tests 146 passed (146)`.

- [ ] **Step 6: Verify no source file was touched**

Run: `git status --porcelain`

Expected: exactly three entries — modified `package.json`, modified `package-lock.json`, untracked `biome.json`. If any file under `app/`, `components/` or `lib/` appears, something ran with `--write`; revert it.

- [ ] **Step 7: Commit**

```bash
git add biome.json package.json package-lock.json
git commit -m "build: add Biome for formatting

Formatter configuration only — the linter rules follow separately so
the formatting sweep lands as a diff with nothing else in it.

Biome's defaults are double quotes, semicolons, tabs and width 80; this
codebase is none of those, so all four are set. The Tailwind directives
parser option is not optional: without it Biome cannot parse
app/globals.css at the @theme block."
```

---

### Task 2: Formatter sweep

**Files:**
- Modify: every `.ts`, `.tsx`, `.css`, `.json`, `.mjs` file Biome owns.

**Interfaces:**
- Consumes: `npm run format` from Task 1.
- Produces: a tree in canonical format. No API changes.

- [ ] **Step 1: Record the pre-sweep test baseline**

Run: `npm test`

Expected: `Tests 146 passed (146)`. Write the number down; it must be identical in Step 5.

- [ ] **Step 2: Run the formatter**

```bash
npm run format
```

Expected: a `Formatted N files` summary. `app/layout.tsx` must be among the changed files — it is the `create-next-app` scaffold, still double-quoted and semicolon-terminated.

- [ ] **Step 3: Verify the diff is whitespace and quotes only**

```bash
git diff -w --stat
```

Expected: **empty, or close to it.** `git diff -w` ignores whitespace, so what remains is quote and semicolon changes only.

Then confirm nothing semantic moved:

```bash
git diff -w | grep -E '^[+-][^+-]' | grep -vE "^[+-]\s*(import|export)?.*['\";]" | head -20
```

Expected: no output. Any line here is a real code change the formatter should not have made — stop and investigate.

- [ ] **Step 4: Verify formatting is now stable**

Run: `npx biome format .`

Expected: `Checked N files` with **no** "Formatter would have printed the following content" diagnostics. A second pass changing more files means the config is ambiguous.

- [ ] **Step 5: Verify the full gate**

Run: `npm run check`

Expected: `tsc` silent, `eslint` silent, `Tests 146 passed (146)` — the same 146 as Step 1.

- [ ] **Step 6: Commit**

```bash
git add -A
git commit -m "style: format the tree with Biome

Mechanical. git diff -w is empty for this commit — quotes and
semicolons only, nothing semantic.

This also brings app/layout.tsx into house style; it was still the
create-next-app scaffold, double-quoted and semicolon-terminated
against single quotes and no semicolons everywhere else."
```

---

### Task 3: Enable the Biome linter

**Files:**
- Modify: `biome.json`, `package.json`, `lib/present/style.ts:50-51`

**Interfaces:**
- Consumes: `biome.json` from Task 1.
- Produces: `npm run lint` now runs Biome then ESLint. Task 4 fixes what this task makes visible.

- [ ] **Step 1: Add the linter and assist blocks to `biome.json`**

Insert these two keys after the `css` block:

```json
  "linter": {
    "enabled": true,
    "rules": {
      "recommended": true,
      "style": { "noNonNullAssertion": "off" },
      "performance": { "noImgElement": "off" }
    }
  },
  "assist": { "actions": { "source": { "organizeImports": "off" } } }
```

Three deliberate decisions, all recorded in the spec:
- `noNonNullAssertion: off` — 53 hits, overwhelmingly `map.get(id)!` against a map the surrounding code just populated. The assertions are correct.
- `noImgElement: off` — the three `<img>` uses render icon URLs arriving as arbitrary remote strings in map data. Already deliberately suppressed for ESLint at each site.
- `organizeImports: off` — imports are grouped by meaning (React, types, `lib`, components). Biome's sort would flatten that.

- [ ] **Step 2: Run the linter and confirm exactly the expected findings**

Run: `npx biome lint --reporter=summary .`

Expected, and nothing else:

| Rule | Count |
| --- | --- |
| `lint/a11y/useButtonType` | 11 |
| `lint/a11y/noSvgWithoutTitle` | 4 |
| `lint/a11y/useKeyWithClickEvents` | 1 |
| `lint/a11y/noStaticElementInteractions` | 1 |
| `lint/suspicious/noArrayIndexKey` | 1 |
| `lint/suspicious/noExplicitAny` | 1 |
| `lint/style/useExponentiationOperator` | 1 (info) |

If `noNonNullAssertion` or `noImgElement` still appear, the rules block is misplaced.

- [ ] **Step 3: Suppress the one deliberate `any`**

In `lib/present/style.ts`, the last two lines currently read:

```typescript
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type AnyStyle = PresentationStyle<any>
```

Add the Biome suppression above the ESLint one, so both tools see the same stated intent:

```typescript
// biome-ignore lint/suspicious/noExplicitAny: styles are stored heterogeneously; each is internally consistent
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type AnyStyle = PresentationStyle<any>
```

- [ ] **Step 4: Apply the one safe autofix**

`useExponentiationOperator` fires on `Math.pow(1 - t, 3)` in `components/useAnimatedPlacements.ts:8`. Change it by hand:

```typescript
function easeOutCubic(t: number): number {
  return 1 - (1 - t) ** 3
}
```

- [ ] **Step 5: Verify only the a11y and key findings remain**

Run: `npx biome lint --reporter=summary .`

Expected: the same table as Step 2 minus `noExplicitAny` and `useExponentiationOperator` — that is 11 + 4 + 1 + 1 + 1 = 18 diagnostics across 17 sites (`useKeyWithClickEvents` and `noStaticElementInteractions` both fire on the same element), all fixed in Task 4.

- [ ] **Step 6: Wire Biome into the lint script**

In `package.json`, change the `lint` script:

```json
    "lint": "biome check . && eslint",
```

- [ ] **Step 7: Verify the suite still passes**

Run: `npm test`

Expected: `Tests 146 passed (146)`. The `easeOutCubic` change is covered indirectly — if `**` were wrong, animation tests would break.

`npm run check` will still **fail** at the `lint` step here, because the 18 a11y findings are real and Task 4 fixes them. That is expected at this point and only at this point.

- [ ] **Step 8: Commit**

```bash
git add biome.json package.json lib/present/style.ts components/useAnimatedPlacements.ts
git commit -m "build: enable the Biome linter

Three rules are turned off with reasons rather than left to be ignored
by habit: 53 non-null assertions that are all correct, three deliberate
<img> uses already suppressed for ESLint, and an import sort that would
flatten a grouping which currently carries meaning.

The deliberate any on AnyStyle now states its intent to both tools.

Leaves 18 accessibility findings visible and unfixed; the next commit
fixes them."
```

---

### Task 4: Fix the accessibility and correctness findings

**Files:**
- Modify: `app/page.tsx:123,169`, `components/Chrome.tsx:113,125,136`, `components/DetailPanel.tsx:87,127-132`, `components/MapExplorer.tsx:222,229,235`, `components/PresentMenu.tsx:49,68,111,119`, `components/MapCanvas.tsx:107,218-233`, `components/stages/CinematicStage.tsx:241`

**Interfaces:**
- Consumes: the linter from Task 3.
- Produces: a clean `npm run check`. No API changes.

- [ ] **Step 1: Add `type="button"` to all 11 buttons**

Every `<button>` in the app lacks `type`, so each defaults to `type="submit"`. Harmless today because none sits in a form, and a silent bug the first time one does.

Add `type="button"` as the first attribute at each of these sites:

- `app/page.tsx:123` — the "← Maps" back button
- `app/page.tsx:169` — the sample-map picker button
- `components/Chrome.tsx:113` — "Exit"
- `components/Chrome.tsx:125` — "Previous"
- `components/Chrome.tsx:136` — "Next"
- `components/DetailPanel.tsx:87` — the narrow-screen detail tab
- `components/MapExplorer.tsx:222` — "Zoom out"
- `components/MapExplorer.tsx:229` — "Fit"
- `components/MapExplorer.tsx:235` — "Zoom in"
- `components/PresentMenu.tsx:49` — the "Present" trigger
- `components/PresentMenu.tsx:68` — each style menu item

For example, `components/Chrome.tsx:125` becomes:

```jsx
        <button
          type="button"
          onClick={onPrev}
          disabled={index === 0}
          aria-label="Previous"
          className={`rounded-full px-3 py-1 text-lg disabled:opacity-30 ${c.hover}`}
        >
          &lsaquo;
        </button>
```

- [ ] **Step 2: Verify all 11 are done**

Run: `npx biome lint --only=a11y/useButtonType .`

Expected: `No fixes applied` and zero diagnostics.

- [ ] **Step 3: Give map nodes a keyboard path**

`components/MapCanvas.tsx:218` is a `<div>` with `onClick` and no keyboard equivalent, so clicking a node to centre it is mouse-only. Replace the opening tag and its closing tag — the children between them are unchanged.

Current, at lines 218-233:

```jsx
    <div
      ref={register}
      onClick={() => (hidden ? undefined : onClick?.(node.id))}
      className={`absolute rounded-xl px-4 py-3 transition-opacity duration-700 ease-out ${palette} ${opacity} ${
        hidden ? 'pointer-events-none' : 'cursor-pointer'
      }`}
```

Becomes:

```jsx
    <button
      type="button"
      ref={register}
      onClick={() => (hidden ? undefined : onClick?.(node.id))}
      tabIndex={hidden ? -1 : 0}
      className={`absolute rounded-xl px-4 py-3 text-left transition-opacity duration-700 ease-out ${palette} ${opacity} ${
        hidden ? 'pointer-events-none' : 'cursor-pointer'
      }`}
```

And the matching `</div>` at line 244 becomes `</button>`.

Three details that matter:
- `text-left` — a `<button>` centres its text by default; the node must keep left alignment.
- `tabIndex={hidden ? -1 : 0}` — nodes hidden in a compacted frame must not be reachable by tab while invisible.
- `ref={register}` needs **no cast**. `NodeViewProps.register` is typed `(el: HTMLElement | null) => void`, and ref-callback parameters are contravariant, so it satisfies `Ref<HTMLButtonElement>` exactly as it already satisfies `Ref<HTMLDivElement>`. Verified against this project's `tsc`. Do not add one.

**Known trade-off, accepted in the spec:** the Critical Thinking sample has 222 nodes, so this adds 222 tab stops. The correct fix at that size is a roving `tabindex` under `role="tree"`, which is out of scope. Many tab stops beats no keyboard access.

- [ ] **Step 4: Fix the array-index key**

`components/DetailPanel.tsx:127-132` keys supporting-detail trails by array index. Trails are derived from map data and reorder when the map changes.

Current:

```jsx
                  {entry.trails.map((trail, i) => (
                    <span key={i}>
                      {i > 0 ? <span className={c.label}> · </span> : null}
                      {trail.join(' → ')}
                    </span>
                  ))}
```

Becomes — a trail is a `string[]`, so its joined text identifies it, and `dedupe()` above has already removed exact repeats:

```jsx
                  {entry.trails.map((trail, i) => (
                    <span key={trail.join('/')}>
                      {i > 0 ? <span className={c.label}> · </span> : null}
                      {trail.join(' → ')}
                    </span>
                  ))}
```

`i` is still used for the separator, which is a positional concern and correctly positional.

- [ ] **Step 5: Mark the four decorative SVGs hidden**

All four SVGs are decorative. Three already carry a bare `aria-hidden` — which Biome does **not** accept, verified against 2.5.7. It requires the explicit string form.

- `components/MapCanvas.tsx:107` — has no attribute at all. Becomes:

```jsx
      <svg
        aria-hidden="true"
        className="pointer-events-none absolute left-0 top-0 overflow-visible"
      >
```

- `components/PresentMenu.tsx:111` — change `aria-hidden` to `aria-hidden="true"`:

```jsx
    <svg width="13" height="13" viewBox="0 0 12 12" fill="currentColor" aria-hidden="true">
```

- `components/PresentMenu.tsx:119` — change the bare `aria-hidden` on the `ChevronIcon` svg to `aria-hidden="true"`.
- `components/stages/CinematicStage.tsx:241` — change the bare `aria-hidden` on the `Brace` svg to `aria-hidden="true"`.

Each is decorative: the play and chevron icons sit beside the visible words "Present", the brace is pure ornament, and the edges layer is a picture of structure the node text already conveys.

- [ ] **Step 6: Verify the linter is clean**

Run: `npx biome lint .`

Expected: `No fixes applied`, zero errors, zero warnings.

- [ ] **Step 7: Verify the full gate**

Run: `npm run check`

Expected: everything silent, then `Tests 146 passed (146)`. This is the first task where `npm run check` passes end to end.

- [ ] **Step 8: Verify by hand in the browser**

```bash
npm run dev
```

Open the app and check, on the Critical Thinking map:
1. Clicking a map node still centres it — the click path is unchanged.
2. Pressing Tab moves focus between nodes, and Enter or Space on a focused node centres it. This did not work before.
3. Node text is still left-aligned, not centred. If it is centred, `text-left` is missing.
4. Enter present mode, reach a compacted frame, and Tab through: focus must skip the faded-out nodes.

- [ ] **Step 9: Commit**

```bash
git add app components
git commit -m "fix: close the accessibility gaps Biome found

Map nodes were clickable divs, so centring a node was mouse-only.
They become buttons with a keyboard path.

That trades one problem for a smaller one: 222 nodes means 222 tab
stops on the largest sample map. The right fix at that size is a roving
tabindex under role=tree, which is a larger piece of work — recorded as
follow-up rather than done badly here.

Also: type=button on all 11 buttons, a content-derived key for
supporting-detail trails, and aria-hidden=\"true\" on the four
decorative SVGs. Bare aria-hidden does not satisfy the rule."
```

---

### Task 5: Design tokens

Pure substitution — no files move. Every change is a value in one place replacing the same value written in several.

**Files:**
- Create: `lib/ui/motion.ts`
- Modify: `app/globals.css`, `components/MapCanvas.tsx:117,132,210,211`, `components/Chrome.tsx:22`, `components/MapExplorer.tsx:169`, `components/Presenter.tsx:152`, `components/stages/ChaptersStage.tsx:76`, `components/stages/MapCameraStage.tsx:92`, `components/useAnimatedPlacements.ts:26`

**Interfaces:**
- Consumes: nothing.
- Produces: `MOTION_MS: number` and `EASE_OUT_CUBIC: string` from `@/lib/ui/motion`; Tailwind utilities `bg-ink`, `text-ink`, `bg-canvas`, `bg-paper`, and CSS variables `--color-ink`, `--color-edge`, `--color-crosslink`.

- [ ] **Step 1: Add the colour tokens to `app/globals.css`**

Insert a new plain `@theme` block immediately after the existing `@theme inline` block (which ends at line 13). It is plain rather than `inline` because these are literals, not indirections through `:root`.

```css
@theme {
  --color-ink: #2c2e33;       /* root node fill, node text, lit connectors, progress bar */
  --color-edge: #d4d6db;      /* unlit connectors */
  --color-crosslink: #9aa0aa; /* the dashed non-hierarchical links */
  --color-canvas: #f7f7f8;    /* explorer and presenter shell */
  --color-paper: #fbfbfa;     /* the chapters reading surface */
}
```

Colours only. Tailwind v4 has no `--duration-*` namespace — `duration-700` is a bare-number utility, not a token lookup — so a `--duration-motion` entry would generate no class and fail silently. Motion is handled in Step 3.

- [ ] **Step 2: Substitute the eight colour sites**

Tailwind arbitrary values become token utilities:

- `components/MapCanvas.tsx:210` — `'bg-[#2C2E33] text-white shadow-md'` → `'bg-ink text-white shadow-md'`
- `components/MapCanvas.tsx:211` — `'bg-white text-[#2C2E33] shadow-sm'` → `'bg-white text-ink shadow-sm'`
- `components/Chrome.tsx:22` — `bar: 'bg-[#2C2E33]',` → `bar: 'bg-ink',`
- `components/MapExplorer.tsx:169` — `bg-[#F7F7F8]` → `bg-canvas`
- `components/Presenter.tsx:152` — `bg-[#F7F7F8]` → `bg-canvas`
- `components/stages/ChaptersStage.tsx:76` — `bg-[#FBFBFA]` → `bg-paper`

SVG `stroke` props take the CSS variable, keeping the conditional shape identical:

- `components/MapCanvas.tsx:117` — `stroke={lit ? '#2C2E33' : '#D4D6DB'}` → `stroke={lit ? 'var(--color-ink)' : 'var(--color-edge)'}`
- `components/MapCanvas.tsx:132` — `stroke="#9AA0AA"` → `stroke="var(--color-crosslink)"`

- [ ] **Step 3: Create `lib/ui/motion.ts`**

```typescript
/**
 * Anything driving *position* must move for this long — the camera and the nodes
 * together. Opacity fades elsewhere also happen to run at 700ms; they are not
 * bound by this and deliberately do not import it.
 */
export const MOTION_MS = 700

/**
 * easeOutCubic as a CSS timing function: the exact curve `easeOutCubic()` computes
 * in useAnimatedPlacements. These two must stay the same curve, or the camera and
 * the nodes drift against each other in flight.
 */
export const EASE_OUT_CUBIC = 'cubic-bezier(0.33, 1, 0.68, 1)'
```

- [ ] **Step 4: Point the two constrained sites at the constants**

In `components/useAnimatedPlacements.ts`, add the import after the existing `Placement` type import:

```typescript
import { MOTION_MS } from '@/lib/ui/motion'
```

and change the default at line 26 from `duration = 700` to:

```typescript
  duration = MOTION_MS,
```

In `components/stages/MapCameraStage.tsx`, add to the imports:

```typescript
import { EASE_OUT_CUBIC, MOTION_MS } from '@/lib/ui/motion'
```

and change the transition at line 92, keeping the comment above it — it explains *why* they must agree, which a constant name cannot:

```jsx
        // easeOutCubic, matching useAnimatedPlacements exactly — otherwise the
        // camera and the nodes drift against each other in flight.
        transition: `transform ${MOTION_MS}ms ${EASE_OUT_CUBIC}`,
```

**Change nothing else that says 700.** `MapCanvas.tsx:120`, `:136`, `:221` and `Chrome.tsx:64` keep their literals: they animate opacity (and a progress bar), they already use a different curve — CSS `ease-out` is not `easeOutCubic` — and binding them to a constant named for a constraint they are not under would assert a coupling that does not exist.

- [ ] **Step 5: Verify the gate**

Run: `npm run check`

Expected: everything silent, `Tests 146 passed (146)`.

- [ ] **Step 6: Verify no raw hex or stray literal survives**

```bash
grep -rn "#2C2E33\|#F7F7F8\|#D4D6DB\|#9AA0AA\|#FBFBFA" app components lib
```

Expected: no output.

```bash
grep -rn "700" components/stages/MapCameraStage.tsx components/useAnimatedPlacements.ts
```

Expected: no output — both now import the constant.

- [ ] **Step 7: Verify visually — this is the step that catches the real risk**

A mistyped Tailwind token produces no style rather than an error, and `npm run check` cannot see it.

```bash
npm run dev
```

Check all eight substitutions against what the app looked like before:
1. Explorer background is off-white `#F7F7F8`, not white and not transparent.
2. The root node is dark `#2C2E33` with white text; child nodes are white with dark text.
3. Connectors between active nodes are dark; inactive ones are pale grey.
4. Cross-links are grey and dashed.
5. Presenter background matches the explorer.
6. The Chapters style surface is warm off-white `#FBFBFA`.
7. The progress bar in light theme is dark.

Then the motion check, which is what `MOTION_MS` exists for: in the Map Camera style, press Next and watch a camera move. **Connectors must stay attached to the nodes for the whole transition.** Lines snapping to their destination while nodes are still gliding means the curve or duration no longer match.

- [ ] **Step 8: Commit**

```bash
git add app components lib
git commit -m "refactor: give colours and the motion constraint one home

Colour goes into Tailwind's @theme, which is the only place that reaches
both the class names and the raw values. A TypeScript constant cannot:
Tailwind scans source text, so bg-[\${INK}] generates nothing, and the
value would end up defined twice.

Motion goes into lib/ui/motion.ts instead, because Tailwind v4 has no
--duration-* namespace and such a token would silently generate nothing.

Only the two sites actually under the must-match constraint import it —
the camera transform and the JS interpolation that has to agree with it.
The four opacity fades that also say 700ms use a different curve already
and keep their literals; coupling them would assert a relationship that
isn't there."
```

---

### Task 6: Extract and relocate components

Moves only. Every moved body should arrive byte-identical apart from its import lines, so review is a matter of confirming nothing was rewritten in transit.

**Files:**
- Create: `components/ui/Brace.tsx`, `components/ui/icons.tsx`, `components/MapNodeView.tsx`, `components/useViewport.ts`
- Modify: `components/stages/CinematicStage.tsx`, `components/PresentMenu.tsx`, `components/MapCanvas.tsx`, `components/MapExplorer.tsx`, `components/Presenter.tsx`

**Interfaces:**
- Consumes: nothing from earlier tasks.
- Produces:
  - `Brace({ height }: { height: number })` from `@/components/ui/Brace`
  - `PlayIcon()` and `ChevronIcon({ open }: { open: boolean })` from `@/components/ui/icons`
  - `MapNodeView` (memoised) and `interface NodeViewProps` from `@/components/MapNodeView`
  - `useViewport(ref: React.RefObject<HTMLElement | null>): { width: number; height: number }` from `@/components/useViewport`

- [ ] **Step 1: Create `components/ui/Brace.tsx`**

Move the `Brace` function from the bottom of `components/stages/CinematicStage.tsx` (lines 225-258) verbatim, adding only the `'use client'` directive and the `export` keyword. It is 33 lines of SVG path arithmetic with no connection to its surroundings, sitting in the largest file in the project.

```tsx
'use client'

/** The curly brace joining a node to its children. */
export function Brace({ height }: { height: number }) {
  const w = 26
  const h = Math.max(80, height)
  const r = Math.min(22, h / 6)

  const d = [
    `M ${w} 1`,
    `H ${r} A ${r} ${r} 0 0 0 ${r / 2} ${r}`,
    `V ${h / 2 - r} A ${r} ${r} 0 0 1 0 ${h / 2}`,
    `A ${r} ${r} 0 0 1 ${r / 2} ${h / 2 + r}`,
    `V ${h - r} A ${r} ${r} 0 0 0 ${r} ${h - 1}`,
    `H ${w}`,
  ].join(' ')

  return (
    <svg
      width={w}
      height={h}
      viewBox={`0 0 ${w} ${h}`}
      fill="none"
      className="shrink-0"
      aria-hidden="true"
    >
      <path
        d={d}
        stroke="white"
        strokeWidth={3}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}
```

- [ ] **Step 2: Update `CinematicStage.tsx`**

Delete the `Brace` function (lines 225-258, everything from the `/** The curly brace...` comment to the closing brace) and add to the imports:

```typescript
import { Brace } from '@/components/ui/Brace'
```

The single call site at line 219 is unchanged.

- [ ] **Step 3: Create `components/ui/icons.tsx`**

Move `PlayIcon` and `ChevronIcon` from `components/PresentMenu.tsx` (lines 109-134) verbatim, adding `export` to each.

```tsx
'use client'

export function PlayIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 12 12" fill="currentColor" aria-hidden="true">
      <path d="M2.5 1.4a.6.6 0 0 1 .92-.5l6.2 4.1a.6.6 0 0 1 0 1l-6.2 4.1a.6.6 0 0 1-.92-.5V1.4Z" />
    </svg>
  )
}

export function ChevronIcon({ open }: { open: boolean }) {
  return (
    <svg
      width="10"
      height="10"
      viewBox="0 0 12 12"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`transition-transform ${open ? 'rotate-180' : ''}`}
      aria-hidden="true"
    >
      <path d="M2.5 4.5 6 8l3.5-3.5" />
    </svg>
  )
}
```

- [ ] **Step 4: Update `PresentMenu.tsx`**

Delete both icon functions (lines 109-134) and add to the imports:

```typescript
import { ChevronIcon, PlayIcon } from '@/components/ui/icons'
```

The call sites at lines 55 and 57 are unchanged.

- [ ] **Step 5: Create `components/MapNodeView.tsx`**

Move `NodeViewProps`, the memoised `MapNodeView`, and `MapNodeViewImpl` from `components/MapCanvas.tsx` (lines 163 to the end) verbatim. `MapCanvas.tsx` is left doing measurement and connectors, which is enough for one file.

Two edits to what you move: export `NodeViewProps` and `MapNodeView`, and carry over the `<button>` conversion from Task 4 and the `bg-ink` / `text-ink` tokens from Task 5 — the body you move must be the *current* one, not the original.

The file begins:

```tsx
'use client'

import { memo } from 'react'
import type { MapNode } from '@/lib/mup/types'

export interface NodeViewProps {
  node: MapNode
  active: boolean
  hidden: boolean
  offset: { dx: number; dy: number } | null
  onClick?: (id: string) => void
  register: (el: HTMLElement | null) => void
}
```

followed by the memo wrapper and `MapNodeViewImpl` exactly as they now stand in `MapCanvas.tsx`, including the comment explaining why `register` is excluded from the comparator.

- [ ] **Step 6: Update `MapCanvas.tsx`**

Delete everything from line 163 (`interface NodeViewProps`) to the end of the file. Add to the imports:

```typescript
import { MapNodeView } from './MapNodeView'
```

and remove `memo` from the `react` import — `MapCanvas` itself does not use it. The remaining `react` import should read:

```typescript
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
```

The `<MapNodeView ... />` call site at lines 145-156 is unchanged.

- [ ] **Step 7: Create `components/useViewport.ts`**

`components/MapExplorer.tsx:13,35,41-49` and `components/Presenter.tsx:11,35,38-46` currently declare an identical `FALLBACK_VIEWPORT` and an identical measure-on-mount, remeasure-on-resize effect. This follows the existing `components/useAnimatedPlacements.ts` convention for hooks that live beside their consumers.

```typescript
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
```

- [ ] **Step 8: Adopt `useViewport` in both components**

In `components/MapExplorer.tsx`: delete the `FALLBACK_VIEWPORT` constant (line 13), delete the `useState` for viewport (line 35) and the whole measuring effect (lines 41-49), and replace with a call placed just after the `shell` ref:

```typescript
  const shell = useRef<HTMLDivElement>(null)
  const viewport = useViewport(shell)
```

Add the import: `import { useViewport } from './useViewport'`. Keep the `shell` ref — the wheel and drag handlers still need it.

In `components/Presenter.tsx`: the same deletions (line 11, line 35, lines 38-46) and the same replacement:

```typescript
  const shell = useRef<HTMLDivElement>(null)
  const viewport = useViewport(shell)
```

Add the import: `import { useViewport } from './useViewport'`.

In both files, remove now-unused names from the `react` import — `useState` may still be needed (`MapExplorer` uses it for `sizes` and `userView`; `Presenter` uses it for `index`), so check each rather than deleting blindly. `npm run check` in Step 9 will catch anything left over.

- [ ] **Step 9: Verify the gate**

Run: `npm run check`

Expected: everything silent, `Tests 146 passed (146)`.

- [ ] **Step 10: Verify the moves were moves**

```bash
git add -A
git diff --cached --stat
```

Expected: the four new files roughly balance the lines removed from their sources. `CinematicStage.tsx` should shrink by about 34 lines, `PresentMenu.tsx` by about 26, `MapCanvas.tsx` by about 83, and `MapExplorer.tsx` and `Presenter.tsx` by about 10 each.

Then confirm nothing was rewritten in transit:

```bash
git diff --cached -- components/ui/Brace.tsx
git diff --cached -- components/MapNodeView.tsx
```

Read both. Every line should be recognisable from its previous home.

- [ ] **Step 11: Verify by hand**

```bash
npm run dev
```

1. Explorer: nodes render, resizing the window still refits the map — `useViewport` is wired.
2. The Present menu shows its play icon and its chevron, and the chevron rotates when the menu opens.
3. Cinematic style, an outline beat: the curly brace draws between the title and the children.
4. Map Camera style: nodes and connectors still animate together.

- [ ] **Step 12: Commit**

```bash
git commit -m "refactor: move self-contained components out of larger files

Moves only, no rewrites — each body should read as it did before.

Brace was 33 lines of path arithmetic at the bottom of the largest file
with no connection to anything around it. The icons were inline in
PresentMenu. MapNodeView was 80 lines inside MapCanvas, which is left
doing measurement and connectors.

useViewport deduplicates a fallback size and a resize effect that
MapExplorer and Presenter each declared identically.

Surface, Outline and Cover stay where they are: one caller each, and
each encodes its own style's visual language."
```

---

### Task 7: Adopt FloatingBar

Separate from Task 6 because this one genuinely rewrites two call sites rather than moving code.

**Files:**
- Create: `components/ui/FloatingBar.tsx`
- Modify: `components/MapExplorer.tsx:221`, `components/Chrome.tsx:122-124`

**Interfaces:**
- Consumes: nothing from earlier tasks.
- Produces: `FloatingBar({ className, children }: { className?: string; children: React.ReactNode })` from `@/components/ui/FloatingBar`.

- [ ] **Step 1: Create `components/ui/FloatingBar.tsx`**

Both call sites currently spell out `absolute bottom-6 left-1/2 flex -translate-x-1/2 items-center rounded-full shadow-lg backdrop-blur`, differing only in spacing and background.

```tsx
'use client'

/**
 * The floating pill at the bottom of the screen — zoom controls in the explorer,
 * step controls in the presenter.
 *
 * The shell only. What goes inside differs completely between the two: one pair
 * of buttons zooms, the other pages through steps, and a component that did both
 * would be two components sharing a name.
 */
export function FloatingBar({
  className = '',
  children,
}: {
  className?: string
  children: React.ReactNode
}) {
  return (
    <div
      className={`absolute bottom-6 left-1/2 flex -translate-x-1/2 items-center rounded-full shadow-lg backdrop-blur ${className}`}
    >
      {children}
    </div>
  )
}
```

- [ ] **Step 2: Adopt it in `MapExplorer.tsx`**

The wrapper at line 221 currently reads:

```jsx
      <div className="pointer-events-auto absolute bottom-6 left-1/2 flex -translate-x-1/2 items-center gap-1 rounded-full bg-white/90 px-2 py-1.5 text-sm shadow-lg backdrop-blur">
```

Becomes, keeping the three buttons inside exactly as they are:

```jsx
      <FloatingBar className="pointer-events-auto gap-1 bg-white/90 px-2 py-1.5 text-sm">
```

with its closing `</div>` at line 242 becoming `</FloatingBar>`. Add the import: `import { FloatingBar } from './ui/FloatingBar'`.

- [ ] **Step 3: Adopt it in `Chrome.tsx`**

The wrapper at lines 122-124 currently reads:

```jsx
      <div
        className={`absolute bottom-6 left-1/2 flex -translate-x-1/2 items-center gap-3 rounded-full px-3 py-2 shadow-lg backdrop-blur ${c.pill}`}
      >
```

Becomes, keeping the prev/counter/next children exactly as they are:

```jsx
      <FloatingBar className={`gap-3 px-3 py-2 ${c.pill}`}>
```

with its closing `</div>` at line 144 becoming `</FloatingBar>`. Add the import: `import { FloatingBar } from './ui/FloatingBar'`.

- [ ] **Step 4: Verify the gate**

Run: `npm run check`

Expected: everything silent, `Tests 146 passed (146)`.

- [ ] **Step 5: Verify visually — this task changes markup, so look carefully**

```bash
npm run dev
```

1. Explorer: the zoom bar sits centred at the bottom with a white translucent background, `−` / `Fit` / `+` evenly spaced. Compare against `git stash` if unsure.
2. Present in the Cinematic style (dark theme): the step bar is centred at the bottom with the dark translucent pill, `‹` / `3 / 27` / `›`. The dark theme is where a dropped `c.pill` would show, since the light theme's default is closer to the pill colour.
3. Present in the Chapters style (light theme): the same bar, light pill.
4. Both bars still respond to clicks — `pointer-events-auto` survived on the explorer's.

- [ ] **Step 6: Final full verification**

```bash
npm run check && npx biome check . && npm run build
```

Expected: `tsc` silent, `biome check` clean, `eslint` silent, `Tests 146 passed (146)`, and a successful production build.

- [ ] **Step 7: Commit**

```bash
git add components
git commit -m "refactor: share the floating bar shell

MapExplorer and Chrome spelled out the same nine classes for the same
bottom-centre pill.

The shell only. The buttons inside stay where they are — one pair zooms,
the other pages through steps, and merging them would mean a component
with two unrelated modes."
```

---

## Verification Summary

After Task 7, all of the following must hold:

| Check | Command | Expected |
| --- | --- | --- |
| Types | `npm run typecheck` | silent |
| Biome | `npx biome check .` | zero errors, zero warnings |
| ESLint | `npx eslint` | silent |
| Tests | `npm test` | `Tests 146 passed (146)` |
| Build | `npm run build` | succeeds |
| No raw hex | `grep -rn "#2C2E33\|#F7F7F8\|#D4D6DB\|#9AA0AA\|#FBFBFA" app components lib` | no output |

## Out of Scope

Recorded in the spec, deliberately not done here:

- Roving `tabindex` under `role="tree"` for map navigation — Task 4 accepts 222 tab stops as the lesser problem.
- A jsdom Vitest project and component tests — which is why Tasks 4 through 7 carry manual browser checks.
- Consolidating `flatten` in `MapCanvas.tsx` with `subtreeNodes` in `lib/present/geometry.ts`.
- Revisiting the ESLint dependency once Biome's Next.js domain covers `eslint-config-next`'s App Router rules.
