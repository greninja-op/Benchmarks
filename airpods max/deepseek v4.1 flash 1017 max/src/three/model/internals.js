import * as THREE from 'three';

/* ============================================================================
 * AirPods Max - ear cup internal acoustics & electronics
 * ----------------------------------------------------------------------------
 * Contract: docs/CONTRACTS.md section 3 + lead correction (2026-11 z convention).
 *
 * Cup-local space:  origin = centre of the cup opening plane.
 *   +Z  outward, toward the anodised aluminium shell dome (z 0 .. +1.55).
 *   -Z  toward the ear / cushion.
 *   Cavity: x in [-3.2, 3.2], y in [-4.25, 4.25], z in [0.0, 1.55].
 *
 * Layer rest z (layer.group.position.z):
 *   electronics  +0.78   (H1 board + cells, pressed against the shell ceiling)
 *   driver       +0.22   (cone faces -Z)
 *   baffle       -0.15   (perforated grille plate closing the cup opening)
 *
 * The showcase animates  group.position.z = restZ - explode * explodeDistance.
 * Fault lines are chosen so the three layers never touch at rest and open
 * cleanly along -Z.
 *
 * Only the shared material instances from materials.js are used - no clones,
 * no colour literals, no external textures. All geometry is procedural.
 * ========================================================================== */

const TAU = Math.PI * 2;
const DEG = Math.PI / 180;

/* Layer rest z - exported for the lead's animation code. */
export const CUP_INTERNALS_REST = Object.freeze({
  electronics: 0.78,
  driver: 0.22,
  baffle: -0.15,
});

/* Explode distances along -Z. */
export const CUP_INTERNALS_EXPLODE = Object.freeze({
  electronics: 2.4,
  driver: 4.8,
  baffle: 7.2,
});

/* One full perforatedGrille texture tile covers this many cm of plate.
 * procedural.js builds it with a 16x16 grid of oval holes (hole ~0.60/0.70 of
 * the pitch). At 7.6 cm per tile the pitch is 4.75 mm and the oval holes read
 * ~2.9 x 3.3 mm on the baffle - matching the reference macro. */
const GRILLE_TILE_CM = 7.6;

/* ================================================================ helpers */

