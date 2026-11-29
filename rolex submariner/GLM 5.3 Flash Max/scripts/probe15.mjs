import { chromium } from '@playwright/test'
const browser = await chromium.launch({ headless: false })
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } })
await page.goto('http://localhost:5173', { waitUntil: 'networkidle' })
await page.waitForFunction(() => window.__sub && window.__sub.state().draws > 0, null, { timeout: 30000 })
await page.evaluate(() => { window.__sub.freeze(true); window.__sub.setClock(10 * 3600 + 10 * 60 + 31) })
await page.evaluate(() => window.__sub.seek(0.32))
await page.waitForTimeout(400)
for (const n of ['bezelAssembly', 'bezelCarrierRing', 'bezelInsertDisc', 'bezelInsert', 'carrierMeshProbe']) {
  const r = await page.evaluate((nn) => window.__sub.nodeWorld(nn), n)
  console.log(n, JSON.stringify(r))
}
await browser.close()
