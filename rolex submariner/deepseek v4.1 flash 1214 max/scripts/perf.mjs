/**
 * PROJECT SUBMARINER — measured render performance.
 *
 * Samples requestAnimationFrame cadence at the heaviest scroll poses and
 * records draw calls, triangles, programs and frame-time percentiles. This is
 * a headless-Chromium measurement on the host GPU, not a claim about every
 * device. Writes qa/performance/performance-report.json.
 *
 * Usage: node scripts/perf.mjs [--url http://127.0.0.1:5173/] [--seconds 4]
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
const seconds = Number(opt('seconds', '4'));

const POSES = [
  [0.06, 'hero'],
  [0.26, 'crown'],
  [0.46, 'front-explosion'],
  [0.52, 'rear-explosion'],
  [0.67, 'chromalight'],
  [0.84, 'impact'],
  [0.90, 'underwater'],
];

const browser = await chromium.launch({
  executablePath: CHROME,
  headless: true,
  args: ['--force_high_performance_gpu', '--ignore-gpu-blocklist', '--enable-gpu-rasterization', '--enable-zero-copy', '--hide-scrollbars', '--mute-audio', '--disable-background-timer-throttling', '--disable-renderer-backgrounding'],
});
const context = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
const page = await context.newPage();
await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 90000 });
await page.waitForFunction(() => window.__INSPECT__?.isReady === true, null, { timeout: 90000 });
await page.waitForTimeout(1800);
await page.evaluate(() => window.__INSPECT__.setClock(4.2));

const samples = [];
for (const [progress, label] of POSES) {
  await page.evaluate(p => window.__INSPECT__.seek(p), progress);
  await page.waitForTimeout(700); // warm up shaders / caches
  const measured = await page.evaluate(async (durationMs) => {
    const deltas = [];
    let last = performance.now();
    const start = last;
    await new Promise(resolve => {
      const tick = now => {
        deltas.push(now - last);
        last = now;
        if (now - start < durationMs) requestAnimationFrame(tick);
        else resolve();
      };
      requestAnimationFrame(tick);
    });
    const sorted = deltas.slice(1).sort((a, b) => a - b);
    const pick = q => sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * q))] ?? 0;
    const mean = sorted.reduce((sum, value) => sum + value, 0) / Math.max(1, sorted.length);
    const stats = window.__INSPECT__.getStats();
    return {
      frames: sorted.length,
      meanFrameMs: +mean.toFixed(2),
      p50FrameMs: +pick(0.5).toFixed(2),
      p95FrameMs: +pick(0.95).toFixed(2),
      maxFrameMs: +pick(1).toFixed(2),
      meanFps: +(1000 / mean).toFixed(1),
      p95Fps: +(1000 / pick(0.95)).toFixed(1),
      drawCalls: stats.drawCalls,
      triangles: stats.triangles,
      programs: stats.programs,
      geometries: stats.geometries,
      textures: stats.textures,
      pixelRatio: stats.pixelRatio,
      canvas: stats.canvas,
      renderer: stats.renderer,
      webglVersion: stats.webglVersion,
      ua: stats.ua,
    };
  }, seconds * 1000);
  samples.push({ progress, label, ...measured });
  console.log(`${label.padEnd(16)} p=${progress.toFixed(2)} mean ${measured.meanFps} fps · p95 ${measured.p95Fps} fps · ${measured.drawCalls} calls · ${measured.triangles} tris`);
}

const report = {
  generatedAt: new Date().toISOString(),
  url,
  chrome: CHROME,
  viewport: { width: 1920, height: 1080 },
  secondsPerPose: seconds,
  note: 'Headless Chromium on the host GPU. Frame cadence is capped by the compositor; treat these as relative cost measurements, not device guarantees.',
  samples,
};
await mkdir('qa/performance', { recursive: true });
await writeFile('qa/performance/performance-report.json', JSON.stringify(report, null, 2) + '\n');
console.log('\nWrote qa/performance/performance-report.json');
await browser.close();
