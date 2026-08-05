# MindMup Present Mode — Prototype Design

**Date:** 2026-08-05
**Context:** Trial task. 10-hour ceiling. Graded on product thinking, architecture, communication, and decision-making — explicitly *not* on polish or production-readiness.

---

## 1. The problem

Turn a MindMup mind map into a slide-style presentation with previous/next navigation and a clear indication of where the user is. How the map breaks into slides, and how the user moves through it, is left to our judgment — that judgment is the deliverable.

Three sample maps must all work:

| Map | Nodes | Max depth | Roots | Notable content |
|---|---|---|---|---|
| Personal Productivity System | 30 | 2 | 1 | uniform, clean |
| Launching a SaaS Product | 101 | 4 | 1 | 49 nodes at depth 3, 30 at depth 4 |
| Critical Thinking & Problem Solving | 222 | 10 | 2 | cross-links, `sticky` root, `image` node (base64 JPEG), a `note`, a file `attachment` |

## 2. What the file format gives us

Findings from reading the three `.mup` files (`formatVersion: 3`), each of which constrains the design:

1. **Every node carries absolute coordinates** — `attr.position: [x, y, z]`. The mind map layout is pre-computed and baked into the file. **No layout engine is required.** This is the single most important finding: it makes rendering the real map cheap, which makes the most interesting presentation approach also the cheapest one.
2. **Child order is encoded in numeric object keys, not an array.** `ideas: { "1": {...}, "-1.5": {...} }`. Negative rank = left side of the map, positive = right. Ordering is therefore a decision we make, not a given we read.
3. **Map 3 has two roots.** `ideas` has keys `"1"` and `"2"`; the second is a detached "Simple sticky" with no children. Any model that assumes a single root breaks on the third sample.
4. **Node dimensions are mostly implicit.** Only specially-styled nodes (the sticky, the image) carry `style.width`/`style.height`. Everything else is sized by its title text plus the theme's padding and font.
5. **Depth is wildly uneven** — 2 vs 10 across samples. Any depth-based slide scheme that feels right on map 1 misbehaves on map 3.
6. **Rich content exists but is rare** — one `note`, one `image`, one `attachment`, one `sticky` across 353 nodes. Worth rendering, not worth architecting around.

## 3. Approach: camera on the real map

The map renders once at full fidelity and never goes away. A "slide" is a **camera state** — a zoom and pan target framing one node and its subtree. Advancing animates the camera; everything outside the current frame dims.

**Why this over an abstract slide deck.** A deck built from node titles and bullet lists discards the spatial relationships that are the entire reason the content is a mind map rather than an outline. It answers the brief while throwing away the file's most valuable asset. The camera approach preserves the map's identity, communicates position *literally* (the audience watches us walk the map), and degrades gracefully on uneven depth — a deep subtree is a tighter zoom, not ten more slides.

**Why it is affordable.** Positions are given (finding 1), so the camera is a `transform: scale() translate()` on a wrapper plus a CSS transition. The genuinely fiddly parts are connector geometry and zoom tuning, not layout.

**Rejected alternatives:**

- *Abstract slide deck* (one slide per node, title + child bullets). Cheapest — perhaps 3 hours — and perfectly legible. Rejected because it shows no judgment, and it emits ~115 slides on map 3 without an arbitrary cap.
- *Hybrid: composed text slides plus a corner minimap.* Best text readability, and the minimap does satisfy the position requirement. Rejected because it requires building two rendering systems for a result less striking than the camera approach — a compromise costing more than either thing it compromises between.

## 4. Segmentation: legibility, not depth

The core product decision. Both obvious rules fail on the real data: one slide per node gives 222 slides on map 3; one slide per internal node gives 115. A fixed depth cap is arbitrary — it treats depth as the thing that matters when the thing that actually matters is whether the audience can read the screen.

**The rule.** For a node, compute the bounding box of its entire subtree from the baked-in coordinates. Ask whether framing that box in the viewport leaves text above a readability threshold (effective font size ≥ ~11px):

- **Yes** → the whole subtree becomes **one stop**. Show it all at once, because we can.
- **No** → the node becomes a stop showing itself and its immediate children, and each child still too large recurses.

Slide count is bounded by what a human can read rather than by how the author happened to nest things. The expectation — to be *validated by the segmentation tests, not assumed* — is that map 1 collapses to under ten stops, and that map 3's deep 10-level chains fold into one or two frames rather than exploding into ten, because they are geometrically small. If the real counts come out badly, the threshold is the dial to turn.

The threshold is a single named constant (`MIN_READABLE_PX`, default 11) rather than a scatter of magic numbers, so it can be tuned in one place. A hard depth ceiling backs it up as a safety net against pathological geometry.

**Sequence.** Open on the whole map fit to the screen — a mind map presentation should establish the big picture before descending. Then depth-first pre-order through each branch.

**Child order.** Right-side children by ascending rank, then left-side children by ascending absolute rank; each side top-to-bottom, right side first. This matches how one would read the map aloud. The alternative — clockwise, right side down then left side back up — is defensible but harder to explain.

**Multiple roots.** Order roots by rank. Map 3's second root — the sticky — becomes a legitimate final stop. Silently dropping content is a worse failure than one slightly odd slide, and including it is the honest answer to "does your approach work across all three maps."

