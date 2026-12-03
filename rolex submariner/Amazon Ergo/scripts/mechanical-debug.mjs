import { chromium } from 'playwright';
const browser = await chromium.launch({ headless: true, args: ['--use-angle=swiftshader', '--enable-webgl'] });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
page.on('pageerror', e=>console.log('PAGEERROR',e.message));
await page.goto('http://localhost:4173?debug=1', { waitUntil: 'networkidle' });
await page.waitForFunction(() => window.__SUBMARINER__);
await page.evaluate(() => { window.__SUBMARINER__.pause(); window.__SUBMARINER__.setTime(42); });
for (const p of [0.46, 0.58, 0.23, 0.26]) {
  await page.evaluate((value) => { window.__SUBMARINER__.seek(value); window.__SUBMARINER__.skipEntrance(); }, p);
  await page.waitForTimeout(1500);
  console.log(p, JSON.stringify(await page.evaluate(() => ({ progress: window.__SUBMARINER__.inspect().progress, pose: window.__SUBMARINER__.inspect().mechanicalPose, crystal: window.__SUBMARINER__.components().crystal.position, dial: window.__SUBMARINER__.components().dial.position, calendar: window.__SUBMARINER__.components().calendar.position, minute: window.__SUBMARINER__.components().minuteHand.position }))));
}
await browser.close();
