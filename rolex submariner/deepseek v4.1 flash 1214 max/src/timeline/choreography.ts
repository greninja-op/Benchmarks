import * as THREE from 'three';
import { clamp01, lerp, smootherstep, smoothstep } from './phases';
import { lumeLevelAt, watchCenterYAt, waterMixAt } from './mechanics';

/**
 * Single master choreography. Camera position, look target, lens FOV and watch
 * root pose all interpolate continuously over the normalized scroll progress.
 * Positions are in metres in the same world as the parametric 3D watch.
 */

export interface CameraKey {
  p: number;
  pos: [number, number, number];
  target: [number, number, number];
  fov: number;
}

export const CAMERA_KEYS: CameraKey[] = [
  // 01 — arrival: close, low three-quarter look at the reclined hero.
  { p: 0.0, pos: [0.032, 0.05, 0.153], target: [0.0, 0.006, 0.004], fov: 34 },
  { p: 0.06, pos: [0.031, 0.049, 0.15], target: [0.0, 0.006, 0.004], fov: 34 },
  { p: 0.078, pos: [0.023, 0.034, 0.163], target: [0.0, 0.004, 0.004], fov: 33 },
  { p: 0.1, pos: [0.0, 0.002, 0.142], target: [0.0, 0.0, 0.003], fov: 32 },
  // 02 — optics: orbit to straight-on, then dolly into the Cyclops and date.
  { p: 0.12, pos: [0.028, 0.011, 0.052], target: [0.0114, 0.0006, 0.0088], fov: 30 },
  { p: 0.14, pos: [0.029, 0.0105, 0.0495], target: [0.0114, 0.0005, 0.0088], fov: 30 },
  { p: 0.16, pos: [0.0305, 0.0112, 0.047], target: [0.0114, 0.0004, 0.0088], fov: 30 },
  { p: 0.18, pos: [0.074, 0.022, 0.108], target: [0.008, 0.0025, 0.004], fov: 32 },
  // 03 — crown: orbit toward 3 o'clock, macro on crown while hands remain in frame.
  { p: 0.2, pos: [0.099, 0.014, 0.082], target: [0.014, 0.001, 0.0035], fov: 31 },
  { p: 0.21, pos: [0.111, 0.009, 0.075], target: [0.0175, 0.0, 0.0025], fov: 30 },
  { p: 0.23, pos: [0.113, 0.008, 0.074], target: [0.019, 0.0, 0.002], fov: 30 },
  { p: 0.26, pos: [0.113, 0.007, 0.073], target: [0.0195, 0.0, 0.002], fov: 30 },
  { p: 0.28, pos: [0.094, 0.02, 0.095], target: [0.011, 0.002, 0.004], fov: 31 },
  { p: 0.3, pos: [0.032, 0.079, 0.075], target: [0.001, 0.0085, 0.006], fov: 30 },
  // 04 — bezel: upward look at ceramic and graduations, then widen to side rest.
  { p: 0.32, pos: [0.031, 0.071, 0.072], target: [0.001, 0.0065, 0.0065], fov: 30 },
  { p: 0.34, pos: [0.052, 0.055, 0.135], target: [0.0, 0.004, 0.005], fov: 32 },
  { p: 0.36, pos: [0.118, 0.018, 0.455], target: [0.0, -0.001, 0.0], fov: 33 },
  // 05 — front explosion: circle right to a three-quarter profile, then full side.
  { p: 0.39, pos: [0.225, 0.02, 0.335], target: [0.0, 0.0, 0.03], fov: 33 },
  { p: 0.42, pos: [0.275, 0.016, 0.305], target: [0.0, 0.0, 0.05], fov: 33 },
  { p: 0.46, pos: [0.295, 0.018, 0.275], target: [0.0, 0.0, 0.058], fov: 33 },
  { p: 0.49, pos: [0.26, 0.018, 0.1], target: [0.0, 0.0, 0.04], fov: 34 },
  // 06 — rear architecture: orbit behind the separated stack, hold, then swing back to front.
  { p: 0.52, pos: [0.25, 0.022, -0.37], target: [0.0, 0.0, 0.02], fov: 34 },
  { p: 0.55, pos: [0.26, 0.022, -0.35], target: [0.0, 0.0, 0.02], fov: 34 },
  { p: 0.565, pos: [0.36, 0.026, -0.19], target: [0.0, 0.0, 0.0], fov: 33.5 },
  { p: 0.58, pos: [0.205, 0.02, 0.33], target: [0.0, 0.0, 0.002], fov: 32.5 },
  { p: 0.59, pos: [0.018, 0.006, 0.5], target: [0.0, -0.002, 0.004], fov: 32 },
  // 07 — Chromalight: locked, medium frontal framing.
  { p: 0.63, pos: [0.014, 0.003, 0.345], target: [0.0, -0.004, 0.005], fov: 31 },
  { p: 0.7, pos: [0.012, 0.002, 0.33], target: [0.0, -0.004, 0.005], fov: 31 },
  { p: 0.72, pos: [0.03, 0.03, 0.55], target: [0.0, 0.035, 0.002], fov: 32 },
  // 08 — dry pre-dive: pull wide, climb with the rising watch; frame air + calm water.
  { p: 0.75, pos: [0.08, 0.05, 0.84], target: [-0.11, 0.08, 0.0], fov: 32 },
  { p: 0.77, pos: [0.04, 0.015, 0.97], target: [-0.13, 0.085, 0.0], fov: 32 },
  { p: 0.8, pos: [0.02, 0.004, 0.95], target: [-0.12, 0.053, 0.0], fov: 32 },
  // 09 — impact: push in slightly as it falls, follow through the surface.
  { p: 0.82, pos: [0.06, 0.025, 0.7], target: [-0.08, 0.055, 0.0], fov: 32 },
  { p: 0.84, pos: [0.04, 0.02, 0.58], target: [-0.055, 0.005, 0.0], fov: 33 },
  { p: 0.87, pos: [0.08, -0.06, 0.53], target: [0.015, -0.115, 0.0], fov: 33 },
  // 10 — depth: controlled three-quarter follow, bubbles dissipating.
  { p: 0.9, pos: [0.075, -0.105, 0.47], target: [0.022, -0.155, 0.0], fov: 32 },
  { p: 0.93, pos: [0.06, -0.095, 0.5], target: [0.02, -0.158, 0.0], fov: 32 },
  { p: 0.95, pos: [0.055, -0.09, 0.53], target: [0.018, -0.16, 0.0], fov: 31.5 },
  // 11 — final signature: pull back slightly and lift the watch in frame for the title.
  { p: 0.97, pos: [0.03, -0.09, 0.62], target: [0.005, -0.195, 0.0], fov: 31 },
  { p: 0.99, pos: [0.008, -0.09, 0.6], target: [0.0, -0.211, 0.0], fov: 31 },
  { p: 1.0, pos: [0.005, -0.09, 0.605], target: [0.0, -0.211, 0.0], fov: 31 },
];

