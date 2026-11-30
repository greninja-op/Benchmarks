/** Date-window isolation probe: strip scan across the 3 o'clock window. */
import { chromium } from 'playwright'

const BASE = process.env.CAPTURE_BASE || 'http://localhost:5180'

async function main() {
  const browser = await chromium.launch({
    args: ['--use-angle=d3d11', '--enable-gpu-rasterization', '--ignore-gpu-blocklist'],
  })
  const ctx = await browser.newContext({ viewport: { width: 960, height: 540 } })
  const page = await ctx.newPage()
  page.on('console', (m) => {
    if (m.type() === 'error') console.log(`[console.error] ${m.text().slice(0, 300)}`)
  })

  await page.goto(`${BASE}/?p=0.14`, { waitUntil: 'load' })
  await page.waitForFunction(() => !!window.__SUBMARINER__?.setProgress, { timeout: 30000 })
  await page.waitForFunction(() => {
    const veil = document.getElementById('veil')
    return !veil || veil.classList.contains('hidden')
  })
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(800)

  async function strip(label) {
    const r = await page.evaluate(() => {
      const api = window.__SUBMARINER__
      api.setProgress(0.14)
      const gl = document.querySelector('#stage canvas')
      const c2d = document.createElement('canvas')
      c2d.width = gl.width
      c2d.height = gl.height
      const ctx = c2d.getContext('2d', { willReadFrequently: true })
      ctx.drawImage(gl, 0, 0)
      const cx = gl.width / 2
      const cy = gl.height / 2
      const samples = []
      for (let k = -7; k <= 7; k++) {
        const x = cx + k * 12
        const d = ctx.getImageData(x - 2, cy - 2, 4, 4).data
        let R = 0
        let G = 0
        let B = 0
        const n = d.length / 4
        for (let i = 0; i < d.length; i += 4) {
          R += d[i]
          G += d[i + 1]
          B += d[i + 2]
        }
        samples.push(`${Math.round(R / n)},${Math.round(G / n)},${Math.round(B / n)}`)
      }
      // vertical strip too
      const vsamples = []
      for (let k = -5; k <= 5; k++) {
        const y = cy + k * 8
        const d = ctx.getImageData(cx - 2, y - 2, 4, 4).data
        let R = 0
        let G = 0
        let B = 0
        const n = d.length / 4
        for (let i = 0; i < d.length; i += 4) {
          R += d[i]
          G += d[i + 1]
          B += d[i + 2]
        }
        vsamples.push(`${Math.round(R / n)},${Math.round(G / n)},${Math.round(B / n)}`)
      }
      const dd = api.getScene().dateDisc
      return { samples, vsamples, dd }
    })
    console.log(`${label}:`)
    console.log(`  h-strip: ${r.samples.join('  ')}`)
    console.log(`  v-strip: ${r.vsamples.join('  ')}`)
    console.log(`  dateDisc: ${JSON.stringify(r.dd)}`)
    await page.screenshot({ path: `captures/date-${label}.png`, type: 'png' })
  }

  await page.waitForTimeout(400)
  await strip('default')
  await page.evaluate(() => (window.__SUBMARINER__.noCrystal = true))
  await strip('noCrystal')
  await page.evaluate(() => {
    window.__SUBMARINER__.noCrystal = false
    window.__SUBMARINER__.noDial = true
  })
  await strip('noDial')
  await page.evaluate(() => {
    window.__SUBMARINER__.noDial = false
    window.__SUBMARINER__.noDate = true
  })
  await strip('noDate')

  await browser.close()
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
