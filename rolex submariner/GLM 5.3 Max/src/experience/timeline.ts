import * as THREE from 'three'
import { progress } from '../state/progress'

/**
 * SUBMARINER — scroll timeline.
 *
 * Everything on screen is a pure function of normalized progress p ∈ [0,1]:
 * reverse scrolling, random seeks and reloads therefore always produce the
 * exact same state at the same p. The only exceptions (per brief) are the
 * separate ambient clock (ticking hands) and small decorative oscillations.
 */

/* ------------------------------------------------------------------ easing */

const clamp01 = (t: number) => (t < 0 ? 0 : t > 1 ? 1 : t)
export const smooth = (t: number) => {
  const x = clamp01(t)
  return x * x * (3 - 2 * x)
}
export const smoother = (t: number) => {
  const x = clamp01(t)
  return x * x * x * (x * (x * 6 - 15) + 10)
}
const linear = (t: number) => clamp01(t)

/* ---------------------------------------------------------------- types */

export type V3 = [number, number, number]

export interface Chapter {
  id: string
  index: number
  title: string
  range: [number, number]
  /** representative pose for reduced-motion static mode */
  poseP: number
}

export interface Checkpoint {
  p: number
  name: string
}

export interface TimelineState {
  p: number
  /* watch pose (world space) */
  watchPos: THREE.Vector3
  watchQuat: THREE.Quaternion
  /* camera */
  camPos: THREE.Vector3
  camTarget: THREE.Vector3
  camFov: number
  /* environment */
  bgColor: THREE.Color
  fogColor: THREE.Color
  fogDensity: number
  envIntensity: number
  keyIntensity: number
  keyColor: THREE.Color
  fillIntensity: number
  rimIntensity: number
  rimColor: THREE.Color
  rearIntensity: number
  exposure: number
  /* mechanics */
  crownUnscrew: number
  crownPull: number
  crownSpin: number
  bezelRot: number
  dateIndex: number
  secondsRunning: boolean
  handSettingMinutes: number
  /* explosion */
  explodeFront: Record<FrontPart, number>
  explodeRear: Record<RearPart, number>
  /* lume */
  lumeGlow: number
  bloomIntensity: number
  /* water */
  waterReveal: number
  waterCalm: number
  splash: number
  underwater: number
  caustics: number
  bubbles: number
  /* ui */
  heroTitleOpacity: number
  finaleTitleOpacity: number
  finaleSubOpacity: number
  depthTextOpacity: number
  chapterIndex: number
}

/* ------------------------------------------------------------- chapters */

export const CHAPTERS: Chapter[] = [
  { id: 'arrival', index: 1, title: 'Arrival in the studio', range: [0.0, 0.1], poseP: 0.06 },
  { id: 'date', index: 2, title: 'Date — sapphire optics', range: [0.1, 0.18], poseP: 0.14 },
  { id: 'crown', index: 3, title: 'Crown — time adjustment', range: [0.18, 0.3], poseP: 0.26 },
  { id: 'bezel', index: 4, title: 'Bezel — transition to engineering', range: [0.3, 0.36], poseP: 0.32 },
  { id: 'front', index: 5, title: 'The anatomy — front explosion', range: [0.36, 0.49], poseP: 0.46 },
  { id: 'rear', index: 6, title: 'Rear architecture — reassembly', range: [0.49, 0.59], poseP: 0.52 },
  { id: 'lume', index: 7, title: 'Chromalight — light to darkness', range: [0.59, 0.72], poseP: 0.67 },
  { id: 'predive', index: 8, title: 'Before the dive — dry air', range: [0.72, 0.8], poseP: 0.8 },
  { id: 'impact', index: 9, title: 'The moment of impact', range: [0.8, 0.87], poseP: 0.84 },
  { id: 'depth', index: 10, title: 'Depth — performance', range: [0.87, 0.95], poseP: 0.9 },
  { id: 'finale', index: 11, title: 'The final signature', range: [0.95, 1.0], poseP: 1.0 },
]

/**
 * Every checkpoint listed on brief pages 3–13. The capture script renders
 * each of these at 1920×1080 (plus mobile crops at 1080×1920).
 */