It is also not as detached as it first appears: one of map 3's two cross-links targets the sticky's id (`e24097ca…`), so the author did relate it to the map, just not through the parent/child hierarchy. That is a good argument for showing it rather than filtering it out as noise.

**Cross-links.** Rendered as dashed connectors so they are visible, but they do not create stops. Traversing a graph linearly is a substantially larger problem than this task warrants.

## 5. Position indication

Three layers, of which the first is the one the camera approach gives us for free:

1. **Breadcrumb** of the path from root to the current focus. In a tree, "where am I" is a *path*, not an index. This is a better answer to the requirement than a counter.
2. **Counter and progress bar** — `3 / 14`.
3. **The dimmed surrounding map**, which is itself continuous positional context.

## 6. Navigation

Previous/Next buttons; arrow keys, space, and Home/End; Escape to exit. Plus **click any node in the dimmed map to jump to its stop** — which makes the map itself the navigation control, a better answer to "prev/next" than prev/next alone.

Click-to-jump is core, not stretch. It costs little once frames and the camera exist — resolve the node to the frame containing it, set the index, and the existing camera animation does the rest — and it is the clearest demonstration that the presentation and the map are the same artifact rather than two views bolted together.

## 7. Architecture

Organizing principle: **the interesting logic is pure and tested; React only renders it.** Segmentation is the thing being graded, so it must be inspectable without a browser.

```
lib/mup/parse.ts        .mup JSON → typed MapModel          (pure)
lib/mup/order.ts        child ordering rules                (pure)
lib/present/frames.ts   MapModel → Frame[]  ← the heart     (pure, unit-tested)
lib/present/camera.ts   Frame + viewport → {scale, x, y}    (pure)

components/MapCanvas    absolutely-positioned nodes + SVG connectors
components/Presenter    state machine: index, keys, transitions
components/Chrome       breadcrumb, counter, progress, prev/next
app/page.tsx            map picker → presenter
```

Stack: Next.js + React + TypeScript, deployed to Vercel.

**Data flow** is one-directional. The three `.mup` files are imported as static JSON at build time, parsed once into a `MapModel`, segmented once into `Frame[]`. The presenter holds a single `currentIndex`. Advancing changes the index; the camera derives a transform; CSS transitions animate it. No animation library, no state management library.

**Module contracts.** Each unit has one purpose and a typed interface: `parse` owns format quirks so nothing downstream sees raw `.mup` shape; `frames` owns the segmentation rule and depends only on `MapModel`; `camera` is arithmetic over a frame and a viewport; `MapCanvas` knows nothing about presentation state.

**Known rendering risk.** Node dimensions are mostly implicit (finding 4), so exact connector endpoints need measured DOM rects: render nodes, measure via `ResizeObserver` on first paint, then draw connectors. Subtree bounding boxes used for *segmentation* can use a cheap estimate from title length, since they only need to be approximately right to drive a zoom decision.

## 8. Error handling

Scoped honestly to a prototype. A malformed map shows a message instead of crashing. Unknown `kind` values render as plain nodes. A missing or unparseable file does not take down the picker. Nothing further — the brief states that only the structures present in the samples need support.

## 9. Testing

Vitest over the four pure modules. The test that matters most is an invariant, run against all three real sample maps:

- **Every node appears in at least one frame.** This is the guard against a segmentation rule that silently swallows content — the failure mode a reviewer would actually catch.
- Slide counts stay in a sane band (roughly 5–40) for each of the three maps.
- Child ordering is correct for mixed positive/negative ranks.
- Multi-root maps produce stops for every root.

## 10. Time budget

| Activity | Hours |
|---|---|
| Pre-task message and planning | 0.5 |
| Parse, types, ordering | 1.0 |
| MapCanvas: nodes, connectors, theme | 2.0 |
| Segmentation and tests | 2.0 |
| Camera and transitions | 1.5 |
| Chrome: breadcrumb, counter, nav, keys, click-to-jump | 1.0 |
| Notes / images / attachments overlay | 0.5 |
| Deploy, walkthrough, decisions, retro | 1.5 |
| **Total** | **10.0** |

## 11. Scope

**Included as stretch, if hours remain.** Drag-and-drop of the user's own `.mup` file (~20 min) — turns the demo from a canned walkthrough into a tool they can point at their own maps. Not costed in the §10 budget; it comes out of surplus.

If there is no surplus, it goes into camera tuning, readability at 222 nodes, and the written walkthrough — the walkthrough is itself a graded deliverable and is the wrong thing to rush.

**Deliberately excluded:** editing; authoring or reordering slides; PDF export; presenter-notes second screen; mobile layout; cross-link traversal; a general theme engine (only what the three samples use); accessibility work beyond keyboard navigation; progressive within-slide child reveal (multiplies stop count and complicates the position indicator).

## 12. Deliverables

1. Source code.
2. Hosted demo on Vercel.
3. Written walkthrough of the implementation.
4. Explanation of key implementation decisions.
5. Time breakdown by activity.
6. "If I had another week" retrospective.

Plus, **before implementation begins**, a short message to the hiring manager covering understanding of the feature, questions, assumptions, intended omissions, and the time plan.
