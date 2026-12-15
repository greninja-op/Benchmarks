import { clamp01 } from './phases';
import { finishIntro, runtime } from './runtime';

/**
 * Public navigation helpers.
 *
 * These are the only scroll-jump primitives the UI needs, and they are safe to
 * ship in production. The authoring/debug surface (`window.__INSPECT__`) is
 * installed separately and only in development or with `?inspect=1`.
 */

function scrollRange() {
  const start = runtime.scrollStart || 0;
  const end =
    runtime.scrollEnd && runtime.scrollEnd > start
      ? runtime.scrollEnd
      : Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
  return { start, end };
}

/** Jump to master progress `p`, driving the real scroll position. */
export function seekToProgress(p: number) {
  const x = clamp01(p);
  finishIntro(true);
  const minP = runtime.scrollMinP;
  if (x < minP - 1e-5) {
    runtime.lockP = x;
    runtime.progress = x;
    runtime.target = minP;
    const { start } = scrollRange();
    window.scrollTo({ top: start, behavior: 'instant' as ScrollBehavior });
    requestAnimationFrame(() => {
      if (runtime.lockP !== null) runtime.progress = x;
    });
    return;
  }
  runtime.lockP = null;
  const { start, end } = scrollRange();
  const s = (x - minP) / (1 - minP);
  window.scrollTo({ top: start + clamp01(s) * (end - start), behavior: 'instant' as ScrollBehavior });
  runtime.target = x;
  runtime.progress = x;
  // ScrollTrigger computes progress from integer scroll offsets and can land a
  // few 1e-5 below a chapter boundary. Restore the exact requested seek on the
  // next frame; a subsequent user scroll takes over normally.
  requestAnimationFrame(() => {
    if (runtime.lockP === null) {
      runtime.target = x;
      runtime.progress = x;
    }
  });
}

/** Lock a pose without relying on scroll (reduced-motion reading edition). */
export function setPose(p: number, scrollTop = true) {
  finishIntro(true);
  const x = clamp01(p);
  runtime.lockP = x;
  runtime.progress = x;
  runtime.target = x;
  if (scrollTop) window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
}
