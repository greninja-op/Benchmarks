/**
 * Deterministic master timeline. Everything the visitor sees is a pure
 * function of normalized scroll progress `p` (0..1), plus the separate
 * ambient clock for live timekeeping/water drift. Reverse scrolling and
 * random seeks therefore always reproduce identical poses/mechanics.
 * All functions here are unit-tested (timeline.test.ts).
 */

export const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** Smoothstep between edges a..b (0 below a, 1 above b). */
export function sstep(a: number, b: number, x: number): number {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
}

export const easeInOut = (t: number) =>
  t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

/** Discrete mechanical clicks: fast step at interval start, then dwell. */
export function steppedEase(x: number, steps: number): number {
  const t = clamp01(x);
  const scaled = t * steps;
  const idx = Math.min(steps - 1, Math.floor(scaled));
  const frac = scaled - idx;
  const stepT = sstep(0, 0.35, frac);
  return (idx + stepT) / steps;
}

const DEG = Math.PI / 180;
export const rad = (d: number) => d * DEG;

// ---------------------------------------------------------------------------
// Base displayed time: 10:09:18 (classic product pose, seconds tick from here)
// ---------------------------------------------------------------------------
export const BASE_TIME_SEC = 10 * 3600 + 9 * 60 + 18;

// ---------------------------------------------------------------------------
// Mechanical state derivations (pure f(p))
// ---------------------------------------------------------------------------

/** Date disc index offset in steps: 0 = shows 28, 1 = 29, 2 = 30. */
export function dateOffsetSteps(p: number): number {
  return sstep(0.133, 0.143, p) + sstep(0.153, 0.163, p);
}

/** Crown axial travel outward (meters) along its local +X axis. */
export function crownOutM(p: number): number {
  const unscrew = sstep(0.185, 0.21, p) * (1 - sstep(0.275, 0.295, p));
  const pulled = sstep(0.215, 0.235, p) * (1 - sstep(0.27, 0.29, p));
  return 0.0016 * unscrew + 0.0028 * pulled;
}

/** Crown rotation about its axis, in turns (negative = unscrewing CCW). */
export function crownTurns(p: number): number {
  const unscrew = sstep(0.185, 0.21, p);
  const set = sstep(0.235, 0.275, p);
  const reseal = sstep(0.275, 0.295, p);
  return -2.5 * unscrew + 8 * set - 2.5 * reseal;
}

/** True while in the time-setting hold (seconds halted, ambient paused). */
export const settingActive = (p: number) => p > 0.23 && p < 0.28;

/** Seconds added to displayed time by the crown-setting demonstration. */
export function settingOffsetSec(p: number): number {
  return 7200 * easeInOut(sstep(0.235, 0.275, p));
}

/** Bezel rotation (radians about dial normal, CCW from front is positive). */
export function bezelAngleRad(p: number): number {
  const demo = steppedEase(sstep(0.30, 0.345, p), 24) * (60 * DEG);
  const reseat = 1 - sstep(0.55, 0.58, p); // re-indexed during reassembly seating
  return demo * reseat;
}

/** Front explosion amount 0..1. */
export const explodeFront = (p: number) =>
  sstep(0.36, 0.46, p) * (1 - sstep(0.545, 0.575, p));

/** Rear explosion amount 0..1. */
export const explodeRear = (p: number) =>
  sstep(0.495, 0.535, p) * (1 - sstep(0.54, 0.575, p));

/** Crown assembly outward separation during exploded views. */
export const explodeCrown = (p: number) =>
  sstep(0.38, 0.44, p) * (1 - sstep(0.545, 0.575, p));

/** Chromalight darkness factor 0 (bright) .. 1 (near-black lume). */
export function lumeDim(p: number): number {
  const down = sstep(0.595, 0.665, p);
  const up = sstep(0.70, 0.725, p);
  return down * (1 - up);
}

// ---------------------------------------------------------------------------
// Water (deterministic in p)
// ---------------------------------------------------------------------------

export const waterReveal = (p: number) => sstep(0.75, 0.79, p);

/** Watch root height (meters). Rises for pre-dive, falls through surface. */
const Y_KEYS: [number, number][] = [
  [0.0, 0], [0.72, 0], [0.76, 0.175], [0.8, 0.175], [0.82, 0.03], [0.835, -0.01],
  [0.87, -0.3], [0.9, -0.37], [0.95, -0.4], [1.0, -0.42],
];
export function watchYAt(p: number): number {
  return sampleScalar(Y_KEYS, p);
}

/** Splash crown pulse (gaussian around first contact). */
export const splashPulse = (p: number) =>
  Math.exp(-Math.pow((p - 0.83) / 0.017, 2));

