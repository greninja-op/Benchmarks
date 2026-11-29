import * as THREE from 'three'
import type { ExplodeEnvelopes } from '../watch/watch'

/**
 * Master normalized timeline (p = 0..1) Ã¢â‚¬â€ brief pages 3Ã¢â‚¬â€œ13 checkpoints.
 * Every channel is a pure function of p so reverse scrolling, fast scrolling
 * and random seeks are deterministic (brief page 15).
 */

export interface WaterState {
  hasWater: number
  waterY: number
  impactQ: number
  underwaterMix: number
  calm: number
}

export interface OverlayState {
  heroTitle: number
  depthRating: number
  finaleTitle: number
  finaleSub: number
  phaseLabel: string
}

export interface PoseSample {
  watchPos: THREE.Vector3
  watchQuat: THREE.Quaternion
  camPos: THREE.Vector3
  camTarget: THREE.Vector3
  fov: number
  envA: string
  envB: string
  envMix: number
  lume: number
  spreadMix: number
  hangMix: number
  water: WaterState
  explode: ExplodeEnvelopes
  crownOut: number
  crownAngle: number
  handsDelta: number
  dateSpin: number
  bezelAngle: number
  secondsRunning: boolean
  overlay: OverlayState
  oceanTop: string
  oceanBottom: string
}

const WATER_Y = -0.031

/** smoothstep ramp between a and b. */
export function ramp(p: number, a: number, b: number): number {
  if (b <= a) return p >= b ? 1 : 0
  return THREE.MathUtils.smoothstep(THREE.MathUtils.clamp(p, a, b), a, b)
}

const e = (x: number, y: number, z: number) => new THREE.Euler(x, y, z, 'XYZ')
const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)

interface RotKey { p: number; e: THREE.Euler }
interface CamKey { p: number; pos: THREE.Vector3; tgt: THREE.Vector3; fov: number }

const ROT_KEYS: RotKey[] = [
  { p: 0.0, e: e(-0.96, 0.0, -Math.PI / 2) },
  { p: 0.06, e: e(-0.96, 0.0, -Math.PI / 2) },
  { p: 0.10, e: e(-0.62, -0.06, -1.35) },
  { p: 0.115, e: e(-0.35, -0.03, -0.75) },
  { p: 0.13, e: e(-0.14, 0.0, -0.08) },
  { p: 0.18, e: e(-0.12, 0.0, 0.0) },
  { p: 0.24, e: e(-0.18, -0.35, 0.0) },
  { p: 0.30, e: e(-0.15, -0.28, 0.0) },
  { p: 0.335, e: e(-0.02, -0.05, 0.0) },
  { p: 0.36, e: e(0.0, 0.0, 0.0) },
  { p: 0.53, e: e(-0.05, 0.0, 0.0) },
  { p: 0.59, e: e(0.0, 0.0, 0.0) },
  { p: 0.665, e: e(0.0, 0.0, 0.0) },
  { p: 0.72, e: e(0.0, 0.0, 0.0) },
  { p: 0.76, e: e(-0.10, -0.55, 0.0) },
  { p: 0.80, e: e(-0.12, -0.55, 0.0) },
  { p: 0.87, e: e(-0.10, -0.45, 0.0) },
  { p: 0.93, e: e(-0.08, -0.30, 0.0) },
  { p: 0.97, e: e(-0.02, -0.12, 0.0) },
  { p: 1.0, e: e(0.0, 0.0, 0.0) },
]

