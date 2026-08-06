/**
 * Builds the Word deliverable: docs/MindMup-Present-Mode.docx
 *
 * Run with: node scripts/build-docx.mjs
 */
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import {
  AlignmentType,
  BorderStyle,
  Document,
  HeadingLevel,
  ImageRun,
  LevelFormat,
  Packer,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from 'docx'

const INK = '2C2E33'
const SOFT = '6B6E76'
const RULE = 'D8D9DE'
const BAND = 'F4F4F5'
const ACCENT = '8A5A12'

const PAGE = { width: 12240, height: 15840 } // US Letter, DXA
const CONTENT_DXA = 12240 - 1440 * 2
const CONTENT_PX = 624 // 6.5in at 96dpi
/*
 * Leave a little under the 9in text height so a figure plus its caption still
 * clears the bottom margin. A portrait diagram hits this limit before it hits
 * the width one, and Word will happily run an oversized image off the page.
 */
const MAX_H_PX = 800

/**
 * Reads a PNG's pixel dimensions out of its IHDR chunk, which always sits at a
 * fixed offset. Callers used to pass width and height by hand, which silently
 * distorted the figure whenever an image was regenerated at a different size —
 * and these get regenerated often, both from Mermaid and from Lucid.
 */
const pngSize = (file) => {
  const buf = readFileSync(`docs/images/${file}`)
  return { w: buf.readUInt32BE(16), h: buf.readUInt32BE(20) }
}

/*
 * The commit count and branch name are read from git, not typed in. They were
 * typed in once and went stale within a day: the document claimed 46 commits on
 * a feat/present-mode branch that had since been merged and deleted.
 */
const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim()
const gitCount = git('rev-list', '--count', 'HEAD')
const gitBranch = git('rev-parse', '--abbrev-ref', 'HEAD')

const img = (file, width, height, caption) => {
  const out = [
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 160, after: 60 },
      children: [
        new ImageRun({
          type: 'png',
          data: readFileSync(`docs/images/${file}`),
          transformation: { width, height },
        }),
      ],
    }),
  ]
  if (caption) {
    out.push(
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { after: 240 },
        children: [new TextRun({ text: caption, size: 17, italics: true, color: SOFT })],
      }),
    )
  }
  return out
}

/**
 * Fits an image to the content width, or to the page height if that comes
 * first, preserving its aspect ratio either way.
 */
const wide = (file, caption) => {
  const { w, h } = pngSize(file)
  const scale = Math.min(CONTENT_PX / w, MAX_H_PX / h)
  return img(file, Math.round(w * scale), Math.round(h * scale), caption)
}

const p = (text, opts = {}) =>
  new Paragraph({
    spacing: { after: opts.after ?? 140, line: 300 },
    children: [new TextRun({ text, size: 21, color: INK, ...opts.run })],
  })

/** A paragraph mixing plain and bold runs: rich('plain ', ['bold'], ' more'). */
const rich = (...parts) =>
  new Paragraph({
    spacing: { after: 140, line: 300 },
    children: parts.map((part) =>
      Array.isArray(part)
        ? new TextRun({ text: part[0], size: 21, color: INK, bold: true })
        : new TextRun({ text: part, size: 21, color: INK }),
    ),
  })

const h1 = (text) =>
  new Paragraph({
    heading: HeadingLevel.HEADING_1,
    spacing: { before: 380, after: 160 },
    border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: RULE, space: 6 } },
    children: [new TextRun({ text, size: 30, bold: true, color: INK })],
  })

const h2 = (text) =>
  new Paragraph({
    heading: HeadingLevel.HEADING_2,
    spacing: { before: 260, after: 110 },
    children: [new TextRun({ text, size: 24, bold: true, color: INK })],
  })

const bullets = (items) =>
  items.map(
    (text) =>
      new Paragraph({
        numbering: { reference: 'dots', level: 0 },
        spacing: { after: 90, line: 290 },
        children: [new TextRun({ text, size: 21, color: INK })],
      }),
  )

