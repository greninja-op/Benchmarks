import * as THREE from 'three';

export const PHASES = [
  { id: 'arrival', page: 3, start: 0, end: 0.1, title: 'Arrival in the studio' },
  { id: 'date', page: 4, start: 0.1, end: 0.18, title: 'Date and sapphire optics' },
  { id: 'crown', page: 5, start: 0.18, end: 0.3, title: 'Crown and time adjustment' },
  { id: 'bezel', page: 6, start: 0.3, end: 0.36, title: 'Ceramic bezel' },
  { id: 'front-explosion', page: 7, start: 0.36, end: 0.49, title: 'Front exploded view' },
  { id: 'rear-explosion', page: 8, start: 0.49, end: 0.59, title: 'Rear explosion and reassembly' },
  { id: 'chromalight', page: 9, start: 0.59, end: 0.72, title: 'Chromalight illumination' },
  { id: 'pre-dive', page: 10, start: 0.72, end: 0.8, title: 'Dry pre-dive preparation' },
  { id: 'water-entry', page: 11, start: 0.8, end: 0.87, title: 'Water impact and immersion' },
  { id: 'underwater', page: 12, start: 0.87, end: 0.95, title: 'Underwater depth and performance' },
  { id: 'finale', page: 13, start: 0.95, end: 1, title: 'Final signature' },
] as const;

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

export const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
export const range = (p: number, start: number, end: number) => clamp01((p - start) / (end - start));
export const smooth = (v: number) => {
  const t = clamp01(v);
  return t * t * (3 - 2 * t);
};
export const easedRange = (p: number, start: number, end: number) => smooth(range(p, start, end));
export const pulse = (p: number, start: number, end: number, edge = 0.01) =>
  smooth(range(p, start, start + edge)) * (1 - smooth(range(p, end - edge, end)));

export function mechanicalState(p: number): MechanicalState {
  if (p < 0.13 || p >= 0.18) {
    if (p >= 0.18 && p < 0.21) return 'CROWN_UNSCREWING';
    if (p >= 0.21 && p < 0.23) return 'CROWN_UNSCREWING';
    if (p >= 0.23 && p < 0.26) return 'TIME_SETTING';
    if (p >= 0.26 && p < 0.30) return 'CROWN_RESEALING';
    if (p >= 0.30 && p < 0.36) return 'BEZEL_ADJUSTMENT';
    if (p >= 0.36 && p < 0.49) return 'EXPLODED_INSPECTION';
    if (p >= 0.49 && p < 0.59) return 'REASSEMBLY';
    if (p >= 0.59 && p < 0.72) return 'LUME_DISPLAY';
    if (p >= 0.72 && p < 0.80) return 'PRE_DIVE';
    if (p >= 0.80 && p < 0.8699) return 'WATER_ENTRY';
    if (p >= 0.8699 && p < 0.9499) return 'UNDERWATER';
    if (p >= 0.9499) return 'FINALE';
    return 'NORMAL_TIMEKEEPING';
  }
  return 'DATE_SETTING';
}

type VecKey = { p: number; value: [number, number, number] };
type ScalarKey = { p: number; value: number };
type QuatKey = { p: number; value: [number, number, number] };

function sampleVec(keys: VecKey[], p: number): THREE.Vector3 {
  if (p <= keys[0].p) return new THREE.Vector3(...keys[0].value);
  for (let i = 0; i < keys.length - 1; i++) {
    const a = keys[i];
    const b = keys[i + 1];
    if (p <= b.p) {
      const t = smooth(range(p, a.p, b.p));
      return new THREE.Vector3(...a.value).lerp(new THREE.Vector3(...b.value), t);
    }
  }
  return new THREE.Vector3(...keys[keys.length - 1].value);
}

function sampleScalar(keys: ScalarKey[], p: number): number {
  if (p <= keys[0].p) return keys[0].value;
  for (let i = 0; i < keys.length - 1; i++) {
    const a = keys[i];
    const b = keys[i + 1];
    if (p <= b.p) return THREE.MathUtils.lerp(a.value, b.value, smooth(range(p, a.p, b.p)));
  }
  return keys[keys.length - 1].value;
}

