import { chromium } from '@playwright/test';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const QA_DIR = path.join(ROOT, 'qa');
const DESK_DIR = path.join(QA_DIR, 'screenshots', 'desktop');
const TAB_DIR = path.join(QA_DIR, 'screenshots', 'tablet');
const MOB_DIR = path.join(QA_DIR, 'screenshots', 'mobile');
const INTER_DIR = path.join(QA_DIR, 'intermediate-frames');
const PLATES_DIR = path.join(QA_DIR, 'environments');
const REPORTS_DIR = path.join(QA_DIR, 'reports');

for (const d of [DESK_DIR, TAB_DIR, MOB_DIR, INTER_DIR, PLATES_DIR, REPORTS_DIR]) {
  fs.mkdirSync(d, { recursive: true });
}

const args = process.argv.slice(2);
const revArg = args.find((a) => a.startsWith('--rev='));
const REV = revArg ? revArg.split('=')[1] : 'v001';
const QUICK = args.includes('--quick');
const PORT = 4173;
const URL = `http://127.0.0.1:${PORT}/`;

// Canonical checkpoints directly mapped to PDF pages 3-13
const CHECKPOINTS = [
  { id: 'phase-01-arrival-p000', phase: 'phase-01', pdfPage: 3, p: 0.0, entrance: 0.0 },
  { id: 'phase-01-arrival-p003', phase: 'phase-01', pdfPage: 3, p: 0.03, entrance: 0.5 },
  { id: 'phase-01-arrival-p006', phase: 'phase-01', pdfPage: 3, p: 0.06, entrance: 1.0 },
  { id: 'phase-01-orbit-p010', phase: 'phase-01', pdfPage: 3, p: 0.1 },
  { id: 'phase-02-date-p012', phase: 'phase-02', pdfPage: 4, p: 0.12 },
  { id: 'phase-02-date-p014', phase: 'phase-02', pdfPage: 4, p: 0.14 },
  { id: 'phase-02-date-p015', phase: 'phase-02', pdfPage: 4, p: 0.15 },
  { id: 'phase-02-date-p016', phase: 'phase-02', pdfPage: 4, p: 0.16 },
  { id: 'phase-02-date-p017', phase: 'phase-02', pdfPage: 4, p: 0.17 },
  { id: 'phase-03-crown-p018', phase: 'phase-03', pdfPage: 5, p: 0.18 },
  { id: 'phase-03-crown-p021', phase: 'phase-03', pdfPage: 5, p: 0.21 },
  { id: 'phase-03-crown-p023', phase: 'phase-03', pdfPage: 5, p: 0.23 },
  { id: 'phase-03-crown-p026', phase: 'phase-03', pdfPage: 5, p: 0.26 },
  { id: 'phase-03-crown-p028', phase: 'phase-03', pdfPage: 5, p: 0.28 },
  { id: 'phase-03-crown-p030', phase: 'phase-03', pdfPage: 5, p: 0.3 },
  { id: 'phase-04-bezel-p032', phase: 'phase-04', pdfPage: 6, p: 0.32 },
  { id: 'phase-04-bezel-p034', phase: 'phase-04', pdfPage: 6, p: 0.34 },
  { id: 'phase-04-bezel-p036', phase: 'phase-04', pdfPage: 6, p: 0.36 },
  { id: 'phase-05-explode-p039', phase: 'phase-05', pdfPage: 7, p: 0.39 },
  { id: 'phase-05-explode-p042', phase: 'phase-05', pdfPage: 7, p: 0.42 },
  { id: 'phase-05-explode-p046', phase: 'phase-05', pdfPage: 7, p: 0.46 },
  { id: 'phase-05-explode-p049', phase: 'phase-05', pdfPage: 7, p: 0.49 },
  { id: 'phase-06-rear-p052', phase: 'phase-06', pdfPage: 8, p: 0.52 },
  { id: 'phase-06-rear-p055', phase: 'phase-06', pdfPage: 8, p: 0.55 },
  { id: 'phase-06-rear-p058', phase: 'phase-06', pdfPage: 8, p: 0.58 },
  { id: 'phase-06-rear-p059', phase: 'phase-06', pdfPage: 8, p: 0.59 },
  { id: 'phase-07-lume-p063', phase: 'phase-07', pdfPage: 9, p: 0.63 },
  { id: 'phase-07-lume-p067', phase: 'phase-07', pdfPage: 9, p: 0.67 },
  { id: 'phase-07-lume-p070', phase: 'phase-07', pdfPage: 9, p: 0.7 },
  { id: 'phase-07-lume-p072', phase: 'phase-07', pdfPage: 9, p: 0.72 },
  { id: 'phase-08-predive-p075', phase: 'phase-08', pdfPage: 10, p: 0.75 },
  { id: 'phase-08-predive-p077', phase: 'phase-08', pdfPage: 10, p: 0.77 },
  { id: 'phase-08-predive-p080', phase: 'phase-08', pdfPage: 10, p: 0.8 },
  { id: 'phase-09-impact-p082', phase: 'phase-09', pdfPage: 11, p: 0.82 },
  { id: 'phase-09-impact-p084', phase: 'phase-09', pdfPage: 11, p: 0.84 },
  { id: 'phase-09-impact-p087', phase: 'phase-09', pdfPage: 11, p: 0.87 },
  { id: 'phase-10-depth-p090', phase: 'phase-10', pdfPage: 12, p: 0.9 },
  { id: 'phase-10-depth-p093', phase: 'phase-10', pdfPage: 12, p: 0.93 },
  { id: 'phase-10-depth-p095', phase: 'phase-10', pdfPage: 12, p: 0.95 },
  { id: 'phase-11-finale-p097', phase: 'phase-11', pdfPage: 13, p: 0.97 },
  { id: 'phase-11-finale-p099', phase: 'phase-11', pdfPage: 13, p: 0.99 },
  { id: 'phase-11-finale-p100', phase: 'phase-11', pdfPage: 13, p: 1.0 },
];