export interface RootKey {
  p: number;
  euler: [number, number, number]; // degrees
}

export const ROOT_ROT_KEYS: RootKey[] = [
  { p: 0.0, euler: [-56, 0, -90] },
  { p: 0.06, euler: [-56, 0, -90] },
  { p: 0.1, euler: [0, 0, 0] },
  { p: 0.7, euler: [0, 0, 0] },
  { p: 0.75, euler: [-5, 18, -8] },
  { p: 0.8, euler: [-6, 20, -10] },
  { p: 0.82, euler: [-7, 15, -12] },
  { p: 0.84, euler: [-8, 8, -16] },
  { p: 0.87, euler: [-6, 8, -12] },
  { p: 0.9, euler: [-4, 12, -10] },
  { p: 0.93, euler: [-2, 16, -5] },
  { p: 0.95, euler: [0, 20, 0] },
  { p: 0.97, euler: [0, 10, 0] },
  { p: 0.985, euler: [0, 3, 0] },
  { p: 0.99, euler: [0, 0, 0] },
  { p: 1.0, euler: [0, 0, 0] },
];

export const ROOT_ROT_QUATS: { p: number; q: THREE.Quaternion }[] = ROOT_ROT_KEYS.map((k) => ({
  p: k.p,
  q: new THREE.Quaternion().setFromEuler(
    new THREE.Euler(k.euler[0] * (Math.PI / 180), k.euler[1] * (Math.PI / 180), k.euler[2] * (Math.PI / 180), 'YXZ'),
  ),
}));

