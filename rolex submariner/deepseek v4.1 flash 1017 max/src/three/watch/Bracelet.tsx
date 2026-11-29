import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import {
  BufferGeometry,
  CatmullRomCurve3,
  CylinderGeometry,
  ExtrudeGeometry,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  Matrix4,
  Quaternion,
  Shape,
  ShapeUtils,
  Vector2,
  Vector3,
  type Material,
} from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import type { WatchMaterials } from "../materials";
import { SPEC } from "../spec";
import { frame } from "../frameState";
import { smoothstep } from "../../core/math";

/**
 * OYSTER BRACELET + OYSTERLOCK CLASP — Ref. 126613LB "Rolesor"
 * ------------------------------------------------------------
 * A closed bracelet loop with the clasp at the back centre, generated from one
 * planar guide curve in the Y-Z plane. The loop leaves the spring-bar line at
 * the lug tips (y = +/-23.4 mm, z = -3.4 mm), turns rearward immediately and
 * bulges only to |y| ~ 28.5 mm — a bracelet on an invisible 56 mm wrist section,
 * not a floating hoop. It wraps to z = -55.5 mm at the back centre.
 *
 * Construction
 *  - 14 articulating three-piece rows per side at 3.62 mm pitch. Each row is a
 *    polished 18 ct gold centre link (6.6 mm) sitting proud of two brushed
 *    Oystersteel outer links. Link faces are brushed and their chamfered rims
 *    are polished, so every link has a crisp highlight line.
 *  - A continuous brushed steel mid-body (the Oyster bracelet's inner shell)
 *    runs under the rows and closes every seam: no see-through gaps, and each
 *    row seam reads as a fine articulation line.
 *  - Screwed links: slotted steel pin heads on both outer flanks of every row.
 *  - Solid end links interpolate from the case shoulder to the first row with a
 *    raised protective shoulder and scooped waist, over a polished collar that
 *    fills the lug gap flush against the case.
 *  - Oysterlock clasp at the back centre: curved polished frame with a brushed
 *    cover, raised safety bar + crown-lock tab + embossed gold coronet, visible
 *    buckle lip, hinge knuckles and a Glidelock adjustment hint.
 *  - Spread: halves hinge about the Y axis at their lug attachments (up to 78
 *    deg) so the rear mechanical view is clear. The clasp travels with the 6
 *    o'clock half, which swings toward the rear camera, keeping it in view.
 */

/* ------------------------------------------------------------------------- */
/* Dimensions (metres)                                                       */
/* ------------------------------------------------------------------------- */

const ATT_Y = SPEC.bracelet.startY; //  0.0234 — spring bar line at the lug tip
const ATT_Z = SPEC.bracelet.startZ; // -0.0034
const BACK_Z = SPEC.bracelet.loopBackZ; // -0.0555 — loop centre at the back centre
const HALF_T = SPEC.bracelet.thickness * 0.5; // 0.001325
const W_CASE = SPEC.bracelet.widthAtCase; // 0.021
const W_CLASP_END = SPEC.bracelet.widthAtClasp; // 0.0165
const CENTRE_W = SPEC.bracelet.centerLinkWidth; // 0.0066
const OUTER_W = 0.00708;
const PIECE_GAP = 0.00011; // seam between the three pieces of one row
const ROW_GAP = 0.00006; // seam between adjacent rows (the mid-body shows through)
const ROWS = 14; // rows per half
const ENDLINK_LEN = 0.0048; // arc length between the case face and the first row
const CLASP_HALF = SPEC.bracelet.claspLength * 0.5; // 0.013
const CLASP_W = SPEC.bracelet.claspWidth; // 0.0172
const BEVEL_S = 0.00013; // chamfer, horizontal (the polished rim)
const BEVEL_T = 0.0005; // chamfer, radial
const LINK_HALF_T = 0.00121; // steel outer link half thickness (2.42 mm)
const CENTRE_HALF_T = 0.00128; // gold centre link is 0.14 mm proud
const ENDLINK_HALF_T = 0.0014;
/** Solid end links flare ~0.44 mm wider than the links to fill the lug gap. */
const ENDLINK_OUTER_W = 0.00753;
const ENDLINK_OUTER_OFFSET = CENTRE_W * 0.5 + PIECE_GAP + ENDLINK_OUTER_W * 0.5;
const MAX_SPREAD = (78 * Math.PI) / 180;
const SPINE_HALF_T = 0.00018; // thin inner shell (0.36 mm) closing the row seams
const SPINE_Z = -0.00134; // its outer face sits just inside the link bodies
const SPINE_WIDTH_FACTOR = 0.64;

/** Case shoulder radius (max flank bulge of the revolved middle) + clearance. */
const CASE_R = 0.02072;
/** Solid end link front bulkhead (just proud of the case silhouette). */
const ENDLINK_FRONT_Y = 0.02096;

/** Guide-curve control points (y, z) for the 12 o'clock half of the loop. */
const LOOP_YZ: ReadonlyArray<readonly [number, number]> = [
  [ATT_Y, ATT_Z],
  [0.025, -0.01],
  [0.0268, -0.0185],
  [0.0273, -0.028],
  [0.0258, -0.0375],
  [0.0215, -0.046],
  [0.014, -0.0522],
  [0.0, BACK_Z],
];

/* ------------------------------------------------------------------------- */
/* Geometry helpers                                                          */
/* ------------------------------------------------------------------------- */

const AXIS_X = new Vector3(1, 0, 0);
const AXIS_Y = new Vector3(0, 1, 0);
const ONE = new Vector3(1, 1, 1);

interface Frame {
  p: Vector3;
  t: Vector3;
  n: Vector3;
}

const frameAt = (curve: CatmullRomCurve3, s: number, length: number): Frame => {
  const u = Math.max(0, Math.min(1, s / length));
  const p = curve.getPointAt(u);
  const t = curve.getTangentAt(u).normalize();
  // 90 deg rotation of the tangent inside the Y-Z plane -> outward normal
  const n = new Vector3(0, -t.z, t.y).normalize();
  return { p, t, n };
};

