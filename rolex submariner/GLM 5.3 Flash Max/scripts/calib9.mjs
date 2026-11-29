import { chromium } from '@playwright/test'
const browser = await chromium.launch({ headless: false })
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } })
await page.goto('http://localhost:5173', { waitUntil: 'networkidle' })
await page.waitForFunction(() => window.__sub && window.__sub.state().draws > 0, null, { timeout: 30000 })
await page.evaluate(() => { window.__sub.freeze(true); window.__sub.setClock(10 * 3600 + 10 * 60 + 31) })
await page.evaluate(() => window.__sub.seek(0.32))
const steps = [
  { tag: 'none', hide: [] },
  { tag: 'no-bezel', hide: ['bezelAssembly'] },
  { tag: 'no-crystal', hide: ['crystalAssembly'] },
  { tag: 'no-both', hide: ['bezelAssembly', 'crystalAssembly'] },
]
for (const s of steps) {
  await page.evaluate((tags) => {
    window.__sub.setVisible('bezelAssembly', true)
    window.__sub.setVisible('crystalAssembly', true)
    for (const t of tags) window.__sub.setVisible(t, false)
  }, s.hide)
  await page.waitForTimeout(320)
  await page.screenshot({ path: `qa/calibration/iso-${s.tag}.png` })
}
await browser.close()
console.log('iso done')