export interface CameraPose {
  position: THREE.Vector3;
  target: THREE.Vector3;
  fov: number;
  quaternion: THREE.Quaternion;
}

function segment<T extends { p: number }>(p: number, keys: T[]): { a: T; b: T; t: number } {
  let i = 0;
  while (i < keys.length - 2 && p > keys[i + 1].p) i++;
  const a = keys[i];
  const b = keys[i + 1];
  const span = Math.max(1e-6, b.p - a.p);
  return { a, b, t: clamp01((p - a.p) / span) };
}

const PORTRAIT_DISTANCE: [number, number][] = [
  [0.0, 2.65],
  [0.06, 2.65],
  [0.1, 1.5],
  [0.12, 1.05],
  [0.16, 1.05],
  [0.18, 1.4],
  [0.2, 1.45],
  [0.3, 1.45],
  [0.32, 1.4],
  [0.34, 1.25],
  [0.36, 1.12],
  [0.39, 1.48],
  [0.46, 1.68],
  [0.52, 1.68],
  [0.55, 1.62],
  [0.575, 1.35],
  [0.59, 1.16],
  [0.72, 1.14],
  [0.8, 1.08],
  [0.84, 1.08],
  [0.87, 1.7],
  [0.9, 1.82],
  [0.95, 1.8],
  [0.97, 1.5],
  [0.99, 1.12],
  [1.0, 1.12],
];

const PORTRAIT_PAN_X: [number, number][] = [
  [0.69, 0.0],
  [0.75, 0.095],
  [0.8, 0.115],
  [0.82, 0.075],
  [0.84, 0.05],
  [0.87, 0.0],
  [1.0, 0.0],
];

const PORTRAIT_Y_SHIFT: [number, number][] = [
  [0.0, 0.0],
  [0.1, 0.0],
  [0.34, 0.0],
  [0.36, 0.0],
  [0.59, 0.0],
  [0.61, -0.026],
  [0.72, -0.026],
  [0.8, 0.0],
  [0.87, 0.0],
  [0.9, -0.008],
  [0.95, -0.008],
  [0.99, 0.008],
  [1.0, 0.008],
];

function piecewise(stops: [number, number][], p: number) {
  if (p <= stops[0][0]) return stops[0][1];
  for (let i = 0; i < stops.length - 1; i++) {
    const a = stops[i];
    const b = stops[i + 1];
    if (p <= b[0]) return lerp(a[1], b[1], smootherstep(a[0], b[0], p));
  }
  return stops[stops.length - 1][1];
}