function makeRng(seed) {
  let s = seed >>> 0;
  return function next() {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* --- 2D shapes --------------------------------------------------------- */

/* Rounds the corners of an arbitrary CCW polygon with quadratic fillets. */
function roundedPolygon(points, radius) {
  const n = points.length;
  const p = points.map((pt) => new THREE.Vector2(pt[0], pt[1]));
  const corners = [];
  for (let i = 0; i < n; i++) {
    const prev = p[(i + n - 1) % n];
    const cur = p[i];
    const next = p[(i + 1) % n];
    const dPrev = new THREE.Vector2().subVectors(cur, prev);
    const dNext = new THREE.Vector2().subVectors(next, cur);
    const lenPrev = dPrev.length();
    const lenNext = dNext.length();
    dPrev.normalize();
    dNext.normalize();
    const r = Math.min(radius, lenPrev * 0.49, lenNext * 0.49);
    corners.push({
      entry: new THREE.Vector2().copy(cur).addScaledVector(dPrev, -r),
      exit: new THREE.Vector2().copy(cur).addScaledVector(dNext, r),
      cur,
    });
  }
  const shape = new THREE.Shape();
  shape.moveTo(corners[0].exit.x, corners[0].exit.y);
  for (let i = 1; i <= n; i++) {
    const c = corners[i % n];
    shape.lineTo(c.entry.x, c.entry.y);
    shape.quadraticCurveTo(c.cur.x, c.cur.y, c.exit.x, c.exit.y);
  }
  shape.closePath();
  return shape;
}

function roundedRectShape(halfW, halfH, radius) {
  return roundedPolygon(
    [
      [-halfW, -halfH],
      [halfW, -halfH],
      [halfW, halfH],
      [-halfW, halfH],
    ],
    radius,
  );
}

/* Squircle washer: outer rounded rect with a rounded rect hole. */
function bandShape(oHalfW, oHalfH, oRadius, iHalfW, iHalfH, iRadius) {
  const shape = roundedRectShape(oHalfW, oHalfH, oRadius);
  shape.holes.push(roundedRectShape(iHalfW, iHalfH, iRadius));
  return shape;
}

/* Superellipse (squircle-ish oval) helpers - used for the grille opening. */
function superellipsePoint(a, b, n, theta) {
  const c = Math.cos(theta);
  const s = Math.sin(theta);
  const x = a * Math.sign(c) * Math.pow(Math.abs(c), 2 / n);
  const y = b * Math.sign(s) * Math.pow(Math.abs(s), 2 / n);
  return [x, y];
}

function superellipseShape(a, b, n, segments = 72) {
  const shape = new THREE.Shape();
  for (let i = 0; i <= segments; i++) {
    const [x, y] = superellipsePoint(a, b, n, (i / segments) * TAU);
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  return shape;
}

function superBandShape(oA, oB, oN, iA, iB, iN, segments = 64) {
  const shape = superellipseShape(oA, oB, oN, segments);
  shape.holes.push(superellipseShape(iA, iB, iN, segments));
  return shape;
}

function circleHole(x, y, r) {
  const path = new THREE.Path();
  path.absarc(x, y, r, 0, TAU, true);
  return path;
}

function extrudeGeo(shape, depth, opts = {}) {
  const bevel = opts.bevel !== undefined ? opts.bevel : 0.02;
  const g = new THREE.ExtrudeGeometry(shape, {
    depth,
    steps: 1,
    curveSegments: opts.curveSegments || 18,
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelOffset: 0,
    bevelSegments: opts.bevelSegments || 3,
  });
  return g;
}

/* Move a geometry so its bounding box centre sits at zc on the z axis. */
function centerZ(geo, zc) {
  geo.computeBoundingBox();
  const bb = geo.boundingBox;
  geo.translate(0, 0, zc - (bb.min.z + bb.max.z) * 0.5);
  return geo;
}

/* --- revolved solids --------------------------------------------------- */

/* Revolve a 2D profile of [radius, z] pairs around the z axis. */
function latheGeo(profile, segments = 72) {
  const pts = profile.map((pt) => new THREE.Vector2(Math.max(pt[0], 0.0002), pt[1]));
  const geo = new THREE.LatheGeometry(pts, segments, 0, TAU);
  geo.rotateX(Math.PI / 2);
  return geo;
}

/* Flip a closed-ish revolved solid if its winding came out inside-out. */
function fixOrientation(geo) {
  const index = geo.getIndex();
  const pos = geo.getAttribute('position');
  if (!index || !pos) return geo;
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  let vol = 0;
  for (let i = 0; i < index.count; i += 3) {
    a.fromBufferAttribute(pos, index.getX(i));
    b.fromBufferAttribute(pos, index.getX(i + 1));
    c.fromBufferAttribute(pos, index.getX(i + 2));
    vol += a.dot(b.clone().cross(c));
  }
  if (vol < 0) {
    const arr = index.array;
    for (let i = 0; i < arr.length; i += 3) {
      const t = arr[i + 1];
      arr[i + 1] = arr[i + 2];
      arr[i + 2] = t;
    }
    index.needsUpdate = true;
    const nor = geo.getAttribute('normal');
    if (nor) {
      const na = nor.array;
      for (let i = 0; i < na.length; i++) na[i] = -na[i];
      nor.needsUpdate = true;
    }
  }
  return geo;
}

/* Chamfered solid disc, base at z=0, top at z=h. */
function discGeo(radius, h, bevel = 0.012, segments = 40) {
  const b = Math.min(bevel, h * 0.4, radius * 0.4);
  const profile = [
    [0.004, 0],
    [radius - b, 0],
    [radius, b],
    [radius, h - b],
    [radius - b, h],
    [0.004, h],
    [0.004, 0],
  ];
  return fixOrientation(latheGeo(profile, segments));
}

/* Chamfered solid annulus. */
function ringGeo(rIn, rOut, z0, z1, segments = 72, chamfer = 0) {
  const h = z1 - z0;
  const c = Math.min(chamfer, h * 0.4, (rOut - rIn) * 0.4);
  let profile;
  if (c > 0.0005) {
    profile = [
      [rIn, z0],
      [rOut - c, z0],
      [rOut, z0 + c],
      [rOut, z1 - c],
      [rOut - c, z1],
      [rIn, z1],
      [rIn, z0],
    ];
  } else {
    profile = [
      [rIn, z0],
      [rOut, z0],
      [rOut, z1],
      [rIn, z1],
      [rIn, z0],
    ];
  }
  return fixOrientation(latheGeo(profile, segments));
}

/* Tube swept along a Catmull-Rom curve through [x,y,z] points. */
function tubeGeo(points, radius, radialSegments = 7, tubularSegments = 28) {
  const curve = new THREE.CatmullRomCurve3(
    points.map((p) => new THREE.Vector3(p[0], p[1], p[2])),
    false,
    'catmullrom',
    0.5,
  );
  return new THREE.TubeGeometry(curve, tubularSegments, radius, radialSegments, false);
}

/* Flat flexible-cable ribbon. The ribbon lies flat against the layer plane:
 * width follows the in-plane perpendicular to the path, thickness is along Z,
 * so the broad face of the cable shows toward the ear (-Z). */
function ribbonGeo(points, width, thickness, steps = 24) {
  const curve = new THREE.CatmullRomCurve3(
    points.map((p) => new THREE.Vector3(p[0], p[1], p[2])),
    false,
    'catmullrom',
    0.5,
  );
  const halfW = width * 0.5;
  const halfT = thickness * 0.5;
  const up = new THREE.Vector3(0, 0, 1);
  const fallback = new THREE.Vector3(0, 1, 0);
  const rings = [];
  const T = new THREE.Vector3();
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const C = curve.getPointAt(t);
    curve.getTangentAt(t, T).normalize();
    // W: in-plane direction across the cable
    const W = new THREE.Vector3().crossVectors(up, T);
    if (W.lengthSq() < 1e-6) W.crossVectors(fallback, T);
    W.normalize();
    // N: thickness direction (roughly +Z)
    const N = new THREE.Vector3().crossVectors(T, W).normalize();
    rings.push({
      t,
      C,
      corners: [
        C.clone().addScaledVector(W, halfW).addScaledVector(N, halfT),
        C.clone().addScaledVector(W, -halfW).addScaledVector(N, halfT),
        C.clone().addScaledVector(W, -halfW).addScaledVector(N, -halfT),
        C.clone().addScaledVector(W, halfW).addScaledVector(N, -halfT),
      ],
    });
  }
  const pos = [];
  const nor = [];
  const uv = [];
  const idx = [];
  const v = [0, 1, 1, 0];
  function pushTri(a, b, c, ua, va, ub, vb, uc, vc) {
    const n = new THREE.Vector3()
      .subVectors(b, a)
      .cross(new THREE.Vector3().subVectors(c, a))
      .normalize();
    const base = pos.length / 3;
    pos.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
    nor.push(n.x, n.y, n.z, n.x, n.y, n.z, n.x, n.y, n.z);
    uv.push(ua, va, ub, vb, uc, vc);
    idx.push(base, base + 1, base + 2);
  }
  const totalLen = Math.max(0.01, curve.getLength());
  for (let i = 0; i < steps; i++) {
    const r0 = rings[i];
    const r1 = rings[i + 1];
    for (let k = 0; k < 4; k++) {
      const a = r0.corners[k];
      const b = r0.corners[(k + 1) % 4];
      const c = r1.corners[(k + 1) % 4];
      const d = r1.corners[k];
      const u0 = r0.t * totalLen * 0.5;
      const u1 = r1.t * totalLen * 0.5;
      const v0 = v[k];
      const v1 = v[(k + 1) % 4];
      pushTri(a, b, c, u0, v0, u0, v1, u1, v1);
      pushTri(a, c, d, u0, v0, u1, v1, u1, v0);
    }
  }
  // end caps
  const first = rings[0];
  const last = rings[steps];
  for (let k = 1; k < 3; k++) {
    pushTri(first.corners[0], first.corners[k], first.corners[k + 1], 0, 0, 0, 1, 1, 1);
    pushTri(last.corners[3], last.corners[k + 1], last.corners[k], 1, 0, 0, 1, 1, 1);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  return geo;
}

/* Domed superellipse grille patch. UVs are planar in cm / GRILLE_TILE_CM
 * units so the shared alpha-perforated material maps its oval holes at a
 * ~3-4 mm physical size across the baffle recess. */
function grillePatchGeo(rx, ry, n, centerZ, edgeZ, segments = 88, rings = 14) {
  const pos = [];
  const uv = [];
  const idx = [];
  pos.push(0, 0, centerZ);
  uv.push(0, 0);
  const base = 1;
  for (let j = 1; j <= rings; j++) {
    const rr = j / rings;
    const z = centerZ + (edgeZ - centerZ) * rr * rr;
    for (let i = 0; i <= segments; i++) {
      const [bx, by] = superellipsePoint(rx, ry, n, (i / segments) * TAU);
      const x = bx * rr;
      const y = by * rr;
      pos.push(x, y, z);
      // half-tile offset puts the patch centre on the texture's solid web
      // instead of a 4-hole crossing at the tile seam
      uv.push(x / GRILLE_TILE_CM + 0.5, y / GRILLE_TILE_CM + 0.5);
    }
  }
  const cols = segments + 1;
  for (let i = 0; i < segments; i++) {
    idx.push(0, base + i + 1, base + i);
  }
  for (let j = 0; j < rings - 1; j++) {
    const row = base + j * cols;
    const nextRow = row + cols;
    for (let i = 0; i < segments; i++) {
      const a = row + i;
      const b = a + 1;
      const c = nextRow + i;
      const d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  // face the ear (-Z)
  const nAttr = geo.getAttribute('normal');
  let sz = 0;
  for (let i = 0; i < nAttr.count; i++) sz += nAttr.getZ(i);
  if (sz > 0) {
    const arr = geo.getIndex().array;
    for (let i = 0; i < arr.length; i += 3) {
      const tmp = arr[i + 1];
      arr[i + 1] = arr[i + 2];
      arr[i + 2] = tmp;
    }
    geo.getIndex().needsUpdate = true;
    geo.computeVertexNormals();
  }
  return geo;
}

/* Baking helpers ------------------------------------------------------- */

function newKit() {
  return { buckets: new Map() };
}

function put(kit, key, geo, x = 0, y = 0, z = 0, rot = null, scale = null) {
  let arr = kit.buckets.get(key);
  if (!arr) {
    arr = [];
    kit.buckets.set(key, arr);
  }
  if (x || y || z || rot || scale) {
    const q = new THREE.Quaternion();
    if (rot) q.setFromEuler(new THREE.Euler(rot[0] || 0, rot[1] || 0, rot[2] || 0));
    const m = new THREE.Matrix4().compose(
      new THREE.Vector3(x, y, z),
      q,
      scale ? new THREE.Vector3(scale[0], scale[1], scale[2]) : new THREE.Vector3(1, 1, 1),
    );
    geo.applyMatrix4(m);
  }
  arr.push(geo);
  return geo;
}

/* Merge a list of geometries into one non-indexed BufferGeometry. */
function mergeGeos(list) {
  const names = ['position', 'normal', 'uv'];
  const arrays = { position: [], normal: [], uv: [] };
  let total = 0;
  for (let i = 0; i < list.length; i++) {
    let g = list[i];
    if (g.getIndex()) g = g.toNonIndexed();
    const count = g.getAttribute('position').count;
    total += count;
    for (let k = 0; k < names.length; k++) {
      const name = names[k];
      const size = name === 'uv' ? 2 : 3;
      const attr = g.getAttribute(name);
      arrays[name].push(attr ? attr.array : new Float32Array(count * size));
    }
    if (g !== list[i]) g.dispose();
  }
  const out = new THREE.BufferGeometry();
  for (let k = 0; k < names.length; k++) {
    const name = names[k];
    const size = name === 'uv' ? 2 : 3;
    const merged = new Float32Array(total * size);
    let offset = 0;
    const chunks = arrays[name];
    for (let i = 0; i < chunks.length; i++) {
      merged.set(chunks[i], offset);
      offset += chunks[i].length;
    }
    out.setAttribute(name, new THREE.BufferAttribute(merged, size));
  }
  out.computeBoundingSphere();
  return out;
}

function bake(kit, parent, materials, stats) {
  for (const [key, list] of kit.buckets) {
    if (!list.length) continue;
    const merged = mergeGeos(list);
    for (let i = 0; i < list.length; i++) list[i].dispose();
    const material = materials[key];
    if (!material) continue;
    const mesh = new THREE.Mesh(merged, material);
    mesh.name = 'internals-' + key;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    stats.triangles += merged.getAttribute('position').count / 3;
  }
}

/* --- detail primitives ------------------------------------------------- */

/* CNC/hex-socket screw: head sits at the placement z, shaft goes into +Z. */
function placeScrew(kit, x, y, z, scale = 1, spin = 0) {
  const head = new THREE.CylinderGeometry(0.056 * scale, 0.056 * scale, 0.026 * scale, 8, 1);
  head.rotateX(Math.PI / 2);
  head.translate(0, 0, 0.013 * scale);
  put(kit, 'screwSteel', head, x, y, z, [0, 0, spin]);
  const washer = new THREE.CylinderGeometry(0.085 * scale, 0.085 * scale, 0.012 * scale, 10, 1);
  washer.rotateX(Math.PI / 2);
  washer.translate(0, 0, 0.006 * scale);
  put(kit, 'screwSteel', washer, x, y, z, [0, 0, spin]);
  const shaft = new THREE.CylinderGeometry(0.031 * scale, 0.027 * scale, 0.10 * scale, 5, 1);
  shaft.rotateX(Math.PI / 2);
  shaft.translate(0, 0, -0.05 * scale);
  put(kit, 'screwSteel', shaft, x, y, z, [0, 0, spin]);
  const slot = new THREE.BoxGeometry(0.072 * scale, 0.014 * scale, 0.006 * scale);
  slot.translate(0, 0, 0.027 * scale);
  put(kit, 'seamDark', slot, x, y, z, [0, 0, spin]);
}

/* Screw whose head faces -Z (into the visible ear-side view). */
function placeScrewFacingEar(kit, x, y, z, scale = 1) {
  const head = new THREE.CylinderGeometry(0.056 * scale, 0.056 * scale, 0.026 * scale, 8, 1);
  head.rotateX(Math.PI / 2);
  head.translate(0, 0, -0.013 * scale);
  put(kit, 'screwSteel', head, x, y, z);
  const washer = new THREE.CylinderGeometry(0.085 * scale, 0.085 * scale, 0.012 * scale, 10, 1);
  washer.rotateX(Math.PI / 2);
  washer.translate(0, 0, -0.006 * scale);
  put(kit, 'screwSteel', washer, x, y, z);
  const shaft = new THREE.CylinderGeometry(0.031 * scale, 0.027 * scale, 0.10 * scale, 5, 1);
  shaft.rotateX(Math.PI / 2);
  shaft.translate(0, 0, 0.05 * scale);
  put(kit, 'screwSteel', shaft, x, y, z);
  const slot = new THREE.BoxGeometry(0.072 * scale, 0.014 * scale, 0.006 * scale);
  slot.translate(0, 0, -0.027 * scale);
  put(kit, 'seamDark', slot, x, y, z);
}

function roundBoxGeo(halfW, halfH, halfD, corner = 0.06, bevel = 0.015, curveSegments = 6) {
  const b = Math.min(bevel, halfD * 0.4);
  const shape = roundedRectShape(halfW - b, halfH - b, Math.min(corner, Math.min(halfW, halfH) * 0.9));
  const geo = extrudeGeo(shape, Math.max(0.02, 2 * (halfD - b)), {
    bevel: b,
    bevelSegments: 1,
    curveSegments,
  });
  centerZ(geo, 0);
  return geo;
}

/* Triangle count of a geometry (index-aware). */
function triCountOf(geo) {
  if (geo.getIndex()) return geo.getIndex().count / 3;
  return geo.getAttribute('position').count / 3;
}

function addDome(kit, key, x, y, zApex, radius, height, segs = 48, rings = 16) {
  const geo = new THREE.SphereGeometry(radius, segs, rings, 0, TAU, 0, Math.PI / 2);
  geo.rotateX(-Math.PI / 2);
  geo.scale(1, 1, height / radius);
  geo.translate(x, y, zApex + height);
  put(kit, key, geo);
}

/* ================================================================ layer 1
 * ELECTRONICS - H1 logic board, two battery cells, flex harness, mics,
 * steel retainer ring. Group rest z = +0.78. Local +Z faces shell ceiling.
 * ========================================================================== */

function buildElectronics(materials, stats) {
  const root = new THREE.Group();
  root.name = 'internals-electronics';
  const kit = newKit();
  const rnd = makeRng(0x51a7);

  /* --- structural carrier ring, pressed to the shell ceiling ---------- */
  const carrier = extrudeGeo(
    bandShape(3.06, 4.12, 1.94, 2.60, 3.66, 1.55),
    0.12,
    { bevel: 0.014, bevelSegments: 1, curveSegments: 14 },
  );
  centerZ(carrier, 0.24);
  put(kit, 'cupInteriorDark', carrier);

  // steel retainer ring on the carrier face (magnet-ring mounting hardware)
  const steelRing = extrudeGeo(
    bandShape(2.98, 4.04, 1.90, 2.74, 3.80, 1.66),
    0.028,
    { bevel: 0.008, bevelSegments: 1, curveSegments: 14 },
  );
  centerZ(steelRing, 0.167);
  put(kit, 'magnetChrome', steelRing);

  // eight spring clips on the carrier rim + eight screws through the ring
  const rimPoints = [
    [0, 3.66], [2.15, 3.21], [2.60, 0], [2.15, -3.21],
    [0, -3.66], [-2.15, -3.21], [-2.60, 0], [-2.15, 3.21],
  ];
  for (let i = 0; i < rimPoints.length; i++) {
    const [px, py] = rimPoints[i];
    const ang = Math.atan2(py, px) + Math.PI / 2;
    const clip = roundBoxGeo(0.13, 0.055, 0.05, 0.02, 0.006);
    put(kit, 'pivotSteel', clip, px, py, 0.205, [0, 0, ang]);
  }
  const screwPoints = [
    [0, 3.90], [2.45, 3.40], [2.88, 0], [2.45, -3.40],
    [0, -3.90], [-2.45, -3.40], [-2.88, 0], [-2.45, 3.40],
  ];
  for (let i = 0; i < screwPoints.length; i++) {
    placeScrewFacingEar(kit, screwPoints[i][0], screwPoints[i][1], 0.153, 0.85);
  }

  /* --- two battery cells, one per side of the cavity ------------------- */
  for (let side = 0; side < 2; side++) {
    const sgn = side === 0 ? -1 : 1;
    const rot = [0, 0, sgn * 4 * DEG];
    const cx = sgn * 1.92;
    const cy = -0.20;

    const body = extrudeGeo(roundedRectShape(0.55, 1.50, 0.30), 0.30, {
      bevel: 0.042,
      bevelSegments: 2,
      curveSegments: 12,
    });
    centerZ(body, 0.10);
    put(kit, 'chipBlack', body, cx, cy, 0, rot);

    // cell clamp sleeve
    const sleeve = extrudeGeo(bandShape(0.635, 1.585, 0.33, 0.555, 1.505, 0.30), 0.22, {
      bevel: 0.008,
      bevelSegments: 1,
      curveSegments: 8,
    });
    centerZ(sleeve, 0.115);
    put(kit, 'cupInteriorDark', sleeve, cx, cy, 0, rot);

    // wrap bands / label on the ear-facing face
    const wrap = extrudeGeo(bandShape(0.565, 1.515, 0.305, 0.515, 1.465, 0.26), 0.01, {
      bevel: 0,
      curveSegments: 10,
    });
    centerZ(wrap, -0.095);
    put(kit, 'seamDark', wrap, cx, cy, 0, rot);

    const label = extrudeGeo(roundedRectShape(0.20, 0.30, 0.04), 0.006, {
      bevel: 0,
      curveSegments: 6,
    });
    centerZ(label, -0.099);
    put(kit, 'foamLight', label, cx, cy + 0.22, 0, rot);
    // thin seam lines on the label area
    for (let s = 0; s < 3; s++) {
      const line = new THREE.BoxGeometry(0.30, 0.014, 0.004);
      put(kit, 'seamDark', line, cx, cy + 0.06 + s * 0.09, -0.1005, rot);
    }

    // copper terminals + tab connector at the top-inner edge
    for (let t = 0; t < 2; t++) {
      const pad = roundBoxGeo(0.075, 0.045, 0.008, 0.015, 0.004, 6);
      put(kit, 'copper', pad, cx - sgn * 0.33, cy + 1.24 + t * 0.10, -0.103, rot);
    }
    const tab = roundBoxGeo(0.16, 0.11, 0.028, 0.03, 0.008);
    put(kit, 'pcbBlack', tab, cx - sgn * 0.42, cy + 1.34, 0.12, rot);

    // mounting horns into the carrier
    for (let h = 0; h < 2; h++) {
      const hy = -0.95 + h * 1.7;
      const horn = roundBoxGeo(0.10, 0.16, 0.055, 0.025, 0.008);
      put(kit, 'cupInteriorDark', horn, sgn * 2.50, cy + hy, 0.235, rot);
      placeScrewFacingEar(kit, sgn * 2.50, cy + hy, 0.183, 0.7);
    }
  }

  /* --- H1 logic board (component side faces -Z) ------------------------ */
  const boardShape = roundedRectShape(1.10, 0.62, 0.18);
  const board = extrudeGeo(boardShape, 0.085, {
    bevel: 0.008,
    bevelSegments: 1,
    curveSegments: 10,
  });
  centerZ(board, 0.146);
  put(kit, 'pcbGreen', board, 0.15, 1.95, 0);

  // stiffener frame behind the board
  const stiffener = extrudeGeo(bandShape(1.34, 0.86, 0.22, 1.06, 0.58, 0.18), 0.035, {
    bevel: 0.006,
    bevelSegments: 1,
    curveSegments: 10,
  });
  centerZ(stiffener, 0.222);
  put(kit, 'chipBlack', stiffener, 0.15, 1.95, 0);

  // H1 package + die
  const h1 = roundBoxGeo(0.31, 0.27, 0.035, 0.03, 0.01, 5);
  put(kit, 'chipBlack', h1, 0.22, 2.02, 0.070);
  const h1die = roundBoxGeo(0.17, 0.15, 0.012, 0.015, 0.004, 4);
  put(kit, 'driverMetal', h1die, 0.22, 2.02, 0.024);

  // RF shield cans
  put(kit, 'stemSteel', roundBoxGeo(0.40, 0.24, 0.04, 0.04, 0.012, 6), -0.58, 1.78, 0.062);
  put(kit, 'stemSteel', roundBoxGeo(0.26, 0.33, 0.04, 0.04, 0.012, 6), 0.84, 2.21, 0.062);
  put(kit, 'stemSteel', roundBoxGeo(0.22, 0.18, 0.035, 0.03, 0.010, 5), -0.48, 2.26, 0.066);

  // board-to-flex connector
  put(kit, 'pcbBlack', roundBoxGeo(0.085, 0.20, 0.045, 0.02, 0.008, 4), -1.17, 1.93, 0.058);
  put(kit, 'flexOrange', roundBoxGeo(0.022, 0.165, 0.018, 0.008, 0.004, 4), -1.245, 1.93, 0.055);

  // passives on the visible face (cheap boxes / short cylinders)
  const passives = 26;
  for (let i = 0; i < passives; i++) {
    const px = 0.15 + (rnd() * 2 - 1) * 0.92;
    const py = 1.95 + (rnd() * 2 - 1) * 0.48;
    // keep clear of the big packages
    if (Math.abs(px - 0.22) < 0.42 && Math.abs(py - 2.02) < 0.36) continue;
    if (px < -0.12 && px > -1.02 && py > 1.50 && py < 2.08) continue;
    if (px > 0.52 && py > 1.82) continue;
    const isCap = rnd() > 0.55;
    if (isCap) {
      const g = new THREE.BoxGeometry(0.11, 0.06, 0.034);
      put(kit, 'chipBlack', g, px, py, 0.093);
    } else {
      const g = new THREE.CylinderGeometry(0.032, 0.032, 0.028, 6, 1);
      g.rotateX(Math.PI / 2);
      put(kit, 'copper', g, px, py, 0.094);
    }
  }
  // copper test pads
  for (let i = 0; i < 5; i++) {
    const px = -0.95 + i * 0.42;
    const g = new THREE.CylinderGeometry(0.05, 0.05, 0.008, 8, 1);
    g.rotateX(Math.PI / 2);
    put(kit, 'copper', g, px, 1.46, 0.101);
  }
  // board screws
  const boardScrews = [
    [-0.77, 1.50], [1.05, 1.50], [-0.77, 2.40], [1.05, 2.40],
  ];
  for (let i = 0; i < boardScrews.length; i++) {
    placeScrewFacingEar(kit, boardScrews[i][0], boardScrews[i][1], 0.105, 0.72);
  }
  // label on the shell-facing side
  const boardLabel = extrudeGeo(roundedRectShape(0.40, 0.24, 0.04), 0.006, {
    bevel: 0,
    curveSegments: 8,
  });
  put(kit, 'foamLight', boardLabel, 0.15, 1.95, 0.192);

  /* --- amplifier / DSP module (centre, below H1) ----------------------- */
  put(kit, 'chipBlack', roundBoxGeo(0.52, 0.55, 0.14, 0.06, 0.020, 6), 0, -0.95, 0.06);
  put(kit, 'copper', roundBoxGeo(0.40, 0.14, 0.008, 0.02, 0.004, 4), 0, -0.83, -0.085);
  put(kit, 'stemSteel', roundBoxGeo(0.30, 0.20, 0.02, 0.03, 0.008, 5), 0, -1.22, -0.078);
  for (let i = 0; i < 4; i++) {
    const sx = i % 2 === 0 ? -0.40 : 0.40;
    const sy = i < 2 ? -0.62 : -1.28;
    placeScrewFacingEar(kit, sx, sy, -0.082, 0.62);
  }

  /* --- lower I/O board ------------------------------------------------ */
  const lower = extrudeGeo(roundedRectShape(1.12, 0.60, 0.18), 0.085, {
    bevel: 0.008,
    bevelSegments: 1,
    curveSegments: 10,
  });
  centerZ(lower, 0.125);
  put(kit, 'pcbGreen', lower, 0, -2.55, 0);
  put(kit, 'stemSteel', roundBoxGeo(0.42, 0.25, 0.038, 0.04, 0.012, 6), -0.42, -2.70, 0.045);
  put(kit, 'stemSteel', roundBoxGeo(0.28, 0.22, 0.038, 0.04, 0.012, 5), 0.56, -2.38, 0.045);
  put(kit, 'chipBlack', roundBoxGeo(0.22, 0.11, 0.035, 0.02, 0.008, 5), 0.30, -2.78, 0.048);
  put(kit, 'pcbBlack', roundBoxGeo(0.20, 0.075, 0.035, 0.02, 0.006, 4), -0.95, -2.82, 0.05);
  put(kit, 'flexOrange', roundBoxGeo(0.03, 0.20, 0.012, 0.01, 0.004, 4), -1.16, -2.62, 0.04);
  // copper contacts along the bottom edge
  for (let i = 0; i < 4; i++) {
    const g = new THREE.BoxGeometry(0.12, 0.07, 0.02);
    put(kit, 'copper', g, -0.42 + i * 0.28, -3.10, 0.04);
  }
  for (let i = 0; i < 10; i++) {
    const px = 0 + (rnd() * 2 - 1) * 0.85;
    const py = -2.55 + (rnd() * 2 - 1) * 0.36;
    if (px < -0.06 && py > -2.98 && py < -2.44) continue;
    if (px > 0.26 && py < -2.58) continue;
    put(kit, 'chipBlack', new THREE.BoxGeometry(0.1, 0.06, 0.032), px, py, 0.09);
  }
  const lowerScrews = [
    [-0.96, -2.08], [0.96, -2.08], [-0.96, -3.00], [0.96, -3.00],
  ];
  for (let i = 0; i < lowerScrews.length; i++) {
    placeScrewFacingEar(kit, lowerScrews[i][0], lowerScrews[i][1], 0.083, 0.65);
  }

  /* --- top control / crown contact board ------------------------------ */
  const topBoard = extrudeGeo(roundedRectShape(0.58, 0.26, 0.10), 0.06, {
    bevel: 0.006,
    bevelSegments: 1,
    curveSegments: 8,
  });
  centerZ(topBoard, 0.145);
  put(kit, 'pcbGreen', topBoard, -0.35, 3.30, 0);
  const topRing = new THREE.TorusGeometry(0.20, 0.035, 8, 28);
  put(kit, 'stemSteel', topRing, -0.52, 3.32, 0.113, [0, 0, 0]);
  for (let i = 0; i < 3; i++) {
    put(kit, 'chipBlack', new THREE.BoxGeometry(0.14, 0.1, 0.04), -0.06 + i * 0.14, 3.34, 0.098);
  }
  put(kit, 'flexOrange', roundBoxGeo(0.11, 0.20, 0.012, 0.02, 0.004, 4), -0.35, 3.02, 0.10);
  placeScrew(kit, -0.82, 3.48, 0.115, 0.6);
  placeScrew(kit, 0.12, 3.48, 0.115, 0.6);

  /* --- microphone / sensor modules ------------------------------------ */
  buildMicModule(kit, 1.22, 3.18, 0.10, 'z');
  buildMicModule(kit, 0.0, -3.52, 0.10, 'z');
  buildMicModule(kit, 2.55, -2.70, 0.08, 'x');

  /* --- flex harness (wires + flat ribbons on the ear-facing side) ------ */
  const flex = [
    { pts: [[-0.35, 1.28, 0.06], [0.0, 0.85, 0.0], [0.28, 0.22, -0.02], [0.28, -0.38, -0.01], [0.02, -0.42, 0.03]], w: 0.30, t: 0.032 },
    { pts: [[-1.55, -1.05, -0.10], [-1.44, -1.72, -0.05], [-1.08, -2.05, 0.01], [-0.62, -2.14, 0.05]], w: 0.26, t: 0.03 },
    { pts: [[1.43, 0.94, -0.095], [1.60, 1.45, -0.02], [1.24, 1.86, 0.02], [0.84, 1.96, 0.03]], w: 0.22, t: 0.028 },
    { pts: [[0.34, -3.06, 0.03], [0.10, -3.30, 0.01], [0.0, -3.40, 0.02]], w: 0.18, t: 0.026 },
    { pts: [[0.92, 2.54, 0.05], [1.14, 2.84, 0.03], [1.20, 3.02, 0.03]], w: 0.18, t: 0.026 },
  ];
  for (let i = 0; i < flex.length; i++) {
    put(kit, 'flexOrange', ribbonGeo(flex[i].pts, flex[i].w, flex[i].t, 22));
  }
  // exposed copper traces running along the two main ribbons
  put(kit, 'copper', ribbonGeo(
    [[-0.40, 1.30, 0.062], [0.0, 0.87, 0.002], [0.30, 0.24, -0.018], [0.30, -0.36, -0.008], [0.04, -0.40, 0.032]],
    0.20, 0.012, 20,
  ));
  put(kit, 'copper', ribbonGeo(
    [[1.47, 0.92, -0.098], [1.62, 1.43, -0.022], [1.26, 1.84, 0.022], [0.86, 1.94, 0.032]],
    0.14, 0.010, 16,
  ));
  // coaxial cable loop + antenna lead
  put(kit, 'seamDark', tubeGeo(
    [[0.35, -0.52, 0.05], [0.92, -0.82, 0.10], [0.86, -1.48, 0.11], [0.34, -1.90, 0.06]],
    0.058, 7, 26,
  ));
  put(kit, 'seamDark', tubeGeo(
    [[-1.30, -0.30, -0.07], [-1.32, -1.10, -0.06], [-1.20, -2.30, -0.02], [-1.00, -2.60, 0.02]],
    0.045, 6, 22,
  ));
  put(kit, 'copper', tubeGeo(
    [[0.30, 0.20, 0.02], [0.55, -0.25, -0.03], [0.52, -0.92, 0.02], [0.28, -1.45, 0.04]],
    0.020, 5, 20,
  ));

  /* --- rim harness: flexible bus loops linking both cells & boards ------ */
  put(kit, 'flexOrange', ribbonGeo(
    [[-2.48, -1.35, 0.155], [-2.36, -2.55, 0.15], [-1.55, -3.34, 0.145], [0.0, -3.46, 0.14], [1.55, -3.34, 0.145], [2.36, -2.55, 0.15], [2.48, -1.35, 0.155]],
    0.24, 0.03, 30,
  ));
  put(kit, 'flexOrange', ribbonGeo(
    [[-2.48, 1.28, 0.155], [-2.40, 2.35, 0.15], [-1.35, 2.82, 0.145], [0.55, 2.78, 0.14], [1.95, 2.42, 0.145], [2.48, 1.32, 0.155]],
    0.22, 0.028, 28,
  ));
  put(kit, 'flexOrange', ribbonGeo(
    [[-2.20, 1.95, 0.10], [-1.90, 2.75, 0.09], [-1.10, 3.30, 0.08], [-0.30, 3.52, 0.075]],
    0.16, 0.024, 18,
  ));
  put(kit, 'copper', ribbonGeo(
    [[-2.44, -1.55, 0.157], [-2.32, -2.50, 0.152], [-1.50, -3.29, 0.147], [0.0, -3.41, 0.142], [1.50, -3.29, 0.147], [2.32, -2.50, 0.152], [2.44, -1.55, 0.157]],
    0.15, 0.010, 26,
  ));
  // connector blocks where the harness taps into the cells / boards
  const harnessNodes = [
    [-2.50, -1.30, 0.15], [2.50, -1.30, 0.15], [2.50, 1.30, 0.15], [-1.35, 2.80, 0.15],
  ];
  for (let i = 0; i < harnessNodes.length; i++) {
    const n = harnessNodes[i];
    put(kit, 'pcbBlack', roundBoxGeo(0.16, 0.12, 0.045, 0.03, 0.008, 5), n[0], n[1], n[2]);
    put(kit, 'copper', roundBoxGeo(0.10, 0.07, 0.008, 0.02, 0.003, 4), n[0], n[1], n[2] - 0.05);
  }
  // two small steel tie-down clips over the harness
  const tiePoints = [[-2.43, -2.55, 0.155], [2.43, -2.55, 0.155], [0.05, -3.42, 0.15]];
  for (let i = 0; i < tiePoints.length; i++) {
    const t = tiePoints[i];
    put(kit, 'pivotSteel', roundBoxGeo(0.12, 0.07, 0.045, 0.02, 0.006, 4), t[0], t[1], t[2]);
  }

  /* --- small sensor glass accents ------------------------------------- */
  const glass = new THREE.SphereGeometry(0.075, 16, 8, 0, TAU, 0, Math.PI / 2);
  glass.rotateX(-Math.PI / 2);
  glass.scale(1, 1, 0.55);
  put(kit, 'sensorGlass', glass, 0.22, 2.02, 0.012);
  const glass2 = new THREE.CylinderGeometry(0.055, 0.055, 0.02, 16, 1);
  glass2.rotateX(Math.PI / 2);
  put(kit, 'sensorGlass', glass2, -0.52, 3.32, 0.10);

  bake(kit, root, materials, stats);
  return root;
}

/* Small mic / sensor module. Built in local space with its brass port facing
 * -Z, then placed (optionally rotated) as one rigid part. axis 'z' faces -Z
 * (ear side); axis 'x' faces +X (toward the cup wall). */
function buildMicModule(kit, x, y, zCenter, axis) {
  const rot = axis === 'x' ? [0, Math.PI / 2, 0] : [0, 0, 0];
  // module body, 0.005..0.195 in local z
  put(kit, 'chipBlack', roundBoxGeo(0.24, 0.18, 0.095, 0.05, 0.02, 5), x, y, zCenter, rot);
  // brass/gold acoustic port pointing toward the ear (-Z)
  const port = new THREE.CylinderGeometry(0.068, 0.075, 0.10, 12, 1);
  port.rotateX(Math.PI / 2);
  port.translate(0, 0, -0.11);
  put(kit, 'copper', port, x, y, zCenter, rot);
  const collar = new THREE.CylinderGeometry(0.10, 0.11, 0.028, 12, 1);
  collar.rotateX(Math.PI / 2);
  collar.translate(0, 0, -0.055);
  put(kit, 'seamDark', collar, x, y, zCenter, rot);
  const gasket = new THREE.TorusGeometry(0.105, 0.022, 6, 14);
  gasket.translate(0, 0, -0.048);
  put(kit, 'foamLight', gasket, x, y, zCenter, rot);
  const glass = new THREE.CylinderGeometry(0.048, 0.048, 0.012, 10, 1);
  glass.rotateX(Math.PI / 2);
  glass.translate(0, 0, -0.163);
  put(kit, 'sensorGlass', glass, x, y, zCenter, rot);
  // retaining bracket behind the module (toward the shell)
  const bracketHalfW = axis === 'x' ? 0.18 : 0.30;
  const bracket = roundBoxGeo(bracketHalfW, 0.22, 0.022, 0.04, 0.008, 5);
  bracket.translate(0, 0, 0.115);
  put(kit, 'stemSteel', bracket, x, y, zCenter, rot);
  // two tiny screws through the bracket
  for (let i = 0; i < 2; i++) {
    const g = new THREE.CylinderGeometry(0.035, 0.035, 0.014, 8, 1);
    g.rotateX(Math.PI / 2);
    g.translate(i === 0 ? -0.17 : 0.17, i === 0 ? 0.13 : -0.13, 0.132);
    put(kit, 'screwSteel', g, x, y, zCenter, rot);
  }
  // tiny side connector block
  const conn = roundBoxGeo(0.03, 0.06, 0.025, 0.01, 0.004, 4);
  conn.translate(0.21, -0.14, 0.03);
  put(kit, 'copper', conn, x, y, zCenter, rot);
}

/* ================================================================ layer 2
 * DRIVER - 40 mm dynamic driver, cone facing -Z, dual neodymium ring
 * magnet + steel yoke behind. Group rest z = +0.22.
 * ========================================================================== */

function buildDriver(materials, stats) {
  const root = new THREE.Group();
  root.name = 'internals-driver';
  const kit = newKit();

  /* --- pressed-steel basket frame ------------------------------------- */
  const frameOutline = roundedPolygon(
    [
      [-2.16, -1.52], [-2.16, 1.52], [-1.52, 2.16], [1.52, 2.16],
      [2.16, 1.52], [2.16, -1.52], [1.52, -2.16], [-1.52, -2.16],
    ],
    0.42,
  );
  frameOutline.holes.push(circleHole(0, 0, 1.98));
  const screwHoles = [
    [1.55, 1.55], [-1.55, 1.55], [-1.55, -1.55], [1.55, -1.55],
  ];
  for (let i = 0; i < screwHoles.length; i++) {
    frameOutline.holes.push(circleHole(screwHoles[i][0], screwHoles[i][1], 0.095));
  }
  const frame = extrudeGeo(frameOutline, 0.075, {
    bevel: 0.012,
    bevelSegments: 1,
    curveSegments: 14,
  });
  centerZ(frame, -0.0075); // spans about -0.045 .. +0.03
  put(kit, 'chipBlack', frame);

  // front lip around the cone opening
  put(kit, 'chipBlack', ringGeo(1.98, 2.14, -0.062, -0.02, 64, 0.012));

  // corner screw bosses + screws on the frame face
  for (let i = 0; i < screwHoles.length; i++) {
    const boss = new THREE.CylinderGeometry(0.16, 0.19, 0.05, 12, 1);
    boss.rotateX(Math.PI / 2);
    put(kit, 'pivotSteel', boss, screwHoles[i][0], screwHoles[i][1], -0.03);
    placeScrewFacingEar(kit, screwHoles[i][0], screwHoles[i][1], -0.048, 0.95);
  }

  /* --- surround + diaphragm ------------------------------------------- */
  const surround = new THREE.TorusGeometry(1.70, 0.088, 10, 72);
  surround.scale(1, 1, 0.62);
  put(kit, 'driverSurround', surround, 0, 0, -0.073);

  // diaphragm: closed lathe cross-section, centre dome slightly forward
  const front = [
    [0.02, -0.155], [0.34, -0.150], [0.64, -0.138], [0.92, -0.122],
    [1.14, -0.108], [1.38, -0.094], [1.59, -0.084],
  ];
  const back = [
    [1.62, -0.069], [1.38, -0.079], [1.14, -0.093], [0.92, -0.107],
    [0.64, -0.123], [0.34, -0.135], [0.02, -0.140],
  ];
  const diaProfile = front.concat(back).concat([[0.02, -0.155]]);
  put(kit, 'driverCone', fixOrientation(latheGeo(diaProfile, 80)));

  // metal mesh dust cap over the dome
  addDome(kit, 'driverMetal', 0, 0, -0.166, 0.92, 0.048, 48, 12);
  put(kit, 'driverMetal', ringGeo(0.90, 0.96, -0.124, -0.112, 56, 0.004));

  // dimple ring detail on the cone
  const dimpleRing = new THREE.TorusGeometry(1.22, 0.012, 6, 72);
  put(kit, 'driverCone', dimpleRing, 0, 0, -0.101);

  /* --- spider + basket interior --------------------------------------- */
  put(kit, 'seamDark', ringGeo(1.10, 1.70, -0.020, 0.008, 64, 0.004));
  put(kit, 'cupInteriorDark', ringGeo(1.74, 1.94, -0.02, 0.05, 64, 0.01));

  /* --- radial basket spokes on the +Z side ---------------------------- */
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + 11.25 * DEG;
    const c = Math.cos(a);
    const s = Math.sin(a);
    put(kit, 'chipBlack', tubeGeo(
      [[1.66 * c, 1.66 * s, 0.205], [1.90 * c, 1.90 * s, 0.115], [2.04 * c, 2.04 * s, 0.012]],
      0.055, 5, 8,
    ));
  }
  put(kit, 'chipBlack', ringGeo(1.60, 1.73, 0.020, 0.245, 64, 0.012));

  /* --- dual neodymium ring magnet + steel yoke ------------------------ */
  put(kit, 'magnetNeo', ringGeo(1.22, 1.60, 0.030, 0.230, 80, 0.012));
  put(kit, 'magnetNeo', ringGeo(0.78, 0.99, 0.030, 0.230, 72, 0.012));
  put(kit, 'copper', ringGeo(1.020, 1.180, 0.040, 0.220, 72, 0.004));
  // steel top plate over the outer magnet, pole cap over the gap
  put(kit, 'magnetChrome', ringGeo(1.18, 1.63, 0.230, 0.272, 80, 0.012));
  put(kit, 'magnetChrome', discGeo(0.76, 0.062, 0.010, 40), 0, 0, 0.222);
  put(kit, 'magnetChrome', ringGeo(1.00, 1.03, 0.230, 0.240, 48, 0.003));
  // vent holes in the top plate
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + 45 * DEG;
    const g = new THREE.CylinderGeometry(0.075, 0.075, 0.012, 10, 1);
    g.rotateX(Math.PI / 2);
    put(kit, 'seamDark', g, 1.40 * Math.cos(a), 1.40 * Math.sin(a), 0.271);
  }
  // rim screws that clamp the top plate
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + 22.5 * DEG;
    placeScrew(kit, 1.53 * Math.cos(a), 1.53 * Math.sin(a), 0.272, 0.65);
  }

  /* --- terminals, tinsel leads, coil wires ---------------------------- */
  for (let i = 0; i < 2; i++) {
    const sgn = i === 0 ? -1 : 1;
    put(kit, 'stemSteel', roundBoxGeo(0.13, 0.08, 0.02, 0.02, 0.006, 6), sgn * 1.55, -1.28, 0.045);
    put(kit, 'copper', tubeGeo(
      [[sgn * 1.55, -1.28, 0.04], [sgn * 1.30, -0.75, 0.06], [sgn * 1.12, -0.18, 0.14], [sgn * 1.05, 0.05, 0.20]],
      0.018, 5, 18,
    ));
    put(kit, 'flexOrange', roundBoxGeo(0.09, 0.055, 0.012, 0.02, 0.004, 5), sgn * 1.55, -1.42, 0.045);
  }

  bake(kit, root, materials, stats);
  return root;
}

/* ================================================================ layer 3
 * ACOUSTIC BAFFLE - squircle plate closing the cup opening, perforated
 * grille facing -Z, felt damping, 8 chrome magnet pads, pogo pins,
 * mounting pegs on the driver-facing side. Group rest z = -0.15.
 * ========================================================================== */

function buildBaffle(materials, stats) {
  const root = new THREE.Group();
  root.name = 'internals-baffle';
  const kit = newKit();

  /* --- main plate: squircle with a superellipse acoustic opening ------- */
  const GRILLE_RX = 1.40;
  const GRILLE_RY = 1.58;
  const GRILLE_N = 2.6;
  const plateOutline = roundedRectShape(3.02, 4.02, 1.88);
  plateOutline.holes.push(superellipseShape(GRILLE_RX, GRILLE_RY, GRILLE_N, 72));
  const plate = extrudeGeo(plateOutline, 0.10, {
    bevel: 0.018,
    bevelSegments: 2,
    curveSegments: 16,
  });
  centerZ(plate, 0);
  put(kit, 'bafflePlastic', plate);

  // polished perimeter bezel where the plate meets the cup rim
  const edgeBezel = extrudeGeo(bandShape(3.075, 4.075, 1.885, 2.99, 3.99, 1.87), 0.085, {
    bevel: 0.012,
    bevelSegments: 1,
    curveSegments: 14,
  });
  centerZ(edgeBezel, -0.008);
  put(kit, 'magnetChrome', edgeBezel);

  // raised moulded ridge on the plate face (reference shows a squircle step)
  const ridge = extrudeGeo(bandShape(2.80, 3.80, 1.78, 2.64, 3.64, 1.65), 0.058, {
    bevel: 0.014,
    bevelSegments: 1,
    curveSegments: 14,
  });
  centerZ(ridge, -0.068);
  put(kit, 'bafflePlastic', ridge);

  // engraved routing groove around the acoustic module
  const groove = extrudeGeo(superBandShape(2.00, 2.20, GRILLE_N, 1.94, 2.14, GRILLE_N, 64), 0.010, {
    bevel: 0,
    curveSegments: 6,
  });
  centerZ(groove, -0.060);
  put(kit, 'seamDark', groove);

  /* --- recessed acoustic well: two raised steps + perforated patch ----- */
  // outer moulded step
  const step2 = extrudeGeo(superBandShape(1.92, 2.10, GRILLE_N, 1.66, 1.84, GRILLE_N, 72), 0.072, {
    bevel: 0.012,
    bevelSegments: 1,
    curveSegments: 6,
  });
  centerZ(step2, -0.056);
  put(kit, 'bafflePlastic', step2);
  // inner raised bezel around the well
  const bezel = extrudeGeo(
    superBandShape(1.66, 1.84, GRILLE_N, GRILLE_RX - 0.03, GRILLE_RY - 0.03, GRILLE_N, 72),
    0.10,
    { bevel: 0.014, bevelSegments: 1, curveSegments: 6 },
  );
  centerZ(bezel, -0.064);
  put(kit, 'bafflePlastic', bezel);

  // perforated grille patch, gently domed and recessed inside the well
  const grille = grillePatchGeo(1.56, 1.74, GRILLE_N, -0.036, -0.020, 88, 12);
  put(kit, 'grillePerf', grille);

  // felt damping ring behind the patch (reads through the outer holes)
  const feltInner = extrudeGeo(superBandShape(1.62, 1.80, GRILLE_N, 1.28, 1.46, GRILLE_N, 64), 0.045, {
    bevel: 0.008,
    bevelSegments: 1,
    curveSegments: 6,
  });
  centerZ(feltInner, 0.018);
  put(kit, 'innerFelt', feltInner);

  /* --- eight chrome magnet pads (instanced) --------------------------- */
  const padGeo = discGeo(0.15, 0.040, 0.008, 24);
  padGeo.translate(0, 0, -0.040); // base at z 0, top at -0.040
  const padDotGeo = discGeo(0.048, 0.010, 0.003, 12);
  padDotGeo.translate(0, 0, -0.010);
  const padMatrices = [];
  const dotMatrices = [];
  const padAngles = [];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU + 22.5 * DEG;
    const px = 2.38 * Math.cos(a);
    const py = 3.28 * Math.sin(a);
    padAngles.push([px, py]);
    padMatrices.push(new THREE.Matrix4().makeTranslation(px, py, -0.068));
    dotMatrices.push(new THREE.Matrix4().makeTranslation(px, py, -0.1105));
  }
  const padMesh = new THREE.InstancedMesh(padGeo, materials.magnetChrome, 8);
  padMesh.name = 'internals-magnet-pads';
  const dotMesh = new THREE.InstancedMesh(padDotGeo, materials.seamDark, 8);
  dotMesh.name = 'internals-magnet-pad-centres';
  for (let i = 0; i < 8; i++) {
    padMesh.setMatrixAt(i, padMatrices[i]);
    dotMesh.setMatrixAt(i, dotMatrices[i]);
  }
  padMesh.instanceMatrix.needsUpdate = true;
  dotMesh.instanceMatrix.needsUpdate = true;
  padMesh.castShadow = true;
  padMesh.receiveShadow = true;
  dotMesh.castShadow = false;
  root.add(padMesh, dotMesh);
  stats.triangles += triCountOf(padGeo) * 8;
  stats.triangles += triCountOf(padDotGeo) * 8;

  // four countersunk front screws (read as bright dots on the plate face)
  const frontScrews = [[0, 3.52], [2.52, 0], [0, -3.52], [-2.52, 0]];
  for (let i = 0; i < frontScrews.length; i++) {
    placeScrewFacingEar(kit, frontScrews[i][0], frontScrews[i][1], -0.066, 0.7);
  }

  /* --- pogo pins ------------------------------------------------------ */
  for (let i = 0; i < 2; i++) {
    const px = (i === 0 ? -1 : 1) * 0.72;
    const py = -3.38;
    put(kit, 'bafflePlastic', ringGeo(0.09, 0.15, -0.098, -0.068, 16, 0.006), px, py, 0);
    put(kit, 'screwSteel', ringGeo(0.052, 0.066, -0.118, -0.098, 12, 0.004), px, py, 0);
    put(kit, 'screwSteel', ringGeo(0.028, 0.040, -0.128, -0.116, 10, 0.003), px, py, 0);
    put(kit, 'screwSteel', new THREE.TorusGeometry(0.052, 0.008, 5, 12), px, py, -0.104);
    put(kit, 'screwSteel', new THREE.TorusGeometry(0.052, 0.008, 5, 12), px, py, -0.114);
  }

  /* --- driver-facing (+Z) side ---------------------------------------- */
  // driver seat collar
  put(kit, 'bafflePlastic', ringGeo(2.24, 2.34, 0.055, 0.145, 72, 0.014));
  // felt gasket ring where the driver clamps to the housing
  put(kit, 'innerFelt', ringGeo(1.74, 2.04, 0.072, 0.098, 64, 0.006));
  // four spring clips that retain the driver
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU + 45 * DEG;
    const px = 2.29 * Math.cos(a);
    const py = 2.29 * Math.sin(a);
    const ang = a + Math.PI / 2;
    put(kit, 'chipBlack', roundBoxGeo(0.085, 0.155, 0.055, 0.02, 0.008, 4), px, py, 0.125, [0, 0, ang]);
    put(kit, 'screwSteel', ringGeo(0.05, 0.07, 0.16, 0.175, 12, 0.004), px, py, 0);
  }
  // stiffening ribs radiating to the rim
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    const c = Math.cos(a);
    const s = Math.sin(a);
    put(kit, 'bafflePlastic', tubeGeo(
      [[2.34 * c, 2.70 * s, 0.072], [2.62 * c, 3.14 * s, 0.070], [2.86 * c, 3.72 * s, 0.066]],
      0.032, 5, 8,
    ));
  }
  // chrome trim band following the squircle on the back rim
  const trim = extrudeGeo(bandShape(3.00, 4.00, 1.88, 2.90, 3.90, 1.82), 0.030, {
    bevel: 0.008,
    bevelSegments: 1,
    curveSegments: 14,
  });
  centerZ(trim, 0.080);
  put(kit, 'magnetChrome', trim);

  // mounting pegs (reference exploded dish)
  const pegAngles = [15, 75, 135, 195, 255, 315];
  for (let i = 0; i < pegAngles.length; i++) {
    const a = pegAngles[i] * DEG;
    const px = 2.55 * Math.cos(a);
    const py = 3.42 * Math.sin(a);
    const flange = new THREE.CylinderGeometry(0.20, 0.215, 0.035, 16, 1);
    flange.rotateX(Math.PI / 2);
    put(kit, 'bafflePlastic', flange, px, py, 0.077);
    const shaft = new THREE.CylinderGeometry(0.105, 0.115, 0.075, 14, 1);
    shaft.rotateX(Math.PI / 2);
    put(kit, 'bafflePlastic', shaft, px, py, 0.128);
    const tip = new THREE.CylinderGeometry(0.165, 0.155, 0.026, 16, 1);
    tip.rotateX(Math.PI / 2);
    put(kit, 'bafflePlastic', tip, px, py, 0.150);
    const cap = new THREE.CylinderGeometry(0.085, 0.095, 0.016, 12, 1);
    cap.rotateX(Math.PI / 2);
    put(kit, 'screwSteel', cap, px, py, 0.160);
    const slot = new THREE.BoxGeometry(0.06, 0.012, 0.006);
    put(kit, 'seamDark', slot, px, py, 0.169);
  }

  // pogo-pin flex tail + connector on the back
  put(kit, 'pcbBlack', roundBoxGeo(0.38, 0.16, 0.055, 0.03, 0.010, 8), 0.0, 3.30, 0.115);
  put(kit, 'copper', roundBoxGeo(0.30, 0.055, 0.008, 0.015, 0.003, 5), 0.0, 3.30, 0.062);
  put(kit, 'flexOrange', ribbonGeo(
    [[0.0, 3.30, 0.070], [0.02, 2.90, 0.125], [0.35, 2.50, 0.110], [0.62, 2.24, 0.085]],
    0.16, 0.018, 18,
  ));
  // back screws through the chrome trim
  const backScrews = [30, 90, 150, 210, 270, 330];
  for (let i = 0; i < backScrews.length; i++) {
    const a = backScrews[i] * DEG;
    placeScrew(kit, 2.30 * Math.cos(a), 2.96 * Math.sin(a), 0.078, 0.62);
  }

  // small service label on the back
  put(kit, 'foamLight', roundBoxGeo(0.42, 0.20, 0.004, 0.02, 0.002, 6), -1.90, -2.95, 0.069);

  root.userData.padAnchor = { x: padAngles[0][0], y: padAngles[0][1] };

  bake(kit, root, materials, stats);
  return root;
}

