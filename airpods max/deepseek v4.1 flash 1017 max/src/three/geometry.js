/* ============================================================
   Parametric geometry helpers for the AirPods Max model.
   Everything is authored procedurally: superellipse (squircle)
   outlines, swept bands, domed shells, knurled crowns, discs.
   Units: 1 = 1 cm.
   ============================================================ */

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const TAU = Math.PI * 2;
export const clamp01 = (v) => Math.min(1, Math.max(0, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smoothstep = (a, b, x) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
export const easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

const _v = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const Z_AXIS = new THREE.Vector3(0, 0, 1);

/* ---------------------------------------------------------------- *
 * 2D outlines
 * ---------------------------------------------------------------- */

/**
 * Superellipse (squircle) point. n = 2 -> ellipse, n large -> rectangle.
 */
export function squircle(theta, a, b, n = 2.8) {
  const c = Math.cos(theta);
  const s = Math.sin(theta);
  const x = Math.sign(c) * Math.pow(Math.abs(c), 2 / n) * a;
  const y = Math.sign(s) * Math.pow(Math.abs(s), 2 / n) * b;
  return { x, y };
}

/**
 * Sample a closed squircle outline with outward normals and arc-length UV.
 */
export function sampleSquircle(a, b, n = 2.8, segments = 192) {
  const points = new Array(segments);
  const normals = new Array(segments);
  const u = new Array(segments);
  const eps = 1e-4;
  let total = 0;
  const arcs = new Array(segments);
  for (let i = 0; i < segments; i++) {
    const th = (i / segments) * TAU;
    const p = squircle(th, a, b, n);
    const p0 = squircle(th - eps, a, b, n);
    const p1 = squircle(th + eps, a, b, n);
    const tx = p1.x - p0.x;
    const ty = p1.y - p0.y;
    const len = Math.hypot(tx, ty) || 1;
    points[i] = new THREE.Vector2(p.x, p.y);
    // rotate tangent -90deg -> outward normal for CCW sampling
    normals[i] = new THREE.Vector2(ty / len, -tx / len);
    if (i > 0) total += points[i].distanceTo(points[i - 1]);
    arcs[i] = total;
  }
  total += points[0].distanceTo(points[segments - 1]);
  for (let i = 0; i < segments; i++) u[i] = arcs[i] / total;
  return { points, normals, u, totalLength: total };
}

/**
 * Closed, smooth 2D profile (superellipse) used for sweeps.
 * Returns arrays of [radialOffset, z] and its cumulative arc UV.
 */
export function superellipseProfile(halfR, halfZ, n = 2.8, segments = 32, centerZ = 0, radialOffset = 0) {
  const pts = [];
  const uv = [];
  const eps = 1e-4;
  let total = 0;
  const tmp = [];
  for (let i = 0; i < segments; i++) {
    const t = (i / segments) * TAU;
    const c = Math.cos(t);
    const s = Math.sin(t);
    const r = radialOffset + Math.sign(c) * Math.pow(Math.abs(c), 2 / n) * halfR;
    const z = centerZ + Math.sign(s) * Math.pow(Math.abs(s), 2 / n) * halfZ;
    tmp.push([r, z]);
  }
  for (let i = 0; i < segments; i++) {
    const p = tmp[i];
    const q = tmp[(i + 1) % segments];
    uv.push(total);
    total += Math.hypot(q[0] - p[0], q[1] - p[1]);
  }
  for (let i = 0; i < segments; i++) uv[i] /= total;
  return { points: tmp, uv, totalLength: total };
}

/* ---------------------------------------------------------------- *
 * Geometry utilities
 * ---------------------------------------------------------------- */

export function flipWinding(geometry) {
  const idx = geometry.index;
  if (!idx) return geometry;
  const a = idx.array;
  for (let i = 0; i < a.length; i += 3) {
    const t = a[i + 1];
    a[i + 1] = a[i + 2];
    a[i + 2] = t;
  }
  idx.needsUpdate = true;
  geometry.computeVertexNormals();
  return geometry;
}

/** Orient a closed manifold mesh so its winding faces outward. */
export function orientClosed(geometry) {
  geometry.computeVertexNormals();
  const pos = geometry.attributes.position;
  const idx = geometry.index.array;
  let vol = 0;
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  for (let i = 0; i < idx.length; i += 3) {
    a.fromBufferAttribute(pos, idx[i]);
    b.fromBufferAttribute(pos, idx[i + 1]);
    c.fromBufferAttribute(pos, idx[i + 2]);
    vol += a.dot(b.clone().cross(c));
  }
  if (vol < 0) flipWinding(geometry);
  return geometry;
}

/** Flip if the normal at `vertexIndex` points against `expected`. */
export function orientByNormal(geometry, vertexIndex, expected) {
  geometry.computeVertexNormals();
  const n = geometry.attributes.normal;
  const dot =
    n.getX(vertexIndex) * expected[0] + n.getY(vertexIndex) * expected[1] + n.getZ(vertexIndex) * expected[2];
  if (dot < 0) flipWinding(geometry);
  return geometry;
}

/** Weld nearly-coincident vertex normals (fixes poles / duplicate seams). */
export function weldNormals(geometry, tolerance = 1e-3) {
  const pos = geometry.attributes.position;
  const nrm = geometry.attributes.normal;
  if (!nrm) return geometry;
  const buckets = new Map();
  const keys = new Array(pos.count);
  const m = 1 / tolerance;
  for (let i = 0; i < pos.count; i++) {
    const key = `${Math.round(pos.getX(i) * m)},${Math.round(pos.getY(i) * m)},${Math.round(pos.getZ(i) * m)}`;
    keys[i] = key;
    let b = buckets.get(key);
    if (!b) {
      b = [0, 0, 0, 0];
      buckets.set(key, b);
    }
    b[0] += nrm.getX(i);
    b[1] += nrm.getY(i);
    b[2] += nrm.getZ(i);
    b[3] += 1;
  }
  for (let i = 0; i < pos.count; i++) {
    const b = buckets.get(keys[i]);
    const l = Math.hypot(b[0], b[1], b[2]) || 1;
    nrm.setXYZ(i, b[0] / l, b[1] / l, b[2] / l);
  }
  nrm.needsUpdate = true;
  return geometry;
}

export function mergeSafe(geometries) {
  const clean = geometries.filter((g) => g && g.attributes.position);
  if (!clean.length) return new THREE.BufferGeometry();
  const merged = mergeGeometries(clean, false);
  clean.forEach((g) => g.dispose && g.dispose());
  return merged;
}

export function disposeObject(object) {
  object.traverse((o) => {
    if (o.geometry) o.geometry.dispose();
    if (o.material) {
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      mats.forEach((m) => m.dispose && m.dispose());
    }
  });
}

/* ---------------------------------------------------------------- *
 * Grid surface (open rows + optionally wrapped columns)
 * ---------------------------------------------------------------- */

/**
 * Build a parametric grid.
 * fn(s, u) -> { x, y, z, u?, v? } with s in [0..1] rows and u in [0..1] columns.
 * colsWrapped: connect last column back to first.
 * rowsClosed: connect last row back to first (torus topology, rows = profile).
 */
export function buildGrid({
  cols = 192,
  rows = 32,
  fn,
  colsWrapped = false,
  rowsClosed = false,
  uvScale = [1, 1],
}) {
  const positions = [];
  const uvs = [];
  const indices = [];
  const colsCount = colsWrapped ? cols : cols + 1;
  const rowsCount = rowsClosed ? rows : rows + 1;
  for (let i = 0; i < rowsCount; i++) {
    const s = i / rows;
    for (let j = 0; j < colsCount; j++) {
      const u = j / cols;
      const p = fn(s, u);
      positions.push(p.x, p.y, p.z);
      uvs.push((p.u !== undefined ? p.u : u) * uvScale[0], (p.v !== undefined ? p.v : s) * uvScale[1]);
    }
  }
  const colMax = colsWrapped ? cols : cols;
  const rowMax = rowsClosed ? rows : rows;
  for (let i = 0; i < rowMax; i++) {
    const i2 = (i + 1) % (rowsClosed ? rows : rows + 1);
    for (let j = 0; j < colMax; j++) {
      const j2 = (j + 1) % (colsWrapped ? cols : cols + 1);
      const a = i * colsCount + j;
      const b = i * colsCount + j2;
      const c = i2 * colsCount + j;
      const d = i2 * colsCount + j2;
      indices.push(a, b, d, a, d, c);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/* ---------------------------------------------------------------- *
 * Domed squircle shell (aluminum ear cup)
 * ---------------------------------------------------------------- */

/**
 * Outer dome of the ear cup. Rim at z = 0, apex at z = height.
 */
export function buildCupDome({ a, b, n, height, segments = 192, rings = 28, taper = 0 }) {
  const geo = buildGrid({
    cols: segments,
    rows: rings,
    colsWrapped: true,
    fn: (s, u) => {
      const th = u * TAU;
      const p = squircle(th, a, b, n);
      const tf = 1 - taper * Math.max(0, p.y / b) * 0;
      const r = s;
      const z = height * Math.pow(Math.cos((s * Math.PI) / 2), 0.58);
      return { x: p.x * r * tf, y: p.y * r * tf, z };
    },
  });
  orientByNormal(geo, 0, [0, 0, 1]);
  weldNormals(geo);
  return geo;
}

/**
 * Rounded rim band connecting the dome edge (z=0) down to the inner lip.
 */
export function buildCupRim({ a, b, n, depth = 0.2, inset = 0.12, segments = 192 }) {
  const outline = sampleSquircle(a, b, n, segments);
  const geo = buildGrid({
    cols: segments,
    rows: 6,
    colsWrapped: true,
    fn: (s, u) => {
      const i = Math.round(u * segments) % segments;
      const p = outline.points[i];
      const nrm = outline.normals[i];
      const off = inset * (1 - Math.cos((s * Math.PI) / 2));
      const z = -depth * Math.sin((s * Math.PI) / 2);
      return { x: p.x - nrm.x * off, y: p.y - nrm.y * off, z, u: outline.u[i], v: s };
    },
  });
  orientByNormal(geo, 0, [1, 0, 0]);
  weldNormals(geo);
  return geo;
}

/**
 * Inner dark bowl of the ear cup, from the rim lip up into the cavity.
 */
export function buildCupInnerBowl({ a, b, n, rimZ = -0.2, rimInset = 0.12, ceilZ = 1.16, segments = 160, rings = 22 }) {
  const outline = sampleSquircle(a, b, n, segments);
  const geo = buildGrid({
    cols: segments,
    rows: rings,
    colsWrapped: true,
    fn: (s, u) => {
      const i = Math.round(u * segments) % segments;
      const p = outline.points[i];
      const nrm = outline.normals[i];
      const rimX = p.x - nrm.x * rimInset;
      const rimY = p.y - nrm.y * rimInset;
      const r = Math.pow(s, 0.9);
      const z = rimZ + (ceilZ - rimZ) * Math.pow(1 - s, 1.35);
      return { x: rimX * r, y: rimY * r, z: s === 0 ? ceilZ : z, u: outline.u[i], v: s };
    },
  });
  orientByNormal(geo, 0, [0, 0, -1]);
  weldNormals(geo);
  return geo;
}

/* ---------------------------------------------------------------- *
 * Swept closed ring (ear cushion)
 * ---------------------------------------------------------------- */

/**
 * Sweep a closed profile around a closed squircle outline.
 * The cushion is a puffy "donut" in the cup opening plane.
 */
export function buildCushionRing({
  a,
  b,
  n,
  profileHalfR,
  profileHalfZ,
  profileN,
  centerZ,
  segments = 180,
  profileSegments = 28,
  extraRadial = 0,
}) {
  const outline = sampleSquircle(a, b, n, segments);
  const profile = superellipseProfile(profileHalfR, profileHalfZ, profileN, profileSegments, centerZ, extraRadial);
  const profileSegs = profile.points.length;
  const geo = buildGrid({
    cols: segments,
    rows: profileSegs,
    colsWrapped: true,
    rowsClosed: true,
    fn: (s, u) => {
      const i = Math.round(u * segments) % segments;
      const j = Math.round(s * profileSegs) % profileSegs;
      const p = outline.points[i];
      const nrm = outline.normals[i];
      const [r, z] = profile.points[j];
      return {
        x: p.x + nrm.x * r,
        y: p.y + nrm.y * r,
        z,
        u: outline.u[i],
        v: profile.uv[j],
      };
    },
  });
  orientClosed(geo);
  return geo;
}

/** L/R acoustic mesh panel inside the cushion (slightly domed disc). */
export function buildAcousticPanel({ a, b, n, z, bulge = 0.12, segments = 128, rings = 20 }) {
  const geo = buildGrid({
    cols: segments,
    rows: rings,
    colsWrapped: true,
    fn: (s, u) => {
      const th = u * TAU;
      const p = squircle(th, a, b, n);
      const zz = z - bulge * Math.pow(1 - s * s, 0.8);
      return { x: p.x * s, y: p.y * s, z: zz };
    },
  });
  // UV: uniform planar span so the L / R letter keeps its proportions
  const uv = geo.attributes.uv;
  const pos = geo.attributes.position;
  const span = 2 * Math.max(a, b);
  for (let i = 0; i < pos.count; i++) {
    uv.setXY(i, 0.5 + pos.getX(i) / span, 0.5 + pos.getY(i) / span);
  }
  orientByNormal(geo, 0, [0, 0, -1]);
  weldNormals(geo);
  return geo;
}

/* ---------------------------------------------------------------- *
 * Headband band sweep along a curve
 * ---------------------------------------------------------------- */

/**
 * Sweep a superellipse cross-section along a planar curve using stable frames.
 * cross-section: width along world Z, thickness along the in-plane normal.
 */
export function buildBandSweep({
  curve,
  tStart = 0,
  tEnd = 1,
  width,
  thickness,
  crossN = 2.9,
  segments = 64,
  profileSegments = 24,
  crown = 0.06,
}) {
  const positions = [];
  const uvs = [];
  const indices = [];
  const cols = profileSegments; // wrapped profile
  const rows = segments;
  const tmpP = new THREE.Vector3();
  const tmpT = new THREE.Vector3();
  const tmpN = new THREE.Vector3();
  for (let i = 0; i <= rows; i++) {
    const t = tStart + ((tEnd - tStart) * i) / rows;
    curve.getPointAt(Math.min(0.999999, Math.max(0, t)), tmpP);
    curve.getTangentAt(Math.min(0.999999, Math.max(0, t)), tmpT);
    tmpN.crossVectors(tmpT, Z_AXIS).normalize();
    for (let j = 0; j < cols; j++) {
      const phi = (j / cols) * TAU;
      const c = Math.cos(phi);
      const s = Math.sin(phi);
      const w = Math.sign(c) * Math.pow(Math.abs(c), 2 / crossN) * (width * 0.5);
      const th = Math.sign(s) * Math.pow(Math.abs(s), 2 / crossN) * (thickness * 0.5);
      const dome = crown * Math.max(0, 1 - Math.pow(Math.abs(w) / (width * 0.5), 2));
      positions.push(
        tmpP.x + tmpN.x * (th + dome) + 0,
        tmpP.y + tmpN.y * (th + dome) + 0,
        tmpP.z + w
      );
      uvs.push(i / rows, j / cols);
    }
  }
  for (let i = 0; i < rows; i++) {
    for (let j = 0; j < cols; j++) {
      const j2 = (j + 1) % cols;
      const a = i * cols + j;
      const b = i * cols + j2;
      const c = (i + 1) * cols + j;
      const d = (i + 1) * cols + j2;
      indices.push(a, b, d, a, d, c);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  // Orient: topmost outer vertex should point +Y at the arch apex.
  let best = 0;
  let bestY = -Infinity;
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    if (pos.getY(i) > bestY) {
      bestY = pos.getY(i);
      best = i;
    }
  }
  const nrm = geo.attributes.normal;
  if (nrm.getY(best) < 0) flipWinding(geo);
  weldNormals(geo);
  return geo;
}

/* ---------------------------------------------------------------- *
 * Digital Crown
 * ---------------------------------------------------------------- */

/**
 * Knurled crown drum: radius modulated by cos(ridges * theta).
 * Axis = +Y, sits on z from 0..height, face cap on top.
 * Returns { side, cap } geometries.
 */
export function buildCrownDrum({ radius = 0.86, height = 0.56, ridges = 52, segments = 288, rows = 10 }) {
  const geo = buildGrid({
    cols: segments,
    rows,
    colsWrapped: true,
    fn: (s, u) => {
      const th = u * TAU;
      const edge = Math.sin(Math.PI * Math.min(1, Math.max(0, (s - 0.02) / 0.96)));
      const amp = 0.03 * Math.pow(edge, 0.55);
      const rr = radius * (1 + amp * Math.cos(ridges * th));
      const z = height * s;
      return { x: Math.cos(th) * rr, y: z, z: Math.sin(th) * rr, u, v: s };
    },
  });
  orientByNormal(geo, Math.round(segments * 0.5), [0, 0, 1]);
  weldNormals(geo);

  // slightly domed top cap with a chamfered rim
  const cap = buildGrid({
    cols: segments,
    rows: 12,
    colsWrapped: true,
    fn: (s, u) => {
      const th = u * TAU;
      const r = radius * (1 - 0.012) * s;
      const zz = height + 0.055 * Math.pow(1 - s * s, 0.9) - 0.012 * Math.pow(s, 6);
      return { x: Math.cos(th) * r, y: zz, z: Math.sin(th) * r, u, v: s };
    },
  });
  orientByNormal(cap, 0, [0, 1, 0]);
  weldNormals(cap);
  return { side: geo, cap };
}

/* ---------------------------------------------------------------- *
 * Small shapes
 * ---------------------------------------------------------------- */

/** Rounded rectangle Shape centered at origin. */
export function roundedRectShape(w, h, r) {
  const s = new THREE.Shape();
  const x = -w / 2;
  const y = -h / 2;
  const rr = Math.min(r, w / 2, h / 2);
  s.moveTo(x + rr, y);
  s.lineTo(x + w - rr, y);
  s.quadraticCurveTo(x + w, y, x + w, y + rr);
  s.lineTo(x + w, y + h - rr);
  s.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
  s.lineTo(x + rr, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - rr);
  s.lineTo(x, y + rr);
  s.quadraticCurveTo(x, y, x + rr, y);
  return s;
}

/** Extruded pill / oval plate, centered, thickness along +Z. */
export function buildPillPlate(w, h, r, thickness = 0.09, bevel = 0.035, curveSegments = 24) {
  const shape = roundedRectShape(w, h, r);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 3,
    curveSegments,
    steps: 1,
  });
  geo.translate(0, 0, -thickness / 2);
  geo.computeVertexNormals();
  return geo;
}

/** Lathe geometry from a profile of [radius, y] pairs. */
export function lathe(profile, segments = 64) {
  const pts = profile.map(([x, y]) => new THREE.Vector2(Math.max(0.0001, x), y));
  return new THREE.LatheGeometry(pts, segments);
}

/** Capsule / rounded cylinder between two points. */
export function capsuleBetween(p0, p1, radius, capSegments = 12, radialSegments = 40) {
  const dist = p0.distanceTo(p1);
  const geo = new THREE.CapsuleGeometry(radius, Math.max(0.0001, dist), capSegments, radialSegments);
  const mid = new THREE.Vector3().addVectors(p0, p1).multiplyScalar(0.5);
  const dir = new THREE.Vector3().subVectors(p1, p0).normalize();
  const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
  geo.applyQuaternion(quat);
  geo.translate(mid.x, mid.y, mid.z);
  return geo;
}

/** Tube along a CatmullRom curve. */
export function tubeAlong(points, radius, tubularSegments = 64, radialSegments = 12) {
  const curve = new THREE.CatmullRomCurve3(points);
  const geo = new THREE.TubeGeometry(curve, tubularSegments, radius, radialSegments, false);
  return geo;
}

/** Rotate an object so local +Y points along `dir`, then position it at `pos`. */
export function placeAlong(object, pos, dir) {
  const d = dir.clone().normalize();
  object.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d);
  object.position.copy(pos);
  return object;
}

/** Small helper: add mesh with shadows. */
export function mesh(geometry, material, { cast = true, receive = false } = {}) {
  const m = new THREE.Mesh(geometry, material);
  m.castShadow = cast;
  m.receiveShadow = receive;
  return m;
}

/** Deterministic pseudo random. */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Dispose helper re-exported for convenience. */
export { _v, _v2 };
