/**
 * SUBMARINER — reference-frame capture set.
 *
 * Renders every checkpoint from brief pages 3–13 at 1920×1080 (desktop) and
 * chapter poses at 1080×1920 (mobile), plus clean background plates and a
 * JSON manifest containing progress, camera pose, transforms, lighting state
 * and material parameters for each frame.
 *
 * Usage:
 *   node scripts/capture.mjs                 # full set from http://127.0.0.1:5180
 *   node scripts/capture.mjs --quick          # single hero frame smoke test
 *   CAPTURE_BASE=http://host:port node scripts/capture.mjs
 */

import { chromium } from 'playwright'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '..')
const OUT = process.env.CAPTURE_OUT || path.join(ROOT, 'captures')
const BASE = process.env.CAPTURE_BASE || 'http://localhost:5180'

/** Every checkpoint listed on brief pages 3–13. */
const CHECKPOINTS = [
  [0.0, 'arrival-below-frame'],
  [0.03, 'arrival-halfway-rise'],
  [0.06, 'arrival-settled-hero'],
  [0.1, 'date-full-dial-fronton'],
  [0.12, 'date-enters-center'],
  [0.14, 'date-28-to-29'],
  [0.16, 'date-29-to-30'],
  [0.18, 'crown-sealed-pullback'],
  [0.21, 'crown-unscrewed'],
  [0.23, 'crown-pulled-to-setting'],
  [0.26, 'crown-turn-hands-respond'],
  [0.28, 'crown-push-screw-down'],
  [0.3, 'bezel-closeup'],
  [0.32, 'bezel-incremental-rotation'],
  [0.34, 'bezel-orbit-widen'],
  [0.36, 'engineering-vertical-side-rest'],
  [0.39, 'front-crystal-bezel-release'],
  [0.42, 'front-hands-dial-calendar-separate'],
  [0.46, 'front-full-separation'],
  [0.49, 'rear-approach'],
  [0.52, 'rear-detail-rotor-gears'],
  [0.55, 'rear-reverse-separation'],
  [0.58, 'rear-all-parts-seated'],
  [0.59, 'lume-side-rest-bright'],
  [0.63, 'lume-faceon-halfway-dim'],
  [0.67, 'lume-black-blue-lume'],
  [0.7, 'lume-hold-seconds-moving'],
  [0.72, 'predive-bright-studio-returns'],
  [0.75, 'predive-wide-side-view'],
  [0.77, 'predive-water-plane-revealed'],
  [0.8, 'predive-dry-watch-above-surface'],
  [0.82, 'impact-first-contact'],
  [0.84, 'impact-partial-immersion'],
  [0.87, 'impact-complete-immersion'],
  [0.9, 'depth-text-fades-in'],
  [0.93, 'depth-soft-caustics'],
  [0.95, 'finale-begin-frontal-rotation'],
  [0.97, 'finale-halfway-to-front'],
  [0.99, 'finale-upright-title-begins'],
  [1.0, 'finale-final-composition'],
]

/** Mobile adaptations: one representative pose per chapter. */
const MOBILE_POSES = [
  [0.06, 'ch01-arrival'],
  [0.14, 'ch02-date'],
  [0.26, 'ch03-crown'],
  [0.32, 'ch04-bezel'],
  [0.46, 'ch05-front-explosion'],
  [0.52, 'ch06-rear-architecture'],
  [0.67, 'ch07-lume'],
  [0.8, 'ch08-predive'],
  [0.84, 'ch09-impact'],
  [0.9, 'ch10-depth'],
  [1.0, 'ch11-finale'],
]

/** Clean background-only plates (brief p.14) + standalone extras. */
const PLATES = [
  [0.42, 'plate-white-studio'],
  [0.22, 'plate-dry-navy-studio'],
  [0.675, 'plate-black-lume'],
  [0.78, 'plate-split-air-water'],
  [0.9, 'plate-underwater-depth'],
]

const SETTLE_MS = 420

async function pageReady(page) {
  await page.waitForFunction(() => {
    const w = window
    return !!w.__SUBMARINER__ && typeof w.__SUBMARINER__.setProgress === 'function'
  }, { timeout: 30000 })
  await page.waitForFunction(() => {
    const veil = document.getElementById('veil')
    return !veil || veil.classList.contains('hidden')
  }, { timeout: 15000 })
  await page.evaluate(() => document.fonts.ready)
}

