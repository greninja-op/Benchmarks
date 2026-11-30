import { chromium } from '@playwright/test'
const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } })
page.on('pageerror', (e) => console.log(`[pageerror] ${String(e?.stack ?? e)}`))
page.on('console', (m) => { if (m.type() === 'error') console.log(`[console] ${m.text()}`) })
await page.goto('http://localhost:5173', { waitUntil: 'networkidle' })
await page.waitForFunction(() => window.__sub && window.__sub.state().draws > 0, null, { timeout: 30000 })
await page.evaluate(() => { window.__sub.freeze(true); window.__sub.setClock(10 * 3600 + 10 * 60 + 31) })
for (const p of [0.46, 0.52, 0.46, 0.52]) {
  await page.evaluate((pp) => window.__sub.seek(pp), p)
  await page.waitForTimeout(600)
  const s = await page.evaluate(() => {
    const st = window.__sub.state()
    const pose = window.__sub.poseAt(st.p)
    return {
      stateP: st.p,
      mech: st.mechanicalState,
      bezelAngleDeg: (pose.bezelAngle * 180) / Math.PI,
      explodeCrystal: pose.explode.crystal,
      explodeCaseback: pose.explode.caseback,
      camPos: [pose.camPos.x, pose.camPos.y, pose.camPos.z].map((n) => Math.round(n * 10000) / 10000),
      fps: st.fps,
    }
  })
  console.log(`p=${p}`, JSON.stringify(s))
}
await browser.close()

