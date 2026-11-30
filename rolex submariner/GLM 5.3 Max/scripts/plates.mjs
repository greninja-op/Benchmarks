/** Plates-only reshoot: clean background plates with the water surface visible. */
import { chromium } from 'playwright'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '..')
const OUT = path.join(ROOT, 'captures')
const BASE = process.env.CAPTURE_BASE || 'http://localhost:5180'

const PLATES = [
  [0.42, 'plate-white-studio'],
  [0.22, 'plate-dry-navy-studio'],
  [0.675, 'plate-black-lume'],
  [0.78, 'plate-split-air-water'],
  [0.9, 'plate-underwater-depth'],
]

const pp = (p) => String(Math.round(p * 1000)).padStart(3, '0')

async function main() {
  fs.mkdirSync(path.join(OUT, 'plates'), { recursive: true })
  const browser = await chromium.launch({
    args: ['--use-angle=d3d11', '--enable-gpu-rasterization', '--ignore-gpu-blocklist'],
  })
  const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 } })
  const page = await ctx.newPage()
  await page.goto(`${BASE}/?p=${PLATES[0][0]}&hide=1&dpr=1`, { waitUntil: 'load' })
  await page.waitForFunction(() => !!window.__SUBMARINER__?.setProgress, { timeout: 30000 })
  await page.waitForFunction(() => {
    const veil = document.getElementById('veil')
    return !veil || veil.classList.contains('hidden')
  })
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(1200)
  await page.evaluate(() => (window.__SUBMARINER__.hidden = true))

  for (const [p, name] of PLATES) {
    await page.evaluate((v) => window.__SUBMARINER__.setProgress(v), p)
    await page.waitForTimeout(600)
    const file = path.join(OUT, 'plates', `${pp(p)}_${name}.png`)
    await page.screenshot({ path: file, type: 'png' })
    console.log(`  ✓ ${path.relative(ROOT, file)}`)
  }
  await browser.close()
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
