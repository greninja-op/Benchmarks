import * as THREE from 'three';
import type { QuatTuple, Vec3Tuple } from '../types/watch';

export function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

export function clamp01(v: number): number {
  return clamp(v, 0, 1);
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function invLerp(a: number, b: number, v: number): number {
  if (Math.abs(b - a) < 1e-9) return v >= b ? 1 : 0;
  return clamp01((v - a) / (b - a));
}

export function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = invLerp(edge0, edge1, x);
  return t * t * (3 - 2 * t);
}

export function smootherstep(edge0: number, edge1: number, x: number): number {
  const t = invLerp(edge0, edge1, x);
  return t * t * t * (t * (t * 6 - 15) + 10);
}

export function easeOutCubic(t: number): number {
  const u = clamp01(t);
  return 1 - Math.pow(1 - u, 3);
}

export function easeInOutCubic(t: number): number {
  const u = clamp01(t);
  return u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
}

export function easeOutQuart(t: number): number {
  const u = clamp01(t);
  return 1 - Math.pow(1 - u, 4);
}

export function easeInQuad(t: number): number {
  const u = clamp01(t);
  return u * u;
}

export function easeInOutSine(t: number): number {
  const u = clamp01(t);
  return -(Math.cos(Math.PI * u) - 1) / 2;
}

