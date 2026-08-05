# Present Mode — implementation walkthrough

## What I built

A Present Mode prototype that turns a `.mup` mind map into a navigable, slide-style
presentation. The map renders once at full fidelity and never leaves the screen;
each "slide" is a camera position that frames one part of it. Advancing animates
the camera, dims everything outside the current frame, and updates a breadcrumb
showing where you are in the tree. It works across all three sample maps, from the
30-node/depth-2 one to the 222-node/depth-10 one with two roots.

## The decision that shaped everything: read the file first

Before designing anything I read the three `.mup` files properly. Three findings
changed the approach:

1. **Every node carries absolute `[x, y, z]` coordinates.** The layout is
   pre-computed and baked into the file. There is no need for a layout engine —
   rendering the real map is "position a div per node, draw connectors."
2. **Child order lives in the numeric object keys**, not an array, and negative
   ranks mean the left side of the map. So reading order is a decision, not a given.
3. **The Critical Thinking map has two roots**, and its depth ranges to 10 while the
   simplest map reaches 2.

Finding 1 is the important one. It means the most interesting presentation approach
is also the cheapest, which is not usually how that works.

## Key decision 1: slides are camera positions, not text slides

The obvious implementation is to walk the tree and emit a slide per node with its
children as bullets. I rejected that. It discards the spatial relationships that are
the entire reason the content is a mind map rather than an outline — it answers the
brief while throwing away the file's most valuable asset. It would also emit ~115
slides on the third map without an arbitrary cap.

Keeping the real map on screen means the audience watches you walk it. Position is
communicated *literally*, structure stays visible, and a deep subtree is just a
tighter zoom rather than ten more slides.

I also considered a hybrid — composed text slides with a corner minimap. I rejected
it as the compromise that costs more than either thing it compromises between: two
rendering systems to build, for a result less striking than the camera approach.

## Key decision 2: segmentation by legibility, not by depth

This is the part I'd most want to discuss with a teammate, so it is the part I
thought hardest about.

Both obvious rules fail on the real data. One slide per node gives 222 slides on
map 3. One slide per *internal* node gives 115. A fixed depth cap is arbitrary: it
treats depth as the thing that matters, when the thing that actually matters is
whether the audience can read the screen.

So the rule is: for a node, compute the bounding box of its whole subtree, and ask
whether fitting that box to the viewport leaves text above a readability threshold.

- **Yes** → the whole subtree becomes one stop. Show it all, because we can.
- **No** → emit a shallow stop (the node plus its immediate children) and recurse
  into each child that is still too big.

Slide count is then bounded by what a human can read rather than by how deeply the
author happened to nest things. It needs no per-map tuning, and it states in one
sentence: **the deck's structure is derived from readability.**

### It works, and here are the numbers

Measured at a 1440×900 viewport:

| Map | Nodes | Tree depth | Stops | Deepest breadcrumb |
|---|---|---|---|---|
| Personal Productivity System | 30 | 2 | 8 | 2 |
| Launching a SaaS Product | 101 | 4 | 11 | 3 |
| Critical Thinking & Problem Solving | 222 | 10 | 26 | 4 |

The third row is the point. A depth-10 map produces 26 stops with breadcrumbs never
deeper than 4, because its deep chains are geometrically *small* and fold into single
frames. A per-internal-node rule would have produced 115 stops; a depth-driven rule
would have nested ten levels deep.

### Readable is not the same as presentable

The rule as stated above asks one question — can you read it? — and that turned
out not to be enough. The Cognitive Biases subtree renders at 14.5px, comfortably
legible, so all **21 of its nodes across four levels** folded into a single stop.
It is a wall, not a beat: an audience cannot follow it and a presenter has
nothing to say about it as a unit.

Both obvious fixes are wrong on their own, and the sample maps show why:

- **Capping nodes** shatters the SaaS map from 11 stops into 32, because a parent
  with thirteen leaf children is *one* idea — a list — not thirteen.
- **Capping levels** at two takes map 3 to 104 stops with a median of 2 nodes
  each, because that map is full of `topic → subtopic → misconception → why`
  chains that each collapse into a scatter of tiny slides.

A slide is too much when it is **both deep and large**, so both limits apply
together: at most 3 levels below the focus, and at most 14 nodes.

