import { spawn } from 'node:child_process';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { performance } from 'node:perf_hooks';
import { parseArgs } from 'node:util';
import { chromium as playwright } from 'playwright-core';
import sharp from 'sharp';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const { values: cli } = parseArgs({ options: {
  url: { type: 'string' },
  mode: { type: 'string', default: 'final' },
  phases: { type: 'string' },
  output: { type: 'string', default: 'qa' },
  references: { type: 'string' },
  browser: { type: 'string' },
  'render-dpr': { type: 'string' },
  video: { type: 'boolean', default: false },
  port: { type: 'string', default: '4177' },
  'motion-frames': { type: 'string', default: '60' }
} });
if (!['initial', 'final', 'verify', 'production', 'motion', 'poster', 'devices', 'behavior'].includes(cli.mode)) {
  throw new Error('Use --mode initial, final, verify, production, motion, poster, devices, or behavior.');
}
const output = resolve(root, cli.output);
const shot = { width: 1920, height: 1080 };
const mobile = { width: 1080, height: 1920 };
const phases = [
  { name: 'arrival', page: 3, checkpoints: [0, 3, 6, 10], representative: 6 },
  { name: 'date', page: 4, checkpoints: [10, 12, 14, 16, 18], representative: 14 },
  { name: 'crown', page: 5, checkpoints: [18, 21, 23, 26, 28, 30], representative: 26 },
  { name: 'bezel', page: 6, checkpoints: [30, 32, 34, 36], representative: 32 },
  { name: 'front-explosion', page: 7, checkpoints: [36, 39, 42, 46, 49], representative: 46 },
  { name: 'rear-explosion', page: 8, checkpoints: [49, 52, 55, 58, 59], representative: 52 },
  { name: 'chromalight', page: 9, checkpoints: [59, 63, 67, 70, 72], representative: 67 },
  { name: 'pre-dive', page: 10, checkpoints: [72, 75, 77, 79.8, 80], representative: 79.8 },
  { name: 'water-impact', page: 11, checkpoints: [80, 82, 84, 87], representative: 84 },
  { name: 'depth', page: 12, checkpoints: [87, 90, 93, 95], representative: 90 },
  { name: 'finale', page: 13, checkpoints: [95, 97, 99, 100], representative: 100 }
];
const requested = cli.phases?.split(',').map(phase => phase.trim()).filter(Boolean);
if (requested?.some(name => !phases.some(phase => phase.name === name))) throw new Error('Unrecognized --phases name.');
const selectedPhases = requested ? phases.filter(phase => requested.includes(phase.name)) : phases;
const phaseFor = percent => phases.findLast(phase => percent >= phase.checkpoints[0]);
const number = value => String(value).padStart(2, '0');
const percentId = value => String(Math.round(value * 100)).padStart(5, '0');
const clock = 9.25;
const pause = milliseconds => new Promise(resolve => setTimeout(resolve, milliseconds));
const captureSessions = new WeakMap();
const renderingDpr = cli['render-dpr'] ? Number(cli['render-dpr']) : null;
if (renderingDpr !== null && (!Number.isFinite(renderingDpr) || renderingDpr <= 0)) {
  throw new Error('--render-dpr must be a positive number.');
}
const failures = [];
const diagnostics = [];
const results = { frames: [], assertions: {}, measurements: {}, browser: null };
const qaCases = [
  ['no-unhandled-page-errors', () => !diagnostics.some(item => item.level === 'pageerror')],
  ['all-screenshots-contain-rendered-content', () => results.frames.filter(frame => frame.kind !== 'environment' && (frame.scrollProgress > 0 || frame.kind === 'benchmark')).every(frame => frame.colorDeviation >= 3)],
  ['desktop-cover-produced', () => results.frames.some(frame => frame.frameId === 'benchmark-hero')],
  ['renderer-viewport-has-no-horizontal-overflow', () => results.assertions.viewport?.noHorizontalOverflow],
  ['timeline-reverses-to-same-projection', () => results.assertions.deterministicSeek?.passed],
  ['reduced-motion-page-retains-content', () => results.assertions.reducedMotion?.contentVisible],
  ['webgl-unavailable-page-retains-content', () => results.assertions.fallback?.contentVisible]
];