export const CHECKPOINTS: Checkpoint[] = [
  { p: 0.0, name: 'arrival-below-frame' },
  { p: 0.03, name: 'arrival-halfway-rise' },
  { p: 0.06, name: 'arrival-settled-hero' },
  { p: 0.1, name: 'date-full-dial-fronton' },
  { p: 0.12, name: 'date-enters-center' },
  { p: 0.14, name: 'date-28-to-29' },
  { p: 0.16, name: 'date-29-to-30' },
  { p: 0.18, name: 'crown-sealed-pullback' },
  { p: 0.21, name: 'crown-unscrewed' },
  { p: 0.23, name: 'crown-pulled-to-setting' },
  { p: 0.26, name: 'crown-turn-hands-respond' },
  { p: 0.28, name: 'crown-push-screw-down' },
  { p: 0.3, name: 'bezel-closeup' },
  { p: 0.32, name: 'bezel-incremental-rotation' },
  { p: 0.34, name: 'bezel-orbit-widen' },
  { p: 0.36, name: 'engineering-vertical-side-rest' },
  { p: 0.39, name: 'front-crystal-bezel-release' },
  { p: 0.42, name: 'front-hands-dial-calendar-separate' },
  { p: 0.46, name: 'front-full-separation' },
  { p: 0.49, name: 'rear-approach' },
  { p: 0.52, name: 'rear-detail-rotor-gears' },
  { p: 0.55, name: 'rear-reverse-separation' },
  { p: 0.58, name: 'rear-all-parts-seated' },
  { p: 0.59, name: 'lume-side-rest-bright' },
  { p: 0.63, name: 'lume-faceon-halfway-dim' },
  { p: 0.67, name: 'lume-black-blue-lume' },
  { p: 0.7, name: 'lume-hold-seconds-moving' },
  { p: 0.72, name: 'predive-bright-studio-returns' },
  { p: 0.75, name: 'predive-wide-side-view' },
  { p: 0.77, name: 'predive-water-plane-revealed' },
  { p: 0.8, name: 'predive-dry-watch-above-surface' },
  { p: 0.82, name: 'impact-first-contact' },
  { p: 0.84, name: 'impact-partial-immersion' },
  { p: 0.87, name: 'impact-complete-immersion' },
  { p: 0.9, name: 'depth-text-fades-in' },
  { p: 0.93, name: 'depth-soft-caustics' },
  { p: 0.95, name: 'finale-begin-frontal-rotation' },
  { p: 0.97, name: 'finale-halfway-to-front' },
  { p: 0.99, name: 'finale-upright-title-begins' },
  { p: 1.0, name: 'finale-final-composition' },
]

/* --------------------------------------------------------------- tracks */

type NumKeys = [number, number][]
type Ease = (t: number) => number

function numTrack(keys: NumKeys, ease: Ease = smooth): (p: number) => number {
  return (p: number) => {
    if (p <= keys[0][0]) return keys[0][1]
    const n = keys.length
    for (let i = 0; i < n - 1; i++) {
      const [t0, v0] = keys[i]
      const [t1, v1] = keys[i + 1]
      if (p <= t1) return v0 + (v1 - v0) * ease((p - t0) / (t1 - t0))
    }
    return keys[n - 1][1]
  }
}

function colorTrack(keys: [number, string][]): (p: number, out: THREE.Color) => void {
  const colors = keys.map((k) => new THREE.Color(k[1]))
  return (p: number, out: THREE.Color) => {
    if (p <= keys[0][0]) {
      out.copy(colors[0])
      return
    }
    const n = keys.length
    for (let i = 0; i < n - 1; i++) {
      const [t0] = keys[i]
      const [t1] = keys[i + 1]
      if (p <= t1) {
        out.copy(colors[i]).lerp(colors[i + 1], smooth((p - t0) / (t1 - t0)))
        return
      }
    }
    out.copy(colors[n - 1])
  }
}

function vec3Track(keys: [number, V3][]): (p: number, out: THREE.Vector3) => void {
  const vecs = keys.map((k) => new THREE.Vector3(...k[1]))
  return (p: number, out: THREE.Vector3) => {
    if (p <= keys[0][0]) {
      out.copy(vecs[0])
      return
    }
    const n = keys.length
    for (let i = 0; i < n - 1; i++) {
      const [t0] = keys[i]
      const [t1] = keys[i + 1]
      if (p <= t1) {
        out.copy(vecs[i]).lerp(vecs[i + 1], smooth((p - t0) / (t1 - t0)))
        return
      }
    }
    out.copy(vecs[n - 1])
  }
}

function quatTrack(keys: [number, V3][]): (p: number, out: THREE.Quaternion) => void {
  const quats = keys.map((k) => new THREE.Quaternion().setFromEuler(new THREE.Euler(k[1][0], k[1][1], k[1][2], 'YXZ')))
  const tmp = new THREE.Quaternion()
  return (p: number, out: THREE.Quaternion) => {
    if (p <= keys[0][0]) {
      out.copy(quats[0])
      return
    }
    const n = keys.length
    for (let i = 0; i < n - 1; i++) {
      const [t0] = keys[i]
      const [t1] = keys[i + 1]
      if (p <= t1) {
        const f = smoother((p - t0) / (t1 - t0))
        out.copy(quats[i]).slerp(tmp.copy(quats[i + 1]), f)
        return
      }
    }
    out.copy(quats[n - 1])
  }
}

