import { chromium } from 'playwright';
import fs from 'node:fs';

const BASE = process.env.URL ?? 'http://localhost:3087';
const CHECKPOINTS = [0,0.03,0.06,0.10,0.12,0.14,0.16,0.18,0.21,0.23,0.26,0.28,0.30,0.32,0.34,0.36,0.39,0.42,0.46,0.49,0.52,0.55,0.58,0.59,0.63,0.67,0.70,0.72,0.75,0.77,0.80,0.82,0.84,0.87,0.90,0.93,0.95,0.97,0.99,1.0];

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push(String(e)));
await page.goto(BASE, { waitUntil: 'networkidle' });
await page.waitForTimeout(6000);
fs.mkdirSync('qa/screenshots/desktop', { recursive: true });
fs.mkdirSync('qa/screenshots/mobile', { recursive: true });
for (const p of CHECKPOINTS) {
  await page.evaluate((v) => {
    const h = document.documentElement;
    window.scrollTo(0, v * (h.scrollHeight - h.clientHeight));
  }, p);
  await page.waitForTimeout(1200);
  const tag = `p${String(Math.round(p * 100)).padStart(3, '0')}`;
  await page.screenshot({ path: `qa/screenshots/desktop/phase-all-${tag}.png` });
  const state = await page.evaluate(() => (window).__SUBMARINER__?.progress ?? -1);
  console.log(tag, 'progress=', state);
}
await page.setViewportSize({ width: 1080, height: 1920 });
for (const p of [0, 0.18, 0.36, 0.59, 0.80, 0.87, 1.0]) {
  await page.evaluate((v) => {
    const h = document.documentElement;
    window.scrollTo(0, v * (h.scrollHeight - h.clientHeight));
  }, p);
  await page.waitForTimeout(1200);
  await page.screenshot({ path: `qa/screenshots/mobile/phase-all-p${String(Math.round(p * 100)).padStart(3, '0')}.png` });
}
fs.writeFileSync('qa/reports/console-errors.json', JSON.stringify(errors, null, 2));
console.log('console errors:', errors.length);
await browser.close();
