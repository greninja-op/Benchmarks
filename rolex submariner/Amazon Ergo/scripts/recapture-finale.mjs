import { chromium } from 'playwright';
const mobile = process.argv.includes('--mobile');
const browser = await chromium.launch({ headless: true, args: ['--use-angle=swiftshader', '--enable-webgl'] });
const page = await browser.newPage({ viewport: mobile ? { width: 1080, height: 1920 } : { width: 1920, height: 1080 }, isMobile: mobile, hasTouch: mobile });
await page.goto(process.env.QA_URL ?? 'http://localhost:5188', { waitUntil: 'networkidle' });
await page.waitForFunction(() => window.__SUBMARINER__);
await page.evaluate(() => { window.__SUBMARINER__.pause(); window.__SUBMARINER__.setTime(42); });
for (const p of [0.99, 1]) {
  await page.evaluate((value) => { window.__SUBMARINER__.seek(value); window.__SUBMARINER__.skipEntrance(); }, p);
  await page.waitForTimeout(1000);
  const frame = `phase-11-p${String(Math.round(p * 100)).padStart(3, '0')}-${mobile ? 'mobile' : 'desktop'}-final.png`;
  await page.screenshot({ path: `${mobile ? 'qa/screenshots/mobile' : 'qa/keyframes'}/${frame}` });
}
await browser.close();