const CAM_KEYS: CamKey[] = [
  { p: 0.0, pos: v(0.002, 0.012, 0.095), tgt: v(0, -0.002, 0), fov: 35 },
  { p: 0.06, pos: v(0.002, 0.012, 0.095), tgt: v(0, -0.002, 0), fov: 35 },
  { p: 0.10, pos: v(0.010, 0.014, 0.070), tgt: v(0.002, 0.002, 0), fov: 34 },
  { p: 0.13, pos: v(0.038, 0.006, 0.048), tgt: v(0.0093, 0.0005, 0.0028), fov: 24 },
  { p: 0.16, pos: v(0.038, 0.006, 0.048), tgt: v(0.0093, 0.0005, 0.0028), fov: 24 },
  { p: 0.18, pos: v(0.036, 0.005, 0.026), tgt: v(0.016, 0.0005, 0.0), fov: 26 },
  { p: 0.21, pos: v(0.052, 0.012, 0.030), tgt: v(0.020, 0.0, 0.0), fov: 30 },
  { p: 0.26, pos: v(0.050, 0.010, 0.026), tgt: v(0.0205, 0.0, 0.0), fov: 30 },
  { p: 0.30, pos: v(0.030, 0.012, 0.036), tgt: v(0.010, 0.004, 0), fov: 27 },
  { p: 0.32, pos: v(0.020, 0.044, 0.054), tgt: v(0.001, 0.013, 0.001), fov: 30 },
  { p: 0.36, pos: v(0.062, 0.020, 0.038), tgt: v(0, 0, 0), fov: 30 },
  { p: 0.40, pos: v(0.072, 0.028, 0.046), tgt: v(0, 0.002, 0), fov: 30 },
  { p: 0.46, pos: v(0.075, 0.030, 0.048), tgt: v(0, 0.002, 0), fov: 30 },
  { p: 0.49, pos: v(0.040, 0.010, -0.010), tgt: v(0, 0, 0), fov: 30 },
  { p: 0.52, pos: v(0.014, 0.008, -0.052), tgt: v(0, -0.001, 0), fov: 30 },
  { p: 0.55, pos: v(0.024, 0.010, -0.046), tgt: v(0, 0, 0), fov: 30 },
  { p: 0.59, pos: v(0.050, 0.006, 0.018), tgt: v(0, 0, 0), fov: 30 },
  { p: 0.63, pos: v(0.018, 0.004, 0.062), tgt: v(0, 0, 0), fov: 33 },
  { p: 0.665, pos: v(0.0, 0.003, 0.075), tgt: v(0, 0, 0), fov: 33 },
  { p: 0.72, pos: v(0.0, 0.003, 0.075), tgt: v(0, 0, 0), fov: 33 },
  { p: 0.76, pos: v(0.020, 0.006, 0.120), tgt: v(0, -0.004, 0), fov: 40 },
  { p: 0.80, pos: v(0.026, 0.014, 0.150), tgt: v(0, 0.006, 0), fov: 40 },
  { p: 0.82, pos: v(0.032, -0.027, 0.140), tgt: v(0, -0.006, 0), fov: 40 },
  { p: 0.87, pos: v(0.032, -0.034, 0.130), tgt: v(0, -0.038, 0), fov: 38 },
  { p: 0.90, pos: v(0.030, -0.052, 0.120), tgt: v(0, -0.058, 0), fov: 36 },
  { p: 0.95, pos: v(0.024, -0.056, 0.115), tgt: v(0, -0.060, 0), fov: 34 },
  { p: 1.0, pos: v(0.0, -0.057, 0.128), tgt: v(0, -0.060, 0), fov: 33 },
]

interface PosKey { p: number; y: number }
const WATCH_Y_KEYS: PosKey[] = [
  { p: 0.0, y: 0 },
  { p: 0.79, y: 0 },
  { p: 0.80, y: 0.040 },
  { p: 0.815, y: 0.034 },
  { p: 0.84, y: -0.026 },
  { p: 0.87, y: -0.042 },
  { p: 0.93, y: -0.058 },
  { p: 1.0, y: -0.060 },
]

interface EnvKey { p: number; a: string; b: string; mixAt: number }
const ENV_KEYS: EnvKey[] = [
  { p: 0.0, a: 'studioWhite', b: 'studioWhite', mixAt: 0.0 },
  { p: 0.10, a: 'studioWhite', b: 'dryBlue', mixAt: 0.13 },
  { p: 0.18, a: 'dryBlue', b: 'dryNavy', mixAt: 0.20 },
  { p: 0.335, a: 'dryNavy', b: 'engineeringWhite', mixAt: 0.375 },
  { p: 0.62, a: 'engineeringWhite', b: 'lumeDark', mixAt: 0.665 },
  { p: 0.72, a: 'lumeDark', b: 'prediveAir', mixAt: 0.755 },
  { p: 0.80, a: 'prediveAir', b: 'oceanBlue', mixAt: 0.88 },
  { p: 0.88, a: 'oceanBlue', b: 'oceanDepths', mixAt: 0.93 },
  { p: 0.93, a: 'oceanDepths', b: 'oceanDepths', mixAt: 1.0 },
]

