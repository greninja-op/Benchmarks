/**
 * Acceptance probe — exercises the real ScrollTrigger path (no ?p= param):
 * forward scroll, reverse scroll determinism, random seek, reload mid-page,
 * viewport resize, keyboard scrolling, touch. Polls until the scrubbed
 * progress stabilizes (on slow GPUs the 0.55s scrub catch-up needs seconds).
 */
import { chromium } from 'playwright'

const BASE = process.env.CAPTURE_BASE || 'http://localhost:5180'

async function p(page) {
  return page.evaluate(() => window.__SUBMARINER__.getState().p)
}

/** Poll until p stabilizes (two consecutive reads within eps) or timeout. */
async function waitStable(page, { eps = 0.004, timeoutMs = 12000, intervalMs = 400 } = {}) {
  const t0 = Date.now()
  let prev = -1
  let stableCount = 0
  while (Date.now() - t0 < timeoutMs) {
    await page.waitForTimeout(intervalMs)
    const cur = await p(page)
    if (Math.abs(cur - prev) < eps) {
      stableCount++
      if (stableCount >= 2) return cur
    } else {
      stableCount = 0
    }
    prev = cur
  }
  return prev
}

/** Poll until p is within eps of target (scrub chasing a known end value). */
async function waitNear(page, target, { eps = 0.01, timeoutMs = 15000 } = {}) {
  const t0 = Date.now()
  let last = -1
  while (Date.now() - t0 < timeoutMs) {
    await page.waitForTimeout(400)
    last = await p(page)
    if (Math.abs(last - target) <= eps) return last
  }
  return last
}

async function snap(page) {
  return page.evaluate(() => {
    const s = window.__SUBMARINER__.getState()
    return {
      watchPos: s.watchPos,
      camPos: s.camPos,
      bg: s.bg,
      explodeCrystal: s.explodeFront.crystal,
      crownPull: s.crownPull,
      lumeGlow: s.lumeGlow,
      waterReveal: s.water.reveal,
    }
  })
}

async function scrollToFrac(page, frac) {
  await page.evaluate((f) => {
    const el = document.getElementById('scroll-track')
    const max = el ? el.offsetTop + el.offsetHeight - window.innerHeight : document.documentElement.scrollHeight - window.innerHeight
    window.scrollTo({ top: max * f, behavior: 'auto' })
  }, frac)
}

const approx = (a, b, eps = 0.02) => Math.abs(a - b) <= eps
const vecClose = (a, b, eps = 0.002) => a.every((v, i) => Math.abs(v - b[i]) <= eps)
const sameSnap = (a, b) =>
  vecClose(a.watchPos, b.watchPos) &&
  vecClose(a.camPos, b.camPos) &&
  a.bg === b.bg &&
  Math.abs(a.explodeCrystal - b.explodeCrystal) < 0.02

async function main() {
  const browser = await chromium.launch({
    args: ['--use-angle=d3d11', '--enable-gpu-rasterization', '--ignore-gpu-blocklist'],
  })
  const ctx = await browser.newContext({ viewport: { width: 960, height: 540 } })
  const page = await ctx.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(String(e).slice(0, 200)))

  console.log('1. forward + reverse scroll determinism')
  await page.goto(`${BASE}/`, { waitUntil: 'load' })
  await page.waitForFunction(() => !!window.__SUBMARINER__, { timeout: 30000 })
  await waitStable(page)
  const p0 = await p(page)
  console.log(`   initial p=${p0} ${approx(p0, 0, 0.01) ? '✓' : '✗ expected ~0'}`)

  await scrollToFrac(page, 0.5)
  const pDown = await waitNear(page, 0.5)
  const snapDown = await snap(page)
  console.log(`   p at 50% scroll=${pDown.toFixed(4)} ${approx(pDown, 0.5, 0.015) ? '✓' : '✗'}`)

  await scrollToFrac(page, 1.0)
  const pEnd = await waitNear(page, 1.0)
  console.log(`   p at 100%=${pEnd.toFixed(4)} ${approx(pEnd, 1.0, 0.005) ? '✓' : '✗'}`)

  // reverse — state at 50% must match the forward pass exactly
  await scrollToFrac(page, 0.5)
  const pUp = await waitNear(page, 0.5)
  const snapUp = await snap(page)
  console.log(`   reverse p=${pUp.toFixed(4)} ${approx(pUp, 0.5, 0.015) ? '✓' : '✗'}`)
  console.log(`   reverse state matches forward: ${sameSnap(snapDown, snapUp) ? '✓' : '✗'}`)

  // random seek
  await scrollToFrac(page, 0.23)
  const pSeek = await waitNear(page, 0.23)
  console.log(`2. random seek to crown demo: p=${pSeek.toFixed(4)} ${approx(pSeek, 0.23, 0.015) ? '✓' : '✗'}`)

  console.log('3. reload mid-page')
  await scrollToFrac(page, 0.62)
  const pPre = await waitNear(page, 0.62)
  await page.reload({ waitUntil: 'load' })
  await page.waitForFunction(() => !!window.__SUBMARINER__, { timeout: 30000 })
  const pPost = await waitStable(page, { timeoutMs: 15000 })
  console.log(`   before=${pPre.toFixed(4)} after=${pPost.toFixed(4)} ${approx(pPost, pPre, 0.02) ? '✓' : '✗'}`)

  console.log('4. resize')
  await page.setViewportSize({ width: 800, height: 560 })
  await page.waitForTimeout(800)
  const pResized = await waitStable(page, { timeoutMs: 8000 })
  console.log(`   p after resize=${pResized.toFixed(4)} ${approx(pResized, pPost, 0.03) ? '✓' : '✗'}`)

  console.log('5. keyboard scroll')
  await page.keyboard.press('End')
  const pHomeEnd = await waitNear(page, 1.0, { timeoutMs: 12000 })
  console.log(`   End → p=${pHomeEnd.toFixed(4)} ${approx(pHomeEnd, 1.0, 0.01) ? '✓' : '✗'}`)
  await page.keyboard.press('Home')
  const pHome = await waitNear(page, 0.0, { timeoutMs: 12000 })
  console.log(`   Home → p=${pHome.toFixed(4)} ${approx(pHome, 0, 0.01) ? '✓' : '✗'}`)
  await page.keyboard.press('PageDown')
  await page.keyboard.press('PageDown')
  const pPg = await waitStable(page, { timeoutMs: 12000 })
  console.log(`   PageDown×2 → p=${pPg.toFixed(4)} ${pPg > 0.05 && pPg < 0.5 ? '✓' : '✗ (expected mid-range)'}`)

  console.log('6. touch scroll (mobile context)')
  const mctx = await browser.newContext({
    viewport: { width: 600, height: 1000 },
    isMobile: true,
    hasTouch: true,
  })
  const mpage = await mctx.newPage()
  await mpage.goto(`${BASE}/`, { waitUntil: 'load' })
  await mpage.waitForFunction(() => !!window.__SUBMARINER__, { timeout: 30000 })
  await waitStable(mpage)
  await mpage.evaluate(() => {
    const el = document.getElementById('scroll-track')
    const max = el.offsetTop + el.offsetHeight - window.innerHeight
    window.scrollTo({ top: max * 0.4 })
  })
  const pTouch = await waitNear(mpage, 0.4, { timeoutMs: 15000 })
  console.log(`   touch page p=${pTouch.toFixed(4)} ${approx(pTouch, 0.4, 0.02) ? '✓' : '✗'}`)
  await mctx.close()

  console.log(errors.length ? `page errors: ${errors.join(' | ')}` : 'no page errors ✓')
  await browser.close()
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
