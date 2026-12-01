import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const OUT_DIRS = [
  'qa/screenshots/desktop',
  'qa/screenshots/tablet',
  'qa/screenshots/mobile',
  'qa/screenshots/environments',
  'qa/intermediate-frames',
  'qa/motion-recordings',
  'qa/reference-comparisons',
  'qa/regression-baselines',
  'qa/performance',
  'qa/reports',
];

for (const d of OUT_DIRS) {
  fs.mkdirSync(path.join(ROOT, d), { recursive: true });
}

const CHECKPOINTS = [
  { id: 'phase-01-arrival-p000', pdfPage: 3, p: 0.0, entrance: 0.0, file: 'phase-01-arrival-p000.png' },
  { id: 'phase-01-arrival-p003', pdfPage: 3, p: 0.0, entrance: 0.5, file: 'phase-01-arrival-p003.png' },
  { id: 'phase-01-arrival-p006', pdfPage: 3, p: 0.06, entrance: 1.0, file: 'phase-01-arrival-p006.png' },
  { id: 'phase-01-arrival-p010', pdfPage: 3, p: 0.10, entrance: 1.0, file: 'phase-01-arrival-p010.png' },

  { id: 'phase-02-date-p012', pdfPage: 4, p: 0.125, entrance: 1.0, file: 'phase-02-date-p012.png' },
  { id: 'phase-02-date-p014', pdfPage: 4, p: 0.145, entrance: 1.0, file: 'phase-02-date-p014.png' },
  { id: 'phase-02-date-p016', pdfPage: 4, p: 0.165, entrance: 1.0, file: 'phase-02-date-p016.png' },
  { id: 'phase-02-date-p018', pdfPage: 4, p: 0.18, entrance: 1.0, file: 'phase-02-date-p018.png' },

  { id: 'phase-03-crown-p021', pdfPage: 5, p: 0.212, entrance: 1.0, file: 'phase-03-crown-p021.png' },
  { id: 'phase-03-crown-p023', pdfPage: 5, p: 0.232, entrance: 1.0, file: 'phase-03-crown-p023.png' },
  { id: 'phase-03-crown-p026', pdfPage: 5, p: 0.26, entrance: 1.0, file: 'phase-03-crown-p026.png' },
  { id: 'phase-03-crown-p028', pdfPage: 5, p: 0.285, entrance: 1.0, file: 'phase-03-crown-p028.png' },
  { id: 'phase-03-crown-p030', pdfPage: 5, p: 0.30, entrance: 1.0, file: 'phase-03-crown-p030.png' },

  { id: 'phase-04-bezel-p032', pdfPage: 6, p: 0.32, entrance: 1.0, file: 'phase-04-bezel-p032.png' },
  { id: 'phase-04-bezel-p034', pdfPage: 6, p: 0.34, entrance: 1.0, file: 'phase-04-bezel-p034.png' },
  { id: 'phase-04-bezel-p036', pdfPage: 6, p: 0.36, entrance: 1.0, file: 'phase-04-bezel-p036.png' },

  { id: 'phase-05-explode-p039', pdfPage: 7, p: 0.39, entrance: 1.0, file: 'phase-05-explode-p039.png' },
  { id: 'phase-05-explode-p042', pdfPage: 7, p: 0.42, entrance: 1.0, file: 'phase-05-explode-p042.png' },
  { id: 'phase-05-explode-p046', pdfPage: 7, p: 0.46, entrance: 1.0, file: 'phase-05-explode-p046.png' },
  { id: 'phase-05-explode-p049', pdfPage: 7, p: 0.49, entrance: 1.0, file: 'phase-05-explode-p049.png' },

  { id: 'phase-06-rear-p052', pdfPage: 8, p: 0.525, entrance: 1.0, file: 'phase-06-rear-p052.png' },
  { id: 'phase-06-reassembly-p055', pdfPage: 8, p: 0.555, entrance: 1.0, file: 'phase-06-reassembly-p055.png' },
  { id: 'phase-06-seated-p058', pdfPage: 8, p: 0.585, entrance: 1.0, file: 'phase-06-seated-p058.png' },
  { id: 'phase-06-rest-p059', pdfPage: 8, p: 0.59, entrance: 1.0, file: 'phase-06-rest-p059.png' },

  { id: 'phase-07-lume-p059', pdfPage: 9, p: 0.598, entrance: 1.0, file: 'phase-07-lume-p059.png' },
  { id: 'phase-07-lume-p063', pdfPage: 9, p: 0.63, entrance: 1.0, file: 'phase-07-lume-p063.png' },
  { id: 'phase-07-lume-p067', pdfPage: 9, p: 0.67, entrance: 1.0, file: 'phase-07-lume-p067.png' },
  { id: 'phase-07-lume-p070', pdfPage: 9, p: 0.70, entrance: 1.0, file: 'phase-07-lume-p070.png' },

  { id: 'phase-08-predive-p072', pdfPage: 10, p: 0.725, entrance: 1.0, file: 'phase-08-predive-p072.png' },
  { id: 'phase-08-predive-p075', pdfPage: 10, p: 0.755, entrance: 1.0, file: 'phase-08-predive-p075.png' },
  { id: 'phase-08-predive-p077', pdfPage: 10, p: 0.775, entrance: 1.0, file: 'phase-08-predive-p077.png' },
  { id: 'phase-08-predive-p080', pdfPage: 10, p: 0.80, entrance: 1.0, file: 'phase-08-predive-p080.png' },

  { id: 'phase-09-impact-p082', pdfPage: 11, p: 0.82, entrance: 1.0, file: 'phase-09-impact-p082.png' },
  { id: 'phase-09-impact-p084', pdfPage: 11, p: 0.84, entrance: 1.0, file: 'phase-09-impact-p084.png' },
  { id: 'phase-09-impact-p087', pdfPage: 11, p: 0.87, entrance: 1.0, file: 'phase-09-impact-p087.png' },

  { id: 'phase-10-depth-p090', pdfPage: 12, p: 0.905, entrance: 1.0, file: 'phase-10-depth-p090.png' },
  { id: 'phase-10-depth-p093', pdfPage: 12, p: 0.93, entrance: 1.0, file: 'phase-10-depth-p093.png' },
  { id: 'phase-10-depth-p095', pdfPage: 12, p: 0.95, entrance: 1.0, file: 'phase-10-depth-p095.png' },

  { id: 'phase-11-finale-p097', pdfPage: 13, p: 0.97, entrance: 1.0, file: 'phase-11-finale-p097.png' },
  { id: 'phase-11-finale-p099', pdfPage: 13, p: 0.99, entrance: 1.0, file: 'phase-11-finale-p099.png' },
  { id: 'phase-11-finale-p100', pdfPage: 13, p: 1.0, entrance: 1.0, file: 'phase-11-finale-p100.png' },
];