async function write(path, contents) {
  const filename = join(output, path);
  await mkdir(dirname(filename), { recursive: true });
  await writeFile(filename, contents);
  return filename;
}
const pretty = value => JSON.stringify(value, null, 2) + '\n';

async function startServer() {
  if (cli.url) return { url: cli.url };
  const production = cli.mode === 'production';
  const args = [
    join(root, 'node_modules', 'vite', 'bin', 'vite.js'),
    ...(production ? ['preview'] : []),
    '--host', '127.0.0.1', '--port', cli.port, '--strictPort'
  ];
  const child = spawn(process.execPath, args, { cwd: root, stdio: ['ignore', 'pipe', 'pipe'] });
  const url = 'http://127.0.0.1:' + cli.port;
  let log = '';
  for (const stream of [child.stdout, child.stderr]) {
    stream.on('data', chunk => { log = (log + chunk).slice(-5000); });
  }
  for (let attempt = 0; attempt < 120; attempt++) {
    if (child.exitCode !== null) throw new Error('Vite exited before becoming ready. ' + log);
    try {
      if ((await fetch(url)).ok) return { child, url };
    } catch { /* Vite may still be booting. */ }
    await pause(125);
  }
  child.kill();
  throw new Error('Vite did not respond. ' + log);
}

async function connectBrowser(extraArgs = []) {
  let program = cli.browser ?? process.env.BENCHMARK_BROWSER;
  let launchArgs = [];
  if (!program && process.platform === 'linux') {
    const { default: chromium } = await import('@sparticuz/chromium');
    program = await chromium.executablePath();
    launchArgs = chromium.args.filter(arg => !arg.startsWith('--single-process') && !arg.startsWith('--in-process-gpu'));
  }
  const softwareArgs = [
    '--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader',
    '--enable-unsafe-swiftshader', '--enable-webgl', '--disable-background-networking'
  ];
  // Avoid competing GL backend flags when using the serverless Chrome package.
  launchArgs = launchArgs.filter(arg => !/^--(?:use-gl|use-angle|disable-webgl)/.test(arg));
  return playwright.launch({ executablePath: program, headless: true, args: [...launchArgs, ...softwareArgs, ...extraArgs] });
}

function attachDiagnostics(page, label) {
  page.on('pageerror', error => {
    diagnostics.push({ label, level: 'pageerror', message: error.message.split('\n')[0] });
  });
  page.on('console', message => {
    if (['warning', 'error'].includes(message.type())) {
      diagnostics.push({ label, level: message.type(), message: message.text().split('\n')[0] });
    }
  });
  page.on('response', response => {
    if (response.status() >= 400) {
      diagnostics.push({ label, level: 'http', message: response.status() + ' ' + new URL(response.url()).pathname });
    }
  });
}

async function openPage(browser, url, { label, viewport = shot, mobile = false, reducedMotion = 'no-preference', deviceScaleFactor = 1, debug = true } = {}) {
  const context = await browser.newContext({
    viewport, deviceScaleFactor, reducedMotion,
    ...(mobile && { isMobile: true, hasTouch: true })
  });
  if (renderingDpr) await context.addInitScript(dpr => {
    Object.defineProperty(window, 'devicePixelRatio', { get: () => dpr, configurable: true });
  }, renderingDpr);
  const page = await context.newPage();
  attachDiagnostics(page, label ?? 'page');
  const response = await page.goto(url, { waitUntil: 'load', timeout: 45_000 });
  if (!response?.ok()) throw new Error('The page did not return a successful HTTP status.');
  await page.waitForSelector('[data-ready="true"]', { state: 'attached', timeout: 60_000 });
  await page.evaluate(() => Promise.race([document.fonts.ready, new Promise(done => setTimeout(done, 1400))]));
  if (debug) await page.waitForFunction(() => Boolean(window.__submarine?.seek && window.__submarine?.inspect), null, { timeout: 10_000 });
  return { context, page };
}

async function seek(page, percent, seconds = clock) {
  return page.evaluate(async ({ value, time }) => {
    const debug = window.__submarine;
    await debug.seek(value, time);
    await new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)));
    return debug.inspect();
  }, { value: percent / 100, time: seconds });
}

