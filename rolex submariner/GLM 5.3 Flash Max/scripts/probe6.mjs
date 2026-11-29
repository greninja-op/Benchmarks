import { chromium } from '@playwright/test'
const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } })
page.on('pageerror', (e) => console.log(`[pageerror] ${String(e?.stack ?? e)}`))
await page.goto('http://localhost:5173', { waitUntil: 'networkidle' })
await page.waitForFunction(() => window.__sub && window.__sub.state().draws > 0, null, { timeout: 30000 })
await page.evaluate(() => { window.__sub.freeze(true); window.__sub.setClock(10 * 3600 + 10 * 60 + 31) })

async function sample(label) {
  await page.waitForTimeout(2200)
  const s = await page.evaluate(() => {
    const st = window.__sub.state()
    return { fps: st.fps, draws: st.draws, tris: st.tris }
  })
  console.log(label, JSON.stringify(s))
}

await page.evaluate(() => window.__sub.seek(0.46))
await sample('0.46 baseline           ')
await page.evaluate(() => {
  const w = window.__sub
  // no direct material access; emulate by seeking away and back
  return true
})
// toggle: move crystal+cyclops far out of view to remove transmission cost
await page.evaluate(() => {
  const scene = window.__sub.state()
  void scene
})
await sample('0.46 again              ')
await page.evaluate(() => window.__sub.seek(0.06))
await sample('0.06 (control)          ')
await page.evaluate(() => window.__sub.seek(0.46))
await sample('0.46 return             ')
await page.evaluate(() => window.__sub.seek(0.52))
await sample('0.52                    ')
await page.evaluate(() => window.__sub.seek(0.59))
await sample('0.59                    ')
await page.evaluate(() => window.__sub.seek(0.70))
await sample('0.70                    ')
await browser.close()
