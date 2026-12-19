import {
  BALANCE_FREQ_HZ,
  BASE_TIME_SECONDS,
  BEATS_PER_SECOND,
  CANONICAL_PHASES,
  WATER_LEVEL_Y,
} from './constants';
import {
  clamp01,
  easeInOutCubic,
  easeInOutSine,
  easeOutCubic,
  easeOutQuart,
  formatTimeHHMMSS,
  invLerp,
  lerp,
  sampleColorHex,
  sampleHermiteScalar,
  sampleHermiteVec3,
  sampleQuatSlerp,
  smootherstep,
  smoothstep,
  type KeyframeColor,
  type KeyframeEulerQuat,
  type KeyframeScalar,
  type KeyframeVec3,
} from './math';
import type {
  CrownStateLabel,
  EnvironmentMode,
  TimelineState,
} from '../types/watch';

/**
 * Watch orientation keyframes (Euler YXZ degrees -> unit quaternion slerp).
 * Convention: identity (0,0,0) = upright front-on (+X=3h crown, +Y=12h UP, +Z=dial front).
 * Horizontal hero (p=0..0.09): 12h right (+X), crown toward viewer (+Z), dial UP (+Y).
 */
const WATCH_ROT_KEYS: KeyframeEulerQuat[] = [
  { p: 0.0, eulerDeg: [-90, 0, -90] },
  { p: 0.06, eulerDeg: [-90, 0, -90] },
  { p: 0.075, eulerDeg: [-82, -8, -82] },
  // Smooth turn to upright front-on by p=0.10
  { p: 0.1, eulerDeg: [0, 0, 0] },
  { p: 0.18, eulerDeg: [0, 0, 0] },
  // Slight crown presentation tilt while keeping hands completely visible
  { p: 0.22, eulerDeg: [6, -24, 0] },
  { p: 0.28, eulerDeg: [6, -26, 0] },
  { p: 0.3, eulerDeg: [-6, -4, 0] },
  { p: 0.33, eulerDeg: [-10, 0, 0] },
  // Vertical side rest for engineering (p=0.36)
  { p: 0.36, eulerDeg: [0, -24, 0] },
  { p: 0.46, eulerDeg: [0, -18, 0] },
  // Orbit around to rear architecture (p=0.49..0.55)
  { p: 0.49, eulerDeg: [0, -145, 0] },
  { p: 0.52, eulerDeg: [0, -158, 0] },
  { p: 0.55, eulerDeg: [0, -140, 0] },
  // Reassembled vertical side rest (p=0.58..0.59)
  { p: 0.585, eulerDeg: [0, -22, 0] },
  { p: 0.59, eulerDeg: [0, -12, 0] },
  // Stationary front-on Chromalight (p=0.60..0.72)
  { p: 0.605, eulerDeg: [0, 0, 0] },
  { p: 0.72, eulerDeg: [0, 0, 0] },
  // Pre-dive side 3/4 dry air pose (p=0.75..0.80)
  { p: 0.755, eulerDeg: [-6, -34, 4] },
  { p: 0.8, eulerDeg: [-6, -34, 4] },
  // Dive / impact 3/4 pose tilting slightly forward into water
  { p: 0.84, eulerDeg: [8, -28, -6] },
  { p: 0.87, eulerDeg: [10, -26, -8] },
  // Depth descent preserving crisp dial readability
  { p: 0.91, eulerDeg: [5, -20, -4] },
  { p: 0.95, eulerDeg: [2, -16, -2] },
  // Upright straight-on finale (p=0.97..1.00)
  { p: 0.975, eulerDeg: [0, -5, 0] },
  { p: 1.0, eulerDeg: [0, 0, 0] },
];

/**
 * Watch center world position keyframes (meters).
 * Water plane rests at WATER_LEVEL_Y = -0.028.
 * Bracelet bottom extends ~0.026 m below watch center when upright.
 * So at watchY = +0.014, bottom = -0.012 => clear 16 mm dry air gap!
 */
