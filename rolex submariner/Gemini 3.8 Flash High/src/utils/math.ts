import * as THREE from 'three';

export function clamp(v: number, min: number, max: number): number {
  const res = Math.max(min, Math.min(max, v));
  return Math.abs(res) < 1e-9 ? 0 : res;
}

export function lerp(a: number, b: number, t: number): number {
  const res = a + (b - a) * t;
  return Math.abs(res) < 1e-9 ? 0 : res;
}

export function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0), 0.0, 1.0);
  const res = t * t * (3.0 - 2.0 * t);
  return Math.abs(res) < 1e-9 ? 0 : res;
}

export function easeInOutCubic(t: number): number {
  const res = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  return Math.abs(res) < 1e-9 ? 0 : res;
}

export function easeOutQuad(t: number): number {
  const res = 1 - (1 - t) * (1 - t);
  return Math.abs(res) < 1e-9 ? 0 : res;
}

export function cleanZero(v: number): number {
  return Math.abs(v) < 1e-9 ? 0 : v;
}

export function lerpArray(
  a: [number, number, number],
  b: [number, number, number],
  t: number
): [number, number, number] {
  return [
    cleanZero(lerp(a[0], b[0], t)),
    cleanZero(lerp(a[1], b[1], t)),
    cleanZero(lerp(a[2], b[2], t)),
  ];
}

export function slerpEuler(
  rotA: [number, number, number],
  rotB: [number, number, number],
  t: number
): [number, number, number] {
  const eulerA = new THREE.Euler(rotA[0], rotA[1], rotA[2], 'XYZ');
  const eulerB = new THREE.Euler(rotB[0], rotB[1], rotB[2], 'XYZ');
  const qA = new THREE.Quaternion().setFromEuler(eulerA);
  const qB = new THREE.Quaternion().setFromEuler(eulerB);
  const qRes = new THREE.Quaternion().slerpQuaternions(qA, qB, t);
  const eulerRes = new THREE.Euler().setFromQuaternion(qRes, 'XYZ');
  return [
    cleanZero(eulerRes.x),
    cleanZero(eulerRes.y),
    cleanZero(eulerRes.z),
  ];
}

export function interpolateColorHex(hexA: string, hexB: string, t: number): string {
  const colA = new THREE.Color(hexA);
  const colB = new THREE.Color(hexB);
  colA.lerp(colB, t);
  return `#${colA.getHexString()}`;
}