/** 0..1 progress of contact -> full immersion. */
export const immersion = (p: number) => sstep(0.815, 0.87, p);

/** Ripple expansion phase 0..1 (three rings offset from this). */
export const ripplePhase = (p: number) => clamp01((p - 0.812) / 0.065);

/** Ballistic droplet local time 0..1. */
export const dropletTau = (p: number) => clamp01((p - 0.815) / 0.045);

/** Bubble density 0..1 (surges at entry, settles for finale). */
export const bubbleDensity = (p: number) =>
  sstep(0.815, 0.865, p) * (1 - 0.97 * sstep(0.93, 0.96, p));

/** Caustic light strength on the watch/backdrop. */
export const causticAmt = (p: number) => sstep(0.845, 0.90, p) * (1 - 0.25 * sstep(0.95, 1.0, p));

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

export function mechanicalStateAt(p: number): MechanicalState {
  if (p >= 0.95) return 'FINALE';
  if (p >= 0.87) return 'UNDERWATER';
  if (p >= 0.80) return 'WATER_ENTRY';
  if (p >= 0.72) return 'PRE_DIVE';
  if (p >= 0.59) return 'LUME_DISPLAY';
  if (p >= 0.545) return 'REASSEMBLY';
  if (p >= 0.36) return 'EXPLODED_INSPECTION';
  if (p >= 0.345) return 'EXPLODED_INSPECTION';
  if (p >= 0.30) return 'BEZEL_ADJUSTMENT';
  if (p >= 0.285) return 'CROWN_RESEALING';
  if (p > 0.23 && p < 0.28) return 'TIME_SETTING';
  if (p >= 0.215) return 'TIME_SETTING';
  if (p >= 0.185) return 'CROWN_UNSCREWING';
  if (p >= 0.13 && p <= 0.175) return 'DATE_SETTING';
  return 'NORMAL_TIMEKEEPING';
}

/** Displayed time-of-day in seconds (ambient + base + setting demonstration). */
export function displayedTimeSec(p: number, ambientSec: number): number {
  return BASE_TIME_SEC + ambientSec + settingOffsetSec(p);
}

/** Hand angles (radians about +Z, CW viewed from front is negative). */
export function handAngles(p: number, ambientSec: number) {
  const t = displayedTimeSec(p, ambientSec);
  const steppedSec = Math.floor(t * 8) / 8; // 28,800 vph ≈ 8 steps/s
  return {
    hour: -2 * Math.PI * ((t / 43200) % 1),
    minute: -2 * Math.PI * ((t / 3600) % 1),
    second: -2 * Math.PI * ((steppedSec % 60) / 60),
    // Disc rotates clockwise (viewed from front) so the next numeral,
    // seated CCW of the window, drops into the aperture.
    dateDisc: -dateOffsetSteps(p) * ((2 * Math.PI) / 31),
  };
}

// ---------------------------------------------------------------------------
// Keyframe sampling (camera, watch pose, environment)
// ---------------------------------------------------------------------------

export function sampleScalar(keys: [number, number][], p: number): number {
  if (p <= keys[0][0]) return keys[0][1];
  for (let i = 0; i < keys.length - 1; i++) {
    const [p0, v0] = keys[i];
    const [p1, v1] = keys[i + 1];
    if (p <= p1) {
      const t = sstep(p0, p1, p);
      return lerp(v0, v1, t);
    }
  }
  return keys[keys.length - 1][1];
}

export type Vec3 = [number, number, number];

export function sampleVec3(keys: [number, Vec3][], p: number): Vec3 {
  if (p <= keys[0][0]) return keys[0][1];
  for (let i = 0; i < keys.length - 1; i++) {
    const [p0, v0] = keys[i];
    const [p1, v1] = keys[i + 1];
    if (p <= p1) {
      const t = sstep(p0, p1, p);
      return [lerp(v0[0], v1[0], t), lerp(v0[1], v1[1], t), lerp(v0[2], v1[2], t)];
    }
  }
  return keys[keys.length - 1][1];
}