/* -------------------------------------------------------- camera curves */

interface CamKey {
  t: number
  pos: V3
  target: V3
  fov: number
}

/**
 * Continuous camera splines (Catmull-Rom, centripetal) through the chapter
 * key poses. p → segment-local fraction → curve parameter, so the camera
 * never jumps and reverse scroll mirrors forward motion exactly.
 */
const CAM_KEYS: CamKey[] = [
  { t: 0.0, pos: [0, 0.012, 0.16], target: [0, 0.004, 0], fov: 32 },
  { t: 0.06, pos: [0, 0.01, 0.15], target: [0, 0.003, 0], fov: 30 },
  { t: 0.1, pos: [0.012, 0.004, 0.132], target: [0, 0.001, 0], fov: 30 },
  { t: 0.12, pos: [0.045, 0.002, 0.062], target: [0.0125, 0, 0.004], fov: 26 },
  { t: 0.16, pos: [0.043, 0.001, 0.058], target: [0.0125, 0, 0.004], fov: 26 },
  { t: 0.18, pos: [0.095, 0.004, 0.055], target: [0.016, 0, 0.002], fov: 30 },
  { t: 0.21, pos: [0.062, 0.002, 0.03], target: [0.022, 0, 0], fov: 24 },
  { t: 0.26, pos: [0.058, 0.001, 0.034], target: [0.022, 0, 0], fov: 24 },
  { t: 0.28, pos: [0.088, 0.002, 0.052], target: [0.02, 0, 0.001], fov: 28 },
  { t: 0.3, pos: [0.012, 0.058, 0.062], target: [0, 0.008, 0.002], fov: 26 },
  { t: 0.34, pos: [0.108, 0.02, 0.052], target: [0, 0, 0], fov: 34 },
  { t: 0.36, pos: [0.172, 0, 0.03], target: [0.004, 0, 0], fov: 38 },
  { t: 0.39, pos: [0.108, 0.025, 0.086], target: [0, 0, 0.006], fov: 36 },
  { t: 0.42, pos: [0.07, 0.02, 0.106], target: [0, 0, 0.004], fov: 36 },
  { t: 0.46, pos: [0.03, 0.015, 0.115], target: [0, 0, 0.002], fov: 36 },
  { t: 0.475, pos: [0.06, 0.01, -0.118], target: [0, 0, -0.002], fov: 36 },
  { t: 0.49, pos: [-0.055, 0.014, -0.105], target: [0, 0.001, -0.004], fov: 36 },
  { t: 0.52, pos: [-0.082, 0.016, -0.068], target: [0.001, 0.002, -0.008], fov: 30 },
  { t: 0.55, pos: [-0.052, 0.008, -0.1], target: [0, 0, -0.006], fov: 34 },
  { t: 0.57, pos: [0.14, 0.002, -0.055], target: [0.002, 0, -0.004], fov: 36 },
  { t: 0.59, pos: [0.172, 0, 0.03], target: [0.004, 0, 0], fov: 38 },
  { t: 0.61, pos: [0.12, 0.01, 0.092], target: [0, 0.001, 0.002], fov: 32 },
  { t: 0.63, pos: [0, 0.004, 0.14], target: [0, 0, 0.002], fov: 30 },
  { t: 0.7, pos: [0, 0.003, 0.145], target: [0, 0, 0.002], fov: 30 },
  { t: 0.75, pos: [0.115, 0.045, 0.15], target: [0, 0.02, 0], fov: 38 },
  { t: 0.77, pos: [0.12, 0.03, 0.145], target: [0, 0.008, 0], fov: 40 },
  { t: 0.8, pos: [0.15, 0.008, 0.108], target: [0, 0.002, 0], fov: 40 },
  { t: 0.82, pos: [0.16, -0.01, 0.06], target: [0, -0.01, 0], fov: 40 },
  { t: 0.84, pos: [0.16, -0.045, 0.056], target: [0, -0.05, 0], fov: 40 },
  { t: 0.87, pos: [0.15, -0.12, 0.05], target: [0, -0.115, 0], fov: 40 },
  { t: 0.9, pos: [0.09, -0.22, 0.078], target: [0, -0.2, 0], fov: 38 },
  { t: 0.93, pos: [0.058, -0.3, 0.092], target: [0, -0.3, 0], fov: 38 },
  { t: 0.95, pos: [0.02, -0.33, 0.13], target: [0, -0.32, 0], fov: 40 },
  { t: 0.97, pos: [0, -0.32, 0.185], target: [0, -0.32, 0], fov: 42 },
  { t: 0.99, pos: [0, -0.32, 0.21], target: [0, -0.32, 0], fov: 42 },
  { t: 1.0, pos: [0, -0.32, 0.215], target: [0, -0.32, 0], fov: 42 },
]