const QUICK_SUBSET = new Set([
  'phase-01-arrival-p006',
  'phase-02-date-p012',
  'phase-02-date-p015',
  'phase-03-crown-p023',
  'phase-03-crown-p026',
  'phase-04-bezel-p032',
  'phase-05-explode-p046',
  'phase-06-rear-p052',
  'phase-06-rear-p058',
  'phase-07-lume-p067',
  'phase-08-predive-p080',
  'phase-09-impact-p084',
  'phase-10-depth-p090',
  'phase-11-finale-p100',
]);

const ENV_PLATES = [
  { id: 'env-a-white-studio', p: 0.06, entrance: 1.0 },
  { id: 'env-b-dry-navy', p: 0.25 },
  { id: 'env-c-eng-white', p: 0.46 },
  { id: 'env-d-lume-black', p: 0.68 },
  { id: 'env-e-air-water-split', p: 0.8 },
  { id: 'env-e-underwater-depth', p: 0.93 },
];

async function waitFrames(page, count = 4) {
  await page.evaluate(
    (n) =>
      new Promise((resolve) => {
        let i = 0;
        const step = () => {
          i++;
          if (i >= n) resolve();
          else requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      }),
    count
  );
}

async function waitForServer(url, timeoutMs = 20000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return true;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 350));
  }
  throw new Error(`Preview server did not become ready at ${url}`);
}