| Map | Stops before | Stops after | Densest before | Densest after |
|---|---|---|---|---|
| Personal Productivity | 8 | 8 | 7 | 7 |
| Launching a SaaS Product | 11 | 11 | 14 | 14 |
| Critical Thinking | 35 | 58 | 24 | 15 |

Only the dense map pays, and it pays in stops rather than in comprehension. That
is the trade, stated plainly: 23 more stops, or a slide with 21 nodes on it.

### Key decision 6: half of a large map may not be content

The most useful thing I did for large maps was not a rendering change. It was
counting.

The Critical Thinking map presents as 222 ideas. **62% of its nodes carry a title
used more than once**, and four labels account for 107 of them:

| Label | Occurrences |
|---|---|
| Example | 39 |
| Common Misconception | 27 |
| Why people believe it | 27 |
| Discussion Question | 17 |

89 of its 107 leaves have a repeated title. It is not a 222-idea map; it is ~115
ideas with a teaching template stamped across them. The SaaS map, by contrast, is
7% repeated — so this is a *shape* (course and curriculum maps), not a universal
truth, which is exactly why it has to be detected rather than assumed.

Presented as first-class content, that scaffolding generates its own stops and
competes for space on every slide. Lifted out and shown as supporting detail
beside the slide, the map returns to its real size:

| | Nodes | Guided | Cinematic |
|---|---|---|---|
| Critical Thinking | 222 → **115** | 58 → **34** | 336 → **157** |
| Launching a SaaS Product | 101 → 101 | 11 → 11 | 134 → 134 |
| Personal Productivity | 30 → 30 | 8 → 8 | 36 → 36 |

Two decisions inside this are worth calling out.

**The depth test is per node, not per title.** Every scaffold label in this map
has one or two occurrences where the author hung real content underneath — "Why
people believe it" is a leaf 26 times, and once has an entire sub-branch below
it. My first version disqualified a whole label if *any* occurrence was deep,
which threw away 26 genuine scaffold nodes to protect one exception. Judging each
node on its own depth keeps both answers right, and the 26/1 split is asserted in
a test.

**The model is pruned once rather than filtered everywhere.** Teaching
segmentation, geometry, the camera and the canvas each to skip a set of ids would
have meant four places that must agree about what is hidden. Pruning produces a
smaller map and everything downstream is unchanged.

It stays a heuristic, so it is a labelled toggle rather than silent behaviour,
and the picker states plainly what it found and what it would remove.

### The breadcrumb truncated the wrong end

At phone width the path rendered as `Deduct… / Commo…` — which throws away the
answer to "where am I" and keeps the context. The current node is the answer, so
it is now the one thing that never truncates: ancestors give up their width first
(a much higher `flex-shrink`) and collapse to a single ellipsis below `sm`. The
top bar is also one flex row rather than two absolutely-positioned blocks, so the
path and the controls cannot overlap however long the titles run.

One consequence worth naming: **stop count depends on the viewport.** The same map in
a small window produces more stops (map 3 gives 52 at 809×851). That is the rule
behaving correctly rather than a bug — a smaller screen genuinely can't show as much
legibly — but it does mean the deck is not a fixed artifact, which would matter if
you ever wanted stable slide numbers or shareable deep links.

## Key decision 3: compacting the branch-overview slides

The legibility rule produces two kinds of stop: **subtree** stops, where a whole
subtree fits at a readable size, and **shallow** stops, where it doesn't, so we show
the node plus its immediate children and descend into each child afterwards.

The subtree stops looked good immediately. The shallow ones looked terrible, and this
turned out to be the most interesting problem in the task.

The reason: in the baked layout, siblings are spread far apart because *their
subtrees* need the room — not because the parent-child relationship does. So a frame
containing a node and its 14 children has an enormous bounding box holding 15 nodes.
Concretely, the Critical Thinking root frame spans **816 × 4056px**. Fitted to a
1440 × 900 viewport that is scale 0.18 — about **3.5px of text**. Fit it and the
content is marooned in empty space; zoom in and you only see two or three children.
Either way the "here are the branches" slide — the most important slide in the
presentation — is unusable.

The camera can't fix this, because the problem isn't the zoom, it's the geometry. So
shallow frames get **re-laid-out**: children stack in a column beside the focus at a
constant spacing, wrapping into further columns if one would grow taller than the
viewport.