export function cameraAt(p: number, time = 0, aspect = 16 / 9): CameraPose {
  const x = clamp01(p);
  const { a, b, t } = segment(x, CAMERA_KEYS);
  const e = smootherstep(0, 1, t);
  const position = new THREE.Vector3(
    lerp(a.pos[0], b.pos[0], e),
    lerp(a.pos[1], b.pos[1], e),
    lerp(a.pos[2], b.pos[2], e),
  );
  const target = new THREE.Vector3(
    lerp(a.target[0], b.target[0], e),
    lerp(a.target[1], b.target[1], e),
    lerp(a.target[2], b.target[2], e),
  );
  // Portrait framing: pull back for wide compositions, keep vertical shots
  // composed for a 9:16 canvas, and lift the subject clear of mobile copy.
  if (aspect < 0.85) {
    const s = piecewise(PORTRAIT_DISTANCE, x);
    position.sub(target).multiplyScalar(s).add(target);
    const dy = piecewise(PORTRAIT_Y_SHIFT, x);
    target.y += dy;
    position.y += dy;
    const panX = piecewise(PORTRAIT_PAN_X, x);
    target.x += panX;
    position.x += panX;
  }
  // Rear exploded view at 16:10-class desktop aspects: the caseback reaches
  // into the right-hand annotation column when the horizontal field is
  // narrower than 16:9. Pan the framing left a little only while the rear
  // stack is open, so labels and parts stay clear; 16:9 and portrait are
  // untouched (they already compose without overlap).
  if (aspect >= 0.85 && aspect < 1.777) {
    const rearOpen = smoothstep(0.475, 0.495, x) * (1 - smoothstep(0.552, 0.575, x));
    const narrowDesktop = 1 - smoothstep(1.68, 1.777, aspect);
    const rearK = rearOpen * narrowDesktop;
    if (rearK > 0) {
      // Pull back slightly so the bracelet clears the header and fits the
      // shorter 16:10 frame, then pan left. In this rear 3/4 view screen-right
      // maps toward −X, so subtracting from both camera and target moves the
      // rendered stack left; 16:9 already composes cleanly and is untouched.
      position.sub(target).multiplyScalar(1 + 0.09 * rearK).add(target);
      const pan = 0.038 * rearK;
      target.x -= pan;
      position.x -= pan;
    }
  }
  // Restrained breathing so the frame is never mechanically dead.
  const envelope = 0.45 + 0.55 * smoothstep(0.0, 0.08, x);
  position.x += Math.sin(time * 0.23 + 0.2) * 0.0011 * envelope;
  position.y += Math.sin(time * 0.19 + 1.3) * 0.0008 * envelope;
  target.x += Math.sin(time * 0.17 + 0.6) * 0.0004 * envelope;
  target.y += Math.sin(time * 0.21 + 2.1) * 0.00035 * envelope;
  const fov = lerp(a.fov, b.fov, e);
  const m = new THREE.Matrix4().lookAt(position, target, new THREE.Vector3(0, 1, 0));
  const quaternion = new THREE.Quaternion().setFromRotationMatrix(m);
  return { position, target, fov, quaternion };
}

/** Watch root Y: load-rise in the studio, lift for pre-dive, then the ballistic dive. */
export function watchRootYAt(p: number) {
  if (p <= 0.7) return 0;
  if (p <= 0.755) return lerp(0, 0.155, smootherstep(0.7, 0.755, p));
  if (p <= 0.8) return 0.155;
  return watchCenterYAt(p);
}

export function rootAt(p: number, aspect = 16 / 9): { position: THREE.Vector3; quaternion: THREE.Quaternion } {
  const x = clamp01(p);
  // Load-driven entrance: lift from below the frame over the first 6% of the timeline.
  const lift = 1 - smootherstep(0.0, 0.06, x);
  const position = new THREE.Vector3(0, watchRootYAt(x) - lift * 0.095, 0);
  let q: THREE.Quaternion;
  if (aspect < 0.85 && x < 0.1) {
    // On a portrait screen the horizontal hero would be reduced to a sliver:
    // recline it into a diagonal three-quarter pose that still centres the crown.
    const qa = new THREE.Quaternion().setFromEuler(new THREE.Euler(-50 * (Math.PI / 180), 0, -32 * (Math.PI / 180), 'YXZ'));
    const qb = new THREE.Quaternion();
    const tt = x <= 0.06 ? 0 : smootherstep(0.06, 0.1, x);
    q = qa.slerp(qb, tt);
  } else {
    const { a, b, t } = segment(x, ROOT_ROT_QUATS);
    q = a.q.clone().slerp(b.q, smootherstep(0, 1, t));
  }
  return { position, quaternion: q };
}

/* ------------------------------------------------------------------ */
/* Environment, lighting & shader parameters                           */
/* ------------------------------------------------------------------ */

export type EnvPreset = 'studio' | 'navy' | 'dark' | 'ocean';

