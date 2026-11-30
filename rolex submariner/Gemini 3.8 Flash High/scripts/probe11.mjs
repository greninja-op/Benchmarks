import { chromium } from '@playwright/test'
const browser = await chromium.launch({ headless: false })
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } })
await page.goto('http://localhost:5173', { waitUntil: 'networkidle' })
await page.waitForFunction(() => window.__sub && window.__sub.state().draws > 0, null, { timeout: 30000 })
await page.evaluate(() => { window.__sub.freeze(true); window.__sub.setClock(10 * 3600 + 10 * 60 + 31) })
for (const m of ['ceramicBlueBright', 'goldBrushed', 'steelBrushed', 'dialSunray']) {
  const info = await page.evaluate((n) => window.__sub.matInfo(n), m)
  console.log(m, JSON.stringify(info))
}
// also inspect the actual insert mesh material
const ins = await page.evaluate(() => {
  const w = window.__sub
  void w
  return null
})
console.log('insert probe placeholder', ins)
await browser.close()