/** Deterministic seeded PRNG (Mulberry32). Never uses Math.random(). */
export function mulberry32(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface KeyframeScalar {
  p: number;
  v: number;
}

export interface KeyframeVec3 {
  p: number;
  v: Vec3Tuple;
}

export interface KeyframeColor {
  p: number;
  hex: string;
}

export interface KeyframeEulerQuat {
  p: number;
  /** Euler XYZ degrees converted once to unit quaternion for smooth slerp. */
  eulerDeg: Vec3Tuple;
}

const _tmpColorA = new THREE.Color();
const _tmpColorB = new THREE.Color();
const _tmpQuatA = new THREE.Quaternion();
const _tmpQuatB = new THREE.Quaternion();
const _tmpQuatOut = new THREE.Quaternion();
const _tmpEuler = new THREE.Euler(0, 0, 0, 'YXZ');

export function eulerDegToQuat(eulerDeg: Vec3Tuple, out?: THREE.Quaternion): THREE.Quaternion {
  _tmpEuler.set(
    THREE.MathUtils.degToRad(eulerDeg[0]),
    THREE.MathUtils.degToRad(eulerDeg[1]),
    THREE.MathUtils.degToRad(eulerDeg[2]),
    'YXZ',
  );
  const q = out ?? new THREE.Quaternion();
  return q.setFromEuler(_tmpEuler).normalize();
}

/**
 * Evaluate a C1-continuous Fritsch-Carlson monotone Hermite spline for scalar keyframes.
 * Prevents overshoot between flat plateaus and transitions.
 */
export function sampleHermiteScalar(keys: KeyframeScalar[], p: number): number {
  const n = keys.length;
  if (n === 0) return 0;
  if (p <= keys[0].p) return keys[0].v;
  if (p >= keys[n - 1].p) return keys[n - 1].v;

  let i = 0;
  for (let k = 0; k < n - 1; k++) {
    if (p >= keys[k].p && p <= keys[k + 1].p) {
      i = k;
      break;
    }
  }

  const h = keys[i + 1].p - keys[i].p;
  if (h < 1e-9) return keys[i + 1].v;

  const slope = (idx: number): number => {
    const d0 = keys[idx + 1].p - keys[idx].p;
    return d0 < 1e-9 ? 0 : (keys[idx + 1].v - keys[idx].v) / d0;
  };

  const tangent = (idx: number): number => {
    if (idx <= 0) return 0;
    if (idx >= n - 1) return 0;
    const sPrev = slope(idx - 1);
    const sNext = slope(idx);
    if (sPrev * sNext <= 0) return 0;
    return (sPrev + sNext) * 0.5;
  };

  const m0 = tangent(i);
  const m1 = tangent(i + 1);
  const t = (p - keys[i].p) / h;
  const t2 = t * t;
  const t3 = t2 * t;

  const h00 = 2 * t3 - 3 * t2 + 1;
  const h10 = t3 - 2 * t2 + t;
  const h01 = -2 * t3 + 3 * t2;
  const h11 = t3 - t2;

  return h00 * keys[i].v + h10 * h * m0 + h01 * keys[i + 1].v + h11 * h * m1;
}

/**
 * Evaluate a C1-continuous monotone Hermite spline per component for Vec3 keyframes.
 * Zero overshoot on held poses (e.g. stationary Chromalight reveal or air-gap hold).
 */
export function sampleHermiteVec3(keys: KeyframeVec3[], p: number): Vec3Tuple {
  const n = keys.length;
  if (n === 0) return [0, 0, 0];
  if (p <= keys[0].p) return [...keys[0].v];
  if (p >= keys[n - 1].p) return [...keys[n - 1].v];

  let i = 0;
  for (let k = 0; k < n - 1; k++) {
    if (p >= keys[k].p && p <= keys[k + 1].p) {
      i = k;
      break;
    }
  }

  const h = keys[i + 1].p - keys[i].p;
  if (h < 1e-9) return [...keys[i + 1].v];

  const t = (p - keys[i].p) / h;
  const t2 = t * t;
  const t3 = t2 * t;
  const h00 = 2 * t3 - 3 * t2 + 1;
  const h10 = t3 - 2 * t2 + t;
  const h01 = -2 * t3 + 3 * t2;
  const h11 = t3 - t2;

  const out: Vec3Tuple = [0, 0, 0];
  for (let c = 0; c < 3; c++) {
    const slope = (idx: number): number => {
      const d = keys[idx + 1].p - keys[idx].p;
      return d < 1e-9 ? 0 : (keys[idx + 1].v[c] - keys[idx].v[c]) / d;
    };
    const tangent = (idx: number): number => {
      if (idx <= 0 || idx >= n - 1) return 0;
      const sp = slope(idx - 1);
      const sn = slope(idx);
      if (sp * sn <= 0) return 0;
      // Weighted harmonic monotone clamp to preserve C1 continuity with zero ringing.
      const w1 = 2 * (keys[idx + 1].p - keys[idx].p) + (keys[idx].p - keys[idx - 1].p);
      const w2 = (keys[idx + 1].p - keys[idx].p) + 2 * (keys[idx].p - keys[idx - 1].p);
      return (w1 + w2) / (w1 / sp + w2 / sn);
    };
    const m0 = tangent(i);
    const m1 = tangent(i + 1);
    out[c] = h00 * keys[i].v[c] + h10 * h * m0 + h01 * keys[i + 1].v[c] + h11 * h * m1;
  }
  return out;
}

/** Smoothly slerp watch orientation across keyframes. */
export function sampleQuatSlerp(keys: KeyframeEulerQuat[], p: number): QuatTuple {
  const n = keys.length;
  if (n === 0) return [0, 0, 0, 1];
  if (p <= keys[0].p) {
    eulerDegToQuat(keys[0].eulerDeg, _tmpQuatOut);
    return [_tmpQuatOut.x, _tmpQuatOut.y, _tmpQuatOut.z, _tmpQuatOut.w];
  }
  if (p >= keys[n - 1].p) {
    eulerDegToQuat(keys[n - 1].eulerDeg, _tmpQuatOut);
    return [_tmpQuatOut.x, _tmpQuatOut.y, _tmpQuatOut.z, _tmpQuatOut.w];
  }

  let i = 0;
  for (let k = 0; k < n - 1; k++) {
    if (p >= keys[k].p && p <= keys[k + 1].p) {
      i = k;
      break;
    }
  }
  const t = smootherstep(keys[i].p, keys[i + 1].p, p);
  eulerDegToQuat(keys[i].eulerDeg, _tmpQuatA);
  eulerDegToQuat(keys[i + 1].eulerDeg, _tmpQuatB);
  if (_tmpQuatA.dot(_tmpQuatB) < 0) {
    _tmpQuatB.set(-_tmpQuatB.x, -_tmpQuatB.y, -_tmpQuatB.z, -_tmpQuatB.w);
  }
  _tmpQuatOut.slerpQuaternions(_tmpQuatA, _tmpQuatB, t).normalize();
  return [_tmpQuatOut.x, _tmpQuatOut.y, _tmpQuatOut.z, _tmpQuatOut.w];
}

/** Interpolate hex color stops smoothly in linear RGB via sRGB output hex. */
export function sampleColorHex(keys: KeyframeColor[], p: number): string {
  const n = keys.length;
  if (n === 0) return '#000000';
  if (p <= keys[0].p) return keys[0].hex;
  if (p >= keys[n - 1].p) return keys[n - 1].hex;

  let i = 0;
  for (let k = 0; k < n - 1; k++) {
    if (p >= keys[k].p && p <= keys[k + 1].p) {
      i = k;
      break;
    }
  }
  const t = smoothstep(keys[i].p, keys[i + 1].p, p);
  _tmpColorA.set(keys[i].hex);
  _tmpColorB.set(keys[i + 1].hex);
  _tmpColorA.lerp(_tmpColorB, t);
  return `#${_tmpColorA.getHexString()}`;
}

export function formatTimeHHMMSS(totalSeconds: number): string {
  const wrapped = ((Math.floor(totalSeconds) % 86400) + 86400) % 86400;
  const h = Math.floor(wrapped / 3600) % 12 || 12;
  const m = Math.floor((wrapped % 3600) / 60);
  const s = wrapped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}
