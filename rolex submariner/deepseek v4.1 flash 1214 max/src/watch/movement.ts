/**
 * PROJECT SUBMARINER — representative Calibre 3235-style self-winding movement.
 * ---------------------------------------------------------------------------
 * Procedural, asset-free Three.js geometry for the movement layer of the watch.
 * Everything is built in metres at real wristwatch scale, with the watch centre
 * at the origin, +Z toward the dial/crystal, -Z toward the caseback, +X toward
 * the crown (3 o'clock) and +Y toward 12 o'clock.
 *
 * DESIGN INTENT / APPROXIMATION NOTICE
 * ------------------------------------
 * This is an illustrative, watchmaker-flavoured schematic inspired by the
 * public exploded-view artwork in `references/extracted-images/xref-021-*.png`
 * and `xref-019-*.png` (Calibre 3235: automatic rotor, automatic module with
 * reversers, main plate, spacer ring, barrel + gear train, lever escapement,
 * balance bridge, calendar plate, 31 jewels). It is NOT manufacturer CAD and
 * is not dimensionally or kinematically exact. Tooth counts, radii, module and
 * centre distances are chosen to be internally consistent for the meshing
 * pairs that are visible, while the whole mechanism is compressed into the
 * requested z-envelope of about -0.0064 .. +0.0026 m and XY radius <= 0.0144 m.
 *
 * LAYERS (assembled, z in metres; caseback side is -Z) — measured from the built geometry
 * -------------------------------------------------------------------------------------------
 *   rotor weight + hub + bearing (brushed gold semicircle)     z -0.00640 .. -0.00534  (visible from rear)
 *   reverser wheels (rear face of automatic module)            z -0.00519 .. -0.00477
 *   automatic module plate (+ automatic wheel, front face)     z -0.00478 .. -0.00397  (posts down to -0.00294)
 *   spacer ring (outer ring, r 0.01348 .. 0.01430)             z -0.00420 .. -0.00392
 *   winding plane: crown wheel, ratchet wheel, stem from +X    z -0.00389 .. -0.00269  (stem axis z -0.00344)
 *   main plate (r 0.01286, seven windows + winding trench, perlage both faces)  z -0.00294 .. -0.00206
 *   barrel + exposed mainspring ribbon / barrel arbor          z -0.00207 .. -0.00103  (arbor -0.00380 .. +0.00111)
 *   centre wheel (64T) + centre pinion (12L) + pivot          z -0.00200 .. +0.00111
 *   third wheel  (54T) + third pinion  (11L) + pivot          z -0.00098 .. +0.00111
 *   fourth wheel (60T) + fourth pinion (10L) + pivot          z -0.00068 .. +0.00111
 *   escape wheel (20T hooked club teeth) + escape pinion (8L)  z -0.00030 .. +0.00111
 *   pallet fork (steel anchor + 2 ruby pallet stones)          z +0.00010 .. +0.00111
 *   balance wheel (3 spokes + 12 timing weights, gold)         z +0.00080 .. +0.00124
 *   balance staff (lower pivot in main plate, upper in cock)   z -0.00197 .. +0.00214
 *   hairspring (7.4-turn flat spiral ribbon + collet)          z +0.00125 .. +0.00143
 *   barrel / train / pallet bridges (+ ribs, bosses, jewels)   z +0.00058 .. +0.00108  (jewels to ~0.00130)
 *   balance bridge (open Geneva crescent, boss, spoke, feet)   z +0.00146 .. +0.00192
 *   balance cock + regulator index arm & pins + cap jewel      z +0.00143 .. +0.00206  (jewel top ~0.00237)
 *   calendar plate (+ date finger, intermediate date wheel, jumper)  z +0.00192 .. +0.00253
 *   TOTAL: z -0.006402 .. +0.002535, max XY radius 0.01430 at the spacer ring.
 *
 * MESHING ARITHMETIC (module m in metres; pitch radius = m*T/2)
 * -------------------------------------------------------------
 *   barrel        80T, m 0.000100 -> r 0.004000   meshes centre pinion 12L, r 0.000600
 *     centre distance 0.004600  -> barrel at (-0.00420, +0.00188)
 *   centre wheel  64T, m 0.000110 -> r 0.003520   meshes third pinion  11L, r 0.000605
 *     centre distance 0.004125  -> third wheel at (+0.002063, +0.003572)
 *   third wheel   54T, m 0.000100 -> r 0.002700   meshes fourth pinion 10L, r 0.000500
 *     centre distance 0.003200  -> fourth wheel at (+0.004684, +0.001737)
 *   fourth wheel  60T, m 0.000100 -> r 0.003000   meshes escape pinion  8L, r 0.000400
 *     centre distance 0.003400  -> escape wheel at (+0.005846, -0.001458)
 *   crown wheel   40T, m 0.000110 -> r 0.002200   meshes ratchet wheel 62T, r 0.003410 (saw teeth)
 *     centre distance 0.005604  -> crown wheel at (+0.001080, 0.000000)
 *   winding pinion 8L, r 0.000440 (axis X) rides the crown-wheel rim at x 0.00372
 *   reversers: 24T r 0.001600 and 20T r 0.001300, 0.002828 apart
 *   intermediate date wheel 28T r 0.001750; escape wheel 20 hooked club teeth r 0.00142..0.00203
 *   balance wheel r 0.00300 (rim 0.00264..0.00300), 3 spokes, 12 rim weights, at (+0.00240, -0.00560)
 *   pallet fork pivot (+0.004919, -0.002573) = escape centre + 0.2691 * (balance centre - escape centre);
 *     P–E = 1.450 mm, P–K = 3.938 mm. The lever + horns reach the balance impulse jewel (r 0.94 mm
 *     from K, i.e. local x = 3.00 mm in the fork's +X-toward-balance frame); the two ruby pallet
 *     stones sit at local (-0.017, ±1.004) mm, i.e. on the escape-wheel rim at r 1.75 mm, ±35°.
 *   date finger pivot (+0.00400, -0.00380), intermediate date wheel (+0.00720, -0.00440) 28T r 0.00175
 *   crown wheel (+0.00108, 0.00000) 40T / ratchet wheel 62T at barrel arbor; stem from x 0.00255..0.01385
 *
 * EXPLODE CONTRACT (important for the integrator)
 * ------------------------------------------------
 * `parts` is a FLAT list. Every `part.object` is a direct child of `group`, and
 * `part.object.position` is its assembled position. To explode, add the
 * offset to the assembled position:  object.position = base + offset * t
 * (all offsets are pure Z, in metres at t = 1; negative = rearward/caseback,
 * positive = forward/dial side). Because the hierarchy is flat, no transform is
 * ever applied twice and every `part.id` matches `part.object.name` and
 * `group.getObjectByName(id)`. Logical families are recorded in
 * `group.userData.groups` and each object's `userData.family`:
 *   rear:      rotor; automaticModule (automaticModule + reverserWheelA/B + automaticWheel);
 *              spacerRing; mainplateDeck (mainplate + crownWheel + ratchetWheel + windingStem)
 *   drive:     barrel, barrelArbor, centerWheel, thirdWheel, fourthWheel, escapeWheel, palletFork
 *   regulating balanceWheel, balanceStaff, hairspring
 *   frontDeck: barrelBridge, trainBridge, palletBridge, balanceBridge, balanceCock, calendarPlate,
 *              dateFinger, intermediateDateWheel, dateJumper, jewels, fasteners  (move together as
 *              one bridge/calendar deck, so every front jewel and screw stays seated on its plate)
 * Explode offsets at t = 1 (metres, +Z = dial side):
 *   rotor -0.038 | automatic module & reversers & automatic wheel -0.024 | spacer ring -0.014
 *   mainplate, crown wheel, ratchet wheel, stem -0.005 | barrel + arbor +0.001 | centre +0.004
 *   third +0.007 | fourth +0.010 | escape +0.013 | pallet fork +0.016
 *   balance wheel, staff, hairspring +0.019 | front deck +0.028
 *
 * SPIN CONVENTIONS
 * ----------------
 * Each spin object rotates about its local axis (all wheels/rotor use 'z';
 * the crown-wheel train is also 'z'; the winding stem uses 'x').
 *   mode 'continuous': angle(t) = phase + speed * t            (speed = rad/s, signed)
 *   mode 'oscillate' : angle(t) = phase + amplitude * sin(2π * speed * t)   (speed = Hz)
 *   mode 'ratchet'   : angle(t) = phase + stepAngle * floor(speed * t)      (speed = steps/s)
 * `phase` defaults to 0; `amplitude` only applies to oscillate (radians) and
 * `stepAngle` only to ratchet (signed radians per step). Those two optional
 * fields are also mirrored in `object.userData.spin`. Suggested values are
 * chosen for a calm product-film pace, not for a literal 28,800 vph timebase:
 * the balance/hairspring/pallet fork breathe at 4 Hz (8 beats/s) while the
 * going train turns at a cinematic multiple; the escape wheel "ticks" in
 * ratchet mode. A literal 470x centre->escape ratio would strobe at 60 fps.
 *
 * MATERIALS / DRAW CALLS / TRIANGLES / COUNTS
 * -------------------------------------------
 * Only the six palette materials are referenced (no new materials are created,
 * nothing on the palette is mutated, no canvas/DOM/texture is used). Geometry
 * is merged per (part, material): each part is one Group holding one Mesh per
 * material it uses, so the number of meshes equals the number of draw calls for
 * the movement:
 *     31 named parts · 19 spins · 46 meshes (draw calls) · 6 materials
 *     ~317.5k triangles (largest single part: main plate ≈ 70k; no part > 100k)
 *     28 ruby jewels in gold chatons: 18 in the `jewels` part (7 pivot bearings +
 *        11 chatons set into the bridges / balance bridge / cock) + 10 seated on
 *        the rear layers (1 rotor bearing, 7 main plate pivot jewels, 2 auto module)
 *     33 slotted screws (real open slots, bevelled heads): 21 in the `fasteners`
 *        part + 6 on the automatic module, 4 on the main plate rim, 2 on the rotor
 * Because the brief asks for ~30 separately addressable, independently spinning
 * and exploding parts, the draw-call count is 46 rather than 16; merging further
 * would destroy the per-part addressability.
 * Geometry grooves model Côtes de Genève (clipped raised ribs) and perlage
 * (concentric graining rings) physically, so plain PBR palette materials look
 * right; UVs are planar-mapped at a 28 mm tile (uv = 0.5 + xy / 0.028) so the
 * project's tiled movement maps (perlage / Geneva bump maps in src/watch/
 * textures.ts) also sample sensibly if supplied.
 *
 * All geometry is deterministic (seeded PRNG only) and safe in headless Node or
 * browsers: no canvas, no DOM, no external assets, no timers. The module has no
 * React imports and only imports `three` + BufferGeometryUtils.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/* ========================================================================== *
 *  Public contract
 * ========================================================================== */

export interface MovementPalette {
  steel: THREE.Material;
  polishedSteel: THREE.Material;
  gold: THREE.Material;
  brushedGold: THREE.Material;
  ruby: THREE.Material;
  dark: THREE.Material;
}

export interface MovementPart {
  id: string;
  object: THREE.Object3D;
  /** Explode displacement added to the assembled position at t = 1 (pure Z). */
  offset: [number, number, number];
}

export interface MovementSpin {
  id: string;
  object: THREE.Object3D;
  axis: 'x' | 'y' | 'z';
  mode: 'oscillate' | 'continuous' | 'ratchet';
  /** continuous: rad/s · oscillate: Hz · ratchet: steps/s */
  speed: number;
  /** radians, default 0 */
  phase?: number;
  /** oscillate only: peak angular amplitude in radians */
  amplitude?: number;
  /** ratchet only: signed radians advanced per step */
  stepAngle?: number;
}

export interface MovementBuild {
  group: THREE.Group;
  parts: MovementPart[];
  spins: MovementSpin[];
  anchors: Record<string, THREE.Vector3>;
  triangleEstimate: number;
}

/* ========================================================================== *
 *  Units, constants and layout
 * ========================================================================== */

const MM = 0.001;
const TAU = Math.PI * 2;
const DEG = Math.PI / 180;

/** Pivot centres in the XY plane (metres, watch centre = origin, +Y = 12 o'clock). */
const PIV = {
  C: [0.0, 0.0], // centre wheel / cannon pinion
  B: [-0.0042, 0.00188], // barrel, barrel arbor, ratchet wheel
  T: [0.0020625, 0.003572], // third wheel
  F: [0.0046835, 0.001737], // fourth wheel (seconds)
  E: [0.005846, -0.001458], // escape wheel
  P: [0.0049186, -0.0025727], // pallet fork: on the E–K line, 1.450 mm from E and 3.938 mm from K
  K: [0.0024, -0.0056], // balance wheel / staff
  CW: [0.00108, 0.0], // crown wheel
  R1: [-0.003, 0.0007], // reverser wheel A
  R2: [-0.0002, 0.0003], // reverser wheel B
  AW: [-0.002, 0.0016], // automatic reduction wheel (front face of the automatic module)
  DF: [0.004, -0.0038], // date finger rocker pivot
  IDW: [0.0072, -0.0044], // intermediate date wheel
} as const;

/** Axial stack, metres (see header table). */
const Z = {
  rotorWeight: -0.00578,
  rotorHubRear: -0.00606,
  rotorHubFront: -0.00534,
  rotorMin: -0.0064,
  reverser: -0.00504,
  autoPlate: -0.00455,
  autoWheel: -0.00417,
  spacer: -0.00404,
  winding: -0.00344,
  mainplate: -0.0025,
  barrelBottom: -0.00203,
  barrelTeeth: -0.00184,
  barrelDrum: -0.00152,
  barrelLip: -0.0011,
  centerWheel: -0.00084,
  thirdWheel: -0.0005,
  fourthWheel: -0.00011,
  escapeWheel: 0.00022,
  palletFork: 0.00048,
  balanceWheel: 0.00096,
  hairspring: 0.00135,
  balanceBridge: 0.00164,
  balanceCock: 0.00189,
  trainBridge: 0.00078,
  calendarPlate: 0.00205,
  dateFinger: 0.00227,
  dateWheel: 0.00229,
  dateJumper: 0.002235,
  jewelTop: 0.00218,
} as const;

/** Explode displacements at t = 1 (metres, along Z). */
const EXPLODE = {
  rotor: -0.038,
  auto: -0.024,
  spacer: -0.014,
  mainDeck: -0.005,
  barrel: 0.001,
  center: 0.004,
  third: 0.007,
  fourth: 0.01,
  escape: 0.013,
  fork: 0.016,
  balance: 0.019,
  frontDeck: 0.028,
} as const;

/* ========================================================================== *
 *  Small utilities
 * ========================================================================== */

type MatKey = keyof MovementPalette;
type Vec2 = [number, number];

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function polarVec(r: number, angleDeg: number): Vec2 {
  const a = angleDeg * DEG;
  return [Math.cos(a) * r, Math.sin(a) * r];
}

function vec2(x: number, y: number): THREE.Vector2 {
  return new THREE.Vector2(x, y);
}

function v3(x: number, y: number, z: number): THREE.Vector3 {
  return new THREE.Vector3(x, y, z);
}

function mmPts(pts: ReadonlyArray<readonly [number, number]>): Vec2[] {
  return pts.map(([x, y]) => [x * MM, y * MM] as Vec2);
}

/* ========================================================================== *
 *  Transforms and per-part geometry accumulator
 * ========================================================================== */

interface Placement {
  x?: number;
  y?: number;
  z?: number;
  rx?: number;
  ry?: number;
  rz?: number;
  sx?: number;
  sy?: number;
  sz?: number;
}

function xf(g: THREE.BufferGeometry, p: Placement = {}): THREE.BufferGeometry {
  if (
    p.x === undefined &&
    p.y === undefined &&
    p.z === undefined &&
    p.rx === undefined &&
    p.ry === undefined &&
    p.rz === undefined &&
    p.sx === undefined &&
    p.sy === undefined &&
    p.sz === undefined
  ) {
    return g;
  }
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(p.rx ?? 0, p.ry ?? 0, p.rz ?? 0, 'XYZ'));
  m.compose(
    new THREE.Vector3(p.x ?? 0, p.y ?? 0, p.z ?? 0),
    q,
    new THREE.Vector3(p.sx ?? 1, p.sy ?? 1, p.sz ?? 1),
  );
  return g.applyMatrix4(m);
}

/** Planar UV tile (metres): one texture repeat per 28 mm so tiled movement maps read well. */
const UV_TILE = 0.028;

interface BuiltPart {
  group: THREE.Group;
  triangles: number;
  meshes: number;
}

class PartAcc {
  readonly id: string;
  private readonly buckets = new Map<MatKey, THREE.BufferGeometry[]>();

  constructor(id: string) {
    this.id = id;
  }

  add(mat: MatKey, geom: THREE.BufferGeometry, place?: Placement): this {
    const b = this.buckets.get(mat);
    const g = place ? xf(geom, place) : geom;
    if (b) b.push(g);
    else this.buckets.set(mat, [g]);
    return this;
  }

  build(palette: MovementPalette, opts: { castShadow?: boolean } = {}): BuiltPart {
    const group = new THREE.Group();
    group.name = this.id;
    let tris = 0;
    let meshes = 0;
    for (const [key, geoms] of this.buckets) {
      const prepared = geoms.map((src) => {
        const h = src.index ? src.toNonIndexed() : src;
        for (const name of Object.keys(h.attributes)) {
          if (name !== 'position' && name !== 'normal') h.deleteAttribute(name);
        }
        const pos = h.getAttribute('position');
        if (!pos) throw new Error(`[movement] empty geometry in ${this.id}:${key}`);
        // Deterministic planar UVs (metres -> 28 mm tile).
        const uv = new Float32Array(pos.count * 2);
        for (let i = 0; i < pos.count; i++) {
          uv[i * 2] = 0.5 + pos.getX(i) / UV_TILE;
          uv[i * 2 + 1] = 0.5 + pos.getY(i) / UV_TILE;
        }
        h.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
        if (!h.getAttribute('normal')) h.computeVertexNormals();
        h.morphAttributes = {};
        return h;
      });
      const merged = prepared.length === 1 ? prepared[0]! : mergeGeometries(prepared, false);
      if (!merged) throw new Error(`[movement] failed to merge ${this.id}:${key}`);
      merged.computeBoundingBox();
      merged.computeBoundingSphere();
      const material = palette[key];
      const mesh = new THREE.Mesh(merged, material);
      mesh.name = `${this.id}:${key}`;
      mesh.castShadow = (opts.castShadow ?? true) && !material.transparent;
      mesh.receiveShadow = true;
      mesh.userData = { part: this.id, materialKey: key };
      group.add(mesh);
      tris += merged.getAttribute('position').count / 3;
      meshes += 1;
    }
    const rounded = Math.round(tris);
    group.userData = { id: this.id, triangles: rounded, meshes };
    return { group, triangles: rounded, meshes };
  }
}

/* ========================================================================== *
 *  Primitive builders (all return fresh BufferGeometry)
 * ========================================================================== */

