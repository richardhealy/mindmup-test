# Four problems, and what fixed them

Every "before" image here is real. Each was captured from the commit immediately
*before* its fix, checked out into a git worktree and driven by
[`scripts/shots.mjs`](../scripts/shots.mjs) — none is mocked up or reconstructed. Regenerate with:

```bash
npx next dev -p 4311 &
node scripts/shots.mjs --base http://localhost:4311
```

What the four have in common is that **none of them could have been caught by a
test.** Every one is a reasonable rule producing an unreasonable picture, and the
only way to see that is to look.

---

## 1. A branch overview nobody could present

**Before** — `63aad89`, stop 2 of 26. This is the most important slide in the
deck: "here are the fourteen things this course covers." Fourteen labels, set at
about 3px, scattered across the full extent of the map.

![Branch overview before compaction: fourteen tiny labels spread across the whole map](images/spread-before.png)

**Why.** The camera was doing its job perfectly. The problem was the geometry it
was given: in the baked-in coordinates, siblings are spread apart because *their
subtrees* need the room, not because the parent-child relationship does. That
frame spans **816 × 4056px** for fifteen nodes, which fits a 1440 × 900 viewport
at scale 0.18.

**The fix wasn't in the camera.** These frames are re-laid-out — children stacked
in a column beside the focus — keeping each child's side and visit order and
discarding only the distances, which carry no meaning at this zoom. Height
collapses 6.9×; the same frame now fits at scale 1.31.

**After** — the same stop, same map, same viewport.

![The same overview after compaction: root centred with all fourteen branches legible](images/spread-after.png)

---

## 2. Legible, but still a wall

**Before** — `a0c8a8a`, stop 13 of 35. Everything here is perfectly readable at
14.5px, which is exactly why the rule accepted it: 21 nodes across four levels,
folded into a single beat.

![Cognitive Biases before density limits: 21 nodes across four levels on one slide](images/wall-before.png)

**Why.** The segmentation rule asked one question — *can you read it?* — and that
is not the same question as *can you present it?* An audience cannot follow 21
nodes at once, and a presenter has nothing to say about them as a unit.

**Both obvious fixes are wrong alone.** Capping nodes shatters the SaaS map from
11 stops into 32, because a parent with thirteen leaf children is *one* idea — a
list — not thirteen. Capping levels at two takes this map to 104 stops with a
median of two nodes each. A slide is too much when it is **both** deep and large,
so both limits apply together: ≤3 levels and ≤14 nodes.

**After** — one clean beat: "here are the eight cognitive biases." Each bias then
gets its own stop, and the repeated scaffolding sits in the panel beside it.

![Cognitive Biases after: nine nodes, with scaffolding moved to a supporting-detail panel](images/wall-after.png)

Cost: map 3 goes from 35 stops to 58. The other two maps are untouched.

---

## 3. Display type that outgrew its box

**Before** — `84a98aa`, stop 31 of 336. "Misconception" runs straight through the
brace and collides with the child text.

![Cinematic slide before typography fitting: the title overruns the brace](images/type-before.png)

**Why.** The type scale was derived from the viewport alone and ignored the text.
And the hard case is not a long *title* — it is a long **word**. "Misconception"
cannot be broken across lines, so it alone sets the largest size the column can
accept.

**The fix** binary-searches the largest size that fits under both constraints: the
longest unbreakable word on one line, and the wrapped whole inside the box. It
estimates rather than measures, because the size is needed *before* layout in
order to compute the box — a deliberate trade, since being 10% conservative costs
a little elegance while overflowing costs legibility.

**After** — same slide, title sized to its column.

![The same slide after: title fitted, brace and child text clear](images/type-after.png)

---

## 4. Ten levels of indent, walking off the screen

**Before** — `6ef5bec`, chapter 10 of 15 at phone width. "Analyze Results" and
"Draw Conclusions" have wrapped and are running out of room; two more levels and
they would leave the screen entirely.

![Scientific Method chapter before: ten levels of compounding indent](images/indent-before.png)

**Why.** Capping the indent would have hidden the symptom. The real finding was
in the shape of the data — **every node in that branch has exactly one child**:

```
Scientific Method → Observation → Notice a Pattern → Ask a Question →
Research Existing Knowledge → …
```

That is not a hierarchy. It is an author describing a **process**, drawn as a
chain because a mind map has no other way to say "these happen in order". There
are ten such chains in this map.

**The fix** renders runs of single-child nodes as a numbered sequence rather than
as nesting. With one correction that only came from looking at the result: the
**head** of a run is a heading, not step one. Flattening the whole run numbered
"Climate Change" as a peer of "Evidence Review", when it is a subject followed by
a procedure applied to it.

**After** — the process reads as a process, and the branching part below it nests
with a capped indent.

![The same chapter after: the chain numbered as a sequence, branching part nested](images/indent-after.png)

---

## What this pattern says about the approach

| Problem | The rule that produced it | What it was missing |
|---|---|---|
| Marooned overview | fit the frame to the viewport | the geometry was meaningless at that zoom |
| 21-node wall | fold if readable | readable ≠ presentable |
| Overrun title | scale type to the viewport | an unbreakable word sets the ceiling |
| Runaway indent | indent by depth | a chain is a sequence, not a hierarchy |

Each rule was defensible when written and wrong against real data. That is why
every task in this build ended by looking at the result rather than at a green
test run — and why the tests that *did* earn their keep were invariants
("every node appears in at least one frame") rather than assertions about output.