export interface EnvironmentState {
  top: THREE.Color;
  bottom: THREE.Color;
  glow: THREE.Color;
  glowAmount: number;
  caustic: number;
  rays: number;
  vignette: number;
  grain: number;
  envPreset: EnvPreset;
  envIntensity: number;
  keyIntensity: number;
  keyColor: THREE.Color;
  fillIntensity: number;
  fillColor: THREE.Color;
  rimIntensity: number;
  rimColor: THREE.Color;
  hemiIntensity: number;
  hemiSky: THREE.Color;
  hemiGround: THREE.Color;
  exposure: number;
  lume: number;
  waterVisible: number;
  waterMix: number;
  underwater: boolean;
  floorOpacity: number;
  floorY: number;
  floorColor: THREE.Color;
  flare: number;
  titleTone: 'dark' | 'light';
}

type ColorStop = [number, string];
type NumStop = [number, number];

const TOP: ColorStop[] = [
  [0.0, '#F6F9FC'],
  [0.08, '#F3F8FC'],
  [0.115, '#1B4A72'],
  [0.18, '#163B5E'],
  [0.2, '#0C263F'],
  [0.3, '#091D32'],
  [0.345, '#F7F8FA'],
  [0.36, '#FFFFFF'],
  [0.55, '#FFFFFF'],
  [0.59, '#F8FAFC'],
  [0.618, '#7C8994'],
  [0.635, '#101820'],
  [0.67, '#02060A'],
  [0.7, '#02060A'],
  [0.72, '#E3EEF6'],
  [0.76, '#DAE8F2'],
  [0.8, '#DAE8F2'],
  [0.82, '#BFD9EC'],
  [0.86, '#2A7FB6'],
  [0.875, '#0C619A'],
  [0.9, '#07518A'],
  [0.95, '#064271'],
  [1.0, '#052F4E'],
];
const BOTTOM: ColorStop[] = [
  [0.0, '#D5E6F2'],
  [0.08, '#CFE3F1'],
  [0.115, '#0B2035'],
  [0.18, '#081A2C'],
  [0.2, '#05121F'],
  [0.3, '#040D18'],
  [0.345, '#E8EEF3'],
  [0.36, '#FFFFFF'],
  [0.52, '#FFFFFF'],
  [0.55, '#FAFBFC'],
  [0.59, '#EAF1F6'],
  [0.618, '#242D34'],
  [0.635, '#0A1015'],
  [0.67, '#010305'],
  [0.7, '#010305'],
  [0.72, '#C7DDEB'],
  [0.76, '#BDD8EA'],
  [0.8, '#B5D4E6'],
  [0.82, '#88B9D9'],
  [0.86, '#0B4770'],
  [0.875, '#042D4A'],
  [0.9, '#031B2C'],
  [0.95, '#031926'],
  [1.0, '#020F1A'],
];
const GLOW: ColorStop[] = [
  [0.0, '#FFFFFF'],
  [0.08, '#FFFFFF'],
  [0.115, '#3C78A8'],
  [0.18, '#295D8B'],
  [0.2, '#1A4265'],
  [0.3, '#12324D'],
  [0.345, '#FFFFFF'],
  [0.59, '#FFFFFF'],
  [0.618, '#8997A1'],
  [0.635, '#253039'],
  [0.67, '#050C12'],
  [0.7, '#050C12'],
  [0.72, '#FFFFFF'],
  [0.76, '#F7FCFF'],
  [0.8, '#F2FAFF'],
  [0.82, '#D5EEFF'],
  [0.86, '#79CCF7'],
  [0.875, '#4AB7F0'],
  [0.9, '#228CC7'],
  [0.95, '#1C7FB7'],
  [1.0, '#1B6E9F'],
];

const NUMS: Record<
  'glowAmount' | 'caustic' | 'rays' | 'envIntensity' | 'keyIntensity' | 'fillIntensity' | 'rimIntensity' | 'hemiIntensity' | 'exposure' | 'floorOpacity' | 'flare' | 'vignette',
  NumStop[]
