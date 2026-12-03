import { chromium } from 'playwright';
const browser = await chromium.launch({ headless: true, args: ['--use-angle=swiftshader', '--enable-webgl'] });
const page = await browser.newPage();
await page.goto('http://localhost:5188', { waitUntil: 'networkidle' });
await page.waitForFunction(() => window.__SUBMARINER__);
await page.evaluate(() => window.__SUBMARINER__.skipEntrance());
await page.waitForTimeout(1000);
console.log(JSON.stringify(await page.evaluate(() => window.__SUBMARINER__.inspect()), null, 2));
await browser.close();