const cameraKeys: VecKey[] = [
  { p: 0.00, value: [0.072, 0.018, 0.104] },
  { p: 0.06, value: [0.064, 0.015, 0.098] },
  { p: 0.10, value: [0.000, 0.000, 0.116] },
  { p: 0.12, value: [0.008, 0.002, 0.078] },
  { p: 0.16, value: [0.014, 0.002, 0.052] },
  { p: 0.18, value: [0.054, 0.014, 0.082] },
  { p: 0.23, value: [0.088, 0.013, 0.072] },
  { p: 0.28, value: [0.080, 0.017, 0.080] },
  { p: 0.30, value: [-0.038, 0.072, 0.066] },
  { p: 0.32, value: [-0.034, 0.070, 0.062] },
  { p: 0.36, value: [0.106, 0.012, 0.205] },
  { p: 0.46, value: [0.118, 0.010, 0.211] },
  { p: 0.49, value: [0.070, 0.022, 0.202] },
  { p: 0.52, value: [-0.110, 0.015, -0.202] },
  { p: 0.55, value: [-0.105, 0.012, -0.205] },
  { p: 0.59, value: [0.106, 0.012, 0.205] },
  { p: 0.63, value: [0.000, -0.004, 0.188] },
  { p: 0.70, value: [0.000, -0.004, 0.188] },
  { p: 0.75, value: [0.116, 0.030, 0.232] },
  { p: 0.80, value: [0.122, 0.023, 0.240] },
  { p: 0.82, value: [0.115, 0.010, 0.233] },
  { p: 0.87, value: [0.065, -0.100, 0.212] },
  { p: 0.90, value: [0.088, -0.110, 0.198] },
  { p: 0.95, value: [0.096, -0.100, 0.204] },
  { p: 0.97, value: [0.048, -0.090, 0.214] },
  { p: 1.00, value: [0.000, -0.090, 0.228] },
];

const targetKeys: VecKey[] = [
  { p: 0.00, value: [0.000, -0.002, 0.000] },
  { p: 0.10, value: [0.000, -0.004, 0.000] },
  { p: 0.12, value: [0.010, 0.000, 0.000] },
  { p: 0.16, value: [0.013, 0.000, 0.003] },
  { p: 0.18, value: [0.010, 0.000, 0.000] },
  { p: 0.23, value: [0.015, 0.000, 0.000] },
  { p: 0.30, value: [0.000, 0.004, 0.001] },
  { p: 0.36, value: [0.000, -0.026, -0.006] },
  { p: 0.59, value: [0.000, -0.026, -0.006] },
  { p: 0.63, value: [0.000, -0.018, 0.000] },
  { p: 0.72, value: [0.000, -0.026, -0.006] },
  { p: 0.75, value: [0.000, -0.035, -0.006] },
  { p: 0.80, value: [0.000, -0.037, -0.006] },
  { p: 0.82, value: [0.000, -0.045, -0.006] },
  { p: 0.87, value: [0.000, -0.190, -0.006] },
  { p: 0.90, value: [0.000, -0.200, -0.006] },
  { p: 1.00, value: [0.000, -0.165, -0.006] },
];

const fovKeys: ScalarKey[] = [
  { p: 0, value: 35 }, { p: 0.10, value: 34 }, { p: 0.16, value: 31 },
  { p: 0.18, value: 34 }, { p: 0.30, value: 32 }, { p: 0.36, value: 37 },
  { p: 0.59, value: 37 }, { p: 0.63, value: 34 }, { p: 0.75, value: 39 },
  { p: 0.87, value: 38 }, { p: 1, value: 37 },
];

const rotationKeys: QuatKey[] = [
  { p: 0.00, value: [-0.20, 0.50, -1.38] },
  { p: 0.06, value: [-0.16, 0.42, -1.46] },
  { p: 0.10, value: [0.00, 0.00, 0.00] },
  { p: 0.16, value: [0.03, -0.08, 0.00] },
  { p: 0.18, value: [0.03, -0.28, 0.00] },
  { p: 0.23, value: [0.04, -0.48, 0.00] },
  { p: 0.28, value: [0.02, -0.30, 0.00] },
  { p: 0.30, value: [-0.38, 0.12, 0.00] },
  { p: 0.32, value: [-0.28, 0.15, 0.00] },
  { p: 0.36, value: [0.00, 1.10, 0.00] },
  { p: 0.49, value: [0.00, 1.10, 0.00] },
  { p: 0.52, value: [0.00, 2.10, 0.00] },
  { p: 0.59, value: [0.00, 1.10, 0.00] },
  { p: 0.63, value: [0.00, 0.00, 0.00] },
  { p: 0.72, value: [0.00, 0.00, 0.00] },
  { p: 0.75, value: [0.04, 0.72, 0.00] },
  { p: 0.80, value: [0.04, 0.72, 0.00] },
  { p: 0.87, value: [0.08, 0.62, 0.00] },
  { p: 0.95, value: [0.04, 0.68, 0.00] },
  { p: 0.97, value: [0.02, 0.32, 0.00] },
  { p: 1.00, value: [0.00, 0.00, 0.00] },
];

