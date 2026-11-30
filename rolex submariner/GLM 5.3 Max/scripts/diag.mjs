/** Diagnostic: load the app, surface console/page errors, sample pixels. */
import { chromium } from 'playwright'

const BASE = process.env.CAPTURE_BASE || 'http://localhost:5180'

async function main() {
  const browser = await chromium.launch({
    args: [
      '--use-angle=d3d11',
      '--enable-gpu-rasterization',
      '--enable-zero-copy',
      '--ignore-gpu-blocklist',
      '--disable-features=UseSkiaRendererOSSemantics',
    ],
  })
  const ctx = await browser.newContext({ viewport: { width: 640, height: 360 } })
  const page = await ctx.newPage()

  page.on('console', (msg) => {
    const t = msg.text()
    if (!t.includes('Download the React DevTools')) console.log(`[console.${msg.type()}] ${t.slice(0, 500)}`)
  })
  page.on('pageerror', (err) => console.log(`[pageerror] ${err.message.slice(0, 800)}`))
  page.on('requestfailed', (req) => console.log(`[requestfailed] ${req.url()} — ${req.failure()?.errorText}`))

  console.log('goto …')
  await page.goto(`${BASE}/?p=0.06`, { waitUntil: 'load', timeout: 30000 })
  console.log('loaded. waiting for __SUBMARINER__ …')

  await page.waitForFunction(() => {
    const w = window
    return !!w.__SUBMARINER__ && typeof w.__SUBMARINER__.setProgress === 'function'
  }, { timeout: 30000 })
  console.log('__SUBMARINER__ present. waiting for veil …')

  const veilHidden = await page
    .waitForFunction(() => {
      const veil = document.getElementById('veil')
      return !veil || veil.classList.contains('hidden')
    }, { timeout: 12000 })
    .then(() => true)
    .catch(() => false)
  console.log('veil hidden:', veilHidden)

  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(1500)

  const probe = await page.evaluate(() => {
    const api = window.__SUBMARINER__
    const state = api.getState ? api.getState() : null
    const sceneStats = api.getScene ? api.getScene() : null
    const diagStats = { frames: api.frames, watchFrames: api.watchFrames, setLog: api.setLog }
    const gl = document.querySelector('#stage canvas')
    const out = { hasCanvas: !!gl }
    if (!gl) return out
    const info = {
      w: gl.width,
      h: gl.height,
      styleW: gl.clientWidth,
      styleH: gl.clientHeight,
    }
    try {
      const glc = gl.getContext('webgl2') || gl.getContext('webgl')
      info.hasContext = !!glc
      if (glc) {
        info.webglVersion = glc.getParameter(glc.VERSION)
        info.renderer = glc.getParameter(glc.RENDERER)?.slice(0, 80)
        const dbg = glc.getExtension('WEBGL_debug_renderer_info')
        if (dbg) info.unmasked = glc.getParameter(dbg.UNMASKED_RENDERER_WEBGL)?.slice(0, 90)
      }
    } catch (e) {
      info.ctxError = String(e)
    }
    // pixel sample via 2d canvas (preserveDrawingBuffer must be on)
    try {
      const c2d = document.createElement('canvas')
      c2d.width = gl.width
      c2d.height = gl.height
      const ctx = c2d.getContext('2d')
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
      info.pixels = {
        corner: avg(20, 20, 10),
        center: avg(Math.round(gl.width / 2), Math.round(gl.height / 2), 30),
        lowerCenter: avg(Math.round(gl.width / 2), Math.round(gl.height * 0.75), 20),
      }
    } catch (e) {
      info.drawError = String(e)
    }
    const veil = document.getElementById('veil')
    info.veilClass = veil ? veil.className : '(none)'
    const overlay = document.getElementById('overlay')
    info.overlayExists = !!overlay
    const stage = document.getElementById('stage')
    info.stageSize = stage ? [stage.clientWidth, stage.clientHeight] : null
    return { ...out, ...info, state, sceneStats, diagStats }
  })
  console.log('probe:', JSON.stringify(probe, null, 2))

  // rAF responsiveness
  const rafMs = await page.evaluate(
    () =>
      new Promise((resolve) => {
        let n = 0
        const t0 = performance.now()
        const tick = () => {
          n++
          if (n >= 30) resolve(Math.round((performance.now() - t0) / 30))
          else requestAnimationFrame(tick)
        }
        requestAnimationFrame(tick)
      }),
  )
  console.log(`avg rAF interval over 30 frames: ${rafMs}ms`)

  await page.screenshot({ path: 'captures/diag.png', type: 'png' })
  console.log('saved captures/diag.png')

  await browser.close()
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