const table = (headers, rows, widths) => {
  const cell = (text, { bold = false, head = false, width }) =>
    new TableCell({
      width: { size: width, type: WidthType.DXA },
      shading: head ? { type: ShadingType.CLEAR, fill: BAND } : undefined,
      margins: { top: 90, bottom: 90, left: 130, right: 130 },
      children: [
        new Paragraph({
          spacing: { after: 0, line: 280 },
          children: [
            new TextRun({ text, size: 19, bold: bold || head, color: head ? INK : INK }),
          ],
        }),
      ],
    })

  return new Table({
    columnWidths: widths,
    width: { size: CONTENT_DXA, type: WidthType.DXA },
    borders: {
      top: { style: BorderStyle.SINGLE, size: 4, color: RULE },
      bottom: { style: BorderStyle.SINGLE, size: 4, color: RULE },
      left: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
      right: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
      insideHorizontal: { style: BorderStyle.SINGLE, size: 2, color: RULE },
      insideVertical: { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' },
    },
    rows: [
      new TableRow({
        tableHeader: true,
        children: headers.map((t, i) => cell(t, { head: true, width: widths[i] })),
      }),
      ...rows.map(
        (r) =>
          new TableRow({
            children: r.map((t, i) => cell(t, { width: widths[i], bold: i === 0 })),
          }),
      ),
    ],
  })
}

const children = []

// ---------------------------------------------------------------- title block
children.push(
  new Paragraph({
    spacing: { after: 40 },
    children: [
      new TextRun({
        text: 'MINDMUP TRIAL TASK',
        size: 17,
        bold: true,
        color: ACCENT,
        characterSpacing: 40,
      }),
    ],
  }),
  new Paragraph({
    spacing: { after: 120 },
    children: [new TextRun({ text: 'Present Mode', size: 52, bold: true, color: INK })],
  }),
  new Paragraph({
    spacing: { after: 200 },
    border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: RULE, space: 8 } },
    children: [
      new TextRun({
        text: 'A prototype that presents a mind map as a slide-style presentation, and what I learned building it.',
        size: 23,
        color: SOFT,
      }),
    ],
  }),
  rich(['Live demo   '], 'https://mindmup-test.vercel.app'),
  rich(['Source   '], `Git repository, ${gitCount} commits on the ${gitBranch} branch`),
  rich(['Verify   '], 'npm install, then npm test for 170 tests, or npm run dev'),
  new Paragraph({ spacing: { after: 200 }, children: [] }),
)

// ------------------------------------------------------------------- 1. built
children.push(h1('What I built'))
children.push(
  p(
    'Open a map and you get the map: drag to pan, scroll to zoom, click a node to centre it. Press Present and you pick how you want it presented. Three styles ship, and they sit at deliberately different altitudes, so the same 222-node map is 34 steps, or 16, or 157 depending on what you are doing with it.',
  ),
  p(
    'Presenting is an action you take from a map rather than a mode you commit to at the front door. That ordering matters. You look at the thing first, then decide how to show it.',
  ),
)

children.push(
  table(
    ['Style', 'What it does', 'Steps'],
    [
      [
        'Guided map',
        'The real map stays on screen. Each step is a camera move over it, so the audience watches you walk the map.',
        '34',
      ],
      [
        'Chapters',
        'One stop per top-level branch, each as a readable outline. A large map becomes a short deck.',
        '16',
      ],
      [
        'Cinematic',
        'One idea at a time on black. A branch is introduced, then its points appear one press at a time.',
        '157',
      ],
    ],
    [1900, 6660, 800],
  ),
)
children.push(
  p(
    'Counts are for the Critical Thinking map with repeated detail simplified. More on that below.',
    { after: 200, run: { size: 19, color: SOFT, italics: true } },
  ),
)