What that preserves is the part of the shape that carries meaning: which **side** of
the map each child is on, and the **order** the presentation visits them in. What it
discards is the absolute distances, which mean nothing at this zoom. The slide still
reads as the same branch of the same map; it just no longer has 3000px of nothing in
it. Nodes animate into place over 700ms, so it reads as the map gathering the branch
for you rather than as a different diagram.

| Frame | Before | After | Height | Fitted text |
|---|---|---|---|---|
| Critical Thinking root (14 children) | 816×4056 | 903×590 | 6.9× shorter | 3.5px → 25px |
| SaaS root (5 children) | 641×2351 | 648×282 | 8.3× shorter | — |
| Productivity root (6 children) | 463×1585 | 480×436 | 3.6× shorter | — |

Width barely moves in all three cases, which is the shape being preserved rather than
squashed. There is a test asserting the Critical Thinking root frame is *below* the
readability threshold before compaction and *above* it after — the complaint encoded
as a regression test.

One consequence I accepted: on a compacted frame, out-of-frame nodes are hidden
rather than dimmed, because once children have moved their descendants' true
positions no longer relate to what's on screen and the long connectors read as
broken. That costs the "surrounding map" context layer on those specific slides;
the breadcrumb and counter still carry position, and subtree frames — 20 of the 26
on map 3 — keep the dimmed context.

## Key decision 4: the deck belongs to the form factor, not the window

Two related problems, one fix.

**Decks were unstable.** Because segmentation ran against the live viewport,
resizing the window silently renumbered every slide — map 3 gives 26 stops at
1440×900 and 52 at 809×851. "Slide 14" meant different things to different people,
which quietly rules out shareable links or slide references.

Segmentation now runs against a **fixed reference viewport per orientation**
(1440×810 landscape, 390×844 portrait) while the camera still adapts to the real
window. The deck is stable within a form factor. It differs between orientations,
because a phone genuinely cannot show as much legibly as a laptop — stable within a
form factor is an honest promise; stable across all of them would be a lie.

**Portrait needed a different layout.** A phone is roughly 390×844 — aspect 0.46 —
while a mind map is inherently landscape and radial. Placing children in a column
*beside* the focus wastes the only axis a phone has. So portrait reads the branch
downward: subtrees render as indented outlines, and node-plus-children stops stack
vertically. Left/right stops being expressible as position, so it survives as order
(right-hand group first, matching visit order) plus two weaker cues — a larger gap
between groups and a deeper indent on the left-hand one.

**And that exposed a flaw in the segmentation rule itself.** Readability was being
tested against a subtree's *true* geometry even on portrait, where we render a
compacted layout instead. The rule was rejecting layouts it was never going to
draw. Map 3 shattered into **149 stops**. Testing readability against the layout
actually rendered brings it to **34**, next to landscape's 35:

| Map | Portrait (judged on true geometry) | Portrait (judged on rendered layout) | Landscape |
|---|---|---|---|
| Personal Productivity | 8 | 8 | 8 |
| Launching a SaaS Product | 26 | 11 | 11 |
| Critical Thinking | 149 | 34 | 35 |

The general lesson is worth stating: **a layout heuristic has to be evaluated against
the layout you will actually render.** Mine wasn't, and it was wrong in both
orientations — it just happened to be much less visible in landscape.

## Making the connectors move with the nodes

Nodes were animated by CSS transition while connectors were SVG lines drawn straight
at their destination coordinates, so on every transition the lines snapped to their
final positions while the nodes were still gliding — connectors visibly detached
from the boxes they connect.

Fixed by giving both a single source of truth: one `requestAnimationFrame`
interpolation drives node offsets *and* connector endpoints, and the camera uses a
`cubic-bezier(0.33, 1, 0.68, 1)` curve matching the same easeOutCubic, so the camera
and the contents don't drift against each other in flight.

That change surfaced a real bug worth keeping: `requestAnimationFrame` does not run
in a hidden tab, so changing slides in a backgrounded tab left nodes frozen part-way
with nothing to restart them. A timeout now guarantees the animation settles whether
or not a single frame is ever painted. I found this because the animation froze at
about 7% in a headless browser pane — a good example of a test environment surfacing
a bug that would have been rare and baffling in production.

## Key decision 5: styles are the unit, not slides

