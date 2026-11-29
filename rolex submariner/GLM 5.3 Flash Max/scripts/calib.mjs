import { chromium } from '@playwright/test'
const browser = await chromium.launch({ headless: false })
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } })
page.on('pageerror', (e) => console.log(`[pageerror] ${String(e?.stack ?? e)}`))
await page.goto('http://localhost:5173', { waitUntil: 'networkidle' })
await page.waitForFunction(() => window.__sub && window.__sub.state().draws > 0, null, { timeout: 30000 })
await page.evaluate(() => { window.__sub.freeze(true); window.__sub.setClock(10 * 3600 + 10 * 60 + 31) })
// date-wheel calibration: front-on dial, try wheel rotations
await page.evaluate(() => { window.__sub.seek(0.13) })
const variants = [
  { rot: 0,   tag: 'w000' },
  { rot: 90,  tag: 'w090' },
  { rot: -90, tag: 'wm90' },
  { rot: 180, tag: 'w180' },
]
for (const v of variants) {
  await page.evaluate((deg) => window.__sub.setWheelRotation(deg), v.rot)
  await page.waitForTimeout(350)
  await page.screenshot({ path: `qa/calibration/wheel-${v.tag}.png` })
}
await browser.close()
console.log('calibration done')
