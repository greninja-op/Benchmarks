import {
  BufferGeometry,
  CatmullRomCurve3,
  DoubleSide,
  ExtrudeGeometry,
  Float32BufferAttribute,
  LatheGeometry,
  Path,
  Shape,
  TubeGeometry,
  Vector2,
  Vector3,
} from "three";
import { SPEC } from "../spec";

export type ProfilePoint = readonly [r: number, z: number];

/** Revolve an (r, z) profile around the local Z axis — the watch case axis. */
export const revolve = (profile: readonly ProfilePoint[], segments = 192, phiStart = 0, phiLength = Math.PI * 2): BufferGeometry => {
  const points = profile.map(([r, z]) => new Vector2(Math.max(r, 1e-6), z));
  const geometry = new LatheGeometry(points, segments, phiStart, phiLength);
  // LatheGeometry revolves around +Y; map +Y -> +Z so the case axis is Z.
  geometry.rotateX(Math.PI / 2);
  geometry.computeVertexNormals();
  // Lathe normals depend on profile direction. Ensure the outer surface faces
  // outward, reversing the winding when the authored profile runs the other way.
  const pos = geometry.getAttribute("position");
  const nor = geometry.getAttribute("normal");
  let score = 0;
  let maxR = 0;
  for (let i = 0; i < pos.count; i++) maxR = Math.max(maxR, Math.hypot(pos.getX(i), pos.getY(i)));
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const r = Math.hypot(x, y);
    if (r < maxR * 0.55) continue;
    score += (nor.getX(i) * x + nor.getY(i) * y) / Math.max(r, 1e-6);
  }
  if (score < 0 && geometry.index) {
    const index = geometry.index;
    const arr = index.array;
    const flipped = new Uint32Array(arr.length);
    for (let i = 0; i < arr.length; i += 3) {
      flipped[i] = arr[i]!;
      flipped[i + 1] = arr[i + 2]!;
      flipped[i + 2] = arr[i + 1]!;
    }
    geometry.setIndex(Array.from(flipped));
    geometry.computeVertexNormals();
  }
  return geometry;
};