// --------------------------------------------------------------- 2. the format
children.push(h1('The format decided the approach'))
children.push(
  p(
    'Before designing anything I read the three .mup files properly. That half hour paid for itself several times over, because of one thing:',
  ),
  rich(
    ['Every node already carries absolute x and y coordinates. '],
    'MindMup bakes the computed layout into the file. So rendering the real map needs no layout engine at all. You position a div per node and draw lines between parents and children.',
  ),
  p(
    'That is why a slide here is a camera position over the real map rather than a page of bullets. The approach that preserves what makes the content a mind map, its spatial relationships, turned out to be the cheap one. Usually it goes the other way.',
  ),
  p('Two more findings from the same read, both of which caught me out later:'),
)
children.push(
  ...bullets([
    'Child order lives in the numeric object keys, not an array, and a negative rank means the left side of the map. Reading order is therefore a decision I had to make, not a fact I could look up.',
    'The Critical Thinking map has two roots. Its second root is a detached sticky note. Any code that assumes a single root breaks on the third sample, which mine did until a test caught it.',
  ]),
)

// ------------------------------------------------------------- 3. architecture
children.push(h1('Architecture'))
children.push(
  rich(
    'The organising rule is that ',
    ['the interesting logic is pure and tested, and React only renders it.'],
    ' Everything under lib/ is a function over map data with no DOM and no React, which is why 170 tests cover the parts that matter without a browser.',
  ),
)
children.push(
  ...wide(
    'diagram-architecture.png',
    'Data flows down. Everything in lib/ is pure. components/ only draws.',
  ),
)
children.push(
  p(
    'The boundary that earns its keep is the one around a presentation style. A style owns two things: buildSteps(model), which decides what the beats are, and a Stage component, which decides how a beat is drawn. The presenter keeps only what every style shares, which is the current index, the keyboard and click navigation, and the position chrome. It doesn’t know maps have coordinates.',
  ),
  p(
    'Adding Chapters proved that was drawn in the right place. It is a scrolling document rather than a fitted slide, so it breaks an assumption the first two styles shared, and it needed a step builder, a component, and one line in a registry. Nothing in the presenter changed.',
  ),
)

// ----------------------------------------------------------------- 4. pipeline
children.push(h1('How a map becomes a presentation'))
children.push(
  p(
    'Each stage answers one question. Every one of them needed correcting once real maps were on screen, which is the third column.',
  ),
)
children.push(
  table(
    ['Stage', 'The question it answers', 'What I got wrong first'],
    [
      [
        'Parse',
        'What is actually in this file?',
        'Nothing. Tests against the real samples caught the two-root case early.',
      ],
      [
        'Simplify',
        'Is some of this scaffolding rather than content?',
        'I did not ask this at all until the third map felt twice its real size.',
      ],
      [
        'Segment',
        'What is one slide?',
        'Asked only whether text stayed readable. Readable and presentable turn out to be different questions.',
      ],
      [
        'Re-layout',
        'Does this frame need rearranging to be legible?',
        'Assumed the baked coordinates were always usable. A branch overview spanned 816 by 4056 pixels.',
      ],
      [
        'Camera',
        'Where do I point, and how close?',
        'Aimed using estimated node sizes, so frames clipped their own content.',
      ],
      [
        'Render',
        'How does a beat get drawn?',
        'Animated nodes and connectors separately, so the lines detached from the boxes mid-move.',
      ],
    ],
    [1500, 3300, 4560],
  ),
)

// ---------------------------------------------------------------- 5. decisions
children.push(h1('Implementation decisions'))

children.push(h2('A slide is a camera position, not a text slide'))
children.push(
  p(
    'The obvious build is to walk the tree and emit one slide per node with its children as bullets. I rejected it. That throws away the spatial relationships that are the whole reason this content is a mind map instead of an outline, and it answers the brief while discarding the file’s most useful asset. It would also have produced about 115 slides on the third map before any capping.',
  ),
  p(
    'I also considered a hybrid: composed text slides with a small live minimap in the corner. That is the compromise that costs more than either thing it compromises between, because you build two rendering systems and the result is less striking than the camera.',
  ),
)