/** Sample canvas pixels in-page (preserveDrawingBuffer is on). */
async function samplePixels(page) {
  return page.evaluate(() => {
    const gl = document.querySelector('#stage canvas')
    if (!gl) return null
    const w = gl.width
    const h = gl.height
    const c2d = document.createElement('canvas')
    c2d.width = w
    c2d.height = h
    const ctx = c2d.getContext('2d')
    ctx.drawImage(gl, 0, 0)
    const avg = (x, y, r) => {
      const d = ctx.getImageData(Math.max(0, x - r), Math.max(0, y - r), 2 * r, 2 * r).data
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
    const regionMean = (x0, y0, x1, y1) => {
      const d = ctx.getImageData(x0, y0, x1 - x0, y1 - y0).data
      let lum = 0
      const n = d.length / 4
      for (let i = 0; i < d.length; i += 4) {
        lum += 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]
      }
      return Math.round(lum / n)
    }
    const m = Math.round(Math.min(w, h) * 0.012) + 4
    return {
      size: [w, h],
      corners: [avg(m, m, m), avg(w - m, m, m), avg(m, h - m, m), avg(w - m, h - m, m)],
      center: avg(w / 2, h / 2, Math.round(w * 0.03)),
      centerLuma: regionMean(w * 0.42, h * 0.38, w * 0.58, h * 0.62),
      topHalfLuma: regionMean(0, 0, w, h / 2),
      bottomHalfLuma: regionMean(0, h / 2, w, h),
    }
  })
}

async function frameManifest(page) {
  return page.evaluate(() => {
    const api = window.__SUBMARINER__
    const state = api.getState ? api.getState() : null
    const manifest = api.getManifest ? api.getManifest() : null
    return { state, manifest }
  })
}

async function measureFps(page, frames = 90) {
  return page.evaluate(
    (n) =>
      new Promise((resolve) => {
        let count = 0
        const t0 = performance.now()
        const tick = () => {
          count++
          if (count >= n) {
            const dt = (performance.now() - t0) / 1000
            resolve(Math.round(n / dt))
          } else {
            requestAnimationFrame(tick)
          }
        }
        requestAnimationFrame(tick)
      }),
    frames,
  )
}

const pp = (p) => String(Math.round(p * 1000)).padStart(3, '0')

/**
 * Loads the page once per browser context and hops progress in-session.
 * (Repeated page loads churn WebGL contexts and can trigger Chromium's
 * context-loss blocking on integrated GPUs — one long-lived context is
 * both faster and stable.)
 */
async function shootSet(page, list, dir, { plate = false } = {}) {
  const entries = []
  const qs = plate ? `p=${list[0][0]}&hide=1` : `p=${list[0][0]}`
  const initial = `${BASE}/?${qs}&dpr=1`
  await page.goto(initial, { waitUntil: 'load' })
  await pageReady(page)
  await page.waitForTimeout(1000) // let the veil fade fully before the first frame
  if (plate) {
    await page.evaluate(() => (window.__SUBMARINER__.hidden = true))
  }
  for (const [p, name] of list) {
    await page.evaluate((v) => window.__SUBMARINER__.setProgress(v), p)
    await page.waitForTimeout(SETTLE_MS)
    let alive = await page
      .evaluate(() => {
        const gl = document.querySelector('#stage canvas')
        if (!gl) return false
        const ctx = gl.getContext('webgl2') || gl.getContext('webgl')
        return !!ctx && !ctx.isContextLost() && !!window.__SUBMARINER__.getScene
      })
      .catch(() => false)
    if (!alive) {
      // one full reload retry for this checkpoint (fresh GPU context)
      console.log(`  ⟳ context lost before ${name} — reloading once`)
      const retryQs = plate ? `p=${p}&hide=1` : `p=${p}`
      await page.goto(`${BASE}/?${retryQs}&dpr=1`, { waitUntil: 'load' }).catch(() => null)
      await pageReady(page).catch(() => null)
      if (plate) {
        await page.evaluate(() => (window.__SUBMARINER__.hidden = true)).catch(() => null)
      }
      await page.evaluate((v) => window.__SUBMARINER__.setProgress(v), p).catch(() => null)
      await page.waitForTimeout(SETTLE_MS + 700)
      alive = await page
        .evaluate(() => {
          const gl = document.querySelector('#stage canvas')
          if (!gl) return false
          const ctx = gl.getContext('webgl2') || gl.getContext('webgl')
          return !!ctx && !ctx.isContextLost()
        })
        .catch(() => false)
      if (!alive) {
        console.log(`  ✗ context still lost at ${name} — stopping this set`)
        break
      }
    }
    const file = path.join(dir, `${pp(p)}_${name}.png`)
    await page.screenshot({ path: file, type: 'png' })
    const { state, manifest } = await frameManifest(page)
    const samples = await samplePixels(page)
    entries.push({ p, name, file: path.relative(ROOT, file), state, samples })
    console.log(`  ✓ ${path.relative(ROOT, file)}`)
  }
  return entries
}