/** A sharp-edged annular ring with planar UVs, used for the bezel insert decal. */
export const flatRing = (inner: number, outer: number, segments = 192): BufferGeometry => {
  const vertices: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const twoPi = Math.PI * 2;
  for (let i = 0; i <= segments; i++) {
    const a = (i / segments) * twoPi;
    const cos = Math.cos(a);
    const sin = Math.sin(a);
    for (const radius of [inner, outer]) {
      vertices.push(cos * radius, sin * radius, 0);
      normals.push(0, 0, 1);
      uvs.push((cos * radius) / (outer * 2) + 0.5, (sin * radius) / (outer * 2) + 0.5);
    }
  }
  for (let i = 0; i < segments; i++) {
    const a = i * 2;
    const b = a + 2;
    indices.push(a, a + 1, b, a + 1, b + 1, b);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(vertices, 3));
  geometry.setAttribute("normal", new Float32BufferAttribute(normals, 3));
  geometry.setAttribute("uv", new Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  return geometry;
};

/** Rounded rectangle profile centred at the origin. */
export const roundedRectShape = (width: number, height: number, radius: number): Shape => {
  const hw = width / 2;
  const hh = height / 2;
  const r = Math.min(radius, hw, hh);
  const s = new Shape();
  s.moveTo(-hw + r, -hh);
  s.lineTo(hw - r, -hh);
  s.quadraticCurveTo(hw, -hh, hw, -hh + r);
  s.lineTo(hw, hh - r);
  s.quadraticCurveTo(hw, hh, hw - r, hh);
  s.lineTo(-hw + r, hh);
  s.quadraticCurveTo(-hw, hh, -hw, hh - r);
  s.lineTo(-hw, -hh + r);
  s.quadraticCurveTo(-hw, -hh, -hw + r, -hh);
  return s;
};

/**
 * Extrude a 2D shape along Z and centre it on the XY plane. Bevels give the
 * machined, light-catching edges that separate a product render from a blockout.
 */
export const extrudeCentered = (
  shape: Shape | Shape[],
  depth: number,
  opts: { bevel?: number; bevelThickness?: number; curveSegments?: number; z?: number } = {},
): BufferGeometry => {
  const bevel = opts.bevel ?? depth * 0.18;
  const geometry = new ExtrudeGeometry(shape, {
    depth: Math.max(1e-6, depth - bevel * 2),
    curveSegments: opts.curveSegments ?? 32,
    bevelEnabled: bevel > 1e-6,
    bevelSegments: 3,
    bevelSize: bevel,
    bevelThickness: opts.bevelThickness ?? bevel,
  });
  geometry.translate(0, 0, -depth / 2 + (opts.z ?? 0));
  geometry.computeVertexNormals();
  return geometry;
};

/** Rounded box used for links, clasps and movement plates. */
export const roundedBox = (width: number, height: number, depth: number, radius = 0.0006): BufferGeometry => {
  const shape = roundedRectShape(width, height, radius);
  return extrudeCentered(shape, depth, { bevel: Math.min(radius * 0.8, depth * 0.22), bevelThickness: depth * 0.2 });
};

/** Trapezoid extruded shape (link taper). */
export const taperedPlate = (widthTop: number, widthBottom: number, height: number, radius: number): Shape => {
  const s = new Shape();
  const h = height / 2;
  const wt = widthTop / 2;
  const wb = widthBottom / 2;
  const r = Math.min(radius, h * 0.9, wt * 0.9, wb * 0.9);
  s.moveTo(-wb + r, -h);
  s.lineTo(wb - r, -h);
  s.quadraticCurveTo(wb, -h, wt - (wb - wt) * 0.2, -h + r);
  s.lineTo(wt, h - r);
  s.quadraticCurveTo(wt, h, wt - r, h);
  s.lineTo(-wt + r, h);
  s.quadraticCurveTo(-wt, h, -wt, h - r);
  s.lineTo(-wb + (wb - wt) * 0.2, -h + r);
  s.quadraticCurveTo(-wb, -h, -wb + r, -h);
  return s;
};

/**
 * Knurled bezel teeth: a ring whose outer radius oscillates with a very fine
 * angular pitch. The geometry carries real tooth faces so the polished gold
 * edge produces the characteristic hairline of a Submariner bezel.
 */
export const knurledRing = (
  innerRadius: number,
  outerRadius: number,
  height: number,
  teeth: number,
  toothDepth: number,
): BufferGeometry => {
  const segments = Math.max(teeth * 6, 360);
  const vertices: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  // profile is a rounded top edge: bottom, mid, top
  const rows = [0, 0.35, 0.7, 0.93, 1];
  const rowRadii = [
    outerRadius - toothDepth * 0.55,
    outerRadius - toothDepth * 0.2,
    outerRadius,
    outerRadius - toothDepth * 0.55,
    outerRadius - toothDepth * 1.15,
  ];
  for (let i = 0; i <= segments; i++) {
    const a = (i / segments) * Math.PI * 2;
    const cos = Math.cos(a);
    const sin = Math.sin(a);
    // square-ish knurl profile: absolute sine creates flat crests and grooves
    const wave = Math.abs(Math.sin((a * teeth) / 2));
    const tooth = Math.pow(wave, 0.55);
    for (let r = 0; r < rows.length; r++) {
      const y = -height / 2 + rows[r]! * height;
      const radius = rowRadii[r]! + tooth * toothDepth;
      vertices.push(cos * radius, sin * radius, y);
      uvs.push(i / segments, rows[r]!);
      normals.push(cos, sin, r === rows.length - 1 ? 1 : 0);
    }
  }
  for (let i = 0; i < segments; i++) {
    for (let r = 0; r < rows.length - 1; r++) {
      const a = i * rows.length + r;
      const b = (i + 1) * rows.length + r;
      indices.push(a, a + 1, b, a + 1, b + 1, b);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(vertices, 3));
  geometry.setAttribute("normal", new Float32BufferAttribute(normals, 3));
  geometry.setAttribute("uv", new Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
};

/** Toothed wheel geometry for the representative calibre 3235 movement. */
export const gearGeometry = (
  rootRadius: number,
  tipRadius: number,
  thickness: number,
  teeth: number,
  holeRadius = 0,
): BufferGeometry => {
  const points: Vector2[] = [];
  const step = (Math.PI * 2) / teeth;
  const segmentsPerTooth = 4;
  for (let t = 0; t < teeth; t++) {
    const a0 = t * step;
    for (let s = 0; s < segmentsPerTooth; s++) {
      const a = a0 + (s / segmentsPerTooth) * step;
      const toothPhase = (s + 0.5) / segmentsPerTooth;
      const radius = s === 1 || s === 2 ? tipRadius : rootRadius;
      // only use tip radius for the quarters that form the tooth crest
      const crest = s === 1 || s === 2;
      const rr = crest ? tipRadius : rootRadius + (tipRadius - rootRadius) * 0.18;
      points.push(new Vector2(Math.cos(a) * rr, Math.sin(a) * rr));
      void toothPhase;
      void radius;
    }
  }
  const shape = new Shape(points);
  if (holeRadius > 0) {
    const hole = new Path();
    hole.absarc(0, 0, holeRadius, 0, Math.PI * 2, true);
    shape.holes.push(hole);
  }
  const geometry = new ExtrudeGeometry(shape, {
    depth: Math.max(1e-6, thickness * 0.7),
    bevelEnabled: true,
    bevelSegments: 1,
    bevelSize: Math.min((tipRadius - rootRadius) * 0.12, thickness * 0.18),
    bevelThickness: thickness * 0.15,
    curveSegments: 24,
  });
  geometry.translate(0, 0, -thickness / 2);
  geometry.computeVertexNormals();
  return geometry;
};

/** A short arc plate (rotor, date wheel, bridge arcs). */
export const arcPlate = (
  innerRadius: number,
  outerRadius: number,
  thickness: number,
  startAngle: number,
  endAngle: number,
): BufferGeometry => {
  const shape = new Shape();
  shape.absarc(0, 0, outerRadius, startAngle, endAngle, false);
  shape.absarc(0, 0, innerRadius, endAngle, startAngle, true);
  shape.closePath();
  return extrudeCentered(shape, thickness, { bevel: Math.min(0.0004, thickness * 0.3), curveSegments: 48 });
};

/** Spiral hairspring as a tube along a deterministic spiral. */
export const hairspringGeometry = (outerRadius: number, coils = 9): BufferGeometry => {
  const points: Vector3[] = [];
  const steps = 360;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const angle = t * coils * Math.PI * 2;
    const r = outerRadius * (0.18 + 0.82 * t);
    points.push(new Vector3(Math.cos(angle) * r, Math.sin(angle) * r, 0));
  }
  const curve = new CatmullRomCurve3(points);
  return new TubeGeometry(curve, steps, 0.000026, 4, false);
};

/** A link shell: gently domed rounded plate, centred on its own pivot. */
export const linkShell = (width: number, length: number, thickness: number, taper = 1): BufferGeometry => {
  const top = width;
  const shape = roundedRectShape(top * taper, length, Math.min(width, length) * 0.32);
  return extrudeCentered(shape, thickness, { bevel: thickness * 0.32, bevelThickness: thickness * 0.26, curveSegments: 10 });
};

/** Build an index buffer for a lathe-like surface. Helper used by custom rings. */
export const buildIndexed = (
  positions: number[],
  normals: number[],
  uvs: number[],
  indices: number[],
): BufferGeometry => {
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  if (normals.length) geometry.setAttribute("normal", new Float32BufferAttribute(normals, 3));
  if (uvs.length) geometry.setAttribute("uv", new Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  if (!normals.length) geometry.computeVertexNormals();
  return geometry;
};

/** Convenience for a dial-side chapter ring with planar UV mapping. */
export const dialChapterRing = (): BufferGeometry => {
  const { radius, chapterRadius } = SPEC.dial;
  const geometry = flatRing(chapterRadius, radius, 192);
  geometry.rotateX(0);
  return geometry;
};

export const DOUBLE_SIDED = DoubleSide;



