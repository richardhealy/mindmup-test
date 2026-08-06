/**
 * Runs the app through WebKit — the engine Safari ships — across every map,
 * every style, and both a desktop and a phone viewport.
 *
 * This exists because Chromium cannot fail the way Safari fails. The checks
 * below are the ones that are engine-specific by construction: a `100vh` shell
 * that overflows once the browser reserves chrome, a `backdrop-filter` that
 * silently does nothing without the -webkit- prefix, a wheel handler whose
 * preventDefault the engine declines to honour, and a touch pan the engine
 * claims for page scrolling before the handler sees it.
 *
 * It asserts rather than screenshots. A screenshot needs a human to notice
 * something is off; `bar.bottom > innerHeight` does not.
 *
 * Usage: node scripts/safari.mjs --base http://localhost:3000
 *        node scripts/safari.mjs --base http://localhost:3000 --shots
 */
import { mkdirSync } from 'node:fs'
import { webkit, devices } from 'playwright'

const MAPS = [
  'Personal Productivity System',
  'Launching a SaaS Product',
  'Critical Thinking & Problem Solving',
]
const STYLES = ['Guided map', 'Chapters', 'Cinematic']

/*
 * The phone case uses Playwright's iPhone descriptor rather than a bare 390x844
 * viewport, because it also brings hasTouch and isMobile. Without those, WebKit
 * dispatches mouse events and the touch-action problem cannot reproduce.
 */
const CASES = [
  { id: 'desktop', viewport: { width: 1440, height: 900 }, steps: 6 },
  { id: 'phone', ...devices['iPhone 14'], steps: 4 },
]

const args = process.argv.slice(2)
const flag = (name, fallback) => {
  const i = args.indexOf(`--${name}`)
  return i >= 0 ? args[i + 1] : fallback
}
const base = flag('base', 'http://localhost:3000')
const wantShots = args.includes('--shots')

const problems = []
const report = (where, message) => {
  problems.push(`${where}: ${message}`)
  console.log(`  FAIL  ${where}: ${message}`)
}

async function clickByText(page, pattern, { exact = false } = {}) {
  for (const button of await page.locator('button').all()) {
    const text = ((await button.textContent()) ?? '').trim()
    if (exact ? text === pattern : text.includes(pattern)) {
      await button.click()
      return true
    }
  }
  return false
}

/**
 * The shell must not scroll. Both the explorer and the presenter are fixed
 * full-viewport surfaces, so any overflow at all means a height or inset unit
 * resolved differently here than it does in Chromium.
 */
async function checkNoScroll(page, where) {
  const m = await page.evaluate(() => ({
    scrollW: document.documentElement.scrollWidth,
    scrollH: document.documentElement.scrollHeight,
    innerW: window.innerWidth,
    innerH: window.innerHeight,
    visualH: window.visualViewport?.height ?? window.innerHeight,
  }))
  // One pixel of slack: fractional device pixel ratios round against you.
  if (m.scrollW > m.innerW + 1) {
    report(where, `page scrolls horizontally (${m.scrollW} > ${m.innerW})`)
  }
  if (m.scrollH > m.innerH + 1) {
    report(where, `page scrolls vertically (${m.scrollH} > ${m.innerH})`)
  }
  if (m.visualH < m.innerH - 1) {
    report(
      where,
      `layout viewport ${m.innerH}px exceeds visual viewport ${Math.round(m.visualH)}px, ` +
        `so ${Math.round(m.innerH - m.visualH)}px of the shell sits under browser chrome`,
    )
  }
}

/**
 * The navigation chrome has to be reachable, not parked under the browser's own
 * furniture.
 *
 * Scoped to [data-chrome] on purpose. Map nodes are buttons too, and in the
 * guided style the camera leaves most of them off screen by design, so checking
 * every button reports the feature as hundreds of failures.
 */
async function checkChromeOnScreen(page, where) {
  const found = await page.evaluate(() => {
    const limit = window.visualViewport?.height ?? window.innerHeight
    const bars = [...document.querySelectorAll('[data-chrome]')]
    const out = []
    for (const bar of bars) {
      const r = bar.getBoundingClientRect()
      if (r.width === 0 && r.height === 0) continue
      if (
        r.bottom > limit + 1 ||
        r.top < -1 ||
        r.left < -1 ||
        r.right > window.innerWidth + 1
      ) {
        out.push({
          name: bar.getAttribute('data-chrome'),
          box: `${Math.round(r.left)},${Math.round(r.top)} to ${Math.round(r.right)},${Math.round(r.bottom)}`,
        })
      }
    }
    return { out, bars: bars.length, limit: Math.round(limit), w: window.innerWidth }
  })
  if (found.bars === 0) {
    report(where, 'no [data-chrome] on the stop, so navigation is missing entirely')
  }
  for (const o of found.out) {
    report(
      where,
      `chrome "${o.name}" at ${o.box} escapes the ${found.w}x${found.limit} viewport`,
    )
  }
}

/**
 * Tailwind's backdrop-blur has to survive as something WebKit applies. If the
 * prefixed property is missing, the computed value comes back "none" and the
 * translucent bars turn into unreadable overlaps rather than frosted glass.
 */
async function checkBackdrop(page, where) {
  const bad = await page.evaluate(() => {
    const out = []
    for (const el of document.querySelectorAll('[class*="backdrop-blur"]')) {
      const s = getComputedStyle(el)
      const applied = s.webkitBackdropFilter || s.backdropFilter
      if (!applied || applied === 'none') {
        out.push((el.className || '').toString().slice(0, 40))
      }
    }
    return out
  })
  for (const cls of bad) report(where, `backdrop-blur computed to none on .${cls}`)
}

