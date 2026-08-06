/**
 * Renders the Mermaid blocks in docs/architecture.md to PNG, for the Word
 * deliverable. Word cannot render Mermaid, and a diagram pasted as text is not a
 * diagram, so each block is drawn in real Chrome and captured at 2x.
 *
 * The mermaid bundle is served from node_modules over a tiny local HTTP server
 * rather than injected as a string, so the page loads it the same way a browser
 * normally would.
 *
 * Usage: node scripts/diagrams.mjs            (skips block 3, the process one)
 *        node scripts/diagrams.mjs --all
 */
import { createServer } from 'node:http'
import { readFileSync, mkdirSync } from 'node:fs'
import { chromium } from 'playwright'

const OUT = 'docs/images'
const NAMES = ['diagram-architecture', 'diagram-pipeline', 'diagram-process']
const wantAll = process.argv.includes('--all')

const md = readFileSync('docs/architecture.md', 'utf8')
let blocks = [...md.matchAll(/```mermaid\n([\s\S]*?)```/g)].map((m) => m[1])

/*
 * For print, drop the "Fixed by ..." annotation nodes from the pipeline diagram.
 * They add a whole extra column and several rows, which pushes the figure past
 * any page it could fit on, and the same text appears in the document's prose
 * beside the figure. This is a transform of the one source rather than a second
 * copy of the diagram.
 */
blocks = blocks.map((src, i) =>
  i === 1
    ? src
        .split('\n')
        .filter((line) => !/^\s*N\d\b/.test(line))
        .join('\n')
    : src,
)
const mermaidJs = readFileSync('node_modules/mermaid/dist/mermaid.min.js', 'utf8')

const page_html = (src) => `<!doctype html>
<html><head><meta charset="utf-8"><style>
  html,body{margin:0;background:#fff}
  #wrap{display:inline-block;padding:24px}
  .mermaid{font-family:ui-sans-serif,system-ui,-apple-system,"Segoe UI",Helvetica,Arial}
</style></head>
<body><div id="wrap"><pre class="mermaid">${src.replace(/</g, '&lt;')}</pre></div>
<script src="/mermaid.js"></script>
<script>
  mermaid.initialize({
    startOnLoad: false,
    theme: 'base',
    themeVariables: {
      background: '#ffffff',
      primaryColor: '#ffffff',
      primaryBorderColor: '#2C2E33',
      primaryTextColor: '#2C2E33',
      lineColor: '#8A8D95',
      fontSize: '17px',
    },
    // useMaxWidth:false lets the SVG take its natural size. Left on, mermaid
    // caps it to the container and the labels come out too small to read once
    // the image is placed on a page.
    flowchart: {
      htmlLabels: true,
      curve: 'basis',
      nodeSpacing: 46,
      rankSpacing: 58,
      useMaxWidth: false,
      padding: 12,
    },
  })
  window.__done = mermaid.run().then(() => true)
</script></body></html>`

const server = createServer((req, res) => {
  if (req.url === '/mermaid.js') {
    res.writeHead(200, { 'content-type': 'text/javascript' })
    res.end(mermaidJs)
    return
  }
  const i = Number(new URL(req.url, 'http://x').searchParams.get('i') ?? 0)
  res.writeHead(200, { 'content-type': 'text/html' })
  res.end(page_html(blocks[i]))
})
await new Promise((r) => server.listen(0, r))
const port = server.address().port

mkdirSync(OUT, { recursive: true })
const browser = await chromium.launch({ channel: 'chrome' })
const page = await browser.newPage({ deviceScaleFactor: 2 })

let failed = 0
for (const [i, name] of NAMES.entries()) {
  if (i === 2 && !wantAll) continue
  try {
    await page.setViewportSize({ width: 2200, height: 1600 })
    await page.goto(`http://localhost:${port}/?i=${i}`, { waitUntil: 'load' })
    await page.waitForFunction('window.__done !== undefined')
    await page.evaluate('window.__done')
    await page.waitForTimeout(400)

    const svg = page.locator('#wrap svg')
    if ((await svg.count()) === 0) throw new Error('mermaid produced no svg')
    await page.locator('#wrap').screenshot({ path: `${OUT}/${name}.png` })
    const box = await svg.boundingBox()
    console.log(`  ${name}.png  ${Math.round(box.width)}x${Math.round(box.height)}`)
  } catch (e) {
    failed++
    console.log(`  ${name}: FAILED ${e.message}`)
  }
}

await browser.close()
server.close()
process.exit(failed ? 1 : 0)