interface ExtrudeOpts {
  thickness: number;
  z?: number;
  bevel?: number;
  bevelSize?: number;
  bevelSegments?: number;
  curveSegments?: number;
}

/**
 * Re-emit a Shape as a clean polygon with a counter-clockwise outer contour and clockwise
 * holes. ExtrudeGeometry builds its side walls / cap winding from the contour direction, so a
 * clockwise outline would turn the solid inside-out (front faces culled, normals inverted);
 * normalising here makes every hand-authored outline / spline / curved bar safe.
 */
function normalizeShape(shape: THREE.Shape, divisions: number): THREE.Shape {
  const ex = shape.extractPoints(divisions);
  let outer = ex.shape;
  if (outer.length < 3) return shape;
  const out = new THREE.Shape();
  if (THREE.ShapeUtils.isClockWise(outer)) outer = outer.slice().reverse();
  out.setFromPoints(outer);
  for (const h of ex.holes) {
    if (h.length < 3) continue;
    const hp = new THREE.Path();
    hp.setFromPoints(THREE.ShapeUtils.isClockWise(h) ? h : h.slice().reverse());
    out.holes.push(hp);
  }
  return out;
}

/** Extrude a 2D Shape along Z, centred on `z`, total thickness includes both bevels. */
function extrudeZ(shape: THREE.Shape, o: ExtrudeOpts): THREE.BufferGeometry {
  const thickness = o.thickness;
  const bevel = Math.min(o.bevel ?? 0, thickness * 0.32);
  const depth = Math.max(0.00001, thickness - 2 * bevel);
  const divisions = o.curveSegments ?? 10;
  const norm = normalizeShape(shape, divisions);
  const g = new THREE.ExtrudeGeometry(norm, {
    depth,
    steps: 1,
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: o.bevelSize ?? bevel,
    bevelSegments: o.bevelSegments ?? 1,
    curveSegments: divisions,
  });
  g.computeBoundingBox();
  const bb = g.boundingBox;
  if (bb) g.translate(0, 0, (o.z ?? 0) - (bb.min.z + bb.max.z) * 0.5);
  return g;
}

/** Lathe around Z from a [radius, z] profile (uses LatheGeometry's Y axis, rotated to Z). */
function latheZ(profile: ReadonlyArray<readonly [number, number]>, segments = 28): THREE.BufferGeometry {
  const pts = profile.map(([r, z]) => new THREE.Vector2(Math.max(r, 1e-7), z));
  const g = new THREE.LatheGeometry(pts, segments);
  g.rotateX(Math.PI / 2);
  return g;
}

/** Chamfered solid cylinder along Z. */
function cylZ(
  r: number,
  z0: number,
  z1: number,
  o: { seg?: number; chamfer?: number; rTop?: number } = {},
): THREE.BufferGeometry {
  const lo = Math.min(z0, z1);
  const hi = Math.max(z0, z1);
  const rt = o.rTop ?? r;
  const c = Math.min(o.chamfer ?? 0.000025, (hi - lo) * 0.3, r * 0.4, rt * 0.4);
  const prof: [number, number][] = [
    [0, lo],
    [r - c, lo],
    [r, lo + c],
    [rt, hi - c],
    [rt - c, hi],
    [0, hi],
  ];
  return latheZ(prof, o.seg ?? 24);
}

/** Closed smooth outline through [x,y] control points in metres. */
function splineShape(pts: readonly Vec2[]): THREE.Shape {
  const s = new THREE.Shape();
  const v = pts.map(([x, y]) => new THREE.Vector2(x, y));
  const first = v[0]!;
  s.moveTo(first.x, first.y);
  s.splineThru([...v.slice(1), first.clone()]);
  return s;
}

function polygonShape(pts: readonly Vec2[]): THREE.Shape {
  const s = new THREE.Shape();
  const v = pts.map(([x, y]) => new THREE.Vector2(x, y));
  s.setFromPoints(v);
  return s;
}

function addCircleHole(shape: THREE.Shape, x: number, y: number, r: number): void {
  const p = new THREE.Path();
  p.absarc(x, y, r, 0, TAU, true);
  shape.holes.push(p);
}

/** Annular sector with rounded ends (used for the rotor weight, arc bands, etc.). */
function sectorShape(rIn: number, rOut: number, a0: number, a1: number): THREE.Shape {
  const s = new THREE.Shape();
  const rc = (rIn + rOut) / 2;
  const rcaps = (rOut - rIn) / 2;
  const ex = Math.cos(a1) * rc;
  const ey = Math.sin(a1) * rc;
  s.absarc(0, 0, rOut, a0, a1, false);
  s.absarc(ex, ey, rcaps, a1, a1 + Math.PI, false);
  s.absarc(0, 0, rIn, a1, a0, true);
  const sx = Math.cos(a0) * rc;
  const sy = Math.sin(a0) * rc;
  s.absarc(sx, sy, rcaps, a0 + Math.PI, a0 + TAU, false);
  return s;
}

/** Flat annular sector band (raw polygon, no end rounding) in XY at z. */
function arcBand(rIn: number, rOut: number, a0: number, a1: number, segs = 32): Vec2[] {
  const pts: Vec2[] = [];
  for (let i = 0; i <= segs; i++) {
    const a = a0 + ((a1 - a0) * i) / segs;
    pts.push([Math.cos(a) * rOut, Math.sin(a) * rOut]);
  }
  for (let i = segs; i >= 0; i--) {
    const a = a0 + ((a1 - a0) * i) / segs;
    pts.push([Math.cos(a) * rIn, Math.sin(a) * rIn]);
  }
  return pts;
}

/* ========================================================================== *
 *  Shape analysis + surface finishing (Geneva ribs, perlage)
 * ========================================================================== */

interface ShapeInfo {
  outer: THREE.Vector2[];
  holes: THREE.Vector2[][];
}

function shapeInfo(shape: THREE.Shape, divisions = 8): ShapeInfo {
  const ex = shape.extractPoints(divisions);
  return { outer: ex.shape, holes: ex.holes };
}

function pointInPoly(pts: THREE.Vector2[], x: number, y: number): boolean {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const xi = pts[i]!.x;
    const yi = pts[i]!.y;
    const xj = pts[j]!.x;
    const yj = pts[j]!.y;
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

function insideShape(info: ShapeInfo, x: number, y: number): boolean {
  if (!pointInPoly(info.outer, x, y)) return false;
  for (const h of info.holes) if (pointInPoly(h, x, y)) return false;
  return true;
}

/**
 * Côtes de Genève as real relief: parallel raised ribs clipped to the plate
 * polygon (outer contour minus holes). A rib is a slim box embedded 12 µm into
 * the top face; it only appears where the full rib width fits inside the plate.
 */
function genevaRibs(
  info: ShapeInfo,
  o: {
    angleDeg: number;
    spacing: number;
    width: number;
    height: number;
    z: number;
    up: 1 | -1;
    margin?: number;
    minRun?: number;
  },
): THREE.BufferGeometry[] {
  const out: THREE.BufferGeometry[] = [];
  const phi = o.angleDeg * DEG;
  const dx = Math.cos(phi);
  const dy = Math.sin(phi);
  const nx = -dy;
  const ny = dx;
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const p of info.outer) {
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
  }
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  const hx = (maxX - minX) / 2;
  const hy = (maxY - minY) / 2;
  const halfT = Math.abs(nx) * hx + Math.abs(ny) * hy;
  const halfS = Math.abs(dx) * hx + Math.abs(dy) * hy;
  const embed = 0.000014;
  const margin = o.margin ?? 0.00014;
  const minRun = o.minRun ?? 0.0007;
  const step = 0.00016;
  const hw = o.width / 2;
  const inside = (s: number, t: number, extra: number): boolean => {
    const x = cx + dx * s + nx * t;
    const y = cy + dy * s + ny * t;
    if (!insideShape(info, x, y)) return false;
    if (extra === 0) return true;
    return (
      insideShape(info, x + nx * extra, y + ny * extra) && insideShape(info, x - nx * extra, y - ny * extra)
    );
  };
  const addRib = (s0: number, s1: number, t: number): void => {
    const len = s1 - s0;
    if (len < minRun) return;
    const g = new THREE.BoxGeometry(o.width, len, o.height + embed);
    g.rotateZ(phi - Math.PI / 2);
    const mx = cx + dx * ((s0 + s1) / 2) + nx * t;
    const my = cy + dy * ((s0 + s1) / 2) + ny * t;
    const mz = o.z + o.up * (o.height - embed) * 0.5;
    g.translate(mx, my, mz);
    out.push(g);
  };
  const firstT = -Math.floor(halfT / o.spacing) * o.spacing + o.spacing * 0.5;
  for (let t = firstT; t <= halfT; t += o.spacing) {
    let runStart: number | null = null;
    let lastGood = 0;
    for (let s = -halfS; s <= halfS + step; s += step) {
      const ok = inside(s, t, hw + margin);
      if (ok) {
        if (runStart === null) runStart = s;
        lastGood = s;
      } else if (runStart !== null) {
        addRib(runStart, lastGood + step * 0.4, t);
        runStart = null;
      }
    }
    if (runStart !== null) addRib(runStart, halfS, t);
  }
  return out;
}

/**
 * Perlage: overlapping circular graining marks built from small torus ridges
 * (2 concentric rings per spot, hex-packed), optionally masked by `accept`.
 */
function perlage(o: {
  cx?: number;
  cy?: number;
  radius: number;
  z: number;
  facing: 1 | -1;
  spacing: number;
  ringRadii: readonly number[];
  tube?: number;
  accept?: (x: number, y: number) => boolean;
  phase?: number;
}): THREE.BufferGeometry[] {
  const out: THREE.BufferGeometry[] = [];
  const cx = o.cx ?? 0;
  const cy = o.cy ?? 0;
  const tube = o.tube ?? 0.000022;
  const rowH = o.spacing * 0.866;
  const rows = Math.ceil((o.radius * 2) / rowH) + 1;
  const cols = Math.ceil((o.radius * 2) / o.spacing) + 1;
  let n = 0;
  for (let r = 0; r < rows; r++) {
    const y = cy - o.radius + r * rowH + 0.0002;
    for (let c = 0; c < cols; c++) {
      const x = cx - o.radius + c * o.spacing + (r % 2) * o.spacing * 0.5;
      if (Math.hypot(x - cx, y - cy) > o.radius - o.spacing * 0.42) continue;
      if (o.accept && !o.accept(x, y)) continue;
      n += 1;
      for (const rr of o.ringRadii) {
        const g = new THREE.TorusGeometry(rr, tube, 3, 10);
        g.rotateZ((o.phase ?? 0) + n * 0.77);
        g.translate(x, y, o.z + o.facing * tube * 0.42);
        out.push(g);
      }
    }
  }
  return out;
}

/* ========================================================================== *
 *  Toothed gears
 * ========================================================================== */

type GearProfile = 'wheel' | 'pinion' | 'ratchet' | 'escape';

interface GearOptions {
  profile?: GearProfile;
  /** module = 2 * pitchRadius / teeth unless overridden */
  module?: number;
  addendum?: number;
  dedendum?: number;
}

/**
 * Real toothed outline in XY. `wheel` = symmetric involute-ish wheel tooth,
 * `pinion` = chunkier rounded leaf, `ratchet` = saw-tooth ramp + steep lip,
 * `escape` = raked Swiss-lever club tooth.
 */
function gearOutline(teeth: number, pitchRadius: number, o: GearOptions = {}): THREE.Vector2[] {
  const count = Math.max(4, Math.round(teeth));
  const A = TAU / count;
  const profile: GearProfile = o.profile ?? 'wheel';
  const m = o.module ?? (2 * pitchRadius) / count;
  const add = o.addendum ?? (profile === 'pinion' ? 1.22 : 1.06) * m;
  const ded = o.dedendum ?? (profile === 'pinion' ? 1.58 : 1.26) * m;
  const rr = pitchRadius - ded;
  const rt = pitchRadius + add;
  const h = rt - rr;
  if (rr <= 0) throw new Error(`[movement] gear root radius <= 0 (teeth=${teeth}, r=${pitchRadius})`);
  const pts: THREE.Vector2[] = [];
  const push = (angle: number, radius: number): void => {
    pts.push(new THREE.Vector2(Math.cos(angle) * radius, Math.sin(angle) * radius));
  };
  for (let i = 0; i < count; i++) {
    const a = i * A;
    if (profile === 'wheel') {
      push(a, rr);
      push(a + 0.1 * A, rr);
      push(a + 0.19 * A, rr);
      push(a + 0.245 * A, rr + 0.24 * h);
      push(a + 0.29 * A, rr + 0.62 * h);
      push(a + 0.33 * A, rr + 0.9 * h);
      push(a + 0.35 * A, rt);
      push(a + 0.42 * A, rt);
      push(a + 0.49 * A, rt);
      push(a + 0.51 * A, rr + 0.9 * h);
      push(a + 0.55 * A, rr + 0.62 * h);
      push(a + 0.595 * A, rr + 0.24 * h);
      push(a + 0.65 * A, rr);
      push(a + 0.825 * A, rr);
    } else if (profile === 'pinion') {
      push(a, rr);
      push(a + 0.12 * A, rr);
      push(a + 0.2 * A, rr + 0.3 * h);
      push(a + 0.28 * A, rr + 0.72 * h);
      push(a + 0.34 * A, rr + 0.95 * h);
      push(a + 0.38 * A, rt);
      push(a + 0.47 * A, rt);
      push(a + 0.56 * A, rt);
      push(a + 0.6 * A, rr + 0.95 * h);
      push(a + 0.66 * A, rr + 0.72 * h);
      push(a + 0.74 * A, rr + 0.3 * h);
      push(a + 0.82 * A, rr);
      push(a + 0.91 * A, rr);
    } else if (profile === 'ratchet') {
      push(a, rr);
      push(a + 0.1 * A, rr);
      push(a + 0.22 * A, rr + 0.05 * h);
      push(a + 0.36 * A, rr + 0.16 * h);
      push(a + 0.52 * A, rr + 0.38 * h);
      push(a + 0.68 * A, rr + 0.7 * h);
      push(a + 0.82 * A, rt);
      push(a + 0.86 * A, rt);
      push(a + 0.88 * A, rr + 0.22 * h);
      push(a + 0.905 * A, rr);
      push(a + 0.95 * A, rr);
    } else {
      // escape: long raked ramp up to a hooked club tip, then a steep drop
      push(a, rr);
      push(a + 0.1 * A, rr);
      push(a + 0.2 * A, rr + 0.18 * h);
      push(a + 0.31 * A, rr + 0.54 * h);
      push(a + 0.4 * A, rr + 0.88 * h);
      push(a + 0.46 * A, rt);
      push(a + 0.57 * A, rt);
      push(a + 0.6 * A, rr + 0.82 * h);
      push(a + 0.645 * A, rr + 0.36 * h);
      push(a + 0.69 * A, rr);
      push(a + 0.84 * A, rr);
    }
  }
  return pts;
}

interface HoleCircle {
  x: number;
  y: number;
  r: number;
}

function gearShape(teeth: number, pitchRadius: number, o: GearOptions & { holes?: HoleCircle[] } = {}): THREE.Shape {
  const shape = new THREE.Shape();
  shape.setFromPoints(gearOutline(teeth, pitchRadius, o));
  for (const h of o.holes ?? []) addCircleHole(shape, h.x, h.y, h.r);
  return shape;
}

/** Circular lightening holes arranged on a ring (classic watch-wheel crossings). */
function ringHoles(count: number, ringRadius: number, holeRadius: number, phaseDeg = 0): HoleCircle[] {
  const out: HoleCircle[] = [];
  for (let i = 0; i < count; i++) {
    const a = (phaseDeg + (360 * i) / count) * DEG;
    out.push({ x: Math.cos(a) * ringRadius, y: Math.sin(a) * ringRadius, r: holeRadius });
  }
  return out;
}

/**
 * Flat spiral ribbon (mainspring, hairspring): rectangular cross-section swept
 * along an Archimedean spiral going counter-clockwise, z = centre plane.
 */