const WATCH_POS_KEYS: KeyframeVec3[] = [
  // Arrival: rises from below frame over p=0.00..0.06
  { p: 0.0, v: [0, -0.056, 0] },
  { p: 0.03, v: [0, -0.024, 0] },
  { p: 0.06, v: [0, 0.0, 0] },
  { p: 0.1, v: [0, 0.0, 0] },
  { p: 0.3, v: [0, 0.0, 0] },
  // Side rest shifted slightly right of center for editorial composition
  { p: 0.36, v: [0.006, 0.0, 0] },
  { p: 0.46, v: [0.004, 0.0, 0] },
  { p: 0.52, v: [0.0, 0.0, 0] },
  { p: 0.59, v: [0.002, 0.0, 0] },
  // Chromalight centered stationary
  { p: 0.605, v: [0.0, 0.0, 0] },
  { p: 0.72, v: [0.0, 0.0, 0] },
  // Pre-dive dry air lifted cleanly above calm water plane (WATER_LEVEL_Y = -0.028)
  { p: 0.755, v: [0.0, 0.022, 0] },
  { p: 0.8, v: [0.0, 0.022, 0] },
  // Impact drop through horizontal waterline (-0.028)
  { p: 0.82, v: [0.0, -0.001, 0] },
  { p: 0.84, v: [0.0, -0.028, 0] },
  { p: 0.87, v: [0.0, -0.066, 0] },
  // Controlled underwater descent
  { p: 0.91, v: [0.0, -0.092, 0] },
  { p: 0.95, v: [0.0, -0.106, 0] },
  // Upright finale centered
  { p: 0.98, v: [0.0, -0.108, 0] },
  { p: 1.0, v: [0.0, -0.108, 0] },
];

/** Camera world position keyframes (meters). */
const CAM_POS_KEYS: KeyframeVec3[] = [
  // p=0..0.06: Low horizontal hero macro (crown centered, dial ~63° from front-on, clean space for SUBMARINER!)
  { p: 0.0, v: [0.0, 0.036, 0.098] },
  { p: 0.03, v: [0.0, 0.036, 0.097] },
  { p: 0.06, v: [0.0, 0.036, 0.096] },
  // p=0.10: Full dial front-on
  { p: 0.1, v: [0.0, 0.0, 0.106] },
  // p=0.12..0.16: Dolly tight onto 3 o'clock date / Cyclops macro (aligned to x=0.00985 real GLB aperture!)
  { p: 0.12, v: [0.011, 0.0, 0.062] },
  { p: 0.14, v: [0.0102, 0.0, 0.052] },
  { p: 0.16, v: [0.0102, 0.0, 0.052] },
  // p=0.18: Pull back toward crown while keeping hands visible
  { p: 0.18, v: [0.032, 0.004, 0.068] },
  // p=0.21..0.28: Crown-side 3/4 view (both threaded crown AND dial hands clearly visible!)
  { p: 0.21, v: [0.056, 0.008, 0.056] },
  { p: 0.23, v: [0.060, 0.008, 0.058] },
  { p: 0.26, v: [0.058, 0.009, 0.062] },
  { p: 0.28, v: [0.056, 0.008, 0.060] },
  // p=0.30..0.33: Move upward to focus on 12 o'clock ceramic bezel & pip
  { p: 0.3, v: [0.006, 0.024, 0.056] },
  { p: 0.32, v: [0.0, 0.022, 0.060] },
  { p: 0.34, v: [0.055, 0.012, 0.115] },
  // p=0.36: Vertical side rest, full closed 80 mm bracelet unclipped
  { p: 0.36, v: [0.156, 0.012, 0.108] },
  // p=0.39..0.46: Front explosion 3/4 upright perspective showing full bracelet + axial stack
  { p: 0.39, v: [0.168, 0.014, 0.138] },
  { p: 0.42, v: [0.180, 0.016, 0.148] },
  { p: 0.46, v: [0.192, 0.018, 0.158] },
  // p=0.49..0.55: Rear explosion 3/4 macro showing rotor, bridges, barrel, gearTrain, balance, escapement (clears right labels!)
  { p: 0.49, v: [-0.205, 0.020, 0.184] },
  { p: 0.52, v: [-0.214, 0.024, 0.194] },
  { p: 0.55, v: [-0.202, 0.018, 0.182] },
  // p=0.585..0.59: Reassembled vertical side rest (plenty of margin for full 80 mm GLB bracelet!)
  { p: 0.585, v: [0.152, 0.010, 0.118] },
  { p: 0.59, v: [0.128, 0.008, 0.128] },
  // p=0.605..0.72: Stationary straight-on medium framing for Chromalight, pulling cleanly back by p=0.72
  { p: 0.605, v: [0.0, 0.0, 0.118] },
  { p: 0.70, v: [0.0, 0.0, 0.118] },
  { p: 0.72, v: [0.0, 0.0, 0.152] },
  // p=0.755..0.80: Wide pre-dive side view (waterline near 58–62% viewport, full bracelet unclipped!)
  { p: 0.755, v: [0.168, 0.010, 0.168] },
  { p: 0.8, v: [0.166, 0.010, 0.166] },
  // p=0.82..0.87: Side-on split waterline camera (zero tank edges, complete watch & bracelet in frame)
  { p: 0.82, v: [0.132, -0.012, 0.162] },
  { p: 0.84, v: [0.128, -0.020, 0.166] },
  { p: 0.87, v: [0.122, -0.056, 0.164] },
  // p=0.91..0.95: Following underwater 3/4 camera (shifted gently left of 300 m rating text!)
  { p: 0.91, v: [0.095, -0.086, 0.172] },
  { p: 0.95, v: [0.068, -0.102, 0.170] },
  // p=0.98..1.00: Centered upright straight-on finale (full bracelet unclipped!)
  { p: 0.98, v: [0.0, -0.108, 0.172] },
  { p: 1.0, v: [0.0, -0.108, 0.172] },
];