const watchYKeys: ScalarKey[] = [
  { p: 0, value: 0 }, { p: 0.72, value: 0 }, { p: 0.75, value: 0.020 },
  { p: 0.80, value: 0.020 }, { p: 0.82, value: -0.007 }, { p: 0.84, value: -0.060 },
  { p: 0.87, value: -0.135 }, { p: 0.90, value: -0.145 }, { p: 0.95, value: -0.130 },
  { p: 1, value: -0.105 },
];

const qA = new THREE.Quaternion();
const qB = new THREE.Quaternion();
const eulerA = new THREE.Euler();

export function watchQuaternion(p: number): THREE.Quaternion {
  if (p <= rotationKeys[0].p) return new THREE.Quaternion().setFromEuler(new THREE.Euler(...rotationKeys[0].value));
  for (let i = 0; i < rotationKeys.length - 1; i++) {
    const a = rotationKeys[i];
    const b = rotationKeys[i + 1];
    if (p <= b.p) {
      qA.setFromEuler(eulerA.set(...a.value));
      qB.setFromEuler(eulerA.set(...b.value));
      return qA.clone().slerp(qB, smooth(range(p, a.p, b.p)));
    }
  }
  return new THREE.Quaternion().setFromEuler(new THREE.Euler(...rotationKeys[rotationKeys.length - 1].value));
}

export interface CameraSample {
  position: THREE.Vector3;
  target: THREE.Vector3;
  fov: number;
}

export function sampleCamera(p: number): CameraSample {
  return { position: sampleVec(cameraKeys, p), target: sampleVec(targetKeys, p), fov: sampleScalar(fovKeys, p) };
}

export function sampleWatchY(p: number) {
  return sampleScalar(watchYKeys, p);
}

export function explosionAmount(p: number, start: number) {
  return easedRange(p, start, start + 0.055) * (1 - easedRange(p, 0.545, 0.58));
}

const backgroundStops: Array<{ p: number; color: string }> = [
  { p: 0.00, color: '#f7f8fa' }, { p: 0.08, color: '#dcebf3' },
  { p: 0.10, color: '#b8d5e6' }, { p: 0.14, color: '#102b46' },
  { p: 0.18, color: '#081c30' }, { p: 0.30, color: '#081c30' },
  { p: 0.36, color: '#f7f8fa' }, { p: 0.59, color: '#f7f8fa' },
  { p: 0.63, color: '#101820' }, { p: 0.67, color: '#02060a' },
  { p: 0.70, color: '#02060a' }, { p: 0.75, color: '#dae8f2' },
  { p: 0.80, color: '#b8d8e9' }, { p: 0.84, color: '#4388ad' },
  { p: 0.87, color: '#07518a' }, { p: 0.95, color: '#031b2c' },
  { p: 1.00, color: '#031b2c' },
];

export function environmentColor(p: number) {
  if (p <= 0) return new THREE.Color(backgroundStops[0].color);
  for (let i = 0; i < backgroundStops.length - 1; i++) {
    const a = backgroundStops[i];
    const b = backgroundStops[i + 1];
    if (p <= b.p) return new THREE.Color(a.color).lerp(new THREE.Color(b.color), smooth(range(p, a.p, b.p)));
  }
  return new THREE.Color(backgroundStops[backgroundStops.length - 1].color);
}

export function lumeAmount(p: number) {
  return easedRange(p, 0.61, 0.67) * (1 - easedRange(p, 0.715, 0.755));
}

export function waterAmount(p: number) {
  return easedRange(p, 0.765, 0.79);
}

export function underwaterAmount(p: number) {
  return easedRange(p, 0.82, 0.88);
}

export function phaseAt(p: number) {
  return PHASES.find((phase) => p >= phase.start && p <= phase.end) ?? PHASES[PHASES.length - 1];
}