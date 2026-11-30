import { chromium } from '@playwright/test'
const headed = process.argv.includes('--headed')
const browser = await chromium.launch({ headless: !headed })
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } })
page.on('pageerror', (e) => console.log(`[pageerror] ${String(e?.stack ?? e)}`))
await page.goto('http://localhost:5173', { waitUntil: 'networkidle' })
await page.waitForFunction(() => window.__sub && window.__sub.state().draws > 0, null, { timeout: 30000 })
await page.evaluate(() => { window.__sub.freeze(true); window.__sub.setClock(10 * 3600 + 10 * 60 + 31) })
await page.evaluate(() => window.__sub.seek(0.46))
await page.waitForTimeout(2500)
const info = await page.evaluate(async () => {
  const st = window.__sub.state()
  // count rAF callbacks over 1s
  const rafCount = await new Promise((res) => {
    let n = 0
    const t0 = performance.now()
    const loop = () => {
      n++
      if (performance.now() - t0 < 1000) requestAnimationFrame(loop)
      else res(n)
    }
    requestAnimationFrame(loop)
  })
  return { fps: st.fps, draws: st.draws, rafCount, visibility: document.visibilityState }
})
console.log(headed ? 'HEADED' : 'HEADLESS', JSON.stringify(info))
await browser.close()