const CAM_TARGET_KEYS: KeyframeVec3[] = [
  { p: 0.0, v: [0.0, -0.002, 0.004] },
  { p: 0.06, v: [0.0, -0.001, 0.004] },
  { p: 0.1, v: [0.0, 0.0, 0.0] },
  { p: 0.12, v: [0.009, 0.0, 0.004] },
  { p: 0.14, v: [0.00985, 0.0, 0.004] },
  { p: 0.16, v: [0.00985, 0.0, 0.004] },
  { p: 0.18, v: [0.0095, 0.0, 0.004] },
  // Keep both hands (center dial) and crown (+X) comfortably inside frame
  { p: 0.21, v: [0.011, 0.001, 0.002] },
  { p: 0.26, v: [0.010, 0.001, 0.002] },
  { p: 0.28, v: [0.010, 0.001, 0.002] },
  { p: 0.3, v: [0.0, 0.012, 0.002] },
  { p: 0.32, v: [0.0, 0.010, 0.002] },
  { p: 0.36, v: [-0.002, 0.0, -0.022] },
  // Center on exploded stack + closed bracelet
  { p: 0.42, v: [0.0, 0.0, 0.002] },
  { p: 0.46, v: [0.0, 0.0, 0.006] },
  { p: 0.49, v: [0.0, 0.0, -0.012] },
  { p: 0.52, v: [0.0, 0.0, -0.016] },
  { p: 0.55, v: [0.0, 0.0, -0.012] },
  { p: 0.59, v: [0.0, 0.0, -0.012] },
  { p: 0.605, v: [0.0, 0.0, 0.0] },
  { p: 0.72, v: [0.0, 0.0, 0.0] },
  // Pre-dive target sits just below watch so water plane falls at ~58-62% viewport height & top lug has room
  { p: 0.755, v: [0.0, -0.002, -0.022] },
  { p: 0.8, v: [0.0, -0.002, -0.022] },
  { p: 0.82, v: [0.0, -0.018, -0.018] },
  { p: 0.84, v: [0.0, -0.028, -0.018] },
  { p: 0.87, v: [0.0, -0.064, -0.014] },
  { p: 0.91, v: [0.018, -0.090, -0.016] },
  { p: 0.95, v: [0.008, -0.105, -0.010] },
  { p: 0.98, v: [0.0, -0.108, -0.006] },
  { p: 1.0, v: [0.0, -0.108, -0.006] },
];

const CAM_FOV_KEYS: KeyframeScalar[] = [
  { p: 0.0, v: 26 },
  { p: 0.06, v: 26 },
  { p: 0.1, v: 28 },
  { p: 0.14, v: 24 },
  { p: 0.18, v: 28 },
  { p: 0.24, v: 27 },
  { p: 0.3, v: 26 },
  { p: 0.36, v: 30 },
  { p: 0.46, v: 32 },
  { p: 0.52, v: 32 },
  { p: 0.59, v: 30 },
  { p: 0.605, v: 28 },
  { p: 0.72, v: 28 },
  { p: 0.755, v: 31 },
  { p: 0.8, v: 31 },
  { p: 0.84, v: 31 },
  { p: 0.9, v: 31 },
  { p: 0.95, v: 30 },
  { p: 1.0, v: 29 },
];

