import { clamp01, lerp, smootherstep, smoothstep } from './phases';

/**
 * Pure, deterministic mechanical model. Every demonstration state is derived
 * from the master scroll progress p; none of it relies on accumulated state.
 * The only separate clock is the ambient escapement, paused during setting.
 */

export type MechanicalState =
  | 'NORMAL_TIMEKEEPING'
  | 'DATE_SETTING'
  | 'CROWN_UNSCREWING'
  | 'TIME_SETTING'
  | 'CROWN_RESEALING'
  | 'BEZEL_ADJUSTMENT'
  | 'EXPLODED_INSPECTION'
  | 'REASSEMBLY'
  | 'LUME_DISPLAY'
  | 'PRE_DIVE'
  | 'WATER_ENTRY'
  | 'UNDERWATER'
  | 'FINALE';

export const BASE_CLOCK_SECONDS = 10 * 3600 + 10 * 60 + 30; // 10:10:30
export const START_DATE = 28;
export const SET_MINUTES = 30;
export const CLICKS_PER_REVOLUTION = 120;

export function stateAt(p: number): MechanicalState {
  if (p < 0.115) return 'NORMAL_TIMEKEEPING';
  if (p < 0.175) return 'DATE_SETTING';
  if (p < 0.18) return 'NORMAL_TIMEKEEPING';
  if (p < 0.225) return 'CROWN_UNSCREWING';
  if (p < 0.275) return 'TIME_SETTING';
  if (p < 0.3) return 'CROWN_RESEALING';
  if (p < 0.36) return 'BEZEL_ADJUSTMENT';
  if (p < 0.55) return 'EXPLODED_INSPECTION';
  if (p < 0.59) return 'REASSEMBLY';
  if (p < 0.72) return 'LUME_DISPLAY';
  if (p < 0.8) return 'PRE_DIVE';
  if (p < 0.87) return 'WATER_ENTRY';
  if (p < 0.955) return 'UNDERWATER';
  return 'FINALE';
}

const STATE_LABELS: Record<MechanicalState, string> = {
  NORMAL_TIMEKEEPING: 'Normal timekeeping',
  DATE_SETTING: 'Date index · quick-set',
  CROWN_UNSCREWING: 'Crown unscrewing',
  TIME_SETTING: 'Time setting · seconds stopped',
  CROWN_RESEALING: 'Crown resealing',
  BEZEL_ADJUSTMENT: 'Bezel · unidirectional',
  EXPLODED_INSPECTION: 'Exploded inspection',
  REASSEMBLY: 'Reassembly',
  LUME_DISPLAY: 'Chromalight display',
  PRE_DIVE: 'Pre-dive · dry',
  WATER_ENTRY: 'Water entry',
  UNDERWATER: 'Underwater',
  FINALE: 'Final signature',
};

export function stateLabel(s: MechanicalState) {
  return STATE_LABELS[s];
}

export function isTimeSetting(p: number) {
  return p >= 0.225 && p < 0.275;
}

export function secondsRunningAt(p: number) {
  return !(p >= 0.226 && p < 0.28);
}

export interface DateState {
  index: number; // continuous for rigid disc rotation
  day: number; // printed numeral shown at aperture
  stepping: boolean;
}

/** Staged date demonstration: 28 → 29 → 30. No change outside this window. */
export function dateStateAt(p: number): DateState {
  const s1 = smootherstep(0.13, 0.1395, p);
  const s2 = smootherstep(0.15, 0.1595, p);
  const index = START_DATE + s1 + s2;
  return {
    index,
    day: Math.round(index),
    stepping: (p > 0.128 && p < 0.143) || (p > 0.148 && p < 0.163),
  };
}

/** Date wheel rotation (radians around +Z). Each day advances clockwise. */
export function dateWheelAngleAt(p: number) {
  const { index } = dateStateAt(p);
  const step = (Math.PI * 2) / 31;
  return -((index - 1) * step);
}

export interface CrownState {
  extension: number; // metres along +X
  extensionMm: number;
  rotation: number; // radians about local +X
  rotationTurns: number;
  setOffsetMinutes: number;
  secondsStopped: boolean;
  sealed: boolean;
}

export function crownStateAt(p: number): CrownState {
  const unscrew = smootherstep(0.182, 0.208, p);
  const pull = smootherstep(0.214, 0.23, p);
  const push = smootherstep(0.266, 0.277, p);
  const reseal = smootherstep(0.281, 0.298, p);
  const settingTurns = smootherstep(0.234, 0.262, p);
  // 1.4 mm of thread release, then a further 3.2 mm pull to time-setting:
  // 4.6 mm total travel so the threaded tube and stem O-rings read clearly.
  const extension = 0.0014 * unscrew + 0.0032 * pull - 0.0032 * push - 0.0014 * reseal;
  const rotationTurns = -3 * unscrew + 3 * settingTurns + 3 * reseal;
  const setOffsetMinutes = SET_MINUTES * settingTurns;
  return {
    extension,
    extensionMm: extension * 1000,
    rotation: rotationTurns * Math.PI * 2,
    rotationTurns,
    setOffsetMinutes,
    secondsStopped: !secondsRunningAt(p),
    sealed: extension < 0.00008 && p > 0.02,
  };
}

