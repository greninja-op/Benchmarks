/**
 * PROJECT SUBMARINER — deterministic keyframe capture.
 *
 * Drives the running dev/preview server through the public inspection API
 * (`window.__INSPECT__`), seeks to canonical scroll checkpoints, and writes
 * WebP evidence plus a machine-readable keyframe manifest.
 *
 * Usage:
 *   node scripts/capture.mjs --mode all
 *   node scripts/capture.mjs --mode desktop --url http://127.0.0.1:5173/
 *   node scripts/capture.mjs --mode hero
 *
 * Modes: desktop | mobile | tablet | hero | all
 */
import { chromium } from 'playwright-core';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';

const CHROME = process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const args = process.argv.slice(2);
const opt = (name, fallback) => {
  const i = args.indexOf('--' + name);
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
};
const mode = opt('mode', 'all');
const url = opt('url', 'http://127.0.0.1:5173/');
const outRoot = opt('out', 'qa/screenshots');
const quality = Number(opt('quality', '88'));

/** Canonical checkpoints: progress -> stable evidence name. */
const CHECKPOINTS = [
  [0.06, 'phase-01-arrival-p0060-hero'],
  [0.12, 'phase-02-date-p0120-date-focus'],
  [0.14, 'phase-02-date-p0140-date-29'],
  [0.21, 'phase-03-crown-p0210-crown-unscrewed'],
  [0.26, 'phase-03-crown-p0260-time-setting'],
  [0.30, 'phase-03-crown-p0300-normal'],
  [0.32, 'phase-04-bezel-p0320-bezel-macro'],
  [0.36, 'phase-05-front-explosion-p0360-side-rest'],
  [0.39, 'phase-05-front-explosion-p0390-release'],
  [0.42, 'phase-05-front-explosion-p0420-layers'],
  [0.46, 'phase-05-front-explosion-p0460-explosion'],
  [0.52, 'phase-06-rear-reassembly-p0520-rear'],
  [0.55, 'phase-06-rear-reassembly-p0550-reassembly'],
  [0.58, 'phase-06-rear-reassembly-p0580-seated'],
  [0.63, 'phase-07-chromalight-p0630-dim'],
  [0.67, 'phase-07-chromalight-p0670-lume'],
  [0.70, 'phase-07-chromalight-p0700-hold'],
  [0.75, 'phase-08-pre-dive-p0750-wide'],
  [0.77, 'phase-08-pre-dive-p0770-water'],
  [0.80, 'phase-08-pre-dive-p0800-dry'],
  [0.82, 'phase-09-impact-p0820-contact'],
  [0.84, 'phase-09-impact-p0840-partial'],
  [0.87, 'phase-09-impact-p0870-immersed'],
  [0.90, 'phase-10-depth-p0900-depth'],
  [0.93, 'phase-10-depth-p0930-calm'],
  [0.95, 'phase-10-depth-p0950-rotate'],
  [0.99, 'phase-11-finale-p0990-upright'],
  [1.0, 'phase-11-finale-p1000-final'],
];

const MOBILE_POINTS = [0.06, 0.12, 0.21, 0.32, 0.36, 0.46, 0.52, 0.67, 0.80, 0.84, 0.90, 0.99];
const TABLET_POINTS = [0.06, 0.26, 0.46, 0.67, 0.84, 1.0];
const INTERMEDIATE_POINTS = [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1.0];

const VIEWPORTS = {
  desktop: { width: 1920, height: 1080, deviceScaleFactor: 1, isMobile: false, hasTouch: false },
  mobile: { width: 390, height: 844, deviceScaleFactor: 1, isMobile: true, hasTouch: true },
  tablet: { width: 834, height: 1112, deviceScaleFactor: 1, isMobile: true, hasTouch: true },
};

const LAUNCH_ARGS = [
  '--force_high_performance_gpu',
  '--ignore-gpu-blocklist',
  '--enable-gpu-rasterization',
  '--enable-zero-copy',
  '--hide-scrollbars',
  '--mute-audio',
  '--disable-background-timer-throttling',
  '--disable-renderer-backgrounding',
];

async function openPage(browser, viewport) {
  const context = await browser.newContext({ viewport, deviceScaleFactor: viewport.deviceScaleFactor, isMobile: viewport.isMobile, hasTouch: viewport.hasTouch });
  const page = await context.newPage();
  const logs = [];
  page.on('console', message => {
    if (message.type() === 'error') logs.push('[console] ' + message.text());
  });
  page.on('pageerror', error => logs.push('[pageerror] ' + error.message));
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 90000 });
  await page.waitForFunction(() => window.__INSPECT__?.isReady === true, null, { timeout: 90000 });
  await page.waitForTimeout(1600);
  // Freeze the ambient clock so every capture is byte-stable across runs.
  await page.evaluate(() => window.__INSPECT__.setClock(4.2));
  return { context, page, logs };
}

async function seek(page, progress) {
  await page.evaluate(p => window.__INSPECT__.seek(p), progress);
  await page.waitForTimeout(420);
}