const camPosCurve = new THREE.CatmullRomCurve3(
  CAM_KEYS.map((k) => new THREE.Vector3(...k.pos)),
  false,
  'centripetal',
  0.5,
)
const camTargetCurve = new THREE.CatmullRomCurve3(
  CAM_KEYS.map((k) => new THREE.Vector3(...k.target)),
  false,
  'centripetal',
  0.5,
)
const camFovTrack = numTrack(CAM_KEYS.map((k) => [k.t, k.fov] as [number, number]), linear)

function sampleCam(p: number, outPos: THREE.Vector3, outTarget: THREE.Vector3): void {
  const n = CAM_KEYS.length
  if (p <= CAM_KEYS[0].t) {
    camPosCurve.getPoint(0, outPos)
    camTargetCurve.getPoint(0, outTarget)
    return
  }
  if (p >= CAM_KEYS[n - 1].t) {
    camPosCurve.getPoint(1, outPos)
    camTargetCurve.getPoint(1, outTarget)
    return
  }
  let i = 0
  for (let s = 0; s < n - 1; s++) {
    if (p >= CAM_KEYS[s].t && p <= CAM_KEYS[s + 1].t) {
      i = s
      break
    }
  }
  const f = (p - CAM_KEYS[i].t) / (CAM_KEYS[i + 1].t - CAM_KEYS[i].t)
  const u = (i + f) / (n - 1)
  camPosCurve.getPoint(u, outPos)
  camTargetCurve.getPoint(u, outTarget)
}

/* ------------------------------------------------------------ watch pose */

const HERO_TILT: V3 = [-1.05, 0.22, 0.12]
const SIDE_PROFILE: V3 = [0, Math.PI / 2, 0]
const THREE_QUARTER: V3 = [0.0, 0.42, 0]

const watchPosTrack = vec3Track([
  [0.0, [0, -0.092, 0]],
  [0.03, [0, -0.046, 0]],
  [0.06, [0, 0, 0]],
  [0.34, [0, 0, 0]],
  [0.36, [0.005, 0, 0]],
  [0.55, [0, 0, 0]],
  [0.59, [0, 0, 0]],
  [0.72, [0, 0.02, 0]],
  [0.75, [0, 0.058, 0]],
  [0.8, [0, 0.058, 0]],
  [0.82, [0, -0.05, 0]],
  [0.84, [0, -0.078, 0]],
  [0.87, [0, -0.118, 0]],
  [0.9, [0, -0.16, 0]],
  [0.93, [0, -0.24, 0]],
  [0.95, [0, -0.32, 0]],
  [1.0, [0, -0.32, 0]],
])

const watchQuatTrack = quatTrack([
  [0.0, HERO_TILT],
  [0.055, HERO_TILT],
  [0.1, [0, 0, 0]],
  [0.3, [0, 0, 0]],
  [0.355, [0, 0, 0]],
  [0.36, SIDE_PROFILE],
  [0.385, SIDE_PROFILE],
  [0.4, THREE_QUARTER],
  [0.49, [0, 0.5, 0]],
  [0.58, [0, 0.5, 0]],
  [0.59, SIDE_PROFILE],
  [0.625, [0, 0, 0]],
  [0.72, [0, 0, 0]],
  [0.75, [0.16, 0.9, 0.06]],
  [0.8, [0.16, 0.9, 0.06]],
  [0.84, [0.1, 0.8, 0.04]],
  [0.87, [0.08, 0.72, 0.02]],
  [0.95, [0.05, 0.55, 0.0]],
  [0.99, [0, 0, 0]],
  [1.0, [0, 0, 0]],
])

/* ------------------------------------------------------- scalar tracks */

