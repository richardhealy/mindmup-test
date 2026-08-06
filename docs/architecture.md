# Architecture

Three diagrams: how the system is put together, how a `.mup` file becomes a
presentation, and how the work actually proceeded.

The Mermaid blocks below are the version-controlled source, so a diagram can
never drift from the repo without the diff showing it. The first two also exist
as a Lucid document, which is what the Word deliverable prints:
[MindMup Present Mode: architecture and pipeline](https://lucid.app/lucidchart/b0ca75db-b8ca-440c-861f-34dfe29e9bfa/view)
(pages: Architecture, Pipeline). Edit whichever you prefer, but if you change one,
change the other.

---

## 1. System architecture

The organising principle is that **the interesting logic is pure and tested, and
React only renders it**. Everything in `lib/` is a function over data — no DOM, no
React — which is why 170 tests can cover the parts that matter without a browser.

```mermaid
flowchart TB
  subgraph data["Data"]
    MUP["maps/*.json<br/>three .mup samples, imported at build time"]
  end

  subgraph core["lib/mup — reading the format"]
    PARSE["parse.ts<br/>.mup → typed MapModel"]
    ORDER["order.ts<br/>child order from numeric ranks"]
    TYPES["types.ts<br/>MapModel, MapNode, Rect"]
  end

  subgraph present["lib/present — deciding what a slide is"]
    TEMPLATE["template.ts<br/>detect + prune scaffolding"]
    FRAMES["frames.ts<br/>segmentation: the heart"]
    GEOMETRY["geometry.ts<br/>sizes, subtree bounds"]
    CAMERA["camera.ts<br/>bounds + viewport → transform"]
    COMPACT["compact.ts<br/>re-layout: column, vertical, outline"]
    OUTLINE["outline.ts<br/>tree → rows, chains as sequences"]
    TYPO["typography.ts<br/>fit display type to a box"]
    STYLE["style.ts<br/>the PresentationStyle contract"]
  end

  subgraph styles["lib/present/styles — the library"]
    S1["map-camera"]
    S2["chapters"]
    S3["cinematic"]
    REG["index.ts<br/>STYLES registry"]
  end

  subgraph shell["components — rendering only"]
    EXPLORER["MapExplorer<br/>pan / zoom canvas"]
    PRESENTER["Presenter<br/>index, keys, chrome"]
    STAGES["stages/*<br/>one per style"]
    CANVAS["MapCanvas<br/>nodes + connectors"]
    CHROME["Chrome · DetailPanel · PresentMenu"]
  end

  APP["app/page.tsx<br/>picker → explorer → presentation"]

  MUP --> PARSE
  ORDER --> PARSE
  TYPES -.-> PARSE
  PARSE --> APP
  APP --> TEMPLATE
  TEMPLATE --> APP

  APP --> EXPLORER
  APP --> PRESENTER
  EXPLORER --> CANVAS
  EXPLORER --> CHROME
  PRESENTER --> STAGES
  PRESENTER --> CHROME
  STAGES --> CANVAS

  REG --> S1 & S2 & S3
  PRESENTER -.->|"buildSteps + Stage"| REG
  S1 --> FRAMES
  S2 --> OUTLINE
  S3 --> TYPO
  FRAMES --> GEOMETRY & CAMERA
  STAGES --> COMPACT & CAMERA
  STYLE -.->|"contract"| REG
```

**Why the boundaries fall there.** `Presenter` knows only that a style produces
*steps* and draws them; it has no idea maps have coordinates. That is what let a
third style — `chapters`, a scrolling document rather than a fitted slide — be
added with a step builder, a component, and one line in the registry.

---

## 2. How a map becomes a presentation

Each stage answers one question, and each one had to be corrected once the real
maps were on screen. The annotations are the corrections.

```mermaid
flowchart TB
  A[".mup JSON<br/>222 nodes, depth 10, two roots"]
  B["parse<br/>numeric keys → ordered children<br/>negative rank = left side"]
  C{"simplify?<br/>does a title recur far above chance<br/>and head a shallow subtree?"}
  D["prune<br/>107 of 222 nodes lifted out<br/>as supporting detail"]
  E["segment — what is one slide?<br/>fold a subtree if it is readable<br/>and ≤3 levels and ≤14 nodes"]
  F{"fits?"}
  G["subtree stop<br/>show it whole"]
  H["shallow stop<br/>node + children,<br/>then recurse into each child"]
  I["lay out — the baked coordinates<br/>spread siblings by subtree size,<br/>so a branch overview is mostly empty space"]
  J["re-layout<br/>landscape: column beside the focus<br/>portrait: stack below<br/>deep: indented outline"]
  K["aim the camera<br/>fit bounds from measured DOM rects,<br/>not estimates"]
  L["render<br/>Stage + MapCanvas<br/>one interpolation drives nodes and connectors"]

  A --> B --> C
  C -->|yes| D --> E
  C -->|no| E
  E --> F
  F -->|yes| G --> I
  F -->|no| H --> I
  H -.->|"per child"| E
  I --> J --> K --> L

  N1["Fixed by measuring: estimates under-read<br/>wrapped titles, so frames clipped themselves"]
  N2["Fixed by re-layout: the root frame was<br/>816×4056px — scale 0.18, ~3.5px text"]
  N3["Fixed by adding a size+depth limit:<br/>21 legible nodes is still a wall"]

  N1 -.- K
  N2 -.- J
  N3 -.- E
```

### The rule that carries the most weight

Segmentation is the part everything else hangs off, and it went through three
versions. Each was wrong in a way only the real data revealed:

| Version | Rule | What broke |
|---|---|---|
| 1 | one slide per node | 222 slides on map 3 |
| 2 | fold if **readable** at viewport size | 21 nodes across 4 levels folded into one slide — legible, unpresentable |
| 3 | fold if readable **and** ≤3 levels **and** ≤14 nodes | works; costs map 3 twenty-three extra stops |

Capping either dimension alone fails: capping *nodes* shatters the SaaS map from
11 stops to 32 (a parent with thirteen leaf children is one idea, a list);
capping *levels* takes map 3 to 104 stops with a median of two nodes each.

---

## 3. The process

```mermaid
flowchart TB
  R["Read the format first<br/>found absolute [x,y] on every node,<br/>order in numeric keys, two roots"]
  BR["Brainstorm<br/>three approaches, one recommendation"]
  SP["Spec<br/>docs/superpowers/specs/"]
  PL["Plan<br/>12 tasks, real code in each step"]
  TDD["TDD the pure core<br/>test → fail → implement → pass → commit"]
  UI["Build the shell"]
  VER["Verify in a browser"]
  FIX["Fix what only the screen shows"]
  FB["Real feedback<br/>screenshots of things that looked wrong"]
  ABS["Abstraction under pressure<br/>second style forced the interface"]
  Q["Quality pass<br/>Biome, a11y fixes, jsdom tests,<br/>extract shared components"]
  DEP["Deploy"]

  R --> BR --> SP --> PL --> TDD --> UI --> VER
  VER --> FIX --> FB
  FB -->|"new requirement"| ABS
  FB -->|"defect"| FIX
  ABS --> TDD
  FIX --> VER
  FB --> Q --> DEP
```

### What the process actually produced

The highest-leverage half hour was reading the three `.mup` files before
designing anything. Finding that **every node already carries absolute
coordinates** is what made "each slide is a camera move over the real map"
affordable rather than expensive — the layout engine that approach would normally
need was already in the file.

Two things recurred often enough to be worth naming.

**Tests caught design errors, not just bugs.** The invariant "every node appears
in at least one frame" — written to exclude the overview frame, which would have
made it vacuous — caught a cinematic depth cap that silently dropped 39 nodes. It
was a wrong *assumption* (that a capped node still surfaces in an ancestor's
outline), not a typo.

**The browser caught what tests structurally could not.** (Four of these are
documented with before/after screenshots in [issues.md](issues.md).) Frames clipping
themselves, siblings overlapping, notes never appearing, ten levels of indent
running off the screen, the dot grid crawling while zooming. All of these came
from reasonable assumptions that only break against real data at real sizes,
which is why every task ended by looking at it rather than at a green test run.

| Phase | Evidence it produced |
|---|---|
| Read the format | absolute coordinates → camera approach is cheap |
| TDD the core | 170 tests; segmentation correct on first run |
| Browser verification | 3 defects in one pass that tests could not reach |
| Second style | proved the abstraction; switch preserves node, not index |
| Counting the data | half of map 3 is a repeated template, not content |