// Playwright's generic screenshot path can wait on animation/compositor idleness
// indefinitely with continual WebGL. The Chromium compositor snapshot does not
// depend on DOM animation quiescence.
async function browserSnapshot(page, live = false) {
  if (!live) await page.evaluate(() => {
    for (const animation of document.getAnimations()) {
      if (animation.effect?.getTiming().iterations === Infinity) animation.pause();
      else animation.finish();
    }
  });
  let cdp = captureSessions.get(page);
  if (!cdp) {
    cdp = await page.context().newCDPSession(page);
    captureSessions.set(page, cdp);
  }
  let timeout;
  try {
    const deadline = new Promise((_, reject) => {
      timeout = setTimeout(() => reject(new Error('Browser compositor capture timed out.')), 18_000);
    });
    const { data } = await Promise.race([cdp.send('Page.captureScreenshot', {
      format: 'png', fromSurface: true, optimizeForSpeed: true, captureBeyondViewport: false
    }), deadline]);
    return Buffer.from(data, 'base64');
  } finally {
    clearTimeout(timeout);
  }
}
async function frame(page, { percent, phase, kind, viewport, filename, id, live = false }) {
  const model = live ? undefined : await seek(page, percent);
  const overlay = await page.evaluate(() => {
    const labels = Array.from(document.querySelectorAll('#engineering-labels > *, [data-annotation], .annotation'));
    const visible = [...new Set(labels)].filter(el => el.getBoundingClientRect().width > 0 &&
      getComputedStyle(el).visibility !== 'hidden' && Number(getComputedStyle(el).opacity) > 0.02);
    const rectangles = visible.map(el => el.getBoundingClientRect());
    const labelsOverlapping = rectangles.flatMap((a, index) => rectangles.slice(index + 1)
      .map((b, other) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 3 &&
        Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 3
        ? [visible[index].textContent?.trim(), visible[index + other + 1].textContent?.trim()] : null)
      .filter(Boolean));
    return {
      heading: document.querySelector('h1')?.innerText,
      visibleAnnotations: visible.map(el => el.textContent?.trim()).filter(Boolean),
      labelsOverlapping,
      ready: Boolean(document.querySelector('[data-ready="true"]'))
    };
  });
  const png = await browserSnapshot(page, live);
  const codec = sharp(png);
  const { channels } = await codec.stats();
  const resolution = await codec.metadata();
  const colorDeviation = channels.slice(0, 3).reduce((sum, channel) => sum + channel.stdev, 0) / 3;
  await write(filename, await codec.webp({ quality: kind === 'intermediate' ? 76 : 87 }).toBuffer());
  const info = {
    ...model,
    frameId: id,
    phase: phase.name,
    pdfPage: phase.page,
    scrollProgress: percent / 100,
    captureResolution: [resolution.width ?? viewport.width, resolution.height ?? viewport.height],
    kind,
    colorDeviation: Number(colorDeviation.toFixed(2)),
    file: filename,
    overlay
  };
  results.frames.push(info);
  return info;
}

const nameFor = (phase, percent) => 'phase-' + number(phase.page - 2) + '-' + phase.name + '-p' + percentId(percent);
async function captureCollection(page) {
  const representatives = new Map();
  for (const phase of selectedPhases) {
    const checkpoints = cli.mode === 'initial' ? [phase.representative] : phase.checkpoints;
    for (const percent of checkpoints) {
      const id = nameFor(phase, percent);
      const frameInfo = await frame(page, { percent, phase, kind: 'checkpoint', viewport: shot, id,
        filename: 'screenshots/desktop/' + id + '-' + cli.mode + '.webp' });
      if (phase.representative === percent) representatives.set(phase.name, frameInfo);
    }
    if (cli.mode === 'final') {
      for (let i = 0; i < phase.checkpoints.length - 1; i++) {
        const percent = (phase.checkpoints[i] + phase.checkpoints[i + 1]) / 2;
        const id = nameFor(phase, percent);
        await frame(page, { percent, phase, kind: 'intermediate', viewport: shot, id,
          filename: 'intermediate-frames/' + id + '.webp' });
      }
    }
    console.log('Captured desktop', phase.name, checkpoints.join(','));
  }
  if (cli.mode === 'final' && !requested) {
    const present = new Set(results.frames.map(frameInfo => frameInfo.scrollProgress));
    for (let percent = 0; percent <= 100; percent += 10) {
      if (present.has(percent / 100)) continue;
      const phase = phaseFor(percent);
      const id = 'decile-p' + percentId(percent);
      await frame(page, { percent, phase, kind: 'decile', viewport: shot, id,
        filename: 'screenshots/desktop/' + id + '.webp' });
    }
  }
  return representatives;
}

