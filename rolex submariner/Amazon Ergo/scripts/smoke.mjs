import { chromium } from 'playwright';

const browser = await chromium.launch({ headless: true, args: ['--use-angle=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
page.on('console', (message) => console.log('CONSOLE', message.type(), message.text()));
page.on('pageerror', (error) => console.log('PAGEERROR', error.message));
await page.goto('http://localhost:5188', { waitUntil: 'networkidle', timeout: 60000 });
await page.waitForFunction(() => window.__SUBMARINER__, { timeout: 30000 }).catch((error) => console.log('NO API', error.message));
console.log('api', await page.evaluate(() => window.__SUBMARINER__?.inspect()));
await page.evaluate(() => { window.__SUBMARINER__?.seek(0); window.__SUBMARINER__?.setTime(42); window.__SUBMARINER__?.skipEntrance(); });
await page.waitForTimeout(1200);
await page.evaluate(() => window.__SUBMARINER__?.skipEntrance());
console.log('settled', await page.evaluate(() => ({ inspect: window.__SUBMARINER__?.inspect(), root: window.__SUBMARINER__?.components()?.watchRoot })));
await page.evaluate(() => window.__SUBMARINER__?.pause());
await page.waitForTimeout(100);
await page.screenshot({ path: 'qa/screenshots/desktop/initial-v001.png' });
console.log(await page.evaluate(() => ({ title: document.title, body: document.body.innerText.slice(0, 200), loader: document.querySelector('.loader')?.className })));
await browser.close();
