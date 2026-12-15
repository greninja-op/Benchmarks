/**
 * PROJECT SUBMARINER — motion recording.
 *
 * Renders a deterministic sweep of the whole film (6% -> 100%) as a frame
 * sequence, then encodes MP4 (H.264) and WebM (VP9) with ffmpeg. Because the
 * frames are driven through the inspection API, the recording is reproducible.
 *
 * Usage: node scripts/record.mjs [--fps 15] [--seconds 18] [--width 1280] [--height 720]
 */
import { chromium } from 'playwright-core';
import { execFileSync } from 'node:child_process';
import { mkdir, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const CHROME = process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const FFMPEG = process.env.FFMPEG_PATH || 'ffmpeg';
const args = process.argv.slice(2);
const opt = (name, fallback) => {
  const i = args.indexOf('--' + name);
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
};
const fps = Number(opt('fps', '15'));
const seconds = Number(opt('seconds', '18'));
const width = Number(opt('width', '1280'));
const height = Number(opt('height', '720'));
const url = opt('url', 'http://127.0.0.1:5173/');
const outDir = 'qa/motion-recordings';
const frames = Math.round(fps * seconds);

const browser = await chromium.launch({
  executablePath: CHROME,
  headless: true,
  args: ['--force_high_performance_gpu', '--ignore-gpu-blocklist', '--enable-gpu-rasterization', '--hide-scrollbars', '--mute-audio', '--disable-background-timer-throttling', '--disable-renderer-backgrounding'],
});
const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1 });
const page = await context.newPage();
await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 90000 });
await page.waitForFunction(() => window.__INSPECT__?.isReady === true, null, { timeout: 90000 });
await page.waitForTimeout(1600);
await page.evaluate(() => window.__INSPECT__.setClock(4.2));

const temp = await mkdtemp(join(tmpdir(), 'submariner-frames-'));
console.log(`Rendering ${frames} frames at ${width}x${height} -> ${temp}`);
for (let i = 0; i < frames; i += 1) {
  const progress = 0.06 + 0.94 * (i / (frames - 1));
  await page.evaluate(p => window.__INSPECT__.seek(p), progress);
  await page.evaluate(() => window.__INSPECT__.screenshotReady());
  await page.screenshot({ path: join(temp, `f${String(i).padStart(5, '0')}.png`) });
  if (i % 30 === 0) console.log(`  frame ${i}/${frames} p=${progress.toFixed(3)}`);
}
await browser.close();

await mkdir(outDir, { recursive: true });
const input = join(temp, 'f%05d.png');
const mp4 = join(outDir, 'desktop-full-scroll.mp4');
const webm = join(outDir, 'desktop-full-scroll.webm');
execFileSync(FFMPEG, ['-y', '-framerate', String(fps), '-i', input, '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '23', '-movflags', '+faststart', mp4], { stdio: 'inherit' });
execFileSync(FFMPEG, ['-y', '-framerate', String(fps), '-i', input, '-c:v', 'libvpx-vp9', '-b:v', '0', '-crf', '36', '-row-mt', '1', webm], { stdio: 'inherit' });
await rm(temp, { recursive: true, force: true });
console.log(`Wrote ${mp4} and ${webm}`);