const bgTrack = colorTrack([
  [0.0, '#F5F7FA'],
  [0.06, '#E9F0F5'],
  [0.1, '#C4DCEB'],
  [0.13, '#3D6E9C'],
  [0.15, '#102B46'],
  [0.18, '#081C30'],
  [0.29, '#081C30'],
  [0.33, '#7E97A8'],
  [0.36, '#F7F8FA'],
  [0.45, '#FFFFFF'],
  [0.59, '#F7F8FA'],
  [0.635, '#5A6570'],
  [0.67, '#02060A'],
  [0.715, '#02060A'],
  [0.74, '#7C97AC'],
  [0.77, '#DAE8F2'],
  [0.83, '#AFCBE0'],
  [0.87, '#07518A'],
  [0.93, '#031B2C'],
  [1.0, '#031B2C'],
])

const fogColorTrack = colorTrack([
  [0.0, '#F5F7FA'],
  [0.15, '#102B46'],
  [0.36, '#F7F8FA'],
  [0.59, '#F7F8FA'],
  [0.67, '#02060A'],
  [0.8, '#DAE8F2'],
  [0.87, '#07518A'],
  [0.93, '#031B2C'],
  [1.0, '#031B2C'],
])

const fogDensityTrack = numTrack([
  [0.0, 0.0],
  [0.145, 0.0],
  [0.155, 0.8],
  [0.3, 0.8],
  [0.315, 0.0],
  [0.84, 0.0],
  [0.87, 1.2],
  [0.9, 2.6],
  [0.93, 3.0],
  [0.95, 3.0],
  [0.98, 2.2],
  [1.0, 2.0],
])

const envIntensityTrack = numTrack([
  [0.0, 1.0],
  [0.59, 1.0],
  [0.63, 0.45],
  [0.67, 0.06],
  [0.7, 0.05],
  [0.72, 0.22],
  [0.75, 1.0],
  [0.82, 0.9],
  [0.87, 0.55],
  [0.95, 0.45],
  [1.0, 0.5],
])

const keyIntensityTrack = numTrack([
  [0.0, 1.7],
  [0.59, 1.7],
  [0.63, 0.75],
  [0.67, 0.04],
  [0.7, 0.02],
  [0.72, 0.18],
  [0.75, 1.6],
  [0.82, 1.35],
  [0.87, 0.75],
  [1.0, 0.65],
])

const keyColorTrack = colorTrack([
  [0.0, '#FFFFFF'],
  [0.12, '#EAF2FA'],
  [0.18, '#CFE2F2'],
  [0.3, '#CFE2F2'],
  [0.36, '#FFFFFF'],
  [0.59, '#FFFFFF'],
  [0.67, '#0A1420'],
  [0.72, '#C9DCEC'],
  [0.75, '#FFFFFF'],
  [0.87, '#9CC8E8'],
  [1.0, '#8FBEE0'],
])

const fillIntensityTrack = numTrack([
  [0.0, 0.5],
  [0.15, 0.35],
  [0.36, 0.55],
  [0.59, 0.5],
  [0.67, 0.02],
  [0.72, 0.08],
  [0.75, 0.5],
  [0.87, 0.3],
  [1.0, 0.28],
])

const rimIntensityTrack = numTrack([
  [0.0, 0.8],
  [0.15, 1.4],
  [0.18, 1.6],
  [0.3, 1.6],
  [0.36, 0.9],
  [0.59, 0.7],
  [0.67, 0.03],
  [0.72, 0.1],
  [0.75, 0.8],
  [0.87, 0.5],
  [1.0, 0.45],
])

const rimColorTrack = colorTrack([
  [0.0, '#FFFFFF'],
  [0.15, '#7FB2E0'],
  [0.36, '#FFFFFF'],
  [0.67, '#000000'],
  [0.87, '#6FA8D8'],
  [1.0, '#5E9CD0'],
])

/** Rear fill for the caseback/architecture chapter and underwater body. */
const rearIntensityTrack = numTrack([
  [0.46, 0],
  [0.5, 1.6],
  [0.575, 1.6],
  [0.61, 0],
  [0.84, 0],
  [0.88, 0.55],
  [1.0, 0.5],
])

const exposureTrack = numTrack([
  [0.0, 1.0],
  [0.59, 1.05],
  [0.63, 0.85],
  [0.67, 0.34],
  [0.7, 0.3],
  [0.72, 0.55],
  [0.75, 1.05],
  [0.87, 0.95],
  [0.9, 0.82],
  [1.0, 0.85],
])

const crownUnscrewTrack = numTrack([
  [0.18, 0],
  [0.21, 1],
  [0.28, 1],
  [0.3, 0],
])
const crownPullTrack = numTrack([
  [0.21, 0],
  [0.23, 1],
  [0.26, 1],
  [0.28, 0],
])
const crownSpinTrack = numTrack([
  [0.23, 0],
  [0.26, 3.0],
  [0.28, 3.0],
])