function spiralRibbon(o: {
  r0: number;
  r1: number;
  turns: number;
  thickness: number;
  height: number;
  z: number;
  phase?: number;
  segsPerTurn?: number;
}): THREE.BufferGeometry {
  const segs = Math.max(32, Math.round(o.turns * (o.segsPerTurn ?? 44)));
  const phase = o.phase ?? 0;
  const corner = (i: number, k: number): [number, number, number] => {
    const t = i / segs;
    const a = phase + t * o.turns * TAU;
    const r = o.r0 + (o.r1 - o.r0) * t;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const rr = r + (k === 0 || k === 3 ? -o.thickness / 2 : o.thickness / 2);
    const zz = o.z + (k < 2 ? -o.height / 2 : o.height / 2);
    return [ca * rr, sa * rr, zz];
  };
  const pos: number[] = [];
  const quad = (a: number[], b: number[], c: number[], d: number[]): void => {
    pos.push(a[0]!, a[1]!, a[2]!, b[0]!, b[1]!, b[2]!, c[0]!, c[1]!, c[2]!);
    pos.push(a[0]!, a[1]!, a[2]!, c[0]!, c[1]!, c[2]!, d[0]!, d[1]!, d[2]!);
  };
  for (let i = 0; i < segs; i++) {
    for (let k = 0; k < 4; k++) {
      const k2 = (k + 1) % 4;
      quad(corner(i, k), corner(i + 1, k), corner(i + 1, k2), corner(i, k2));
    }
  }
  quad(corner(0, 0), corner(0, 1), corner(0, 2), corner(0, 3));
  quad(corner(segs, 3), corner(segs, 2), corner(segs, 1), corner(segs, 0));
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

/* ========================================================================== *
 *  Jewels, chatons, slotted screws
 * ========================================================================== */

type JewelSize = 'big' | 'standard' | 'small' | 'tiny';

const JEWEL_SPECS: Record<JewelSize, { rubyR: number; chatonR: number }> = {
  big: { rubyR: 0.00058, chatonR: 0.00096 },
  standard: { rubyR: 0.00044, chatonR: 0.00072 },
  small: { rubyR: 0.00036, chatonR: 0.0006 },
  tiny: { rubyR: 0.00028, chatonR: 0.00048 },
};

interface JewelTemplate {
  ruby: THREE.BufferGeometry;
  chaton: THREE.BufferGeometry;
  height: number;
}

const jewelTemplates = new Map<JewelSize, JewelTemplate>();

/**
 * Jewel pair in local space, seated at z = 0 and facing +Z: a beveled gold
 * chaton ring holding a domed cabochon ruby with a central pivot bore (0.07 mm
 * of ruby proud of the chaton); pivot bore reveals the plate/pivot beneath.
 */
function jewelTemplate(size: JewelSize): JewelTemplate {
  const cached = jewelTemplates.get(size);
  if (cached) return cached;
  const { rubyR, chatonR } = JEWEL_SPECS[size];
  // gold chaton: ring with chamfered rim
  const cs = new THREE.Shape();
  cs.absarc(0, 0, chatonR, 0, TAU, false);
  addCircleHole(cs, 0, 0, rubyR * 0.9);
  const chaton = extrudeZ(cs, {
    thickness: 0.00012,
    z: 0.00006,
    bevel: 0.000038,
    bevelSize: 0.000034,
    bevelSegments: 2,
    curveSegments: 20,
  });
  // ruby: annular cabochon (lathe around Z); the bore (0.33 × rubyR) clears the pivot tip
  const holeR = rubyR * 0.33;
  const z0 = 0.000075;
  const hh = rubyR * 0.46;
  const prof: [number, number][] = [
    [holeR, z0],
    [rubyR * 0.94, z0],
    [rubyR, z0 + 0.24 * hh],
    [rubyR * 0.95, z0 + 0.66 * hh],
    [rubyR * 0.72, z0 + 0.92 * hh],
    [rubyR * 0.46, z0 + hh],
    [holeR * 1.65, z0 + 0.88 * hh],
    [holeR, z0 + 0.58 * hh],
    [holeR, z0],
  ];
  const ruby = latheZ(prof, 16);
  const tpl: JewelTemplate = { ruby, chaton, height: z0 + hh };
  jewelTemplates.set(size, tpl);
  return tpl;
}

/** World-space jewel geometries seated on a surface at (x, y, z), facing +Z or -Z. */
function jewelAt(
  x: number,
  y: number,
  z: number,
  facing: 1 | -1,
  size: JewelSize = 'standard',
  spin = 0,
): { ruby: THREE.BufferGeometry; chaton: THREE.BufferGeometry; height: number } {
  const tpl = jewelTemplate(size);
  const rz = spin * DEG;
  const facingRx = facing === 1 ? 0 : Math.PI;
  const ruby = xf(tpl.ruby.clone(), { rz, rx: facingRx, x, y, z });
  const chaton = xf(tpl.chaton.clone(), { rz, rx: facingRx, x, y, z });
  return { ruby, chaton, height: tpl.height };
}

/** D-shaped half of a slotted screw head (slot runs along local X, width slotW). */
function screwHalfDisc(headR: number, slotW: number, side: 1 | -1): THREE.Shape {
  const y0 = Math.min(slotW / 2, headR * 0.6);
  const x = Math.sqrt(Math.max(headR * headR - y0 * y0, 0));
  const a = Math.asin(y0 / headR);
  const s = new THREE.Shape();
  if (side > 0) {
    s.moveTo(x, y0);
    s.absarc(0, 0, headR, a, Math.PI - a, false);
    s.lineTo(x, y0);
  } else {
    s.moveTo(-x, -y0);
    s.absarc(0, 0, headR, Math.PI + a, TAU - a, false);
    s.lineTo(-x, -y0);
  }
  return s;
}

/**
 * Slotted screw: two bevelled D-shaped head halves separated by a REAL open
 * slot, plus a threaded-shank stand-in cylinder. The returned geometry has
 * its head top face at z = 0 facing +Z and its head/shank extending toward -Z.
 */
function slottedScrewLocal(o: {
  headR: number;
  headH: number;
  slotW: number;
  shankR: number;
  shankL: number;
  angle?: number;
}): THREE.BufferGeometry {
  const bevel = Math.min(0.000032, o.headH * 0.26);
  const parts: THREE.BufferGeometry[] = [];
  for (const side of [1, -1] as const) {
    const sh = screwHalfDisc(o.headR, o.slotW, side);
    parts.push(
      extrudeZ(sh, {
        thickness: o.headH,
        z: -o.headH / 2,
        bevel,
        bevelSize: bevel * 0.82,
        bevelSegments: 2,
        curveSegments: 10,
      }),
    );
  }
  parts.push(cylZ(o.shankR, -o.headH - o.shankL, -o.headH + 0.000015, { seg: 12, chamfer: 0.000025 }));
  if (o.angle) for (const p of parts) p.rotateZ(o.angle);
  const g =
    parts.length === 1
      ? parts[0]!
      : mergeGeometries(parts.map((p) => (p.index ? p.toNonIndexed() : p)), false);
  if (!g) throw new Error('[movement] failed to build screw');
  return g;
}

interface ScrewSpec {
  /** surface point on which the screw head sits */
  x: number;
  y: number;
  z: number;
  /** +1: head faces +Z (dial side); -1: head faces -Z (caseback side) */
  dir: 1 | -1;
  angle?: number;
  headR?: number;
  headH?: number;
  slotW?: number;
  shankR?: number;
  shankL?: number;
}

/** World-space slotted screw seated at (x, y, z) with its head top at z + dir * headH. */
function screwGeometry(s: ScrewSpec): THREE.BufferGeometry {
  const headR = s.headR ?? 0.00054;
  const headH = s.headH ?? 0.00014;
  const g = slottedScrewLocal({
    headR,
    headH,
    slotW: s.slotW ?? headR * 0.25,
    shankR: s.shankR ?? headR * 0.42,
    shankL: s.shankL ?? 0.0005,
    angle: s.angle ?? 0,
  });
  if (s.dir === 1) {
    g.translate(s.x, s.y, s.z + headH);
  } else {
    g.rotateX(Math.PI);
    g.translate(s.x, s.y, s.z - headH);
  }
  return g;
}

/** Simple round-headed pin/post with a chamfered top cap (faces along dir). */
function postGeometry(x: number, y: number, z0: number, z1: number, r: number, seg = 16): THREE.BufferGeometry {
  return cylZ(r, z0, z1, { seg, chamfer: 0.00004 }).translate(x, y, 0);
}


/* ========================================================================== *
 *  Build context
 * ========================================================================== */

interface JewelRecord {
  x: number;
  y: number;
  z: number;
  facing: 1 | -1;
  size: JewelSize;
  host: string;
}

interface FastenerRecord {
  x: number;
  y: number;
  z: number;
  dir: 1 | -1;
  headR: number;
  headH: number;
  host: string;
  note: string;
}

interface BuildCtx {
  palette: MovementPalette;
  root: THREE.Group;
  parts: MovementPart[];
  spins: MovementSpin[];
  anchors: Record<string, THREE.Vector3>;
  groups: Record<string, string[]>;
  jewels: JewelRecord[];
  fasteners: FastenerRecord[];
  rng: () => number;
  totalTris: number;
  totalMeshes: number;
}

function addPart(
  ctx: BuildCtx,
  id: string,
  family: string,
  offsetZ: number,
  acc: PartAcc,
  o: { pivot?: [number, number, number]; castShadow?: boolean; meta?: Record<string, unknown> } = {},
): THREE.Group {
  const built = acc.build(ctx.palette, { castShadow: o.castShadow ?? true });
  const g = built.group;
  if (o.pivot) g.position.set(o.pivot[0], o.pivot[1], o.pivot[2]);
  g.userData = {
    ...g.userData,
    id,
    family,
    explodeOffset: [0, 0, offsetZ],
    ...(o.meta ?? {}),
  };
  ctx.root.add(g);
  ctx.parts.push({ id, object: g, offset: [0, 0, offsetZ] });
  (ctx.groups[family] ??= []).push(id);
  ctx.totalTris += built.triangles;
  ctx.totalMeshes += built.meshes;
  return g;
}

function addSpin(
  ctx: BuildCtx,
  object: THREE.Object3D,
  axis: 'x' | 'y' | 'z',
  mode: 'oscillate' | 'continuous' | 'ratchet',
  speed: number,
  extra: { phase?: number; amplitude?: number; stepAngle?: number } = {},
): void {
  const spin: MovementSpin = { id: object.name, object, axis, mode, speed };
  if (extra.phase !== undefined) spin.phase = extra.phase;
  if (extra.amplitude !== undefined) spin.amplitude = extra.amplitude;
  if (extra.stepAngle !== undefined) spin.stepAngle = extra.stepAngle;
  ctx.spins.push(spin);
  object.userData.spin = { axis, mode, speed, ...extra };
}

/* ========================================================================== *
 *  ROTOR — brushed gold semicircular weight, rear-facing
 * ========================================================================== */

function buildRotor(ctx: BuildCtx): void {
  const acc = new PartAcc('rotor');
  const a0 = 190 * DEG;
  const a1 = 350 * DEG;

  // Semicircular annular-sector weight (160° sweep across the lower half, 10° clear of ±X).
  const weight = sectorShape(0.0033, 0.01228, a0, a1);
  acc.add(
    'brushedGold',
    extrudeZ(weight, {
      thickness: 0.00044,
      z: Z.rotorWeight,
      bevel: 0.00013,
      bevelSize: 0.0001,
      bevelSegments: 3,
      curveSegments: 22,
    }),
  );

  // Polished applied arcs and engraved-look dashes on the rear face (z = -0.00600, facing -Z).
  const arcZ = Z.rotorWeight - 0.00022; // rear face of the weight
  const arcs: Array<[number, number]> = [
    [0.01105, 0.0001],
    [0.01142, 0.00018],
    [0.01186, 0.00009],
    [0.01208, 0.00012],
  ];
  for (const [r, w] of arcs) {
    const s = sectorShape(r - w / 2, r + w / 2, a0 + 8 * DEG, a1 - 8 * DEG);
    acc.add(
      'gold',
      extrudeZ(s, { thickness: 0.00005, z: arcZ - 0.000015, bevel: 0.000018, bevelSize: 0.000014, curveSegments: 18 }),
    );
  }
  // Five short radial gauge dashes at 6 o'clock (engraved accent).
  for (let i = -2; i <= 2; i++) {
    const a = (270 + i * 6.5) * DEG;
    const rMid = 0.00945;
    const long = i === 0 ? 0.0013 : i % 2 === 0 ? 0.0009 : 0.00065;
    const bar = new THREE.BoxGeometry(0.000085, long, 0.00005);
    bar.translate(0, rMid, 0);
    bar.rotateZ(a - Math.PI / 2);
    bar.translate(0, 0, arcZ - 0.000012);
    acc.add('gold', bar);
  }

  // Central hub (lathe), rear face at z = -0.00606, top at z = -0.00534.
  const hub = latheZ(
    [
      [0.0025, Z.rotorHubRear],
      [0.00328, Z.rotorHubRear],
      [0.00364, Z.rotorHubRear + 0.0001],
      [0.00364, -0.00582],
      [0.00336, -0.00572],
      [0.00336, -0.0055],
      [0.00356, -0.00544],
      [0.00356, Z.rotorHubFront],
      [0.0025, Z.rotorHubFront],
    ],
    48,
  );
  acc.add('gold', hub);
  // Thin polished gold collar lip around the hub crown.
  acc.add('gold', new THREE.TorusGeometry(0.00336, 0.000035, 6, 48).translate(0, 0, -0.00574));

  // Ball bearing on the rear face of the hub: outer race, inner race, 8 balls, dark seal.
  const ringShape2 = (ro: number, ri: number): THREE.Shape => {
    const s = new THREE.Shape();
    s.absarc(0, 0, ro, 0, TAU, false);
    addCircleHole(s, 0, 0, ri);
    return s;
  };
  acc.add(
    'polishedSteel',
    extrudeZ(ringShape2(0.00262, 0.00162), {
      thickness: 0.00016,
      z: -0.00614,
      bevel: 0.00003,
      bevelSize: 0.000024,
      bevelSegments: 2,
      curveSegments: 36,
    }),
  );
  acc.add(
    'polishedSteel',
    extrudeZ(ringShape2(0.0014, 0.00113), {
      thickness: 0.00014,
      z: -0.00617,
      bevel: 0.000026,
      bevelSize: 0.00002,
      bevelSegments: 2,
      curveSegments: 28,
    }),
  );
  for (let i = 0; i < 8; i++) {
    const a = (i + 0.5) * (TAU / 8);
    acc.add(
      'polishedSteel',
      new THREE.SphereGeometry(0.000105, 10, 8).translate(Math.cos(a) * 0.00151, Math.sin(a) * 0.00151, -0.00628),
    );
  }
  acc.add('dark', extrudeZ(ringShape2(0.00112, 0.00095), { thickness: 0.00005, z: -0.006195, curveSegments: 24 }));

  // Two rotor screws on the weight (they belong to the rotor and spin with it; not part of `fasteners`).
  for (const [angDeg, rad] of [
    [226, 0.00685],
    [314, 0.00685],
  ] as const) {
    const p = polarVec(rad, angDeg);
    const g = slottedScrewLocal({
      headR: 0.00046,
      headH: 0.00012,
      slotW: 0.00012,
      shankR: 0.0002,
      shankL: 0.00035,
      angle: ctx.rng() * Math.PI,
    });
    g.rotateX(Math.PI);
    g.translate(p[0], p[1], arcZ - 0.00012);
    acc.add('polishedSteel', g);
    ctx.fasteners.push({ x: p[0], y: p[1], z: arcZ, dir: -1, headR: 0.00046, headH: 0.00012, host: 'rotor', note: 'rotor weight fixing' });
  }

  // Centre bearing jewel in a gold chaton, facing the caseback (this is the rearmost point: z ≈ -0.00640).
  const j = jewelAt(0, 0, Z.rotorHubRear, -1, 'big', 12);
  acc.add('ruby', j.ruby);
  acc.add('gold', j.chaton);
  ctx.jewels.push({ x: 0, y: 0, z: Z.rotorHubRear, facing: -1, size: 'big', host: 'rotor' });

  const rotor = addPart(ctx, 'rotor', 'rear', EXPLODE.rotor, acc, {
    meta: { spinsAbout: 'z at watch centre', description: 'Brushed-gold semicircular winding rotor with ball bearing' },
  });
  addSpin(ctx, rotor, 'z', 'continuous', 0.85, { phase: 0.4 });
}

/* ========================================================================== *
 *  AUTOMATIC MODULE — Geneva-striped plate, reversers, reduction wheel, posts
 * ========================================================================== */

function buildAutomaticModule(ctx: BuildCtx): void {
  const acc = new PartAcc('automaticModule');

  // Base plate r 0.0086 with three lightening windows.
  const plate = new THREE.Shape();
  plate.absarc(0, 0, 0.0086, 0, TAU, false);
  addCircleHole(plate, 0.0041, 0.0007, 0.00155);
  addCircleHole(plate, 0.0044, -0.0031, 0.00135);
  addCircleHole(plate, -0.005, -0.002, 0.0013);
  const info = shapeInfo(plate, 14);
  acc.add(
    'steel',
    extrudeZ(plate, {
      thickness: 0.00046,
      z: Z.autoPlate,
      bevel: 0.00007,
      bevelSize: 0.00006,
      bevelSegments: 2,
      curveSegments: 48,
    }),
  );

  // Côtes de Genève on the rear face (z = -0.00478, facing -Z).
  const ribs = genevaRibs(info, {
    angleDeg: 58,
    spacing: 0.0007,
    width: 0.0005,
    height: 0.00004,
    z: Z.autoPlate - 0.00023,
    up: -1,
    margin: 0.00016,
  });
  for (const r of ribs) acc.add('steel', r);

  // Raised boss rings around the two reverser seats + a decorative flange ring on the rear face.
  for (const [cx, cy, rr] of [
    [PIV.R1[0], PIV.R1[1], 0.00186],
    [PIV.R2[0], PIV.R2[1], 0.00158],
  ] as const) {
    const s = new THREE.Shape();
    s.absarc(cx, cy, rr, 0, TAU, false);
    addCircleHole(s, cx, cy, rr - 0.00028);
    acc.add(
      'steel',
      extrudeZ(s, { thickness: 0.00005, z: Z.autoPlate - 0.000245, bevel: 0.000018, bevelSize: 0.000014, curveSegments: 36 }),
    );
  }

  // Three mounting posts down to the main plate (part of the automatic module sub-assembly).
  for (const [px, py] of [
    [0.0058, 0.0038],
    [-0.0002, 0.0066],
    [0.0046, -0.0048],
  ] as const) {
    acc.add('steel', postGeometry(px, py, -0.00433, -0.00294, 0.00042, 16));
    acc.add('steel', cylZ(0.00062, -0.00434, -0.00425, { seg: 20, chamfer: 0.00003 }).translate(px, py, 0));
  }

  // Six rear-facing slotted screws (steel, merged into this part; not counted in `fasteners`).
  const rearScrewSpots: Array<[number, number]> = [
    [0.0064, 0.0018],
    [0.0009, 0.006],
    [-0.0046, 0.0044],
    [-0.0062, -0.0004],
    [0.0056, -0.0052],
    [0.0026, -0.0018],
  ];
  for (const [sx, sy] of rearScrewSpots) {
    const spec: ScrewSpec = {
      x: sx,
      y: sy,
      z: Z.autoPlate - 0.00023,
      dir: -1,
      angle: ctx.rng() * Math.PI,
      headR: 0.00056,
      headH: 0.00014,
    };
    acc.add('steel', screwGeometry(spec));
    ctx.fasteners.push({ ...spec, headR: 0.00056, headH: 0.00014, host: 'automaticModule', note: 'automatic module rear' });
  }

  // Two host-attached rear jewels (facing the caseback) on solid plate areas.
  for (const [jx, jy] of [
    [-0.0058, 0.0022],
    [0.0016, -0.006],
  ] as const) {
    const j = jewelAt(jx, jy, Z.autoPlate - 0.00023, -1, 'standard', ctx.rng() * 360);
    acc.add('ruby', j.ruby);
    acc.add('gold', j.chaton);
    ctx.jewels.push({ x: jx, y: jy, z: Z.autoPlate - 0.00023, facing: -1, size: 'standard', host: 'automaticModule' });
  }

  addPart(ctx, 'automaticModule', 'rear', EXPLODE.auto, acc, {
    meta: { description: 'Automatic winding module plate with Geneva stripes and three posts' },
  });

  // --- Reverser wheel A (24T, polished steel) ------------------------------------------------
  {
    const accR = new PartAcc('reverserWheelA');
    const rp = 0.0016;
    const shape = gearShape(24, rp, { holes: ringHoles(4, 0.00086, 0.00025, 20) });
    accR.add(
      'polishedSteel',
      extrudeZ(shape, { thickness: 0.00022, z: Z.reverser, bevel: 0.000026, bevelSize: 0.000022, bevelSegments: 1, curveSegments: 10 }),
    );
    accR.add('polishedSteel', cylZ(0.00044, Z.reverser - 0.00011, Z.reverser + 0.00022, { seg: 20, chamfer: 0.000035 }));
    accR.add('polishedSteel', cylZ(0.00025, Z.reverser + 0.00022, Z.reverser + 0.00027, { seg: 16, chamfer: 0.00002 }));
    accR.add('polishedSteel', new THREE.TorusGeometry(0.00124, 0.000035, 6, 32).translate(0, 0, Z.reverser - 0.000115));
    const rwA = addPart(ctx, 'reverserWheelA', 'rear', EXPLODE.auto, accR, {
      pivot: [PIV.R1[0], PIV.R1[1], 0],
      meta: { description: '24-tooth reverser wheel A' },
    });
    addSpin(ctx, rwA, 'z', 'continuous', 2.1, { phase: 0.3 });
  }

  // --- Reverser wheel B (20T, polished steel) ------------------------------------------------
  {
    const accR = new PartAcc('reverserWheelB');
    const rp = 0.0013;
    const shape = gearShape(20, rp, { holes: ringHoles(4, 0.00069, 0.00019, 45) });
    accR.add(
      'polishedSteel',
      extrudeZ(shape, { thickness: 0.00022, z: Z.reverser, bevel: 0.000024, bevelSize: 0.00002, bevelSegments: 1, curveSegments: 10 }),
    );
    accR.add('polishedSteel', cylZ(0.00037, Z.reverser - 0.00011, Z.reverser + 0.00022, { seg: 20, chamfer: 0.00003 }));
    accR.add('polishedSteel', cylZ(0.00021, Z.reverser + 0.00022, Z.reverser + 0.00027, { seg: 14, chamfer: 0.00002 }));
    accR.add('polishedSteel', new THREE.TorusGeometry(0.00099, 0.00003, 6, 28).translate(0, 0, Z.reverser - 0.000115));
    const rwB = addPart(ctx, 'reverserWheelB', 'rear', EXPLODE.auto, accR, {
      pivot: [PIV.R2[0], PIV.R2[1], 0],
      meta: { description: '20-tooth reverser wheel B' },
    });
    addSpin(ctx, rwB, 'z', 'continuous', -2.58, { phase: 0.1 });
  }

  // --- Automatic reduction wheel (48T, gold) on the front face of the module ----------------
  {
    const accW = new PartAcc('automaticWheel');
    const rp = 0.0021;
    const shape = gearShape(48, rp, { holes: ringHoles(6, 0.00122, 0.00032, 15) });
    accW.add(
      'gold',
      extrudeZ(shape, { thickness: 0.0002, z: Z.autoWheel, bevel: 0.000028, bevelSize: 0.000024, bevelSegments: 2, curveSegments: 12 }),
    );
    accW.add('gold', cylZ(0.00062, Z.autoWheel - 0.0001, Z.autoWheel + 0.00013, { seg: 24, chamfer: 0.00004 }));
    accW.add('gold', cylZ(0.00034, Z.autoWheel + 0.00013, Z.autoWheel + 0.0002, { seg: 18, chamfer: 0.00003 }));
    // small driving pinion reaching back toward the reversing works
    const pin = gearShape(10, 0.00055, { profile: 'pinion' });
    accW.add(
      'gold',
      extrudeZ(pin, { thickness: 0.00026, z: Z.autoWheel - 0.00022, bevel: 0.000022, bevelSize: 0.00002, curveSegments: 8 }),
    );
    // three raised arcs on the front face
    for (const [aStart, aEnd] of [
      [15, 95],
      [135, 215],
      [255, 335],
    ] as const) {
      const arc = polygonShape(arcBand(0.00138, 0.00156, aStart * DEG, aEnd * DEG, 18));
      accW.add(
        'gold',
        extrudeZ(arc, { thickness: 0.000045, z: Z.autoWheel + 0.000115, bevel: 0.000016, bevelSize: 0.000012, curveSegments: 8 }),
      );
    }
    const autoWheel = addPart(ctx, 'automaticWheel', 'rear', EXPLODE.auto, accW, {
      pivot: [PIV.AW[0], PIV.AW[1], 0],
      meta: { description: '48-tooth automatic reduction wheel on the front face of the automatic module' },
    });
    addSpin(ctx, autoWheel, 'z', 'continuous', 1.72, { phase: 0.8 });
  }
}

/* ========================================================================== *
 *  SPACER RING
 * ========================================================================== */

function buildSpacerRing(ctx: BuildCtx): void {
  const acc = new PartAcc('spacerRing');
  const s = new THREE.Shape();
  s.absarc(0, 0, 0.01425, 0, TAU, false);
  addCircleHole(s, 0, 0, 0.01348);
  // three small locating holes inside the band (kept fully inside the ring so the outer rim
  // stays a clean circle at r 0.01425; a circle crossing the outer contour breaks triangulation)
  for (const ang of [20, 140, 260]) {
    const p = polarVec(0.01387, ang);
    addCircleHole(s, p[0], p[1], 0.0003);
  }
  acc.add(
    'steel',
    extrudeZ(s, {
      thickness: 0.00024,
      z: Z.spacer,
      bevel: 0.00005,
      bevelSize: 0.000045,
      bevelSegments: 2,
      curveSegments: 56,
    }),
  );
  // three raised locating pads on the rear face (toward the automatic module)
  for (const ang of [100, 220, 340]) {
    const p = polarVec(0.01386, ang);
    acc.add('steel', cylZ(0.0003, Z.spacer - 0.00012, Z.spacer - 0.00016, { seg: 16, chamfer: 0.00002 }).translate(p[0], p[1], 0));
  }
  addPart(ctx, 'spacerRing', 'rear', EXPLODE.spacer, acc, {
    meta: { description: 'Movement spacer ring, r 0.01348–0.01425, sits between case middle and main plate' },
  });
}

/* ========================================================================== *
 *  WINDING — crown wheel, ratchet wheel, winding stem from +X
 * ========================================================================== */

function buildWinding(ctx: BuildCtx): void {
  // --- Ratchet wheel (62T saw-tooth, gold) on the barrel arbor, z -0.00355..-0.00333 -------
  {
    const acc = new PartAcc('ratchetWheel');
    const rp = 0.00341;
    const shape = gearShape(62, rp, { profile: 'ratchet', addendum: 0.00014, dedendum: 0.00013 });
    acc.add(
      'gold',
      extrudeZ(shape, { thickness: 0.00022, z: Z.winding, bevel: 0.000026, bevelSize: 0.000022, bevelSegments: 1, curveSegments: 12 }),
    );
    // rear face (visible toward caseback at z = -0.00355): stepped hub, six radial ribs, screw
    const rear = Z.winding - 0.00011;
    acc.add('gold', cylZ(0.00115, rear, rear - 0.00014, { seg: 32, chamfer: 0.00004 }));
    acc.add('gold', cylZ(0.00068, rear - 0.00014, rear - 0.0002, { seg: 24, chamfer: 0.00003 }));
    for (let i = 0; i < 6; i++) {
      const a = i * 60 * DEG + 15 * DEG;
      const bar = new THREE.BoxGeometry(0.00024, 0.0018, 0.000045);
      bar.translate(0, 0.00212, 0);
      bar.rotateZ(a - Math.PI / 2);
      bar.translate(0, 0, rear - 0.000022);
      acc.add('gold', bar);
    }
    const hubScrew = slottedScrewLocal({
      headR: 0.0005,
      headH: 0.00014,
      slotW: 0.00013,
      shankR: 0.00022,
      shankL: 0.0003,
      angle: 0.5,
    });
    hubScrew.rotateX(Math.PI);
    hubScrew.translate(0, 0, rear - 0.0002 - 0.00014);
    acc.add('gold', hubScrew);
    // front face boss (toward mainplate)
    acc.add('gold', cylZ(0.0009, Z.winding + 0.00011, Z.winding + 0.00016, { seg: 28, chamfer: 0.00003 }));
    const ratchet = addPart(ctx, 'ratchetWheel', 'mainplateDeck', EXPLODE.mainDeck, acc, {
      pivot: [PIV.B[0], PIV.B[1], 0],
      meta: { description: '62-tooth saw-tooth ratchet wheel on the barrel arbor' },
    });
    addSpin(ctx, ratchet, 'z', 'continuous', 0.62, { phase: 0.2 });
  }

  // --- Crown wheel (40T, polished steel) at (+0.00108, 0), same winding plane ----------------
  {
    const acc = new PartAcc('crownWheel');
    const rp = 0.0022;
    const shape = gearShape(40, rp, { holes: ringHoles(5, 0.00128, 0.00036, 18) });
    acc.add(
      'polishedSteel',
      extrudeZ(shape, { thickness: 0.00022, z: Z.winding, bevel: 0.000028, bevelSize: 0.000024, bevelSegments: 2, curveSegments: 12 }),
    );
    const rear = Z.winding - 0.00011;
    acc.add('polishedSteel', cylZ(0.00082, rear, rear - 0.00011, { seg: 28, chamfer: 0.000035 }));
    acc.add('polishedSteel', cylZ(0.00046, rear - 0.00011, rear - 0.00015, { seg: 20, chamfer: 0.000025 }));
    // crown-wheel face teeth ring (contrate hint): a fine bevel band around the rim
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * TAU;
      const tooth = new THREE.BoxGeometry(0.00016, 0.0003, 0.00011);
      tooth.translate(0, 0.0019, 0);
      tooth.rotateZ(a - Math.PI / 2);
      tooth.translate(0, 0, rear - 0.00002);
      acc.add('polishedSteel', tooth);
    }
    const hubScrew = slottedScrewLocal({
      headR: 0.00046,
      headH: 0.00013,
      slotW: 0.00012,
      shankR: 0.0002,
      shankL: 0.0003,
      angle: 2.1,
    });
    hubScrew.rotateX(Math.PI);
    hubScrew.translate(0, 0, rear - 0.00015 - 0.00013);
    acc.add('polishedSteel', hubScrew);
    acc.add('polishedSteel', cylZ(0.00072, Z.winding + 0.00011, Z.winding + 0.00016, { seg: 26, chamfer: 0.00003 }));
    const crown = addPart(ctx, 'crownWheel', 'mainplateDeck', EXPLODE.mainDeck, acc, {
      pivot: [PIV.CW[0], PIV.CW[1], 0],
      meta: { description: '40-tooth crown wheel meshing with the ratchet wheel and stem pinion' },
    });
    addSpin(ctx, crown, 'z', 'continuous', -0.93, { phase: 1.1 });
  }

  // --- Winding stem from +X (local origin at its mid-point; object sits on the winding axis) --
  {
    const acc = new PartAcc('windingStem');
    const x0 = 0.00255;
    const x1 = 0.01385;
    const mid = (x0 + x1) / 2; // 0.0082
    const L = mid - x0; // half length 0.00565
    // Convert a Z-axis lathe/geometry piece into an X-axis piece at local x = px.
    const alongX = (g: THREE.BufferGeometry, px: number): THREE.BufferGeometry => {
      g.rotateY(Math.PI / 2);
      g.translate(px, 0, 0);
      return g;
    };
    // main shaft
    acc.add('polishedSteel', alongX(cylZ(0.00024, -L, L, { seg: 20, chamfer: 0.00004 }), 0));
    // square winding coupling at the inner end
    const sq = new THREE.BoxGeometry(0.0009, 0.00034, 0.00034);
    sq.translate(-L + 0.00046, 0, 0);
    acc.add('polishedSteel', sq);
    acc.add('polishedSteel', alongX(cylZ(0.00032, -0.00005, 0.00005, { seg: 20, chamfer: 0.00002 }), -L + 0.00094));
    // winding pinion (8 leaves) at world x 0.00372 -> local x -0.00448
    const pinionLocal = -0.00448;
    acc.add(
      'polishedSteel',
      alongX(
        extrudeZ(gearShape(8, 0.00044, { profile: 'pinion' }), {
          thickness: 0.00034,
          z: 0,
          bevel: 0.000026,
          bevelSize: 0.000022,
          bevelSegments: 1,
          curveSegments: 8,
        }),
        pinionLocal,
      ),
    );
    acc.add('polishedSteel', alongX(cylZ(0.00032, -0.00024, 0.00024, { seg: 18, chamfer: 0.00003 }), pinionLocal));
    // clutch wheel (10 leaves) sliding beside it
    const clutchLocal = -0.00356;
    acc.add(
      'polishedSteel',
      alongX(
        extrudeZ(gearShape(10, 0.0006, { profile: 'pinion' }), {
          thickness: 0.0004,
          z: 0,
          bevel: 0.000026,
          bevelSize: 0.000022,
          bevelSegments: 1,
          curveSegments: 8,
        }),
        clutchLocal,
      ),
    );
    acc.add('polishedSteel', alongX(cylZ(0.00036, -0.00034, 0.00034, { seg: 18, chamfer: 0.00003 }), clutchLocal));
    // collar + lever groove
    acc.add('polishedSteel', alongX(cylZ(0.00046, -0.00009, 0.00009, { seg: 22, chamfer: 0.00004 }), -0.00298));
    acc.add('polishedSteel', alongX(new THREE.TorusGeometry(0.00025, 0.000045, 6, 20), -0.00276));
    // threaded section toward the crown: core + 15 thread rings
    acc.add('polishedSteel', alongX(cylZ(0.0003, 0.0017, 0.0047, { seg: 18, chamfer: 0.00004 }), 0));
    for (let i = 0; i < 15; i++) {
      const tx = 0.00186 + i * 0.0002;
      acc.add('polishedSteel', alongX(new THREE.TorusGeometry(0.00025, 0.000052, 5, 14), tx));
    }
    // tapered nose at the crown end (stays inside the 14.4 mm XY radius)
    acc.add('polishedSteel', alongX(cylZ(0.0002, 0.0047, L, { seg: 18, chamfer: 0.00004, rTop: 0.00014 }), 0));
    const stem = addPart(ctx, 'windingStem', 'mainplateDeck', EXPLODE.mainDeck, acc, {
      pivot: [mid, 0, Z.winding],
      meta: { description: 'Winding stem along +X with square coupling, winding pinion, clutch wheel and thread', length: x1 - x0 },
    });
    addSpin(ctx, stem, 'x', 'continuous', 5.0, { phase: 0 });
  }
}

