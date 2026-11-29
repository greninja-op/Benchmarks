import { chromium } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(process.cwd());
const URL = process.env.QA_URL || 'http://localhost:5173/?qa=1';

const args = process.argv.slice(2);
const revIdx = args.indexOf('--rev');
const REV = revIdx >= 0 && args[revIdx + 1] ? args[revIdx + 1] : 'v001';
const QUICK = args.includes('--quick');
const FULL = args.includes('--full');

const DESKTOP_DIR = path.join(ROOT, 'qa', 'screenshots', 'desktop');
const TABLET_DIR = path.join(ROOT, 'qa', 'screenshots', 'tablet');
const MOBILE_DIR = path.join(ROOT, 'qa', 'screenshots', 'mobile');
const INTER_DIR = path.join(ROOT, 'qa', 'intermediate-frames');
const PLATES_DIR = path.join(ROOT, 'references', 'environments', 'clean-plates');
const REPORTS_DIR = path.join(ROOT, 'qa', 'reports');

for (const d of [DESKTOP_DIR, TABLET_DIR, MOBILE_DIR, INTER_DIR, PLATES_DIR, REPORTS_DIR]) {
  fs.mkdirSync(d, { recursive: true });
}

// Primary phase hero checkpoints (1 per phase + key sub-states)
const PRIMARY_CHECKPOINTS = [
  { id: 'phase-01-hero-p006', pdfPage: 3, p: 0.06, entrance: 1.0 },
  { id: 'phase-02-date28-p0125', pdfPage: 4, p: 0.125, entrance: 1.0 },
  { id: 'phase-02-date29-p0148', pdfPage: 4, p: 0.148, entrance: 1.0 },
  { id: 'phase-02-date30-p0168', pdfPage: 4, p: 0.168, entrance: 1.0 },
  { id: 'phase-03-crown-p0255', pdfPage: 5, p: 0.255, entrance: 1.0 },
  { id: 'phase-04-bezel-p0320', pdfPage: 6, p: 0.320, entrance: 1.0 },
  { id: 'phase-05-explode-front-p0460', pdfPage: 7, p: 0.460, entrance: 1.0 },
  { id: 'phase-06-explode-rear-p0520', pdfPage: 8, p: 0.520, entrance: 1.0 },
  { id: 'phase-06-reassembled-p0590', pdfPage: 8, p: 0.590, entrance: 1.0 },
  { id: 'phase-07-chromalight-p0680', pdfPage: 9, p: 0.680, entrance: 1.0 },
  { id: 'phase-08-predive-dry-p0795', pdfPage: 10, p: 0.795, entrance: 1.0 },
  { id: 'phase-09-impact-p0842', pdfPage: 11, p: 0.842, entrance: 1.0 },
  { id: 'phase-10-depth-p0915', pdfPage: 12, p: 0.915, entrance: 1.0 },
  { id: 'phase-11-finale-p1000', pdfPage: 13, p: 1.000, entrance: 1.0 },
];

