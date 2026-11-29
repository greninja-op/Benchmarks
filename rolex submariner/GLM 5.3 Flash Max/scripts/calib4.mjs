import { chromium } from '@playwright/test'
const browser = await chromium.launch({ headless: false })
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } })
await page.goto('http://localhost:5173', { waitUntil: 'networkidle' })
await page.waitForFunction(() => window.__sub && window.__sub.state().draws > 0, null, { timeout: 30000 })
await page.evaluate(() => { window.__sub.freeze(true); window.__sub.setClock(10 * 3600 + 10 * 60 + 31) })
await page.evaluate(() => window.__sub.seek(0.13))
const variants = [
  { tag: 'envLow', props: [['envMapIntensity', 0.15]] },
  { tag: 'transHalf', props: [['transmission', 0.5], ['roughness', 0.03], ['envMapIntensity', 0.5]] },
  { tag: 'opaqueGlass', props: [['transmission', 0.0], ['transparent', 1], ['opacity', 0.22], ['roughness', 0.03], ['metalness', 0], ['envMapIntensity', 0.6]] },
]
for (const v of variants) {
  await page.evaluate((t) => {
    for (const [p, val] of t.props) window.__sub.setMatProp('sapphire', p, val)
  }, v)
  await page.waitForTimeout(400)
  await page.screenshot({ path: `qa/calibration/sapphire-${v.tag}.png` })
  await browser.close && null
}
await browser.close()
console.log('sapphire variants done')
