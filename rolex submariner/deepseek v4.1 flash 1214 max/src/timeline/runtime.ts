import { clamp01 } from './phases';
import { isTimeSetting } from './mechanics';

/**
 * Mutable runtime for the normalized master timeline. ScrollTrigger writes
 * `target`; this clock adds a short, stable scrub and advances the separate
 * ambient seconds clock. Mechanical demonstrations remain pure functions of
 * `progress`, so seeking backwards or forwards is always deterministic.
 */
export interface RuntimeState {
  target: number;
  progress: number;
  scrubTimeConstant: number;
  time: number; // ambient animation clock for water/caustics/camera drift
  ambientSeconds: number; // separate escapement clock in seconds
  frozen: boolean; // deterministic capture clock
  ambientPaused: boolean;
  reducedMotion: boolean;
  annotationsVisible: boolean;
  annotationsManuallySet: boolean;
  ready: boolean;
  calibrated: boolean;
  loadEntranceDone: boolean;
  scrollStart: number;
  scrollEnd: number;
  fps: number;
  frameCount: number;
  lastFrameMs: number;
  settingWasActive: boolean;
  /** Load-driven entrance: 0 = below frame, 1 = settled hero (timeline p=.06). */
  introT: number;
  introDone: boolean;
  introDuration: number;
  introStartMs: number;
  introStarted: boolean;
  /** Manual checkpoint override (used only by the test/debug API for p < .06). */
  lockP: number | null;
  /** Scroll maps onto timeline p in [0.06, 1]; 0–6% is the load-driven arrival. */
  scrollMinP: number;
}

export const runtime: RuntimeState = {
  target: 0,
  progress: 0,
  scrubTimeConstant: 0.13,
  time: 0,
  ambientSeconds: 0,
  frozen: false,
  ambientPaused: false,
  reducedMotion: false,
  annotationsVisible: true,
  annotationsManuallySet: false,
  ready: false,
  calibrated: false,
  loadEntranceDone: false,
  scrollStart: 0,
  scrollEnd: 1,
  fps: 60,
  frameCount: 0,
  lastFrameMs: 0,
  settingWasActive: false,
  introT: 0,
  introDone: false,
  introDuration: 1.45,
  introStartMs: 0,
  introStarted: false,
  lockP: null,
  scrollMinP: 0.06,
};

export function effectiveProgress() {
  return runtime.lockP !== null ? runtime.lockP : runtime.progress;
}

export function finishIntro(snap = true) {
  if (runtime.introDone) return;
  runtime.introT = 1;
  runtime.introDone = true;
  if (snap) {
    runtime.progress = Math.max(runtime.progress, runtime.scrollMinP);
    runtime.target = Math.max(runtime.target, runtime.scrollMinP);
  }
}

export function restartIntro() {
  runtime.introT = 0;
  runtime.introDone = false;
  runtime.introStarted = false;
  runtime.introStartMs = 0;
  runtime.lockP = null;
  runtime.progress = 0;
  runtime.target = runtime.scrollMinP;
}

export function setTargetProgress(p: number) {
  runtime.target = clamp01(p);
}

export function snapProgress(p: number) {
  runtime.target = clamp01(p);
  runtime.progress = runtime.target;
}

export function setAmbientClock(seconds: number) {
  runtime.frozen = true;
  runtime.time = seconds;
  runtime.ambientSeconds = seconds % 43200;
}

export function resumeAmbientClock() {
  runtime.frozen = false;
}

export function pauseAmbientClock() {
  runtime.frozen = true;
  runtime.time = 4.2;
}

export interface RuntimeStep {
  dt: number;
  rawDt: number;
}

let rafId = 0;
let lastTs = 0;
let running = false;
const listeners = new Set<(state: RuntimeState, step: RuntimeStep) => void>();

export function stepRuntime(dtRaw: number): RuntimeStep {
  const dt = Math.min(0.05, Math.max(0, dtRaw));
  runtime.frameCount++;
  runtime.lastFrameMs = dt * 1000;
  if (dt > 0) runtime.fps += (1 / Math.max(dt, 1e-4) - runtime.fps) * 0.06;

  const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
  if (!runtime.frozen && !runtime.reducedMotion) {
    runtime.time += dt;
    const setting = isTimeSetting(runtime.progress) || isTimeSetting(runtime.target);
    // Stop the balance's visible seconds advance while the crown is in setting;
    // the ambient animation clock itself continues so water/camera remain alive.
    if (!setting && !runtime.ambientPaused && !runtime.reducedMotion) {
      runtime.ambientSeconds += dt;
    }
    runtime.settingWasActive = setting;

    // Load-driven arrival: 1.45 s restrained ease-out from below frame to hero.
    if (!runtime.reducedMotion && !runtime.introDone) {
      if (runtime.ready) {
        if (!runtime.introStarted) {
          runtime.introStarted = true;
          runtime.introStartMs = now;
        }
        const elapsed = (now - runtime.introStartMs) / 1000;
        runtime.introT = clamp01(elapsed / runtime.introDuration);
        if (runtime.introT >= 1) {
          runtime.introT = 1;
          runtime.introDone = true;
        }
      }
    } else if (runtime.reducedMotion) {
      runtime.introT = 1;
      runtime.introDone = true;
    }
  } else {
    runtime.time = Math.max(0, runtime.time);
  }

  if (runtime.reducedMotion) {
    runtime.progress = runtime.target;
  } else if (!runtime.introDone && !runtime.frozen && runtime.lockP === null) {
    // The arrival is fully load-driven; scroll cue waits until the hero settles.
    const eased = 1 - Math.pow(1 - runtime.introT, 3);
    runtime.progress = runtime.scrollMinP * eased;
  } else if (runtime.lockP === null) {
    const tc = runtime.scrubTimeConstant;
    const alpha = tc <= 0 ? 1 : 1 - Math.exp(-dt / tc);
    const diff = runtime.target - runtime.progress;
    if (Math.abs(diff) < 0.00003) runtime.progress = runtime.target;
    else runtime.progress += diff * alpha;
  }
  const step = { dt, rawDt: dtRaw };
  listeners.forEach((fn) => fn(runtime, step));
  return step;
}

export function startRuntimeClock() {
  if (running) return () => {};
  running = true;
  lastTs = 0;
  const loop = (ts: number) => {
    if (!running) return;
    const dt = lastTs ? (ts - lastTs) / 1000 : 1 / 60;
    lastTs = ts;
    stepRuntime(dt);
    rafId = requestAnimationFrame(loop);
  };
  rafId = requestAnimationFrame(loop);
  return stopRuntimeClock;
}

export function stopRuntimeClock() {
  running = false;
  if (rafId) cancelAnimationFrame(rafId);
  rafId = 0;
}

export function subscribeRuntime(fn: (state: RuntimeState, step: RuntimeStep) => void) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