const countTriangles = (geometry: BufferGeometry): number =>
  (geometry.index ? geometry.index.count : geometry.getAttribute("position").count) / 3;

/**
 * Closed rounded-rectangle contour, counter-clockwise starting on the right
 * edge. Sampled with `seg` points per corner (each arc's end point is the next
 * arc's start point).
 */
const roundedRectPoints = (width: number, length: number, cornerRadius: number, seg = 4): Vector2[] => {
  const hw = Math.max(width * 0.5, 1e-5);
  const hh = Math.max(length * 0.5, 1e-5);
  const r = Math.max(1e-6, Math.min(cornerRadius, hw - 1e-6, hh - 1e-6));
  const centres: ReadonlyArray<readonly [number, number, number]> = [
    [hw - r, hh - r, 0],
    [-hw + r, hh - r, Math.PI / 2],
    [-hw + r, -hh + r, Math.PI],
    [hw - r, -hh + r, Math.PI * 1.5],
  ];
  const points: Vector2[] = [];
  for (const [cx, cy, a0] of centres) {
    for (let k = 0; k < seg; k++) {
      const a = a0 + (k / seg) * (Math.PI / 2);
      points.push(new Vector2(cx + Math.cos(a) * r, cy + Math.sin(a) * r));
    }
  }
  return points;
};

/**
 * The Oyster link: a chamfered plate with a softly crowned top face, so the
 * polished gold and brushed steel catch a gradient of the studio rather than a
 * single flat mirror reflection. The chamfered rim is tagged as material group 1
 * (polished) and the crowned faces as group 0 (brushed).
 */
const cushionLink = (
  width: number,
  length: number,
  thickness: number,
  cornerRadius: number,
  edgeRadius = 0.00022,
  dome = 0.00034,
  seg = 4,
): BufferGeometry => {
  const ht = thickness * 0.5;
  // bottom face rim, rounded underside, vertical flank, polished top chamfer,
  // then three crown rings and a fan centre: a softly domed, near-flat top face.
  // Crown insets stay inside the shortest half-dimension so the rings never
  // collapse into a degenerate ridge.
  const maxInset = Math.max(edgeRadius + 0.0002, Math.min(width, length) * 0.5 * 0.72);
  const crownInset = (step: number): number => Math.min(edgeRadius + step, maxInset);
  const rings: ReadonlyArray<readonly [number, number]> = [
    [edgeRadius * 1.4, -ht],
    [edgeRadius * 0.5, -ht + edgeRadius * 0.9],
    [0, -ht + Math.min(edgeRadius * 3, ht * 0.4)],
    [0, ht - Math.min(edgeRadius * 2.6, ht * 0.4)],
    [edgeRadius * 0.6, ht - edgeRadius * 0.75],
    [edgeRadius, ht],
    [crownInset(0.00032), ht + dome * 0.3],
    [crownInset(0.00062), ht + dome * 0.6],
    [crownInset(0.00095), ht + dome * 0.85],
  ];
  const n = roundedRectPoints(width, length, cornerRadius, seg).length;
  const positions: number[] = [];
  const uvs: number[] = [];
  const faceIndices: number[] = [];
  const rimIndices: number[] = [];
  const ringPointCount = rings.length;

  for (let r = 0; r < ringPointCount; r++) {
    const [inset, z] = rings[r]!;
    const local = roundedRectPoints(width - 2 * inset, length - 2 * inset, cornerRadius - inset, seg);
    for (let k = 0; k < n; k++) {
      const p = local[k]!;
      positions.push(p.x, p.y, z);
      uvs.push(k / n, r / (ringPointCount + 1));
    }
  }

  // side bands: bottom rim -> vertical flank -> chamfer (polished), then crown
  for (let r = 0; r < ringPointCount - 1; r++) {
    const target = r < 5 ? rimIndices : faceIndices;
    for (let k = 0; k < n; k++) {
      const a = r * n + k;
      const b = r * n + ((k + 1) % n);
      const c = (r + 1) * n + ((k + 1) % n);
      const d = (r + 1) * n + k;
      target.push(a, b, d, b, c, d);
    }
  }

  // crowned top: fan from the last ring to the centre
  const topCentre = positions.length / 3;
  positions.push(0, 0, ht + dome);
  uvs.push(0.5, 1);
  const last = (ringPointCount - 1) * n;
  for (let k = 0; k < n; k++) {
    faceIndices.push(last + k, last + ((k + 1) % n), topCentre);
  }

  // flat underside, fan from the first ring to a centre point
  const bottomCentre = positions.length / 3;
  positions.push(0, 0, -ht);
  uvs.push(0.5, 0);
  for (let k = 0; k < n; k++) {
    faceIndices.push(k, bottomCentre, (k + 1) % n);
  }

  const indices = faceIndices.concat(rimIndices);
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.addGroup(0, faceIndices.length, 0);
  geometry.addGroup(faceIndices.length, rimIndices.length, 1);
  geometry.computeVertexNormals();
  return geometry;
};

/** Width taper of the bracelet from the case (21 mm) to the clasp (16.5 mm). */
const widthAt = (s: number, sEnd: number): number =>
  W_CASE + (W_CLASP_END - W_CASE) * Math.min(1, Math.max(0, s / sEnd));

/**
 * A solid whose side profile is a closed polygon in the Y-Z plane, extruded
 * along X (the bracelet width axis) with a chamfer. Used for the solid end link.
 */