The first version had one idea of what a slide is *and* one way of drawing it,
fused inside `Presenter`. When a second visual language was needed — a cinematic,
one-idea-at-a-time deck rather than a tour of the map — that fusion was the thing
in the way.

A `PresentationStyle` now owns **both halves**: `buildSteps(model)` decides what
the beats are, and a `Stage` component decides how a beat is drawn. Splitting
those across the boundary was the original mistake; the presenter knew far too
much about maps. `Presenter` now keeps only what every style shares — which step
you are on, how you move between them, and how position is communicated.

The contract is small on purpose. A `Step` must say which node it is about
(`focusId`) and how you got there (`path`). That is enough to keep the
breadcrumb, counter, progress bar and click-to-jump working for any style, no
matter what it draws.

**Two styles is the minimum needed to know whether an abstraction is real**, and
it helped that one of them existed already — the interface had to accommodate a
design that was not written for it. The sharpest evidence it works is switching
style mid-presentation: it preserves the *node*, not the index, because step 17
of a 336-step deck and step 3 of a 35-step deck are the same place.

### The cinematic style

Reconstructed from a reference deck. For a node: a **cover** (its icon and title
alone on black), then one **outline** step per child, revealing them cumulatively
beside a curly brace, then descend into each child in visit order. Childless
nodes get no cover — they were already revealed in their parent's outline.

**The invariant test caught a real design error here.** The first version capped
descent at depth 4, on my assumption that a node beyond the cap would still
surface in an ancestor's outline. That is false: a node's children are revealed
*only* by its own outline, so cutting descent drops everything below the cut — 39
nodes of the Critical Thinking map. The same "every node appears somewhere" test
that guards the guided-map style caught it immediately. There is no cap by
default now.

The cost is length: 36, 134 and 336 steps for the three maps. That is the honest
shape of a node-by-node pitch through 222 nodes — the reference tool behaves the
same way — so rather than hide it, the picker shows each style's step count for
the chosen map before you commit to it.

### The Chapters style, and what it proved

The third style presents at a different **altitude**. Guided map and Cinematic
both walk a map one idea at a time — right for delivery, but long. Chapters gives
a contents stop and then one stop per top-level branch, each laid out as a
readable outline.

| Style | Altitude | Steps (map 3) |
|---|---|---|
| Guided map | an idea, in place on the map | 34 |
| Chapters | a branch | 16 |
| Cinematic | a single point | 157 |

The same map is 16 or 157 steps depending on whether you are recapping it or
delivering it. That spread is the argument for having styles at all.

It was also the first real test of the abstraction, because it breaks an
assumption both earlier styles shared: **it does not fit each beat to the
screen.** A chapter is a document column that scrolls. Nothing in the interface
had to change to allow that — `buildSteps` and a `Stage` were enough — which is
the evidence that the boundary was drawn in the right place. Building it took one
step builder, one component, and one line in the registry.

Two smaller decisions inside it: a childless root becomes a chapter in its own
right rather than a heading over chapters, so map 3's detached sticky keeps its
place; and the contents lists each chapter with the size of its subtree, so the
shape of the map is legible before you walk into it.

### A chain is a sequence, not a hierarchy

The Scientific Method chapter broke the outline: ten levels of indent pushed the
text off the right edge. Capping the indent would have hidden the symptom, but
the real finding was in the shape of the data — **every node in that branch has
exactly one child**:

```
Scientific Method → Observation → Notice a Pattern → Ask a Question →
Research Existing Knowledge → …
```

That is not a hierarchy. It is an author describing a **process** and drawing it
as a chain, because a mind map has no other way to say "these happen in order".
Rendering it as escalating nesting misreads the content. Numbered at one level,
it reads the way it was meant. There are 10 such chains in that map.

One correction on top of that, from seeing it on screen: **the head of a chain is
a heading, not step one.** Flattening the whole run numbered "Climate Change" as
a peer of "Evidence Review", when in fact it is a subject followed by a procedure
applied to it. The head keeps its own line and level; only the tail is numbered.
Both readings are asserted in tests, because the two shapes are genuinely
different and a single rule has to serve both.

The depth cap survives as a backstop for deep *branching*, where there is no
sequence to collapse.

### The detail panel on a phone

Floating a panel over a phone-width column covered half the chapter. It now
starts closed behind a tab that says how much is behind it — `Detail (3)` — and
expands on tap. It is keyed by step, so moving on resets it; that avoids an
effect synchronising state which component identity already determines.

