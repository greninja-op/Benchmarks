import { chromium } from '@playwright/test'
const browser = await chromium.launch({ headless: false })
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } })
await page.goto('http://localhost:5173', { waitUntil: 'networkidle' })
await page.waitForFunction(() => window.__sub && window.__sub.state().draws > 0, null, { timeout: 30000 })
await page.evaluate(() => { window.__sub.freeze(true); window.__sub.setClock(10 * 3600 + 10 * 60 + 31) })
await page.evaluate(() => window.__sub.seek(0.32))
await page.evaluate(() => {
  window.__sub.setVisible('crystalAssembly', false)
  window.__sub.setVisible('bezelCarrierRing', false)
  window.__sub.setVisible('bezelCarrierRing', false)
  return true
})
await page.waitForTimeout(400)
await page.screenshot({ path: 'qa/calibration/insert-only.png' })
await browser.close()
console.log('done')
