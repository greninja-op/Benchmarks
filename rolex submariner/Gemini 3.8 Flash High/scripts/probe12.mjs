import { chromium } from '@playwright/test'
const browser = await chromium.launch({ headless: false })
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } })
await page.goto('http://localhost:5173', { waitUntil: 'networkidle' })
await page.waitForFunction(() => window.__sub && window.__sub.state().draws > 0, null, { timeout: 30000 })
await page.evaluate(() => { window.__sub.freeze(true); window.__sub.setClock(10 * 3600 + 10 * 60 + 31) })
for (const p of [0.67, 1.0]) {
  await page.evaluate((pp) => window.__sub.seek(pp), p)
  await page.waitForTimeout(500)
  const r = await page.evaluate(() => {
    // reach the disc rotation through the debug pose + a fresh sample
    const pose = window.__sub.poseAt(window.__sub.state().p)
    return { p: window.__sub.state().p, dateSpin: pose.dateSpin }
  })
  console.log(JSON.stringify(r))
}
await browser.close()