export interface BezelState {
  angle: number; // cumulative angle rad about +Z (counter-clockwise viewed from front)
  clicks: number; // discrete clicks advanced in the demonstration
  resetting: boolean;
  displayDegrees: number;
}

const BEZEL_STAGES: [number, number][] = [
  [0.306, 0.3115],
  [0.315, 0.3205],
  [0.324, 0.3295],
  [0.333, 0.3385],
];
const CLICKS_PER_STAGE = 2; // 2 × 3° = 6° per measurable stage

/**
 * Unidirectional 120-click bezel: four discrete two-click stages rotate it
 * counter-clockwise by 24°. During the widen, forward rotation completes the
 * remaining 336° so the marker returns to 12 o'clock without ever reversing.
 */
export function bezelStateAt(p: number): BezelState {
  let stageSum = 0;
  let clicks = 0;
  for (const [a, b] of BEZEL_STAGES) {
    const f = smootherstep(a, b, p);
    stageSum += f;
    clicks += Math.round(f * CLICKS_PER_STAGE);
  }
  const reset = smootherstep(0.342, 0.356, p);
  const angle = stageSum * CLICKS_PER_STAGE * ((Math.PI * 2) / CLICKS_PER_REVOLUTION) + reset * ((Math.PI * 2) - 24 * (Math.PI / 180));
  const displayDegrees = (((angle * 180) / Math.PI) % 360 + 360) % 360;
  return { angle, clicks, resetting: reset > 0.001 && reset < 0.999, displayDegrees };
}

export function lumeLevelAt(p: number) {
  // Darkening starts at 59%, fully luminous at 67%, holds through 70%, fades by 74.5%.
  const rise = smoothstep(0.598, 0.672, p);
  const fall = smoothstep(0.7, 0.748, p);
  return clamp01(rise * (1 - fall));
}

/** Front assembly explosion: positive-Z layers. `order` 0 = crystal (first out, last back). */
export function frontLayerFactor(p: number, order: number) {
  const o = clamp01(order);
  const start = 0.372 + o * 0.048;
  const end = start + 0.058;
  const retractStart = 0.544 + (1 - o) * 0.007;
  const retractEnd = retractStart + 0.016;
  return smoothstep(start, end, p) * (1 - smoothstep(retractStart, retractEnd, p));
}

/** Rear explosion: negative-Z layers. `order` 0 = movement-side, 1 = caseback (last out, first back). */
export function rearLayerFactor(p: number, order: number) {
  const o = clamp01(order);
  const start = 0.48 + (1 - o) * 0.012;
  const end = start + 0.032;
  const retractStart = 0.544 + o * 0.007;
  const retractEnd = retractStart + 0.016;
  return smoothstep(start, end, p) * (1 - smoothstep(retractStart, retractEnd, p));
}

export interface ClockAngles {
  hour: number; // clockwise radians from 12
  minute: number;
  seconds: number;
}

/**
 * 28,800 vph = 8 beats per second. The seconds hand advances in eight discrete
 * steps each second; minute and hour hands are computed from the same clock.
 */
export function clockAngles(totalSeconds: number): ClockAngles {
  const t = ((totalSeconds % 43200) + 43200) % 43200;
  const stepped = Math.floor(t * 8 + 1e-6) / 8;
  const sec = stepped % 60;
  const minute = (t / 60) % 60;
  const hour = (t / 3600) % 12;
  return {
    hour: -(hour / 12) * Math.PI * 2,
    minute: -(minute / 60) * Math.PI * 2,
    seconds: -(sec / 60) * Math.PI * 2,
  };
}

export function formatClock(totalSeconds: number) {
  const t = ((totalSeconds % 86400) + 86400) % 86400;
  const h = Math.floor(t / 3600);
  const m = Math.floor((t % 3600) / 60);
  const s = Math.floor(t % 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

/** Impact/drop curve for the watch centre above/through the shared y=0 water plane. */
export function watchCenterYAt(p: number) {
  // Dry pre-dive hover, ballistic drop, full immersion, then deep descent.
  if (p <= 0.8) {
    // 0.72..0.80 establishes the held dry pose; any earlier value is unused for water.
    return lerp(0.155, 0.155, smoothstep(0.72, 0.8, p));
  }
  if (p <= 0.82) {
    // Ease into first contact: lowest bracelet point reaches y≈0.000 at 0.82.
    return lerp(0.155, 0.12, smootherstep(0.8, 0.82, p));
  }
  if (p <= 0.84) {
    return lerp(0.12, 0.012, smootherstep(0.82, 0.84, p));
  }
  if (p <= 0.87) {
    return lerp(0.012, -0.15, smootherstep(0.84, 0.87, p));
  }
  if (p <= 0.95) {
    return lerp(-0.15, -0.175, smootherstep(0.87, 0.95, p));
  }
  return -0.175;
}

export function waterMixAt(p: number) {
  return smoothstep(0.795, 0.825, p);
}
