/** Debug scroll geometry + ScrollTrigger mapping. */
import { chromium } from 'playwright'

const BASE = process.env.CAPTURE_BASE || 'http://localhost:5180'

async function main() {
  const browser = await chromium.launch({
    args: ['--use-angle=d3d11', '--enable-gpu-rasterization', '--ignore-gpu-blocklist'],
  })
  const ctx = await browser.newContext({ viewport: { width: 960, height: 540 } })
  const page = await ctx.newPage()
  page.on('pageerror', (e) => console.log(`[pageerror] ${String(e).slice(0, 200)}`))
  await page.goto(`${BASE}/`, { waitUntil: 'load' })
  await page.waitForFunction(() => !!window.__SUBMARINER__, { timeout: 30000 })
  await page.waitForTimeout(2000)

  const geo = await page.evaluate(() => {
    const el = document.getElementById('scroll-track')
    return {
      innerH: window.innerHeight,
      scrollH: document.documentElement.scrollHeight,
      bodyScrollH: document.body.scrollHeight,
      trackOffsetH: el ? el.offsetHeight : null,
      trackCount: document.querySelectorAll('#scroll-track').length,
      scrollY: window.scrollY,
      setLog: window.__SUBMARINER__.setLog.slice(0, 10),
    }
  })
  console.log('geometry:', JSON.stringify(geo, null, 2))

  // scroll to specific absolute positions and read p
  const total = geo.scrollH - geo.innerH
  for (const frac of [0.25, 0.5, 0.75, 1.0]) {
    await page.evaluate((y) => window.scrollTo(0, y), Math.round(total * frac))
    await page.waitForTimeout(1500)
    const p = await page.evaluate(() => window.__SUBMARINER__.getState().p)
    console.log(`scroll ${(frac * 100).toFixed(0)}% (y=${Math.round(total * frac)}) → p=${p.toFixed(4)}`)
  }
  await browser.close()
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
