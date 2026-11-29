import { create } from "zustand";
import type { PhaseId } from "./timeline";

export type Quality = "cinematic" | "balanced" | "safe";

export interface QualitySettings {
  dpr: [number, number];
  bloom: boolean;
  msaa: number;
  shadows: boolean;
  particleScale: number;
  transmission: boolean;
}

export const QUALITY_SETTINGS: Record<Quality, QualitySettings> = {
  cinematic: { dpr: [1, 1.75], bloom: true, msaa: 4, shadows: true, particleScale: 1, transmission: true },
  balanced: { dpr: [0.85, 1.35], bloom: true, msaa: 2, shadows: false, particleScale: 0.7, transmission: true },
  safe: { dpr: [0.7, 1], bloom: false, msaa: 0, shadows: false, particleScale: 0.45, transmission: false },
};

/**
 * Mutable per-frame state. This object is intentionally outside React: the
 * animation loop can write to it at 60–120 fps without triggering re-renders.
 */
export interface RuntimeState {
  /** Target scroll progress, set by ScrollTrigger. */
  pTarget: number;
  /** Damped progress used to render the current frame. */
  p: number;
  /** Load-driven hero entrance progress, 0..1. Played once. */
  entrance: number;
  /** Free-running movement clock (seconds), paused while the crown is pulled. */
  clock: number;
  /** Unfrozen wall-clock elapsed time for ambient effects. */
  elapsed: number;
  /** Debug: freeze all time-based animation. */
  frozen: boolean;
  /** Debug: when frozen, use this elapsed value. */
  frozenElapsed: number;
  /** Device / viewport facts. */
  width: number;
  height: number;
  dpr: number;
  isMobile: boolean;
  reducedMotion: boolean;
  /** Scroll height in CSS pixels, refreshed on resize. */
  scrollHeight: number;
  viewportHeight: number;
  /** Diagnostics. */
  fps: number;
  frameTimeMs: number;
  drawCalls: number;
  triangles: number;
  programs: number;
  ready: boolean;
  webglFailed: boolean;
  /** Debug handle filled in by the renderer. */
  debug: {
    scene?: unknown;
    camera?: unknown;
    gl?: unknown;
  };
}

/** Base movement clock chosen so the hands rest around 10:09:33 on load. */
const BASE_CLOCK = 33;

export const runtime: RuntimeState = {
  pTarget: 0,
  p: 0,
  entrance: 0,
  clock: BASE_CLOCK,
  elapsed: 0,
  frozen: false,
  frozenElapsed: 18.4,
  width: 1920,
  height: 1080,
  dpr: 1,
  isMobile: false,
  reducedMotion: false,
  scrollHeight: 1,
  viewportHeight: 1080,
  fps: 60,
  frameTimeMs: 16.6,
  drawCalls: 0,
  triangles: 0,
  programs: 0,
  ready: false,
  webglFailed: false,
  debug: {},
};

export interface UiStore {
  ready: boolean;
  loadingStage: string;
  loadingProgress: number;
  phaseId: PhaseId;
  phaseIndex: number;
  chapterVisible: boolean;
  quality: Quality;
  autoQuality: boolean;
  reducedMotion: boolean;
  detailsOpen: boolean;
  debugOpen: boolean;
  webglFailed: boolean;
  bootError: string | null;
  setReady: (v: boolean) => void;
  setLoading: (stage: string, progress: number) => void;
  setPhase: (id: PhaseId, index: number) => void;
  setQuality: (q: Quality) => void;
  setAutoQuality: (v: boolean) => void;
  setReducedMotion: (v: boolean) => void;
  setDetailsOpen: (v: boolean) => void;
  setDebugOpen: (v: boolean) => void;
  setWebglFailed: (v: boolean) => void;
  setBootError: (v: string | null) => void;
}

export const useUiStore = create<UiStore>((set) => ({
  ready: false,
  loadingStage: "Preparing studio",
  loadingProgress: 0,
  phaseId: "arrival",
  phaseIndex: 1,
  chapterVisible: true,
  quality: "cinematic",
  autoQuality: true,
  reducedMotion: false,
  detailsOpen: false,
  debugOpen: false,
  webglFailed: false,
  bootError: null,
  setReady: (ready) => set({ ready }),
  setLoading: (loadingStage, loadingProgress) => set({ loadingStage, loadingProgress }),
  setPhase: (phaseId, phaseIndex) => set({ phaseId, phaseIndex }),
  setQuality: (quality) => set({ quality }),
  setAutoQuality: (autoQuality) => set({ autoQuality }),
  setReducedMotion: (reducedMotion) => set({ reducedMotion }),
  setDetailsOpen: (detailsOpen) => set({ detailsOpen }),
  setDebugOpen: (debugOpen) => set({ debugOpen }),
  setWebglFailed: (webglFailed) => set({ webglFailed }),
  setBootError: (bootError) => set({ bootError }),
}));