async function main() {
  // Spawn vite preview server
  const server = spawn('npx', ['vite', 'preview', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'], {
    cwd: ROOT,
    shell: true,
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let browser;
  const consoleErrors = [];
  const pageErrors = [];
  const manifest = [];

  try {
    await waitForServer(URL);
    console.log(`[QA] Preview server ready at ${URL}`);

    const launchOpts = {
      headless: true,
      args: [
        '--use-gl=angle',
        '--use-angle=swiftshader',
        '--enable-webgl',
        '--enable-unsafe-swiftshader',
        '--ignore-gpu-blocklist',
        '--no-sandbox',
      ],
    };
    const chromeCandidate = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
    if (fs.existsSync(chromeCandidate)) {
      launchOpts.executablePath = chromeCandidate;
    } else {
      const pwDir = path.join(process.env.LOCALAPPDATA || '', 'ms-playwright');
      if (fs.existsSync(pwDir)) {
        const dirs = fs.readdirSync(pwDir).filter((d) => d.startsWith('chromium-')).sort().reverse();
        for (const d of dirs) {
          const exe = path.join(pwDir, d, 'chrome-win64', 'chrome.exe');
          if (fs.existsSync(exe)) {
            launchOpts.executablePath = exe;
            break;
          }
        }
      }
    }
    browser = await chromium.launch(launchOpts);

    const context = await browser.newContext({
      viewport: { width: 1920, height: 1080 },
      deviceScaleFactor: 1,
    });
    const page = await context.newPage();

    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => pageErrors.push(String(err)));

    await page.goto(URL, { waitUntil: 'networkidle' });
    await page.evaluate(() => document.fonts.ready);
    await page.waitForFunction(() => Boolean(window.__SUBMARINER_QA__), { timeout: 25000 });
    await page.evaluate(() => window.__SUBMARINER_QA__.setFrozenClock(0.0));
    await waitFrames(page, 6);

    // 1. Capture desktop checkpoints
    const list = QUICK ? CHECKPOINTS.filter((c) => QUICK_SUBSET.has(c.id)) : CHECKPOINTS;
    for (const cp of list) {
      await page.evaluate(
        ({ p, entrance }) => {
          const opts = typeof entrance === 'number' ? { entrance } : undefined;
          window.__SUBMARINER_QA__.setProgress(p, opts);
        },
        { p: cp.p, entrance: cp.entrance }
      );
      await waitFrames(page, 2);
      await page.waitForTimeout(160);
      const state = await page.evaluate(() => window.__SUBMARINER_QA__.getState());
      const filename = `${cp.id}-${REV}.png`;
      const outPath = path.join(DESK_DIR, filename);
      await page.screenshot({ path: outPath, timeout: 30000 });
      console.log(`[QA] desktop ${filename} | state=${state.timeline.mechanical.state} | calls=${state.stats.calls} tris=${state.stats.triangles}`);
      manifest.push({
        frameId: cp.id,
        revision: REV,
        resolution: '1920x1080',
        file: `screenshots/desktop/${filename}`,
        pdfPage: cp.pdfPage,
        phase: cp.phase,
        scrollProgress: cp.p,
        cameraPosition: state.timeline.cameraPosition,
        cameraTarget: state.timeline.cameraTarget,
        cameraFov: state.timeline.cameraFov,
        watchPosition: state.timeline.watchPosition,
        watchQuaternion: state.timeline.watchQuaternion,
        mechanicalState: state.timeline.mechanical.state,
        crownSealed: state.timeline.mechanical.crownSealed,
        datePosition: state.timeline.mechanical.datePosition,
        explosionFactor: state.timeline.mechanical.explosionFactor,
        lumeIntensity: state.timeline.mechanical.lumeIntensity,
        environmentState: state.timeline.environment,
        waterState: state.timeline.water,
        watchWorldBounds: state.watchWorldBounds,
        renderStats: state.stats,
      });
    }

    // 2. Capture clean background-only environment plates (PDF p14)
    if (!QUICK || args.includes('--plates')) {
      await page.evaluate(() => {
        window.__SUBMARINER_QA__.setWatchVisible(false);
        window.__SUBMARINER_QA__.setAnnotationsEnabled(false);
      });
      for (const ep of ENV_PLATES) {
        await page.evaluate(
          ({ p, entrance }) =>
            window.__SUBMARINER_QA__.setProgress(p, typeof entrance === 'number' ? { entrance } : undefined),
          { p: ep.p, entrance: ep.entrance }
        );
        await waitFrames(page, 3);
        const filename = `${ep.id}-${REV}.png`;
        await page.screenshot({ path: path.join(PLATES_DIR, filename), timeout: 30000 });
        console.log(`[QA] plate ${filename}`);
      }
      await page.evaluate(() => {
        window.__SUBMARINER_QA__.setWatchVisible(true);
        window.__SUBMARINER_QA__.setAnnotationsEnabled(true);
      });
    }

    // 3. Reverse-scroll determinism check
    await page.evaluate(() => window.__SUBMARINER_QA__.setProgress(0.46));
    await waitFrames(page, 3);
    const fwdState = await page.evaluate(() => window.__SUBMARINER_QA__.getState());
    await page.evaluate(() => window.__SUBMARINER_QA__.setProgress(0.95));
    await waitFrames(page, 3);
    await page.evaluate(() => window.__SUBMARINER_QA__.setProgress(0.46));
    await waitFrames(page, 3);
    const revState = await page.evaluate(() => window.__SUBMARINER_QA__.getState());
    const reverseMatch =
      JSON.stringify(fwdState.watchWorldBounds) === JSON.stringify(revState.watchWorldBounds) &&
      fwdState.timeline.mechanical.explosionFactor === revState.timeline.mechanical.explosionFactor;
    console.log(`[QA] Reverse seek determinism check: ${reverseMatch ? 'PASS' : 'FAIL'}`);
    await context.close();

    // 4. Mobile 1080x1920 & Tablet 1024x768 captures (single active GL context at a time!)
    const mobileCtx = await browser.newContext({
      viewport: { width: 1080, height: 1920 },
      deviceScaleFactor: 1,
    });
    const mPage = await mobileCtx.newPage();
    await mPage.goto(URL, { waitUntil: 'networkidle' });
    await mPage.evaluate(() => document.fonts.ready);
    await mPage.waitForFunction(() => Boolean(window.__SUBMARINER_QA__), { timeout: 25000 });
    await mPage.evaluate(() => window.__SUBMARINER_QA__.setFrozenClock(0.0));
    const mobileFrames = [
      { id: 'mob-arrival-p006', p: 0.06, entrance: 1.0 },
      { id: 'mob-explode-p046', p: 0.46 },
      { id: 'mob-lume-p067', p: 0.67 },
      { id: 'mob-predive-p080', p: 0.8 },
      { id: 'mob-impact-p084', p: 0.84 },
      { id: 'mob-finale-p100', p: 1.0 },
    ];
    for (const mf of mobileFrames) {
      await mPage.evaluate(
        ({ p, entrance }) =>
          window.__SUBMARINER_QA__.setProgress(p, typeof entrance === 'number' ? { entrance } : undefined),
        { p: mf.p, entrance: mf.entrance }
      );
      await waitFrames(mPage, 2);
      await mPage.waitForTimeout(160);
      await mPage.screenshot({ path: path.join(MOB_DIR, `${mf.id}-${REV}.png`), timeout: 30000 });
      console.log(`[QA] mobile ${mf.id}-${REV}.png`);
    }
    await mobileCtx.close();

    if (!QUICK || args.includes('--tablet')) {
      const tabCtx = await browser.newContext({
        viewport: { width: 1024, height: 768 },
        deviceScaleFactor: 1,
      });
      const tPage = await tabCtx.newPage();
      await tPage.goto(URL, { waitUntil: 'networkidle' });
      await tPage.evaluate(() => document.fonts.ready);
      await tPage.waitForFunction(() => Boolean(window.__SUBMARINER_QA__), { timeout: 25000 });
      await tPage.evaluate(() => window.__SUBMARINER_QA__.setFrozenClock(0.0));
      for (const tf of [
        { id: 'tab-arrival-p006', p: 0.06, entrance: 1.0 },
        { id: 'tab-explode-p046', p: 0.46 },
        { id: 'tab-finale-p100', p: 1.0 },
      ]) {
        await tPage.evaluate(
          ({ p, entrance }) =>
            window.__SUBMARINER_QA__.setProgress(p, typeof entrance === 'number' ? { entrance } : undefined),
          { p: tf.p, entrance: tf.entrance }
        );
        await waitFrames(tPage, 4);
        await tPage.screenshot({ path: path.join(TAB_DIR, `${tf.id}-${REV}.png`), timeout: 30000 });
        console.log(`[QA] tablet ${tf.id}-${REV}.png`);
      }
      await tabCtx.close();
    }

    const report = {
      revision: REV,
      timestamp: new Date().toISOString(),
      consoleErrors,
      pageErrors,
      reverseMatch,
      frameCount: manifest.length,
      frames: manifest,
    };
    const reportPath = path.join(REPORTS_DIR, `qa-manifest-${REV}.json`);
    fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));
    console.log(`[QA] Done! consoleErrors=${consoleErrors.length}, pageErrors=${pageErrors.length}, report=${reportPath}`);
    if (consoleErrors.length) console.log('Console errors:', consoleErrors);
    if (pageErrors.length) console.log('Page errors:', pageErrors);
  } finally {
    if (browser) await browser.close();
    server.kill();
  }
}

main().catch((err) => {
  console.error('[QA] Fatal:', err);
  process.exit(1);
});