> = {
  glowAmount: [
    [0.0, 0.95],
    [0.08, 0.95],
    [0.115, 0.55],
    [0.18, 0.5],
    [0.2, 0.3],
    [0.3, 0.26],
    [0.345, 0.8],
    [0.36, 0.55],
    [0.59, 0.8],
    [0.635, 0.12],
    [0.67, 0.08],
    [0.7, 0.08],
    [0.72, 0.85],
    [0.76, 0.7],
    [0.8, 0.65],
    [0.82, 0.45],
    [0.86, 0.45],
    [0.875, 0.55],
    [0.9, 0.55],
    [0.95, 0.5],
    [1.0, 0.46],
  ],
  caustic: [
    [0.0, 0.38],
    [0.08, 0.42],
    [0.115, 0.26],
    [0.18, 0.2],
    [0.2, 0.14],
    [0.3, 0.12],
    [0.34, 0.0],
    [0.36, 0.0],
    [0.59, 0.0],
    [0.62, 0.0],
    [0.72, 0.25],
    [0.76, 0.35],
    [0.8, 0.4],
    [0.82, 0.48],
    [0.86, 0.6],
    [0.875, 0.8],
    [0.9, 0.95],
    [0.95, 0.85],
    [1.0, 0.7],
  ],
  rays: [
    [0.0, 0.0],
    [0.8, 0.1],
    [0.82, 0.22],
    [0.86, 0.42],
    [0.875, 0.7],
    [0.9, 0.85],
    [0.95, 0.72],
    [1.0, 0.62],
  ],
  envIntensity: [
    [0.0, 0.95],
    [0.06, 1.05],
    [0.1, 0.98],
    [0.115, 1.08],
    [0.18, 1.12],
    [0.22, 1.14],
    [0.3, 1.12],
    [0.34, 1.05],
    [0.36, 0.96],
    [0.59, 0.98],
    [0.615, 0.86],
    [0.635, 0.7],
    [0.67, 0.55],
    [0.7, 0.55],
    [0.72, 0.82],
    [0.76, 0.95],
    [0.82, 0.95],
    [0.86, 0.9],
    [0.875, 1.08],
    [0.9, 1.1],
    [1.0, 1.06],
  ],
  keyIntensity: [
    [0.0, 3.1],
    [0.06, 3.2],
    [0.1, 2.8],
    [0.115, 2.35],
    [0.18, 2.2],
    [0.2, 2.5],
    [0.3, 2.3],
    [0.34, 2.8],
    [0.36, 3.0],
    [0.59, 3.0],
    [0.635, 1.0],
    [0.67, 0.62],
    [0.7, 0.62],
    [0.72, 2.5],
    [0.76, 3.0],
    [0.8, 3.1],
    [0.82, 2.8],
    [0.86, 2.2],
    [0.875, 2.0],
    [0.9, 2.0],
    [1.0, 1.8],
  ],
  fillIntensity: [
    [0.0, 1.15],
    [0.06, 1.2],
    [0.1, 1.0],
    [0.115, 0.72],
    [0.18, 0.62],
    [0.2, 0.55],
    [0.3, 0.55],
    [0.36, 1.05],
    [0.59, 1.05],
    [0.635, 0.25],
    [0.67, 0.22],
    [0.7, 0.22],
    [0.72, 0.9],
    [0.76, 1.05],
    [0.82, 1.0],
    [0.86, 0.85],
    [0.875, 0.7],
    [0.9, 0.9],
    [1.0, 0.8],
  ],
  rimIntensity: [
    [0.0, 1.9],
    [0.06, 2.0],
    [0.1, 1.4],
    [0.115, 1.7],
    [0.18, 2.1],
    [0.2, 2.6],
    [0.3, 2.5],
    [0.36, 1.4],
    [0.59, 1.4],
    [0.635, 0.35],
    [0.67, 1.35],
    [0.7, 1.35],
    [0.72, 1.1],
    [0.76, 1.5],
    [0.82, 1.6],
    [0.86, 1.2],
    [0.875, 1.0],
    [0.9, 1.3],
    [1.0, 1.15],
  ],
  hemiIntensity: [
    [0.0, 0.85],
    [0.1, 0.8],
    [0.115, 0.42],
    [0.18, 0.38],
    [0.2, 0.32],
    [0.3, 0.3],
    [0.36, 0.85],
    [0.59, 0.85],
    [0.635, 0.2],
    [0.67, 0.12],
    [0.7, 0.12],
    [0.72, 0.65],
    [0.76, 0.8],
    [0.82, 0.8],
    [0.86, 0.55],
    [0.875, 0.55],
    [0.9, 0.68],
    [1.0, 0.62],
  ],
  exposure: [
    [0.0, 1.0],
    [0.06, 1.0],
    [0.1, 1.0],
    [0.115, 1.04],
    [0.18, 1.02],
    [0.2, 1.0],
    [0.3, 1.0],
    [0.36, 1.0],
    [0.59, 1.0],
    [0.635, 0.98],
    [0.67, 1.04],
    [0.7, 1.04],
    [0.72, 1.0],
    [0.8, 0.98],
    [0.84, 0.98],
    [0.9, 1.08],
    [1.0, 1.1],
  ],
  floorOpacity: [
    [0.0, 0.17],
    [0.075, 0.17],
    [0.1, 0.0],
    [0.33, 0.0],
    [0.36, 0.15],
    [0.39, 0.11],
    [0.56, 0.1],
    [0.585, 0.14],
    [0.595, 0.12],
    [0.62, 0.0],
    [0.71, 0.0],
    [0.75, 0.0],
    [1.0, 0.0],
  ],
  flare: [
    [0.0, 0.42],
    [0.08, 0.42],
    [0.12, 0.28],
    [0.2, 0.22],
    [0.32, 0.3],
    [0.36, 0.22],
    [0.59, 0.22],
    [0.67, 0.0],
    [0.7, 0.0],
    [0.76, 0.3],
    [0.82, 0.26],
    [0.87, 0.25],
    [0.95, 0.3],
    [1.0, 0.28],
  ],
  vignette: [
    [0.0, 0.34],
    [0.34, 0.34],
    [0.36, 0.07],
    [0.56, 0.07],
    [0.59, 0.2],
    [0.62, 0.34],
    [0.7, 0.34],
    [0.72, 0.26],
    [0.8, 0.24],
    [0.87, 0.3],
    [1.0, 0.42],
  ],
};