children.push(h2('Segmentation is driven by legibility, then by presentability'))
children.push(
  p('This is the part everything else hangs off, and it went through three versions.'),
)
children.push(
  table(
    ['Version', 'The rule', 'What broke'],
    [
      ['1', 'One slide per node.', '222 slides on the third map.'],
      [
        '2',
        'Fold a subtree into one slide if it stays readable when fitted to the viewport.',
        '21 nodes across four levels folded into a single slide. Perfectly legible at 14.5px. Completely unpresentable.',
      ],
      [
        '3',
        'Fold if readable and at most 3 levels deep and at most 14 nodes.',
        'Works. Costs the third map 23 extra stops, and leaves the other two untouched.',
      ],
    ],
    [1000, 4300, 4060],
  ),
)
children.push(
  p(
    'Capping either dimension on its own fails, and the sample maps show exactly why. Cap nodes and the SaaS map shatters from 11 stops into 32, because a parent with thirteen leaf children is one idea, a list, not thirteen ideas. Cap levels at two and the third map becomes 104 stops with a median of two nodes each. A slide is too much when it is both deep and large, so both limits apply together.',
    { after: 200 },
  ),
)

children.push(h2('Half of a large map may not be content'))
children.push(
  p(
    'The most useful thing I did for large maps was not a rendering change. It was counting.',
  ),
  p(
    'The Critical Thinking map presents as 222 ideas. 62% of its nodes carry a title that appears more than once, and four labels account for 107 of them: Example 39 times, Common Misconception 27, Why people believe it 27, Discussion Question 17. Also, 89 of its 107 leaves have a repeated title. So it is not a 222-idea map. It is roughly 115 ideas with a teaching template stamped across them.',
  ),
  p(
    'The SaaS map, by contrast, repeats 7%. This is a shape that course and curriculum maps have, not a universal truth, which is precisely why it has to be detected rather than assumed. Present Mode offers a labelled toggle that lifts the scaffolding off the slides and shows it as supporting detail beside them. The third map drops from 222 nodes to 115, its guided deck from 58 stops to 34, its cinematic deck from 336 to 157. The other two maps come out byte-identical either way.',
  ),
  p(
    'Two things inside that are worth pointing at. The depth test runs per node rather than per title, because every scaffold label in this map has one or two occurrences where the author hung real content underneath. Why people believe it is a leaf 26 times and once has a whole sub-branch below it. My first version disqualified a whole label if any single occurrence looked structural, which threw away 26 genuine scaffold nodes to protect one exception. And the model gets pruned once rather than filtered in five places, so segmentation, geometry, the camera and the canvas all just see a smaller map and none of them has to agree about what is hidden.',
    { after: 200 },
  ),
)

children.push(h2('Position is a path, not a number'))
children.push(
  p(
    'The brief asks for a clear indication of where you are. In a tree, that answer is a path, so Evidence / Research / Primary Sources tells you more than 14 of 26 ever could. Three layers do the work: a breadcrumb of the path from the root, a counter with a progress bar, and the dimmed but still visible surrounding map.',
  ),
  p(
    'The breadcrumb needed rebuilding once I looked at it on a phone, where it read as Deduct... / Commo.... That truncates the answer and keeps the context, which is backwards. Ancestors now give up their width first and collapse to an ellipsis on a narrow screen, so the node you are actually on never gets shortened.',
  ),
)

children.push(h2('Smaller calls, quickly'))
children.push(
  ...bullets([
    'Reading order is right-side children first by ascending rank, then left-side by ascending absolute rank, each side top to bottom. That matches how you would read the map aloud. Clockwise is defensible and harder to explain.',
    'The deck opens on the whole map, fitted. A mind map presentation should establish the big picture before descending into it.',
    'The second root of the third map gets its own stop rather than being filtered out as noise. Silently dropping content is a worse failure than one slightly odd slide. It also turned out that one of that map’s two cross-links points at that sticky, so the author did relate it to the map, just not through the hierarchy.',
    'Cross-links are drawn as dashed connectors but do not create stops. Turning a graph into a line is a much bigger problem than this task warrants.',
    'Click any node to jump to its stop, which makes the map itself the navigation control and is a better answer to Previous and Next than Previous and Next alone.',
    'Segmentation runs against a fixed reference viewport per orientation rather than the live window, so resizing no longer renumbers every slide. Before that, the third map gave 26 stops at 1440 by 900 and 52 at 809 by 851, which would make a shared slide number meaningless.',
  ]),
)