async function writeSheets(representatives) {
  const width = 384, height = 216, spacing = 6, cell = height + 29;
  const references = cli.references
    ? resolve(cli.references, 'extracted-images') : null;
  const thumbs = [];
  for (const [index, phase] of phases.entries()) {
    const candidate = representatives.get(phase.name);
    if (!candidate) continue;
    const printed = number(phase.page) + '  ' + phase.name + '  ·  ' + percentId(phase.representative) + '/10000';
    const text = Buffer.from('<svg width="' + width + '" height="24"><text x="4" y="17" fill="#e5ebf3" font-size="13" font-family="sans-serif">' + printed + '</text></svg>');
    const render = await sharp(join(output, candidate.file)).resize(width, height).toBuffer();
    const col = index % 3, row = Math.floor(index / 3);
    thumbs.push({ input: text, left: col * (width + spacing), top: row * cell });
    thumbs.push({ input: render, left: col * (width + spacing), top: row * cell + 24 });
    if (!references) continue;

    // Comparisons are local QA artifacts. User-supplied reference images are not committed.
    const stem = join(references, 'p' + number(phase.page) + '-img01');
    let referenceImage;
    for (const extension of ['.png', '.jpeg', '.jpg', '.webp']) {
      try { referenceImage = await readFile(stem + extension); break; } catch { /* Try the next format. */ }
    }
    if (!referenceImage) continue;
    const reference = await sharp(referenceImage).resize(720, 405, {
      fit: 'contain', background: '#e9edf0'
    }).toBuffer();
    const actual = await sharp(join(output, candidate.file)).resize(720, 405).toBuffer();
    const combined = await sharp({ create: { width: 1440, height: 440, channels: 3, background: '#142235' } })
      .composite([
        { input: reference, top: 35, left: 0 }, { input: actual, top: 35, left: 720 },
        { input: text, top: 4, left: 7 },
        { input: Buffer.from('<svg width="330" height="24"><text x="0" y="17" fill="#e5ebf3" font-size="13" font-family="sans-serif">Actual browser capture</text></svg>'), left: 729, top: 4 }
      ]).webp({ quality: 80 }).toBuffer();
    const destination = resolve(root, '..', 'submariner-private-comparisons', cli.mode);
    await mkdir(destination, { recursive: true });
    await writeFile(join(destination, 'page-' + number(phase.page) + '-' + phase.name + '.webp'), combined);
  }
  if (thumbs.length) {
    const sheet = await sharp({ create: { width: (width + spacing) * 3 - spacing, height: cell * 4, channels: 3, background: '#142235' } })
      .composite(thumbs).webp({ quality: 86 }).toBuffer();
    await write('reports/contact-' + cli.mode + '.webp', sheet);
  }
}

async function captureDevice(browser, url, label, viewport, landmarks, isMobile = false) {
  const dpr = isMobile ? 2 : 1;
  const cssViewport = { width: viewport.width / dpr, height: viewport.height / dpr };
  const { context, page } = await openPage(browser, url, { label, viewport: cssViewport, mobile: isMobile, deviceScaleFactor: dpr });
  try {
    for (const percent of landmarks) {
      const phase = phaseFor(percent);
      const id = label + '-' + nameFor(phase, percent);
      await frame(page, { percent, phase, kind: label, viewport, id,
        filename: 'screenshots/' + label + '/' + id + '.webp' });
    }
    await page.setViewportSize({ width: cssViewport.height, height: cssViewport.width });
    const state = await seek(page, 84);
    const measured = await page.evaluate(() => ({
      width: window.innerWidth, height: window.innerHeight,
      noHorizontalOverflow: document.documentElement.scrollWidth <= innerWidth + 1
    }));
    results.assertions[label + 'Landscape'] = { ...measured, progress: state?.progress ?? state?.scrollProgress };
    if (isMobile) {
      const cdp = await context.newCDPSession(page);
      try {
        await page.setViewportSize(cssViewport);
        await page.evaluate(() => { window.__submarine.clear(); scrollTo(0, 0); });
        const prior = await page.evaluate(() => scrollY);
        const x = Math.floor(cssViewport.width / 2);
        for (const [type, y] of [['touchStart', 800], ['touchMove', 600], ['touchMove', 400], ['touchMove', 200], ['touchEnd', 0]]) {
          await cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
        }
        await page.waitForFunction(value => scrollY > value + 10, prior, { timeout: 3000 }).catch(() => {});
        results.assertions.touch = { before: prior, after: await page.evaluate(() => scrollY) };
      } finally {
        await cdp.detach();
      }
    }
  } finally {
    await context.close();
  }
}