/* ========================================================================== *
 *  MAIN PLATE — r 0.01280, seven lightening windows, perlage, rear jewels/screws
 * ========================================================================== */

function buildMainplate(ctx: BuildCtx): void {
  const acc = new PartAcc('mainplate');
  const R = 0.0128;
  const plate = new THREE.Shape();
  plate.absarc(0, 0, R, 0, TAU, false);
  const windows: Array<[number, number, number]> = [
    [0.002, 0.0012, 0.001],
    [0.0072, 0.0004, 0.00115],
    [0.0002, -0.0026, 0.0012],
    [-0.0026, -0.0009, 0.00135],
    [0.0075, -0.0046, 0.00125],
    [-0.0016, 0.0048, 0.00105],
    [0.0039, 0.0054, 0.001],
    // winding trench at 3 o'clock: clears the crown-wheel train / stem pinion (which ride in the
    // gap behind the main plate) and reveals the underside of the fourth wheel from the rear
    [0.0044, 0.0001, 0.00155],
  ];
  for (const [wx, wy, wr] of windows) addCircleHole(plate, wx, wy, wr);
  // a shallow circular relief groove near the rim is suggested by a raised ring on the rear face
  const info = shapeInfo(plate, 28);
  acc.add(
    'steel',
    extrudeZ(plate, {
      thickness: 0.00088,
      z: Z.mainplate,
      bevel: 0.00007,
      bevelSize: 0.00006,
      bevelSegments: 2,
      curveSegments: 64,
    }),
  );

  const rear = Z.mainplate - 0.00044; // -0.00294
  const front = Z.mainplate + 0.00044; // -0.00206

  // Perlage across the rear face: hex-packed circular graining rings, masked by windows + pivots.
  const pivots: ReadonlyArray<readonly [number, number]> = [PIV.C, PIV.B, PIV.T, PIV.F, PIV.E, PIV.P, PIV.K];
  const per = perlage({
    radius: 0.0121,
    z: rear,
    facing: -1,
    spacing: 0.00112,
    ringRadii: [0.00042],
    tube: 0.000026,
    accept: (x, y) => {
      if (Math.hypot(x, y) > 0.0119) return false;
      if (!insideShape(info, x, y)) return false;
      for (const [px, py] of pivots) if (Math.hypot(x - px, y - py) < 0.00108) return false;
      return true;
    },
    phase: 0.35,
  });
  for (const g of per) acc.add('steel', g);

  // Perlage on the dial-side face as well: visible in the open field around the bridges, so the
  // main plate never reads as a blank disc when the dial is exploded away.
  const perFront = perlage({
    radius: 0.01215,
    z: front,
    facing: 1,
    spacing: 0.00112,
    ringRadii: [0.00042],
    tube: 0.000026,
    accept: (x, y) => {
      if (Math.hypot(x, y) > 0.01195) return false;
      if (!insideShape(info, x, y)) return false;
      for (const [px, py] of pivots) if (Math.hypot(x - px, y - py) < 0.00108) return false;
      return true;
    },
    phase: 0.85,
  });
  for (const g of perFront) acc.add('steel', g);

  // Raised machined rim ring on the rear face (r 0.01235..0.0125).
  {
    const s = new THREE.Shape();
    s.absarc(0, 0, 0.01252, 0, TAU, false);
    addCircleHole(s, 0, 0, 0.01236);
    acc.add(
      'steel',
      extrudeZ(s, { thickness: 0.000045, z: rear - 0.000024, bevel: 0.000016, bevelSize: 0.000014, curveSegments: 72 }),
    );
  }
  // Front face edge step (seats the spacer / bridges visually).
  {
    const s = new THREE.Shape();
    s.absarc(0, 0, 0.01245, 0, TAU, false);
    addCircleHole(s, 0, 0, 0.01208);
    acc.add(
      'steel',
      extrudeZ(s, { thickness: 0.00004, z: front + 0.00002, bevel: 0.000014, bevelSize: 0.000012, curveSegments: 72 }),
    );
  }

  // Four rear-facing slotted rim screws (merged into the main plate steel mesh).
  for (const ang of [28, 118, 208, 298]) {
    const p = polarVec(0.01175, ang);
    const spec: ScrewSpec = {
      x: p[0],
      y: p[1],
      z: rear,
      dir: -1,
      angle: ctx.rng() * Math.PI,
      headR: 0.00058,
      headH: 0.00015,
    };
    acc.add('steel', screwGeometry(spec));
    ctx.fasteners.push({ ...spec, headR: 0.00058, headH: 0.00015, host: 'mainplate', note: 'main plate rear rim' });
  }

  // Six rear-facing pivot jewels in gold chatons on the main plate.
  for (const [label, p] of [
    ['center', PIV.C],
    ['barrel', PIV.B],
    ['third', PIV.T],
    ['fourth', PIV.F],
    ['escape', PIV.E],
    ['balance', PIV.K],
  ] as const) {
    const size: JewelSize = label === 'center' || label === 'balance' ? 'big' : 'standard';
    const j = jewelAt(p[0], p[1], rear, -1, size, ctx.rng() * 360);
    acc.add('ruby', j.ruby);
    acc.add('gold', j.chaton);
    ctx.jewels.push({ x: p[0], y: p[1], z: rear, facing: -1, size, host: 'mainplate' });
  }
  // Front-facing lower balance jewel (on the dial-side main-plate surface at K) — the balance
  // staff's lower pivot runs in this chaton, so the regulating organ is supported on both ends.
  {
    const jf = jewelAt(PIV.K[0], PIV.K[1], front, 1, 'big', 18);
    acc.add('ruby', jf.ruby);
    acc.add('gold', jf.chaton);
    ctx.jewels.push({ x: PIV.K[0], y: PIV.K[1], z: front, facing: 1, size: 'big', host: 'mainplate' });
  }

  addPart(ctx, 'mainplate', 'mainplateDeck', EXPLODE.mainDeck, acc, {
    meta: { radius: R, description: 'Main plate with seven lightening windows, perlage and six lower pivot jewels' },
  });
}


/* ========================================================================== *
 *  BARREL + MAINSPRING, BARREL ARBOR
 * ========================================================================== */

