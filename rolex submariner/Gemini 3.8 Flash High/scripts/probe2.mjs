import { chromium } from '@playwright/test'
const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } })
const logs = []
page.on('console', (m) => logs.push(`[${m.type()}] ${m.text()}`))
page.on('pageerror', (e) => logs.push(`[pageerror] ${String(e?.stack ?? e)}`))
await page.goto('http://localhost:5173/#minimal', { waitUntil: 'domcontentloaded', timeout: 60000 })
await page.waitForTimeout(5000)
console.log('--- minimal mode ---')
console.log(logs.slice(0, 20).join('\n'))
const canvasCount = await page.evaluate(() => document.querySelectorAll('canvas').length)
console.log('canvases:', canvasCount)
await browser.close()
