/**
 * PROJECT SUBMARINER — browser acceptance QA.
 *
 * Exercises the real page (not just the pure timeline): boot/intro, native
 * scroll, chapter navigation, reduced-motion reading view, determinism,
 * WebGL health and console/network cleanliness. Writes qa/reports/browser-test.json.
 *
 * Usage: node scripts/qa.mjs [--url http://127.0.0.1:5173/]
 */
import { chromium } from 'playwright-core';
import { mkdir, writeFile } from 'node:fs/promises';

const CHROME = process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const args = process.argv.slice(2);
const opt = (name, fallback) => {
  const i = args.indexOf('--' + name);
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
};
const url = opt('url', 'http://127.0.0.1:5173/');

const results = [];
const record = (name, ok, detail) => {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ' — ' + detail : ''}`);
};

const browser = await chromium.launch({
  executablePath: CHROME,
  headless: true,
  args: ['--force_high_performance_gpu', '--ignore-gpu-blocklist', '--enable-gpu-rasterization', '--hide-scrollbars', '--mute-audio', '--disable-background-timer-throttling', '--disable-renderer-backgrounding'],
});

const consoleErrors = [];
const pageErrors = [];
const failedRequests = [];

async function newPage(viewport, options = {}) {
  const context = await browser.newContext({ viewport, deviceScaleFactor: 1, ...options });
  const page = await context.newPage();
  page.on('console', message => { if (message.type() === 'error') consoleErrors.push(message.text()); });
  page.on('pageerror', error => pageErrors.push(error.message));
  page.on('response', response => {
    if (response.status() >= 400 && response.url().startsWith(url)) failedRequests.push(`${response.status()} ${response.url()}`);
  });
  return { context, page };
}

try {
  // ---- 1. Boot, intro, settled hero -------------------------------------
  const { context, page } = await newPage({ width: 1440, height: 900 });
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 90000 });
  await page.waitForFunction(() => window.__INSPECT__?.isReady === true, null, { timeout: 90000 });
  const first = await page.evaluate(() => window.__INSPECT__.getState());
  await page.waitForTimeout(2600);
  const settled = await page.evaluate(() => window.__INSPECT__.getState());
  record('boot: intro starts below the hero', first.progress < 0.06, `first sample p=${first.progress.toFixed(4)}`);
  record('boot: settles at the hero pose', Math.abs(settled.progress - 0.06) < 0.005 && settled.runtime.introDone === true, `p=${settled.progress.toFixed(4)} scrollY=${settled.runtime.scrollY ?? 'n/a'}`);

  // ---- 2. Native scroll drives the timeline -----------------------------
  await page.evaluate(() => window.scrollTo({ top: Math.round((document.documentElement.scrollHeight - innerHeight) * 0.45), behavior: 'instant' }));
  let scrolled = null;
  for (let i = 0; i < 40; i += 1) {
    await page.waitForTimeout(150);
    scrolled = await page.evaluate(() => window.__INSPECT__.getState());
    if (scrolled.progress > 0.2) break;
  }
  record('scroll: native scroll advances progress', scrolled.progress > 0.2, `p=${scrolled.progress.toFixed(4)}`);

  // ---- 3. Deterministic seek -------------------------------------------
  // Wait for the rendered frame to catch up with the seek before reading the
  // renderer's counters, otherwise getStats() can still describe the prior pose.
  const sample = async () => page.evaluate(async () => {
    const s = window.__INSPECT__.seek(0.46);
    await window.__INSPECT__.screenshotReady();
    const stats = window.__INSPECT__.getStats();
    return { p: s.progress, calls: stats.drawCalls, tris: stats.triangles };
  });
  const a = await sample();
  await page.waitForTimeout(300);
  const b = await sample();
  record('determinism: same seek -> same pose', Math.abs(a.p - b.p) < 1e-6 && a.calls === b.calls && a.tris === b.tris, `p=${a.p.toFixed(4)} calls=${a.calls}/${b.calls} tris=${a.tris}/${b.tris}`);

  // ---- 4. Chapter dialog ------------------------------------------------
  await page.evaluate(() => window.__INSPECT__.seek(0.06));
  await page.waitForTimeout(200);
  await page.click('[data-action="chapters"], #chapter-menu-trigger, .chapters-button');
  await page.waitForTimeout(350);
  const dialog = await page.evaluate(() => {
    const el = document.querySelector('dialog[open]');
    return el ? { open: true, rows: el.querySelectorAll('button, a').length, text: el.textContent.slice(0, 120) } : { open: false };
  });
  record('chapters: dialog opens with 11 rows', dialog.open && dialog.rows >= 11, `rows=${dialog.rows}`);
  if (dialog.open) {
    await page.evaluate(() => {
      const rows = [...document.querySelectorAll('dialog[open] button, dialog[open] a')];
      const target = rows.find(row => /chromalight/i.test(row.textContent || ''));
      target?.click();
    });
    await page.waitForTimeout(600);
    const jumped = await page.evaluate(() => window.__INSPECT__.getState());
    record('chapters: row jumps to its phase', jumped.phase === 'chromalight', `phase=${jumped.phase} p=${jumped.progress.toFixed(4)}`);
    await page.keyboard.press('Escape');
  }

  // ---- 5. WebGL + pixels ------------------------------------------------
  const stats = await page.evaluate(() => window.__INSPECT__.getStats());
  record('webgl: WebGL2 context active', /WebGL 2/.test(String(stats.webglVersion)), `${stats.webglVersion} · ${stats.renderer}`);
  record('webgl: draw calls within budget', stats.drawCalls > 0 && stats.drawCalls <= 160, `calls=${stats.drawCalls} tris=${stats.triangles}`);
  const probe = await page.evaluate(() => window.__INSPECT__.probePixels());
  record(
    'pixels: frame is live, not blank or NaN',
    probe.glLost === false && probe.webglError === 0 && probe.distinctColors > 50 && probe.stdDevLuma > 2,
    `mean=${probe.meanLuma} sd=${probe.stdDevLuma} colors=${probe.distinctColors} glError=${probe.webglError}`,
  );

  // ---- 6. Reduced motion ------------------------------------------------
  await page.evaluate(() => window.__INSPECT__.setReducedMotion(true));
  await page.waitForTimeout(700);
  const reduced = await page.evaluate(() => ({
    reduced: window.__INSPECT__.getState().runtime.reducedMotion,
    journey: !!document.querySelector('.journey'),
    reading: !!document.querySelector('.reduced-reading, .reduced-root'),
    height: document.documentElement.scrollHeight,
  }));
  record('reduced: reading view replaces the film', reduced.reduced === true && reduced.journey === false && reduced.reading === true, `height=${reduced.height}`);
  await page.evaluate(() => window.__INSPECT__.setReducedMotion(false));
  await page.waitForTimeout(700);
  const restored = await page.evaluate(() => ({ journey: !!document.querySelector('.journey'), p: window.__INSPECT__.getState().progress }));
  record('reduced: motion mode restores the film', restored.journey === true, `p=${restored.p.toFixed(4)}`);

  // ---- 7. Mobile layout -------------------------------------------------
  const mobile = await newPage({ width: 390, height: 844 }, { isMobile: true, hasTouch: true });
  await mobile.page.goto(url, { waitUntil: 'domcontentloaded', timeout: 90000 });
  await mobile.page.waitForFunction(() => window.__INSPECT__?.isReady === true, null, { timeout: 90000 });
  await mobile.page.waitForTimeout(1500);
  const overflow = await mobile.page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  record('mobile: no horizontal overflow', overflow <= 1, `overflow=${overflow}px`);
  await mobile.context.close();

  await context.close();
} catch (error) {
  record('harness: completed without throwing', false, error.message);
} finally {
  await browser.close();
}

record('console: no console errors', consoleErrors.length === 0, consoleErrors.slice(0, 3).join(' | '));
record('console: no page errors', pageErrors.length === 0, pageErrors.slice(0, 3).join(' | '));
record('network: no failed same-origin requests', failedRequests.length === 0, failedRequests.slice(0, 3).join(' | '));

const passed = results.filter(result => result.ok).length;
const report = {
  generatedAt: new Date().toISOString(),
  url,
  chrome: CHROME,
  passed,
  total: results.length,
  ok: passed === results.length,
  results,
  consoleErrors,
  pageErrors,
  failedRequests,
};
await mkdir('qa/reports', { recursive: true });
await writeFile('qa/reports/browser-test.json', JSON.stringify(report, null, 2) + '\n');
console.log(`\n${passed}/${results.length} checks passed -> qa/reports/browser-test.json`);
process.exitCode = report.ok ? 0 : 1;