const sideProfile = (points: readonly Vector2[], width: number, centreX: number): BufferGeometry => {
  const shape = new Shape(points.slice());
  const depth = Math.max(1e-5, width - 2 * BEVEL_T);
  const geometry = new ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelSegments: 2,
    bevelSize: BEVEL_S,
    bevelThickness: BEVEL_T,
    curveSegments: 12,
  });
  geometry.translate(0, 0, -depth / 2);
  // shape (x, y) -> world (y, z), extrusion -> world x
  geometry.rotateX(Math.PI / 2);
  geometry.rotateZ(Math.PI / 2);
  geometry.translate(centreX, 0, 0);
  geometry.computeVertexNormals();
  return geometry;
};

/** Closed rounded-rectangle contour in a local (x, z) plane. */
const roundedContour = (width: number, height: number, radius: number, segments = 2): Vector2[] => {
  const hw = width * 0.5;
  const hh = height * 0.5;
  const r = Math.min(radius, hw - 1e-6, hh - 1e-6);
  const points: Vector2[] = [];
  const corners: ReadonlyArray<readonly [number, number, number]> = [
    [hw - r, -hh + r, -Math.PI / 2],
    [hw - r, hh - r, 0],
    [-hw + r, hh - r, Math.PI / 2],
    [-hw + r, -hh + r, Math.PI],
  ];
  for (const [cx, cz, a0] of corners) {
    for (let k = 0; k < segments; k++) {
      const a = a0 + (k / segments) * (Math.PI / 2);
      points.push(new Vector2(cx + Math.cos(a) * r, cz + Math.sin(a) * r));
    }
  }
  return points;
};

/**
 * Oyster mid-body: a continuous tapered band swept along the guide curve just
 * inside the link faces. It closes the row seams so the bracelet reads as one
 * articulated band rather than separate blocks.
 */
