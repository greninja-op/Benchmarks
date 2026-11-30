/** One-session sweep: setProgress across key checkpoints, sample pixels. */
import { chromium } from 'playwright'

const BASE = process.env.CAPTURE_BASE || 'http://localhost:5180'

const SWEEP = [
  [0.06, 'hero'],
  [0.12, 'date-close'],
  [0.14, 'date-29'],
  [0.26, 'crown-turn'],
  [0.32, 'bezel'],
  [0.36, 'side-rest'],
  [0.46, 'front-explode'],
  [0.52, 'rear-detail'],
  [0.58, 'reassembled'],
  [0.63, 'lume-half'],
  [0.67, 'lume-black'],
  [0.7, 'lume-hold'],
  [0.75, 'predive-wide'],
  [0.8, 'above-surface'],
  [0.82, 'contact'],
  [0.84, 'half-immersed'],
  [0.87, 'submerged'],
  [0.9, 'depth-text'],
  [0.95, 'rotation'],
  [1.0, 'finale'],
]

async function main() {
  const browser = await chromium.launch({
    args: ['--use-angle=d3d11', '--enable-gpu-rasterization', '--ignore-gpu-blocklist'],
  })
  const ctx = await browser.newContext({ viewport: { width: 960, height: 540 } })
  const page = await ctx.newPage()
  const errors = []
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text().slice(0, 300))
  })
  page.on('pageerror', (err) => errors.push(String(err).slice(0, 300)))

  await page.goto(`${BASE}/?p=0.06`, { waitUntil: 'load' })
  await page.waitForFunction(() => !!window.__SUBMARINER__?.setProgress, { timeout: 30000 })
  await page.waitForFunction(() => {
    const veil = document.getElementById('veil')
    return !veil || veil.classList.contains('hidden')
  })
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(800)

  /** extra probe: bright/colored pixel census + watch-part stats */
  async function probe(p, label) {
    await page.evaluate((v) => window.__SUBMARINER__.setProgress(v), p)
    await page.waitForTimeout(500)
    const r = await page.evaluate(() => {
      const api = window.__SUBMARINER__
      const scene = api.getScene()
      const gl = document.querySelector('#stage canvas')
      const c2d = document.createElement('canvas')
      c2d.width = gl.width
      c2d.height = gl.height
      const ctx = c2d.getContext('2d', { willReadFrequently: true })
      ctx.drawImage(gl, 0, 0)
      const d = ctx.getImageData(0, 0, gl.width, gl.height).data
      let bright = 0 // luma > 180
      let blue = 0 // strongly blue (b - r > 60, b > 120)
      let ivory = 0 // warm-white luma > 190 with r≈g≈b
      const cx = gl.width / 2
      const cy = gl.height / 2
      const centerPatch = []
      for (let y = cy - 5; y < cy + 5; y++) {
        for (let x = cx - 5; x < cx + 5; x++) {
          const i = (y * gl.width + x) * 4
          centerPatch.push([d[i], d[i + 1], d[i + 2]])
        }
      }
      let cR = 0
      let cG = 0
      let cB = 0
      for (const [r0, g0, b0] of centerPatch) {
        cR += r0
        cG += g0
        cB += b0
      }
      const n = centerPatch.length
      for (let i = 0; i < d.length; i += 4) {
        const R = d[i]
        const G = d[i + 1]
        const B = d[i + 2]
        const l = 0.2126 * R + 0.7152 * G + 0.0722 * B
        if (l > 180) bright++
        if (B - R > 60 && B > 120) blue++
        if (l > 190 && Math.abs(R - G) < 18 && Math.abs(G - B) < 18) ivory++
      }
      const cAvg = [Math.round(cR / n), Math.round(cG / n), Math.round(cB / n)]

      // brightest cluster in the central 360×360 region (date plate finder)
      let bestLum = -1
      let bestPos = [0, 0]
      const R = 180
      for (let y = cy - R; y < cy + R; y += 2) {
        for (let x = cx - R; x < cx + R; x += 2) {
          const i = (y * gl.width + x) * 4
          const l = 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]
          if (l > bestLum) {
            bestLum = l
            bestPos = [x - cx, y - cy]
          }
        }
      }
      return { scene, cAvg, bright, blue, ivory, bestLum: Math.round(bestLum), bestPos }
    })
    console.log(
      `probe ${label} p=${p}: center10=[${r.cAvg}] bright=${r.bright} blue=${r.blue} ivory=${r.ivory} bestLum=${r.bestLum}@(${r.bestPos})`,
    )
    if (r.scene.dateDisc) {
      console.log(`  dateDisc: ${JSON.stringify(r.scene.dateDisc)} dial: ${JSON.stringify(r.scene.dial)}`)
    }
    return r
  }

  console.log('--- focused probes ---')
  await probe(0.14, 'date-window') // expect bright date plate near center, blue dial around
  await probe(0.67, 'lume-glow') // expect blue census >> 0
  await probe(0.7, 'lume-hold') // expect blue census >> 0
  await probe(1.0, 'finale-title') // expect ivory census > 0 (title behind watch)
  await probe(0.52, 'rear-detail') // caseback/rotor now lit + peeking

  const rows = []
  for (const [p, name] of SWEEP) {
    await page.evaluate((v) => window.__SUBMARINER__.setProgress(v), p)
    await page.waitForTimeout(450)
    const r = await page.evaluate(() => {
      const api = window.__SUBMARINER__
      const st = api.getState()
      const gl = document.querySelector('#stage canvas')
      const c2d = document.createElement('canvas')
      c2d.width = gl.width
      c2d.height = gl.height
      const ctx = c2d.getContext('2d', { willReadFrequently: true })
      ctx.drawImage(gl, 0, 0)
      const avg = (x, y, r) => {
        const d = ctx.getImageData(x - r, y - r, 2 * r, 2 * r).data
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
      const regionL = (x0, y0, x1, y1) => {
        const d = ctx.getImageData(x0, y0, x1 - x0, y1 - y0).data
        let lum = 0
        const n = d.length / 4
        for (let i = 0; i < d.length; i += 4) {
          lum += 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]
        }
        return Math.round(lum / n)
      }
      const w = gl.width
      const h = gl.height
      const m = 16
      return {
        p: st.p,
        bg: st.bg,
        draws: api.getScene().drawCalls,
        tris: api.getScene().triangles,
        corner: avg(m, m, 6),
        center: avg(w / 2, h / 2, 20),
        upper: avg(w / 2, h * 0.25, 30),
        lower: avg(w / 2, h * 0.8, 30),
        topLuma: regionL(0, 0, w, h / 2),
        botLuma: regionL(0, h / 2, w, h),
        ui: st.ui,
      }
    })
    rows.push({ p, name, ...r })
    const line = `${String(p).padEnd(5)} ${name.padEnd(14)} bg=${r.bg} draws=${String(r.draws).padStart(3)} c=[${r.center}] u=[${r.upper}] l=[${r.lower}] lumT=${r.topLuma} lumB=${r.botLuma}`
    console.log(line)
  }

  if (errors.length) {
    console.log('\nconsole errors:')
    for (const e of [...new Set(errors)]) console.log('  ' + e)
  } else {
    console.log('\nno console errors ✓')
  }

  // leave a few screenshots for reference
  for (const [p, name] of [
    [0.06, 'hero'],
    [0.46, 'explode'],
    [0.67, 'lume'],
    [0.82, 'impact'],
    [1.0, 'finale'],
  ]) {
    await page.evaluate((v) => window.__SUBMARINER__.setProgress(v), p)
    await page.waitForTimeout(500)
    await page.screenshot({ path: `captures/sweep-${name}.png`, type: 'png' })
  }
  await browser.close()
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