/** Camera position/target/FOV keys. Watch sits near origin until the dive. */
export const CAM_POS: [number, Vec3][] = [
  [0.0, [0.015, -0.015, 0.135]],
  [0.06, [0.014, -0.012, 0.128]],
  [0.1, [0.006, 0.014, 0.215]],
  [0.12, [0.055, 0.015, 0.16]],
  [0.14, [0.045, 0.008, 0.105]],
  [0.16, [0.045, 0.008, 0.105]],
  [0.18, [0.16, 0.07, 0.3]],
  [0.21, [0.05, 0.07, 0.21]],
  [0.26, [0.045, 0.075, 0.22]],
  [0.3, [0.1, 0.16, 0.2]],
  [0.34, [0.22, 0.14, 0.42]],
  [0.36, [-0.155, 0.045, 0.135]],
  [0.46, [-0.165, 0.05, 0.13]],
  [0.49, [0.1, 0.05, 0.28]],
  [0.52, [0.325, 0.08, 0.025]],
  [0.59, [0.06, 0.03, 0.36]],
  [0.63, [0.0, 0.015, 0.27]],
  [0.72, [0.0, 0.015, 0.27]],
  [0.76, [0.2, 0.16, 0.34]],
  [0.8, [0.19, 0.13, 0.33]],
  [0.835, [0.2, 0.03, 0.33]],
  [0.87, [0.18, -0.14, 0.32]],
  [0.9, [0.16, -0.26, 0.3]],
  [0.95, [0.12, -0.33, 0.32]],
  [1.0, [0.0, -0.36, 0.24]],
];

export const CAM_TGT: [number, Vec3][] = [
  [0.0, [0, 0, 0]],
  [0.1, [0, 0, 0]],
  [0.12, [0.0105, 0, 0.004]],
  [0.16, [0.0108, 0, 0.006]],
  [0.18, [0.004, 0, 0]],
  [0.21, [0.01, 0, 0]],
  [0.26, [0.006, 0, 0]],
  [0.3, [0, 0.012, 0.004]],
  [0.34, [0, 0, 0]],
  [0.59, [0, 0, 0]],
  [0.72, [0, 0, 0]],
  [0.76, [0, 0.15, 0]],
  [0.8, [0, 0.16, 0]],
  [0.835, [0, -0.02, 0]],
  [0.87, [0, -0.22, 0]],
  [0.9, [0, -0.34, 0]],
  [0.95, [0, -0.4, 0]],
  [1.0, [0, -0.42, 0]],
];

const CAM_FOV: [number, number][] = [
  [0.0, 40], [0.1, 38], [0.12, 36], [0.16, 34], [0.18, 37],
  [0.3, 35], [0.36, 40], [0.59, 39], [0.63, 38], [0.8, 40], [1.0, 38],
];
export const camFovAt = (p: number) => sampleScalar(CAM_FOV, p);

/** Watch root Euler pose (degrees, XYZ intrinsic in three.js default). */
export const WATCH_EULER: [number, Vec3][] = [
  [0.0, [-58, -8, -90]],
  [0.06, [-58, -8, -90]],
  [0.1, [-3, -4, 0]],
  [0.12, [-6, -8, 0]],
  [0.18, [-8, -20, 0]],
  [0.23, [-10, -32, 0]],
  [0.28, [-10, -32, 0]],
  [0.3, [-18, -34, 0]],
  [0.36, [0, -88, 0]],
  [0.49, [0, -92, 0]],
  [0.54, [4, -166, 0]],
  [0.58, [0, -92, 0]],
  [0.63, [0, 0, 0]],
  [0.72, [0, 0, 0]],
  [0.8, [12, -22, 0]],
  [0.87, [14, -18, 0]],
  [0.95, [12, -14, 0]],
  [1.0, [0, 0, 0]],
];

export interface EnvState {
  top: Vec3; mid: Vec3; bot: Vec3;
  fog: Vec3; fogDensity: number;
  exposure: number; envInt: number; keyInt: number; rimInt: number; hemiInt: number;
  shadow: number; // shadow-catcher opacity factor
}

const hex = (h: string): Vec3 => [
  parseInt(h.slice(1, 3), 16) / 255,
  parseInt(h.slice(3, 5), 16) / 255,
  parseInt(h.slice(5, 7), 16) / 255,
];

interface EnvKey extends Omit<EnvState, 'top' | 'mid' | 'bot' | 'fog'> {
  p: number; top: string; mid: string; bot: string; fog: string;
}

