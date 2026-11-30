/** Verify the reduced-motion static fallback. */
import { chromium } from 'playwright'

const BASE = process.env.CAPTURE_BASE || 'http://localhost:5180'

async function main() {
  const browser = await chromium.launch({
    args: ['--use-angle=d3d11', '--enable-gpu-rasterization', '--ignore-gpu-blocklist'],
  })
  const ctx = await browser.newContext({
    viewport: { width: 960, height: 540 },
    reducedMotion: 'reduce',
  })
  const page = await ctx.newPage()
  const errors = []
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 200))
  })
  page.on('pageerror', (e) => errors.push(String(e).slice(0, 200)))

  await page.goto(`${BASE}/`, { waitUntil: 'load' })
  await page.waitForFunction(() => !!window.__SUBMARINER__, { timeout: 30000 })
  await page.waitForTimeout(1200)

  const info = await page.evaluate(() => {
    const sections = document.querySelectorAll('.static-section')
    const track = document.getElementById('scroll-track')
    const overlay = document.getElementById('overlay')
    return {
      sectionCount: sections.length,
      hasScrollTrack: !!track,
      hasOverlay: !!overlay,
      setLog: window.__SUBMARINER__.setLog,
      bodyHeight: document.body.scrollHeight,
      sectionPoses: [...sections].map((s) => s.dataset.pose),
    }
  })
  console.log(JSON.stringify(info, null, 2))

  // scroll through each section and confirm the pose applies
  const poses = info.sectionPoses
  for (let i = 0; i < poses.length; i++) {
    await page.evaluate((idx) => {
      const sections = document.querySelectorAll('.static-section')
      sections[idx].scrollIntoView({ block: 'center' })
    }, i)
    await page.waitForTimeout(700)
    const p = await page.evaluate(() => window.__SUBMARINER__.getState().p)
    const ok = Math.abs(p - parseFloat(poses[i])) < 0.001
    console.log(`section ${i + 1}: pose=${poses[i]} appliedP=${p} ${ok ? '✓' : '✗ MISMATCH'}`)
  }

  // readable content present?
  const text = await page.evaluate(() => document.body.innerText.includes('Submariner Date'))
  console.log(`finale copy present: ${text}`)

  await page.screenshot({ path: 'captures/reduced-motion.png', type: 'png' })
  console.log(errors.length ? `errors: ${errors.join(' | ')}` : 'no console errors ✓')
  await browser.close()
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