// Additional intermediate & 10% interval checkpoints for full delivery set
const INTERMEDIATE_CHECKPOINTS = [
  { id: 'inter-p000-entrance-start', pdfPage: 3, p: 0.00, entrance: 0.0 },
  { id: 'inter-p003-entrance-mid', pdfPage: 3, p: 0.03, entrance: 0.5 },
  { id: 'inter-p010-dial-front', pdfPage: 4, p: 0.10, entrance: 1.0 },
  { id: 'inter-p018-crown-sealed', pdfPage: 5, p: 0.18, entrance: 1.0 },
  { id: 'inter-p021-crown-unscrewed', pdfPage: 5, p: 0.21, entrance: 1.0 },
  { id: 'inter-p023-crown-pulled', pdfPage: 5, p: 0.23, entrance: 1.0 },
  { id: 'inter-p028-crown-reseal', pdfPage: 5, p: 0.28, entrance: 1.0 },
  { id: 'inter-p030-bezel-start', pdfPage: 6, p: 0.30, entrance: 1.0 },
  { id: 'inter-p034-bezel-widen', pdfPage: 6, p: 0.34, entrance: 1.0 },
  { id: 'inter-p036-side-rest', pdfPage: 7, p: 0.36, entrance: 1.0 },
  { id: 'inter-p039-crystal-release', pdfPage: 7, p: 0.39, entrance: 1.0 },
  { id: 'inter-p042-dial-release', pdfPage: 7, p: 0.42, entrance: 1.0 },
  { id: 'inter-p049-rear-approach', pdfPage: 8, p: 0.49, entrance: 1.0 },
  { id: 'inter-p055-reassembly-mid', pdfPage: 8, p: 0.55, entrance: 1.0 },
  { id: 'inter-p058-seated', pdfPage: 8, p: 0.58, entrance: 1.0 },
  { id: 'inter-p063-lume-dim', pdfPage: 9, p: 0.63, entrance: 1.0 },
  { id: 'inter-p070-lume-hold', pdfPage: 9, p: 0.70, entrance: 1.0 },
  { id: 'inter-p072-light-return', pdfPage: 10, p: 0.72, entrance: 1.0 },
  { id: 'inter-p075-wide-side', pdfPage: 10, p: 0.75, entrance: 1.0 },
  { id: 'inter-p077-water-reveal', pdfPage: 10, p: 0.77, entrance: 1.0 },
  { id: 'inter-p080-above-water', pdfPage: 11, p: 0.80, entrance: 1.0 },
  { id: 'inter-p082-first-contact', pdfPage: 11, p: 0.822, entrance: 1.0 },
  { id: 'inter-p087-full-immersion', pdfPage: 11, p: 0.87, entrance: 1.0 },
  { id: 'inter-p090-depth-text', pdfPage: 12, p: 0.90, entrance: 1.0 },
  { id: 'inter-p093-calm-caustics', pdfPage: 12, p: 0.93, entrance: 1.0 },
  { id: 'inter-p095-frontal-start', pdfPage: 13, p: 0.95, entrance: 1.0 },
  { id: 'inter-p097-half-front', pdfPage: 13, p: 0.97, entrance: 1.0 },
  { id: 'inter-p099-title-appear', pdfPage: 13, p: 0.99, entrance: 1.0 },
];

const CLEAN_PLATES = [
  { id: 'plate-env-A-white-studio', p: 0.06 },
  { id: 'plate-env-B-dry-navy', p: 0.24 },
  { id: 'plate-env-C-engineering-white', p: 0.46 },
  { id: 'plate-env-D-chromalight-black', p: 0.68 },
  { id: 'plate-env-E1-split-air-water', p: 0.795 },
  { id: 'plate-env-E2-deep-ocean', p: 0.99 },
];

