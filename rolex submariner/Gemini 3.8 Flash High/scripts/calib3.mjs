import { chromium } from '@playwright/test'
const browser = await chromium.launch({ headless: false })
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } })
await page.goto('http://localhost:5173', { waitUntil: 'networkidle' })
await page.waitForFunction(() => window.__sub && window.__sub.state().draws > 0, null, { timeout: 30000 })
await page.evaluate(() => { window.__sub.freeze(true); window.__sub.setClock(10 * 3600 + 10 * 60 + 31) })
await page.evaluate(() => window.__sub.seek(0.13))
for (const deg of [0, 90, 180, 270]) {
  await page.evaluate((d) => window.__sub.setWheelPreRot(d), deg)
  await page.waitForTimeout(300)
  await page.screenshot({ path: `qa/calibration/prerot-${String(deg).padStart(3, '0')}.png` })
}
await browser.close()
console.log('prerot calibration done')