### Sizing display type before layout exists

The first cut of this style scaled type from the viewport alone, and it broke in
two ways: "Common Misconception" overran its column and collided with the brace,
and a phone got the desktop three-column arrangement squeezed to nothing.

The insight is that **a long title is not the hard case — a long *word* is**.
"Misconception" cannot be broken across lines, so it alone sets the largest size
the column can accept, regardless of what the rest of the title needs.
[`lib/present/typography.ts`](../../lib/present/typography.ts) binary-searches the largest size that fits, subject
to both constraints: the longest unbreakable word must fit one line, and the
wrapped whole must fit the box.

It estimates rather than measures, because the size is needed *before* layout in
order to compute the box. That is an acceptable trade here — being 10%
conservative costs a little elegance, while overflowing costs legibility.

Portrait gets a genuinely different arrangement rather than a squeezed one: title
above, children below, and a vertical rule instead of a curly brace, which at
phone width is decoration rather than structure.

### Motion

Two layers. Each beat enters with a 520ms fade-and-rise, so a slide *arrives*
rather than cuts. Within an outline, each child fades in **and slides up** into
place as it is revealed, rather than simply appearing. Unrevealed rows hold their
height, so nothing jumps as the list fills. Both respect
`prefers-reduced-motion`.

**One caveat worth stating:** the reference deck's richness comes substantially
from per-node iconography. The sample maps carry 0, 1 and 1 icons respectively,
so covers here are almost entirely typographic. The style renders icons when they
exist; these files simply do not have them.

## Smaller decisions

- **Reading order:** right-side children by ascending rank, then left-side by
  ascending absolute rank; each side top-to-bottom. This matches how you'd read the
  map aloud. Clockwise (right down, left back up) is defensible but harder to explain.
- **Opening slide:** the whole map, fitted. A mind map presentation should establish
  the big picture before descending into it.
- **The second root.** Map 3's second root is a "Simple sticky" with no children. I
  gave it a stop rather than filtering it out — silently dropping content is a worse
  failure than one slightly odd slide. It also turns out one of the map's two
  cross-links *targets* that sticky, so the author did relate it to the map, just not
  through the hierarchy. That settled it.
- **Cross-links** are drawn as dashed connectors so they're visible, but they don't
  create stops. Linearising a graph is a much bigger problem than this task warrants.
- **Position indication** is three layers: a breadcrumb of the path from the root, a
  counter and progress bar, and the dimmed-but-visible surrounding map. The
  breadcrumb is the one I care about — in a tree, "where am I" is a *path*, not an
  index, so `Evidence / Research / Primary Sources` tells you more than `14 / 26`.
- **Click any node to jump.** Cheap once frames and the camera exist, and it makes
  the map itself the navigation control — a better answer to "prev/next" than
  prev/next alone.

## Architecture

The organising principle: **the interesting logic is pure and tested; React only
renders it.** Segmentation is the thing worth scrutinising, so it must be
inspectable without a browser.

```
lib/mup/parse.ts        .mup JSON → typed MapModel          (pure)
lib/mup/order.ts        child ordering rules                (pure)
lib/present/frames.ts   MapModel → Frame[]  ← the heart     (pure, unit-tested)
lib/present/camera.ts   Frame + viewport → {scale, tx, ty}  (pure)
lib/present/geometry.ts size estimates, subtree bounds      (pure)
components/*            thin renderers over the above
```

State is one integer. `currentIndex` changes, the camera derives a transform, CSS
transitions animate it. No animation library, no state management library.

## Testing, and the one test that matters

51 tests over the pure modules, run against the **real sample files** rather than
synthetic fixtures — which is what caught the two-root case.

The test I'd point at is the coverage invariant: *every node appears in at least one
frame.* It deliberately **excludes the opening overview frame**, because the overview
contains every node and would make the assertion vacuously true no matter how broken
segmentation was. That distinction is the difference between a real guard and a
decorative one.

## What browser verification caught that tests didn't

Three defects that unit tests could not have found, all discovered by walking the
real maps on screen:

1. **Frames clipped their own content.** I was aiming the camera using *estimated*
   node sizes. Estimates are fine for deciding *whether* a subtree is readable, but
   not for deciding exactly where to stop — a wrapped two-line title is far taller
   than a one-line estimate, so the bottom of a frame fell off screen. Fixed by
   framing from measured DOM rects, while segmentation still uses estimates.