// ------------------------------------------------------------------ 6. defects
children.push(h1('Four problems that only showed up on screen'))
children.push(
  p(
    'Each pair below is real. The before image comes from the commit immediately preceding its fix, checked out into a git worktree and driven by a script in the repo, so none of it is reconstructed. What the four share is that no test could have caught them. Every one is a defensible rule producing an indefensible picture, and the only way to see that is to look.',
  ),
)

children.push(h2('1. A branch overview nobody could present'))
children.push(
  p(
    'This is the most important slide in the deck. Here are the fourteen things this course covers. Fourteen labels, set at about 3 pixels, scattered across the full width of the map.',
  ),
)
children.push(...wide('spread-before.png', 'Before. Stop 2 of 26, commit 63aad89.'))
children.push(
  p(
    'The camera was doing its job just fine. The geometry it was handed was the problem: in the baked coordinates, siblings sit far apart because their subtrees need the room, not because the parent to child relationship needs it. That frame spans 816 by 4056 pixels for fifteen nodes, which fits a 1440 by 900 viewport at scale 0.18.',
  ),
  p(
    'So the fix is not in the camera. These frames get re-laid-out, with children stacked in a column beside the focus, keeping each child’s side and visit order and discarding only the distances, which mean nothing at that zoom. Height collapses by a factor of 6.9 and the same frame now fits at scale 1.31.',
  ),
)
children.push(...wide('spread-after.png', 'After. Same stop, same map, same viewport.'))

children.push(h2('2. Legible, and still a wall'))
children.push(
  p(
    'Everything on this slide is readable at 14.5px, which is exactly why the rule accepted it. 21 nodes across four levels, folded into a single beat.',
  ),
)
children.push(...wide('wall-before.png', 'Before. Stop 13 of 35, commit a0c8a8a.'))
children.push(
  p(
    'An audience cannot follow 21 nodes at once and a presenter has nothing to say about them as a unit. After the size and depth limits, the same branch is one clean beat, here are the eight cognitive biases, and each bias then gets its own stop. The repeated scaffolding sits in the panel to the right.',
  ),
)
children.push(...wide('wall-after.png', 'After. Nine nodes, scaffolding moved aside.'))

children.push(h2('3. Display type that outgrew its box'))
children.push(
  p('Misconception runs straight through the brace and collides with the child text.'),
)
children.push(...wide('type-before.png', 'Before. Stop 31 of 336, commit 84a98aa.'))
children.push(
  p(
    'The type scale came from the viewport and ignored the text. And the hard case is not a long title. It is a long word. Misconception cannot break across lines, so on its own it sets the largest size the column can accept. The fix binary-searches the largest size that fits under both constraints, the longest unbreakable word on one line and the wrapped whole inside the box. It estimates rather than measures, because the size is needed before layout, so it can compute the box, and being 10% conservative costs a little elegance while overflowing costs legibility.',
  ),
)
children.push(...wide('type-after.png', 'After. Title sized to its column.'))

