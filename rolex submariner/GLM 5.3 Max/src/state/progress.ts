/**
 * Global progress store.
 *
 * The scroll timeline normalizes all chapter state to a single value p ∈ [0,1].
 * `progress` is a plain mutable record updated by GSAP ScrollTrigger and read
 * every frame inside the R3F render loop — no React re-renders involved.
 * The ambient clock is kept separate, as the brief demands, so hands keep
 * ticking independently of scroll (paused only in the time-setting window).
 */

export interface AmbientClock {
  /** seconds of elapsed wall time (advanced each frame unless paused) */
  t: number
}

export const progress = {
  /** normalized timeline progress 0..1 */
  p: 0,
  /** true while prefers-reduced-motion is active */
  reducedMotion: false,
}

export const ambient: AmbientClock = { t: 0 }

type Listener = (p: number) => void
const listeners = new Set<Listener>()

export function onProgress(fn: Listener): () => void {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

function setProgressImpl(p: number): void {
  progress.p = p
  for (const fn of listeners) fn(p)
}

/** Debug/testing hooks used by scripts/capture.mjs */
export const debugApi = {
  setProgress: setProgressImpl,
  getState: null as null | (() => unknown),
  getManifest: null as null | (() => unknown),
  /** live render statistics from the R3F renderer */
  getScene: null as null | (() => unknown),
  /** true while capture plates hide the watch and labels (?hide=1) */
  hidden: false,
  /** render-isolation flags for debugging */
  noCrystal: false,
  noDial: false,
  noDate: false,
  /** diagnostics */
  frames: 0,
  watchFrames: 0,
  setLog: [] as number[],
}

export function setProgress(p: number): void {
  if (debugApi.setLog.length < 40) debugApi.setLog.push(p)
  setProgressImpl(p)
}

if (typeof window !== 'undefined') {
  const w = window as unknown as Record<string, unknown>
  w.__SUBMARINER__ = debugApi
}
