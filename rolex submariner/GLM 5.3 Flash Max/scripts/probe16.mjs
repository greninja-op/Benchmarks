import { chromium } from '@playwright/test'
const browser = await chromium.launch({ headless: false })
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } })
await page.goto('http://localhost:5173', { waitUntil: 'networkidle' })
await page.waitForFunction(() => window.__sub && window.__sub.state().draws > 0, null, { timeout: 30000 })
// reach into the module registry via an exposed hook is unavailable; use console eval through the app's own three? Not exposed.
// Instead: count draw calls with bezel hidden vs visible
await page.evaluate(() => { window.__sub.freeze(true); window.__sub.setClock(10 * 3600 + 10 * 60 + 31) })
await page.evaluate(() => window.__sub.seek(0.32))
await page.waitForTimeout(700)
const a = await page.evaluate(() => window.__sub.state().draws)
await page.evaluate(() => window.__sub.setVisible('bezelAssembly', false))
await page.waitForTimeout(700)
const b = await page.evaluate(() => window.__sub.state().draws)
console.log('draws with bezel:', a, 'without:', b, 'diff:', a - b)
await browser.close()
