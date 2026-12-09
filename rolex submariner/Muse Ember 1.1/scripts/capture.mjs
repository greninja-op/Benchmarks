/**
 * Deterministic checkpoint capture sweep (brief §17/§18).
 * Uses playwright-core with the locally installed Chrome — no browser download.
 * Usage:
 *   node scripts/capture.mjs [--url http://localhost:5173] [--rev v005]
 *     [--viewpoints p006,p010,p046] [--width 1920 --height 1080]
 *     [--out qa/screenshots/desktop] [--mobile]
 * Writes PNGs plus qa/intermediate-frames/capture-manifest-<rev>.json.
 */
import { chromium } from 'playwright-core';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const opt = (name, dflt) => {
  const i = args.indexOf(name);
  return i >= 0 && args[i + 1] ? args[i + 1] : dflt;
};
const has = (name) => args.includes(name);

const url = opt('--url', 'http://localhost:5173');
const rev = opt('--rev', 'v001');
const mobile = has('--mobile');
const width = Number(opt('--width', mobile ? 390 : 1920));
const height = Number(opt('--height', mobile ? 844 : 1080));
const outDir = path.resolve(root, opt('--out', mobile ? 'qa/screenshots/mobile' : 'qa/screenshots/desktop'));
const chrome =
  opt('--chrome', '') ||
  (process.platform === 'win32'
    ? 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'
    : 'google-chrome');

const phaseOf = (p) =>
  p < 0.1 ? '01-arrival' : p < 0.18 ? '02-date' : p < 0.3 ? '03-crown' :
  p < 0.36 ? '04-bezel' : p < 0.49 ? '05-front-explosion' : p < 0.59 ? '06-rear-reassembly' :
  p < 0.72 ? '07-chromalight' : p <= 0.8 ? '08-predive' : p < 0.87 ? '09-entry' :
  p < 0.95 ? '10-depth' : '11-finale';

mkdirSync(outDir, { recursive: true });
mkdirSync(path.join(root, 'qa/intermediate-frames'), { recursive: true });
mkdirSync(path.join(root, 'qa/reports'), { recursive: true });

const browser = await chromium.launch({
  executablePath: chrome,
  headless: true,
  args: ['--enable-unsafe-swiftshader', '--hide-scrollbars', '--force-device-scale-factor=1'],
});
const context = await browser.newContext({
  viewport: { width, height },
  deviceScaleFactor: 1,
  isMobile: mobile,
  hasTouch: mobile,
  reducedMotion: has('--reduced') ? 'reduce' : 'no-preference',
});
const page = await context.newPage();

const consoleErrors = [];
const pageErrors = [];
const failedRequests = [];
page.on('console', (m) => {
  if (m.type() === 'error') consoleErrors.push(m.text());
});
page.on('pageerror', (e) => pageErrors.push(String(e)));
page.on('requestfailed', (r) => failedRequests.push(`${r.url()} :: ${r.failure()?.errorText}`));
page.on('response', (r) => {
  if (r.status() >= 400) failedRequests.push(`${r.url()} :: HTTP ${r.status()}`);
});

console.log(`[capture] ${url} ${width}x${height} rev=${rev} chrome=${chrome}`);
await page.goto(url, { waitUntil: 'load', timeout: 60000 });
await page.evaluate(async () => {
  await window.__INSPECT__.ready;
});
await page.evaluate(() => window.__SUBMARINER_DEBUG__.setFrozen(true));

const viewpoints = await page.evaluate(() => window.__INSPECT__.viewpoints);
const wanted = opt('--viewpoints', '').split(',').filter(Boolean);
const list = wanted.length ? viewpoints.filter((v) => wanted.includes(v)) : viewpoints;
console.log(`[capture] viewpoints: ${list.join(', ')}`);