/** One bezel click = 1/60 turn; demo shows three counterclockwise clicks,
 *  then the permissible forward rotation back to the starting alignment. */
const BEZEL_CLICK = (2 * Math.PI) / 60
const bezelRotTrack = numTrack([
  [0.3, 0],
  [0.315, 0],
  [0.322, -BEZEL_CLICK],
  [0.33, -BEZEL_CLICK],
  [0.337, -2 * BEZEL_CLICK],
  [0.345, -2 * BEZEL_CLICK],
  [0.352, -3 * BEZEL_CLICK],
  [0.355, -3 * BEZEL_CLICK],
  [0.363, 0],
])

const dateIndexTrack = numTrack([
  [0.0, 0],
  [0.135, 0],
  [0.146, 1],
  [0.156, 1],
  [0.166, 2],
  [1.0, 2],
])

const lumeGlowTrack = numTrack([
  [0.59, 0],
  [0.645, 0],
  [0.67, 1],
  [0.7, 1],
  [0.725, 0.55],
  [0.75, 0.12],
  [0.79, 0],
  [0.87, 0],
  [0.9, 0.32],
  [0.95, 0.26],
  [0.975, 0.05],
  [1.0, 0],
])

const bloomTrack = numTrack([
  [0.59, 0],
  [0.63, 0.22],
  [0.67, 0.95],
  [0.7, 0.95],
  [0.73, 0.3],
  [0.76, 0],
  [0.87, 0],
  [0.9, 0.4],
  [0.94, 0.34],
  [0.97, 0.12],
  [1.0, 0.1],
])

const waterRevealTrack = numTrack([
  [0.745, 0],
  [0.77, 1],
])

const waterCalmTrack = numTrack([
  [0.75, 0.35],
  [0.8, 0.55],
  [0.82, 1.0],
  [0.88, 0.75],
  [1.0, 0.6],
])

const splashTrack = numTrack([
  [0.816, 0],
  [0.822, 1],
  [0.85, 0.7],
  [0.885, 0],
])

const underwaterTrack = numTrack([
  [0.8, 0],
  [0.82, 0.05],
  [0.845, 0.55],
  [0.87, 1],
  [1.0, 1],
])

const causticsTrack = numTrack([
  [0.83, 0],
  [0.88, 0.75],
  [0.93, 1],
  [1.0, 0.85],
])

const bubblesTrack = numTrack([
  [0.815, 0],
  [0.845, 1],
  [0.885, 0.7],
  [0.925, 0.22],
  [0.945, 0],
  [1.0, 0],
])

const depthTextTrack = numTrack([
  [0.895, 0],
  [0.907, 1],
  [0.938, 1],
  [0.948, 0],
])

const heroTitleTrack = numTrack([
  [0.03, 0],
  [0.055, 1],
  [0.085, 1],
  [0.11, 0],
])

const finaleTitleTrack = numTrack([
  [0.955, 0],
  [0.985, 1],
  [1.0, 1],
])

const finaleSubTrack = numTrack([
  [0.982, 0],
  [0.995, 1],
  [1.0, 1],
])

/* -------------------------------------------------------- explosion sets */

export type FrontPart =
  | 'crystal'
  | 'cyclops'
  | 'bezelCarrier'
  | 'bezelInsert'
  | 'pip'
  | 'hands'
  | 'dial'
  | 'dateDisc'
  | 'calendar'
  | 'movement'

export type RearPart =
  | 'caseback'
  | 'caseGasket'
  | 'rotor'
  | 'bridges'
  | 'gearTrain'
  | 'barrel'
  | 'escapement'
  | 'balance'

/** Separation windows (up) in p — brief 36–49% with staggered layers. */
export const FRONT_WINDOWS: Record<FrontPart, { up: [number, number]; down: [number, number]; dist: number }> = {
  crystal: { up: [0.365, 0.4], down: [0.564, 0.58], dist: 0.03 },
  cyclops: { up: [0.365, 0.4], down: [0.564, 0.58], dist: 0.033 },
  bezelCarrier: { up: [0.375, 0.415], down: [0.562, 0.579], dist: 0.023 },
  bezelInsert: { up: [0.385, 0.425], down: [0.56, 0.578], dist: 0.026 },
  pip: { up: [0.385, 0.425], down: [0.56, 0.578], dist: 0.0265 },
  hands: { up: [0.395, 0.435], down: [0.557, 0.577], dist: 0.019 },
  dial: { up: [0.405, 0.445], down: [0.554, 0.574], dist: 0.0145 },
  dateDisc: { up: [0.415, 0.455], down: [0.551, 0.571], dist: 0.011 },
  calendar: { up: [0.425, 0.465], down: [0.548, 0.568], dist: 0.0085 },
  movement: { up: [0.435, 0.475], down: [0.545, 0.565], dist: 0.005 },
}