async function captureCover(browser, url) {
  const viewport = { width: 1440, height: 900 };
  const { context, page } = await openPage(browser, url, { label: 'benchmark-hero', viewport, reducedMotion: 'reduce', debug: false });
  try {
    // Reduced motion settles the real homepage on its opening pose at scroll zero.
    // It avoids racing the software compositor against the live WebGL loop.
    if (!await page.locator('#viewport canvas').isVisible()) throw new Error('Cover requires an active WebGL renderer.');
    const info = await frame(page, { percent: 0, phase: phases[0], kind: 'benchmark', viewport,
      id: 'benchmark-hero', filename: 'benchmark-hero.webp', live: true });
    const exportPath = join(root, 'screenshots', 'hero.webp');
    if (cli.mode === 'final' || cli.mode === 'production') {
      if (info.colorDeviation < 3) throw new Error('Hero capture is unexpectedly blank.');
      await mkdir(dirname(exportPath), { recursive: true });
      await writeFile(exportPath, await readFile(join(output, info.file)));
    }
  } finally {
    await context.close();
  }
}

async function compareReversible(page) {
  await seek(page, 46);
  const before = await browserSnapshot(page);
  for (const percent of [99, 15, 82, 26, 67, 58, 0, 46]) await seek(page, percent);
  const after = await browserSnapshot(page);
  const reduced = async image => sharp(image).resize(160, 90).removeAlpha().raw().toBuffer();
  const a = await reduced(before), b = await reduced(after);
  const meanError = a.reduce((sum, value, index) => sum + Math.abs(value - b[index]), 0) / a.length;
  results.assertions.deterministicSeek = { checkpoint: 46, meanRgbaChannelError: meanError, passed: meanError < 1.5 };
}

async function behavior(page) {
  await compareReversible(page);
  await page.evaluate(() => {
    window.__submarine.clear();
    scrollTo({ top: 0, behavior: 'instant' });
  });
  await page.keyboard.press('PageDown');
  await page.waitForFunction(() => scrollY > 30, null, { timeout: 2500 }).catch(() => {});
  results.assertions.keyboard = await page.evaluate(() => ({ moved: scrollY > 30, scrollY }));
  const beforeReload = await page.evaluate(() => {
    const target = Math.round((document.documentElement.scrollHeight - innerHeight) * 0.56);
    scrollTo({top:target,behavior:'instant'});
    return target;
  });
  await page.waitForFunction(target => Math.abs(scrollY - target) < 3, beforeReload, { timeout: 4000 });
  await page.reload({ waitUntil: 'load', timeout: 45_000 });
  await page.waitForSelector('[data-ready="true"]', { state: 'attached', timeout: 45_000 });
  await page.waitForFunction(target => Math.abs(scrollY - target) < 100, beforeReload, { timeout: 4000 }).catch(() => {});
  const afterReload = await page.evaluate(() => scrollY);
  results.assertions.reloadMidPage = { beforeReload, afterReload, retained: Math.abs(beforeReload - afterReload) < 250 };
  results.assertions.viewport = await page.evaluate(() => ({
    width: innerWidth, height: innerHeight, noHorizontalOverflow: document.documentElement.scrollWidth <= innerWidth + 1
  }));
  results.measurements.desktopSoftwareRendering = await page.evaluate(async () => {
    const deltas = [];
    const begin = performance.now();
    let prev = begin;
    await new Promise(resolve => {
      const next = now => {
        deltas.push(now - prev);
        prev = now;
        if (now - begin >= 2800 || deltas.length >= 160) resolve();
        else requestAnimationFrame(next);
      };
      requestAnimationFrame(next);
    });
    const sorted = deltas.slice(1).sort((a, b) => a - b);
    return { source: 'headless Chromium with SwiftShader, test viewport only', sampleCount: sorted.length,
      averageFps: 1000 / (sorted.reduce((sum, value) => sum + value, 0) / sorted.length),
      p95FrameMs: sorted[Math.floor(sorted.length * 0.95)], timeOrigin: performance.timeOrigin };
  });
  const snapshot = await page.evaluate(() => window.__submarine.inspect());
  results.measurements.sceneStatistics = snapshot?.stats ?? snapshot?.renderer ?? undefined;
}

