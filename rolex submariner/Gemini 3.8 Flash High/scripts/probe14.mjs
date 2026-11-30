import { chromium } from '@playwright/test'
import { writeFileSync } from 'node:fs'
const browser = await chromium.launch({ headless: false })
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } })
await page.goto('http://localhost:5173', { waitUntil: 'networkidle' })
await page.waitForFunction(() => window.__sub && window.__sub.state().draws > 0, null, { timeout: 30000 })
const data = await page.evaluate(() => window.__sub.dumpTexture('bezelInsertDisc'))
if (data.startsWith('data:image')) {
  writeFileSync('qa/calibration/insert-canvas.png', Buffer.from(data.split(',')[1], 'base64'))
  console.log('saved insert-canvas.png', data.length)
} else {
  console.log('no data:', data.slice(0, 80))
}
await browser.close()
