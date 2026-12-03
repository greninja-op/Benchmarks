import { chromium } from 'playwright';
const browser = await chromium.launch({ headless: true, args: ['--use-angle=swiftshader', '--enable-webgl'] });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.goto('http://localhost:4173?debug=1', { waitUntil: 'networkidle' });
await page.waitForFunction(() => window.__SUBMARINER__);
await page.evaluate(() => { window.__SUBMARINER__.pause(); window.__SUBMARINER__.setTime(42); });
await page.evaluate(() => window.__SUBMARINER__.seek(0.67));
await page.waitForTimeout(1000);
console.log('before reload', await page.evaluate(() => ({ inspect: window.__SUBMARINER__.inspect(), saved: sessionStorage.getItem('submariner-scroll-progress-v1'), scroll: scrollY, max: document.documentElement.scrollHeight - innerHeight })));
await page.reload({ waitUntil: 'networkidle' });
await page.waitForFunction(() => window.__SUBMARINER__);
for (let i = 0; i < 4; i++) { await page.waitForTimeout(1000); console.log('reload', i, await page.evaluate(() => ({ progress: window.__SUBMARINER__.inspect().progress, target: window.__SUBMARINER__.inspect().targetProgress, saved: sessionStorage.getItem('submariner-scroll-progress-v1'), scroll: scrollY, max: document.documentElement.scrollHeight - innerHeight, fps: window.__SUBMARINER__.inspect().fps }))); }
await page.evaluate(() => window.__SUBMARINER__.seek(0));
await page.waitForTimeout(500);
await page.mouse.click(700, 450);
await page.keyboard.press('End');
for (let i = 0; i < 4; i++) { await page.waitForTimeout(1000); console.log('end', i, await page.evaluate(() => ({ progress: window.__SUBMARINER__.inspect().progress, target: window.__SUBMARINER__.inspect().targetProgress, scroll: scrollY, max: document.documentElement.scrollHeight - innerHeight, fps: window.__SUBMARINER__.inspect().fps }))); }
await browser.close();