const BG_TOP_KEYS: KeyframeColor[] = [
  { p: 0.0, hex: '#F5F7FA' },
  { p: 0.08, hex: '#F5F7FA' },
  { p: 0.102, hex: '#102B46' },
  { p: 0.175, hex: '#102B46' },
  { p: 0.2, hex: '#081C30' },
  { p: 0.315, hex: '#081C30' },
  { p: 0.355, hex: '#F7F8FA' },
  { p: 0.38, hex: '#FFFFFF' },
  { p: 0.575, hex: '#FFFFFF' },
  { p: 0.595, hex: '#F7F8FA' },
  { p: 0.63, hex: '#101820' },
  { p: 0.665, hex: '#02060A' },
  { p: 0.705, hex: '#02060A' },
  { p: 0.735, hex: '#DAE8F2' },
  { p: 0.8, hex: '#DAE8F2' },
  { p: 0.855, hex: '#1B5E94' },
  { p: 0.88, hex: '#07518A' },
  { p: 0.96, hex: '#031B2C' },
  { p: 1.0, hex: '#031B2C' },
];

const BG_BOTTOM_KEYS: KeyframeColor[] = [
  { p: 0.0, hex: '#C4DCEB' },
  { p: 0.08, hex: '#C4DCEB' },
  { p: 0.102, hex: '#0B2036' },
  { p: 0.175, hex: '#0B2036' },
  { p: 0.2, hex: '#040F1C' },
  { p: 0.315, hex: '#040F1C' },
  { p: 0.355, hex: '#EEF2F6' },
  { p: 0.38, hex: '#F7F9FB' },
  { p: 0.575, hex: '#F7F9FB' },
  { p: 0.595, hex: '#E4EAF0' },
  { p: 0.63, hex: '#0A1016' },
  { p: 0.665, hex: '#02060A' },
  { p: 0.705, hex: '#02060A' },
  { p: 0.735, hex: '#0B4770' },
  { p: 0.8, hex: '#0B4770' },
  { p: 0.86, hex: '#052E50' },
  { p: 0.88, hex: '#031B2C' },
  { p: 1.0, hex: '#02121F' },
];

const ENV_INTENSITY_KEYS: KeyframeScalar[] = [
  { p: 0.0, v: 1.24 },
  { p: 0.085, v: 1.24 },
  { p: 0.11, v: 1.28 },
  { p: 0.18, v: 1.28 },
  { p: 0.24, v: 1.18 },
  { p: 0.31, v: 1.18 },
  { p: 0.36, v: 1.14 },
  { p: 0.58, v: 1.14 },
  { p: 0.595, v: 1.12 },
  { p: 0.63, v: 0.24 },
  { p: 0.665, v: 0.045 },
  { p: 0.705, v: 0.045 },
  { p: 0.735, v: 1.14 },
  { p: 0.8, v: 1.14 },
  { p: 0.86, v: 1.04 },
  { p: 0.92, v: 0.98 },
  { p: 1.0, v: 1.02 },
];

function getPhaseForProgress(p: number) {
  for (let i = 0; i < CANONICAL_PHASES.length; i++) {
    const ph = CANONICAL_PHASES[i];
    if (p >= ph.range[0] && (p < ph.range[1] || i === CANONICAL_PHASES.length - 1)) {
      return ph;
    }
  }
  return CANONICAL_PHASES[0];
}

function getEnvironmentMode(p: number): EnvironmentMode {
  if (p < 0.1) return 'white_studio';
  if (p < 0.18) return 'dry_blue';
  if (p < 0.325) return 'dry_navy';
  if (p < 0.595) return 'pure_white';
  if (p < 0.72) return 'black_lume';
  if (p < 0.84) return 'split_air_water';
  return 'underwater_depth';
}

export interface EvaluateOptions {
  forceLume?: number | null;
}