children.push(h2('4. Ten levels of indent, walking off the screen'))
children.push(
  p(
    'Analyze Results and Draw Conclusions have wrapped and are running out of room. Two more levels and they leave the screen.',
  ),
)
children.push(
  new Paragraph({
    alignment: AlignmentType.CENTER,
    spacing: { before: 160, after: 60 },
    children: [
      new ImageRun({
        type: 'png',
        data: readFileSync('docs/images/indent-before.png'),
        transformation: { width: 191, height: 400 },
      }),
      new ImageRun({
        type: 'png',
        data: readFileSync('docs/images/indent-after.png'),
        transformation: { width: 191, height: 400 },
      }),
    ],
  }),
  new Paragraph({
    alignment: AlignmentType.CENTER,
    spacing: { after: 200 },
    children: [
      new TextRun({
        text: 'Before, at commit 6ef5bec, and after. Chapter 10 of 15 at phone width.',
        size: 17,
        italics: true,
        color: SOFT,
      }),
    ],
  }),
)
children.push(
  p(
    'Capping the indent would’ve hidden the symptom. The real finding was in the shape of the data: every node in that branch has exactly one child. Scientific Method, then Observation, then Notice a Pattern, then Ask a Question, and on down. That isn’t a hierarchy. It is somebody describing a process, drawn as a chain because a mind map has no other way to say these happen in order. There are ten such chains in that map.',
  ),
  p(
    'Runs of single-child nodes now render as a numbered sequence instead of as nesting. With one correction that came only from looking at the result: the head of a run is a heading, not step one. Flattening the whole run numbered Climate Change as a peer of Evidence Review, when it is a subject followed by a procedure applied to it.',
  ),
)

// ---------------------------------------------------------- 7. what the brief asked
children.push(h1('Against the brief'))
children.push(
  table(
    ['The brief asked for', 'Where it is'],
    [
      [
        'Presents the map as a slide-style presentation',
        'Three styles. Guided map keeps the real map on screen, while Chapters and Cinematic compose slides.',
      ],
      [
        'Reasonable decisions about flow',
        'Opens on the whole map, then depth-first through each branch in reading order. Segmentation by legibility and presentability.',
      ],
      [
        'Previous and Next navigation',
        'Buttons, plus arrow keys, space, page keys, Home and End. Click any node to jump to its stop.',
      ],
      [
        'Clearly indicates where the user is',
        'Breadcrumb path, counter, progress bar, and the dimmed surrounding map.',
      ],
      [
        'Works across all three maps',
        '30, 101 and 222 nodes, at depths 2, 4 and 10, with one root and two. All three run through every suite.',
      ],
      [
        'Challenge the requirements',
        'Two challenges. Position is shown as a path rather than a number. And the map itself works as navigation, so clicking a node jumps to its stop.',
      ],
    ],
    [4000, 5560],
  ),
)

// ------------------------------------------------------- 8. assumptions / omissions
children.push(h1('Assumptions, and what I left out'))
children.push(
  p(
    'Assumed: a standalone prototype rather than an integration into the existing MindMup codebase. Only the structures present in the three samples need supporting. Desktop first, with phone layouts added later once the third map made it obvious they were needed.',
  ),
  p('Deliberately left out:'),
)
children.push(
  ...bullets([
    'Editing anything. This reads maps, it does not write them.',
    'Author control over slide order or emphasis. The automatic rule is a good default and no substitute for intent, which is the first thing I would build next.',
    'PDF or deck export, and a presenter-notes second screen.',
    'Cross-link traversal. The links are drawn but they do not create stops.',
    'A general theme engine. Only the theme values the three samples actually use are read.',
    'Accessibility beyond keyboard navigation and one tree-navigation pass over the canvas.',
  ]),
)
children.push(
  p(
    'One trade I want to name rather than bury: the four React components have thin automated coverage compared with lib/. The step builders carry the logic and are tested hard. The components get a jsdom suite over the canvas, plus my eyes in a browser. For a ten-hour prototype whose components are mostly renderers over tested functions, I would make that trade again. It is worth saying out loud that all four defects in the section above lived in exactly that layer.',
    { after: 200 },
  ),
)

