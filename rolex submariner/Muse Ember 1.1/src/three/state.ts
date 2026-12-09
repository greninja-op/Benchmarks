import type { PerspectiveCamera } from 'three';

/**
 * Shared mutable runtime state (no React re-renders in the frame loop).
 * `targetP` is written by GSAP ScrollTrigger; `p` is the smoothed value
 * read by the 3D scene. `ambient` is the effective elapsed-time clock
 * (seconds): it advances in real time except while the crown is in the
 * time-setting hold, and is frozen entirely in QA freeze / reduced motion.
 */
export const CHECKPOINTS: { name: string; p: number; label: string }[] = [
  { name: 'p000', p: 0.0, label: 'Entrance — below frame' },
  { name: 'p003', p: 0.03, label: 'Entrance — halfway rise' },
  { name: 'p006', p: 0.06, label: 'Hero settled' },
  { name: 'p010', p: 0.1, label: 'Full dial front-on' },
  { name: 'p012', p: 0.12, label: 'Date enters center' },
  { name: 'p014', p: 0.14, label: 'Date 28 → 29' },
  { name: 'p016', p: 0.16, label: 'Date 29 → 30' },
  { name: 'p018', p: 0.18, label: 'Sealed crown / pull toward crown' },
  { name: 'p021', p: 0.21, label: 'Crown unscrewed' },
  { name: 'p023', p: 0.23, label: 'Crown pulled — setting position' },
  { name: 'p026', p: 0.26, label: 'Crown turns hands, seconds stopped' },
  { name: 'p028', p: 0.28, label: 'Crown pushed in and resealed' },
  { name: 'p030', p: 0.3, label: 'Normal timekeeping resumes / bezel macro' },
  { name: 'p032', p: 0.32, label: 'Bezel incremental rotation' },
  { name: 'p034', p: 0.34, label: 'Camera widens toward side rest' },
  { name: 'p036', p: 0.36, label: 'Vertical side rest, assembled' },
  { name: 'p039', p: 0.39, label: 'Crystal/bezel release' },
  { name: 'p042', p: 0.42, label: 'Hands/dial/calendar separate' },
  { name: 'p046', p: 0.46, label: 'Full front explosion' },
  { name: 'p049', p: 0.49, label: 'Orbit toward rear' },
  { name: 'p052', p: 0.52, label: 'Rear detail — rotor and gears' },
  { name: 'p055', p: 0.55, label: 'Reassembly begins' },
  { name: 'p058', p: 0.58, label: 'All parts seated' },
  { name: 'p059', p: 0.59, label: 'Vertical side rest (reassembled)' },
  { name: 'p063', p: 0.63, label: 'Chromalight halfway dim' },
  { name: 'p067', p: 0.67, label: 'Near-black, lume visible' },
  { name: 'p070', p: 0.7, label: 'Lume hold, seconds moving' },
  { name: 'p072', p: 0.72, label: 'Lighting returns toward pre-dive' },
  { name: 'p075', p: 0.75, label: 'Wide side view, dry' },
  { name: 'p077', p: 0.77, label: 'Water plane revealed below' },
  { name: 'p080', p: 0.8, label: 'Dry watch held above surface' },
  { name: 'p082', p: 0.82, label: 'First water contact' },
  { name: 'p084', p: 0.84, label: 'Partial immersion' },
  { name: 'p087', p: 0.87, label: 'Complete immersion' },
  { name: 'p090', p: 0.9, label: 'Depth typography appears' },
  { name: 'p093', p: 0.93, label: 'Calm water, caustics soften' },
  { name: 'p095', p: 0.95, label: 'Frontal rotation begins' },
  { name: 'p097', p: 0.97, label: 'Halfway to front' },
  { name: 'p099', p: 0.99, label: 'Upright, title begins' },
  { name: 'p100', p: 1.0, label: 'Final composition (ambient continues)' },
];

export interface RuntimeState {
  /** Smoothed master timeline progress 0..1 (scene reads this). */
  p: number;
  /** Raw target from scroll (GSAP writes this). */
  targetP: number;
  /** Effective ambient clock in seconds (paused in time-setting hold). */
  ambient: number;
  /** Furthest progress reached this load (entrance never replays). */
  maxP: number;
  /** Load timestamp (ms, performance.now) — entrance animation runs once. */
  loadT0: number;
  /** QA freeze: ambient clock + water time held constant. */
  frozen: boolean;
  /** prefers-reduced-motion active. */
  reducedMotion: boolean;
  /** Set by debug teleport so screenshots are deterministic. */
  deterministicSeek: boolean;
  /** While now < seekLockUntil, the loop pins progress to seekP (GSAP scrub ignored). */
  seekP: number;
  seekLockUntil: number;
  /** Per-frame annotation anchors: name -> world position [x,y,z]. */
  anchors: Map<string, [number, number, number]>;
  /** Mechanical state string for debug/QA ("NORMAL_TIMEKEEPING", ...). */
  mechanicalState: string;
  /** Renderer stats filled by the scene (draw calls, triangles, fps). */
  stats: { fps: number; drawCalls: number; triangles: number; programs: number };
  /** Live camera (set by the scene) for HTML annotation projection. */
  camera: PerspectiveCamera | null;
}

export const runtime: RuntimeState = {
  p: 0,
  targetP: 0,
  ambient: 0,
  maxP: 0,
  loadT0: typeof performance !== 'undefined' ? performance.now() : 0,
  frozen: false,
  reducedMotion: false,
  deterministicSeek: false,
  seekP: 0,
  seekLockUntil: 0,
  anchors: new Map(),
  mechanicalState: 'NORMAL_TIMEKEEPING',
  stats: { fps: 0, drawCalls: 0, triangles: 0, programs: 0 },
  camera: null,
};

export function checkpointAt(p: number): { name: string; p: number; label: string } {
  let best = CHECKPOINTS[0];
  for (const c of CHECKPOINTS) {
    if (Math.abs(c.p - p) < Math.abs(best.p - p)) best = c;
  }
  return best;
}