async function settleFrames(page, frames = 5) {
  await page.evaluate(
    (n) =>
      new Promise((resolve) => {
        let count = 0;
        const step = () => {
          count++;
          if (count >= n) resolve();
          else requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      }),
    frames
  );
}

function findChromiumExecutable() {
  const localApp = process.env.LOCALAPPDATA;
  if (localApp) {
    const pwDir = path.join(localApp, 'ms-playwright');
    if (fs.existsSync(pwDir)) {
      const dirs = fs.readdirSync(pwDir).filter((d) => d.startsWith('chromium-')).sort().reverse();
      for (const d of dirs) {
        const candidate = path.join(pwDir, d, 'chrome-win64', 'chrome.exe');
        if (fs.existsSync(candidate)) return candidate;
      }
    }
  }
  return undefined;
}

async function run() {
  const executablePath = findChromiumExecutable();
  const browser = await chromium.launch({
    headless: true,
    executablePath,
    args: [
      '--use-gl=angle',
      '--enable-webgl',
      '--ignore-gpu-blocklist',
      '--no-sandbox',
    ],
  });

  const consoleErrors = [];
  const pageErrors = [];
  const manifestFrames = [];

  try {
    // 1. Desktop 1920x1080 capture pass
    const context = await browser.newContext({
      viewport: { width: 1920, height: 1080 },
      deviceScaleFactor: 1,
    });
    const page = await context.newPage();

    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => pageErrors.push(String(err)));

    await page.goto(URL, { waitUntil: 'networkidle', timeout: 30000 });
    await page.waitForFunction(() => Boolean(window.__SUBMARINER_DEBUG__), null, {
      timeout: 20000,
    });
    await page.evaluate(() => document.fonts.ready);
    await page.evaluate(() => {
      window.__SUBMARINER_DEBUG__.freezeTime(0);
    });
    await settleFrames(page, 8);

    console.log(`[QA] Capturing ${PRIMARY_CHECKPOINTS.length} primary desktop checkpoints (${REV})...`);
    for (const cp of PRIMARY_CHECKPOINTS) {
      await page.evaluate(({ p, entrance }) => {
        window.__SUBMARINER_DEBUG__.setHideWatch(false);
        window.__SUBMARINER_DEBUG__.seek(p);
        window.__SUBMARINER_DEBUG__.setEntranceProgress(entrance);
      }, cp);
      await settleFrames(page, 6);

      const state = await page.evaluate(() => window.__SUBMARINER_DEBUG__.getState());
      const outPath = path.join(DESKTOP_DIR, `${cp.id}-${REV}.png`);
      await page.screenshot({ path: outPath });

      manifestFrames.push({
        frameId: `${cp.id}-${REV}`,
        file: path.relative(ROOT, outPath).replace(/\\/g, '/'),
        pdfPage: cp.pdfPage,
        phase: state.phaseIndex,
        phaseName: state.phaseName,
        scrollProgress: cp.p,
        cameraPosition: state.cameraPosition,
        cameraTarget: state.cameraTarget,
        cameraFov: state.cameraFov,
        watchPosition: state.watchPosition,
        watchQuaternion: state.watchQuaternion,
        mechanicalState: state.mechanicalState,
        displayedDate: state.displayedDate,
        crownSealed: state.crownSealed,
        explosionFactor: state.explosionFactor,
        lumeIntensity: state.lumeIntensity,
        environmentState: state.environment,
        waterState: {
          waterVisible: state.waterVisible,
          immersionFraction: state.immersionFraction,
          splashIntensity: state.splashIntensity,
          bubbleDensity: state.bubbleDensity,
        },
        captureResolution: '1920x1080',
        rendererInfo: state.rendererInfo,
      });
    }

    if (FULL && !QUICK) {
      console.log(`[QA] Capturing ${INTERMEDIATE_CHECKPOINTS.length} intermediate frames...`);
      for (const cp of INTERMEDIATE_CHECKPOINTS) {
        await page.evaluate(({ p, entrance }) => {
          window.__SUBMARINER_DEBUG__.setHideWatch(false);
          window.__SUBMARINER_DEBUG__.seek(p);
          window.__SUBMARINER_DEBUG__.setEntranceProgress(entrance);
        }, cp);
        await settleFrames(page, 5);
        const state = await page.evaluate(() => window.__SUBMARINER_DEBUG__.getState());
        const outPath = path.join(INTER_DIR, `${cp.id}.png`);
        await page.screenshot({ path: outPath });

        manifestFrames.push({
          frameId: cp.id,
          file: path.relative(ROOT, outPath).replace(/\\/g, '/'),
          pdfPage: cp.pdfPage,
          phase: state.phaseIndex,
          scrollProgress: cp.p,
          cameraPosition: state.cameraPosition,
          cameraTarget: state.cameraTarget,
          cameraFov: state.cameraFov,
          watchPosition: state.watchPosition,
          watchQuaternion: state.watchQuaternion,
          mechanicalState: state.mechanicalState,
          environmentState: state.environment,
          captureResolution: '1920x1080',
        });
      }

      console.log(`[QA] Capturing ${CLEAN_PLATES.length} clean environment reference plates...`);
      for (const pl of CLEAN_PLATES) {
        await page.evaluate(({ p }) => {
          window.__SUBMARINER_DEBUG__.seek(p);
          window.__SUBMARINER_DEBUG__.setHideWatch(true);
        }, pl);
        await settleFrames(page, 5);
        const outPath = path.join(PLATES_DIR, `${pl.id}.png`);
        await page.screenshot({ path: outPath });
      }
      await page.evaluate(() => window.__SUBMARINER_DEBUG__.setHideWatch(false));

      // Reverse scroll continuity test (1.0 -> 0.5 -> 0.25 -> 0.0)
      const revCheck = [];
      for (const rp of [1.0, 0.84, 0.79, 0.68, 0.59, 0.46, 0.25, 0.06]) {
        await page.evaluate((p) => window.__SUBMARINER_DEBUG__.seek(p), rp);
        await settleFrames(page, 3);
        const st = await page.evaluate(() => window.__SUBMARINER_DEBUG__.getState());
        revCheck.push({ p: rp, state: st.mechanicalState, crownSealed: st.crownSealed, explosion: st.explosionFactor });
      }

      // Live FPS measurement over 40 animated frames
      await page.evaluate(() => window.__SUBMARINER_DEBUG__.freezeTime(null));
      await page.evaluate(() => window.__SUBMARINER_DEBUG__.seek(0.92));
      await settleFrames(page, 40);
      const perfState = await page.evaluate(() => window.__SUBMARINER_DEBUG__.getState());

      await context.close();

      // 2. Tablet & Mobile responsive captures
      const responsiveTargets = [
        { name: 'tablet', width: 1024, height: 1366, dir: TABLET_DIR },
        { name: 'mobile', width: 1080, height: 1920, dir: MOBILE_DIR, dpr: 1 },
      ];
      const mobilePs = [
        { id: 'hero-p006', p: 0.06 },
        { id: 'explode-p046', p: 0.46 },
        { id: 'lume-p068', p: 0.68 },
        { id: 'predive-p0795', p: 0.795 },
        { id: 'impact-p0842', p: 0.842 },
        { id: 'depth-p0915', p: 0.915 },
        { id: 'finale-p100', p: 1.0 },
      ];

      for (const rt of responsiveTargets) {
        console.log(`[QA] Capturing ${rt.name} (${rt.width}x${rt.height}) responsive set...`);
        const rCtx = await browser.newContext({
          viewport: { width: rt.width, height: rt.height },
          deviceScaleFactor: rt.dpr || 1,
        });
        const rPage = await rCtx.newPage();
        await rPage.goto(URL, { waitUntil: 'networkidle', timeout: 30000 });
        await rPage.waitForFunction(() => Boolean(window.__SUBMARINER_DEBUG__), null, { timeout: 20000 });
        await rPage.evaluate(() => document.fonts.ready);
        await rPage.evaluate(() => window.__SUBMARINER_DEBUG__.freezeTime(0));
        for (const mp of mobilePs) {
          await rPage.evaluate((p) => {
            window.__SUBMARINER_DEBUG__.seek(p);
            window.__SUBMARINER_DEBUG__.setEntranceProgress(1);
          }, mp.p);
          await settleFrames(rPage, 6);
          await rPage.screenshot({ path: path.join(rt.dir, `${rt.name}-${mp.id}-${REV}.png`) });
        }
        await rCtx.close();
      }

      // 3. Reduced-motion verification
      const rmCtx = await browser.newContext({
        viewport: { width: 1440, height: 900 },
        reducedMotion: 'reduce',
      });
      const rmPage = await rmCtx.newPage();
      await rmPage.goto(URL, { waitUntil: 'networkidle', timeout: 30000 });
      await rmPage.waitForFunction(() => Boolean(window.__SUBMARINER_DEBUG__), null, { timeout: 20000 });
      await settleFrames(rmPage, 6);
      const rmClassOk = await rmPage.evaluate(() =>
        Boolean(document.querySelector('.scroll-experience.is-reduced-motion'))
      );
      await rmPage.screenshot({ path: path.join(REPORTS_DIR, `reduced-motion-${REV}.png`) });
      await rmCtx.close();

      fs.writeFileSync(
        path.join(INTER_DIR, 'frames-manifest.json'),
        JSON.stringify({ revision: REV, count: manifestFrames.length, frames: manifestFrames }, null, 2)
      );

      fs.writeFileSync(
        path.join(REPORTS_DIR, `qa-run-${REV}.json`),
        JSON.stringify(
          {
            revision: REV,
            timestamp: new Date().toISOString(),
            consoleErrors,
            pageErrors,
            reducedMotionVerified: rmClassOk,
            reverseScrollCheck: revCheck,
            performanceSample: perfState.rendererInfo,
            capturedDesktopCount: PRIMARY_CHECKPOINTS.length,
            capturedIntermediateCount: INTERMEDIATE_CHECKPOINTS.length,
            capturedCleanPlatesCount: CLEAN_PLATES.length,
          },
          null,
          2
        )
      );
    } else {
      await context.close();
      fs.writeFileSync(
        path.join(REPORTS_DIR, `qa-run-${REV}.json`),
        JSON.stringify(
          {
            revision: REV,
            timestamp: new Date().toISOString(),
            consoleErrors,
            pageErrors,
            frames: manifestFrames,
          },
          null,
          2
        )
      );
    }

    console.log(
      `[QA] Completed revision ${REV}. Console errors: ${consoleErrors.length}, Page errors: ${pageErrors.length}`
    );
    if (consoleErrors.length > 0) console.error('Console errors:', consoleErrors);
    if (pageErrors.length > 0) console.error('Page errors:', pageErrors);
  } finally {
    await browser.close();
  }
}

run().catch((err) => {
  console.error('[QA] Fatal error:', err);
  process.exit(1);
});