/** Rear layer separation during 49–55%, retract by 58% (seals seat first,
 *  caseback last). Distances are along −Z (toward the rear viewer). The
 *  caseback clears furthest so the rotor/bridges peek past its edge from
 *  the three-quarter rear camera. */
export const REAR_WINDOWS: Record<RearPart, { up: [number, number]; down: [number, number]; dist: number }> = {
  caseback: { up: [0.49, 0.505], down: [0.556, 0.578], dist: -0.034 },
  caseGasket: { up: [0.495, 0.51], down: [0.552, 0.574], dist: -0.024 },
  rotor: { up: [0.5, 0.515], down: [0.545, 0.566], dist: -0.017 },
  bridges: { up: [0.505, 0.52], down: [0.547, 0.568], dist: -0.013 },
  gearTrain: { up: [0.51, 0.525], down: [0.549, 0.57], dist: -0.01 },
  barrel: { up: [0.512, 0.527], down: [0.548, 0.569], dist: -0.009 },
  escapement: { up: [0.515, 0.53], down: [0.549, 0.57], dist: -0.011 },
  balance: { up: [0.518, 0.533], down: [0.551, 0.572], dist: -0.007 },
}

function windowTrack(w: { up: [number, number]; down: [number, number] }): (p: number) => number {
  return (p: number) => {
    const [u0, u1] = w.up
    const [d0, d1] = w.down
    if (p <= u0) return 0
    if (p < u1) return smooth((p - u0) / (u1 - u0))
    if (p <= d0) return 1
    if (p < d1) return 1 - smooth((p - d0) / (d1 - d0))
    return 0
  }
}

const frontTracks = {} as Record<FrontPart, (p: number) => number>
;(Object.keys(FRONT_WINDOWS) as FrontPart[]).forEach((k) => {
  frontTracks[k] = windowTrack(FRONT_WINDOWS[k])
})
const rearTracks = {} as Record<RearPart, (p: number) => number>
;(Object.keys(REAR_WINDOWS) as RearPart[]).forEach((k) => {
  rearTracks[k] = windowTrack(REAR_WINDOWS[k])
})

/* -------------------------------------------------------------- evaluate */

function makeState(): TimelineState {
  const explodeFront = {} as Record<FrontPart, number>
  ;(Object.keys(FRONT_WINDOWS) as FrontPart[]).forEach((k) => (explodeFront[k] = 0))
  const explodeRear = {} as Record<RearPart, number>
  ;(Object.keys(REAR_WINDOWS) as RearPart[]).forEach((k) => (explodeRear[k] = 0))
  return {
    p: 0,
    watchPos: new THREE.Vector3(),
    watchQuat: new THREE.Quaternion(),
    camPos: new THREE.Vector3(),
    camTarget: new THREE.Vector3(),
    camFov: 32,
    bgColor: new THREE.Color('#F5F7FA'),
    fogColor: new THREE.Color('#F5F7FA'),
    fogDensity: 0,
    envIntensity: 1,
    keyIntensity: 1.7,
    keyColor: new THREE.Color('#FFFFFF'),
    fillIntensity: 0.5,
    rimIntensity: 0.8,
    rimColor: new THREE.Color('#FFFFFF'),
    rearIntensity: 0,
    exposure: 1,
    crownUnscrew: 0,
    crownPull: 0,
    crownSpin: 0,
    bezelRot: 0,
    dateIndex: 0,
    secondsRunning: true,
    handSettingMinutes: 0,
    explodeFront,
    explodeRear,
    lumeGlow: 0,
    bloomIntensity: 0,
    waterReveal: 0,
    waterCalm: 0.35,
    splash: 0,
    underwater: 0,
    caustics: 0,
    bubbles: 0,
    heroTitleOpacity: 0,
    finaleTitleOpacity: 0,
    finaleSubOpacity: 0,
    depthTextOpacity: 0,
    chapterIndex: 0,
  }
}

const singleton = makeState()

/** Crown spin gain: how many minutes of hand motion one radian of crown
 *  rotation buys in the setting position. */
const CROWN_SPIN_MINUTES_PER_RAD = 4.2

