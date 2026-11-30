/** Replicates the publisher's capture flow (SwiftShader) to smoke-test capture mode. */
import { createServer } from 'node:http'
import { createReadStream } from 'node:fs'
import { lstat } from 'node:fs/promises'
import { extname, join, resolve } from 'node:path'
import { chromium } from 'playwright'

const folder = process.argv[2]
const page = process.argv[3] ?? '/?p=0.06&capture=1&dpr=1'

const mime = {
  '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css',
  '.json': 'application/json', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png',
  '.woff': 'font/woff', '.woff2': 'font/woff2',
}
const isFile = async (path) => (await lstat(path).catch(() => {}))?.isFile() ?? false

const root = await resolve(folder)
const server = createServer(async (req, res) => {
  try {
    const pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname)
    const path = await resolve(root + (pathname.endsWith('/') ? pathname + 'index.html' : pathname))
    if (!path.startsWith(root) || !(await isFile(path))) throw Error('nf')
    res.writeHead(200, { 'Content-Type': mime[extname(path)] ?? 'application/octet-stream' })
    createReadStream(path).on('error', () => res.destroy()).pipe(res)
  } catch {
    res.writeHead(404)
    res.end()
  }
})
await new Promise((done) => server.listen(0, '127.0.0.1', done))
const origin = 'http://127.0.0.1:' + server.address().port
console.log('serving', root, 'at', origin)

const browser = await chromium.launch({
  args: ['--enable-webgl', '--enable-unsafe-swiftshader', '--use-angle=swiftshader'],
})
try {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const page2 = await context.newPage()
  await page2.goto(origin + page, { waitUntil: 'load', timeout: 35000 })
  const t0 = Date.now()

  // loading-selector wait (veil visible → hidden), like the publisher
  await page2.waitForFunction(
    (extra) => {
      const visible = (node) => {
        const rect = node.getBoundingClientRect()
        const style = getComputedStyle(node)
        return rect.width > 12 && rect.height > 10 && rect.right > 0 && rect.bottom > 0 &&
          rect.left < innerWidth && rect.top < innerHeight && style.visibility !== 'hidden' &&
          Number(style.opacity) > 0.02
      }
      const content = [...document.querySelectorAll('h1, h2, main, [role=main], canvas, svg, video, img')]
      return [...document.querySelectorAll(extra)].every((n) => !visible(n)) &&
        content.some((node) => visible(node))
    },
    '#veil',
    { timeout: 32000 },
  )
  console.log('readiness passed in', Date.now() - t0, 'ms')

  await page2.evaluate(() => Promise.race([document.fonts.ready, new Promise((d) => setTimeout(d, 1500))]))
  await page2.evaluate(() => new Promise((d) => requestAnimationFrame(() => requestAnimationFrame(d))))

  const t1 = Date.now()
  const image = await page2.screenshot({ type: 'png', timeout: 18000, animations: 'allow' })
  console.log('screenshot OK in', Date.now() - t1, 'ms —', image.length, 'bytes')
  const fs = await import('node:fs')
  fs.writeFileSync('captures/publish-smoke.png', image)
  console.log('saved captures/publish-smoke.png')

  // sample center pixels to confirm the watch rendered
  const probe = await page2.evaluate(() => {
    const gl = document.querySelector('#stage canvas')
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
    return { center: avg(c2d.width / 2, c2d.height / 2, 30) }
  })
  console.log('center pixels:', JSON.stringify(probe))
  await context.close()
} finally {
  await browser.close()
  server.closeAllConnections()
  await new Promise((d) => server.close(d))
}
