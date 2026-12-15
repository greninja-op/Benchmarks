import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const TAU = Math.PI * 2;
export const DEG = Math.PI / 180;

export function roundedRectShape(w: number, h: number, r: number, cx = 0, cy = 0) {
  const s = new THREE.Shape();
  const x = cx - w / 2;
  const y = cy - h / 2;
  const rad = Math.min(r, w / 2, h / 2);
  s.moveTo(x + rad, y);
  s.lineTo(x + w - rad, y);
  s.quadraticCurveTo(x + w, y, x + w, y + rad);
  s.lineTo(x + w, y + h - rad);
  s.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  s.lineTo(x + rad, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - rad);
  s.lineTo(x, y + rad);
  s.quadraticCurveTo(x, y, x + rad, y);
  return s;
}

export function circleHolePath(radius: number, cx = 0, cy = 0) {
  const p = new THREE.Path();
  p.absarc(cx, cy, radius, 0, TAU, true);
  return p;
}

export function ringShape(outerR: number, innerR: number) {
  const s = new THREE.Shape();
  s.absarc(0, 0, outerR, 0, TAU, false);
  s.holes.push(circleHolePath(innerR));
  return s;
}

/** Coin-edge / fluted contour: smooth radial scallops around a hole. */
export function scallopedRingShape(
  teeth: number,
  rBase: number,
  toothDepth: number,
  rInner: number,
  power = 0.72,
  phase = 0,
) {
  const s = new THREE.Shape();
  const samples = teeth * 10;
  for (let i = 0; i <= samples; i++) {
    const a = (i / samples) * TAU;
    const wave = 0.5 + 0.5 * Math.cos(teeth * a + phase);
    const r = rBase - toothDepth * Math.pow(wave, power);
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) s.moveTo(x, y);
    else s.lineTo(x, y);
  }
  s.closePath();
  s.holes.push(circleHolePath(rInner));
  return s;
}

export interface ExtrudeOptions {
  depth: number;
  bevel?: number;
  bevelThickness?: number;
  bevelSegments?: number;
  curveSegments?: number;
  steps?: number;
  centered?: boolean;
}

export function extrude(shape: THREE.Shape, opts: ExtrudeOptions) {
  const bevel = opts.bevel ?? 0;
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: opts.depth,
    bevelEnabled: bevel > 0,
    bevelSize: bevel,
    bevelThickness: opts.bevelThickness ?? bevel,
    bevelSegments: opts.bevelSegments ?? 3,
    curveSegments: opts.curveSegments ?? 24,
    steps: opts.steps ?? 1,
  });
  if (opts.centered) geo.translate(0, 0, -opts.depth / 2);
  geo.computeVertexNormals();
  return geo;
}

export function roundedBox(w: number, h: number, d: number, radius: number, segments = 4) {
  return new RoundedBoxGeometry(w, h, d, segments, Math.min(radius, w / 2 - 1e-5, h / 2 - 1e-5, d / 2 - 1e-5));
}

/** Lathe around local +Z from profile points given as [radius, z]. */
export function latheZ(points: [number, number][], segments = 96) {
  const geo = new THREE.LatheGeometry(
    points.map(([r, z]) => new THREE.Vector2(Math.max(r, 1e-6), z)),
    segments,
  );
  geo.rotateX(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/** Flat annulus lying in XY, facing +Z, with clean radial UVs. */
export function annulus(inner: number, outer: number, segments = 96) {
  return new THREE.RingGeometry(inner, outer, segments, 1);
}

export function triangleShape(base: number, height: number, apexDown = true) {
  const s = new THREE.Shape();
  const hb = base / 2;
  if (apexDown) {
    s.moveTo(-hb, height / 2);
    s.lineTo(hb, height / 2);
    s.lineTo(0, -height / 2);
  } else {
    s.moveTo(-hb, -height / 2);
    s.lineTo(hb, -height / 2);
    s.lineTo(0, height / 2);
  }
  s.closePath();
  return s;
}

export function setShadow(obj: THREE.Object3D, cast = true, receive = true) {
  obj.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) {
      o.castShadow = cast;
      o.receiveShadow = receive;
    }
  });
  return obj;
}

export function mesh(
  geometry: THREE.BufferGeometry,
  material: THREE.Material | THREE.Material[],
  name: string,
  cast = true,
  receive = true,
) {
  const m = new THREE.Mesh(geometry, material);
  m.name = name;
  m.castShadow = cast;
  m.receiveShadow = receive;
  return m;
}

export function polar(radius: number, standardAngle: number) {
  return [Math.cos(standardAngle) * radius, Math.sin(standardAngle) * radius] as const;
}

/** Clockwise-from-12 angle to standard XY angle. */
export function clockAngle(fracOfCircle: number) {
  return Math.PI / 2 - fracOfCircle * TAU;
}

/** Random access deterministic noise for procedural CPU-side placement. */
export function hash01(n: number) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

/** Merge arbitrary small detailing geometries into one draw call. */
export function mergeGeos(geos: THREE.BufferGeometry[]) {
  const normalized = geos.map((g) => {
    const copy = g.index ? g.toNonIndexed() : g;
    // Standardise attributes so mixed primitive types merge cleanly.
    for (const name of Object.keys(copy.attributes)) {
      if (name !== 'position' && name !== 'normal' && name !== 'uv') copy.deleteAttribute(name);
    }
    if (!copy.getAttribute('uv')) {
      const n = copy.getAttribute('position').count;
      copy.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
    }
    if (!copy.getAttribute('normal')) copy.computeVertexNormals();
    return copy;
  });
  const merged = mergeGeometries(normalized, false);
  if (!merged) throw new Error('mergeGeos failed: incompatible geometry attributes');
  merged.computeBoundingSphere();
  merged.computeBoundingBox();
  geos.forEach((g) => g.dispose());
  return merged;
}

/**
 * Collapse the direct mesh children of a rigid group into one mesh per material.
 * Used for the articulated hands and crown, where sub-parts share a single
 * pivot/rotation state anyway. Sprites and non-mesh children are preserved.
 */
export function mergeGroupMeshesByMaterial(group: THREE.Group, namePrefix = group.name) {
  const buckets = new Map<THREE.Material, THREE.BufferGeometry[]>();
  const toRemove: THREE.Mesh[] = [];
  for (const child of [...group.children]) {
    const m = child as THREE.Mesh;
    if (!m.isMesh || (m as unknown as THREE.InstancedMesh).isInstancedMesh) continue;
    if (m.userData?.noMerge) continue;
    m.updateMatrix();
    const geo = m.geometry.clone();
    geo.applyMatrix4(m.matrix);
    const key = Array.isArray(m.material) ? m.material[0] : m.material;
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key)!.push(geo);
    toRemove.push(m);
  }
  toRemove.forEach((m) => group.remove(m));
  let i = 0;
  for (const [mat, list] of buckets) {
    const merged = mergeGeos(list);
    const mm = new THREE.Mesh(merged, mat);
    mm.name = `${namePrefix}_${mat.name || `mat${i}`}`;
    mm.castShadow = false;
    mm.receiveShadow = true;
    group.add(mm);
    i++;
  }
  return group;
}