const ENV_KEYS: EnvKey[] = [
  { p: 0.0, top: '#F5F7FA', mid: '#EDF3F8', bot: '#C4DCEB', fog: '#EAF2F8', fogDensity: 0.5, exposure: 1.06, envInt: 1.05, keyInt: 2.4, rimInt: 0.7, hemiInt: 0.5, shadow: 0.12 },
  { p: 0.1, top: '#F5F7FA', mid: '#EDF3F8', bot: '#C4DCEB', fog: '#EAF2F8', fogDensity: 0.5, exposure: 1.05, envInt: 0.95, keyInt: 2.3, rimInt: 0.9, hemiInt: 0.45, shadow: 0.08 },
  { p: 0.13, top: '#0D2A47', mid: '#081C30', bot: '#050F1C', fog: '#081C30', fogDensity: 0.45, exposure: 1.05, envInt: 0.7, keyInt: 2.2, rimInt: 2.0, hemiInt: 0.18, shadow: 0.08 },
  { p: 0.18, top: '#0D2A47', mid: '#081C30', bot: '#050F1C', fog: '#081C30', fogDensity: 0.45, exposure: 1.05, envInt: 0.7, keyInt: 2.2, rimInt: 2.0, hemiInt: 0.18, shadow: 0.08 },
  { p: 0.3, top: '#0D2A47', mid: '#081C30', bot: '#050F1C', fog: '#081C30', fogDensity: 0.45, exposure: 1.05, envInt: 0.75, keyInt: 2.3, rimInt: 2.0, hemiInt: 0.18, shadow: 0.06 },
  { p: 0.36, top: '#FFFFFF', mid: '#F7F8FA', bot: '#EDF1F5', fog: '#FFFFFF', fogDensity: 0.3, exposure: 1.0, envInt: 1.1, keyInt: 2.6, rimInt: 0.5, hemiInt: 0.6, shadow: 0.08 },
  { p: 0.59, top: '#F7F8FA', mid: '#EFF3F7', bot: '#D9E4EE', fog: '#F2F6FA', fogDensity: 0.3, exposure: 1.02, envInt: 1.05, keyInt: 2.5, rimInt: 0.7, hemiInt: 0.55, shadow: 0.14 },
  { p: 0.665, top: '#02060A', mid: '#02060A', bot: '#000000', fog: '#02060A', fogDensity: 0.8, exposure: 0.9, envInt: 0.06, keyInt: 0.12, rimInt: 0.5, hemiInt: 0.03, shadow: 0 },
  { p: 0.7, top: '#02060A', mid: '#02060A', bot: '#000000', fog: '#02060A', fogDensity: 0.8, exposure: 0.9, envInt: 0.06, keyInt: 0.12, rimInt: 0.5, hemiInt: 0.03, shadow: 0 },
  { p: 0.74, top: '#DAE8F2', mid: '#CFE2F2', bot: '#9FBFD9', fog: '#CFE2F2', fogDensity: 0.45, exposure: 1.05, envInt: 0.9, keyInt: 2.4, rimInt: 0.9, hemiInt: 0.5, shadow: 0.1 },
  { p: 0.8, top: '#DAE8F2', mid: '#C9DFEF', bot: '#0B4770', fog: '#B9D4E8', fogDensity: 0.5, exposure: 1.05, envInt: 0.95, keyInt: 2.5, rimInt: 1.0, hemiInt: 0.45, shadow: 0 },
  { p: 0.87, top: '#07518A', mid: '#07518A', bot: '#04263F', fog: '#07518A', fogDensity: 0.85, exposure: 1.08, envInt: 0.8, keyInt: 2.6, rimInt: 1.2, hemiInt: 0.3, shadow: 0 },
  { p: 0.95, top: '#053A66', mid: '#031B2C', bot: '#020D18', fog: '#031B2C', fogDensity: 1.05, exposure: 1.1, envInt: 0.75, keyInt: 2.4, rimInt: 1.0, hemiInt: 0.22, shadow: 0 },
  { p: 1.0, top: '#053A66', mid: '#031B2C', bot: '#020D18', fog: '#031B2C', fogDensity: 1.05, exposure: 1.12, envInt: 0.75, keyInt: 2.4, rimInt: 1.0, hemiInt: 0.22, shadow: 0 },
];

function envNum(key: keyof Omit<EnvState, 'top' | 'mid' | 'bot' | 'fog'>, p: number): number {
  const keys: [number, number][] = ENV_KEYS.map((k) => [k.p, k[key] as number]);
  return sampleScalar(keys, p);
}

function envColor(key: 'top' | 'mid' | 'bot' | 'fog', p: number): Vec3 {
  const keys: [number, Vec3][] = ENV_KEYS.map((k) => [k.p, hex(k[key])]);
  return sampleVec3(keys, p);
}

export function envAt(p: number): EnvState {
  return {
    top: envColor('top', p),
    mid: envColor('mid', p),
    bot: envColor('bot', p),
    fog: envColor('fog', p),
    fogDensity: envNum('fogDensity', p),
    exposure: envNum('exposure', p),
    envInt: envNum('envInt', p),
    keyInt: envNum('keyInt', p),
    rimInt: envNum('rimInt', p),
    hemiInt: envNum('hemiInt', p),
    shadow: envNum('shadow', p),
  };
}

/** Entrance rise factor 0..1 by load clock (1 = complete). Runs once. */
export function entranceEase(loadElapsedSec: number): number {
  const t = clamp01(loadElapsedSec / 1.4);
  return 1 - Math.pow(1 - t, 3); // easeOutCubic
}
