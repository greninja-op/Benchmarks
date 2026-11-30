/** Diagnose water surface visibility at the split checkpoint. */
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
  await page.goto(`${BASE}/?p=0.78&hide=1&dpr=1`, { waitUntil: 'load' })
  await page.waitForFunction(() => !!window.__SUBMARINER__?.setProgress, { timeout: 30000 })
  await page.waitForFunction(() => {
    const veil = document.getElementById('veil')
    return !veil || veil.classList.contains('hidden')
  })
  await page.waitForTimeout(1500)

  const r = await page.evaluate(() => {
    const api = window.__SUBMARINER__
    api.setProgress(0.78)
    const s = api.getState()
    const gl = document.querySelector('#stage canvas')
    const c2d = document.createElement('canvas')
    c2d.width = gl.width
    c2d.height = gl.height
    const ctx = c2d.getContext('2d', { willReadFrequently: true })
    ctx.drawImage(gl, 0, 0)
    const avg = (xf, yf) => {
      const x = Math.round(gl.width * xf)
      const y = Math.round(gl.height * yf)
      const d = ctx.getImageData(x - 10, y - 10, 20, 20).data
      let R = 0
      let G = 0
      let B = 0
      const n = d.length / 4
      for (let i = 0; i < d.length; i += 4) {
        R += d[i]
        G += d[i + 1]
        B += d[i + 2]
      }
      return [Math.round(R / n), Math.round(G / n), Math.round(B / n)]
    }
    return {
      water: s.water,
      bg: s.bg,
      samples: {
        top: avg(0.5, 0.1),
        mid: avg(0.5, 0.5),
        low: avg(0.5, 0.9),
        lowLeft: avg(0.15, 0.85),
      },
    }
  })
  console.log(JSON.stringify(r, null, 2))
  await browser.close()
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