/* ============================================================ assembly == */

function addAnchor(parent, x, y, z) {
  const o = new THREE.Object3D();
  o.position.set(x, y, z);
  parent.add(o);
  return o;
}

export function createCupInternals(materials) {
  const stats = { triangles: 0 };

  const electronicsGroup = buildElectronics(materials, stats);
  const driverGroup = buildDriver(materials, stats);
  const baffleGroup = buildBaffle(materials, stats);

  const group = new THREE.Group();
  group.name = 'cup-internals';

  electronicsGroup.position.z = CUP_INTERNALS_REST.electronics;
  driverGroup.position.z = CUP_INTERNALS_REST.driver;
  baffleGroup.position.z = CUP_INTERNALS_REST.baffle;

  group.add(electronicsGroup, driverGroup, baffleGroup);

  const anchors = {
    electronics: addAnchor(electronicsGroup, 0.22, 2.02, 0.06),
    driver: addAnchor(driverGroup, 0, 0, 0.02),
    baffle: addAnchor(baffleGroup, 0, 0, -0.10),
    magnet: null,
  };
  // magnet anchor sits on the first chrome magnet pad (baffle layer)
  const pad = baffleGroup.userData.padAnchor;
  anchors.magnet = addAnchor(baffleGroup, pad.x, pad.y, -0.09);

  const layers = [
    {
      name: 'electronics',
      group: electronicsGroup,
      explodeDistance: CUP_INTERNALS_EXPLODE.electronics,
      restZ: CUP_INTERNALS_REST.electronics,
    },
    {
      name: 'driver',
      group: driverGroup,
      explodeDistance: CUP_INTERNALS_EXPLODE.driver,
      restZ: CUP_INTERNALS_REST.driver,
    },
    {
      name: 'baffle',
      group: baffleGroup,
      explodeDistance: CUP_INTERNALS_EXPLODE.baffle,
      restZ: CUP_INTERNALS_REST.baffle,
    },
  ];

  group.userData.triangleCount = Math.round(stats.triangles);
  group.userData.layers = layers;
  group.userData.anchors = anchors;

  return {
    group,
    layers,
    anchors,
    triangleCount: Math.round(stats.triangles),
  };
}