async function readState(page) {
  return page.evaluate(() => {
    const inspect = window.__INSPECT__;
    const state = inspect.getState();
    const stats = inspect.getStats();
    return {
      progress: state.progress,
      phase: state.phase,
      pdfPage: state.pdfPage,
      mechanicalState: state.mechanicalState,
      date: state.date,
      crown: state.crown,
      bezel: state.bezel,
      clock: state.clock,
      camera: state.camera,
      cameraPose: state.cameraPose,
      watch: state.watch,
      environment: state.environment,
      water: state.water,
      runtime: state.runtime,
      anchors: state.anchors,
      drawCalls: stats.drawCalls,
      triangles: stats.triangles,
      programs: stats.programs,
      fps: stats.fps,
      canvas: stats.canvas,
      renderer: stats.renderer,
      webgl2: stats.webgl2,
    };
  });
}

async function captureSet(browser, kind, points, manifest) {
  const viewport = VIEWPORTS[kind];
  const dir = join(outRoot, kind);
  await mkdir(dir, { recursive: true });
  const { context, page, logs } = await openPage(browser, viewport);
  const frames = [];
  for (const progress of points) {
    const entry = CHECKPOINTS.find(([p]) => Math.abs(p - progress) < 1e-9);
    const name = entry ? entry[1] : `p${String(Math.round(progress * 1000)).padStart(4, '0')}`;
    await seek(page, progress);
    const file = join(dir, `${name}.webp`);
    await page.screenshot({ path: file, type: 'webp', quality });
    const state = await readState(page);
    frames.push({ kind, name, progress, file: file.replaceAll('\\', '/'), state });
    console.log(`[${kind}] ${name} p=${state.progress.toFixed(4)} phase=${state.phase} calls=${state.drawCalls} tris=${state.triangles}`);
  }
  await context.close();
  manifest.frames.push(...frames);
  if (logs.length) manifest.console.push({ kind, logs });
  return frames;
}

async function captureHero(browser, manifest) {
  const dir = join(outRoot, 'hero');
  await mkdir(dir, { recursive: true });
  const { context, page, logs } = await openPage(browser, { width: 1440, height: 900, deviceScaleFactor: 1, isMobile: false, hasTouch: false });
  await seek(page, 0.06);
  const file = join(dir, 'hero-1440x900.webp');
  await page.screenshot({ path: file, type: 'webp', quality: 90 });
  const state = await readState(page);
  manifest.frames.push({ kind: 'hero', name: 'hero-1440x900', progress: 0.06, file: file.replaceAll('\\', '/'), state });
  console.log(`[hero] hero-1440x900.webp p=${state.progress.toFixed(4)} calls=${state.drawCalls}`);
  await context.close();
  if (logs.length) manifest.console.push({ kind: 'hero', logs });
}

async function captureIntermediates(browser, manifest) {
  const dir = join(outRoot, '..', 'intermediate-frames');
  await mkdir(dir, { recursive: true });
  const { context, page, logs } = await openPage(browser, VIEWPORTS.desktop);
  for (const progress of INTERMEDIATE_POINTS) {
    await seek(page, progress);
    const name = `p${String(Math.round(progress * 1000)).padStart(4, '0')}-v-final`;
    const file = join(dir, `${name}.webp`);
    await page.screenshot({ path: file, type: 'webp', quality });
    const state = await readState(page);
    manifest.frames.push({ kind: 'intermediate', name, progress, file: file.replaceAll('\\', '/'), state });
    console.log(`[intermediate] ${name} p=${state.progress.toFixed(4)} phase=${state.phase}`);
  }
  await context.close();
  if (logs.length) manifest.console.push({ kind: 'intermediate', logs });
}

const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: LAUNCH_ARGS });
const manifest = {
  generatedAt: new Date().toISOString(),
  url,
  chrome: CHROME,
  quality,
  viewports: VIEWPORTS,
  checkpoints: CHECKPOINTS.map(([progress, name]) => ({ progress, name })),
  frames: [],
  console: [],
};
try {
  if (mode === 'desktop' || mode === 'all') await captureSet(browser, 'desktop', CHECKPOINTS.map(([p]) => p), manifest);
  if (mode === 'mobile' || mode === 'all') await captureSet(browser, 'mobile', MOBILE_POINTS, manifest);
  if (mode === 'tablet' || mode === 'all') await captureSet(browser, 'tablet', TABLET_POINTS, manifest);
  if (mode === 'hero' || mode === 'all') await captureHero(browser, manifest);
  if (mode === 'intermediates' || mode === 'all') await captureIntermediates(browser, manifest);
} finally {
  await browser.close();
}
await mkdir(dirname('qa/keyframe-manifest.json'), { recursive: true });
// Merge with any existing manifest so single-mode runs do not drop other sets.
if (mode !== 'all') {
  try {
    const previous = JSON.parse(await readFile('qa/keyframe-manifest.json', 'utf8'));
    const seen = new Set(manifest.frames.map(frame => `${frame.kind}:${frame.name}`));
    for (const frame of previous.frames ?? []) {
      if (!seen.has(`${frame.kind}:${frame.name}`)) manifest.frames.push(frame);
    }
  } catch {
    /* first run */
  }
}
await writeFile('qa/keyframe-manifest.json', JSON.stringify(manifest, null, 2) + '\n');
console.log(`\nCaptured ${manifest.frames.length} frames -> qa/keyframe-manifest.json`);
if (manifest.console.length) {
  console.log('Console issues:', JSON.stringify(manifest.console, null, 2).slice(0, 4000));
  process.exitCode = 1;
}