const KEY_COLORS: ColorStop[] = [
  [0.0, '#FFFFFF'],
  [0.1, '#FFFFFF'],
  [0.115, '#D7EBFF'],
  [0.18, '#D2E8FF'],
  [0.2, '#E4F0FF'],
  [0.3, '#DCEEFF'],
  [0.36, '#FFFFFF'],
  [0.59, '#FFFFFF'],
  [0.635, '#A9C8E2'],
  [0.67, '#E2D2B8'],
  [0.7, '#E2D2B8'],
  [0.72, '#FFFFFF'],
  [0.8, '#FFFFFF'],
  [0.84, '#EAF6FF'],
  [0.875, '#B5E5FF'],
  [0.9, '#D8F0FF'],
  [1.0, '#D0EBFF'],
];
const RIM_COLORS: ColorStop[] = [
  [0.0, '#FFF0D6'],
  [0.18, '#FFE1B4'],
  [0.3, '#FFDAA2'],
  [0.36, '#FFEBD1'],
  [0.59, '#FFF4E2'],
  [0.67, '#7BD9FF'],
  [0.72, '#FFEED6'],
  [0.84, '#D6F2FF'],
  [0.875, '#7AD8FF'],
  [1.0, '#62C8F5'],
];
const FILL_COLORS: ColorStop[] = [
  [0.0, '#CDE5FF'],
  [0.115, '#74AEE2'],
  [0.3, '#6BA4D9'],
  [0.36, '#D9E9FF'],
  [0.59, '#D9E9FF'],
  [0.67, '#3DA7E0'],
  [0.72, '#D9ECFF'],
  [0.84, '#A7DCFF'],
  [0.875, '#8BD3FF'],
  [1.0, '#78C1F0'],
];
const HEMI_SKY: ColorStop[] = [
  [0.0, '#F7FAFF'],
  [0.115, '#5E9CCF'],
  [0.2, '#2D6597'],
  [0.3, '#2A5A86'],
  [0.36, '#FFFFFF'],
  [0.59, '#FFFFFF'],
  [0.67, '#123A57'],
  [0.72, '#F3FAFF'],
  [0.84, '#CDE8FF'],
  [0.875, '#60C2F2'],
  [1.0, '#4CAEE0'],
];
const HEMI_GROUND: ColorStop[] = [
  [0.0, '#AFC8DD'],
  [0.115, '#0A1A2B'],
  [0.2, '#040C16'],
  [0.3, '#030912'],
  [0.36, '#E5EAF0'],
  [0.59, '#E5EAF0'],
  [0.67, '#02080E'],
  [0.72, '#C7DFEF'],
  [0.84, '#2A7CAB'],
  [0.875, '#08384F'],
  [1.0, '#062A3E'],
];

