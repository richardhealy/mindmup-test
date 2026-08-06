/**
 * Captures the documentation screenshots in docs/images.
 *
 * The "before" images are real: each is taken from the commit immediately before
 * the fix, checked out into a git worktree, rather than mocked up. That means the
 * driver has to cope with a UI that changed shape over time — early commits had
 * no style menu and no map explorer — so every step here is optional and matched
 * by what it says rather than by a selector that only exists today.
 *
 * Usage:
 *   node scripts/shots.mjs --base http://localhost:3000 --case wall-before
 *   node scripts/shots.mjs --base http://localhost:3000   # all "after" shots
 */
import { mkdirSync } from 'node:fs'
import { chromium } from 'playwright'

const OUT = 'docs/images'

/**
 * `steps` is how many times to press ArrowRight after entering the presentation.
 * Those indices come from measurements recorded at the time, e.g. Cognitive
 * Biases was stop 13 of 35 before the density limits landed.
 */
const CASES = {
  'spread-before': { map: 'Critical Thinking', steps: 1, w: 1440, h: 900 },
  'spread-after': {
    map: 'Critical Thinking',
    style: 'Guided map',
    steps: 1,
    w: 1440,
    h: 900,
  },

  'wall-before': {
    map: 'Critical Thinking',
    style: 'Guided map',
    steps: 12,
    w: 1440,
    h: 900,
  },
  'wall-after': {
    map: 'Critical Thinking',
    style: 'Guided map',
    steps: 12,
    w: 1440,
    h: 900,
  },

  'type-before': {
    map: 'Critical Thinking',
    style: 'Cinematic',
    steps: 30,
    w: 1440,
    h: 900,
  },
  'type-after': {
    map: 'Critical Thinking',
    style: 'Cinematic',
    steps: 30,
    w: 1440,
    h: 900,
  },

  'indent-before': {
    map: 'Critical Thinking',
    style: 'Chapters',
    steps: 10,
    w: 430,
    h: 900,
  },
  'indent-after': {
    map: 'Critical Thinking',
    style: 'Chapters',
    steps: 10,
    w: 430,
    h: 900,
  },
}

const args = process.argv.slice(2)
const flag = (name, fallback) => {
  const i = args.indexOf(`--${name}`)
  return i >= 0 ? args[i + 1] : fallback
}

const base = flag('base', 'http://localhost:3000')
const only = flag('case')
const wanted = only ? [only] : Object.keys(CASES).filter((k) => k.endsWith('-after'))

async function clickByText(page, pattern, { exact = false } = {}) {
  const buttons = await page.locator('button').all()
  for (const button of buttons) {
    const text = ((await button.textContent()) ?? '').trim()
    const hit = exact ? text === pattern : text.includes(pattern)
    if (hit) {
      await button.click()
      return true
    }
  }
  return false
}

async function capture(page, id, spec) {
  await page.setViewportSize({ width: spec.w, height: spec.h })
  await page.goto(base, { waitUntil: 'networkidle' })

  if (!(await clickByText(page, spec.map))) throw new Error(`no map button: ${spec.map}`)
  await page.waitForTimeout(700)

  /*
   * Two different shapes of UI, told apart by what is on screen rather than by
   * commit. The older picker listed the styles inline and had a Present button
   * to submit, so the style must be chosen *first*. The current app puts a
   * Present menu on the map, so the style only exists once the menu is open —
   * which means clicking Present first. Choosing the wrong order silently
   * captures the default style instead of the one asked for.
   */
  if (spec.style) {
    const inlineStyle = await clickByText(page, spec.style)
    await page.waitForTimeout(300)

    if (inlineStyle) {
      await clickByText(page, 'Present', { exact: true })
    } else {
      await clickByText(page, 'Present', { exact: true })
      await page.waitForTimeout(400)
      if (!(await clickByText(page, spec.style))) {
        throw new Error(`no style control: ${spec.style}`)
      }
    }
  }
  await page.waitForTimeout(900)

  for (let i = 0; i < spec.steps; i++) {
    await page.keyboard.press('ArrowRight')
    await page.waitForTimeout(140)
  }
  // Let the camera and any reveal animation settle before the shutter.
  await page.waitForTimeout(1600)

  const path = `${OUT}/${id}.png`
  await page.screenshot({ path })
  console.log(`  ${id} → ${path}`)
}

mkdirSync(OUT, { recursive: true })
const browser = await chromium.launch({ channel: 'chrome' })
const page = await browser.newPage()

let failed = 0
for (const id of wanted) {
  const spec = CASES[id]
  if (!spec) {
    console.log(`  ${id}: unknown case`)
    failed++
    continue
  }
  try {
    await capture(page, id, spec)
  } catch (e) {
    failed++
    console.log(`  ${id}: FAILED — ${e.message}`)
  }
}

await browser.close()
process.exit(failed ? 1 : 0)
