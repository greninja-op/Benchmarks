import { chromium } from '@playwright/test'
const browser = await chromium.launch({ headless: false })
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } })
await page.goto('http://localhost:5173', { waitUntil: 'networkidle' })
await page.waitForFunction(() => window.__sub && window.__sub.state().draws > 0, null, { timeout: 30000 })
await page.evaluate(() => { window.__sub.freeze(true); window.__sub.setClock(10 * 3600 + 10 * 60 + 31) })
await page.evaluate(() => window.__sub.seek(0.13))
await page.waitForTimeout(400)
const r = await page.evaluate(() => {
  const w = window.__sub
  const reg = w._registry
  return null
})
// registry not exposed; use __sub.state() camera + compute via injected three? Not available.
// Instead expose through debug: read watch root matrix via a new debug fn is needed; fallback: read state
const s = await page.evaluate(() => window.__sub.state())
console.log(JSON.stringify(s.camera))
console.log(JSON.stringify(s.watch))
await browser.close()
