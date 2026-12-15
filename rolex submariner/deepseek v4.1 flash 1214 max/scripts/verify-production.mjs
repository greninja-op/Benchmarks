/**
 * PROJECT SUBMARINER — production behaviour verification.
 *
 * Unlike scripts/qa.mjs (which uses window.__INSPECT__), this script drives the
 * site the way a visitor does: real mouse wheel and real touch gestures, with
 * no debug API installed. It exists because the first deployment accidentally
 * started the runtime clock only inside the gated debug installer, leaving the
 * production page frozen at 0%.
 *
 * Usage: node scripts/verify-production.mjs [--url http://127.0.0.1:4173/]
 */
import { chromium } from 'playwright-core';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const CHROME = process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const args = process.argv.slice(2);
const opt = (name, fallback) => {
  const i = args.indexOf('--' + name);
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
};
const url = opt('url', 'http://127.0.0.1:4173/');
const outDir = 'qa/reports/production';
await mkdir(outDir, { recursive: true });

const checks = [];
const record = (name, ok, detail) => {
  checks.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ' — ' + detail : ''}`);
};

const browser = await chromium.launch({
  executablePath: CHROME,
  headless: true,
  args: ['--force_high_performance_gpu', '--ignore-gpu-blocklist', '--enable-gpu-rasterization', '--hide-scrollbars', '--mute-audio', '--disable-background-timer-throttling', '--disable-renderer-backgrounding'],
});

const errors = [];
async function readUi(page) {
  return page.evaluate(() => {
    const pct = document.querySelector('.footer-pct')?.textContent?.trim() ?? '';
    const chapter = document.querySelector('.footer-chapter')?.textContent?.replace(/\s+/g, ' ').trim() ?? '';
    const hero = document.querySelector('.hero-lockup');
    const title = document.querySelector('.hero-title');
    const titleStyle = title ? getComputedStyle(title) : null;
    return {
      pct,
      chapter,
      scrollY: Math.round(window.scrollY),
      scrollHeight: document.documentElement.scrollHeight,
      inspect: typeof window.__INSPECT__,
      heroOpacity: hero ? Number(getComputedStyle(hero).opacity) : null,
      heroDisplay: hero ? getComputedStyle(hero).display : null,
      titleOpacity: titleStyle ? Number(titleStyle.opacity) : null,
      titleRect: title ? { w: Math.round(title.getBoundingClientRect().width), h: Math.round(title.getBoundingClientRect().height) } : null,
      canvas: (() => { const c = document.querySelector('canvas'); return c ? { w: c.width, h: c.height } : null; })(),
    };
  });
}

try {
  // ======================= DESKTOP =======================
  {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
    const page = await context.newPage();
    page.on('pageerror', e => errors.push('[desktop pageerror] ' + e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push('[desktop console] ' + m.text()); });
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 90000 });

    // First sample shortly after boot: the intro should already be advancing.
    await page.waitForTimeout(700);
    const early = await readUi(page);
    record('desktop: debug API not exposed', early.inspect === 'undefined', `window.__INSPECT__ is ${early.inspect}`);

    // Wait for the intro to settle at the hero (06%).
    let settled = null;
    for (let i = 0; i < 60; i += 1) {
      await page.waitForTimeout(200);
      settled = await readUi(page);
      if (settled.pct === '06%') break;
    }
    record('desktop: load intro plays and settles at hero 06%', settled.pct === '06%', `pct=${settled.pct} scrollY=${settled.scrollY} after ${((Date.now()) % 1)}ms`);
    record('desktop: hero copy + canvas present after intro', settled.heroOpacity !== null && settled.heroOpacity > 0.5 && settled.canvas?.w > 0, `heroOpacity=${settled.heroOpacity?.toFixed?.(2)} title=${settled.titleRect?.w}x${settled.titleRect?.h} canvas=${settled.canvas?.w}x${settled.canvas?.h}`);
    await page.screenshot({ path: join(outDir, 'desktop-hero-1440x900.png') });

    // Real mouse wheel: scroll down in steps, progress must advance.
    await page.mouse.move(720, 520);
    const wheelTrace = [];
    for (let i = 0; i < 12; i += 1) {
      await page.mouse.wheel(0, 480);
      await page.waitForTimeout(180);
      const ui = await readUi(page);
      wheelTrace.push({ step: i + 1, pct: ui.pct, scrollY: ui.scrollY, chapter: ui.chapter });
    }
    await page.waitForTimeout(900);
    const scrolled = await readUi(page);
    const wheelPct = parseInt(wheelTrace[0].pct, 10);
    const finalPct = parseInt(scrolled.pct, 10);
    record('desktop: mouse wheel scrolls the page', wheelTrace[wheelTrace.length - 1].scrollY > 1000 && scrolled.scrollY > 1000, `scrollY=${scrolled.scrollY} of ${scrolled.scrollHeight}`);
    record('desktop: wheel drives the film timeline', finalPct > wheelPct && finalPct >= 25, `pct ${wheelTrace[0].pct} -> ${scrolled.pct}`);
    record('desktop: chapter readout follows the scroll', /ANATOMY|CROWN|BEZEL|CHROMALIGHT|ARCHITECTURE/.test(scrolled.chapter.toUpperCase()), `chapter="${scrolled.chapter}" pct=${scrolled.pct}`);
    await page.screenshot({ path: join(outDir, 'desktop-scrolled.png') });

    // Continue to the dark chromalight chapter via wheel to prove deep scroll works.
    for (let i = 0; i < 14; i += 1) {
      await page.mouse.wheel(0, 520);
      await page.waitForTimeout(140);
    }
    await page.waitForTimeout(1000);
    const deep = await readUi(page);
    record('desktop: deep scroll reaches a later chapter', parseInt(deep.pct, 10) > 40, `pct=${deep.pct} scrollY=${deep.scrollY} chapter="${deep.chapter}"`);
    await page.screenshot({ path: join(outDir, 'desktop-deep.png') });

    // Chapter dialog: open + jump.
    await page.click('#chapter-menu-trigger');
    await page.waitForTimeout(500);
    const dialogOpen = await page.evaluate(() => !!document.querySelector('dialog[open]'));
    record('desktop: chapters dialog opens', dialogOpen, '');
    if (dialogOpen) {
      await page.evaluate(() => {
        const rows = [...document.querySelectorAll('dialog[open] button, dialog[open] a')];
        rows.find(r => /chromalight/i.test(r.textContent || ''))?.click();
      });
      await page.waitForTimeout(1600);
      const jumped = await readUi(page);
      record('desktop: chapter jump scrolls without debug API', jumped.scrollY > 5000 && parseInt(jumped.pct, 10) >= 60, `pct=${jumped.pct} scrollY=${jumped.scrollY} chapter="${jumped.chapter}"`);
      await page.screenshot({ path: join(outDir, 'desktop-chromalight.png') });
    }

    // Scroll back up: progress must reverse.
    for (let i = 0; i < 30; i += 1) {
      await page.mouse.wheel(0, -900);
      await page.waitForTimeout(70);
    }
    await page.waitForTimeout(1000);
    const back = await readUi(page);
    record('desktop: scrolling back up rewinds the timeline', back.scrollY < 800 && parseInt(back.pct, 10) <= 12, `pct=${back.pct} scrollY=${back.scrollY}`);
    await context.close();
  }

  // ======================= MOBILE TOUCH =======================
  {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    const page = await context.newPage();
    page.on('pageerror', e => errors.push('[mobile pageerror] ' + e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push('[mobile console] ' + m.text()); });
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 90000 });
    let settled = null;
    for (let i = 0; i < 60; i += 1) {
      await page.waitForTimeout(200);
      settled = await readUi(page);
      if (settled.pct === '06%') break;
    }
    record('mobile: intro settles at hero 06%', settled.pct === '06%', `pct=${settled.pct} scrollY=${settled.scrollY}`);
    record('mobile: debug API not exposed', settled.inspect === 'undefined', '');
    await page.screenshot({ path: join(outDir, 'mobile-hero-390x844.png') });

    // Real touch event sequence via CDP. (Input.synthesizeScrollGesture only
    // emits touchstart/touchend in this headless Chrome build, so send the
    // moves explicitly.)
    const cdp = await context.newCDPSession(page);
    const touchPoint = y => [{ x: 195, y, radiusX: 8, radiusY: 8, force: 1, id: 1 }];
    const swipe = async (from, to, steps = 22) => {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: touchPoint(from) });
      for (let s = 1; s <= steps; s += 1) {
        const y = Math.round(from + ((to - from) * s) / steps);
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: touchPoint(y) });
        await page.waitForTimeout(12);
      }
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await page.waitForTimeout(700);
    };
    await swipe(650, 280);
    await page.waitForTimeout(900);
    const after1 = await readUi(page);
    record('mobile: touch swipe scrolls the page', after1.scrollY > 100, `scrollY ${settled.scrollY} -> ${after1.scrollY}, pct ${settled.pct} -> ${after1.pct}`);
    record('mobile: touch swipe drives the film timeline', parseInt(after1.pct, 10) > 6, `pct=${after1.pct}`);

    // More swipes to move through several chapters.
    for (let i = 0; i < 7; i += 1) {
      await swipe(680, 240);
    }
    await page.waitForTimeout(900);
    const deeper = await readUi(page);
    record('mobile: continued swipes advance through chapters', deeper.scrollY > after1.scrollY + 1500 && parseInt(deeper.pct, 10) >= 25, `scrollY=${deeper.scrollY} pct=${deeper.pct} chapter="${deeper.chapter}"`);
    await page.screenshot({ path: join(outDir, 'mobile-scrolled.png') });

    // Swipe back up.
    for (let i = 0; i < 12; i += 1) {
      await swipe(260, 720);
    }
    await page.waitForTimeout(900);
    const back = await readUi(page);
    record('mobile: swipe back rewinds the timeline', back.scrollY < 600 && parseInt(back.pct, 10) <= 12, `scrollY=${back.scrollY} pct=${back.pct}`);
    await context.close();
  }

  // ======================= INSPECT OPT-IN =======================
  {
    const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
    const page = await context.newPage();
    await page.goto(url + '?inspect=1', { waitUntil: 'domcontentloaded', timeout: 90000 });
    await page.waitForFunction(() => window.__INSPECT__?.isReady === true, null, { timeout: 60000 });
    const optIn = await page.evaluate(() => ({ inspect: typeof window.__INSPECT__, ready: window.__INSPECT__.isReady }));
    record('inspect opt-in (?inspect=1) still works for QA', optIn.inspect === 'object' && optIn.ready === true, JSON.stringify(optIn));
    await context.close();
  }
} catch (error) {
  record('harness completed without throwing', false, error.message);
} finally {
  await browser.close();
}

record('no console or page errors', errors.length === 0, errors.slice(0, 4).join(' | '));
const passed = checks.filter(c => c.ok).length;
const report = { generatedAt: new Date().toISOString(), url, mode: 'production build, no debug API, real wheel + touch', passed, total: checks.length, ok: passed === checks.length, checks, errors };
await writeFile(join(outDir, 'production-verification.json'), JSON.stringify(report, null, 2) + '\n');
console.log(`\n${passed}/${checks.length} production checks passed`);
process.exitCode = report.ok ? 0 : 1;