/*
 * Both gesture checks resolve their target with elementFromPoint rather than a
 * class selector. The pan surface is an inner absolutely-positioned layer, not
 * the h-screen wrapper — an earlier version of this file selected the wrapper
 * and reported both checks as broken across every case, because an event
 * dispatched on a parent never reaches the child that listens for it.
 */
const centreTarget = `document.elementFromPoint(
  Math.round(window.innerWidth / 2),
  Math.round(window.innerHeight / 2),
)`

/** The map must swallow the wheel, or the page zooms and scrolls underneath it. */
async function checkWheelSwallowed(page, where) {
  const prevented = await page.evaluate(`(async () => {
    const target = ${centreTarget}
    if (!target) return null
    let seen = null
    const spy = (e) => { seen = e.defaultPrevented }
    window.addEventListener('wheel', spy)
    target.dispatchEvent(new WheelEvent('wheel', { deltaY: -120, bubbles: true, cancelable: true }))
    await new Promise((r) => setTimeout(r, 50))
    window.removeEventListener('wheel', spy)
    return seen
  })()`)
  if (prevented === null) {
    report(where, 'nothing under the centre of the viewport to receive a wheel event')
  } else if (prevented === false) {
    report(
      where,
      'wheel was not preventDefault-ed, so the page scrolls as well as zooming',
    )
  }
}

/**
 * A pan gesture has to move the map, not scroll the document.
 *
 * touch-action is not inherited, but the behaviour the engine applies is the
 * intersection of the hit element's value with its ancestors' — so reading the
 * hit element alone is wrong. On the SaaS map the fitted view happens to put a
 * node dead centre, and a node declares `auto` while the pan surface above it
 * declares `none`; checking only the node reported a working surface as broken.
 */
async function checkTouchPan(page, where) {
  const chain = await page.evaluate(`(() => {
    let el = ${centreTarget}
    const seen = []
    while (el && el !== document.documentElement) {
      seen.push(getComputedStyle(el).touchAction)
      el = el.parentElement
    }
    return seen
  })()`)
  if (chain.length === 0) {
    report(where, 'nothing under the centre of the viewport to receive a pan')
  } else if (!chain.some((a) => a === 'none' || a === 'pinch-zoom')) {
    report(
      where,
      `no ancestor of the pan surface blocks touch scrolling (chain: ${chain.join(' < ')})`,
    )
  }
}

/** A stop with nothing legible on it is a rendering failure, not a design one. */
async function checkSomethingRendered(page, where) {
  const visible = await page.evaluate(() => {
    let n = 0
    for (const el of document.querySelectorAll('div, span, li, h1, h2, h3, p')) {
      const text = (el.textContent ?? '').trim()
      if (!text || el.children.length) continue
      const r = el.getBoundingClientRect()
      if (r.width > 4 && r.height > 4 && r.top < window.innerHeight && r.bottom > 0) n++
    }
    return n
  })
  if (visible === 0) report(where, 'no visible text on the stop')
}

mkdirSync('docs/images/webkit', { recursive: true })
const browser = await webkit.launch()

console.log(`WebKit ${browser.version()} against ${base}\n`)

for (const kase of CASES) {
  const { id, steps, ...contextOptions } = kase
  const context = await browser.newContext(contextOptions)
  const page = await context.newPage()

  const noise = []
  page.on('console', (m) => {
    if (m.type() === 'error') noise.push(m.text())
  })
  page.on('pageerror', (e) => noise.push(`uncaught: ${e.message}`))

  for (const map of MAPS) {
    for (const style of STYLES) {
      const where = `${id} / ${map.split(' ')[0]} / ${style}`
      const before = problems.length
      noise.length = 0
      try {
        await page.goto(base, { waitUntil: 'networkidle' })
        if (!(await clickByText(page, map))) throw new Error('map button not found')
        await page.waitForTimeout(700)

        // The explorer is a surface in its own right, so check it before presenting.
        await checkNoScroll(page, `${where} (explorer)`)
        await checkTouchPan(page, `${where} (explorer)`)
        await checkWheelSwallowed(page, `${where} (explorer)`)

        if (!(await clickByText(page, 'Present', { exact: true }))) {
          throw new Error('Present button not found')
        }
        await page.waitForTimeout(400)
        if (!(await clickByText(page, style)))
          throw new Error(`style not found: ${style}`)
        await page.waitForTimeout(1000)

        for (let i = 0; i < steps; i++) {
          await page.keyboard.press('ArrowRight')
          await page.waitForTimeout(220)
        }
        await page.waitForTimeout(900)

        await checkNoScroll(page, where)
        await checkChromeOnScreen(page, where)
        await checkBackdrop(page, where)
        await checkSomethingRendered(page, where)

        if (wantShots) {
          const slug = `${id}-${map.split(' ')[0].toLowerCase()}-${style.split(' ')[0].toLowerCase()}`
          await page.screenshot({ path: `docs/images/webkit/${slug}.png` })
        }

        for (const line of noise) report(where, `console: ${line.slice(0, 160)}`)
      } catch (e) {
        report(where, e.message)
      }
      if (problems.length === before) console.log(`  ok    ${where}`)
    }
  }
  await context.close()
}

await browser.close()

console.log(
  problems.length
    ? `\n${problems.length} problem${problems.length === 1 ? '' : 's'} in WebKit`
    : '\nno problems in WebKit',
)
process.exit(problems.length ? 1 : 0)
