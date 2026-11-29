import { chromium } from '@playwright/test'
const browser = await chromium.launch({ headless: false })
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } })
page.on('pageerror', (e) => console.log(`[pageerror] ${String(e?.stack ?? e)}`))
await page.goto('http://localhost:5173', { waitUntil: 'networkidle' })
await page.waitForFunction(() => window.__sub && window.__sub.state().draws > 0, null, { timeout: 30000 })
await page.evaluate(() => { window.__sub.freeze(true); window.__sub.setClock(10 * 3600 + 10 * 60 + 31) })
// 1. hero pose candidates
await page.evaluate(() => window.__sub.seek(0.06))
const poses = [
  [-49, -6, -90, 'poseA'],
  [-55, 0, -90, 'poseB'],
  [-30, -25, -100, 'poseC'],
  [-63, 20, -75, 'poseD'],
]
for (const [x, y, z, tag] of poses) {
  await page.evaluate(([xx, yy, zz]) => window.__sub.setWatchRot(xx, yy, zz), [x, y, z])
  await page.waitForTimeout(300)
  await page.screenshot({ path: `qa/calibration/hero-${tag}.png` })
}
// 2. isolation: hide crystal at date view to inspect insert
await page.evaluate(() => window.__sub.seek(0.13))
await page.evaluate(() => window.__sub.setWatchRot(0, 0, 0))
await page.evaluate(() => window.__sub.setVisible('crystalAssembly', false))
await page.waitForTimeout(300)
await page.screenshot({ path: 'qa/calibration/no-crystal.png' })
await page.evaluate(() => window.__sub.setVisible('crystalAssembly', true))
// 3. backdrop-only isolation
await page.evaluate(() => window.__sub.setVisible('watchRoot', false))
await page.waitForTimeout(300)
await page.screenshot({ path: 'qa/calibration/backdrop-only.png' })
await page.evaluate(() => window.__sub.setVisible('watchRoot', true))
await browser.close()
console.log('isolation done')
