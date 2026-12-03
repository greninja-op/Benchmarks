import { chromium } from 'playwright';
import fs from 'node:fs/promises';
import path from 'node:path';

const mobile = process.argv.includes('--mobile');
const part = Number(process.argv.find((arg) => arg.startsWith('--part='))?.split('=')[1] ?? 0);
const baseURL = process.env.QA_URL ?? 'http://localhost:5188';
const all = [0, 0.03, 0.06, 0.10, 0.12, 0.14, 0.16, 0.18, 0.21, 0.23, 0.26, 0.28, 0.30, 0.32, 0.34, 0.36, 0.39, 0.42, 0.46, 0.49, 0.52, 0.55, 0.58, 0.59, 0.63, 0.67, 0.70, 0.72, 0.75, 0.77, 0.80, 0.82, 0.84, 0.87, 0.90, 0.93, 0.95, 0.97, 0.99, 1];
const mobileFrames = [0, 0.06, 0.10, 0.14, 0.18, 0.23, 0.30, 0.36, 0.46, 0.52, 0.59, 0.67, 0.75, 0.80, 0.84, 0.87, 0.90, 0.95, 0.99, 1];
let checkpoints = mobile ? mobileFrames : all;
if (part === 1) checkpoints = checkpoints.filter((p) => p <= 0.49);
if (part === 2) checkpoints = checkpoints.filter((p) => p >= 0.52);
const outputDir = mobile ? 'qa/screenshots/mobile' : 'qa/keyframes';
await fs.mkdir(outputDir, { recursive: true });
const browser = await chromium.launch({ headless: true, args: ['--use-angle=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'] });
const context = await browser.newContext({
  viewport: mobile ? { width: 1080, height: 1920 } : { width: 1920, height: 1080 },
  deviceScaleFactor: 1,
  isMobile: mobile,
  hasTouch: mobile,
});
const page = await context.newPage();
const errors = [];
page.on('pageerror', (error) => errors.push(error.message));
page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });
await page.goto(baseURL, { waitUntil: 'networkidle', timeout: 90000 });
await page.waitForFunction(() => window.__SUBMARINER__, { timeout: 45000 });
await page.evaluate(() => document.fonts.ready);
await page.evaluate(() => { window.__SUBMARINER__.pause(); window.__SUBMARINER__.setTime(42); });
const manifest = [];
for (const p of checkpoints) {
  await page.evaluate((value) => { window.__SUBMARINER__.seek(value); window.__SUBMARINER__.skipEntrance(); }, p);
  await page.waitForTimeout(p >= 0.36 && p <= 0.59 ? 1700 : 750);
  const phaseIndex = p < 0.10 ? 1 : p < 0.18 ? 2 : p < 0.30 ? 3 : p < 0.36 ? 4 : p < 0.49 ? 5 : p < 0.59 ? 6 : p < 0.72 ? 7 : p < 0.80 ? 8 : p < 0.87 ? 9 : p < 0.95 ? 10 : 11;
  const frameId = `phase-${String(phaseIndex).padStart(2, '0')}-p${String(Math.round(p * 100)).padStart(3, '0')}-${mobile ? 'mobile' : 'desktop'}-final`;
  const filename = `${frameId}.png`;
  await page.screenshot({ path: path.join(outputDir, filename) });
  const runtime = await page.evaluate(() => window.__SUBMARINER__.inspect());
  const components = await page.evaluate(() => window.__SUBMARINER__.components());
  manifest.push({
    frameId,
    pdfPage: phaseIndex + 2,
    phase: runtime.phase.id,
    scrollProgress: p,
    cameraPosition: runtime.camera.position,
    cameraQuaternion: runtime.camera.quaternion,
    cameraTarget: runtime.camera.target,
    cameraFov: runtime.camera.fov,
    watchPosition: components.watchRoot?.position,
    watchQuaternion: components.watchRoot?.quaternion,
    mechanicalState: runtime.state,
    componentTransforms: components,
    lightingState: { background: runtime.background, exposure: runtime.exposure },
    environmentState: runtime.environmentState,
    waterState: runtime.waterState,
    typographyState: runtime.typographyState,
    captureResolution: mobile ? [1080, 1920] : [1920, 1080],
    measuredFps: Number(runtime.fps ?? 0),
    file: `${outputDir}/${filename}`,
  });
  await fs.writeFile(`qa/reports/capture-manifest-${mobile ? 'mobile' : `desktop-${part || 'all'}`}.json`, JSON.stringify({ generatedAt: new Date().toISOString(), baseURL, errors, frames: manifest }, null, 2));
  console.log(filename, runtime.state, `${runtime.fps ?? '?'} fps`);
}
await browser.close();