const buildSpine = (curve: CatmullRomCurve3, halfLength: number, sEnd: number): BufferGeometry => {
  const steps = 54;
  const contour = roundedContour(1, 2 * SPINE_HALF_T, 0.00045, 2);
  const n = contour.length;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const sideDir = new Vector3();
  for (let i = 0; i <= steps; i++) {
    const s = ENDLINK_LEN + ((sEnd - ENDLINK_LEN) * i) / steps;
    const f = frameAt(curve, s, halfLength);
    sideDir.crossVectors(f.t, f.n).normalize();
    const width = widthAt(s, sEnd) * SPINE_WIDTH_FACTOR;
    for (let k = 0; k < n; k++) {
      const c = contour[k]!;
      const p = f.p.clone().addScaledVector(sideDir, c.x * width).addScaledVector(f.n, SPINE_Z + c.y);
      positions.push(p.x, p.y, p.z);
      uvs.push(k / n, i / steps);
    }
  }
  for (let i = 0; i < steps; i++) {
    for (let k = 0; k < n; k++) {
      const a = i * n + k;
      const b = i * n + ((k + 1) % n);
      const c = (i + 1) * n + ((k + 1) % n);
      const d = (i + 1) * n + k;
      indices.push(a, d, b, b, d, c);
    }
  }
  // flat caps so the ends never show a hole if a seam opens
  for (const end of [0, steps]) {
    const f = frameAt(curve, ENDLINK_LEN + ((sEnd - ENDLINK_LEN) * end) / steps, halfLength);
    sideDir.crossVectors(f.t, f.n).normalize();
    const width = widthAt(ENDLINK_LEN + ((sEnd - ENDLINK_LEN) * end) / steps, sEnd) * SPINE_WIDTH_FACTOR;
    const base = positions.length / 3;
    for (let k = 0; k < n; k++) {
      const c = contour[k]!;
      const p = f.p.clone().addScaledVector(sideDir, c.x * width).addScaledVector(f.n, SPINE_Z + c.y);
      positions.push(p.x, p.y, p.z);
      uvs.push(0.5 + c.x, 0.5 + c.y / (2 * SPINE_HALF_T));
    }
    const faces = ShapeUtils.triangulateShape(contour, []);
    for (const face of faces) {
      const [i0, i1, i2] = face;
      const p0 = new Vector3(positions[(base + i0!) * 3]!, positions[(base + i0!) * 3 + 1]!, positions[(base + i0!) * 3 + 2]!);
      const p1 = new Vector3(positions[(base + i1!) * 3]!, positions[(base + i1!) * 3 + 1]!, positions[(base + i1!) * 3 + 2]!);
      const p2 = new Vector3(positions[(base + i2!) * 3]!, positions[(base + i2!) * 3 + 1]!, positions[(base + i2!) * 3 + 2]!);
      const normal = new Vector3().crossVectors(p1.sub(p0), p2.sub(p0));
      const facing = end === 0 ? -1 : 1;
      const dot = normal.dot(f.t) * facing;
      if (dot < 0) indices.push(base + i0!, base + i2!, base + i1!);
      else indices.push(base + i0!, base + i1!, base + i2!);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
};

/**
 * A plate bent around the X axis — the clasp follows the loop's back curvature.
 * Authored in the clasp's local frame (X = width, Y = along the loop, Z = out of
 * the wrist). The bend is a shear bend, so all layers of the clasp stay parallel.
 */
const bentPlate = (
  width: number,
  thickness: number,
  cornerRadius: number,
  y0: number,
  y1: number,
  outerZ: number,
  bendRadius: number,
  sections = 12,
  cornerSegments = 3,
): BufferGeometry => {
  const hw = width * 0.5;
  const ht = thickness * 0.5;
  const r = Math.min(cornerRadius, hw * 0.45, ht * 0.45);
  const contour: Vector2[] = [];
  const corners: ReadonlyArray<readonly [number, number, number]> = [
    [hw - r, -ht + r, -Math.PI / 2],
    [hw - r, ht - r, 0],
    [-hw + r, ht - r, Math.PI / 2],
    [-hw + r, -ht + r, Math.PI],
  ];
  for (const [cx, cz, a0] of corners) {
    for (let k = 0; k < cornerSegments; k++) {
      const a = a0 + (k / cornerSegments) * (Math.PI / 2);
      contour.push(new Vector2(cx + Math.cos(a) * r, cz + Math.sin(a) * r));
    }
  }
  const n = contour.length;
  const zCentre = outerZ - ht;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const rowsCount = sections + 1;
  const sectionPos = (s: number): readonly [number, number] => {
    const theta = (y0 + ((y1 - y0) * s) / sections) / bendRadius;
    return [bendRadius * Math.sin(theta), -bendRadius * (1 - Math.cos(theta))];
  };
  for (let s = 0; s < rowsCount; s++) {
    const [yy, zz] = sectionPos(s);
    for (let k = 0; k < n; k++) {
      const c = contour[k]!;
      positions.push(c.x, yy, zz + zCentre + c.y);
      uvs.push(k / n, s / sections);
    }
  }
  for (let s = 0; s < sections; s++) {
    for (let k = 0; k < n; k++) {
      const a = s * n + k;
      const b = s * n + ((k + 1) % n);
      const c = (s + 1) * n + ((k + 1) % n);
      const d = (s + 1) * n + k;
      indices.push(a, d, b, b, d, c);
    }
  }
  // flat caps, duplicated vertices so the sides stay smooth
  const capFaces = ShapeUtils.triangulateShape(contour, []);
  for (let side = 0; side < 2; side++) {
    const [yy, zz] = sectionPos(side === 0 ? 0 : sections);
    const base = positions.length / 3;
    for (let k = 0; k < n; k++) {
      const c = contour[k]!;
      positions.push(c.x, yy, zz + zCentre + c.y);
      uvs.push(0.5 + c.x / width, 0.5 + c.y / Math.max(thickness, 1e-5));
    }
    const facing = side === 0 ? -1 : 1;
    for (const face of capFaces) {
      const [i0, i1, i2] = face;
      const p0 = new Vector3(positions[(base + i0!) * 3]!, positions[(base + i0!) * 3 + 1]!, positions[(base + i0!) * 3 + 2]!);
      const p1 = new Vector3(positions[(base + i1!) * 3]!, positions[(base + i1!) * 3 + 1]!, positions[(base + i1!) * 3 + 2]!);
      const p2 = new Vector3(positions[(base + i2!) * 3]!, positions[(base + i2!) * 3 + 1]!, positions[(base + i2!) * 3 + 2]!);
      const normal = new Vector3().crossVectors(p1.sub(p0), p2.sub(p0));
      if (normal.y * facing < 0) indices.push(base + i0!, base + i2!, base + i1!);
      else indices.push(base + i0!, base + i1!, base + i2!);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
};

/** Small 5-point Rolex coronet relief, extruded in plan so it catches light. */
const coronetGeometry = (): BufferGeometry => {
  const m = 0.001;
  const s = new Shape();
  s.moveTo(-1.15 * m, 0);
  s.lineTo(1.15 * m, 0);
  s.lineTo(1.15 * m, 0.32 * m);
  s.lineTo(1.02 * m, 1.24 * m);
  s.lineTo(0.9 * m, 1.3 * m);
  s.lineTo(0.72 * m, 0.58 * m);
  s.lineTo(0.6 * m, 1.38 * m);
  s.lineTo(0.46 * m, 1.42 * m);
  s.lineTo(0.3 * m, 0.62 * m);
  s.lineTo(0.12 * m, 1.62 * m);
  s.lineTo(0, 1.72 * m);
  s.lineTo(-0.12 * m, 1.62 * m);
  s.lineTo(-0.3 * m, 0.62 * m);
  s.lineTo(-0.46 * m, 1.42 * m);
  s.lineTo(-0.6 * m, 1.38 * m);
  s.lineTo(-0.72 * m, 0.58 * m);
  s.lineTo(-0.9 * m, 1.3 * m);
  s.lineTo(-1.02 * m, 1.24 * m);
  s.lineTo(-1.15 * m, 0.32 * m);
  s.closePath();
  const depth = 0.00013;
  const geometry = new ExtrudeGeometry(s, {
    depth,
    bevelEnabled: true,
    bevelSegments: 1,
    bevelSize: 0.00003,
    bevelThickness: 0.00003,
    curveSegments: 2,
  });
  geometry.computeVertexNormals();
  return geometry;
};

/* ------------------------------------------------------------------------- */
/* Build (runs once)                                                         */
/* ------------------------------------------------------------------------- */

interface ClaspGeometry {
  cover: BufferGeometry;
  inset: BufferGeometry;
  base: BufferGeometry;
  blade: BufferGeometry;
  buckle: BufferGeometry;
  innerPanel: BufferGeometry;
  innerSlide: BufferGeometry;
  bar: BufferGeometry;
  tab: BufferGeometry;
  coronet: BufferGeometry;
  hinge: BufferGeometry;
  rail: BufferGeometry;
  groove: BufferGeometry;
  coverOuterZ: number;
  barZ: number;
  tabZ: number;
  coronetZ: number;
  buckleOuterZ: number;
  innerZ: number;
}

interface BraceletBuild {
  spine: BufferGeometry;
  outerLink: BufferGeometry;
  centreLink: BufferGeometry;
  screwHead: BufferGeometry;
  screwSlot: BufferGeometry;
  endLinkCentre: BufferGeometry;
  endLinkOuterLeft: BufferGeometry;
  endLinkOuterRight: BufferGeometry;
  collar: BufferGeometry;
  outerMatrices: Matrix4[];
  centreMatrices: Matrix4[];
  screwMatrices: Matrix4[];
  slotMatrices: Matrix4[];
  clasp: ClaspGeometry;
  claspBendRadius: number;
  halfLength: number;
  sEnd: number;
  triangles: number;
}

const buildBracelet = (): BraceletBuild => {
  const curve = new CatmullRomCurve3(
    LOOP_YZ.map(([y, z]) => new Vector3(0, y, z)),
    false,
    "centripetal",
    0.5,
  );
  curve.arcLengthDivisions = 1600;
  curve.updateArcLengths();
  const halfLength = curve.getLength();

  const sEnd = halfLength - CLASP_HALF;
  const pitch = (sEnd - ENDLINK_LEN) / ROWS;
  const rowLength = pitch - ROW_GAP;

  /* ---- link rows -------------------------------------------------------- */
  const outerLink = cushionLink(OUTER_W, rowLength, 2 * LINK_HALF_T, 0.00092, 0.00013, 0.00013);
  const centreLink = cushionLink(CENTRE_W, rowLength, 2 * CENTRE_HALF_T, 0.00078, 0.00013, 0.0001);

  const outerMatrices: Matrix4[] = [];
  const centreMatrices: Matrix4[] = [];
  const screwMatrices: Matrix4[] = [];
  const slotMatrices: Matrix4[] = [];

  const outerOffset = CENTRE_W * 0.5 + PIECE_GAP + OUTER_W * 0.5;
  const basis = new Matrix4();
  const scale = new Vector3();
  const pos = new Vector3();
  const quat = new Quaternion();
  const tiltQuat = new Quaternion();
  const sideDir = new Vector3();

  for (let i = 0; i < ROWS; i++) {
    const s = ENDLINK_LEN + (i + 0.5) * pitch;
    const f = frameAt(curve, s, halfLength);
    // subtle alternating articulation so the rows never read as one welded band
    const tilt = (i % 2 === 0 ? 1 : -1) * ((0.8 * Math.PI) / 180);
    sideDir.crossVectors(f.t, f.n).normalize();
    basis.makeBasis(sideDir, f.t, f.n);
    quat.setFromRotationMatrix(basis);
    tiltQuat.setFromAxisAngle(AXIS_X, tilt);
    quat.multiply(tiltQuat);

    const taper = widthAt(s, sEnd) / W_CASE;
    const flank = W_CASE * 0.5 * taper;

    for (const side of [-1, 1]) {
      pos.copy(f.p).addScaledVector(sideDir, side * outerOffset * taper);
      scale.set(taper, 1, 1);
      outerMatrices.push(new Matrix4().compose(pos, quat, scale));

      // screw head: on the outer flank of the steel link, axis across the loop
      pos.copy(f.p).addScaledVector(sideDir, side * (flank + 0.00002));
      screwMatrices.push(new Matrix4().compose(pos, quat, ONE));

      const slotQuat = quat.clone().multiply(tiltQuat.setFromAxisAngle(AXIS_X, side * (Math.PI / 2)));
      pos.copy(f.p).addScaledVector(sideDir, side * (flank + 0.00014)).addScaledVector(f.n, 0.00002);
      slotMatrices.push(new Matrix4().compose(pos, slotQuat, ONE));
    }

    // the gold centre link sits 0.07 mm proud of the brushed steel outers
    pos.copy(f.p).addScaledVector(f.n, 0.00007);
    scale.set(taper, 1, 1);
    centreMatrices.push(new Matrix4().compose(pos, quat, scale));
  }

  const screwHead = new CylinderGeometry(0.0005, 0.0005, 0.00024, 10, 1);
  screwHead.rotateZ(Math.PI / 2);
  screwHead.computeVertexNormals();
  const screwSlot = new RoundedBoxGeometry(0.00004, 0.00062, 0.00014, 1, 0.00003);

  /* ---- continuous mid-body ---------------------------------------------- */
  const spine = buildSpine(curve, halfLength, sEnd);

  /* ---- solid end link --------------------------------------------------- */
  const rear = frameAt(curve, ENDLINK_LEN, halfLength);
  const rt = rear.p.clone().addScaledVector(rear.n, ENDLINK_HALF_T);
  const rb = rear.p.clone().addScaledVector(rear.n, -ENDLINK_HALF_T);
  const n2 = new Vector2(rear.n.y, rear.n.z).normalize();
  const ft = new Vector2(ENDLINK_FRONT_Y, -0.00055);
  const fb = new Vector2(ENDLINK_FRONT_Y, -0.0064);
  const rt2 = new Vector2(rt.y, rt.z);
  const rb2 = new Vector2(rb.y, rb.z);

  const profile: Vector2[] = [];
  const TOP_STEPS = 16;
  for (let i = 0; i <= TOP_STEPS; i++) {
    const t = i / TOP_STEPS;
    const e = t * t * (3 - 2 * t);
    const point = new Vector2().lerpVectors(ft, rt2, e);
    // raised protective shoulder near the case, scooped waist before the row
    const shoulder = 0.00034 * Math.exp(-(((t - 0.2) / 0.16) ** 2));
    const scoop = 0.0004 * Math.exp(-(((t - 0.74) / 0.17) ** 2));
    profile.push(point.addScaledVector(n2, shoulder - scoop));
  }
  profile.push(rb2.clone());
  const BOTTOM_STEPS = 12;
  for (let i = 1; i <= BOTTOM_STEPS; i++) {
    const t = i / BOTTOM_STEPS;
    const e = t * t * (3 - 2 * t);
    const point = new Vector2().lerpVectors(rb2, fb, e);
    // wrist-side relief
    profile.push(point.addScaledVector(n2, -0.00024 * Math.sin(Math.PI * t)));
  }

  const endLinkCentre = sideProfile(profile, CENTRE_W, 0);
  endLinkCentre.clearGroups();
  const endLinkOuterRight = sideProfile(profile, ENDLINK_OUTER_W, ENDLINK_OUTER_OFFSET);
  const endLinkOuterLeft = sideProfile(profile, ENDLINK_OUTER_W, -ENDLINK_OUTER_OFFSET);

  /* ---- polished case collar (fills the lug gap) ------------------------- */
  const collarRear = 0.0209;
  const collarHalfW = 0.01093;
  const collarFrontR = CASE_R + 0.00012;
  const collarShape = new Shape();
  {
    const yAt = (x: number): number => Math.sqrt(Math.max(collarFrontR * collarFrontR - x * x, 1e-8));
    collarShape.moveTo(-collarHalfW, collarRear);
    collarShape.lineTo(collarHalfW, collarRear);
    collarShape.lineTo(collarHalfW, yAt(collarHalfW));
    const a0 = Math.atan2(yAt(collarHalfW), collarHalfW);
    collarShape.absarc(0, 0, collarFrontR, a0, Math.PI - a0, false);
    collarShape.lineTo(-collarHalfW, collarRear);
    collarShape.closePath();
  }
  const collarDepth = 0.0059;
  const collar = new ExtrudeGeometry(collarShape, {
    depth: Math.max(1e-5, collarDepth - 0.0004),
    bevelEnabled: true,
    bevelSegments: 2,
    bevelSize: 0.0001,
    bevelThickness: 0.0002,
    curveSegments: 24,
  });
  collar.translate(0, 0, -0.0062);
  collar.computeVertexNormals();
  collar.clearGroups();

  /* ---- clasp bend radius: match the loop's outer surface ----------------- */
  const fJ = frameAt(curve, sEnd, halfLength);
  const fB = frameAt(curve, halfLength, halfLength);
  const outerJ = fJ.p.clone().addScaledVector(fJ.n, HALF_T);
  const outerB = fB.p.clone().addScaledVector(fB.n, HALF_T);
  const sagY = Math.abs(outerJ.y);
  const sagZ = Math.abs(outerJ.z - outerB.z);
  const claspBendRadius = Math.max(0.02, (sagY * sagY + sagZ * sagZ) / (2 * Math.max(sagZ, 1e-5)));

  /* ---- Oysterlock clasp ------------------------------------------------- */
  const coverOuterZ = HALF_T + 0.00012;
  const insetOuterZ = coverOuterZ + 0.0003;
  const coverTh = 0.001;
  const cover = bentPlate(CLASP_W, coverTh, 0.0005, -CLASP_HALF, 0.0088, coverOuterZ, claspBendRadius);
  const inset = bentPlate(0.0142, 0.00035, 0.00022, -0.0119, 0.0079, insetOuterZ, claspBendRadius);
  const base = bentPlate(0.0168, 0.00125, 0.0005, -CLASP_HALF, CLASP_HALF, -0.000055, claspBendRadius);
  const blade = bentPlate(0.0148, 0.0005, 0.00022, 0.0, 0.0086, 0.000445, claspBendRadius);
  const buckleOuterZ = 0.001045;
  const buckle = bentPlate(0.0166, 0.0011, 0.00045, 0.0088, CLASP_HALF, buckleOuterZ, claspBendRadius);
  const barZ = insetOuterZ + 0.00018;
  const tabZ = barZ + 0.00013;
  const coronetZ = tabZ + 0.00014;
  // inner (wrist-facing) side of the closed clasp: a brushed plate with the
  // Glidelock slide channel, so the folded clasp reads from both sides
  const innerZ = -0.001125;
  const innerPanel = bentPlate(0.0142, 0.0003, 0.0004, -0.011, 0.011, innerZ, claspBendRadius);
  const innerSlide = bentPlate(0.0062, 0.00022, 0.0003, -0.0095, 0.0095, innerZ - 0.00032, claspBendRadius);
  const bar: BufferGeometry = new RoundedBoxGeometry(0.0116, 0.0016, 0.0004, 1, 0.00016);
  const tab: BufferGeometry = new RoundedBoxGeometry(0.0052, 0.003, 0.00034, 1, 0.00013);
  const coronet: BufferGeometry = coronetGeometry();
  const hinge: BufferGeometry = new CylinderGeometry(0.00045, 0.00045, 0.0104, 10, 1);
  hinge.rotateZ(Math.PI / 2);
  hinge.computeVertexNormals();
  const rail: BufferGeometry = new RoundedBoxGeometry(0.0005, 0.0042, 0.00028, 1, 0.00009);
  const groove: BufferGeometry = new RoundedBoxGeometry(0.0125, 0.00022, 0.00026, 1, 0.00006);

  const clasp: ClaspGeometry = {
    cover,
    inset,
    base,
    blade,
    buckle,
    innerPanel,
    innerSlide,
    bar,
    tab,
    coronet,
    hinge,
    rail,
    groove,
    coverOuterZ,
    barZ,
    tabZ,
    coronetZ,
    buckleOuterZ,
    innerZ,
  };

  const linkPieces = 2 * (ROWS * 2 * countTriangles(outerLink) + ROWS * countTriangles(centreLink));
  const hardware = 2 * (ROWS * 2 * (countTriangles(screwHead) + countTriangles(screwSlot)));
  const endLinks =
    (countTriangles(endLinkCentre) + countTriangles(endLinkOuterLeft) + countTriangles(endLinkOuterRight)) * 2;
  const collars = countTriangles(collar) * 2;
  const spines = countTriangles(spine) * 2;
  const claspTris =
    countTriangles(cover) +
    countTriangles(inset) +
    countTriangles(base) +
    countTriangles(blade) +
    countTriangles(buckle) +
    countTriangles(innerPanel) +
    countTriangles(innerSlide) +
    countTriangles(bar) +
    countTriangles(tab) +
    countTriangles(coronet) +
    countTriangles(hinge) * 2 +
    countTriangles(rail) * 2 +
    countTriangles(groove) * 6;

  return {
    spine,
    outerLink,
    centreLink,
    screwHead,
    screwSlot,
    endLinkCentre,
    endLinkOuterLeft,
    endLinkOuterRight,
    collar,
    outerMatrices,
    centreMatrices,
    screwMatrices,
    slotMatrices,
    clasp,
    claspBendRadius,
    halfLength,
    sEnd,
    triangles: linkPieces + hardware + endLinks + collars + spines + claspTris,
  };
};

/* ------------------------------------------------------------------------- */
/* Instanced links                                                           */
/* ------------------------------------------------------------------------- */

interface InstancedPart {
  mesh: InstancedMesh;
}

const makeInstanced = (
  geometry: BufferGeometry,
  material: Material | Material[],
  matrices: Matrix4[],
): InstancedPart => {
  const mesh = new InstancedMesh(geometry, material, Math.max(1, matrices.length));
  for (let i = 0; i < matrices.length; i++) mesh.setMatrixAt(i, matrices[i]!);
  mesh.instanceMatrix.needsUpdate = true;
  mesh.count = matrices.length;
  mesh.frustumCulled = false;
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  mesh.computeBoundingSphere();
  return { mesh };
};

/* ------------------------------------------------------------------------- */
/* Half of the bracelet (rendered twice, mirrored)                           */
/* ------------------------------------------------------------------------- */

interface HalfProps {
  build: BraceletBuild;
  materials: WatchMaterials;
  suffix: string;
}

function HalfLinks({ build, materials, suffix }: HalfProps): JSX.Element {
  const parts = useMemo(() => {
    const outer = makeInstanced(build.outerLink, [materials.steelBrushed, materials.steelPolished], build.outerMatrices);
    // the gold centre's crown is slightly brushed so it reads as warm 18ct gold
    // under this dark studio environment instead of mirroring it as black; its
    // chamfered rim stays fully polished
    const centre = makeInstanced(build.centreLink, [materials.goldBrushed, materials.goldPolished], build.centreMatrices);
    const screws = makeInstanced(build.screwHead, materials.screwSteel, build.screwMatrices);
    const slots = makeInstanced(build.screwSlot, materials.blackPolished, build.slotMatrices);
    return [outer, centre, screws, slots];
  }, [build, materials]);
  useEffect(() => () => parts.forEach((p) => p.mesh.dispose()), [parts]);

  return (
    <group userData={{ componentId: `bracelet-links${suffix}` }}>
      <mesh geometry={build.spine} material={materials.steelBrushed} castShadow={false} receiveShadow={false} />
      {parts.map((part, i) => (
        <primitive key={i} object={part.mesh} />
      ))}
    </group>
  );
}

/* ------------------------------------------------------------------------- */
/* Solid end links                                                           */
/* ------------------------------------------------------------------------- */

interface EndLinkProps {
  build: BraceletBuild;
  materials: WatchMaterials;
  suffix: string;
}

function EndLinks({ build, materials, suffix }: EndLinkProps): JSX.Element {
  return (
    <group userData={{ componentId: `bracelet-endlinks${suffix}` }}>
      <group name="bracelet-endlink">
        <mesh geometry={build.endLinkCentre} material={[materials.goldPolished, materials.goldBrushed]} castShadow={false} receiveShadow={false} />
        <mesh
          geometry={build.endLinkOuterLeft}
          material={[materials.steelPolished, materials.steelBrushed]}
          castShadow={false}
          receiveShadow={false}
        />
        <mesh
          geometry={build.endLinkOuterRight}
          material={[materials.steelPolished, materials.steelBrushed]}
          castShadow={false}
          receiveShadow={false}
        />
        <mesh geometry={build.collar} material={materials.steelPolished} castShadow={false} receiveShadow={false} />
      </group>
    </group>
  );
}

/* ------------------------------------------------------------------------- */
/* Oysterlock clasp                                                          */
/* ------------------------------------------------------------------------- */

interface ClaspProps {
  build: BraceletBuild;
  materials: WatchMaterials;
}

function Clasp({ build, materials }: ClaspProps): JSX.Element {
  const g = build.clasp;
  const bendR = build.claspBendRadius;
  const railX = CLASP_W * 0.5 - 0.0009;

  /** Place a small rigid detail on the bent clasp surface. */
  const onSurface = (
    x: number,
    y: number,
    z: number,
  ): { position: [number, number, number]; rotation: [number, number, number] } => {
    const phi = y / bendR;
    return {
      position: [x, bendR * Math.sin(phi), z - bendR * (1 - Math.cos(phi))],
      rotation: [-phi, 0, 0],
    };
  };

  const bar = onSurface(0, 0.0074, g.barZ);
  const tab = onSurface(0, 0.0074, g.tabZ);
  const coronet = onSurface(0, 0.00654, g.coronetZ);
  const railL = onSurface(-railX, -0.0112, g.coverOuterZ + 0.00012);
  const railR = onSurface(railX, -0.0112, g.coverOuterZ + 0.00012);
  const foldGroove = onSurface(0, -0.01245, g.coverOuterZ + 0.00002);
  const coverGroove = onSurface(0, 0.005, g.coverOuterZ + 0.00002);
  const seamGroove = onSurface(0, 0.01245, g.buckleOuterZ + 0.00001);

  return (
    <group userData={{ componentId: "clasp" }} name="claspAssembly" position={[0, 0, BACK_Z]} rotation={[Math.PI, 0, 0]}>
      {/* broad outer cover: polished frame with a brushed inset plate */}
      <mesh geometry={g.cover} material={materials.steelPolished} castShadow={false} receiveShadow={false} />
      <mesh geometry={g.inset} material={materials.steelBrushed} castShadow={false} receiveShadow={false} />
      {/* Glidelock adjustment hint: two slide rails at the hinge end */}
      <mesh geometry={g.rail} material={materials.steelPolished} {...railL} castShadow={false} receiveShadow={false} />
      <mesh geometry={g.rail} material={materials.steelPolished} {...railR} castShadow={false} receiveShadow={false} />
      {/* raised safety bar + crown-lock tab + embossed coronet */}
      <mesh geometry={g.bar} material={materials.steelPolished} {...bar} castShadow={false} receiveShadow={false} />
      <mesh geometry={g.tab} material={materials.steelPolished} {...tab} castShadow={false} receiveShadow={false} />
      <mesh geometry={g.coronet} material={materials.goldPolished} {...coronet} castShadow={false} receiveShadow={false} />
      {/* folded buckle lip, folding blade and clasp body */}
      <mesh geometry={g.buckle} material={materials.steelBrushed} castShadow={false} receiveShadow={false} />
      <mesh geometry={g.blade} material={materials.steelPolished} castShadow={false} receiveShadow={false} />
      <mesh geometry={g.base} material={materials.steelBrushed} castShadow={false} receiveShadow={false} />
      {/* wrist-facing side: brushed inner plate + Glidelock slide channel */}
      <mesh geometry={g.innerPanel} material={materials.steelBrushed} castShadow={false} receiveShadow={false} />
      <mesh geometry={g.innerSlide} material={materials.steelPolished} castShadow={false} receiveShadow={false} />
      {[-0.0062, 0.0062].map((y, i) => {
        const q = onSurface(0, y, g.innerZ - 0.00036);
        return <mesh key={`ig${i}`} geometry={g.groove} material={materials.blackPolished} {...q} castShadow={false} receiveShadow={false} />;
      })}
      {[0.0096, 0.0108, 0.012].map((y, i) => {
        const p = onSurface(0, y, g.buckleOuterZ + 0.00002);
        return <mesh key={i} geometry={g.groove} material={materials.blackPolished} {...p} castShadow={false} receiveShadow={false} />;
      })}
      {/* hinge knuckles at both ends of the folding cover */}
      <mesh geometry={g.hinge} material={materials.steelPolished} position={[0, -0.01305, 0.0006]} castShadow={false} receiveShadow={false} />
      <mesh geometry={g.hinge} material={materials.steelPolished} position={[0, 0.01305, 0.0006]} castShadow={false} receiveShadow={false} />
      {/* dark fold lines that read as the clasp's articulation seams */}
      <mesh geometry={g.groove} material={materials.blackPolished} {...foldGroove} scale={[1, 1, 0.7]} castShadow={false} receiveShadow={false} />
      <mesh geometry={g.groove} material={materials.blackPolished} {...coverGroove} scale={[0.9, 1, 0.7]} castShadow={false} receiveShadow={false} />
      <mesh geometry={g.groove} material={materials.blackPolished} {...seamGroove} scale={[0.82, 1, 0.7]} castShadow={false} receiveShadow={false} />
    </group>
  );
}

/* ------------------------------------------------------------------------- */
/* Bracelet                                                                  */
/* ------------------------------------------------------------------------- */

export interface BraceletProps {
  materials: WatchMaterials;
}

export function Bracelet({ materials }: BraceletProps): JSX.Element {
  const build = useMemo(() => buildBracelet(), []);
  useEffect(
    () => () => {
      const groups: BufferGeometry[] = [
        build.spine,
        build.outerLink,
        build.centreLink,
        build.screwHead,
        build.screwSlot,
        build.endLinkCentre,
        build.endLinkOuterLeft,
        build.endLinkOuterRight,
        build.collar,
        build.clasp.cover,
        build.clasp.inset,
        build.clasp.base,
        build.clasp.blade,
        build.clasp.buckle,
        build.clasp.innerPanel,
        build.clasp.innerSlide,
        build.clasp.bar,
        build.clasp.tab,
        build.clasp.coronet,
        build.clasp.hinge,
        build.clasp.rail,
        build.clasp.groove,
      ];
      for (const geometry of groups) geometry.dispose();
    },
    [build],
  );

  const topPivot = useRef<Group>(null);
  const bottomPivot = useRef<Group>(null);
  const scratch = useMemo(
    () => ({
      spread: new Quaternion(),
      flip: new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), Math.PI),
    }),
    [],
  );

  useFrame(() => {
    const top = topPivot.current;
    const bottom = bottomPivot.current;
    if (!top && !bottom) return;
    const ease = smoothstep(frame.assembly.spread);
    const angle = ease * MAX_SPREAD;
    if (top) top.quaternion.setFromAxisAngle(AXIS_Y, angle);
    if (bottom) {
      scratch.spread.setFromAxisAngle(AXIS_Y, -angle);
      bottom.quaternion.copy(scratch.spread).multiply(scratch.flip);
    }
  }, -40);

  return (
    <group name="braceletAssembly" userData={{ componentId: "bracelet" }}>
      {/* 12 o'clock half — hinges outward about +Y through the lug attachment.
          The Oysterlock clasp travels with this half: at the rear explosion
          (p 0.52) it swings to the camera side of the frame, clear of the
          displaced caseback, so the closed clasp stays readable. */}
      <group ref={topPivot} name="bracelet-half-12" position={[0, ATT_Y, ATT_Z]}>
        <group position={[0, -ATT_Y, -ATT_Z]}>
          <HalfLinks build={build} materials={materials} suffix="" />
          <EndLinks build={build} materials={materials} suffix="" />
          <Clasp build={build} materials={materials} />
        </group>
      </group>

      {/* 6 o'clock half — the exact mirrored copy, hinged about -Y */}
      <group ref={bottomPivot} name="bracelet-half-06" position={[0, -ATT_Y, ATT_Z]} rotation={[0, 0, Math.PI]}>
        <group position={[0, -ATT_Y, -ATT_Z]}>
          <HalfLinks build={build} materials={materials} suffix="-06" />
          <EndLinks build={build} materials={materials} suffix="-06" />
        </group>
      </group>
    </group>
  );
}

/* ------------------------------------------------------------------------- */
/* Reference for QA / future maintenance                                     */
/* ------------------------------------------------------------------------- */

export const BRACELET_STATS = {
  rowsPerHalf: ROWS,
  maxSpreadDeg: 78,
  linkPitchMm: 3.619,
  halfLoopLengthMm: 68.466,
  trianglesEstimate: 40500,
} as const;
