# Draft: "Before You Begin" message

> Draft for review. Trim freely — it is currently on the long side of "a few paragraphs."

---

Thanks for the task — here's where my head is before I start.

**How I understand it.** The goal is to let someone present a mind map to an audience without rebuilding it as a deck: a linear, navigable path through the map with previous/next and a clear sense of position. The interesting part isn't the navigation controls, it's deciding *what a slide is*. A mind map has no inherent linear order, so any Present Mode has to invent one, and the quality of that invented order is the feature.

**What I found in the sample files, since it shapes my approach.** Every node carries absolute `[x, y]` coordinates, so the layout is already computed and baked into the file — I don't need a layout engine to draw the real map. Child order lives in the numeric object keys, with negative ranks meaning the left side. And the Critical Thinking map has two roots (the second is a detached sticky note), depth 10 against the Productivity map's depth 2, plus cross-links, an embedded image, a note, and a file attachment.

**The approach I'm leaning toward.** Rather than converting the map into abstract text slides, I want to keep the real map on screen and treat each slide as a *camera position* — zoom and pan to frame one part of the map, dim the rest, animate between stops. It preserves the spatial relationships that are the reason the content is a mind map in the first place, and because the coordinates are already in the file it's no more expensive than the alternative. Position gets communicated three ways: a breadcrumb of the path from the root (in a tree, "where am I" is a path, not an index), a counter and progress bar, and the visible surrounding map.

For breaking the map into slides, I'd like to avoid a fixed depth rule — the samples range from depth 2 to depth 10, so any cap that suits one map misbehaves on another. Instead I'll frame as much of a subtree as stays *readable* at the viewport size, and only split into further stops when a subtree is too large to read. That way slide count is bounded by legibility rather than by how deeply the author happened to nest things, and it needs no per-map tuning.

**Questions, in rough priority order.** (1) Is this aimed at a live presenter driving it in front of an audience, or a self-guided viewer clicking through on their own? It changes what I optimise. (2) Should Present Mode eventually respect *author intent* — a way to mark which branches matter or set an order — or is fully automatic the goal? I'm building automatic, but I'd design differently if authoring is coming. (3) Should the presentation honour the map's own theme and colours, or adopt a distinct presentation aesthetic? I'm assuming it should look like the map. (4) Anything you already know is contentious internally that I should steer around?

**Assumptions I'm making.** Standalone prototype rather than an integration into the existing MindMup codebase. Desktop only. Only the structures in the three samples need support. The detached sticky note in the third map is content, so it gets its own stop rather than being silently dropped — I'd rather show something slightly odd than quietly lose a node.

**What I'm intentionally leaving out.** Editing, authoring or reordering of slides, PDF export, a presenter-notes second screen, mobile layout, cross-link traversal (I'll draw the links but not walk them — linearising a graph is a much bigger problem), a general theme engine beyond what the samples use, and accessibility work past keyboard navigation.

**Time plan, roughly, against the 10 hours.** Half an hour on this and planning. An hour on parsing and types. Two hours rendering the map. Two hours on the slide-segmentation logic and its tests — that's the part I most want to get right, so it'll be pure and unit-tested against all three maps. An hour and a half on the camera and transitions. An hour on navigation and the position indicators. Half an hour on notes, images, and attachments. An hour and a half on deploying and writing up the decisions.

Happy to adjust any of this before I start — particularly the slide-segmentation rule, since it's the decision everything else hangs off.
