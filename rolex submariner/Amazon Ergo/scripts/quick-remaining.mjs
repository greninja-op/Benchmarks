import { chromium } from 'playwright';
const browser = await chromium.launch({ headless: true, args: ['--use-angle=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
await page.goto('http://localhost:5188', { waitUntil: 'networkidle', timeout: 60000 });
await page.waitForFunction(() => window.__SUBMARINER__, { timeout: 30000 });
await page.evaluate(() => { window.__SUBMARINER__.pause(); window.__SUBMARINER__.setTime(42); });
for (const p of [0.90, 0.93, 0.95, 0.97, 0.99, 1]) {
  await page.evaluate((value) => { window.__SUBMARINER__.seek(value); window.__SUBMARINER__.skipEntrance(); }, p);
  await page.waitForTimeout(500);
  const name = `phase-p${String(Math.round(p * 100)).padStart(3, '0')}-v002.png`;
  await page.screenshot({ path: `qa/screenshots/desktop/${name}` });
  console.log(name, await page.evaluate(() => document.querySelector('canvas')?.dataset.fps));
}
await browser.close();