async function simpleMode(browser, url, label, args) {
  const { context, page } = await openPage(browser, url, { label, viewport: { width: 1280, height: 800 }, debug: false, ...args });
  try {
    const result = await page.evaluate(() => {
      const candidates = [...document.querySelectorAll('h1,h2,main,nav,[role="main"]')].filter(node =>
        node.getBoundingClientRect().width > 0 && getComputedStyle(node).visibility !== 'hidden');
      return { contentVisible: candidates.some(node => node.textContent?.trim()),
        heading: document.querySelector('h1')?.textContent?.trim(),
        hasDevInterface: Boolean(window.__submarine),
        canvasCount: document.querySelectorAll('canvas').length,
        scrollHeight: document.documentElement.scrollHeight,
        viewportHeight: innerHeight
      };
    });
    await write('screenshots/desktop/' + label + '.webp', await sharp(await browserSnapshot(page, true)).webp({ quality: 82 }).toBuffer());
    return result;
  } finally {
    await context.close();
  }
}

async function capturePlates(page) {
  const plates = [
    ['white-studio', 6], ['dry-navy', 26], ['white-engineering', 46],
    ['chromalight-dark', 67], ['air-water-split', 80], ['underwater-depth', 93]
  ];
  const available = await page.evaluate(() => typeof window.__submarine.plate === 'function');
  if (!available) return;
  await page.evaluate(() => window.__submarine.plate(true));
  try {
    for (const [name, percent] of plates) await frame(page, {
      percent, phase: phaseFor(percent), kind: 'environment', viewport: shot, id: name,
      filename: 'environment-plates/' + name + '.webp'
    });
  } finally {
    await page.evaluate(() => window.__submarine.plate(false));
  }
}

async function motionSequence(browser, url) {
  const viewport = { width: 960, height: 540 };
  const { context, page } = await openPage(browser, url, { label: 'motion', viewport });
  const directory = join(output, 'motion-recordings');
  await mkdir(directory, { recursive: true });
  try {
    await seek(page, 77.5);
    // Record the in-between states from the actual renderer in both directions.
    const half = Math.max(6, Math.min(60, Math.round(Number(cli['motion-frames']) / 2) || 30));
    const count = half * 2;
    for (let index = 0; index < count; index++) {
      const fraction = index < half ? index / (half - 1) : (count - 1 - index) / (half - 1);
      await seek(page, 77.5 + fraction * 13.5, clock + index / 24);
      const png = await browserSnapshot(page);
      const filename = join(directory, 'frame-' + String(index).padStart(3, '0') + '.jpg');
      await sharp(png).jpeg({ quality: 82 }).toFile(filename);
    }
    const args = [
      '-loglevel', 'error', '-y', '-framerate', '24', '-i', join(directory, 'frame-%03d.jpg'),
      '-c:v', 'libvpx-vp9', '-crf', '30', '-b:v', '0', join(directory, 'water-entry-and-reverse.webm')
    ];
    const video = spawn('ffmpeg', args, { stdio: 'ignore' });
    const code = await new Promise(resolve => {
      video.on('error', () => resolve(null));
      video.on('close', resolve);
    });
    results.assertions.motionSequence = { frames: count, encoded: code === 0 };
    if (code === 0) {
      const { unlink } = await import('node:fs/promises');
      for (let index = 0; index < count; index++) await unlink(join(directory, 'frame-' + String(index).padStart(3, '0') + '.jpg'));
    }
  } finally {
    await context.close();
  }
}