function colorAt(stops: ColorStop[], p: number) {
  if (p <= stops[0][0]) return new THREE.Color(stops[0][1]);
  for (let i = 0; i < stops.length - 1; i++) {
    const a = stops[i];
    const b = stops[i + 1];
    if (p <= b[0]) {
      const t = smoothstep(a[0], b[0], p);
      return new THREE.Color(a[1]).lerp(new THREE.Color(b[1]), t);
    }
  }
  return new THREE.Color(stops[stops.length - 1][1]);
}

function numAt(stops: NumStop[], p: number) {
  if (p <= stops[0][0]) return stops[0][1];
  for (let i = 0; i < stops.length - 1; i++) {
    const a = stops[i];
    const b = stops[i + 1];
    if (p <= b[0]) return lerp(a[1], b[1], smoothstep(a[0], b[0], p));
  }
  return stops[stops.length - 1][1];
}

export function envPresetAt(p: number): EnvPreset {
  if (p < 0.085) return 'studio';
  if (p < 0.334) return 'navy';
  if (p < 0.612) return 'studio';
  if (p < 0.736) return 'dark';
  if (p < 0.855) return 'studio';
  return 'ocean';
}

export function environmentAt(p: number): EnvironmentState {
  const x = clamp01(p);
  const lume = lumeLevelAt(x);
  return {
    top: colorAt(TOP, x),
    bottom: colorAt(BOTTOM, x),
    glow: colorAt(GLOW, x),
    glowAmount: numAt(NUMS.glowAmount, x),
    caustic: numAt(NUMS.caustic, x),
    rays: numAt(NUMS.rays, x),
    vignette: numAt(NUMS.vignette, x),
    grain: 0.055,
    envPreset: envPresetAt(x),
    envIntensity: numAt(NUMS.envIntensity, x),
    keyIntensity: numAt(NUMS.keyIntensity, x),
    keyColor: colorAt(KEY_COLORS, x),
    fillIntensity: numAt(NUMS.fillIntensity, x),
    fillColor: colorAt(FILL_COLORS, x),
    rimIntensity: numAt(NUMS.rimIntensity, x),
    rimColor: colorAt(RIM_COLORS, x),
    hemiIntensity: numAt(NUMS.hemiIntensity, x),
    hemiSky: colorAt(HEMI_SKY, x),
    hemiGround: colorAt(HEMI_GROUND, x),
    exposure: numAt(NUMS.exposure, x),
    lume,
    waterVisible: smoothstep(0.752, 0.778, x) * (1 - smoothstep(0.868, 0.881, x)),
    waterMix: waterMixAt(x),
    underwater: x >= 0.867,
    floorOpacity: numAt(NUMS.floorOpacity, x),
    floorY: x < 0.12 ? -0.031 : x < 0.59 ? -0.132 : -0.142,
    floorColor: x < 0.12 ? new THREE.Color('#6F91AE') : new THREE.Color('#8A98A5'),
    flare: numAt(NUMS.flare, x),
    titleTone: x < 0.105 || (x >= 0.36 && x < 0.59) ? 'dark' : 'light',
  };
}

/** Ground shadow follows the watch root height so shadows never detach. */
export function floorYAt(p: number) {
  if (p < 0.1) return -0.031;
  if (p < 0.36) return -0.14;
  if (p < 0.59) return -0.136;
  if (p < 0.72) return -0.14;
  return 0;
}