async function main() {
  const quick = process.argv.includes('--quick')
  const onlyArg = process.argv.find((a) => a.startsWith('--only='))
  const only = onlyArg ? onlyArg.split('=')[1] : 'all' // all | desktop | mobile | plates
  fs.mkdirSync(path.join(OUT, 'desktop'), { recursive: true })
  fs.mkdirSync(path.join(OUT, 'mobile'), { recursive: true })
  fs.mkdirSync(path.join(OUT, 'plates'), { recursive: true })

  // Same flags as the verified sweep run; --enable-zero-copy proved unstable
  // on this integrated GPU, so it is intentionally not used.
  const browser = await chromium.launch({
    args: ['--use-angle=d3d11', '--enable-gpu-rasterization', '--ignore-gpu-blocklist'],
  })

  try {
    /* ------------------------------------------------------ desktop */
    const desktopCtx = await browser.newContext({
      viewport: { width: 1920, height: 1080 },
      deviceScaleFactor: 1,
    })
    const desktop = await desktopCtx.newPage()
    desktop.on('console', (msg) => {
      if (msg.type() === 'error') console.log(`  [console.error] ${msg.text()}`)
    })
    desktop.on('pageerror', (err) => console.log(`  [pageerror] ${err.message}`))

    let desktopEntries = []
    if (only === 'all' || only === 'desktop') {
      if (quick) {
        console.log('Quick smoke test: hero frame only…')
        desktopEntries = await shootSet(desktop, [[0.06, 'arrival-settled-hero']], path.join(OUT, 'desktop'))
      } else {
        console.log(`Rendering ${CHECKPOINTS.length} desktop checkpoints…`)
        desktopEntries = await shootSet(desktop, CHECKPOINTS, path.join(OUT, 'desktop'))
      }
    } else {
      // keep the desktop page functional for the manifest fetch
      await desktop.goto(`${BASE}/?p=0.06&dpr=1`, { waitUntil: 'load' }).catch(() => null)
      await pageReady(desktop).catch(() => null)
    }

    /* --------------------------------------------- fps measurement */
    let fpsExplode = null
    let fpsDepth = null
    let fpsHero = null
    if (only === 'all' || only === 'desktop') {
      const fpsAt = async (p) => {
        await desktop.evaluate((v) => window.__SUBMARINER__.setProgress(v), p)
        await desktop.waitForTimeout(500)
        return measureFps(desktop)
      }
      fpsExplode = await fpsAt(0.46)
      fpsDepth = await fpsAt(0.9)
      fpsHero = await fpsAt(0.06)
      console.log(`fps hero=${fpsHero} explosion=${fpsExplode} depth=${fpsDepth}`)
    }

    /* ------------------------------------------------------- mobile */
    let mobileEntries = []
    let fpsMobile = null
    if (!quick && (only === 'all' || only === 'mobile')) {
      const mobileCtx = await browser.newContext({
        viewport: { width: 1080, height: 1920 },
        deviceScaleFactor: 1,
        isMobile: true,
        hasTouch: true,
      })
      const mobile = await mobileCtx.newPage()
      mobile.on('pageerror', (err) => console.log(`  [mobile pageerror] ${err.message}`))
      console.log(`Rendering ${MOBILE_POSES.length} mobile poses…`)
      mobileEntries = await shootSet(mobile, MOBILE_POSES, path.join(OUT, 'mobile'))
      try {
        await mobile.evaluate((v) => window.__SUBMARINER__.setProgress(v), 0.46)
        await mobile.waitForTimeout(500)
        fpsMobile = await measureFps(mobile)
      } catch {
        fpsMobile = null
      }
      await mobileCtx.close()
    }

    /* ------------------------------------------------------- plates */
    let plateEntries = []
    if (!quick && (only === 'all' || only === 'plates')) {
      console.log(`Rendering ${PLATES.length} clean plates…`)
      plateEntries = await shootSet(desktop, PLATES, path.join(OUT, 'plates'), { plate: true })
      // restore visible watch for any further use
      await desktop.evaluate(() => (window.__SUBMARINER__.hidden = false)).catch(() => {})
    }

    /* ---------------------------------------------------- manifest */
    const { manifest } = await frameManifest(desktop)
    const manifestFile = path.join(OUT, 'manifest.json')
    // merge with an existing manifest so partial re-runs keep earlier sets
    let prior = null
    if (fs.existsSync(manifestFile)) {
      try {
        prior = JSON.parse(fs.readFileSync(manifestFile, 'utf-8'))
      } catch {
        prior = null
      }
    }
    const merged = (fresh, key) => (fresh.length ? fresh : prior?.[key] ?? [])
    const full = {
      generatedAt: new Date().toISOString(),
      base: BASE,
      framing: { desktop: '1920×1080', mobile: '1080×1920' },
      checkpointCount: CHECKPOINTS.length,
      watchManifest: manifest,
      performance: {
        fpsDesktopHero: fpsHero ?? prior?.performance?.fpsDesktopHero ?? null,
        fpsDesktopExplosion: fpsExplode ?? prior?.performance?.fpsDesktopExplosion ?? null,
        fpsDesktopDepth: fpsDepth ?? prior?.performance?.fpsDesktopDepth ?? null,
        fpsMobileExplosion: fpsMobile ?? prior?.performance?.fpsMobileExplosion ?? null,
      },
      desktop: merged(desktopEntries, 'desktop'),
      mobile: merged(mobileEntries, 'mobile'),
      plates: merged(plateEntries, 'plates'),
    }
    fs.writeFileSync(manifestFile, JSON.stringify(full, null, 2))
    console.log(`Manifest: ${path.relative(ROOT, manifestFile)}`)
    await desktopCtx.close()
  } finally {
    await browser.close()
  }
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
