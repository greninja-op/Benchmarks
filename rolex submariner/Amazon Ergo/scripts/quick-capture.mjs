import { chromium } from 'playwright';

const browser = await chromium.launch({ headless: true, args: ['--use-angle=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
page.on('pageerror', (error) => console.log('PAGEERROR', error.message));
await page.goto('http://localhost:5188', { waitUntil: 'networkidle', timeout: 60000 });
await page.waitForFunction(() => window.__SUBMARINER__, { timeout: 30000 });
await page.evaluate(() => { window.__SUBMARINER__.pause(); window.__SUBMARINER__.setTime(42); });
const checkpoints = [0, 0.03, 0.06, 0.1, 0.12, 0.14, 0.16, 0.18, 0.21, 0.23, 0.26, 0.28, 0.30, 0.32, 0.34, 0.36, 0.39, 0.42, 0.46, 0.49, 0.52, 0.55, 0.58, 0.59, 0.63, 0.67, 0.70, 0.72, 0.75, 0.77, 0.80, 0.82, 0.84, 0.87, 0.90, 0.93, 0.95, 0.97, 0.99, 1];
for (const p of checkpoints) {
  await page.evaluate((value) => { window.__SUBMARINER__.seek(value); window.__SUBMARINER__.skipEntrance(); }, p);
  await page.waitForTimeout(260);
  const name = `phase-p${String(Math.round(p * 100)).padStart(3, '0')}-v002.png`;
  await page.screenshot({ path: `qa/screenshots/desktop/${name}` });
  const info = await page.evaluate(() => ({ inspect: window.__SUBMARINER__.inspect(), fps: document.querySelector('canvas')?.dataset.fps, root: window.__SUBMARINER__.components().watchRoot }));
  console.log(name, JSON.stringify(info));
}
await browser.close();
