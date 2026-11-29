import { chromium } from '@playwright/test'
const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } })
const logs = []
page.on('console', (m) => logs.push(`[${m.type()}] ${m.text()}`))
page.on('pageerror', (e) => logs.push(`[pageerror] ${String(e?.stack ?? e)}`))
await page.goto('http://localhost:5173', { waitUntil: 'domcontentloaded', timeout: 60000 })
await page.waitForTimeout(9000)
console.log(logs.slice(0, 40).join('\n'))
const hasSub = await page.evaluate(() => typeof window.__sub)
console.log('hasSub:', hasSub)
await browser.close()