/**
 * Pure, 100% deterministic timeline evaluator.
 * Calling evaluateTimeline(p, ambientTime) in any order (forward, reverse, random jump)
 * produces the exact same scene, camera, lighting, and mechanical state.
 */
export function evaluateTimeline(
  rawP: number,
  rawAmbientTime: number,
  options?: EvaluateOptions,
): TimelineState {
  const p = clamp01(rawP);
  const ambientTime = Number.isFinite(rawAmbientTime) ? Math.max(0, rawAmbientTime) : 0;
  const phase = getPhaseForProgress(p);

  // ---------------------------------------------------------------------------
  // 1. Date disc discrete quick-set indexing (28 -> 29 -> 30, ZERO morphing!)
  // ---------------------------------------------------------------------------
  const DATE_STEP_RAD = (Math.PI * 2) / 31;
  let dateStepUnits = 0; // 0 => 28, 1 => 29, 2 => 30
  let dateStepping = false;
  if (p >= 0.132 && p < 0.138) {
    const t = easeOutQuart(invLerp(0.132, 0.138, p));
    dateStepUnits = t;
    dateStepping = t > 0.01 && t < 0.99;
  } else if (p >= 0.138 && p < 0.152) {
    dateStepUnits = 1;
  } else if (p >= 0.152 && p < 0.158) {
    const t = easeOutQuart(invLerp(0.152, 0.158, p));
    dateStepUnits = 1 + t;
    dateStepping = t > 0.01 && t < 0.99;
  } else if (p >= 0.158) {
    dateStepUnits = 2;
  }
  const dateNumeral = dateStepUnits < 0.5 ? 28 : dateStepUnits < 1.5 ? 29 : 30;
  // Positive Z rotation (CCW) matches Blender -Y rotation so 28 -> 29 -> 30 advance upright!
  const dateDiscAngleRad = dateStepUnits * DATE_STEP_RAD;

  // ---------------------------------------------------------------------------
  // 2. Triplock crown unscrew, pull, setting detent, push & seal (p=0.18..0.30)
  // ---------------------------------------------------------------------------
  let crownState: CrownStateLabel = 'sealed';
  let crownPullMeters = 0;
  let stemPullMeters = 0;
  let crownSpinRad = 0;
  let crownSealed = true;
  let secondsHacked = false;
  let settingMinuteOffset = 0;

  if (p >= 0.18 && p < 0.21) {
    const t = easeInOutCubic(invLerp(0.18, 0.21, p));
    crownState = t > 0.02 ? 'unscrewing' : 'sealed';
    crownPullMeters = t * 0.0022;
    crownSpinRad = -t * Math.PI * 6; // 3 full turns CCW unscrew
    crownSealed = t <= 0.001;
  } else if (p >= 0.21 && p < 0.23) {
    const t = easeInOutCubic(invLerp(0.21, 0.23, p));
    crownState = t < 0.15 ? 'unscrewed' : 'pulling';
    crownPullMeters = 0.0022 + t * 0.0016;
    stemPullMeters = t * 0.0016;
    crownSpinRad = -Math.PI * 6;
    crownSealed = false;
  } else if (p >= 0.23 && p < 0.28) {
    const t = easeInOutSine(invLerp(0.23, 0.28, p));
    crownState = 'setting';
    crownPullMeters = 0.0038;
    stemPullMeters = 0.0016;
    crownSpinRad = -Math.PI * 6 + t * Math.PI * 4; // 2 turns adjusting hands
    settingMinuteOffset = t * 18; // Advance 18 minutes (linked 12:1 to hour hand!)
    crownSealed = false;
    secondsHacked = true; // Hacking seconds HALTED!
  } else if (p >= 0.28 && p < 0.292) {
    const t = easeInOutCubic(invLerp(0.28, 0.292, p));
    crownState = 'pushing';
    crownPullMeters = lerp(0.0038, 0.0022, t);
    stemPullMeters = lerp(0.0016, 0, t);
    crownSpinRad = -Math.PI * 2;
    settingMinuteOffset = 18;
    crownSealed = false;
  } else if (p >= 0.292 && p < 0.3) {
    const t = easeInOutCubic(invLerp(0.292, 0.3, p));
    crownState = t < 0.999 ? 'resealing' : 'sealed';
    crownPullMeters = lerp(0.0022, 0, t);
    crownSpinRad = lerp(-Math.PI * 2, 0, t);
    settingMinuteOffset = 18;
    crownSealed = t >= 0.999;
  } else if (p >= 0.3) {
    crownState = 'sealed';
    crownSealed = true;
    settingMinuteOffset = 18;
  }

  // Strictly enforce sealed crown before ANY water entry
  if (p >= 0.3) {
    crownSealed = true;
    crownPullMeters = 0;
    stemPullMeters = 0;
  }

  // ---------------------------------------------------------------------------
  // 3. Timekeeping & Hacking Seconds (8 bps / 28,800 vph, exact 12:1 gearing)
  // ---------------------------------------------------------------------------
  const secondsRunning = !secondsHacked;
  const steppedAmbient = Math.floor(ambientTime * BEATS_PER_SECOND) / BEATS_PER_SECOND;
  // When hacked (p=0.23..0.28), freeze seconds strictly regardless of ambientTime.
  const effectiveSecondsTick = secondsHacked ? 0 : steppedAmbient;

  const totalWatchSeconds =
    BASE_TIME_SECONDS + settingMinuteOffset * 60 + effectiveSecondsTick;
  const secVal = totalWatchSeconds % 60;
  const minVal = (totalWatchSeconds / 60) % 60;
  const hrVal = (totalWatchSeconds / 3600) % 12;

  // Clockwise rotation around +Z (facing viewer) is NEGATIVE radians!
  const secondsHandAngleRad = -(secVal / 60) * Math.PI * 2;
  const minuteHandAngleRad = -(minVal / 60) * Math.PI * 2;
  // Exact 12:1 ratio with minute hand
  const hourHandAngleRad = -(hrVal / 12) * Math.PI * 2;

  // ---------------------------------------------------------------------------
  // 4. Bezel Unidirectional CCW Ratchet (120 clicks, 3° each, NEVER clockwise!)
  // ---------------------------------------------------------------------------
  let bezelClicks = 0;
  if (p >= 0.302 && p < 0.332) {
    // Crisp discrete CCW clicks from 0 -> 20 (60° CCW = 10 min elapsed)
    const u = invLerp(0.302, 0.332, p);
    bezelClicks = Math.floor(u * 20 + 1e-6);
  } else if (p >= 0.332 && p < 0.338) {
    bezelClicks = 20;
  } else if (p >= 0.338 && p < 0.358) {
    // Strictly forward CCW wrap back to 120 clicks (360° ≡ 0° at 12!)
    const u = easeInOutCubic(invLerp(0.338, 0.358, p));
    bezelClicks = 20 + Math.round(u * 100);
  } else if (p >= 0.358) {
    bezelClicks = 120;
  }
  const bezelAngleRad = bezelClicks * ((Math.PI * 2) / 120);

  // ---------------------------------------------------------------------------
  // 5. Front & Rear Axial Explosion + Zero-Gap Reassembly
  // ---------------------------------------------------------------------------
  let frontExplosion = 0;
  let rearExplosion = 0;
  let crownExplosion = 0;

  if (p >= 0.36 && p < 0.46) {
    frontExplosion = easeInOutCubic(invLerp(0.36, 0.455, p));
    crownExplosion = easeInOutCubic(invLerp(0.38, 0.455, p)) * 0.9;
  } else if (p >= 0.46 && p < 0.49) {
    frontExplosion = 1.0;
    crownExplosion = 0.9;
    rearExplosion = easeInOutCubic(invLerp(0.465, 0.49, p)) * 0.4;
  } else if (p >= 0.49 && p < 0.545) {
    const tOrbit = easeInOutCubic(invLerp(0.49, 0.525, p));
    frontExplosion = lerp(1.0, 0.22, tOrbit);
    rearExplosion = lerp(0.4, 1.0, tOrbit);
    crownExplosion = lerp(0.9, 0.45, tOrbit);
  } else if (p >= 0.545 && p < 0.58) {
    const tClose = easeInOutCubic(invLerp(0.545, 0.58, p));
    frontExplosion = lerp(0.22, 0.0, tClose);
    rearExplosion = lerp(1.0, 0.0, tClose);
    crownExplosion = lerp(0.45, 0.0, tClose);
  } else {
    // Strictly exact 0.000000 elsewhere (zero-gap guarantee)
    frontExplosion = 0;
    rearExplosion = 0;
    crownExplosion = 0;
  }

  // ---------------------------------------------------------------------------
  // 6. Illustrative movement kinematics (balance 4 Hz, escapement, gear train, rotor)
  // ---------------------------------------------------------------------------
  const movementActive = secondsRunning || rearExplosion > 0.05;
  const balanceAngleRad = movementActive
    ? Math.sin(ambientTime * Math.PI * 2 * BALANCE_FREQ_HZ) * 0.65
    : 0;
  const escapementAngleRad = -(effectiveSecondsTick * ((Math.PI * 2) / 15));
  const gearTrainAngleRad =
    -(ambientTime * 0.45) - (rearExplosion > 0.05 ? invLerp(0.49, 0.55, p) * 2.2 : 0);
  const barrelAngleRad = gearTrainAngleRad * 0.2;
  // Subtle gentle rotor rock during rear architecture & normal motion
  const rotorAngleRad =
    rearExplosion > 0.01
      ? Math.sin(p * 32) * 0.42 + Math.sin(ambientTime * 0.8) * 0.14
      : Math.sin(ambientTime * 0.35) * 0.06;

  // ---------------------------------------------------------------------------
  // 7. Chromalight lume ramp (strictly confined to mat_lume inserts)
  // ---------------------------------------------------------------------------
  let lumeIntensity = 0;
  if (options?.forceLume !== undefined && options?.forceLume !== null) {
    lumeIntensity = clamp01(options.forceLume);
  } else if (p >= 0.605 && p < 0.72) {
    const fadeIn = smoothstep(0.605, 0.665, p);
    const fadeOut = 1 - smoothstep(0.705, 0.722, p);
    lumeIntensity = fadeIn * fadeOut;
  } else if (p >= 0.88) {
    // Subtle luminous legibility deep underwater (very restrained!)
    lumeIntensity = smoothstep(0.88, 0.96, p) * 0.16;
  }

  // ---------------------------------------------------------------------------
  // 8. Water physics (strictly DRY for p <= 0.80, ZERO bubbles at p=1.00!)
  // ---------------------------------------------------------------------------
  const watchPos = sampleHermiteVec3(WATCH_POS_KEYS, p);
  const watchQuat = sampleQuatSlerp(WATCH_ROT_KEYS, p);
  const waterVisible = p >= 0.755;

  // Watch bounding vertical extents approx +/- 0.026 m around watchPos[1]
  const watchBottomY = watchPos[1] - 0.026;
  const watchTopY = watchPos[1] + 0.026;

  const isWet = p > 0.805 && watchBottomY < WATER_LEVEL_Y;
  const immersion =
    p <= 0.805 ? 0 : clamp01((WATER_LEVEL_Y - watchBottomY) / (watchTopY - watchBottomY));

  let splashIntensity = 0;
  let rippleProgress = 0;
  let bubbleDensity = 0;

  if (p > 0.812 && p < 0.88) {
    const enter = smoothstep(0.812, 0.832, p);
    const decay = 1 - smoothstep(0.838, 0.878, p);
    splashIntensity = enter * decay;
  }
  if (p > 0.812 && p < 0.92) {
    rippleProgress = easeOutCubic(invLerp(0.812, 0.915, p));
  }
  // Restrained dissipating bubble trail: strictly 0 before 0.822 AND strictly 0 at p >= 0.948 (incl. p=1.00!)
  if (p > 0.822 && p < 0.948) {
    const rise = smoothstep(0.822, 0.848, p);
    const dissipate = 1 - smoothstep(0.885, 0.946, p);
    bubbleDensity = rise * dissipate;
  }
  if (p >= 0.948) {
    bubbleDensity = 0;
  }

  // ---------------------------------------------------------------------------
  // 9. Lighting, background & caustics gating
  // ---------------------------------------------------------------------------
  const bgTop = sampleColorHex(BG_TOP_KEYS, p);
  const bgBottom = sampleColorHex(BG_BOTTOM_KEYS, p);
  const envIntensity = sampleHermiteScalar(ENV_INTENSITY_KEYS, p);
  const envMode = getEnvironmentMode(p);

  // Faint dry studio projected light pattern ONLY on hero white studio (p=0..0.10)
  const dryHeroLightPattern = p <= 0.1 ? (1 - smoothstep(0.075, 0.1, p)) * 0.22 : 0;

  // Underwater caustics strictly gated to submerged watch (p > 0.805!)
  const waterCausticsIntensity =
    p <= 0.805 ? 0 : smoothstep(0.81, 0.87, p) * lerp(0.88, 0.56, invLerp(0.87, 1.0, p));

  const lightShaftIntensity =
    p <= 0.83 ? 0 : smoothstep(0.83, 0.9, p) * lerp(0.95, 0.52, invLerp(0.9, 1.0, p));

  const fogDensity =
    p <= 0.82 ? 0 : smoothstep(0.82, 0.92, p) * lerp(0.65, 1.15, invLerp(0.88, 1.0, p));
  const fogColor = sampleColorHex(
    [
      { p: 0.0, hex: '#E8EFF5' },
      { p: 0.8, hex: '#0B4770' },
      { p: 0.9, hex: '#07406E' },
      { p: 1.0, hex: '#031B2C' },
    ],
    p,
  );

  // Selective bloom intensity ONLY ramps up when lume is active (zero white blowout!)
  const bloomIntensity = lumeIntensity > 0.01 ? 0.55 * lumeIntensity : 0;

  // Callout display window
  let calloutMode: 'none' | 'front' | 'rear' = 'none';
  let calloutReveal = 0;
  if (p >= 0.388 && p < 0.492) {
    calloutMode = 'front';
    calloutReveal = smootherstep(0.388, 0.415, p) * (1 - smoothstep(0.478, 0.492, p));
  } else if (p >= 0.492 && p < 0.556) {
    calloutMode = 'rear';
    calloutReveal = smootherstep(0.492, 0.515, p) * (1 - smoothstep(0.542, 0.556, p));
  }

  return {
    p,
    ambientTime,
    phaseIndex: phase.index,
    phaseId: phase.id,
    phaseName: phase.name,
    phaseRange: phase.range,
    camera: {
      position: sampleHermiteVec3(CAM_POS_KEYS, p),
      target: sampleHermiteVec3(CAM_TARGET_KEYS, p),
      fov: sampleHermiteScalar(CAM_FOV_KEYS, p),
    },
    watchPose: {
      position: watchPos,
      quaternion: watchQuat,
      scale: 1,
    },
    mechanical: {
      dialFixed: true,
      crownSealed,
      crownState,
      crownPullMeters,
      crownSpinRad,
      stemPullMeters,
      secondsHacked,
      secondsRunning,
      dateNumeral,
      dateDiscAngleRad,
      dateStepping,
      bezelClicks,
      bezelAngleRad,
      hourHandAngleRad,
      minuteHandAngleRad,
      secondsHandAngleRad,
      displayedTime: formatTimeHHMMSS(totalWatchSeconds),
      balanceAngleRad,
      escapementAngleRad,
      gearTrainAngleRad,
      barrelAngleRad,
      rotorAngleRad,
      frontExplosion,
      rearExplosion,
      crownExplosion,
      lumeIntensity,
      isWet,
      immersion,
      bubbleDensity,
    },
    environment: {
      mode: envMode,
      bgTop,
      bgBottom,
      fogColor,
      fogDensity,
      keyIntensity:
        envMode === 'black_lume'
          ? lerp(0.05, 1.55, 1 - lumeIntensity)
          : envMode === 'underwater_depth'
            ? 1.95
            : 2.15,
      fillIntensity: envMode === 'black_lume' ? lerp(0.02, 0.55, 1 - lumeIntensity) : 0.92,
      rimIntensity: envMode === 'dry_navy' ? 2.1 : envMode === 'black_lume' ? lerp(0.08, 0.65, 1 - lumeIntensity) : 1.15,
      envIntensity,
      studioExposure: envMode === 'black_lume' ? lerp(1.0, 0.78, lumeIntensity) : 1.0,
      dryHeroLightPattern,
      waterCausticsIntensity,
      waterVisible,
      waterLevelY: WATER_LEVEL_Y,
      splashIntensity,
      rippleProgress,
      lightShaftIntensity,
      bloomIntensity,
    },
    calloutMode,
    calloutReveal,
  };
}
