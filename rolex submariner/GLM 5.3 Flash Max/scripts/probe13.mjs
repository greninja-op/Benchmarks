import { chromium } from '@playwright/test'
const browser = await chromium.launch({ headless: false })
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } })
await page.goto('http://localhost:5173', { waitUntil: 'networkidle' })
await page.waitForFunction(() => window.__sub && window.__sub.state().draws > 0, null, { timeout: 30000 })
for (const n of ['bezelInsertDisc', 'dial', 'case']) {
  const info = await page.evaluate((nn) => window.__sub.nodeMatInfo(nn), n)
  console.log(n, JSON.stringify(info))
}
await browser.close()
