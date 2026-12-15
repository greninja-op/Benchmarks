/**
 * PROJECT SUBMARINER — Oyster bracelet, solid end links and Oysterlock clasp.
 *
 * Procedural, dependency-free (three only) jewellery-grade geometry for the
 * Rolex Submariner Date 126613LB two-tone (Yellow Rolesor) bracelet.
 *
 * Conventions (watch local, metres):
 *   origin  watch centre
 *   +Z      dial / front
 *   +X      3 o'clock / crown
 *   +Y      12 o'clock
 *
 * Layout:
 *   • 9 three-piece rows per arm (18 total), each row = brushed Oystersteel
 *     outer links with polished chamfers + a domed polished yellow gold centre
 *     link. Rows are instanced and follow a smooth, progressively backward
 *     bending arm path (integrated tangent angle so instancing is exact on arc
 *     length: pitch 9.6 mm on the curve ≈ 8.3 mm in projected Y).
 *   • Sculpted solid end links at 12 and 6 (paneled steel shoulders + domed
 *     gold centre insert + side caps), seated between the lugs.
 *   • Oysterlock folding clasp at the 6 o'clock tip: layered brushed/polished
 *     steel body & fold-over cover, raised polished gold centre plaque with a
 *     relief Rolex crown, hinge barrels with gold pin caps, safety-latch bar
 *     and a fold-over lip. The clasp folds over and encloses the last two rows
 *     of the 6 o'clock arm exactly like the real Oysterlock.
 *   • Instanced slotted pin/screw heads on every outer link side face and on
 *     the end-link cheeks.
 *
 * Budget (see createBracelet return): 11 colour-pass draw calls (9 meshes;
 * instanced rows) and ~119k triangles for the whole module.
 * No React, no external assets, no textures. Materials are supplied by the
 * caller via BraceletPalette and are shared, never cloned or disposed here.
 */

import * as THREE from 'three';

export interface BraceletPalette {
  steel: THREE.Material;
  polishedSteel: THREE.Material;
  gold: THREE.Material;
  polishedGold: THREE.Material;
}

export interface BraceletBuild {
  group: THREE.Group;
  anchors: Record<string, THREE.Vector3>;
  rowCount: number;
  bounds: { min: [number, number, number]; max: [number, number, number] };
  triangleEstimate: number;
}

/* ════════════════════════════════════════════════════════════════════════
 *  DIMENSIONS
 * ════════════════════════════════════════════════════════════════════════ */

const DEG = Math.PI / 180;

const ROWS_PER_ARM = 9;
/** Arc pitch of the rows along the arm curve (metres). */
const PITCH = 0.0096;
/** Seam between consecutive link rows. */
const LINK_GAP = 0.0006;
const LINK_LENGTH = PITCH - LINK_GAP; // 9.00 mm
const ROW_HALF = LINK_LENGTH / 2;

const CENTER_HALF_W = 0.00335; // gold centre link: 6.70 mm
const OUTER_HALF_W = 0.003225; // steel outer link: 6.45 mm
const X_GAP = 0.0003; // dark seam between centre and outer links
const OUTER_CENTER_X = CENTER_HALF_W + X_GAP + OUTER_HALF_W; // 6.875 mm
const HALF_WIDTH = OUTER_CENTER_X + OUTER_HALF_W; // 10.10 mm → 20.2 mm across X

/** Gold centre links stand a hair proud of the steel outers. */
const CENTER_NORMAL_OFFSET = 0.00008;

/* Arm curve: integrated "bending angle" curve in the YZ plane. Each arm runs
 * from the end-link shoulder (s = 0) to the extreme tip of the 9th row
 * (s = ARM_LENGTH). Tangent angle θ is measured from +Y towards −Z. */
const ARM_START_Y = 0.0368;
const ARM_START_Z = -0.0005;
const ARM_THETA_START = 6 * DEG;
const ARM_THETA_END = 56 * DEG;
const ARM_CURVE_POW = 1.4;
const ARM_LENGTH = ROWS_PER_ARM * PITCH; // 0.0864

/* Solid end links (both 12 and 6, mirrored). The link rows stay 20.2 mm wide;
 * the end-link shoulders flare out to 22.4 mm so they nearly meet the lug
 * inner faces (exterior lugs at x ≈ ±0.0115) with a hairline seam. */
const ENDLINK_Y = 0.0305; // centre along Y → spans y 0.0247 … 0.0363
const ENDLINK_Z = 0.00035; // centre of the end-link slab in Z (front face +2.91 mm)
const ENDLINK_HALF_WIDTH = 0.0112;
const ENDLINK_SHOULDER_HALF_W = 0.003775; // 7.55 mm wide shoulders
const ENDLINK_SHOULDER_CENTER_X = CENTER_HALF_W + X_GAP + ENDLINK_SHOULDER_HALF_W; // 7.425 mm
const ENDLINK_SHOULDER_HALF_LEN = 0.0053;
const ENDLINK_GOLD_HALF_LEN = 0.0058;

/* Clasp (6 o'clock tip, folded over rows 7 & 8). */
const CLASP_S0 = 0.0669; // arc position where the clasp shell begins (in the row-6/7 seam)
const CLASP_PATH_LEN = ARM_LENGTH - CLASP_S0; // 0.0195 along the arm
const CLASP_EXT = 0.0098; // straight extension beyond the arm tip along its tangent
const CLASP_LEN = CLASP_PATH_LEN + CLASP_EXT; // 0.0293 overall
const CLASP_BODY_Y0 = 0.00035;
const CLASP_BODY_Y1 = 0.0286;

const EMBLEM_U = 0.0129; // arc position of the crown emblem on the clasp cover
const HINGE_U = 0.00222;
const HINGE_Z = 0.00272;

/* ════════════════════════════════════════════════════════════════════════
 *  SMALL MATH HELPERS
 * ════════════════════════════════════════════════════════════════════════ */

const AXIS_X = new THREE.Vector3(1, 0, 0);
const AXIS_Z = new THREE.Vector3(0, 0, 1);
const ONE = new THREE.Vector3(1, 1, 1);
const _vec = new THREE.Vector3();
const _quatA = new THREE.Quaternion();
const _quatB = new THREE.Quaternion();

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function smooth01(v: number): number {
  const t = clamp01(v);
  return t * t * (3 - 2 * t);
}