function buildBarrel(ctx: BuildCtx): void {
  const acc = new PartAcc('barrel');
  const bx = PIV.B[0];
  const by = PIV.B[1];

  // Geometry is local to the barrel pivot (the part object is positioned at PIV.B); the z values
  // are the assembled stack heights. 80-tooth gear ring (module 0.0001, pitch r 0.0040).
  const teeth = gearShape(80, 0.004, { holes: [{ x: 0, y: 0, r: 0.00362 }] });
  acc.add(
    'gold',
    extrudeZ(teeth, { thickness: 0.00032, z: Z.barrelTeeth, bevel: 0.00003, bevelSize: 0.000026, bevelSegments: 2, curveSegments: 12 }),
  );

  // Drum bottom disc, drum wall ring and top lip ring (open toward the dial to reveal the mainspring).
  const ringShape = (ro: number, ri: number): THREE.Shape => {
    const s = new THREE.Shape();
    s.absarc(0, 0, ro, 0, TAU, false);
    addCircleHole(s, 0, 0, ri);
    return s;
  };
  acc.add('gold', cylZ(0.00362, Z.barrelBottom, -0.00185, { seg: 64, chamfer: 0.00003 }));
  acc.add(
    'gold',
    extrudeZ(ringShape(0.00382, 0.0036), {
      thickness: 0.00084,
      z: Z.barrelDrum,
      bevel: 0.000045,
      bevelSize: 0.000038,
      bevelSegments: 2,
      curveSegments: 64,
    }),
  );
  acc.add(
    'gold',
    extrudeZ(ringShape(0.0038, 0.00342), {
      thickness: 0.000095,
      z: Z.barrelLip,
      bevel: 0.000028,
      bevelSize: 0.000022,
      bevelSegments: 2,
      curveSegments: 64,
    }),
  );
  // Engraved-look rings/dashes on the rear face of the drum (visible through the main plate
  // windows from the caseback) + three small grip notches on the lip.
  const rear = Z.barrelBottom - 0.00001;
  for (const [r, w] of [
    [0.00186, 0.00013],
    [0.00212, 0.00007],
  ] as const) {
    const s = ringShape(r + w / 2, r - w / 2);
    acc.add('gold', extrudeZ(s, { thickness: 0.000035, z: rear - 0.000012, bevel: 0.000012, bevelSize: 0.00001, curveSegments: 48 }));
  }
  for (let i = 0; i < 8; i++) {
    const a = i * 45 * DEG;
    const bar = new THREE.BoxGeometry(0.0001, 0.00042, 0.000035);
    bar.translate(0, 0.00135, 0);
    bar.rotateZ(a - Math.PI / 2);
    bar.translate(0, 0, rear - 0.000012);
    acc.add('gold', bar);
  }
  for (let i = 0; i < 3; i++) {
    const a = (i * 120 + 30) * DEG;
    const notch = new THREE.BoxGeometry(0.00022, 0.00016, 0.00004);
    notch.translate(0, 0.0036, 0);
    notch.rotateZ(a - Math.PI / 2);
    notch.translate(0, 0, Z.barrelLip + 0.00005);
    acc.add('gold', notch);
  }

  // Mainspring: 7.2-turn flat spiral ribbon (r 0.00108 -> 0.00358), steel, inside the drum.
  const spring = spiralRibbon({
    r0: 0.00108,
    r1: 0.00358,
    turns: 7.2,
    thickness: 0.00011,
    height: 0.0005,
    z: -0.00155,
    phase: 0.55,
    segsPerTurn: 44,
  });
  acc.add('polishedSteel', spring);
  // inner arbor hook + outer bridle block
  const hook = new THREE.BoxGeometry(0.00026, 0.00013, 0.0005);
  hook.translate(0.0011, 0, -0.00155);
  hook.rotateZ(0.55 + 0.3);
  acc.add('polishedSteel', hook);
  const bridleA = (0.55 + 7.2 * TAU) % TAU;
  const bridle = new THREE.BoxGeometry(0.00034, 0.00012, 0.0005);
  bridle.translate(0.00348, 0, -0.00155);
  bridle.rotateZ(bridleA - 0.12);
  acc.add('polishedSteel', bridle);

  const barrel = addPart(ctx, 'barrel', 'barrel', EXPLODE.barrel, acc, {
    pivot: [bx, by, 0],
    meta: { description: '80-tooth barrel drum (gold) with exposed 7.2-turn mainspring ribbon (steel)' },
  });
  addSpin(ctx, barrel, 'z', 'continuous', 0.17, { phase: 0.6 });
}

function buildBarrelArbor(ctx: BuildCtx): void {
  const acc = new PartAcc('barrelArbor');
  const bx = PIV.B[0];
  const by = PIV.B[1];
  // Main arbor shaft from the ratchet seat (rear) up through the barrel to the bridge pivot.
  acc.add('polishedSteel', cylZ(0.00041, -0.00362, -0.001, { seg: 20, chamfer: 0.00004 }));
  // Winding square at the rear (under the ratchet wheel hub).
  acc.add('polishedSteel', new THREE.BoxGeometry(0.00058, 0.00058, 0.0002).translate(0, 0, -0.0037));
  acc.add('polishedSteel', cylZ(0.00083, -0.0036, -0.00328, { seg: 28, chamfer: 0.00004 }));
  // Barrel seat collar + inner hook boss inside the drum
  acc.add('polishedSteel', cylZ(0.00078, -0.00204, -0.00194, { seg: 28, chamfer: 0.00003 }));
  acc.add('polishedSteel', cylZ(0.00068, -0.00186, -0.0013, { seg: 24, chamfer: 0.00003 }));
  acc.add('polishedSteel', new THREE.BoxGeometry(0.00022, 0.00016, 0.00042).translate(0.00092, 0, -0.00155));
  // Upper pivot: long staff up into the barrel bridge jewel (tip reaches into the ruby bore)
  acc.add('polishedSteel', cylZ(0.0002, -0.001, 0.00086, { seg: 14, chamfer: 0.00004, rTop: 0.00016 }));
  acc.add('polishedSteel', cylZ(0.00016, 0.00086, 0.00111, { seg: 12, chamfer: 0.000025, rTop: 0.00009 }));
  acc.add('polishedSteel', new THREE.TorusGeometry(0.00048, 0.00004, 6, 24).translate(0, 0, -0.00101));

  const arbor = addPart(ctx, 'barrelArbor', 'barrel', EXPLODE.barrel, acc, {
    pivot: [bx, by, 0],
    meta: { description: 'Barrel arbor: winding square, ratchet seat, hook boss and upper pivot' },
  });
  addSpin(ctx, arbor, 'z', 'continuous', 0.62, { phase: 0.2 });
}

/* ========================================================================== *
 *  GOING TRAIN — centre, third, fourth wheels + escape wheel
 * ========================================================================== */

interface TrainWheelSpec {
  id: string;
  center: readonly [number, number];
  offset: number;
  material: 'gold' | 'polishedSteel';
  teeth: number;
  wheelRp: number;
  wheelZ: number;
  wheelT: number;
  wheelBevel: number;
  gearOptions?: GearOptions;
  holes: HoleCircle[];
  hubR: number;
  pinion: { leaves: number; rp: number; z0: number; z1: number } | null;
  pivotTop: number;
  spinSpeed: number;
  spinPhase: number;
  description: string;
  extra?: (acc: PartAcc) => void;
}

function buildTrainWheel(ctx: BuildCtx, s: TrainWheelSpec): THREE.Group {
  const acc = new PartAcc(s.id);
  const m = s.material;
  // Toothed wheel body with circular lightening holes
  const shape = gearShape(s.teeth, s.wheelRp, { ...(s.gearOptions ?? {}), holes: s.holes });
  acc.add(
    m,
    extrudeZ(shape, {
      thickness: s.wheelT,
      z: s.wheelZ,
      bevel: s.wheelBevel,
      bevelSize: s.wheelBevel * 0.85,
      bevelSegments: 2,
      curveSegments: 12,
    }),
  );
  const top = s.wheelZ + s.wheelT / 2;
  const bottom = s.wheelZ - s.wheelT / 2;
  // Hub, raised cap and rim-side lip
  acc.add(m, cylZ(s.hubR, bottom - 0.00005, top + 0.0001, { seg: 28, chamfer: 0.000045 }));
  acc.add(m, cylZ(s.hubR * 0.62, top + 0.0001, top + 0.00017, { seg: 22, chamfer: 0.000035 }));
  acc.add(m, new THREE.TorusGeometry(s.hubR + 0.00012, 0.000032, 6, 32).translate(0, 0, top + 0.000015));
  // Mesh rim band (slightly proud of the wheel top near the teeth root) for a machined look
  const rimR = s.gearOptions?.profile === 'escape' ? 0.0013 : s.wheelRp - 1.26 * ((2 * s.wheelRp) / s.teeth) - 0.00026;
  if (rimR > s.hubR + 0.0005) {
    acc.add(m, new THREE.TorusGeometry(rimR, 0.00004, 5, 64).translate(0, 0, top - 0.00002));
  }
  // Pinion + connecting collar
  if (s.pinion) {
    const p = s.pinion;
    const pShape = gearShape(p.leaves, p.rp, { profile: 'pinion' });
    const h = p.z1 - p.z0;
    acc.add(
      m,
      extrudeZ(pShape, {
        thickness: h,
        z: (p.z0 + p.z1) / 2,
        bevel: 0.000026,
        bevelSize: 0.000022,
        bevelSegments: 1,
        curveSegments: 8,
      }),
    );
    const cTop = p.z1 - 0.000006;
    const cBot = bottom + 0.000012;
    if (cTop > cBot + 0.00003) {
      acc.add(m, cylZ(p.rp * 1.42, cBot, cTop, { seg: 20, chamfer: 0.000025 }));
    }
    // pinion end cap
    acc.add(m, cylZ(p.rp * 0.85, Math.max(p.z1, top + 0.0001), Math.max(p.z1, top + 0.0001) + 0.00006, { seg: 18, chamfer: 0.000025 }));
  }
  // Upper pivot shaft up into its bridge jewel (tapered tip enters the ruby bore)
  acc.add(m, cylZ(0.00016, top + 0.00016, s.pivotTop, { seg: 12, chamfer: 0.000025, rTop: 0.00009 }));
  if (s.extra) s.extra(acc);

  const g = addPart(ctx, s.id, 'drive', s.offset, acc, {
    pivot: [s.center[0], s.center[1], 0],
    meta: {
      description: s.description,
      teeth: s.teeth,
      wheelPitchRadius: s.wheelRp,
      pinionLeaves: s.pinion?.leaves ?? 0,
    },
  });
  addSpin(ctx, g, 'z', 'continuous', s.spinSpeed, { phase: s.spinPhase });
  return g;
}

function buildGearTrain(ctx: BuildCtx): void {
  // CENTRE WHEEL — 64T, r 0.00352, module 0.00011; centre pinion 12L r 0.0006 (meshes barrel 80T)
  buildTrainWheel(ctx, {
    id: 'centerWheel',
    center: PIV.C,
    offset: EXPLODE.center,
    material: 'gold',
    teeth: 64,
    wheelRp: 0.00352,
    wheelZ: Z.centerWheel,
    wheelT: 0.00024,
    wheelBevel: 0.000034,
    holes: ringHoles(6, 0.00215, 0.00062, 0),
    hubR: 0.00095,
    pinion: { leaves: 12, rp: 0.0006, z0: -0.002, z1: -0.001 },
    pivotTop: 0.00111,
    spinSpeed: 0.36,
    spinPhase: 0.15,
    description: 'Centre wheel 64T + centre pinion 12L (takes drive from the 80T barrel)',
  });

  // THIRD WHEEL — 54T, r 0.00270, module 0.00010; third pinion 11L r 0.000605 (meshes centre wheel)
  buildTrainWheel(ctx, {
    id: 'thirdWheel',
    center: PIV.T,
    offset: EXPLODE.third,
    material: 'gold',
    teeth: 54,
    wheelRp: 0.0027,
    wheelZ: Z.thirdWheel,
    wheelT: 0.0002,
    wheelBevel: 0.00003,
    holes: ringHoles(5, 0.0017, 0.00055, 36),
    hubR: 0.00072,
    pinion: { leaves: 11, rp: 0.000605, z0: -0.00098, z1: -0.00036 },
    pivotTop: 0.00111,
    spinSpeed: -2.0944, // -0.36 * 64/11
    spinPhase: 0.5,
    description: 'Third wheel 54T + third pinion 11L (meshed with the 64T centre wheel)',
  });

  // FOURTH WHEEL — 60T, r 0.00300, module 0.00010; fourth pinion 10L r 0.0005 (meshes third wheel)
  buildTrainWheel(ctx, {
    id: 'fourthWheel',
    center: PIV.F,
    offset: EXPLODE.fourth,
    material: 'gold',
    teeth: 60,
    wheelRp: 0.003,
    wheelZ: Z.fourthWheel,
    wheelT: 0.0002,
    wheelBevel: 0.00003,
    holes: ringHoles(5, 0.00188, 0.00062, 18),
    hubR: 0.00078,
    pinion: { leaves: 10, rp: 0.0005, z0: -0.00068, z1: 0.00004 },
    pivotTop: 0.00111,
    spinSpeed: 11.3097, // 2.0944 * 54/10
    spinPhase: 0.2,
    description: 'Fourth (seconds) wheel 60T + fourth pinion 10L',
  });
}

function buildEscapeWheel(ctx: BuildCtx): void {
  buildTrainWheel(ctx, {
    id: 'escapeWheel',
    center: PIV.E,
    offset: EXPLODE.escape,
    material: 'polishedSteel',
    teeth: 20,
    wheelRp: 0.0017,
    wheelZ: Z.escapeWheel,
    wheelT: 0.00016,
    wheelBevel: 0.000024,
    gearOptions: { profile: 'escape', addendum: 0.00033, dedendum: 0.00028 },
    holes: ringHoles(5, 0.0009, 0.00022, 10),
    hubR: 0.00042,
    pinion: { leaves: 8, rp: 0.0004, z0: -0.0003, z1: 0.00036 },
    pivotTop: 0.00111,
    spinSpeed: 8,
    spinPhase: 0,
    description: '20-tooth Swiss-lever escape wheel (raked club teeth, 5 crossings) + escape pinion 8L',
    extra: (acc) => {
      // five raised spoke accents between hub and rim on the wheel top
      for (let i = 0; i < 5; i++) {
        const a = (i * 72 + 46) * DEG;
        const bar = new THREE.BoxGeometry(0.00009, 0.00046, 0.000035);
        bar.translate(0, 0.00088, 0);
        bar.rotateZ(a - Math.PI / 2);
        bar.translate(0, 0, Z.escapeWheel + 0.00008);
        acc.add('polishedSteel', bar);
      }
    },
  });
  // Escape wheel is the escapement's ticking wheel: 8 beats/s, half a tooth pitch (9°) per beat.
  const esc = ctx.root.getObjectByName('escapeWheel')!;
  const spin = ctx.spins.find((s) => s.id === 'escapeWheel');
  if (spin) {
    spin.mode = 'ratchet';
    spin.speed = 8;
    spin.stepAngle = -TAU / 40; // -9° per beat (20-tooth wheel: 40 beats per revolution)
    spin.phase = 0;
    esc.userData.spin = { axis: 'z', mode: 'ratchet', speed: 8, stepAngle: -TAU / 40, phase: 0 };
    esc.userData.beatsPerRevolution = 40;
  }
}

/* ========================================================================== *
 *  PALLET FORK — steel anchor with two arms, fork horns and two ruby stones
 * ========================================================================== */

/** Tapered bar with round caps through a polyline centreline (2D, metres). */
function curvedBarShape(center: readonly Vec2[], halfW: readonly number[]): THREE.Shape {
  const n = center.length;
  const left: Vec2[] = [];
  const right: Vec2[] = [];
  for (let i = 0; i < n; i++) {
    const p = center[i]!;
    const pa = center[Math.max(0, i - 1)]!;
    const pb = center[Math.min(n - 1, i + 1)]!;
    let tx = pb[0] - pa[0];
    let ty = pb[1] - pa[1];
    const l = Math.hypot(tx, ty) || 1;
    tx /= l;
    ty /= l;
    const nx = -ty;
    const ny = tx;
    const w = halfW[i]!;
    left.push([p[0] + nx * w, p[1] + ny * w]);
    right.push([p[0] - nx * w, p[1] - ny * w]);
  }
  const pts: Vec2[] = [];
  for (const p of left) pts.push(p);
  const endP = center[n - 1]!;
  const endW = halfW[n - 1]!;
  const tEnd = [center[n - 1]![0] - center[n - 2]![0], center[n - 1]![1] - center[n - 2]![1]];
  const aEnd = Math.atan2(tEnd[1]!, tEnd[0]!);
  for (let k = 1; k < 8; k++) {
    const a = aEnd + Math.PI / 2 - (Math.PI * k) / 8;
    pts.push([endP[0] + Math.cos(a) * endW, endP[1] + Math.sin(a) * endW]);
  }
  for (let i = n - 1; i >= 0; i--) pts.push(right[i]!);
  const stP = center[0]!;
  const stW = halfW[0]!;
  const tSt = [center[1]![0] - center[0]![0], center[1]![1] - center[0]![1]];
  const aSt = Math.atan2(tSt[1]!, tSt[0]!);
  for (let k = 1; k < 8; k++) {
    const a = aSt - Math.PI / 2 - (Math.PI * k) / 8;
    pts.push([stP[0] + Math.cos(a) * stW, stP[1] + Math.sin(a) * stW]);
  }
  return polygonShape(pts);
}