export function evaluate(p: number, out: TimelineState = singleton): TimelineState {
  p = clamp01(p)
  out.p = p

  watchPosTrack(p, out.watchPos)
  watchQuatTrack(p, out.watchQuat)
  sampleCam(p, out.camPos, out.camTarget)
  out.camFov = camFovTrack(p)

  bgTrack(p, out.bgColor)
  fogColorTrack(p, out.fogColor)
  out.fogDensity = fogDensityTrack(p)
  out.envIntensity = envIntensityTrack(p)
  out.keyIntensity = keyIntensityTrack(p)
  keyColorTrack(p, out.keyColor)
  out.fillIntensity = fillIntensityTrack(p)
  out.rimIntensity = rimIntensityTrack(p)
  rimColorTrack(p, out.rimColor)
  out.rearIntensity = rearIntensityTrack(p)
  out.exposure = exposureTrack(p)

  out.crownUnscrew = crownUnscrewTrack(p)
  out.crownPull = crownPullTrack(p)
  out.crownSpin = crownSpinTrack(p)
  out.bezelRot = bezelRotTrack(p)
  out.dateIndex = dateIndexTrack(p)
  out.secondsRunning = !(p > 0.225 && p < 0.288)
  out.handSettingMinutes = out.crownSpin * CROWN_SPIN_MINUTES_PER_RAD

  for (const k of Object.keys(frontTracks) as FrontPart[]) {
    out.explodeFront[k] = frontTracks[k](p)
  }
  for (const k of Object.keys(rearTracks) as RearPart[]) {
    out.explodeRear[k] = rearTracks[k](p)
  }

  out.lumeGlow = lumeGlowTrack(p)
  out.bloomIntensity = bloomTrack(p)

  out.waterReveal = waterRevealTrack(p)
  out.waterCalm = waterCalmTrack(p)
  out.splash = splashTrack(p)
  out.underwater = underwaterTrack(p)
  out.caustics = causticsTrack(p)
  out.bubbles = bubblesTrack(p)

  out.heroTitleOpacity = heroTitleTrack(p)
  out.finaleTitleOpacity = finaleTitleTrack(p)
  out.finaleSubOpacity = finaleSubTrack(p)
  out.depthTextOpacity = depthTextTrack(p)

  out.chapterIndex = CHAPTERS.findIndex((c) => p < c.range[1])
  if (out.chapterIndex < 0) out.chapterIndex = CHAPTERS.length - 1

  return out
}

/** Evaluates the timeline at the live scroll progress. */
export function getState(): TimelineState {
  return evaluate(progress.p)
}

/** Plain-object snapshot for the capture manifest. */
export function snapshot(s: TimelineState): Record<string, unknown> {
  return {
    p: round(s.p),
    chapter: s.chapterIndex + 1,
    watchPos: s.watchPos.toArray().map(round),
    watchQuat: s.watchQuat.toArray().map(round),
    camPos: s.camPos.toArray().map(round),
    camTarget: s.camTarget.toArray().map(round),
    camFov: round(s.camFov),
    bg: '#' + s.bgColor.getHexString(),
    fog: { color: '#' + s.fogColor.getHexString(), density: round(s.fogDensity) },
    envIntensity: round(s.envIntensity),
    key: { intensity: round(s.keyIntensity), color: '#' + s.keyColor.getHexString() },
    fillIntensity: round(s.fillIntensity),
    rim: { intensity: round(s.rimIntensity), color: '#' + s.rimColor.getHexString() },
    rearIntensity: round(s.rearIntensity),
    exposure: round(s.exposure),
    crown: { unscrew: round(s.crownUnscrew), pull: round(s.crownPull), spin: round(s.crownSpin) },
    bezelRot: round(s.bezelRot),
    dateIndex: round(s.dateIndex),
    secondsRunning: s.secondsRunning,
    explodeFront: mapValues(s.explodeFront),
    explodeRear: mapValues(s.explodeRear),
    lumeGlow: round(s.lumeGlow),
    water: {
      reveal: round(s.waterReveal),
      calm: round(s.waterCalm),
      splash: round(s.splash),
      underwater: round(s.underwater),
      caustics: round(s.caustics),
      bubbles: round(s.bubbles),
    },
    ui: {
      heroTitle: round(s.heroTitleOpacity),
      finaleTitle: round(s.finaleTitleOpacity),
      finaleSub: round(s.finaleSubOpacity),
      depthText: round(s.depthTextOpacity),
    },
  }
}

function round(v: number): number {
  return Math.round(v * 1e4) / 1e4
}

function mapValues(o: Record<string, number>): Record<string, number> {
  const r: Record<string, number> = {}
  for (const k of Object.keys(o)) r[k] = round(o[k])
  return r
}