// --------------------------------------------------------------------- 9. time
children.push(h1('Where the time went'))
children.push(
  p(
    'Planned against the ten-hour limit, with the actual column left for you to read across. The shape of it: reading the file format first bought me more than any other half hour of the exercise, and the debugging did not go on segmentation, which arrived correct on its first run, but on the four browser-only defects above.',
  ),
)
children.push(
  table(
    ['Activity', 'Planned', 'Actual'],
    [
      ['Reading the samples, planning, pre-task message', '0.5', ''],
      ['Parsing, types, ordering', '1.0', ''],
      ['Map rendering: nodes, connectors, theme', '2.0', ''],
      ['Segmentation and its tests', '2.0', ''],
      ['Camera and transitions', '1.5', ''],
      ['Navigation, breadcrumb, counter, click-to-jump', '1.0', ''],
      ['Notes, images, attachments', '0.5', ''],
      ['Deploy and write-up', '1.5', ''],
      ['Total', '10.0', ''],
    ],
    [6360, 1600, 1600],
  ),
)
children.push(
  p(
    'Work after that first ten hours went on things you asked for as we went: two more presentation styles, the style abstraction underneath them, scaffolding detection, phone layouts, the map explorer, and a quality pass with a formatter, a linter and accessibility fixes.',
    { after: 200 },
  ),
)

// ------------------------------------------------------------- 10. another week
children.push(h1('With another week'))
children.push(p('In the order I would actually do them.'))
children.push(
  ...bullets([
    'Author-controlled presentation. Let somebody mark which branches matter, set an order, or hide a branch. Every automatic rule in here is a default standing in for intent, and this is the thing I would want your product answer on before building much more.',
    'Chapters and skip navigation across the whole deck. Simplification roughly halves the third map, but 34 stops still walks linearly. Jumping branch to branch would make it navigable rather than merely shorter.',
    'Elbow connectors for the outline layouts. In the portrait outline the straight centre-to-centre lines cross each other and read as tangled.',
    'Progressive reveal inside a guided-map stop, so a presenter controls the beat of a slide the way Cinematic already allows.',
    'Speaker notes on a second screen, using the note field the format already carries.',
    'Component tests with jsdom across all four components rather than the canvas alone. All four defects above lived in that layer, which is a better argument for covering it than I gave it credit for at the time.',
    'Real scale. 222 nodes is comfortable. People have maps in the thousands. Rendering every node as a div and measuring them all on load will not hold, and that wants virtualisation.',
    'Touch gestures, PDF export, and an accessibility pass with a screen reader rather than by inspection.',
  ]),
)

// ------------------------------------------------------------------- 11. closing
children.push(h1('One thing I would want you to take from this'))
children.push(
  p(
    'Every rule in this prototype was defensible when I wrote it and wrong against real data. Fit the frame to the viewport. Fold a subtree if it is readable. Scale type to the viewport. Indent by depth. All four are sensible, and all four produced pictures you wouldn’t show anybody.',
  ),
  p(
    'So the tests that earned their keep were invariants rather than assertions about output. The one I would point at is every node appears in at least one frame, written to exclude the opening overview because the overview contains everything and would have made the check pass no matter how broken the segmentation was. It later caught a depth cap in the cinematic style that silently dropped 39 nodes. That was a wrong assumption, not a typo, and a test that only checked output would have sailed past it.',
  ),
  p(
    'The rest came from looking. Which is why every task ended in a browser rather than at a green test run.',
  ),
)

const doc = new Document({
  creator: 'Richard Fernandez',
  title: 'MindMup Present Mode: prototype write-up',
  numbering: {
    config: [
      {
        reference: 'dots',
        levels: [
          {
            level: 0,
            format: LevelFormat.BULLET,
            text: '•',
            alignment: AlignmentType.LEFT,
            style: { paragraph: { indent: { left: 360, hanging: 200 } } },
          },
        ],
      },
    ],
  },
  styles: {
    default: {
      document: {
        run: { font: 'Calibri', size: 21, color: INK },
        paragraph: { spacing: { line: 300 } },
      },
    },
  },
  sections: [
    {
      properties: {
        page: {
          size: PAGE,
          margin: { top: 1440, right: 1440, bottom: 1440, left: 1440 },
        },
      },
      children,
    },
  ],
})

const out = 'docs/MindMup-Present-Mode.docx'
writeFileSync(out, await Packer.toBuffer(doc))
console.log(`wrote ${out}`)