const PHASES: Array<{ from: number; label: string }> = [
  { from: 0.0, label: '01 · Arrival' },
  { from: 0.10, label: '02 · Date & sapphire' },
  { from: 0.18, label: '03 · Crown & time' },
  { from: 0.30, label: '04 · Bezel' },
  { from: 0.36, label: '05 · Anatomy' },
  { from: 0.49, label: '06 · Rear & reassembly' },
  { from: 0.59, label: '07 · Chromalight' },
  { from: 0.72, label: '08 · Pre-dive' },
  { from: 0.80, label: '09 · Impact' },
  { from: 0.87, label: '10 · Depth' },
  { from: 0.95, label: '11 · Signature' },
]

function phaseLabelFor(p: number): string {
  let label = PHASES[0].label
  for (const ph of PHASES) if (p >= ph.from) label = ph.label
  return label
}

const q1 = new THREE.Quaternion()
const q2 = new THREE.Quaternion()

export function samplePose(pRaw: number): PoseSample {
  const p = THREE.MathUtils.clamp(pRaw, 0, 1)

  // --- watch rotation (quaternion slerp between bracketing keys) -------------
  let ri = 0
  for (let i = 0; i < ROT_KEYS.length - 1; i++) {
    if (p >= ROT_KEYS[i].p && p <= ROT_KEYS[i + 1].p) { ri = i; break }
    if (p > ROT_KEYS[ROT_KEYS.length - 1].p) ri = ROT_KEYS.length - 2
  }
  const ra = ROT_KEYS[ri]
  const rb = ROT_KEYS[ri + 1] ?? ra
  const rt = rb.p === ra.p ? 0 : ramp(p, ra.p, rb.p)
  q1.setFromEuler(ra.e)
  q2.setFromEuler(rb.e)
  const watchQuat = new THREE.Quaternion().slerpQuaternions(q1, q2, rt)

  // --- camera ------------------------------------------------------------------
  let ci = 0
  for (let i = 0; i < CAM_KEYS.length - 1; i++) {
    if (p >= CAM_KEYS[i].p && p <= CAM_KEYS[i + 1].p) { ci = i; break }
    if (p > CAM_KEYS[CAM_KEYS.length - 1].p) ci = CAM_KEYS.length - 2
  }
  const ca = CAM_KEYS[ci]
  const cb = CAM_KEYS[ci + 1] ?? ca
  const ct = cb.p === ca.p ? 0 : ramp(p, ca.p, cb.p)
  const camPos = ca.pos.clone().lerp(cb.pos, ct)
  const camTarget = ca.tgt.clone().lerp(cb.tgt, ct)
  const fov = THREE.MathUtils.lerp(ca.fov, cb.fov, ct)

  // --- watch y (fall) -------------------------------------------------------------
  let yi = 0
  for (let i = 0; i < WATCH_Y_KEYS.length - 1; i++) {
    if (p >= WATCH_Y_KEYS[i].p && p <= WATCH_Y_KEYS[i + 1].p) { yi = i; break }
    if (p > WATCH_Y_KEYS[WATCH_Y_KEYS.length - 1].p) yi = WATCH_Y_KEYS.length - 2
  }
  const ya = WATCH_Y_KEYS[yi]
  const yb = WATCH_Y_KEYS[yi + 1] ?? ya
  const yt = yb.p === ya.p ? 0 : ramp(p, ya.p, yb.p)
  const watchY = THREE.MathUtils.lerp(ya.y, yb.y, yt)

  // --- environment --------------------------------------------------------------
  let ei = 0
  for (let i = 0; i < ENV_KEYS.length - 1; i++) {
    if (p >= ENV_KEYS[i].p && p <= ENV_KEYS[i + 1].p) { ei = i; break }
    if (p > ENV_KEYS[ENV_KEYS.length - 1].p) ei = ENV_KEYS.length - 2
  }
  const ea = ENV_KEYS[ei]
  const eb = ENV_KEYS[ei + 1] ?? ea
  const envMix = eb.p === ea.p ? 1 : ramp(p, ea.p, ea.mixAt)

  // --- mechanical ------------------------------------------------------------------
  const f1 = ramp(p, 0.140, 0.152)
  const f2 = ramp(p, 0.160, 0.172)
  const dateSpin = f1 + f2

  const unscrew = -3.8 * ramp(p, 0.185, 0.212)
  const settingTurn = -1.5 * ramp(p, 0.235, 0.272)
  const reseal = 1 - ramp(p, 0.288, 0.300)
  const crownAngle = (unscrew + settingTurn) * reseal
  const crownOut = ramp(p, 0.215, 0.230) * (1 - ramp(p, 0.278, 0.288))
  const handsDelta = -1.5 * ramp(p, 0.235, 0.272)

  const bezelClicks = Math.floor(ramp(p, 0.315, 0.335) * 12)
  const bezelAngle = -bezelClicks * (Math.PI / 30) + (12 * (Math.PI / 30)) * ramp(p, 0.337, 0.352)

  const secondsRunning = !(p >= 0.235 && p <= 0.277)

  // --- explode envelopes ---------------------------------------------------------
  const up = (a: number, b: number) => ramp(p, a, b)
  const down = (a: number, b: number) => 1 - ramp(p, a, b)
  const explode = {
    crystal: up(0.370, 0.405) * down(0.575, 0.600),
    bezel: up(0.380, 0.415) * down(0.565, 0.592),
    hands: up(0.405, 0.440) * down(0.558, 0.585),
    dial: up(0.405, 0.440) * down(0.558, 0.585),
    date: up(0.425, 0.455) * down(0.552, 0.578),
    calendar: up(0.435, 0.465) * down(0.550, 0.576),
    rotor: up(0.455, 0.480) * down(0.548, 0.572),
    caseback: up(0.460, 0.485) * down(0.545, 0.570),
    crown: up(0.440, 0.462) * down(0.545, 0.568),
  }

  // --- water ----------------------------------------------------------------------
  const spreadMix = 1 - ramp(p, 0.28, 0.36)
  const hangMix = ramp(p, 0.74, 0.79)
  const hasWater = ramp(p, 0.77, 0.79)
  const impactQ = ramp(p, 0.810, 0.885)
  const underwaterMix = ramp(p, 0.835, 0.885)
  const calm = ramp(p, 0.93, 0.99)

  // --- lume --------------------------------------------------------------------------
  const lume = ramp(p, 0.625, 0.665) * (1 - ramp(p, 0.715, 0.76))

  // --- overlays -----------------------------------------------------------------------
  const overlay: OverlayState = {
    heroTitle: 1 - ramp(p, 0.105, 0.135),
    depthRating: ramp(p, 0.885, 0.910) * (1 - ramp(p, 0.955, 0.975)),
    finaleTitle: ramp(p, 0.975, 0.995),
    finaleSub: ramp(p, 0.985, 1.0),
    phaseLabel: phaseLabelFor(p),
  }

  return {
    watchPos: v(0, watchY, 0),
    watchQuat,
    camPos,
    camTarget,
    fov,
    envA: ea.a,
    envB: ea.b,
    envMix,
    lume,
    spreadMix,
    hangMix,
    water: { hasWater, waterY: WATER_Y, impactQ, underwaterMix, calm },
    explode,
    crownOut,
    crownAngle,
    handsDelta,
    dateSpin,
    bezelAngle,
    secondsRunning,
    overlay,
    oceanTop: '#0d6cb4',
    oceanBottom: '#031b2c',
  }
}

export { WATER_Y }



