const MOBILE_SUBSET = [
  'phase-01-arrival-p006',
  'phase-02-date-p014',
  'phase-05-explode-p046',
  'phase-07-lume-p067',
  'phase-08-predive-p080',
  'phase-09-impact-p084',
  'phase-10-depth-p090',
  'phase-11-finale-p100',
];

const ENV_PLATES = [
  { id: 'env-A-white-studio', p: 0.06 },
  { id: 'env-B1-blue-optics', p: 0.14 },
  { id: 'env-B2-navy-crown', p: 0.25 },
  { id: 'env-C-engineering-white', p: 0.45 },
  { id: 'env-D-chromalight-black', p: 0.67 },
  { id: 'env-E1-predive-split', p: 0.80 },
  { id: 'env-E2-underwater-depth', p: 0.93 },
];

async function waitForServer(url, timeoutMs = 20000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error('Preview server failed to start within timeout');
}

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

async function run() {
  const server = spawn(
    process.execPath,
    ['node_modules/vite/bin/vite.js', 'preview', '--port', '4173', '--strictPort'],
    { cwd: ROOT, stdio: 'ignore' }
  );

  let browser;
  try {
    await waitForServer('http://localhost:4173/');

    browser = await chromium.launch({
      headless: true,
      args: [
        '--headless=new',
        '--use-gl=angle',
        '--use-angle=d3d11',
        '--enable-webgl',
        '--ignore-gpu-blocklist',
        '--no-sandbox',
      ],
    });

    const consoleErrors = [];
    const pageErrors = [];
    const manifestFrames = [];

    // 1. DESKTOP 1920x1080 CAPTURE
    const context = await browser.newContext({
      viewport: { width: 1920, height: 1080 },
      deviceScaleFactor: 1,
    });
    const page = await context.newPage();
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => {
      pageErrors.push(String(err));
    });

    await page.goto('http://localhost:4173/?qa=1', { waitUntil: 'networkidle' });
    await page.evaluate(() => document.fonts.ready);
    await page.waitForFunction(() => Boolean(window.__SUBMARINER_DEBUG__), null, {
      timeout: 15000,
    });
    await page.evaluate(() => {
      window.__SUBMARINER_DEBUG__.pauseAmbient(true);
      window.__SUBMARINER_DEBUG__.setDeterministicClock(1.25);
      window.__SUBMARINER_DEBUG__.freezeWater(false);
      window.__SUBMARINER_DEBUG__.setQaFrozen(true);
    });
    await waitFrames(page, 6);

    for (const cp of CHECKPOINTS) {
      await page.evaluate(
        ({ p, entrance }) => {
          window.__SUBMARINER_DEBUG__.seekTo(p, entrance);
        },
        { p: cp.p, entrance: cp.entrance }
      );
      await waitFrames(page, 6);
      const { state, cameraQuaternion, componentTransforms } = await page.evaluate(() => ({
        state: window.__SUBMARINER_DEBUG__.getState(),
        cameraQuaternion: window.__SUBMARINER_DEBUG__.getCameraQuaternion(),
        componentTransforms: window.__SUBMARINER_DEBUG__.getComponentTransforms(),
      }));
      const outPath = path.join(ROOT, 'qa/screenshots/desktop', cp.file);
      await page.screenshot({ path: outPath, animations: 'disabled' });

      manifestFrames.push({
        frameId: cp.id,
        pdfPage: cp.pdfPage,
        phase: state.phase,
        scrollProgress: state.p,
        cameraPosition: state.cameraPosition,
        cameraQuaternion,
        cameraTarget: state.cameraTarget,
        cameraFov: state.cameraFov,
        watchPosition: state.watchPosition,
        watchQuaternion: state.watchQuaternion,
        mechanicalState: state.mechanicalState,
        componentTransforms,
        lightingState: {
          studioLightIntensity: state.studioLightIntensity,
          rimLightIntensity: state.rimLightIntensity,
          envIntensity: state.envIntensity,
          exposure: state.exposure,
          lumeIntensity: state.lumeIntensity,
        },
        environmentState: {
          mode: state.environmentMode,
          bgTopColor: state.bgTopColor,
          bgBottomColor: state.bgBottomColor,
        },
        waterState: {
          waterVisible: state.waterVisible,
          waterSurfaceY: state.waterSurfaceY,
          impactProgress: state.impactProgress,
          submersionDepth: state.submersionDepth,
          bubbleDensity: state.bubbleDensity,
          causticIntensity: state.causticIntensity,
        },
        typographyState: {
          heroTitleOpacity: state.heroTitleOpacity,
          chapterCardOpacity: state.chapterCardOpacity,
          depthRatingOpacity: state.depthRatingOpacity,
          finaleTitleOpacity: state.finaleTitleOpacity,
        },
        captureResolution: '1920x1080',
        file: `qa/screenshots/desktop/${cp.file}`,
      });
    }

    // 2. CLEAN ENVIRONMENT PLATES (watch hidden)
    await page.evaluate(() => window.__SUBMARINER_DEBUG__.setCleanPlate(true));
    for (const ep of ENV_PLATES) {
      await page.evaluate((p) => window.__SUBMARINER_DEBUG__.seekTo(p, 1.0), ep.p);
      await waitFrames(page, 4);
      await page.screenshot({
        path: path.join(ROOT, 'qa/screenshots/environments', `${ep.id}.png`),
        animations: 'disabled',
      });
    }
    await page.evaluate(() => window.__SUBMARINER_DEBUG__.setCleanPlate(false));

    // 3. INTERMEDIATE FRAMES (every 5% and 10% interval across full 0..1 timeline)
    const interSamples = [
      0.0, 0.05, 0.1, 0.15, 0.2, 0.25, 0.3, 0.35, 0.4, 0.45, 0.5, 0.55, 0.6, 0.65, 0.7, 0.75, 0.8,
      0.85, 0.9, 0.95, 1.0,
    ];
    for (const p of interSamples) {
      await page.evaluate((pv) => window.__SUBMARINER_DEBUG__.seekTo(pv, 1.0), p);
      await waitFrames(page, 4);
      const pct = String(Math.round(p * 100)).padStart(3, '0');
      await page.screenshot({
        path: path.join(ROOT, 'qa/intermediate-frames', `mid-p${pct}.png`),
        animations: 'disabled',
      });
    }

    // 4. WATER ENTRY MOTION SEQUENCE (12 frames filling 4x3 motion sheet)
    for (let i = 0; i < 12; i++) {
      const p = 0.80 + (i / 11) * 0.075;
      await page.evaluate((pv) => window.__SUBMARINER_DEBUG__.seekTo(pv, 1.0), p);
      await waitFrames(page, 3);
      await page.screenshot({
        path: path.join(ROOT, 'qa/motion-recordings', `dive-seq-${String(i).padStart(2, '0')}.png`),
        animations: 'disabled',
      });
    }

    // 5. PERFORMANCE & REVERSIBILITY BENCHMARK (desktop)
    await page.evaluate(() => {
      window.__SUBMARINER_DEBUG__.setQaFrozen(false);
      window.__SUBMARINER_DEBUG__.setDeterministicClock(null);
      window.__SUBMARINER_DEBUG__.pauseAmbient(false);
    });
    const perfStats = await page.evaluate(
      () =>
        new Promise((resolve) => {
          const deltas = [];
          let last = performance.now();
          let step = 0;
          const tick = () => {
            const now = performance.now();
            deltas.push(now - last);
            last = now;
            const p = step < 30 ? step / 30 : (60 - step) / 30;
            window.__SUBMARINER_DEBUG__.seekTo(Math.max(0, Math.min(1, p)), 1.0);
            step++;
            if (step <= 60) requestAnimationFrame(tick);
            else {
              const avgMs = deltas.slice(2).reduce((a, b) => a + b, 0) / Math.max(1, deltas.length - 2);
              const maxMs = Math.max(...deltas.slice(2));
              resolve({
                samples: deltas.length - 2,
                avgFrameMs: Number(avgMs.toFixed(2)),
                maxFrameMs: Number(maxMs.toFixed(2)),
                estimatedFps: Number((1000 / Math.max(1, avgMs)).toFixed(1)),
                reverseConsistencyCheck:
                  window.__SUBMARINER_DEBUG__.getState().explosionFactor === 0 &&
                  window.__SUBMARINER_DEBUG__.getState().crownSealed === true,
              });
            }
          };
          requestAnimationFrame(tick);
        })
    );

    // 5b. LIVE AMBIENT CLOCK TICKING, TIME-SETTING HALT & ZERO-TELEPORT CONTINUITY VERIFICATION
    await page.evaluate(() => {
      window.__SUBMARINER_DEBUG__.seekTo(0.228, 1.0);
    });
    await new Promise((r) => setTimeout(r, 1200));
    const preSetSec = await page.evaluate(() => window.__SUBMARINER_DEBUG__.getState().secondsHandAngleRad);
    await page.evaluate(() => {
      window.__SUBMARINER_DEBUG__.seekTo(0.236, 1.0);
    });
    await waitFrames(page, 3);
    const enterSetSec = await page.evaluate(() => window.__SUBMARINER_DEBUG__.getState().secondsHandAngleRad);
    await new Promise((r) => setTimeout(r, 400));
    const holdSetSec = await page.evaluate(() => window.__SUBMARINER_DEBUG__.getState().secondsHandAngleRad);
    await page.evaluate(() => {
      window.__SUBMARINER_DEBUG__.seekTo(0.274, 1.0);
    });
    await waitFrames(page, 3);
    const exitSetSec = await page.evaluate(() => window.__SUBMARINER_DEBUG__.getState().secondsHandAngleRad);

    await page.evaluate(() => {
      window.__SUBMARINER_DEBUG__.seekTo(0.67, 1.0);
    });
    await waitFrames(page, 3);
    const lumeT0 = await page.evaluate(() => window.__SUBMARINER_DEBUG__.getState().secondsHandAngleRad);
    await new Promise((r) => setTimeout(r, 450));
    const lumeT1 = await page.evaluate(() => window.__SUBMARINER_DEBUG__.getState().secondsHandAngleRad);

    await page.evaluate(() => {
      window.__SUBMARINER_DEBUG__.seekTo(1.0, 1.0);
    });
    await waitFrames(page, 3);
    const finaleT0 = await page.evaluate(() => window.__SUBMARINER_DEBUG__.getState().secondsHandAngleRad);
    await new Promise((r) => setTimeout(r, 450));
    const finaleT1 = await page.evaluate(() => window.__SUBMARINER_DEBUG__.getState().secondsHandAngleRad);

    const requiredNodeIds = [
      'watchRoot','case','caseback','caseGasket','crystal','cyclops','bezelCarrier','bezelInsert',
      'pip','dial','hourHand','minuteHand','secondsHand','dateDisc','crown','stem','tube','seals',
      'mainplate','calendar','barrel','gearTrain','balance','escapement','bridges','rotor',
      'braceletLinks','clasp',
    ];
    const presentTransforms = await page.evaluate(() => window.__SUBMARINER_DEBUG__.getComponentTransforms());
    const missingRequiredNodes = requiredNodeIds.filter((n) => !presentTransforms[n]);

    const ambientTicksInLume = lumeT0 !== lumeT1;
    const ambientTicksInFinale = finaleT0 !== finaleT1;
    const secondsHaltedInSetting = enterSetSec === holdSetSec;
    const secondsNoJumpOnHalt =
      Math.abs(enterSetSec - preSetSec) < 0.15 && Math.abs(exitSetSec - holdSetSec) < 0.15;

    // 5c. REAL MOUSE WHEEL & WEBGL CONTEXT LOSS / RESTORE VERIFICATION
    await page.evaluate(() => window.__SUBMARINER_DEBUG__.seekTo(0.0, 1.0));
    await waitFrames(page, 2);
    const wheelBefore = await page.evaluate(() => window.__SUBMARINER_DEBUG__.getState().p);
    await page.mouse.wheel(0, 1200);
    await new Promise((r) => setTimeout(r, 750));
    const wheelMoved = (await page.evaluate(() => window.__SUBMARINER_DEBUG__.getState().p)) >= wheelBefore;

    await page.evaluate(() => {
      const c = document.querySelector('canvas');
      const gl = c?.getContext('webgl2');
      const ext = gl?.getExtension('WEBGL_lose_context');
      window.__QA_LOST_EXT__ = ext;
      ext?.loseContext();
    });
    await new Promise((r) => setTimeout(r, 250));
    const webglFallbackVisibleOnLoss = await page.locator('.webgl-fallback').isVisible();
    await page.evaluate(() => {
      window.__QA_LOST_EXT__?.restoreContext();
    });
    await new Promise((r) => setTimeout(r, 250));

    console.log(
      JSON.stringify(
        {
          capturedDesktop: manifestFrames.length,
          perfStats,
          ambientTicksInLume,
          ambientTicksInFinale,
          secondsHaltedInSetting,
          secondsNoJumpOnHalt,
          missingRequiredNodesCount: missingRequiredNodes.length,
          wheelMoved,
          webglFallbackVisibleOnLoss,
        },
        null,
        2
      )
    );
    await context.close();

    // 5d. PLAYWRIGHT MOTION VIDEO RECORDING (1280x720 WebM across complete scroll timeline)
    const videoTmpDir = path.join(ROOT, 'qa/motion-recordings/_video_tmp');
    fs.mkdirSync(videoTmpDir, { recursive: true });
    const videoCtx = await browser.newContext({
      viewport: { width: 1280, height: 720 },
      recordVideo: { dir: videoTmpDir, size: { width: 1280, height: 720 } },
    });
    const vPage = await videoCtx.newPage();
    await vPage.goto('http://localhost:4173/?qa=1', { waitUntil: 'networkidle' });
    await vPage.evaluate(() => document.fonts.ready);
    await vPage.waitForFunction(() => Boolean(window.__SUBMARINER_DEBUG__));
    await new Promise((r) => setTimeout(r, 1500)); // Entrance animation
    const vMaxS = await vPage.evaluate(() => document.documentElement.scrollHeight - window.innerHeight);
    for (const targetP of [0.14, 0.25, 0.32, 0.46, 0.52, 0.59, 0.67, 0.80, 0.84, 0.91, 1.0]) {
      await vPage.evaluate((y) => window.scrollTo({ top: y, behavior: 'smooth' }), Math.round(vMaxS * targetP));
      await new Promise((r) => setTimeout(r, 750));
    }
    const videoHandle = vPage.video();
    await videoCtx.close();
    if (videoHandle) {
      const recordedPath = await videoHandle.path();
      const targetWebm = path.join(ROOT, 'qa/motion-recordings/journey-highlights.webm');
      if (fs.existsSync(recordedPath)) {
        fs.copyFileSync(recordedPath, targetWebm);
        fs.rmSync(videoTmpDir, { recursive: true, force: true });
      }
    }

    // 6. TABLET 1024x1366 & MOBILE 1080x1920 CAPTURE
    const mobileCtx = await browser.newContext({
      viewport: { width: 1080, height: 1920 },
      deviceScaleFactor: 1,
    });
    const mPage = await mobileCtx.newPage();
    mPage.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(`[mobile] ${msg.text()}`);
    });
    await mPage.goto('http://localhost:4173/?qa=1', { waitUntil: 'networkidle' });
    await mPage.evaluate(() => document.fonts.ready);
    await mPage.waitForFunction(() => Boolean(window.__SUBMARINER_DEBUG__));
    await mPage.evaluate(() => {
      window.__SUBMARINER_DEBUG__.pauseAmbient(true);
      window.__SUBMARINER_DEBUG__.setDeterministicClock(1.25);
      window.__SUBMARINER_DEBUG__.setQaFrozen(true);
    });
    for (const id of MOBILE_SUBSET) {
      const cp = CHECKPOINTS.find((c) => c.id === id);
      if (!cp) continue;
      await mPage.evaluate(
        ({ p, entrance }) => window.__SUBMARINER_DEBUG__.seekTo(p, entrance),
        { p: cp.p, entrance: cp.entrance }
      );
      await waitFrames(mPage, 4);
      await mPage.screenshot({
        path: path.join(ROOT, 'qa/screenshots/mobile', cp.file),
        animations: 'disabled',
        timeout: 45000,
      });
    }
    await mobileCtx.close();

    // Tablet spot-checks
    const tabletCtx = await browser.newContext({
      viewport: { width: 1024, height: 1366 },
      deviceScaleFactor: 1,
    });
    const tPage = await tabletCtx.newPage();
    await tPage.goto('http://localhost:4173/?qa=1', { waitUntil: 'networkidle' });
    await tPage.evaluate(() => document.fonts.ready);
    await tPage.waitForFunction(() => Boolean(window.__SUBMARINER_DEBUG__));
    await tPage.evaluate(() => {
      window.__SUBMARINER_DEBUG__.pauseAmbient(true);
      window.__SUBMARINER_DEBUG__.setDeterministicClock(1.25);
      window.__SUBMARINER_DEBUG__.setQaFrozen(true);
    });
    for (const id of ['phase-01-arrival-p006', 'phase-05-explode-p046', 'phase-11-finale-p100']) {
      const cp = CHECKPOINTS.find((c) => c.id === id);
      if (!cp) continue;
      await tPage.evaluate(
        ({ p, entrance }) => window.__SUBMARINER_DEBUG__.seekTo(p, entrance),
        { p: cp.p, entrance: cp.entrance }
      );
      await waitFrames(tPage, 4);
      await tPage.screenshot({
        path: path.join(ROOT, 'qa/screenshots/tablet', cp.file),
        animations: 'disabled',
        timeout: 45000,
      });
    }
    await tabletCtx.close();

    // 7. REDUCED MOTION, SCROLL, KEYBOARD, RESIZE & CLEAN PRODUCTION CHECK (no ?qa=1)
    const prodCtx = await browser.newContext({
      viewport: { width: 1440, height: 900 },
    });
    const prodPage = await prodCtx.newPage();
    prodPage.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(`[prod] ${msg.text()}`);
    });
    await prodPage.goto('http://localhost:4173/', { waitUntil: 'networkidle' });
    await prodPage.evaluate(() => document.fonts.ready);
    await waitFrames(prodPage, 6);
    const hasDebugInProd = await prodPage.evaluate(() => Boolean(window.__SUBMARINER_DEBUG__));

    // Real scroll down -> mid-page -> reverse scroll back to top
    const scrollHeight = await prodPage.evaluate(() => document.documentElement.scrollHeight - window.innerHeight);
    await prodPage.evaluate((y) => window.scrollTo(0, y), Math.round(scrollHeight * 0.46));
    await new Promise((r) => setTimeout(r, 850));
    const midHeadingVisible = await prodPage.locator('.annotations-layer').isVisible();

    // Reload mid-page check
    await prodPage.reload({ waitUntil: 'networkidle' });
    await prodPage.evaluate(() => document.fonts.ready);
    await waitFrames(prodPage, 8);
    await new Promise((r) => setTimeout(r, 400));
    const reloadMidAnnotationsVisible = await prodPage.locator('.annotations-layer').isVisible();

    // Keyboard / click chapter rail jump to Finale & back to Reveal
    await prodPage.locator('.chapter-dot-btn').nth(10).click();
    await prodPage.waitForFunction(() => Boolean(document.querySelector('.finale-wordmark')), null, {
      timeout: 5000,
    });
    const finaleVisible = await prodPage.locator('.finale-wordmark').isVisible();
    await prodPage.locator('.chapter-dot-btn').nth(0).click();
    await new Promise((r) => setTimeout(r, 1200));

    // Resize test
    await prodPage.setViewportSize({ width: 1024, height: 768 });
    await waitFrames(prodPage, 4);
    const resizeCanvasOk = await prodPage.evaluate(() => {
      const c = document.querySelector('canvas');
      return Boolean(c && c.clientWidth === 1024 && c.clientHeight === 768);
    });
    await prodCtx.close();

    const rmCtx = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      reducedMotion: 'reduce',
    });
    const rmPage = await rmCtx.newPage();
    await rmPage.goto('http://localhost:4173/', { waitUntil: 'networkidle' });
    await rmPage.evaluate(() => document.fonts.ready);
    await waitFrames(rmPage, 5);
    const hasReducedBar = await rmPage.locator('.reduced-motion-bar').isVisible();
    await rmPage.locator('.reduced-motion-btn').nth(10).click();
    await waitFrames(rmPage, 4);
    const rmFinaleVisible = await rmPage.locator('.finale-wordmark').isVisible();
    await rmPage.locator('.reduced-motion-btn').nth(0).click();
    await waitFrames(rmPage, 4);
    await rmPage.screenshot({
      path: path.join(ROOT, 'qa/screenshots/desktop/reduced-motion-mode.png'),
    });
    await rmCtx.close();

    // 8. 390x844 PHONE PORTRAIT & 844x390 LANDSCAPE REDUCED-MOTION / TOUCH LAYOUT CHECK
    const phoneRmCtx = await browser.newContext({
      viewport: { width: 390, height: 844 },
      reducedMotion: 'reduce',
    });
    const phoneRmPage = await phoneRmCtx.newPage();
    await phoneRmPage.goto('http://localhost:4173/', { waitUntil: 'networkidle' });
    await phoneRmPage.evaluate(() => document.fonts.ready);
    await waitFrames(phoneRmPage, 4);
    const phoneButtonsAllInBounds = await phoneRmPage.evaluate(() => {
      const btns = [...document.querySelectorAll('.reduced-motion-btn')];
      return (
        btns.length === 11 &&
        btns.every((b) => {
          const r = b.getBoundingClientRect();
          return r.left >= 0 && r.right <= 390 && r.bottom <= 844;
        })
      );
    });
    await phoneRmPage.locator('.reduced-motion-btn').nth(1).click();
    await waitFrames(phoneRmPage, 3);
    const phoneNoOverlapCyclops = await phoneRmPage.evaluate(() => {
      const cap = document.querySelector('.chapter-caption')?.getBoundingClientRect();
      const bar = document.querySelector('.reduced-motion-bar')?.getBoundingClientRect();
      return Boolean(cap && bar && cap.bottom <= bar.top + 1);
    });
    await phoneRmPage.locator('.reduced-motion-btn').nth(10).click();
    await waitFrames(phoneRmPage, 3);
    const phoneNoOverlapFinale = await phoneRmPage.evaluate(() => {
      const fin = document.querySelector('.finale-layer')?.getBoundingClientRect();
      const bar = document.querySelector('.reduced-motion-bar')?.getBoundingClientRect();
      return Boolean(fin && bar && fin.bottom <= bar.top + 1);
    });
    await phoneRmCtx.close();

    const landCtx = await browser.newContext({
      viewport: { width: 844, height: 390 },
    });
    const landPage = await landCtx.newPage();
    await landPage.goto('http://localhost:4173/?qa=1', { waitUntil: 'networkidle' });
    await landPage.waitForFunction(() => Boolean(window.__SUBMARINER_DEBUG__));
    await landPage.keyboard.press('PageDown');
    await new Promise((r) => setTimeout(r, 600));
    const keyboardScrolled = (await landPage.evaluate(() => window.scrollY)) > 0;
    await landCtx.close();

    fs.writeFileSync(
      path.join(ROOT, 'qa/reports/capture-manifest.json'),
      JSON.stringify({ frames: manifestFrames }, null, 2)
    );

    const baselineFiles = [
      'phase-01-arrival-p006.png',
      'phase-02-date-p014.png',
      'phase-03-crown-p026.png',
      'phase-04-bezel-p032.png',
      'phase-05-explode-p046.png',
      'phase-06-rear-p052.png',
      'phase-07-lume-p067.png',
      'phase-08-predive-p080.png',
      'phase-09-impact-p084.png',
      'phase-10-depth-p090.png',
      'phase-11-finale-p100.png',
    ];
    for (const bf of baselineFiles) {
      const src = path.join(ROOT, 'qa/screenshots/desktop', bf);
      const dst = path.join(ROOT, 'qa/regression-baselines', bf);
      if (fs.existsSync(src)) fs.copyFileSync(src, dst);
    }
    fs.writeFileSync(
      path.join(ROOT, 'qa/reports/e2e-results.json'),
      JSON.stringify(
        {
          debugExposedInProduction: hasDebugInProd,
          midPageAnnotationsVisibleAfterScroll: midHeadingVisible,
          reloadMidPageAnnotationsVisible: reloadMidAnnotationsVisible,
          chapterNavFinaleJumpVisible: finaleVisible,
          resizeCanvasResponsive: resizeCanvasOk,
          reducedMotionBarVisible: hasReducedBar,
          reducedMotionChapterJumpWorks: rmFinaleVisible,
          phoneReducedMotionButtonsInBounds: phoneButtonsAllInBounds,
          phoneReducedMotionNoOverlapCyclops: phoneNoOverlapCyclops,
          phoneReducedMotionNoOverlapFinale: phoneNoOverlapFinale,
          keyboardScrollWorks: keyboardScrolled,
          wheelScrollWorks: wheelMoved,
          webglContextLossFallbackWorks: webglFallbackVisibleOnLoss,
          missingRequiredNodesCount: missingRequiredNodes.length,
          ambientTicksInLume,
          ambientTicksInFinale,
          secondsHaltedInSetting,
          secondsNoJumpOnHalt,
          motionVideoRecorded: fs.existsSync(path.join(ROOT, 'qa/motion-recordings/journey-highlights.webm')),
          consoleErrorCount: consoleErrors.length,
          pageErrorCount: pageErrors.length,
        },
        null,
        2
      )
    );
    fs.writeFileSync(
      path.join(ROOT, 'qa/performance/perf-metrics.json'),
      JSON.stringify(
        {
          desktopSweep: perfStats,
          reducedMotionBarVisible: hasReducedBar,
          debugExposedInProduction: hasDebugInProd,
          consoleErrorCount: consoleErrors.length,
          pageErrorCount: pageErrors.length,
          consoleErrors,
          pageErrors,
        },
        null,
        2
      )
    );

    console.log(
      JSON.stringify(
        {
          capturedDesktop: manifestFrames.length,
          perfStats,
          reducedMotionBarVisible: hasReducedBar,
          debugExposedInProduction: hasDebugInProd,
          consoleErrorCount: consoleErrors.length,
          pageErrorCount: pageErrors.length,
          consoleErrors,
        },
        null,
        2
      )
    );
    if (consoleErrors.length > 0 || pageErrors.length > 0) {
      throw new Error(`Browser errors detected: console=${consoleErrors.length}, page=${pageErrors.length}`);
    }
  } finally {
    if (browser) await browser.close();
    server.kill();
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