if (has('--plates')) {
  const plateDir = path.join(root, 'references/environments/plates');
  mkdirSync(plateDir, { recursive: true });
  const plateShots = [
    ['p006', 'white-studio'], ['p026', 'dry-navy-studio'], ['p046', 'white-engineering'],
    ['p067', 'chromalight-darkness'], ['p080', 'split-air-water'], ['p100', 'underwater-depths'],
  ];
  const plates = [];
  for (const [vp, label] of plateShots) {
    await page.evaluate((n) => window.__INSPECT__.teleport(n), vp);
    await page.waitForTimeout(500);
    await page.evaluate(() => {
      window.__watchRoot.visible = false;
    });
    await page.waitForTimeout(250);
    const file = `env-${label}-${vp}-${rev}.png`;
    await page.screenshot({ path: path.join(plateDir, file) });
    await page.evaluate(() => {
      window.__watchRoot.visible = true;
    });
    plates.push({ checkpoint: vp, environment: label, file });
    console.log(`  plate ${file}`);
  }
  writeFileSync(
    path.join(root, `qa/intermediate-frames/plates-manifest-${rev}.json`),
    JSON.stringify({ generatedAt: new Date().toISOString(), rev, plates }, null, 2),
  );
  console.log('[capture] plates done');
  await browser.close();
  process.exit(0);
}

const frames = [];
let transformManifest = null;
for (const name of list) {
  const t0 = Date.now();
  await page.evaluate((n) => window.__INSPECT__.teleport(n), name);
  await page.waitForTimeout(650);
  const state = await page.evaluate(() => window.__INSPECT__.getSceneState());
  const uiState = await page.evaluate(() => window.__INSPECT__.getState());
  if (!transformManifest) transformManifest = state.transformManifest;
  const phase = phaseOf(uiState.progress);
  const file = `phase-${phase}-${name}-${rev}.png`;
  await page.screenshot({ path: path.join(outDir, file) });
  frames.push({
    frameId: `${phase}-${name}-${rev}`,
    pdfPhase: phase,
    viewpoint: name,
    scrollProgress: +uiState.progress.toFixed(4),
    mechanicalState: state.mechanicalState,
    checkpoint: uiState.checkpoint,
    cameraPosition: state.camera.position.map((v) => +v.toFixed(4)),
    cameraQuaternion: state.camera.quaternion.map((v) => +v.toFixed(4)),
    cameraFov: +state.camera.fov.toFixed(2),
    watchPosition: state.watchPosition.map((v) => +v.toFixed(4)),
    watchQuaternion: state.watchQuaternion.map((v) => +v.toFixed(4)),
    stats: state.stats,
    captureResolution: [width, height],
    file,
    captureMs: Date.now() - t0,
  });
  console.log(`  ${file} p=${uiState.progress.toFixed(3)} ${state.mechanicalState} draws=${state.stats.drawCalls} tris=${state.stats.triangles}`);
}

// FPS sample at hero (frozen clock does not stop rAF)
const fps = await page.evaluate(
  () =>
    new Promise((resolve) => {
      let n = 0;
      const t0 = performance.now();
      const tick = () => {
        n++;
        if (performance.now() - t0 < 1500) requestAnimationFrame(tick);
        else resolve(Math.round(n / ((performance.now() - t0) / 1000)));
      };
      requestAnimationFrame(tick);
    }),
);

const manifest = {
  generatedAt: new Date().toISOString(),
  url,
  viewport: [width, height],
  mobile,
  rev,
  fpsSample: fps,
  consoleErrors,
  pageErrors,
  failedRequests,
  frames,
};
writeFileSync(
  path.join(root, `qa/intermediate-frames/capture-manifest-${rev}${mobile ? '-mobile' : ''}.json`),
  JSON.stringify(manifest, null, 2),
);
if (transformManifest) {
  writeFileSync(
    path.join(root, `qa/intermediate-frames/transform-manifest-${rev}.json`),
    JSON.stringify(transformManifest, null, 2),
  );
}
console.log(
  `[capture] done frames=${frames.length} fps~${fps} consoleErrors=${consoleErrors.length} pageErrors=${pageErrors.length} failedReq=${failedRequests.length}`,
);
await browser.close();
process.exit(consoleErrors.length || pageErrors.length || failedRequests.length ? 1 : 0);