function buildPalletFork(ctx: BuildCtx): void {
  const acc = new PartAcc('palletFork');
  const px = PIV.P[0];
  const py = PIV.P[1];
  const ang = Math.atan2(PIV.K[1] - py, PIV.K[0] - px); // local +X points at the balance centre
  const local = (g: THREE.BufferGeometry): THREE.BufferGeometry => {
    g.rotateZ(ang);
    return g;
  };

  // Local frame: +X from the fork pivot P toward the balance centre K (P–K = 3.938 mm), so the
  // escape wheel centre sits at local (-1.450, 0) and the balance impulse jewel (r 0.94 mm from K)
  // sits at local x = 2.998 mm — in the notch between the fork horns below.
  // Lever + horns outline in local millimetres (notch half-gap 0.055–0.135 mm; horn tips at 3.17 mm).
  const leverPts = mmPts([
    [0.0, -0.5],
    [0.34, -0.48],
    [0.62, -0.27],
    [1.57, -0.27],
    [2.25, -0.185],
    [2.57, -0.29],
    [2.85, -0.46],
    [3.03, -0.49],
    [3.17, -0.41],
    [3.08, -0.27],
    [2.88, -0.135],
    [2.78, -0.055],
    [2.78, 0.055],
    [2.88, 0.135],
    [3.08, 0.27],
    [3.17, 0.41],
    [3.03, 0.49],
    [2.85, 0.46],
    [2.57, 0.29],
    [2.25, 0.185],
    [1.57, 0.27],
    [0.62, 0.27],
    [0.34, 0.48],
    [0.0, 0.5],
    [-0.36, 0.42],
    [-0.5, 0.0],
    [-0.36, -0.42],
  ]);
  acc.add('polishedSteel', local(extrudeZ(splineShape(leverPts), { thickness: 0.00013, z: Z.palletFork, bevel: 0.000028, bevelSize: 0.000022, bevelSegments: 2, curveSegments: 8 })));

  // Two anchor arms running almost perpendicular to the lever from the hub to the pallet stones.
  // The stones sit on the escape-wheel rim at r 1.75 mm from the wheel centre (E local = (-1.450, 0)),
  // at ±35°: local = (-1.450 + 1.75·cos35°, ±1.75·sin35°) = (-0.017, ±1.004) mm.
  const stoneX = -0.017 * MM;
  const stoneY = 1.004 * MM;
  for (const sign of [1, -1] as const) {
    const cl: Vec2[] = [
      [0.0, 0.06 * MM * sign],
      [0.03 * MM, 0.36 * MM * sign],
      [0.0, 0.68 * MM * sign],
      [-0.02 * MM, 0.95 * MM * sign],
    ];
    const hw = [0.25 * MM, 0.23 * MM, 0.2 * MM, 0.17 * MM];
    acc.add('polishedSteel', local(extrudeZ(curvedBarShape(cl, hw), { thickness: 0.00013, z: Z.palletFork, bevel: 0.000026, bevelSize: 0.00002, bevelSegments: 2, curveSegments: 8 })));
  }

  // Hub + pivot staff (tip enters the pallet-bridge jewel bore) + a small guard pin by the horns.
  acc.add('polishedSteel', local(cylZ(0.00047, Z.palletFork - 0.00009, Z.palletFork + 0.00011, { seg: 28, chamfer: 0.000045 })));
  acc.add('polishedSteel', local(cylZ(0.00015, 0.00012, 0.0009, { seg: 14, chamfer: 0.000035, rTop: 0.00014 })));
  acc.add('polishedSteel', local(cylZ(0.00014, 0.0009, 0.00111, { seg: 12, chamfer: 0.000025, rTop: 0.000085 })));
  acc.add('polishedSteel', local(cylZ(0.0001, Z.palletFork - 0.00014, Z.palletFork + 0.00007, { seg: 12, chamfer: 0.000025 }).translate(2.42 * MM, 0.25 * MM, 0)));

  // Two ruby pallet stones at the arm tips, dipping down into the escape-wheel tooth plane.
  {
    const eLocalX = -Math.hypot(PIV.E[0] - px, PIV.E[1] - py);
    const eLocalY = 0;
    for (const sign of [1, -1] as const) {
      const tipX = stoneX;
      const tipY = stoneY * sign;
      const stoneAng = Math.atan2(tipY - eLocalY, tipX - eLocalX);
      const stone = new THREE.BoxGeometry(0.0003, 0.00015, 0.00042);
      stone.translate(tipX, tipY, 0);
      stone.rotateZ(stoneAng + Math.PI / 2);
      stone.translate(0, 0, 0.000315);
      acc.add('ruby', local(stone));
    }
  }

  const fork = addPart(ctx, 'palletFork', 'drive', EXPLODE.fork, acc, {
    pivot: [px, py, 0],
    meta: {
      description: 'Pallet fork / anchor: 3.94 mm lever + fork horns to the balance impulse jewel, two ruby pallet stones on the escape-wheel rim',
      forkAxisAngleRad: ang,
      pivotDistanceToBalanceMm: 3.938,
      pivotDistanceToEscapeMm: 1.45,
      palletStoneRadiusMm: 1.75,
    },
  });
  addSpin(ctx, fork, 'z', 'oscillate', 4, { amplitude: 0.095, phase: 0 });
}


/* ========================================================================== *
 *  BALANCE — gold wheel with 3 spokes + 12 timing weights, staff, hairspring
 * ========================================================================== */

function buildBalance(ctx: BuildCtx): void {
  const kx = PIV.K[0];
  const ky = PIV.K[1];

  // --- Balance wheel (gold): rim, hub, 3 spokes, 12 radial timing weights -------------------
  {
    const acc = new PartAcc('balanceWheel');
    // rim: annular ring r 0.00264..0.00300, z 0.00082..0.00110
    const rim = new THREE.Shape();
    rim.absarc(0, 0, 0.003, 0, TAU, false);
    addCircleHole(rim, 0, 0, 0.00264);
    acc.add(
      'gold',
      extrudeZ(rim, {
        thickness: 0.00028,
        z: Z.balanceWheel,
        bevel: 0.000045,
        bevelSize: 0.000035,
        bevelSegments: 3,
        curveSegments: 72,
      }),
    );
    // raised polished rim edge accents (two thin tori on top & bottom faces)
    for (const zz of [Z.balanceWheel + 0.000135, Z.balanceWheel - 0.000135]) {
      acc.add('gold', new THREE.TorusGeometry(0.00283, 0.000028, 6, 72).translate(0, 0, zz));
    }
    // 3 spokes at 90°, 210°, 330° (tapered bars from hub to rim)
    for (const ang of [90, 210, 330]) {
      const a = ang * DEG;
      const shape = polygonShape(
        [
          [0.00042, -0.0002],
          [0.0027, -0.00013],
          [0.0027, 0.00013],
          [0.00042, 0.0002],
        ].map(([x, y]) => [x, y] as Vec2),
      );
      // local to the balance pivot; the part object is positioned at PIV.K
      acc.add(
        'gold',
        extrudeZ(shape, { thickness: 0.0002, z: Z.balanceWheel, bevel: 0.000032, bevelSize: 0.000026, bevelSegments: 2, curveSegments: 4 }).rotateZ(a),
      );
    }
    // hub: collar r 0.00062 + stepped cap
    acc.add('gold', cylZ(0.00064, 0.0008, 0.00113, { seg: 32, chamfer: 0.00005 }));
    acc.add('gold', cylZ(0.0004, 0.00113, 0.00117, { seg: 24, chamfer: 0.00003 }));
    // 12 radial timing weights around the rim outer edge (r 0.00302..0.00315)
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU + 15 * DEG;
      const w = cylZ(0.000095, -0.00014, 0.00014, { seg: 10, chamfer: 0.000035 });
      w.rotateX(Math.PI / 2); // axis Z -> Y (pointing radially outward when rotated into place)
      w.rotateZ(a + Math.PI / 2);
      w.translate(Math.cos(a) * 0.00303, Math.sin(a) * 0.00303, Z.balanceWheel);
      acc.add('gold', w);
    }
    // two larger poising washers near the spoke tips on the rim
    for (const ang of [60, 240]) {
      const a = ang * DEG;
      acc.add('gold', new THREE.SphereGeometry(0.00013, 12, 8).translate(Math.cos(a) * 0.00286, Math.sin(a) * 0.00286, Z.balanceWheel + 0.00015));
    }
    const wheel = addPart(ctx, 'balanceWheel', 'regulating', EXPLODE.balance, acc, {
      pivot: [kx, ky, 0],
      meta: { description: 'Gold balance wheel: rim r 0.00264–0.00300, 3 spokes, hub, 12 radial timing weights' },
    });
    addSpin(ctx, wheel, 'z', 'oscillate', 4, { amplitude: 2.2, phase: 0 });
  }

  // --- Balance staff (polished steel) + ruby impulse jewel in its roller table -----------------
  {
    const acc = new PartAcc('balanceStaff');
    // All geometry is local to the balance pivot (the part object is positioned at PIV.K).
    // main staff: lower pivot (into the main-plate front jewel) -> roller -> upper pivot (into the cock cap jewel)
    acc.add('polishedSteel', cylZ(0.000085, -0.00197, -0.00018, { seg: 12, chamfer: 0.000025, rTop: 0.00016 }));
    acc.add('polishedSteel', cylZ(0.00017, -0.00018, 0.00188, { seg: 16, chamfer: 0.00004 }));
    acc.add('polishedSteel', cylZ(0.00017, 0.00188, 0.00214, { seg: 12, chamfer: 0.000025, rTop: 0.000085 }));
    // roller table with impulse jewel seat, hairspring collet
    acc.add('polishedSteel', cylZ(0.00046, 0.0005, 0.00067, { seg: 28, chamfer: 0.00004 }));
    acc.add('polishedSteel', cylZ(0.00027, 0.00122, 0.00144, { seg: 22, chamfer: 0.000035 }));
    // ruby impulse jewel: pin at r 0.00094 from the staff toward the pallet fork
    const toFork = Math.atan2(PIV.P[1] - ky, PIV.P[0] - kx);
    const ix = Math.cos(toFork) * 0.00094;
    const iy = Math.sin(toFork) * 0.00094;
    acc.add('ruby', cylZ(0.0001, 0.00049, 0.00069, { seg: 14, chamfer: 0.00003 }).translate(ix, iy, 0));
    acc.add('ruby', new THREE.SphereGeometry(0.00011, 12, 8).translate(ix, iy, 0.00069));
    acc.add('polishedSteel', cylZ(0.00024, 0.000675, 0.00072, { seg: 16, chamfer: 0.00002 }).translate(ix, iy, 0));
    const staff = addPart(ctx, 'balanceStaff', 'regulating', EXPLODE.balance, acc, {
      pivot: [kx, ky, 0],
      meta: { description: 'Balance staff with roller table, impulse jewel (ruby) and hairspring collet' },
    });
    addSpin(ctx, staff, 'z', 'oscillate', 4, { amplitude: 2.2, phase: 0 });
  }

  // --- Hairspring: flat 7.4-turn spiral ribbon of polished steel (light, no shadow casting) ---
  {
    const acc = new PartAcc('hairspring');
    const spring = spiralRibbon({
      r0: 0.0006,
      r1: 0.0023,
      turns: 7.4,
      thickness: 0.000036,
      height: 0.00013,
      z: Z.hairspring,
      phase: 0.9,
      segsPerTurn: 40,
    });
    acc.add('polishedSteel', spring);
    // collet + outer stud block
    acc.add('polishedSteel', cylZ(0.0003, 0.00125, 0.00143, { seg: 20, chamfer: 0.00003 }));
    const outerA = 0.9 + 7.4 * TAU;
    const stud = new THREE.BoxGeometry(0.00022, 0.00016, 0.00016);
    stud.translate(0.00235, 0, Z.hairspring);
    stud.rotateZ(outerA - 0.2);
    acc.add('polishedSteel', stud);
    const hs = addPart(ctx, 'hairspring', 'regulating', EXPLODE.balance, acc, {
      pivot: [kx, ky, 0],
      castShadow: false,
      meta: { description: 'Hairspring: 7.4-turn flat spiral ribbon, r 0.0006–0.0023, z 0.001285–0.001415' },
    });
    addSpin(ctx, hs, 'z', 'oscillate', 4, { amplitude: 0.22, phase: -0.35 });
  }
}

/* ========================================================================== *
 *  FRONT DECK SHAPE OUTLINES (all in millimetres, watch-centre coordinates)
 * ========================================================================== */

/** Barrel bridge: upper-left plate, circular mainspring window at the barrel + 3 spokes, boss over centre. */
const BARREL_BRIDGE_OUTLINE: ReadonlyArray<readonly [number, number]> = [
  // inner boundary (bottom-left -> top) — leaves room for the train bridge and the centre boss
  [-5.1, -1.75],
  [-3.9, -1.55],
  [-2.5, -1.45],
  [-1.2, -1.3],
  [-0.35, -0.95],
  [0.45, -0.92],
  [1.28, -0.42],
  [1.56, 0.45],
  [1.66, 1.4],
  [1.38, 2.35],
  [0.78, 3.2],
  [0.66, 4.0],
  [0.76, 4.95],
  [1.05, 6.05],
  [1.36, 7.4],
  [1.52, 8.8],
  // outer perimeter (top -> left -> bottom)
  [0.45, 9.35],
  [-1.75, 9.4],
  [-3.9, 8.85],
  [-5.8, 7.75],
  [-7.3, 6.15],
  [-8.3, 4.2],
  [-8.6, 2.05],
  [-8.2, 0.0],
  [-7.15, -1.75],
  [-5.7, -2.15],
];

/** Train bridge: S-shaped plate over the centre, third and fourth wheels (escape wheel lives on the pallet bridge). */
const TRAIN_BRIDGE_OUTLINE: ReadonlyArray<readonly [number, number]> = [
  [1.45, 5.05],
  [2.0, 5.35],
  [2.85, 5.2],
  [3.45, 4.65],
  [3.5, 3.9],
  [4.05, 3.6],
  [4.75, 3.45],
  [5.45, 3.05],
  [5.95, 2.35],
  [6.05, 1.6],
  [5.85, 0.95],
  [5.35, 0.5],
  [4.75, 0.3],
  [4.2, 0.05],
  [3.9, -0.4],
  [3.55, -0.7],
  [3.0, -0.55],
  [2.6, -0.52],
  [2.0, -0.95],
  [1.5, -1.45],
  [0.65, -1.82],
  [-0.25, -1.95],
  [-1.15, -1.72],
  [-1.55, -0.85],
  [-1.35, 0.2],
  [-0.8, 1.15],
  [0.0, 1.95],
  [0.55, 2.75],
  [0.95, 3.5],
  [1.2, 4.3],
];

/** Pallet bridge: blob covering the escape-wheel pivot E and the pallet-fork pivot P, clear of the balance wheel. */
const PALLET_BRIDGE_OUTLINE: ReadonlyArray<readonly [number, number]> = [
  [4.5, -0.95],
  [4.85, -0.55],
  [5.6, -0.32],
  [6.45, -0.46],
  [7.05, -0.92],
  [7.38, -1.72],
  [7.32, -2.58],
  [6.98, -3.32],
  [6.3, -3.8],
  [5.5, -3.92],
  [4.98, -3.66],
  [4.56, -3.18],
  [4.15, -2.85],
  [4.2, -2.25],
  [4.3, -1.75],
  [4.42, -1.35],
];

/** Calendar plate: broad lower-right guard plate for the date finger rocker & intermediate date wheel. */
const CALENDAR_PLATE_OUTLINE: ReadonlyArray<readonly [number, number]> = [
  [3.0, -2.65],
  [2.78, -3.35],
  [2.82, -4.2],
  [3.15, -4.95],
  [3.85, -5.3],
  [4.75, -5.35],
  [5.65, -5.55],
  [6.35, -6.05],
  [6.95, -6.6],
  [7.9, -6.75],
  [8.75, -6.45],
  [9.45, -5.85],
  [9.95, -5.05],
  [10.45, -4.3],
  [10.55, -3.45],
  [10.25, -2.65],
  [9.35, -2.35],
  [8.45, -2.5],
  [8.15, -2.72],
  [7.3, -3.05],
  [6.25, -3.18],
  [5.2, -2.92],
  [4.25, -2.6],
  [3.5, -2.42],
];

interface BridgeBase {
  acc: PartAcc;
  shape: THREE.Shape;
  info: ShapeInfo;
  topZ: number;
}

/** Build a bridge base plate (spline outline, optional circular holes, extruded with a bevel) + Geneva ribs. */
function makeBridgeBase(o: {
  acc: PartAcc;
  outline: ReadonlyArray<readonly [number, number]>;
  holes?: Array<[number, number, number]>;
  thickness: number;
  zCenter: number;
  bevel?: number;
  bevelSize?: number;
  curveSegments?: number;
  stripes?: { angleDeg: number; spacing: number; width: number; height: number; margin?: number };
  material?: MatKey;
  translate?: [number, number];
}): BridgeBase {
  const mat = o.material ?? 'polishedSteel';
  const shape = splineShape(mmPts(o.outline));
  for (const [hx, hy, hr] of o.holes ?? []) addCircleHole(shape, hx * MM, hy * MM, hr * MM);
  o.acc.add(
    mat,
    extrudeZ(shape, {
      thickness: o.thickness,
      z: o.zCenter,
      bevel: o.bevel ?? 0.00006,
      bevelSize: o.bevelSize ?? 0.000055,
      bevelSegments: 2,
      curveSegments: o.curveSegments ?? 10,
    }),
  );
  const topZ = o.zCenter + o.thickness / 2;
  if (o.stripes) {
    const info = shapeInfo(shape, 12);
    const z = topZ;
    const ribs = genevaRibs(info, {
      angleDeg: o.stripes.angleDeg,
      spacing: o.stripes.spacing,
      width: o.stripes.width,
      height: o.stripes.height,
      z,
      up: 1,
      margin: o.stripes.margin ?? 0.00016,
    });
    const tx = o.translate?.[0] ?? 0;
    const ty = o.translate?.[1] ?? 0;
    for (const r of ribs) {
      if (tx || ty) r.translate(tx, ty, 0);
      o.acc.add(mat, r);
    }
  }
  return { acc: o.acc, shape, info: shapeInfo(shape, 12), topZ };
}

/* ========================================================================== *
 *  BARREL BRIDGE — Geneva stripes, mainspring window, 3 spokes, 3 feet
 * ========================================================================== */

function buildBarrelBridge(ctx: BuildCtx): void {
  const acc = new PartAcc('barrelBridge');
  const bx = PIV.B[0];
  const by = PIV.B[1];
  const base = makeBridgeBase({
    acc,
    outline: BARREL_BRIDGE_OUTLINE,
    holes: [[-4.2, 1.88, 2.92]],
    thickness: 0.0004,
    zCenter: Z.trainBridge,
    bevel: 0.000065,
    bevelSize: 0.000058,
    stripes: { angleDeg: 58, spacing: 0.00072, width: 0.00052, height: 0.00004, margin: 0.00018 },
  });
  const top = base.topZ; // 0.00098

  // Three spokes carrying the barrel's upper jewel boss across the mainspring window.
  for (const ang of [55, 175, 295]) {
    const a = ang * DEG;
    const bar = new THREE.BoxGeometry(0.00062, 0.00186, 0.000052);
    bar.translate(0, 0, 0);
    bar.rotateZ(a - Math.PI / 2);
    bar.translate(bx + Math.cos(a) * 2.11 * MM, by + Math.sin(a) * 2.11 * MM, top + 0.000026);
    acc.add('polishedSteel', bar);
  }
  // Bosses (raised jewel seats): barrel arbor at B (r 1.34), centre wheel at C (r 1.02).
  const bossTop = top + 0.000065;
  acc.add('polishedSteel', cylZ(1.34 * MM, top - 0.00003, bossTop, { seg: 40, chamfer: 0.00003 }).translate(bx, by, 0));
  acc.add('polishedSteel', new THREE.TorusGeometry(1.22 * MM, 0.000028, 6, 36).translate(bx, by, bossTop + 0.000012));
  acc.add('polishedSteel', cylZ(1.02 * MM, top - 0.00003, bossTop, { seg: 36, chamfer: 0.00003 }).translate(0, 0, 0));
  acc.add('polishedSteel', new THREE.TorusGeometry(0.92 * MM, 0.000026, 6, 32).translate(0, 0, bossTop + 0.000012));

  // Three mounting feet down to the main plate (positions clear of all wheels).
  for (const [fx, fy] of [
    [-2.8, 8.15],
    [-6.1, 6.55],
    [0.3, 7.85],
  ] as const) {
    acc.add('steel', postGeometry(fx * MM, fy * MM, -0.00204, Z.trainBridge - 0.0002, 0.00042, 16));
    acc.add('steel', cylZ(0.00062, -0.00206, -0.00197, { seg: 20, chamfer: 0.000035 }).translate(fx * MM, fy * MM, 0));
    acc.add('steel', cylZ(0.0006, Z.trainBridge - 0.00023, Z.trainBridge - 0.00017, { seg: 20, chamfer: 0.000025 }).translate(fx * MM, fy * MM, 0));
  }

  addPart(ctx, 'barrelBridge', 'frontDeck', EXPLODE.frontDeck, acc, {
    meta: { description: 'Barrel bridge: Geneva-striped plate, circular mainspring window with 3 spokes, barrel & centre bosses' },
  });
}

