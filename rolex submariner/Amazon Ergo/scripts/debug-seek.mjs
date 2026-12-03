import { chromium } from 'playwright';
const browser = await chromium.launch({ headless: true, args: ['--use-angle=swiftshader', '--enable-webgl'] });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
page.on('pageerror', e=>console.log('PAGEERROR',e.message));
page.on('console', m=>{if(m.type()==='error'||m.type()==='warning') console.log('CONSOLE',m.type(),m.text())});
await page.goto(process.env.QA_URL ?? 'http://localhost:4173?debug=1', { waitUntil: 'networkidle' });
await page.waitForFunction(() => window.__SUBMARINER__);
await page.evaluate(() => { window.__SUBMARINER__.pause(); window.__SUBMARINER__.setTime(42); });
for (const p of [0.58, 0.13, 0.15, 0.17, 0.23, 0.26, 0.87]) {
  await page.evaluate((value) => { window.__SUBMARINER__.seek(value); window.__SUBMARINER__.skipEntrance(); }, p);
  await page.waitForTimeout(800);
  console.log(p, await page.evaluate(() => ({ progress: window.__SUBMARINER__.inspect().progress, target: window.__SUBMARINER__.inspect().targetProgress, scroll: scrollY, max: document.documentElement.scrollHeight - innerHeight, pose: window.__SUBMARINER__.inspect().mechanicalPose, roots: window.__SUBMARINER__.inspect().roots, water: window.__SUBMARINER__.inspect().waterState, debug: window.__SUBMARINER__.inspect().watchDebug })));
}
await browser.close();