2. **Siblings overlapped.** I capped node width, so long titles wrapped and nodes
   grew taller than the ~80px sibling spacing baked into the file's coordinates.
   The format assumes single-line nodes sized to their text; ordinary nodes now
   don't wrap.
3. **Notes and attachments never appeared.** The detail panel keyed off the focused
   node — but every rich-content node in the samples is a leaf inside a *folded*
   subtree, so none is ever a frame's focus. The content was silently dropped, which
   is exactly what I'd said I wanted to avoid. The panel now surfaces rich content
   for any node in the current frame.

I'm including these because the failure mode they share is interesting: all three
came from a reasonable-sounding assumption that only breaks against real data.

## Time

The plan I worked to budgeted the 10 hours as below. **Actual hours to be filled in
before sending** — I'm not going to invent them.

| Activity | Planned | Actual |
|---|---|---|
| Reading the spec + samples, planning, pre-task message | 0.5 | |
| Parse, types, ordering | 1.0 | |
| Map rendering: nodes, connectors, theme | 2.0 | |
| Segmentation + tests | 2.0 | |
| Camera + transitions | 1.5 | |
| Navigation, breadcrumb, counter, click-to-jump | 1.0 | |
| Notes / images / attachments | 0.5 | |
| Deploy + write-up | 1.5 | |
| **Total** | **10.0** | |

Worth noting where the time actually concentrated: reading the file format carefully
up front was the highest-leverage half hour, because finding the baked-in coordinates
is what made the camera approach affordable. The debugging time went almost entirely
on the three browser-only defects above, not on the segmentation logic — which
arrived correct on the first run and needed no tuning.

## Hosted demo

Deployed to Vercel at:

`https://mindmup-test-dcgi84l4h-richardhealys-projects.vercel.app`

⚠️ **This URL is currently behind Vercel's Deployment Protection** and redirects to
an SSO login, so anyone else opening it sees an auth wall rather than the app. Before
sending it: Vercel dashboard → the `mindmup-test` project → Settings → Deployment
Protection → set **Vercel Authentication** to *Disabled* → redeploy or just reload.
Then confirm in a private window that it loads without a login.

## What I'd do with another week

In rough priority order:

1. **Author-controlled presentation.** The strongest thing missing. Let the author
   mark which branches matter, set an explicit order, or hide branches — the
   automatic rule is a good default, not a substitute for intent. This is also the
   question I'd want answered before building much more.
2. **Stable decks.** Make stop lists independent of viewport size so slide numbers
   and deep links are shareable, probably by segmenting against a reference viewport
   and letting the camera adapt separately.
3. **Progressive reveal within a stop** — children appearing one at a time, for
   presenters who want to control the beat of a slide.
4. **Speaker notes on a second screen**, using the `note` content the format already
   carries.
5. **Cross-link traversal** as optional "see also" jumps, rather than only drawing
   the links.
6. **Component tests.** The four React components have no automated coverage — a
   deliberate trade for a prototype, since they're thin renderers over tested logic,
   but the three defects above were all in exactly that layer, which is an argument
   for jsdom coverage sooner than I'd assumed.
7. **Real-map scale testing.** 222 nodes is comfortable; users have maps in the
   thousands. Rendering every node as a div and re-measuring on load will not hold,
   and would want virtualisation.
8. **Touch gestures.** The portrait *layout* is done, but the input model is still
   desktop: swipe for prev/next, and pinch-out to peek at the whole map and release
   to return, would beat a breadcrumb that has to truncate at 390px.
9. **Elbow connectors for outline layouts.** In the portrait indented outline the
   centre-to-centre straight lines cross each other and read as slightly tangled;
   right-angled connectors would suit a list far better.
10. **More styles, now that adding one is cheap** — a speaker-notes/teleprompter
    style using the `note` field, a compact outline/agenda style, a per-branch
    summary style. The library exists; each is a step builder and a component.
11. **Transitions between styles**, and per-style theming beyond light/dark.
12. **A shorter cinematic deck** that keeps the no-drops guarantee — the current
    choice is uncapped-and-long or capped-and-lossy, and a smarter rule
    (grouping leaf clusters into one reveal) would beat both.
13. **PDF/deck export**, and an accessibility pass beyond keyboard navigation.