/* ========================================================================== *
 *  TRAIN BRIDGE — covers centre, third and fourth wheel pivots
 * ========================================================================== */

function buildTrainBridge(ctx: BuildCtx): void {
  const acc = new PartAcc('trainBridge');
  const base = makeBridgeBase({
    acc,
    outline: TRAIN_BRIDGE_OUTLINE,
    holes: [[3.0, 1.35, 0.45]],
    thickness: 0.0004,
    zCenter: Z.trainBridge,
    bevel: 0.000065,
    bevelSize: 0.000058,
    stripes: { angleDeg: 58, spacing: 0.00068, width: 0.00048, height: 0.00004, margin: 0.00017 },
  });
  const top = base.topZ;
  const bossTop = top + 0.000065;
  // Pivot bosses: centre (r 0.95), third (0.86), fourth (0.86)
  for (const [p, r] of [
    [PIV.C, 0.95],
    [PIV.T, 0.86],
    [PIV.F, 0.86],
  ] as const) {
    acc.add('polishedSteel', cylZ(r * MM, top - 0.00003, bossTop, { seg: 38, chamfer: 0.00003 }).translate(p[0], p[1], 0));
    acc.add(
      'polishedSteel',
      new THREE.TorusGeometry((r - 0.1) * MM, 0.000027, 6, 34).translate(p[0], p[1], bossTop + 0.000012),
    );
  }
  // low seat collars under the bridge (short stepped stand-offs around the pivot bosses; they
  // overlap the boss footprint so no wheel can touch them)
  for (const p of [PIV.C, PIV.T, PIV.F] as const) {
    acc.add('steel', cylZ(0.00062, Z.trainBridge - 0.00036, Z.trainBridge - 0.0002, { seg: 24, chamfer: 0.000035 }).translate(p[0], p[1], 0));
  }

  addPart(ctx, 'trainBridge', 'frontDeck', EXPLODE.frontDeck, acc, {
    meta: { description: 'Train bridge: Geneva-striped S-plate over centre, third and fourth wheel pivots' },
  });
}

/* ========================================================================== *
 *  PALLET BRIDGE — covers escape wheel pivot E and pallet fork pivot P
 * ========================================================================== */

function buildPalletBridge(ctx: BuildCtx): void {
  const acc = new PartAcc('palletBridge');
  const base = makeBridgeBase({
    acc,
    outline: PALLET_BRIDGE_OUTLINE,
    thickness: 0.0004,
    zCenter: Z.trainBridge,
    bevel: 0.00006,
    bevelSize: 0.000052,
    stripes: { angleDeg: 58, spacing: 0.00066, width: 0.00046, height: 0.000038, margin: 0.00016 },
  });
  const top = base.topZ;
  const bossTop = top + 0.000065;
  for (const [p, r] of [
    [PIV.E, 0.78],
    [PIV.P, 0.66],
  ] as const) {
    acc.add('polishedSteel', cylZ(r * MM, top - 0.00003, bossTop, { seg: 36, chamfer: 0.00003 }).translate(p[0], p[1], 0));
    acc.add('polishedSteel', new THREE.TorusGeometry((r - 0.09) * MM, 0.000026, 6, 32).translate(p[0], p[1], bossTop + 0.000012));
  }
  addPart(ctx, 'palletBridge', 'frontDeck', EXPLODE.frontDeck, acc, {
    meta: { description: 'Pallet bridge: Geneva-striped plate over escape wheel pivot and pallet fork pivot' },
  });
}

/* ========================================================================== *
 *  BALANCE BRIDGE — open crescent guard around the lower half of the balance
 * ========================================================================== */

function buildBalanceBridge(ctx: BuildCtx): void {
  const acc = new PartAcc('balanceBridge');
  const kx = PIV.K[0];
  const ky = PIV.K[1];
  const rIn = 2.96 * MM;
  const rOut = 4.32 * MM;
  const a0 = 190 * DEG;
  const a1 = 350 * DEG;
  // Polyline outline of the crescent (outer arc 190°→350°, round cap, inner arc back, round cap).
  const arcPts: Vec2[] = [];
  const rc = (rIn + rOut) / 2;
  const rcap = (rOut - rIn) / 2;
  // outer arc 190° -> 350°
  for (let i = 0; i <= 40; i++) {
    const a = a0 + ((a1 - a0) * i) / 40;
    arcPts.push([Math.cos(a) * rOut, Math.sin(a) * rOut]);
  }
  // end cap at a1
  for (let i = 1; i < 8; i++) {
    const a = a1 + (Math.PI * i) / 8;
    arcPts.push([Math.cos(a1) * rc + Math.cos(a) * rcap, Math.sin(a1) * rc + Math.sin(a) * rcap]);
  }
  // inner arc 350° -> 190°
  for (let i = 0; i <= 40; i++) {
    const a = a1 - ((a1 - a0) * i) / 40;
    arcPts.push([Math.cos(a) * rIn, Math.sin(a) * rIn]);
  }
  // end cap at a0
  for (let i = 1; i < 8; i++) {
    const a = a0 + Math.PI + (Math.PI * i) / 8;
    arcPts.push([Math.cos(a0) * rc + Math.cos(a) * rcap, Math.sin(a0) * rc + Math.sin(a) * rcap]);
  }
  const shape = polygonShape(arcPts.map(([x, y]) => [x + kx, y + ky] as Vec2));
  const info = shapeInfo(shape, 12);
  acc.add(
    'polishedSteel',
    extrudeZ(shape, { thickness: 0.00036, z: Z.balanceBridge, bevel: 0.00006, bevelSize: 0.000055, bevelSegments: 2, curveSegments: 14 }),
  );
  const top = Z.balanceBridge + 0.00018; // 0.00182
  // Geneva ribs on the crescent top
  for (const r of genevaRibs(info, {
    angleDeg: -18,
    spacing: 0.00068,
    width: 0.00048,
    height: 0.000038,
    z: top,
    up: 1,
    margin: 0.00018,
  })) {
    acc.add('polishedSteel', r);
  }

  // Central boss over the balance staff (r 1.18) + spoke from boss down to the crescent (6 o'clock).
  acc.add('polishedSteel', cylZ(1.18 * MM, Z.balanceBridge - 0.0002, top + 0.000065, { seg: 40, chamfer: 0.000035 }).translate(kx, ky, 0));
  acc.add('polishedSteel', new THREE.TorusGeometry(1.07 * MM, 0.00003, 6, 36).translate(kx, ky, top + 0.000075));
  const spoke = new THREE.BoxGeometry(0.00078, 0.00242, 0.00038);
  spoke.translate(kx, ky - 2.18 * MM, Z.balanceBridge + 0.00002);
  acc.add('polishedSteel', spoke);
  // small raised collar at the boss/spoke junction
  acc.add('polishedSteel', cylZ(0.00056, top - 0.00002, top + 0.000035, { seg: 28, chamfer: 0.00003 }).translate(kx, ky - 1.12 * MM, 0));

  // Two mounting feet down to the main plate (inside the crescent band, clear of balance & train).
  for (const ang of [203, 337]) {
    const a = ang * DEG;
    const fx = kx + Math.cos(a) * 3.64 * MM;
    const fy = ky + Math.sin(a) * 3.64 * MM;
    acc.add('steel', postGeometry(fx, fy, -0.00204, Z.balanceBridge - 0.0004, 0.00044, 16));
    acc.add('steel', cylZ(0.00062, -0.00206, -0.00197, { seg: 20, chamfer: 0.000035 }).translate(fx, fy, 0));
    acc.add('polishedSteel', cylZ(0.00058, Z.balanceBridge - 0.00042, Z.balanceBridge - 0.00036, { seg: 20, chamfer: 0.00003 }).translate(fx, fy, 0));
  }

  addPart(ctx, 'balanceBridge', 'frontDeck', EXPLODE.frontDeck, acc, {
    meta: { description: 'Balance bridge: open Geneva-striped crescent around the lower half of the balance wheel, boss + 6 o’clock spoke' },
  });
}

/* ========================================================================== *
 *  BALANCE COCK — polished cap over the balance staff with regulator index arm
 * ========================================================================== */

function buildBalanceCock(ctx: BuildCtx): void {
  const acc = new PartAcc('balanceCock');
  const kx = PIV.K[0];
  const ky = PIV.K[1];
  // Geometry is local to the balance pivot; the part object is positioned at PIV.K.
  const toWorld = (g: THREE.BufferGeometry): THREE.BufferGeometry => g;

  // Disc seated on the balance-bridge boss, stepped upper boss.
  acc.add('polishedSteel', toWorld(cylZ(1.02 * MM, 0.00181, 0.00196, { seg: 40, chamfer: 0.00004 })));
  acc.add('polishedSteel', toWorld(cylZ(0.7 * MM, 0.00196, 0.00203, { seg: 32, chamfer: 0.000035 })));
  acc.add('polishedSteel', toWorld(new THREE.TorusGeometry(0.86 * MM, 0.000032, 6, 36).translate(0, 0, 0.001966)));
  acc.add('polishedSteel', toWorld(new THREE.TorusGeometry(0.6 * MM, 0.000028, 6, 28).translate(0, 0, 0.00204)));

  // Regulator index arm toward 208° with two fine regulator pins straddling the hairspring's outer coil.
  const armAngle = 208 * DEG;
  const cl: Vec2[] = [];
  const hw: number[] = [];
  for (const [r, w] of [
    [0.00072, 0.0002],
    [0.0011, 0.00017],
    [0.0015, 0.00014],
    [0.00192, 0.00012],
    [0.00216, 0.0001],
  ] as const) {
    cl.push([Math.cos(armAngle) * r, Math.sin(armAngle) * r]);
    hw.push(w);
  }
  acc.add(
    'polishedSteel',
    toWorld(
      extrudeZ(curvedBarShape(cl, hw), {
        thickness: 0.0001,
        z: 0.001915,
        bevel: 0.000024,
        bevelSize: 0.00002,
        bevelSegments: 2,
        curveSegments: 8,
      }),
    ),
  );
  // two regulator pins (from just under the arm down to just above the hairspring)
  for (const r of [0.00224, 0.00236]) {
    const px = Math.cos(armAngle) * r;
    const py = Math.sin(armAngle) * r;
    acc.add('polishedSteel', toWorld(cylZ(0.00006, 0.00143, 0.0019, { seg: 10, chamfer: 0.000018 }).translate(px, py, 0)));
  }
  // regulator index pointer / tail toward the other side (short counter-tail)
  {
    const a2 = (armAngle + 180 * DEG - 0.35) % TAU;
    const cl2: Vec2[] = [
      [Math.cos(a2) * 0.4 * MM, Math.sin(a2) * 0.4 * MM],
      [Math.cos(a2) * 0.78 * MM, Math.sin(a2) * 0.78 * MM],
      [Math.cos(a2) * 1.02 * MM, Math.sin(a2) * 1.02 * MM],
    ];
    acc.add(
      'polishedSteel',
      toWorld(
        extrudeZ(curvedBarShape(cl2, [0.00016, 0.00013, 0.00009]), {
          thickness: 0.00009,
          z: 0.001915,
          bevel: 0.000022,
          bevelSize: 0.000018,
          bevelSegments: 2,
          curveSegments: 8,
        }),
      ),
    );
  }

  addPart(ctx, 'balanceCock', 'frontDeck', EXPLODE.frontDeck, acc, {
    pivot: [kx, ky, 0],
    meta: { description: 'Balance cock: polished cap on the balance-staff boss with regulator index arm & two pins' },
  });
}


/* ========================================================================== *
 *  CALENDAR — calendar plate, date finger rocker, intermediate date wheel, jumper
 * ========================================================================== */

function buildCalendar(ctx: BuildCtx): void {
  // --- Calendar plate (polished steel, Geneva-striped, z 0.00192..0.00218) ------------------
  {
    const acc = new PartAcc('calendarPlate');
    const base = makeBridgeBase({
      acc,
      outline: CALENDAR_PLATE_OUTLINE,
      thickness: 0.00026,
      zCenter: Z.calendarPlate,
      bevel: 0.000045,
      bevelSize: 0.00004,
      stripes: { angleDeg: 58, spacing: 0.00064, width: 0.00044, height: 0.000034, margin: 0.00015 },
    });
    const top = base.topZ; // 0.00218
    const bossTop = top + 0.00005;
    for (const [p, r] of [
      [PIV.DF, 0.78],
      [PIV.IDW, 0.66],
    ] as const) {
      acc.add('polishedSteel', cylZ(r * MM, top - 0.00003, bossTop, { seg: 36, chamfer: 0.000028 }).translate(p[0], p[1], 0));
      acc.add('polishedSteel', new THREE.TorusGeometry((r - 0.085) * MM, 0.000024, 6, 32).translate(p[0], p[1], bossTop + 0.00001));
    }
    addPart(ctx, 'calendarPlate', 'frontDeck', EXPLODE.frontDeck, acc, {
      meta: { description: 'Calendar plate: Geneva-striped lower-right guard plate carrying the date finger & intermediate date wheel' },
    });
  }

  // --- Date finger / rocker (polished steel) on the calendar plate at DF --------------------
  {
    const acc = new PartAcc('dateFinger');
    const dx = PIV.DF[0];
    const dy = PIV.DF[1];
    // Geometry is local to the date-finger pivot; the part object is positioned at PIV.DF.
    const w = (g: THREE.BufferGeometry): THREE.BufferGeometry => g;
    // hub on the boss (z 0.00221..0.00236) + stepped cap
    acc.add('polishedSteel', w(cylZ(0.0006, 0.002215, 0.00233, { seg: 30, chamfer: 0.00004 })));
    acc.add('polishedSteel', w(cylZ(0.00032, 0.00233, 0.00236, { seg: 20, chamfer: 0.000028 })));
    acc.add('polishedSteel', w(new THREE.TorusGeometry(0.00048, 0.000028, 6, 26).translate(0, 0, 0.00234)));
    // long beak arm reaching out toward the date ring (tip at r ≈ 10.8 mm from the watch centre)
    const beak: Vec2[] = mmPts([
      [0.0, -0.25],
      [0.22, -1.6],
      [0.62, -3.1],
      [1.08, -4.5],
      [1.42, -5.48],
    ]);
    acc.add(
      'polishedSteel',
      w(
        extrudeZ(curvedBarShape(beak, [0.52 * MM, 0.42 * MM, 0.32 * MM, 0.22 * MM, 0.13 * MM]), {
          thickness: 0.00012,
          z: Z.dateFinger,
          bevel: 0.00003,
          bevelSize: 0.000024,
          bevelSegments: 2,
          curveSegments: 8,
        }),
      ),
    );
    // short driving arm reaching the intermediate date wheel teeth (stops at its tip circle)
    const arm: Vec2[] = mmPts([
      [0.22, -0.08],
      [0.62, -0.15],
      [0.98, -0.21],
      [1.26, -0.255],
    ]);
    acc.add(
      'polishedSteel',
      w(
        extrudeZ(curvedBarShape(arm, [0.34 * MM, 0.3 * MM, 0.24 * MM, 0.12 * MM]), {
          thickness: 0.00012,
          z: Z.dateFinger,
          bevel: 0.00003,
          bevelSize: 0.000024,
          bevelSegments: 2,
          curveSegments: 8,
        }),
      ),
    );
    // counter-tail (rocker balance)
    const tail: Vec2[] = mmPts([
      [-0.3, 0.1],
      [-0.62, 0.28],
      [-0.86, 0.38],
    ]);
    acc.add(
      'polishedSteel',
      w(
        extrudeZ(curvedBarShape(tail, [0.3 * MM, 0.24 * MM, 0.14 * MM]), {
          thickness: 0.00011,
          z: Z.dateFinger,
          bevel: 0.000028,
          bevelSize: 0.000022,
          bevelSegments: 2,
          curveSegments: 8,
        }),
      ),
    );
    // pivot screw in the hub cap (rotates with the finger, so it lives in this part, not `fasteners`)
    const hubScrew = slottedScrewLocal({ headR: 0.00038, headH: 0.0001, slotW: 0.000095, shankR: 0.00016, shankL: 0.00025, angle: 0.7 });
    hubScrew.translate(0, 0, 0.00236 + 0.0001);
    acc.add('polishedSteel', hubScrew);
    const finger = addPart(ctx, 'dateFinger', 'frontDeck', EXPLODE.frontDeck, acc, {
      pivot: [dx, dy, 0],
      meta: { description: 'Date finger / rocker: curved beak to the date ring, short arm engaging the intermediate date wheel, hub screw' },
    });
    addSpin(ctx, finger, 'z', 'ratchet', 0.18, { stepAngle: 0.42, phase: 0.25 });
  }

  // --- Intermediate date wheel (gold, 28T) at IDW --------------------------------------------
  {
    const acc = new PartAcc('intermediateDateWheel');
    const rp = 0.00175;
    const shape = gearShape(28, rp, { holes: ringHoles(5, 0.00102, 0.00027, 22) });
    acc.add(
      'gold',
      extrudeZ(shape, { thickness: 0.00014, z: Z.dateWheel, bevel: 0.000024, bevelSize: 0.00002, bevelSegments: 2, curveSegments: 10 }),
    );
    const top = Z.dateWheel + 0.00007; // 0.00236
    acc.add('gold', cylZ(0.00054, 0.002225, top + 0.00005, { seg: 24, chamfer: 0.000035 }));
    acc.add('gold', cylZ(0.00032, top + 0.00005, top + 0.00008, { seg: 18, chamfer: 0.000025 }));
    acc.add('gold', new THREE.TorusGeometry(0.00112, 0.000032, 6, 32).translate(0, 0, top + 0.000008));
    const hubScrew = slottedScrewLocal({ headR: 0.00034, headH: 0.000095, slotW: 0.000085, shankR: 0.00015, shankL: 0.00022, angle: 1.9 });
    hubScrew.translate(0, 0, top + 0.00008 + 0.000095);
    acc.add('gold', hubScrew);
    const dw = addPart(ctx, 'intermediateDateWheel', 'frontDeck', EXPLODE.frontDeck, acc, {
      pivot: [PIV.IDW[0], PIV.IDW[1], 0],
      meta: { description: 'Intermediate date wheel: 28T gold wheel r 0.00175 with five crossings and hub screw' },
    });
    addSpin(ctx, dw, 'z', 'ratchet', 0.18, { stepAngle: 0.2027, phase: 0.0 });
  }

  // --- Date jumper spring (polished steel blade) on the right flank of the date wheel ---------
  {
    const acc = new PartAcc('dateJumper');
    // anchored by a deck screw at (9.6, -4.4) mm; the blade reaches left to the 28T wheel rim,
    // its tip at (9.17, -4.4) resting at r = 1.97 mm from the wheel centre (teeth tips r ≈ 1.90 mm)
    const cl: Vec2[] = mmPts([
      [9.62, -4.4],
      [9.45, -4.375],
      [9.3, -4.395],
      [9.17, -4.4],
    ]);
    acc.add(
      'polishedSteel',
      extrudeZ(curvedBarShape(cl, [0.16 * MM, 0.13 * MM, 0.11 * MM, 0.09 * MM]), {
        thickness: 0.000055,
        z: 0.0022075,
        bevel: 0.000014,
        bevelSize: 0.000012,
        bevelSegments: 2,
        curveSegments: 8,
      }),
    );
    acc.add('polishedSteel', cylZ(0.0002, 0.00218, 0.00225, { seg: 18, chamfer: 0.000025 }).translate(9.62 * MM, -4.4 * MM, 0));
    addPart(ctx, 'dateJumper', 'frontDeck', EXPLODE.frontDeck, acc, {
      meta: { description: 'Date jumper: small spring blade resting on the right flank of the intermediate date wheel (anchored by a deck screw)' },
    });
  }
}

