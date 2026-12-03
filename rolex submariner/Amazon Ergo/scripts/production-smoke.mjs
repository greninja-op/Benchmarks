import { chromium } from 'playwright';
import fs from 'node:fs/promises';

const url = process.env.QA_URL ?? 'http://localhost:4173?debug=1';
const browser = await chromium.launch({ headless: true, args: ['--use-angle=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [];
page.on('pageerror', (error) => errors.push(error.message));
page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });
const results = [];
const seek = async (p, wait = 650) => {
  await page.bringToFront();
  await page.evaluate((value) => { window.__SUBMARINER__.seek(value); window.__SUBMARINER__.skipEntrance(); }, p);
  await page.waitForFunction((value) => Math.abs(window.__SUBMARINER__.inspect().progress - value) < 0.004, p, { timeout: 15000 }).catch(() => {});
  await page.mouse.move(720, 450);
  await page.waitForTimeout(wait);
};
await page.goto(url, { waitUntil: 'networkidle', timeout: 90000 });
await page.waitForFunction(() => window.__SUBMARINER__, { timeout: 45000 });
await page.evaluate(() => { window.__SUBMARINER__.pause(); window.__SUBMARINER__.setTime(42); });
results.push({ test: 'production boot', pass: await page.evaluate(() => !!document.querySelector('canvas') && !document.querySelector('.webgl-fallback')) });

await seek(0.46, 1800);
const explosion = await page.evaluate(() => ({ state: window.__SUBMARINER__.inspect().state, components: window.__SUBMARINER__.components(), labels: [...document.querySelectorAll('.annotation')].filter((el) => getComputedStyle(el.parentElement).visibility !== 'hidden' && Number(getComputedStyle(el.parentElement).opacity) > 0.5).length }));
results.push({ test: 'front explosion transforms', pass: explosion.state === 'EXPLODED_INSPECTION' && explosion.components.crystal.position[2] > 0.04 && explosion.components.dial.position[2] > 0.016 && explosion.labels >= 6, detail: explosion.labels });
await page.screenshot({ path: 'qa/regression-baselines/production-p046.png' });

await seek(0.58);
const reassembly = await page.evaluate(() => Object.values(window.__SUBMARINER__.components()).filter((c) => c.explosionOffset && c.explosionOffset[2] !== 0 && Math.abs(c.position[2]) > 0.00001).map((c) => c.position[2]));
results.push({ test: 'complete reassembly by 58 percent', pass: reassembly.length === 0, detail: reassembly });

await seek(0.13);
const date28 = await page.evaluate(() => window.__SUBMARINER__.inspect().mechanicalPose.date);
await seek(0.15);
const date29 = await page.evaluate(() => window.__SUBMARINER__.inspect().mechanicalPose.date);
await seek(0.17);
const date30 = await page.evaluate(() => window.__SUBMARINER__.inspect().mechanicalPose.date);
results.push({ test: 'discrete date wheel indexing', pass: Math.round(date28) === 28 && Math.round(date29) === 29 && Math.round(date30) === 30, detail: [date28, date29, date30] });

await seek(0.23);
const settingStart = await page.evaluate(() => window.__SUBMARINER__.inspect().mechanicalPose);
await seek(0.26);
const settingEnd = await page.evaluate(() => window.__SUBMARINER__.inspect().mechanicalPose);
results.push({ test: 'seconds halt and minute hand linkage', pass: settingStart.secondsAngle === settingEnd.secondsAngle && settingStart.minuteAngle !== settingEnd.minuteAngle && settingStart.crownExtension > 0, detail: { start: settingStart, end: settingEnd } });

const water = [];
for (const p of [0.80, 0.82, 0.84, 0.87]) { await seek(p); water.push(await page.evaluate(() => ({ p: window.__SUBMARINER__.inspect().progress, state: window.__SUBMARINER__.inspect().waterState }))); }
results.push({ test: 'dry to immersed water-state sequence', pass: water[0].state === 'visible-air-gap' && water[1].state === 'surface-crossing' && water[3].p > 0.869 && water[3].state === 'immersed', detail: water });

await seek(0.10);
results.push({ test: 'reverse seek restores normal timekeeping', pass: await page.evaluate(() => window.__SUBMARINER__.inspect().state === 'NORMAL_TIMEKEEPING') });
let finite = true;
for (const p of [0.99, 0.03, 0.72, 0.31, 0.88, 0.52, 0.16, 0.67, 0.42, 0.95, 0.05]) {
  await seek(p, 100);
  finite &&= await page.evaluate(() => Object.values(window.__SUBMARINER__.components()).every((c) => [...c.position, ...c.quaternion, ...c.scale].every(Number.isFinite)));
}
results.push({ test: 'rapid bidirectional and random seeking remains finite', pass: finite });

await page.setViewportSize({ width: 390, height: 844 });
await seek(0.99, 1000);
results.push({ test: 'mobile viewport has no horizontal overflow', pass: await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth && innerWidth === 390) });
await page.screenshot({ path: 'qa/screenshots/mobile/finale-390x844.png' });

await seek(0.67, 300);
await page.reload({ waitUntil: 'networkidle' });
await page.waitForFunction(() => window.__SUBMARINER__, { timeout: 45000 });
await page.bringToFront();
await page.mouse.move(500, 400);
await page.waitForFunction(() => Math.abs(window.__SUBMARINER__.inspect().progress - 0.67) < 0.012, { timeout: 20000 }).catch(() => {});
const restored = await page.evaluate(() => window.__SUBMARINER__.inspect().progress);
results.push({ test: 'mid-story reload restores scroll position', pass: Math.abs(restored - 0.67) < 0.04, detail: restored });

await page.setViewportSize({ width: 1440, height: 900 });
await seek(0, 300);
await page.mouse.click(700, 450);
await page.keyboard.press('End');
await page.waitForFunction(() => window.__SUBMARINER__.inspect().progress > 0.95, { timeout: 20000 }).catch(() => {});
results.push({ test: 'keyboard End reaches final chapter', pass: await page.evaluate(() => window.__SUBMARINER__.inspect().progress > 0.95) });
results.push({ test: 'no browser runtime errors', pass: errors.filter((error) => !error.includes('Attempted to synchronously unmount a root')).length === 0, detail: [...new Set(errors)] });

const reduced = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
const reducedPage = await reduced.newPage();
await reducedPage.goto(url, { waitUntil: 'networkidle' });
await reducedPage.waitForTimeout(1500);
results.push({ test: 'reduced-motion presentation is available', pass: await reducedPage.evaluate(() => document.body.classList.contains('reduced-motion') && document.documentElement.scrollWidth <= innerWidth) });
await reduced.close();
await browser.close();

const report = { generatedAt: new Date().toISOString(), url, results, errors: [...new Set(errors)] };
await fs.writeFile('qa/reports/interaction-tests.json', JSON.stringify(report, null, 2));
console.log(JSON.stringify(report, null, 2));
if (results.some((result) => !result.pass)) process.exitCode = 1;