/** Deterministic hash → [0, 1) for repeatable slot rotations etc. */
function hash01(n: number): number {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

/* ════════════════════════════════════════════════════════════════════════
 *  ARM CENTRELINE  (integrated tangent curve, exact arc-length parameter)
 * ════════════════════════════════════════════════════════════════════════ */

interface ArmSample {
  /** |Y| of the centreline. */
  y: number;
  /** Z of the centreline (negative = behind the dial plane). */
  z: number;
  /** Tangent angle from +Y towards −Z (radians). */
  theta: number;
}

const ARM_TABLE_N = 2048;
const armTableY = new Float64Array(ARM_TABLE_N + 1);
const armTableZ = new Float64Array(ARM_TABLE_N + 1);
const armTableTheta = new Float64Array(ARM_TABLE_N + 1);

{
  const ds = ARM_LENGTH / ARM_TABLE_N;
  let y = ARM_START_Y;
  let z = ARM_START_Z;
  armTableY[0] = y;
  armTableZ[0] = z;
  armTableTheta[0] = ARM_THETA_START;
  const bend = (s: number): number =>
    ARM_THETA_START + (ARM_THETA_END - ARM_THETA_START) * Math.pow(clamp01(s / ARM_LENGTH), ARM_CURVE_POW);
  for (let i = 1; i <= ARM_TABLE_N; i++) {
    const thMid = bend((i - 0.5) * ds);
    y += Math.cos(thMid) * ds;
    z -= Math.sin(thMid) * ds;
    armTableY[i] = y;
    armTableZ[i] = z;
    armTableTheta[i] = bend(i * ds);
  }
}

function armSample(s: number): ArmSample {
  const f = clamp01(s / ARM_LENGTH) * ARM_TABLE_N;
  const i = Math.min(ARM_TABLE_N - 1, Math.floor(f));
  const t = f - i;
  return {
    y: armTableY[i] + (armTableY[i + 1] - armTableY[i]) * t,
    z: armTableZ[i] + (armTableZ[i + 1] - armTableZ[i]) * t,
    theta: armTableTheta[i] + (armTableTheta[i + 1] - armTableTheta[i]) * t,
  };
}

/**
 * Frame of one link row (or any slab following the arm).
 *  sign = +1 → 12 o'clock arm, sign = −1 → 6 o'clock arm.
 *  Local +Y = tangent pointing outward along the arm.
 *  Local +Z = outward/front normal of the bracelet.
 *  Local +X = across the bracelet (+X crown side for the 12 arm; mirrored on
 *  the 6 arm by the Rz(π) turn, which keeps the frame right-handed).
 */
function armFrameMatrix(
  sign: 1 | -1,
  s: number,
  lateralX: number,
  normalOffset: number,
): THREE.Matrix4 {
  const p = armSample(s);
  const ny = sign * Math.sin(p.theta);
  const nz = Math.cos(p.theta);
  _vec.set(lateralX, sign * p.y + normalOffset * ny, p.z + normalOffset * nz);
  _quatA.setFromAxisAngle(AXIS_X, -p.theta);
  if (sign < 0) {
    _quatB.setFromAxisAngle(AXIS_Z, Math.PI);
    _quatB.multiply(_quatA);
    return new THREE.Matrix4().compose(_vec, _quatB, ONE);
  }
  return new THREE.Matrix4().compose(_vec, _quatA, ONE);
}

/* ════════════════════════════════════════════════════════════════════════
 *  CLASP CURVE  (continuation of the 6 o'clock arm + straight tip extension)
 * ════════════════════════════════════════════════════════════════════════ */

interface ClaspCenter {
  y: number;
  z: number;
  theta: number;
}

/** Centreline of the clasp in world YZ (already mirrored to the 6 o'clock arm). */
function claspCenter(u: number): ClaspCenter {
  if (u <= CLASP_PATH_LEN) {
    const a = armSample(CLASP_S0 + u);
    return { y: -a.y, z: a.z, theta: a.theta };
  }
  const tip = armSample(ARM_LENGTH);
  const d = u - CLASP_PATH_LEN;
  return {
    y: -tip.y - Math.cos(ARM_THETA_END) * d,
    z: tip.z - Math.sin(ARM_THETA_END) * d,
    theta: ARM_THETA_END,
  };
}

/**
 * Map a point in "clasp local" coordinates onto the curved clasp:
 *   xLocal  across the bracelet (local +x is world −X so the frame stays
 *           right-handed: Xc × Yc = Zc),
 *   u       along the clasp (≈ world −Y, bending toward −Z),
 *   zLocal  along the outward normal (≈ world +Z).
 */
function claspMap(u: number, xLocal: number, zLocal: number, out: THREE.Vector3): THREE.Vector3 {
  const c = claspCenter(u);
  const ny = -Math.sin(c.theta);
  const nz = Math.cos(c.theta);
  return out.set(-xLocal, c.y + ny * zLocal, c.z + nz * zLocal);
}

/** World point on the clasp from local (lateral, along, normal) coordinates. */
function claspPoint(lateralX: number, u: number, normalZ: number): THREE.Vector3 {
  const c = claspCenter(u);
  return new THREE.Vector3(
    lateralX,
    c.y - Math.sin(c.theta) * normalZ,
    c.z + Math.cos(c.theta) * normalZ,
  );
}

/* ════════════════════════════════════════════════════════════════════════
 *  CROSS-SECTION + LOFT BUILDER  (rounded, crowned "pillow bar" slabs)
 * ════════════════════════════════════════════════════════════════════════ */

type BandKind = 'flat' | 'bevel';

interface ProfileSpec {
  halfWidth: number;
  /** Half height of the side flats (crowns are added on top of this). */
  halfHeight: number;
  cornerRx: number;
  cornerRz: number;
  crownTop: number;
  crownBottom: number;
  topSegments?: number;
  bottomSegments?: number;
  sideSegments?: number;
  arcSegments?: number;
}

interface Profile {
  /** Closed CCW loop in (x, z): +X side → top → −X side → bottom. */
  points: Array<[number, number]>;
  /** Material band of the segment leaving point i (length === points.length). */
  kinds: BandKind[];
}

function buildProfile(spec: ProfileSpec): Profile {
  const a = spec.halfWidth;
  const b = spec.halfHeight;
  const rx = Math.min(spec.cornerRx, a * 0.98);
  const rz = Math.min(spec.cornerRz, b * 0.98);
  const topSeg = spec.topSegments ?? 6;
  const botSeg = spec.bottomSegments ?? 4;
  const sideSeg = spec.sideSegments ?? 3;
  const arcSeg = spec.arcSegments ?? 5;

  type Pt = [number, number];
  const bands: Array<{ kind: BandKind; pts: Pt[] }> = [];
  const mk = (kind: BandKind, pts: Pt[]): void => {
    bands.push({ kind, pts });
  };

  // Right side flat: bottom → top.
  let pts: Pt[] = [];
  for (let i = 0; i <= sideSeg; i++) {
    pts.push([a, -(b - rz) + 2 * (b - rz) * (i / sideSeg)]);
  }
  mk('flat', pts);

  // Top-right corner arc (0 → π/2).
  pts = [];
  for (let i = 0; i <= arcSeg; i++) {
    const phi = (i / arcSeg) * (Math.PI / 2);
    pts.push([a - rx + rx * Math.cos(phi), b - rz + rz * Math.sin(phi)]);
  }
  mk('bevel', pts);

  // Top flat: right → left.
  pts = [];
  for (let i = 0; i <= topSeg; i++) {
    pts.push([(a - rx) * (1 - 2 * (i / topSeg)), b]);
  }
  mk('flat', pts);

  // Top-left corner arc (π/2 → π).
  pts = [];
  for (let i = 0; i <= arcSeg; i++) {
    const phi = Math.PI / 2 + (i / arcSeg) * (Math.PI / 2);
    pts.push([-(a - rx) + rx * Math.cos(phi), b - rz + rz * Math.sin(phi)]);
  }
  mk('bevel', pts);

  // Left side flat: top → bottom.
  pts = [];
  for (let i = 0; i <= sideSeg; i++) {
    pts.push([-a, b - rz - 2 * (b - rz) * (i / sideSeg)]);
  }
  mk('flat', pts);

  // Bottom-left corner arc (π → 3π/2).
  pts = [];
  for (let i = 0; i <= arcSeg; i++) {
    const phi = Math.PI + (i / arcSeg) * (Math.PI / 2);
    pts.push([-(a - rx) + rx * Math.cos(phi), -(b - rz) + rz * Math.sin(phi)]);
  }
  mk('bevel', pts);

  // Bottom flat: left → right.
  pts = [];
  for (let i = 0; i <= botSeg; i++) {
    pts.push([-(a - rx) + 2 * (a - rx) * (i / botSeg), -b]);
  }
  mk('flat', pts);

  // Bottom-right corner arc (3π/2 → 2π).
  pts = [];
  for (let i = 0; i <= arcSeg; i++) {
    const phi = 1.5 * Math.PI + (i / arcSeg) * (Math.PI / 2);
    pts.push([a - rx + rx * Math.cos(phi), -(b - rz) + rz * Math.sin(phi)]);
  }
  mk('bevel', pts);

  // Stitch bands, dropping duplicated joints; the final point closes onto the first.
  const points: Pt[] = [];
  const kinds: BandKind[] = [];
  for (let bi = 0; bi < bands.length; bi++) {
    const band = bands[bi];
    for (let k = 0; k < band.pts.length; k++) {
      if (k === 0) {
        if (bi === 0) {
          points.push(band.pts[0]);
          kinds.push(band.kind);
        }
        continue;
      }
      if (bi === bands.length - 1 && k === band.pts.length - 1) {
        continue; // closes onto points[0]
      }
      points.push(band.pts[k]);
      kinds.push(band.kind);
    }
  }
  kinds.push(bands[bands.length - 1].kind); // closing segment

  // Crown: gently bulge top and bottom, tapering to zero at the side flats.
  const ct = spec.crownTop;
  const cb = spec.crownBottom;
  for (const p of points) {
    if (p[1] === 0) continue;
    const bump = Math.pow(Math.max(0, 1 - (Math.abs(p[0]) / a) ** 2), 1.5);
    if (p[1] > 0) p[1] += ct * bump;
    else p[1] -= cb * bump;
  }

  return { points, kinds };
}

interface SlabSpec extends ProfileSpec {
  halfLength: number;
  yCenter?: number;
  zCenter?: number;
  /** Number of bands along Y (rings = bands + 1). */
  rings?: number;
  /** >1 bunches rings near the line ends (rounded shoulders). */
  ringBias?: number;
  /** |y|/halfLength below which no end taper is applied. */
  endFlat?: number;
  endTaperW?: number;
  endTaperT?: number;
  /** Split bevel bands / end bevels / caps into material group 1. */
  polishChamfers?: boolean;
  polishEnds?: boolean;
  endBand?: number;
}

/**
 * Build an indexed, welded, smooth-normal "pillow bar" in local slab space:
 *   x ∈ ±halfWidth (across), y ∈ yCenter ± halfLength (along), z around zCenter.
 * When `polishChamfers` is on, geometry groups are emitted:
 *   group 0 = brushed flats, group 1 = polished bevels, end bevels & caps.
 */
function createSlabGeometry(spec: SlabSpec): THREE.BufferGeometry {
  const profile = buildProfile(spec);
  const prof = profile.points;
  const kinds = profile.kinds;
  const M = prof.length;
  const R = spec.rings ?? 16;
  const hy = spec.halfLength;
  const yC = spec.yCenter ?? 0;
  const zC = spec.zCenter ?? 0;
  const endFlat = spec.endFlat ?? 0.7;
  const taperW = spec.endTaperW ?? 0.2;
  const taperT = spec.endTaperT ?? 0.26;
  const bias = spec.ringBias ?? 1.35;
  const polish = !!spec.polishChamfers;
  const polishEnds = !!spec.polishEnds;
  const endBand = spec.endBand ?? 0.86;

  const ringS: number[] = [];
  const ringW: number[] = [];
  const ringT: number[] = [];
  for (let j = 0; j <= R; j++) {
    const s = (j / R) * 2 - 1;
    const u = Math.abs(s);
    const g = 1 - Math.pow(1 - u, bias);
    ringS.push(s < 0 ? -g : g);
    const q = u <= endFlat ? 0 : (u - endFlat) / (1 - endFlat);
    const sm = smooth01(q);
    ringW.push(1 - taperW * sm);
    ringT.push(1 - taperT * sm);
  }

  const positions: number[] = [];
  const uvs: number[] = [];
  for (let j = 0; j <= R; j++) {
    const s = ringS[j];
    const w = ringW[j];
    const tS = ringT[j];
    for (let i = 0; i < M; i++) {
      positions.push(prof[i][0] * w, yC + s * hy, zC + prof[i][1] * tS);
      uvs.push(i / M, (s + 1) * 0.5);
    }
  }

  const flatIdx: number[] = [];
  const bevelIdx: number[] = [];
  for (let j = 0; j < R; j++) {
    const uMid = Math.abs((ringS[j] + ringS[j + 1]) * 0.5);
    const isEndBand = uMid >= endBand;
    for (let i = 0; i < M; i++) {
      const i2 = (i + 1) % M;
      const a = j * M + i;
      const b = j * M + i2;
      const c = (j + 1) * M + i;
      const d = (j + 1) * M + i2;
      let mi = 0;
      if (polish && (kinds[i] === 'bevel' || (polishEnds && isEndBand))) mi = 1;
      const target = polish && mi === 1 ? bevelIdx : flatIdx;
      // Winding: (a, c, b) and (b, c, d) → outward normals.
      target.push(a, c, b, b, c, d);
    }
  }

  // End caps: separate vertices so their normals stay crisp at the end face.
  const addCap = (end: -1 | 1): void => {
    const ringIdx = end < 0 ? 0 : R;
    const w = ringW[ringIdx];
    const tS = ringT[ringIdx];
    const y = yC + end * hy;
    const centerIndex = positions.length / 3;
    positions.push(0, y, zC);
    uvs.push(0.5, 0.5);
    for (let i = 0; i < M; i++) {
      positions.push(prof[i][0] * w, y, zC + prof[i][1] * tS);
      const span = 2 * (spec.halfWidth + spec.crownTop);
      uvs.push(0.5 + (prof[i][0] * w) / span, 0.5 + (prof[i][1] * tS) / (2 * (spec.halfHeight + spec.crownTop)));
    }
    const capTarget = polish ? bevelIdx : flatIdx;
    for (let i = 0; i < M; i++) {
      const p1 = centerIndex + 1 + i;
      const p2 = centerIndex + 1 + ((i + 1) % M);
      if (end < 0) capTarget.push(centerIndex, p1, p2);
      else capTarget.push(centerIndex, p2, p1);
    }
  };
  addCap(-1);
  addCap(1);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  if (polish) {
    const all = flatIdx.concat(bevelIdx);
    geo.setIndex(all);
    geo.addGroup(0, flatIdx.length, 0);
    geo.addGroup(flatIdx.length, bevelIdx.length, 1);
  } else {
    geo.setIndex(flatIdx);
  }
  geo.computeVertexNormals();
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  return geo;
}

/** Triangle count of a BufferGeometry (indexed or not). */
function countTriangles(geo: THREE.BufferGeometry): number {
  const idx = geo.getIndex();
  if (idx) return idx.count / 3;
  const pos = geo.getAttribute('position');
  return pos ? pos.count / 3 : 0;
}

/** Bend a local slab (x across, y = arc position u, z = normal) onto the clasp. */
function sweepClasp(geo: THREE.BufferGeometry): THREE.BufferGeometry {
  const pos = geo.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    claspMap(pos.getY(i), pos.getX(i), pos.getZ(i), _vec);
    pos.setXYZ(i, _vec.x, _vec.y, _vec.z);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  return geo;
}

/* ════════════════════════════════════════════════════════════════════════
 *  RAW (NON-INDEXED) GEOMETRY MERGER  — used for the clasp groups
 * ════════════════════════════════════════════════════════════════════════ */

interface RawGeo {
  pos: number[];
  nor: number[];
  uv: number[];
}

function newRaw(): RawGeo {
  return { pos: [], nor: [], uv: [] };
}

/**
 * Append a geometry to a raw list, optionally transformed and optionally
 * restricted to one material group (for split chamfer/finish geometries).
 */
function appendGeometry(
  raw: RawGeo,
  geometry: THREE.BufferGeometry,
  matrix?: THREE.Matrix4 | null,
  groupIndex?: number,
): void {
  const posAttr = geometry.getAttribute('position');
  const norAttr = geometry.getAttribute('normal');
  const uvAttr = geometry.getAttribute('uv');
  if (!posAttr) return;
  const index = geometry.getIndex();
  let start = 0;
  let count = index ? index.count : posAttr.count;
  if (groupIndex !== undefined) {
    if (!index || geometry.groups.length === 0) {
      if (groupIndex !== 0) return;
    } else {
      const g = geometry.groups[groupIndex];
      if (!g) return;
      start = g.start;
      count = g.count;
    }
  }
  const nm = matrix ? new THREE.Matrix3().getNormalMatrix(matrix) : null;
  const v = new THREE.Vector3();
  const n = new THREE.Vector3();
  for (let k = start; k < start + count; k++) {
    const vi = index ? index.getX(k) : k;
    v.fromBufferAttribute(posAttr, vi);
    if (matrix) v.applyMatrix4(matrix);
    raw.pos.push(v.x, v.y, v.z);
    if (norAttr) {
      n.fromBufferAttribute(norAttr, vi);
      if (nm) n.applyMatrix3(nm).normalize();
      raw.nor.push(n.x, n.y, n.z);
    } else {
      raw.nor.push(0, 1, 0);
    }
    if (uvAttr) raw.uv.push(uvAttr.getX(vi), uvAttr.getY(vi));
    else raw.uv.push(0, 0);
  }
}

function rawToGeometry(raw: RawGeo): THREE.BufferGeometry {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(raw.pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(raw.nor, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(raw.uv, 2));
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  return geo;
}

/* ════════════════════════════════════════════════════════════════════════
 *  SLOTTED PIN / SCREW HEAD  (instanced on outer link flanks & end links)
 * ════════════════════════════════════════════════════════════════════════ */

/**
 * Polished pin/screw head, axis local +Z pointing out of the link flank,
 * origin at the flank plane. Outer flange Ø1.24 mm with a turned bevel, raised
 * slotted boss (two D-shaped extruded halves leave a real 0.1 mm dark slot).
 */
function createPinHeadGeometry(): THREE.BufferGeometry {
  // Lathe profile: (radius, height above flank). Revolved around local Y then
  // turned so the axis is +Z.
  const prof: Array<[number, number]> = [
    [0.0002, -0.00035],
    [0.0006, -0.00035],
    [0.00062, -0.00008],
    [0.00062, 0.00006],
    [0.00058, 0.000145],
    [0.0005, 0.00018],
    [0.0002, 0.00018],
    [0.0002, -0.00035],
  ];
  const flange = new THREE.LatheGeometry(
    prof.map(([r, h]) => new THREE.Vector2(r, h)),
    20,
  );
  flange.rotateX(Math.PI / 2); // lathe axis +Y → +Z

  const raw = newRaw();
  appendGeometry(raw, flange);
  flange.dispose();

  // Slotted boss: two D-shaped halves separated by a 0.17 mm slot.
  const R = 0.00042;
  const slotHalf = 0.000085;
  const x0 = Math.sqrt(R * R - slotHalf * slotHalf);
  const a0 = Math.asin(slotHalf / R);
  const arcSteps = 8;
  const mkD = (upper: boolean): THREE.Shape => {
    const shape = new THREE.Shape();
    if (upper) {
      shape.moveTo(x0, slotHalf);
      for (let i = 1; i <= arcSteps; i++) {
        const a = a0 + ((Math.PI - 2 * a0) * i) / arcSteps;
        shape.lineTo(R * Math.cos(a), R * Math.sin(a));
      }
      shape.lineTo(-x0, slotHalf);
      shape.lineTo(x0, slotHalf);
    } else {
      shape.moveTo(-x0, -slotHalf);
      for (let i = 1; i <= arcSteps; i++) {
        const a = -a0 - ((Math.PI - 2 * a0) * i) / arcSteps;
        shape.lineTo(R * Math.cos(a), R * Math.sin(a));
      }
      shape.lineTo(x0, -slotHalf);
      shape.lineTo(-x0, -slotHalf);
    }
    return shape;
  };
  const bossOpts: THREE.ExtrudeGeometryOptions = {
    depth: 0.00011,
    steps: 1,
    bevelEnabled: true,
    bevelThickness: 0.000028,
    bevelSize: 0.000026,
    bevelSegments: 1,
    curveSegments: 1,
  };
  for (const upper of [true, false]) {
    const boss = new THREE.ExtrudeGeometry(mkD(upper), bossOpts);
    boss.clearGroups();
    boss.translate(0, 0, 0.00017);
    appendGeometry(raw, boss);
    boss.dispose();
  }

  return rawToGeometry(raw);
}

/* ════════════════════════════════════════════════════════════════════════
 *  ROLEX CROWN (CORONET) RELIEF — single closed outline, extruded & beveled
 * ════════════════════════════════════════════════════════════════════════ */

/** Unit-space outline (x ∈ ±0.885, y ∈ 0.02 … 1.005) of the five-pearl coronet. */
function crownOutline(): Array<[number, number]> {
  const pts: Array<[number, number]> = [];
  const push = (x: number, y: number): void => {
    pts.push([x, y]);
  };

  // Narrow "cup" base: bottom half-ellipse (left end → bottom → right end).
  const cupCy = 0.245;
  const cupRx = 0.345;
  const cupRy = 0.225;
  const bandSteps = 24;
  for (let i = 0; i <= bandSteps; i++) {
    const a = Math.PI + (Math.PI * i) / bandSteps;
    push(cupRx * Math.cos(a), cupCy + cupRy * Math.sin(a));
  }

  // Five petals with pearl tips, ordered outer-left → outer-right (the
  // outline is then walked right-to-left along the top, i.e. CCW).
  const pearls: Array<[number, number]> = [
    [-0.78, 0.7],
    [-0.4, 0.84],
    [0.0, 0.9],
    [0.4, 0.84],
    [0.78, 0.7],
  ];
  const bases: Array<[number, number]> = [
    [-0.29, 0.3],
    [-0.125, 0.33],
    [0.0, 0.36],
    [0.125, 0.33],
    [0.29, 0.3],
  ];
  // Valleys: gap j = between pearls j and j+1.
  const valleys: Array<[number, number]> = [
    [-0.235, 0.355],
    [-0.075, 0.375],
    [0.075, 0.375],
    [0.235, 0.355],
  ];
  const rb = 0.105; // pearl radius in outline units
  const arcSteps = 16;

  for (let j = 4; j >= 0; j--) {
    const [bx, by] = pearls[j];
    const [mx, my] = bases[j];
    let dx = bx - mx;
    let dy = by - my;
    const dl = Math.hypot(dx, dy);
    dx /= dl;
    dy /= dl;
    const alpha = Math.atan2(dy, dx);
    const a0 = alpha - Math.PI / 2; // lower-right tangency of the stem
    push(bx + rb * Math.cos(a0), by + rb * Math.sin(a0));
    for (let k = 1; k <= arcSteps; k++) {
      const a = a0 + (Math.PI * k) / arcSteps; // sweep CCW over the pearl top
      push(bx + rb * Math.cos(a), by + rb * Math.sin(a));
    }
    if (j > 0) {
      const [vx, vy] = valleys[j - 1];
      push(vx, vy);
    }
    // j === 0: the closing edge runs from the upper-left contact of pearl 0
    // down to the first point (left end of the base band).
  }
  return pts;
}

/* ════════════════════════════════════════════════════════════════════════
 *  MAIN FACTORY
 * ════════════════════════════════════════════════════════════════════════ */

export function createBracelet(palette: BraceletPalette): BraceletBuild {
  const group = new THREE.Group();
  group.name = 'bracelet';
  const anchors: Record<string, THREE.Vector3> = {};
  let triangles = 0;

  /* ───────────────────────── instancing helpers ───────────────────────── */

  const addInstanced = (
    name: string,
    geometry: THREE.BufferGeometry,
    material: THREE.Material | THREE.Material[],
    matrices: THREE.Matrix4[],
  ): THREE.InstancedMesh => {
    const mesh = new THREE.InstancedMesh(geometry, material, matrices.length);
    for (let i = 0; i < matrices.length; i++) mesh.setMatrixAt(i, matrices[i]);
    mesh.instanceMatrix.needsUpdate = true;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.name = name;
    mesh.computeBoundingBox();
    mesh.computeBoundingSphere();
    group.add(mesh);
    triangles += countTriangles(geometry) * matrices.length;
    return mesh;
  };

  const addMerged = (
    name: string,
    raw: RawGeo,
    material: THREE.Material,
  ): THREE.Mesh | null => {
    if (raw.pos.length === 0) return null;
    const geometry = rawToGeometry(raw);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.name = name;
    group.add(mesh);
    triangles += raw.pos.length / 9;
    return mesh;
  };

  /* ═══════════════════════════════════════════════════════════════════════
   *  1 · INSTANCED LINK ROWS  (outer brushed steel + centre polished gold)
   * ═══════════════════════════════════════════════════════════════════════ */

  // Outer steel link: satin flats, polished rounded shoulders, polished end
  // bevels & cap. 6.45 × 9.00 × 3.72 mm, gentle crown, softly tapered ends.
  const outerLinkGeo = createSlabGeometry({
    halfWidth: OUTER_HALF_W,
    halfLength: ROW_HALF,
    halfHeight: 0.00165,
    crownTop: 0.00032,
    crownBottom: 0.0001,
    cornerRx: 0.00086,
    cornerRz: 0.00064,
    topSegments: 8,
    bottomSegments: 4,
    sideSegments: 3,
    arcSegments: 6,
    rings: 16,
    ringBias: 1.38,
    endFlat: 0.71,
    endTaperW: 0.13,
    endTaperT: 0.2,
    endBand: 0.87,
    polishChamfers: true,
    polishEnds: true,
  });

  // Centre yellow-gold link: polished, noticeably more domed pillow profile.
  // 6.70 × 9.00 × 3.92 mm.
  const centerLinkGeo = createSlabGeometry({
    halfWidth: CENTER_HALF_W,
    halfLength: ROW_HALF,
    halfHeight: 0.00174,
    crownTop: 0.00032,
    crownBottom: 0.00012,
    cornerRx: 0.00285,
    cornerRz: 0.00132,
    topSegments: 8,
    bottomSegments: 6,
    sideSegments: 2,
    arcSegments: 7,
    rings: 16,
    ringBias: 1.38,
    endFlat: 0.7,
    endTaperW: 0.12,
    endTaperT: 0.2,
    polishChamfers: false,
  });

  const outerMatrices: THREE.Matrix4[] = [];
  const centerMatrices: THREE.Matrix4[] = [];
  const linkMatrices: Array<{ matrix: THREE.Matrix4; col: -1 | 1; row: number; sign: 1 | -1 }> = [];

  for (const sign of [1, -1] as const) {
    for (let k = 0; k < ROWS_PER_ARM; k++) {
      const s = (k + 0.5) * PITCH;
      for (const col of [-1, 1] as const) {
        const m = armFrameMatrix(sign, s, col * OUTER_CENTER_X, 0);
        outerMatrices.push(m);
        linkMatrices.push({ matrix: m, col, row: k + (sign < 0 ? ROWS_PER_ARM : 0), sign });
      }
      centerMatrices.push(armFrameMatrix(sign, s, 0, CENTER_NORMAL_OFFSET));
    }
  }

  const outerLinks = addInstanced(
    'bracelet.links.outerSteel',
    outerLinkGeo,
    [palette.steel, palette.polishedSteel],
    outerMatrices,
  );
  outerLinks.userData.link = 'outer-steel';
  outerLinks.userData.materials = ['steel', 'polishedSteel'];

  const centerLinks = addInstanced(
    'bracelet.links.centerGold',
    centerLinkGeo,
    palette.polishedGold,
    centerMatrices,
  );
  centerLinks.userData.link = 'center-gold';
  centerLinks.userData.materials = ['polishedGold'];

  /* ═══════════════════════════════════════════════════════════════════════
   *  2 · SOLID END LINKS  (sculpted steel shoulders + domed gold centre)
   * ═══════════════════════════════════════════════════════════════════════ */

  const shoulderGeo = createSlabGeometry({
    halfWidth: ENDLINK_SHOULDER_HALF_W,
    halfLength: ENDLINK_SHOULDER_HALF_LEN,
    halfHeight: 0.00198,
    crownTop: 0.00032,
    crownBottom: 0.00018,
    cornerRx: 0.0013,
    cornerRz: 0.00092,
    topSegments: 8,
    bottomSegments: 4,
    sideSegments: 3,
    arcSegments: 6,
    rings: 16,
    ringBias: 1.3,
    endFlat: 0.55,
    endTaperW: 0.15,
    endTaperT: 0.26,
    endBand: 0.87,
    polishChamfers: true,
    polishEnds: true,
  });

  const endGoldGeo = createSlabGeometry({
    halfWidth: CENTER_HALF_W,
    halfLength: ENDLINK_GOLD_HALF_LEN,
    halfHeight: 0.00202,
    crownTop: 0.00046,
    crownBottom: 0.00024,
    cornerRx: 0.0029,
    cornerRz: 0.00136,
    topSegments: 9,
    bottomSegments: 6,
    sideSegments: 2,
    arcSegments: 7,
    rings: 16,
    ringBias: 1.32,
    endFlat: 0.55,
    endTaperW: 0.14,
    endTaperT: 0.24,
    zCenter: 0.00008,
    polishChamfers: false,
  });

  const endLinkMatrix = (sign: 1 | -1, lateralX: number): THREE.Matrix4 => {
    const m = new THREE.Matrix4();
    if (sign > 0) {
      m.makeTranslation(lateralX, ENDLINK_Y, ENDLINK_Z);
    } else {
      m.makeRotationZ(Math.PI);
      m.setPosition(lateralX, -ENDLINK_Y, ENDLINK_Z);
    }
    return m;
  };

  const shoulderMatrices: THREE.Matrix4[] = [];
  for (const sign of [1, -1] as const) {
    shoulderMatrices.push(endLinkMatrix(sign, -ENDLINK_SHOULDER_CENTER_X));
    shoulderMatrices.push(endLinkMatrix(sign, ENDLINK_SHOULDER_CENTER_X));
  }
  const endLinkGoldMatrices: THREE.Matrix4[] = [
    endLinkMatrix(1, 0),
    endLinkMatrix(-1, 0),
  ];

  const endLinkSteel = addInstanced(
    'bracelet.endLinks.steel',
    shoulderGeo,
    [palette.steel, palette.polishedSteel],
    shoulderMatrices,
  );
  endLinkSteel.userData.link = 'end-link-shoulders';
  endLinkSteel.userData.materials = ['steel', 'polishedSteel'];

  const endLinkGold = addInstanced(
    'bracelet.endLinks.gold',
    endGoldGeo,
    palette.polishedGold,
    endLinkGoldMatrices,
  );
  endLinkGold.userData.link = 'end-link-centre-insert';
  endLinkGold.userData.materials = ['polishedGold'];

  /* ═══════════════════════════════════════════════════════════════════════
   *  3 · SLOTTED PIN / SCREW HEADS  (instanced, polished steel)
   * ═══════════════════════════════════════════════════════════════════════ */

  const pinGeo = createPinHeadGeometry();
  const pinMatrices: THREE.Matrix4[] = [];
  const pinSlot = new THREE.Matrix4();
  const pinTurn = new THREE.Matrix4();
  const pinOut = new THREE.Matrix4();

  // One flush pin/screw head on the outer flank of every outer link (36).
  for (const link of linkMatrices) {
    const col = link.col;
    const slotA = (hash01(link.row * 2.37 + (col > 0 ? 1.13 : 7.91)) - 0.5) * 1.15;
    pinSlot.makeRotationZ(slotA);
    pinTurn.makeRotationY((col * Math.PI) / 2); // +Z → ±X
    pinOut.makeTranslation(col * OUTER_HALF_W, 0, 0.0002);
    const local = new THREE.Matrix4()
      .multiply(pinOut)
      .multiply(pinTurn)
      .multiply(pinSlot);
    pinMatrices.push(new THREE.Matrix4().multiplyMatrices(link.matrix, local));
  }

  // Two side caps per end-link flank (4 per end link, 8 in total).
  const capScale = new THREE.Matrix4().makeScale(0.86, 0.86, 0.86);
  let capCounter = 0;
  for (const sign of [1, -1] as const) {
    for (const col of [-1, 1] as const) {
      for (const yOff of [-0.00255, 0.00255]) {
        const slotA = (hash01(capCounter * 4.77 + 2.3) - 0.5) * 1.2;
        capCounter++;
        pinSlot.makeRotationZ(slotA);
        pinTurn.makeRotationY((col * Math.PI) / 2);
        pinOut.makeTranslation(col * ENDLINK_HALF_WIDTH, yOff, 0.00022);
        const local = new THREE.Matrix4()
          .multiply(pinOut)
          .multiply(pinTurn)
          .multiply(pinSlot)
          .multiply(capScale);
        pinMatrices.push(new THREE.Matrix4().multiplyMatrices(endLinkMatrix(sign, 0), local));
      }
    }
  }

  const pinHeads = addInstanced('bracelet.pins.slottedHeads', pinGeo, palette.polishedSteel, pinMatrices);
  pinHeads.userData.link = 'pin-heads';
  pinHeads.userData.instances = pinMatrices.length;

  /* ═══════════════════════════════════════════════════════════════════════
   *  4 · OYSTERLOCK CLASP  (layered, swept along the 6 o'clock arm curve)
   * ═══════════════════════════════════════════════════════════════════════ */

  const rawSteel = newRaw();
  const rawPolished = newRaw();
  const rawGold = newRaw(); // polished gold: plaque
  const rawGoldAccent = newRaw(); // yellow gold: crown relief & hinge pin caps

  const addClaspSlab = (
    spec: SlabSpec,
    steelGroup0 = false,
  ): void => {
    const geo = sweepClasp(createSlabGeometry(spec));
    if (spec.polishChamfers) {
      appendGeometry(steelGroup0 ? rawSteel : rawPolished, geo, null, 0);
      appendGeometry(rawPolished, geo, null, 1);
    } else {
      appendGeometry(steelGroup0 ? rawSteel : rawPolished, geo);
    }
    geo.dispose();
  };

  // 4a · Base body — satin steel shell enclosing the last two link rows,
  //      20.2 mm wide, 4.46 mm thick, polished shoulders & rounded tip.
  const claspBodyHalfLen = (CLASP_BODY_Y1 - CLASP_BODY_Y0) / 2;
  addClaspSlab(
    {
      halfWidth: HALF_WIDTH,
      halfLength: claspBodyHalfLen,
      yCenter: (CLASP_BODY_Y0 + CLASP_BODY_Y1) / 2,
      zCenter: 0.0001,
      halfHeight: 0.00212,
      crownTop: 0.00012,
      crownBottom: 0.0001,
      cornerRx: 0.00125,
      cornerRz: 0.00102,
      topSegments: 8,
      bottomSegments: 4,
      sideSegments: 4,
      arcSegments: 6,
      rings: 36,
      ringBias: 1.22,
      endFlat: 0.78,
      endTaperW: 0.055,
      endTaperT: 0.34,
      endBand: 0.88,
      polishChamfers: true,
      polishEnds: true,
    },
    true,
  );

  // 4b · Fold-over cover plate — raised, inset, brushed top with polished
  //      bevels and rounded ends (the crisp step over the base body).
  addClaspSlab(
    {
      halfWidth: 0.00895,
      halfLength: 0.01135,
      yCenter: 0.0138, // 0.00245 … 0.02515
      zCenter: 0.0022,
      halfHeight: 0.00084,
      crownTop: 0.00016,
      crownBottom: 0.00006,
      cornerRx: 0.0011,
      cornerRz: 0.00056,
      topSegments: 7,
      bottomSegments: 3,
      sideSegments: 2,
      arcSegments: 5,
      rings: 28,
      ringBias: 1.25,
      endFlat: 0.74,
      endTaperW: 0.07,
      endTaperT: 0.36,
      endBand: 0.88,
      polishChamfers: true,
      polishEnds: true,
    },
    true,
  );

  // 4c · Raised polished yellow-gold centre plaque (matching the 6.8 mm
  //      centre-link register), softly domed, rounded ends.
  {
    const plaqueGeo = sweepClasp(
      createSlabGeometry({
        halfWidth: 0.00342,
        halfLength: 0.00905,
        yCenter: 0.01265, // 0.0036 … 0.0217
        zCenter: 0.00315,
        halfHeight: 0.00044,
        crownTop: 0.00022,
        crownBottom: 0.00008,
        cornerRx: 0.0024,
        cornerRz: 0.00038,
        topSegments: 8,
        bottomSegments: 4,
        sideSegments: 2,
        arcSegments: 6,
        rings: 24,
        ringBias: 1.3,
        endFlat: 0.68,
        endTaperW: 0.14,
        endTaperT: 0.28,
      }),
    );
    appendGeometry(rawGold, plaqueGeo);
    plaqueGeo.dispose();
  }

  // 4d · Crown relief (yellow gold) embossed on the domed plaque, prongs
  //      pointing to 12. The emblem is mapped onto the plaque's crown curve so
  //      it stays uniformly embedded in the gold across the dome.
  const CROWN_SCALE = 0.00372;
  // Top surface of the gold plaque (identical parameters to the 4c slab, in
  // the flat region where the emblem sits — no end taper applies there).
  const plaqueTopZ = (sx: number): number => {
    const PA = 0.00342;
    const PRX = 0.0024;
    const PRZ = 0.00038;
    const PB = 0.00044;
    const PZC = 0.00315;
    const PCT = 0.00022;
    const ax = Math.min(Math.abs(sx), PA);
    const bump = Math.pow(Math.max(0, 1 - (ax / PA) ** 2), 1.5);
    let base: number;
    if (ax <= PA - PRX) {
      base = PZC + PB;
    } else {
      const c = Math.min(1, (ax - (PA - PRX)) / PRX);
      base = PZC + (PB - PRZ) + PRZ * Math.sqrt(Math.max(0, 1 - c * c));
    }
    return base + PCT * bump;
  };
  {
    const outline = crownOutline();
    const shape = new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y)));
    const crownGeo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.00034,
      steps: 1,
      bevelEnabled: true,
      bevelThickness: 0.00011,
      bevelSize: 0.000075,
      bevelSegments: 2,
      curveSegments: 1,
    });
    crownGeo.clearGroups();
    const pos = crownGeo.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const sx = pos.getX(i);
      const sy = pos.getY(i);
      const sz = pos.getZ(i);
      const localX = sx * CROWN_SCALE;
      claspMap(
        EMBLEM_U + (0.5 - sy) * CROWN_SCALE,
        localX,
        plaqueTopZ(localX) - 0.00007 + sz,
        _vec,
      );
      pos.setXYZ(i, _vec.x, _vec.y, _vec.z);
    }
    pos.needsUpdate = true;
    crownGeo.computeVertexNormals();
    appendGeometry(rawGoldAccent, crownGeo);
    crownGeo.dispose();
  }

  // 4e · Hinge barrels at the leading edge of the cover (polished steel).
  const barrelSpecs: Array<[number, number]> = [
    [-0.0092, -0.0032],
    [-0.00275, 0.00275],
    [0.0032, 0.0092],
  ];
  for (const [x0, x1] of barrelSpecs) {
    const len = x1 - x0;
    const barrel = new THREE.CylinderGeometry(0.00052, 0.00052, len, 18, 1, false);
    barrel.rotateZ(Math.PI / 2); // axis Y → X
    barrel.translate((x0 + x1) / 2, HINGE_U, HINGE_Z);
    sweepClasp(barrel);
    appendGeometry(rawPolished, barrel);
    barrel.dispose();
  }

  // 4f · Gold hinge-pin caps on both flanks (slotted buttons, yellow gold).
  const hingeCapScale = new THREE.Matrix4().makeScale(1.25, 1.25, 1.25);
  for (const side of [-1, 1] as const) {
    const worldPos = claspPoint(side * 0.00932, HINGE_U, HINGE_Z);
    const m = new THREE.Matrix4().makeTranslation(worldPos.x, worldPos.y, worldPos.z);
    m.multiply(new THREE.Matrix4().makeRotationY((side * Math.PI) / 2));
    m.multiply(new THREE.Matrix4().makeRotationZ(side > 0 ? 0.35 : -0.5));
    m.multiply(hingeCapScale);
    appendGeometry(rawGoldAccent, pinGeo, m);
  }

  // 4g · Safety-latch bar: raised polished bar across the cover just before
  //      the tip, with two small pivot lugs at its ends.
  addClaspSlab(
    {
      halfWidth: 0.00875,
      halfLength: 0.00078,
      yCenter: 0.02285,
      zCenter: 0.0033,
      halfHeight: 0.00042,
      crownTop: 0.00014,
      crownBottom: 0.00008,
      cornerRx: 0.0011,
      cornerRz: 0.0004,
      topSegments: 6,
      bottomSegments: 2,
      sideSegments: 3,
      arcSegments: 5,
      rings: 14,
      ringBias: 1.3,
      endFlat: 0.62,
      endTaperW: 0.09,
      endTaperT: 0.3,
    },
    false,
  );
  for (const side of [-1, 1] as const) {
    const lug = new THREE.CylinderGeometry(0.00042, 0.00042, 0.0016, 14, 1, false);
    lug.rotateZ(Math.PI / 2);
    lug.translate(side * 0.00895, 0.02285, 0.00306);
    sweepClasp(lug);
    appendGeometry(rawPolished, lug);
    lug.dispose();
  }

  // 4h · Fold-over lip near the tip: a polished rounded step like the folded
  //      end of the clasp cover.
  addClaspSlab(
    {
      halfWidth: 0.0079,
      halfLength: 0.00072,
      yCenter: 0.02655,
      zCenter: 0.00175,
      halfHeight: 0.00062,
      crownTop: 0.0002,
      crownBottom: 0.00012,
      cornerRx: 0.0012,
      cornerRz: 0.00055,
      topSegments: 6,
      bottomSegments: 3,
      sideSegments: 3,
      arcSegments: 5,
      rings: 14,
      ringBias: 1.3,
      endFlat: 0.65,
      endTaperW: 0.12,
      endTaperT: 0.28,
    },
    false,
  );

  const claspSteel = addMerged('bracelet.clasp.steel', rawSteel, palette.steel);
  if (claspSteel) claspSteel.userData.link = 'clasp-brushed-steel';
  const claspPolished = addMerged('bracelet.clasp.polishedSteel', rawPolished, palette.polishedSteel);
  if (claspPolished) claspPolished.userData.link = 'clasp-polished-steel';
  const claspGold = addMerged('bracelet.clasp.polishedGold', rawGold, palette.polishedGold);
  if (claspGold) claspGold.userData.link = 'clasp-gold-plaque';
  const claspGoldAccent = addMerged('bracelet.clasp.crownAndPins', rawGoldAccent, palette.gold);
  if (claspGoldAccent) claspGoldAccent.userData.link = 'clasp-crown-hinge-pins';

  /* ═══════════════════════════════════════════════════════════════════════
   *  5 · ANCHORS
   * ═══════════════════════════════════════════════════════════════════════ */

  // End-link anchors sit on the visible front of the gold centre inserts.
  anchors.endLink12 = new THREE.Vector3(0, ENDLINK_Y, 0.0024);
  anchors.endLink6 = new THREE.Vector3(0, -ENDLINK_Y, 0.0024);

  // Visible centre-link fronts on the 6th row (index 6) of each arm — on the
  // 6 o'clock arm this is the last fully exposed row before the clasp starts.
  const topFront = new THREE.Vector3().setFromMatrixPosition(armFrameMatrix(1, 6.5 * PITCH, 0, 0.0021));
  const bottomFront = new THREE.Vector3().setFromMatrixPosition(armFrameMatrix(-1, 6.5 * PITCH, 0, 0.0021));
  anchors.braceletCenterTop = topFront;
  anchors.braceletCenterBottom = bottomFront;

  const cc = claspCenter(EMBLEM_U);
  anchors.clasp = new THREE.Vector3(0, cc.y - Math.sin(cc.theta) * 0.0041, cc.z + Math.cos(cc.theta) * 0.0041);
  anchors.claspCenter = new THREE.Vector3(0, cc.y, cc.z);
  anchors.claspHinge = claspPoint(0, HINGE_U, HINGE_Z + 0.0006);
  anchors.claspLatch = claspPoint(0, 0.02285, 0.00375);
  const tipEnd = claspCenter(CLASP_BODY_Y1 - 0.0008);
  anchors.claspTip = new THREE.Vector3(0, tipEnd.y, tipEnd.z);

  const armTip = armSample(ARM_LENGTH);
  anchors.tip12 = new THREE.Vector3(0, armTip.y, armTip.z);
  anchors.tip6 = new THREE.Vector3(0, -armTip.y, armTip.z);
  anchors.rowMid12 = new THREE.Vector3().setFromMatrixPosition(armFrameMatrix(1, 4.5 * PITCH, 0, 0.0021));
  anchors.rowMid6 = new THREE.Vector3().setFromMatrixPosition(armFrameMatrix(-1, 3.5 * PITCH, 0, 0.0021));

  /* ═══════════════════════════════════════════════════════════════════════
   *  6 · BOUNDS + METADATA
   * ═══════════════════════════════════════════════════════════════════════ */

  group.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(group);
  const bounds: BraceletBuild['bounds'] = {
    min: [box.min.x, box.min.y, box.min.z],
    max: [box.max.x, box.max.y, box.max.z],
  };

  group.userData.kind = 'bracelet';
  group.userData.rowsPerArm = ROWS_PER_ARM;
  group.userData.rowCount = ROWS_PER_ARM * 2;
  group.userData.pitch = PITCH;
  group.userData.arcLength = ARM_LENGTH;
  group.userData.claspLength = CLASP_LEN;
  group.userData.claspArcStart = CLASP_S0;
  group.userData.triangleEstimate = Math.round(triangles);
  group.userData.bounds = bounds;
  group.userData.anchors = anchors;

  return {
    group,
    anchors,
    rowCount: ROWS_PER_ARM * 2,
    bounds,
    triangleEstimate: Math.round(triangles),
  };
}