/* ========================================================================== *
 *  FRONT-DECK JEWELS & SLOTTED SCREWS (kept together in `jewels` / `fasteners` so that every
 *  front jewel and screw stays seated on its bridge / cock / calendar plate when the deck explodes)
 * ========================================================================== */

interface DeckJewelSpec {
  x: number; // metres
  y: number;
  z: number;
  size: JewelSize;
  host: string;
  note: string;
}

interface DeckScrewSpec {
  x: number;
  y: number;
  z: number;
  host: string;
  note: string;
  headR?: number;
  headH?: number;
}

function polarFrom(origin: readonly [number, number], rMm: number, angleDeg: number): [number, number] {
  const a = angleDeg * DEG;
  return [origin[0] + Math.cos(a) * rMm * MM, origin[1] + Math.sin(a) * rMm * MM];
}

function deckJewelSpecs(): DeckJewelSpec[] {
  const out: DeckJewelSpec[] = [];
  const add = (x: number, y: number, z: number, size: JewelSize, host: string, note: string): void => {
    out.push({ x, y, z, size, host, note });
  };
  const BTOP = 0.001045; // boss top on the train-level bridges
  // Barrel bridge: upper barrel-arbor pivot (B, standard), centre pivot (C, big), and 8 small
  // gold-chaton rubies set into the bridge field (window band + upper-left field), placed clear of
  // the window, spokes, feet, screws and each other.
  add(PIV.B[0], PIV.B[1], BTOP, 'standard', 'barrelBridge', 'barrel arbor upper pivot');
  add(PIV.C[0], PIV.C[1], BTOP, 'big', 'barrelBridge', 'centre wheel / cannon pinion upper pivot');
  for (const [x, y] of [
    [-0.9, 5.75],
    [-3.95, 6.35],
    [-0.6, 3.95],
    [-6.75, 4.95],
    [-1.3, 7.55],
    [-6.55, -1.1],
    [-2.4, 6.1],
    [-0.05, 2.25],
  ] as const) {
    add(x * MM, y * MM, 0.001, 'small', 'barrelBridge', 'barrel bridge chaton');
  }
  // Train bridge: third & fourth pivots + 1 decorative chaton at the centre/third saddle.
  add(PIV.T[0], PIV.T[1], BTOP, 'standard', 'trainBridge', 'third wheel upper pivot');
  add(PIV.F[0], PIV.F[1], BTOP, 'standard', 'trainBridge', 'fourth wheel upper pivot');
  add(3.6 * MM, 2.95 * MM, 0.001, 'small', 'trainBridge', 'train bridge chaton between third & fourth pivots');
  // Pallet bridge: escape wheel pivot (E, standard) & pallet fork pivot (P, small — the two pivots
  // are only 1.45 mm apart, so their chatons and bosses are sized to clear one another).
  add(PIV.E[0], PIV.E[1], BTOP, 'standard', 'palletBridge', 'escape wheel upper pivot');
  add(PIV.P[0], PIV.P[1], BTOP, 'small', 'palletBridge', 'pallet fork pivot');
  // Balance cock: big upper cap jewel over the balance staff.
  add(PIV.K[0], PIV.K[1], 0.00203, 'big', 'balanceCock', 'balance staff upper cap jewel');
  // Balance bridge crescent: 2 decorative chatons at 238° / 302° (r 3.64 from K, mid-band).
  for (const ang of [238, 302]) {
    const [x, y] = polarFrom(PIV.K, 3.64, ang);
    add(x, y, 0.00183, 'small', 'balanceBridge', `balance bridge chaton at ${ang}° on the crescent`);
  }
  // (The calendar plate field is fully occupied by the date-finger hub and the 28-tooth
  // intermediate date wheel, so its chatons live on the bridges rather than colliding with them.)
  return out;
}

function deckScrewSpecs(): DeckScrewSpec[] {
  const out: DeckScrewSpec[] = [];
  const add = (xMm: number, yMm: number, z: number, host: string, note: string, headR?: number, headH?: number): void => {
    out.push({ x: xMm * MM, y: yMm * MM, z, host, note, headR, headH });
  };
  const BZ = 0.00098;
  // Positions were checked against the bridge outlines, holes, bosses, spokes, feet, date wheel,
  // date-finger beak and each other (minimum edge gaps ≥ 0.1 mm; see the geometry audit notes).
  // Barrel bridge (9): on the upper-left field / window band, r 0.46 heads.
  for (const [x, y, note] of [
    [-7.75, 1.05, 'barrel bridge lower-left'],
    [-7.85, 2.9, 'barrel bridge left band'],
    [-4.4, 7.45, 'barrel bridge upper field'],
    [-5.25, 5.45, 'barrel bridge upper-left window band'],
    [-2.05, -0.85, 'barrel bridge lower band'],
    [0.15, 6.3, 'barrel bridge inner top right'],
    [-7.45, 4.0, 'barrel bridge left field'],
    [-7.35, -0.05, 'barrel bridge lower-left band'],
    [-0.35, 8.85, 'barrel bridge top edge'],
  ] as const) {
    add(x, y, BZ, 'barrelBridge', note, 0.00046, 0.00013);
  }
  // Train bridge (6): small r 0.38 heads around the centre/third/fourth field.
  for (const [x, y, note] of [
    [1.45, 1.65, 'train bridge between centre & third'],
    [2.65, 0.25, 'train bridge centre-right bay'],
    [1.7, -0.4, 'train bridge below centre'],
    [3.8, 0.5, 'train bridge right bay'],
    [2.5, 2.2, 'train bridge centre saddle'],
    [-0.85, -1.35, 'train bridge lower-left of centre'],
  ] as const) {
    add(x, y, BZ, 'trainBridge', note, 0.00038, 0.000115);
  }
  // Pallet bridge (1): r 0.36 head in the lower-right corner.
  add(6.3, -2.95, BZ, 'palletBridge', 'pallet bridge lower right', 0.00036, 0.00011);
  // Balance bridge (2): on the crescent at 221° / 319°, r 3.64 from K, r 0.36 heads.
  {
    const [x1, y1] = polarFrom(PIV.K, 3.64, 221);
    const [x2, y2] = polarFrom(PIV.K, 3.64, 319);
    out.push({ x: x1, y: y1, z: Z.balanceBridge + 0.00018, host: 'balanceBridge', note: 'balance bridge crescent left', headR: 0.00036, headH: 0.00011 });
    out.push({ x: x2, y: y2, z: Z.balanceBridge + 0.00018, host: 'balanceBridge', note: 'balance bridge crescent right', headR: 0.00036, headH: 0.00011 });
  }
  // (The balance cock is a small polished cap completely occupied by its big cap jewel, so its
  //  fixings are the feet/collars on the balance bridge rather than top screws.)
  // Calendar plate (3): two corner screws on the widened 3 o'clock corner + the date-jumper anchor
  // on the right flank of the intermediate date wheel.
  add(9.25, -2.95, 0.00218, 'calendarPlate', 'calendar plate upper-right corner', 0.00034, 0.00011);
  add(10.0, -3.5, 0.00218, 'calendarPlate', 'calendar plate right edge', 0.00034, 0.00011);
  add(9.6, -4.4, 0.00218, 'calendarPlate', 'date jumper anchor screw', 0.00034, 0.00011);
  return out;
}

function buildDeckHardware(ctx: BuildCtx): void {
  // --- `jewels`: 20 front-deck ruby jewels in gold chatons ------------------------------------
  {
    const acc = new PartAcc('jewels');
    const specs = deckJewelSpecs();
    for (const s of specs) {
      const j = jewelAt(s.x, s.y, s.z, 1, s.size, ctx.rng() * 360);
      acc.add('ruby', j.ruby);
      acc.add('gold', j.chaton);
      ctx.jewels.push({ x: s.x, y: s.y, z: s.z, facing: 1, size: s.size, host: s.host });
    }
    addPart(ctx, 'jewels', 'frontDeck', EXPLODE.frontDeck, acc, {
      meta: {
        count: specs.length,
        description: '20 front-deck ruby jewels in gold chatons (pivot bearings + chatons set into bridges, cock and calendar plate)',
        positions: specs.map((s) => ({ x: s.x, y: s.y, z: s.z, size: s.size, host: s.host, note: s.note })),
      },
    });
  }

  // --- `fasteners`: 21 front-deck slotted screws (real open slots, bevelled heads) ------------
  {
    const acc = new PartAcc('fasteners');
    const specs = deckScrewSpecs();
    for (const s of specs) {
      const headR = s.headR ?? 0.00056;
      const headH = s.headH ?? 0.00014;
      const spec: ScrewSpec = { x: s.x, y: s.y, z: s.z, dir: 1, angle: ctx.rng() * Math.PI, headR, headH };
      acc.add('polishedSteel', screwGeometry(spec));
      ctx.fasteners.push({ ...spec, headR, headH, host: s.host, note: s.note });
    }
    addPart(ctx, 'fasteners', 'frontDeck', EXPLODE.frontDeck, acc, {
      meta: {
        count: specs.length,
        description: '21 front-deck slotted screws (bridge, cock and calendar fixings); rear-layer screws are merged into their host parts',
        positions: specs.map((s) => ({ x: s.x, y: s.y, z: s.z, host: s.host, note: s.note })),
      },
    });
  }
}

/* ========================================================================== *
 *  PUBLIC FACTORY
 * ========================================================================== */

const LAYER_ORDER = [
  'rotor',
  'automaticModule (plate + reverserWheelA + reverserWheelB + automaticWheel)',
  'spacerRing',
  'mainplateDeck (mainplate + crownWheel + ratchetWheel + windingStem)',
  'barrel (barrel + barrelArbor)',
  'centerWheel',
  'thirdWheel',
  'fourthWheel',
  'escapeWheel',
  'palletFork',
  'balance (balanceWheel + balanceStaff + hairspring)',
  'frontDeck (bridges + balanceCock + calendarPlate + dateFinger + intermediateDateWheel + dateJumper + jewels + fasteners)',
];

/**
 * Build the representative mechanical movement.
 *
 * The returned `group` is self-contained (flat children, world-scale metres, assembled
 * pose). Every part object starts with rotation (0,0,0) around its own pivot; exploding =
 * `part.object.position = base + offset * t`; spinning = set `spin.object.rotation[spin.axis]`
 * from `spin.mode` / `speed` (+ optional `amplitude` / `stepAngle`). Nothing on the palette
 * is mutated and no new materials are created.
 */
export function createMovement(palette: MovementPalette): MovementBuild {
  const root = new THREE.Group();
  root.name = 'movement';
  const ctx: BuildCtx = {
    palette,
    root,
    parts: [],
    spins: [],
    anchors: {},
    groups: {},
    jewels: [],
    fasteners: [],
    rng: mulberry32(0x3235),
    totalTris: 0,
    totalMeshes: 0,
  };

  // Rear -> front build order == flat child order of the root group.
  buildRotor(ctx);
  buildAutomaticModule(ctx);
  buildSpacerRing(ctx);
  buildWinding(ctx);
  buildMainplate(ctx);
  buildBarrel(ctx);
  buildBarrelArbor(ctx);
  buildGearTrain(ctx);
  buildEscapeWheel(ctx);
  buildPalletFork(ctx);
  buildBalance(ctx);
  buildBarrelBridge(ctx);
  buildTrainBridge(ctx);
  buildPalletBridge(ctx);
  buildBalanceBridge(ctx);
  buildBalanceCock(ctx);
  buildCalendar(ctx);
  buildDeckHardware(ctx);

  const midZ = (a: number, b: number): number => (a + b) / 2;
  const anchors: Record<string, THREE.Vector3> = {
    // pivots & layer reference points (metres, world space, assembled pose)
    movementCenter: v3(0, 0, midZ(-0.0064, 0.002535)),
    centerWheel: v3(PIV.C[0], PIV.C[1], Z.centerWheel),
    centerPivotTop: v3(PIV.C[0], PIV.C[1], 0.001045),
    barrel: v3(PIV.B[0], PIV.B[1], Z.barrelDrum),
    barrelWindow: v3(PIV.B[0], PIV.B[1], 0.00098),
    barrelArborRear: v3(PIV.B[0], PIV.B[1], -0.00378),
    barrelArborTop: v3(PIV.B[0], PIV.B[1], 0.001045),
    ratchetWheel: v3(PIV.B[0], PIV.B[1], Z.winding),
    thirdWheel: v3(PIV.T[0], PIV.T[1], Z.thirdWheel),
    thirdPivotTop: v3(PIV.T[0], PIV.T[1], 0.001045),
    fourthWheel: v3(PIV.F[0], PIV.F[1], Z.fourthWheel),
    fourthPivotTop: v3(PIV.F[0], PIV.F[1], 0.001045),
    escapeWheel: v3(PIV.E[0], PIV.E[1], Z.escapeWheel),
    escapePivotTop: v3(PIV.E[0], PIV.E[1], 0.001045),
    palletFork: v3(PIV.P[0], PIV.P[1], Z.palletFork),
    palletForkTop: v3(PIV.P[0], PIV.P[1], 0.001045),
    balance: v3(PIV.K[0], PIV.K[1], Z.balanceWheel),
    balanceJewelTop: v3(PIV.K[0], PIV.K[1], 0.002372),
    hairspring: v3(PIV.K[0], PIV.K[1], Z.hairspring),
    balanceBridge: v3(PIV.K[0], PIV.K[1], Z.balanceBridge),
    balanceBridgeArcBottom: v3(PIV.K[0], PIV.K[1] - 4.32 * MM, Z.balanceBridge),
    crownWheel: v3(PIV.CW[0], PIV.CW[1], Z.winding),
    windingPinion: v3(0.00372, 0, Z.winding),
    windingStemMid: v3((0.00255 + 0.01385) / 2, 0, Z.winding),
    windingStemTip: v3(0.01385, 0, Z.winding),
    windingStemInner: v3(0.00255, 0, Z.winding),
    reverserWheelA: v3(PIV.R1[0], PIV.R1[1], Z.reverser),
    reverserWheelB: v3(PIV.R2[0], PIV.R2[1], Z.reverser),
    automaticWheel: v3(PIV.AW[0], PIV.AW[1], Z.autoWheel),
    automaticModulePlate: v3(0, 0, Z.autoPlate),
    rotorHub: v3(0, 0, Z.rotorWeight),
    rotorWeightMid: v3(0, -0.0082, Z.rotorWeight),
    rotorJewel: v3(0, 0, Z.rotorMin),
    mainplatePlane: v3(0, 0, Z.mainplate),
    mainplateRear: v3(0, 0, -0.00294),
    spacerRing: v3(0, 0.01385, Z.spacer),
    spacerRingTop: v3(0, 0.01425, Z.spacer),
    dateFinger: v3(PIV.DF[0], PIV.DF[1], Z.dateFinger),
    dateFingerTip: v3(PIV.DF[0] + 1.42 * MM, PIV.DF[1] - 5.48 * MM, Z.dateFinger),
    intermediateDateWheel: v3(PIV.IDW[0], PIV.IDW[1], Z.dateWheel),
    dateJumper: v3(9.6 * MM, -4.4 * MM, 0.00221),
    dateJumperTip: v3(9.17 * MM, -4.4 * MM, 0.00221),
    calendarPlate: v3(7.2 * MM, -4.4 * MM, Z.calendarPlate),
    trainBridgePlane: v3(0, 0, Z.trainBridge),
    frontDeck: v3(0, 0, Z.trainBridge),
    jewelDeck: v3(PIV.K[0], PIV.K[1], 0.00218),
    // direction helpers
    axisCrown: v3(1, 0, 0),
    axisDial: v3(0, 0, 1),
    twelveOClock: v3(0, 1, 0),
  };
  ctx.anchors = anchors;

  // Bounding box of the assembled movement (uses current child transforms, world = root-local).
  root.updateMatrixWorld(true);
  const bounds = new THREE.Box3().setFromObject(root);
  root.updateMatrixWorld(true);

  root.userData = {
    kind: 'movement',
    id: 'movement',
    units: 'metres',
    axes: { front: '+Z (dial/crystal)', rear: '-Z (caseback)', crown: '+X (3 o’clock)', twelve: '+Y' },
    triangleEstimate: ctx.totalTris,
    meshCount: ctx.totalMeshes,
    drawCalls: ctx.totalMeshes,
    materials: Object.keys(palette),
    zRangeAssembled: [Number(bounds.min.z.toFixed(6)), Number(bounds.max.z.toFixed(6))],
    boundsAssembled: [bounds.min.toArray(), bounds.max.toArray()],
    groups: ctx.groups,
    layerOrderRearToFront: LAYER_ORDER,
    explodeOffsets: EXPLODE,
    explodeContract: 'parts is flat; add offset (metres, pure Z at t=1) to each part.object.position; never transform twice',
    spinConvention: {
      continuous: 'angle(t) = phase + speed * t           // speed = rad/s (signed)',
      oscillate: 'angle(t) = phase + amplitude * sin(2π * speed * t)   // speed = Hz, amplitude = rad',
      ratchet: 'angle(t) = phase + stepAngle * floor(speed * t)        // speed = steps/s, stepAngle = rad/step',
    },
    jewels: ctx.jewels,
    jewelCount: ctx.jewels.length,
    jewelsInJewelsPart: ctx.jewels.filter((j) => j.host !== 'rotor' && j.host !== 'mainplate' && j.host !== 'automaticModule').length,
    fasteners: ctx.fasteners,
    fastenerCount: ctx.fasteners.length,
    fastenersInFastenersPart: ctx.fasteners.filter((f) => f.host !== 'rotor' && f.host !== 'mainplate' && f.host !== 'automaticModule').length,
  };

  return {
    group: root,
    parts: ctx.parts,
    spins: ctx.spins,
    anchors,
    triangleEstimate: ctx.totalTris,
  };
}