let server, browser;
const started = performance.now();
try {
  server = await startServer();
  browser = await connectBrowser();
  results.browser = { version: browser.version(), platform: process.platform, emulatedDevices: true,
    renderDprOverride: renderingDpr };
  if (cli.mode === 'behavior') {
    const {context,page} = await openPage(browser,server.url,{label:'scroll behavior',viewport:{width:1280,height:800}});
    try { await behavior(page); } finally { await context.close(); }
  } else if (cli.mode === 'devices') {
    await captureDevice(browser, server.url, 'mobile', mobile, [6, 14, 26, 46, 52, 67, 80, 84, 100], true);
    await captureDevice(browser, server.url, 'tablet', { width: 820, height: 1180 }, [46, 84, 100]);
    results.assertions.reducedMotion = await simpleMode(browser, server.url, 'reduced-motion', { reducedMotion: 'reduce' });
    const noGl = await connectBrowser(['--disable-webgl', '--disable-webgl2']);
    try { results.assertions.fallback = await simpleMode(noGl, server.url, 'webgl-disabled'); }
    finally { await noGl.close(); }
  } else if (cli.mode === 'poster') {
    const { context, page } = await openPage(browser, server.url, { label: 'clean fallback poster', viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
    try {
      await page.addStyleTag({content: '.masthead,.editorial,.rail,#engineering-labels,#engineering-lines{visibility:hidden!important}'});
      await seek(page,6);
      const picture = await browserSnapshot(page);
      await mkdir(join(root,'public'),{recursive:true});
      await sharp(picture).resize(1120).webp({quality:86}).toFile(join(root,'public','fallback.webp'));
    } finally { await context.close(); }
  } else if (cli.mode === 'motion') {
    await motionSequence(browser, server.url);
  } else if (cli.mode === 'production') {
    const production = await simpleMode(browser, server.url, 'production', { reducedMotion: 'reduce' });
    results.assertions.production = production;
    if (production.hasDevInterface || !production.contentVisible) {
      throw new Error('The production page must show content and omit the development interface.');
    }
    await captureCover(browser, server.url);
  } else {
    const { context, page } = await openPage(browser, server.url, { label: 'desktop' });
    try {
      if (cli.mode === 'initial' || cli.mode === 'final') {
        await writeSheets(await captureCollection(page));
        if (cli.mode === 'final') await capturePlates(page);
      }
      if (cli.mode !== 'initial') await behavior(page);
    } finally {
      await context.close();
    }
    await captureCover(browser, server.url);
    if (cli.mode !== 'initial') {
      if (cli.mode === 'final') {
        await captureDevice(browser, server.url, 'mobile', mobile, [6, 14, 26, 32, 46, 52, 67, 80, 84, 90, 100], true);
        await captureDevice(browser, server.url, 'tablet', { width: 820, height: 1180 }, [46, 84, 100]);
      }
      results.assertions.reducedMotion = await simpleMode(browser, server.url, 'reduced-motion', { reducedMotion: 'reduce' });
      const noGl = await connectBrowser(['--disable-webgl', '--disable-webgl2']);
      try {
        results.assertions.fallback = await simpleMode(noGl, server.url, 'webgl-disabled');
      } finally {
        await noGl.close();
      }
    }
    if (cli.video) await motionSequence(browser, server.url);
  }
} catch (error) {
  failures.push(error.message);
} finally {
  if (browser) await browser.close().catch(() => {});
  if (server?.child) server.child.kill();
  if (cli.mode === 'final' || cli.mode === 'verify') {
    for (const [name, assess] of qaCases) {
      if (!assess()) failures.push(name);
    }
  }
  await write('frames-' + cli.mode + '.json', pretty({
    ...results, clock, runnerElapsedMs: Math.round(performance.now() - started), diagnostics, failures
  }));
  console.log('QA collected', results.frames.length, 'frames;', failures.length, 'failures.');
  for (const failure of failures) console.error(failure);
  if (failures.length) process.exitCode = 1;
}
