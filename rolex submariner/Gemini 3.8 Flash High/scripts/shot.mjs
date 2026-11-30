/**
 * QA capture tool (Playwright). Seeks the site to precise scroll checkpoints,
 * freezes time/seeds for deterministic captures, records console errors and
 * performance stats, and saves screenshots with phase/progress names.
 *
 * Usage: node scripts/shot.mjs [--vp=WxH] [--tag=name] p1 p2 p3 ...
 */
import { chromium, firefox } from '@playwright/test'
import { mkdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'

const args = process.argv.slice(2)
let vw = 1920
let vh = 1080
let tag = 'v001'
let browserName = 'chromium'
let outDir = 'qa/screenshots/desktop'
const positions = []
for (const a of args) {
  if (a.startsWith('--vp=')) {
    const [w, h] = a.slice(5).split('x').map(Number)
    vw = w
    vh = h
    if (h > w) outDir = 'qa/screenshots/mobile'
  } else if (a.startsWith('--tag=')) tag = a.slice(6)
  else if (a === '--firefox') browserName = 'firefox'
  else positions.push(Number(a))
}
if (positions.length === 0) {
  console.error('no positions given')
  process.exit(1)
}

const root = resolve(import.meta.dirname, '..')
const absOut = resolve(root, outDir)
mkdirSync(absOut, { recursive: true })

// headed by default: headless-shell throttles rAF to ~2/s (occlusion detection),
// which breaks deterministic rendering and screenshots.
const headless = args.includes('--headless')
let cssW = vw
let cssH = vh
let dsf = 1
if (vh > vw) {
  cssW = 540
  cssH = 960
  dsf = 2
}

const browser = await (browserName === 'firefox' ? firefox : chromium).launch({
  headless,
  args: ['--disable-features=CalculateNativeWinOcclusion'],
})
const page = await browser.newPage({
  viewport: { width: cssW, height: cssH },
  deviceScaleFactor: dsf,
})
const errors = []
page.on('console', (m) => {
  if (m.type() === 'error') errors.push(`[console] ${m.text()}`)
})
page.on('pageerror', (e) => errors.push(`[pageerror] ${String(e)}`))

await page.goto('http://localhost:5173', { waitUntil: 'domcontentloaded', timeout: 30000 })
try {
  await page.waitForFunction(
    () => typeof window.__sub === 'object' && window.__sub !== null && window.__sub.state().draws > 0,
    null,
    { timeout: 30000 },
  )
} catch {
  errors.push('[fatal] __sub debug API never became ready')
}

// deterministic captures: freeze ambient clock + scroll
await page.evaluate(() => {
  if (window.__sub) {
    window.__sub.freeze(true)
    window.__sub.setClock(10 * 3600 + 10 * 60 + 31)
  }
})

const manifest = []
for (const p of positions) {
  const id = String(Math.round(p * 1000)).padStart(4, '0')
  await page.evaluate((pp) => {
    if (window.__sub) window.__sub.seek(pp)
  }, p)
  await page.waitForTimeout(420)
  const state = await page.evaluate(() => (window.__sub ? window.__sub.state() : null))
  const file = `p${id}-${tag}.png`
  await page.screenshot({ path: resolve(absOut, file) })
  manifest.push({ p, file, state })
  console.log(`captured p=${p} -> ${outDir}/${file} state=${state ? state.mechanicalState : 'n/a'} fps=${state ? state.fps : '?'}`)
}

writeFileSync(resolve(absOut, `manifest-${tag}.json`), JSON.stringify({ tag, viewport: [vw, vh], positions, manifest }, null, 2))
if (errors.length) {
  console.log('ERRORS:')
  for (const e of errors) console.log(' ' + e)
} else {
  console.log('no console errors')
}
await browser.close()
