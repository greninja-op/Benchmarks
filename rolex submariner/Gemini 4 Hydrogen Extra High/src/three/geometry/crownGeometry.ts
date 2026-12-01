import * as THREE from 'three';

export interface CrownGeometries {
  crownKnurledBody: THREE.BufferGeometry;
  crownFaceEmblem: THREE.BufferGeometry;
  tubeThreaded: THREE.BufferGeometry;
  stem: THREE.BufferGeometry;
  seals: THREE.BufferGeometry;
  dispose: () => void;
}

function mergeList(geos: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const nonIndexed = geos.map((g) => (g.index ? g.toNonIndexed() : g));
  let totalVerts = 0;
  for (const g of nonIndexed) totalVerts += g.attributes.position!.count;
  const pos = new Float32Array(totalVerts * 3);
  const norm = new Float32Array(totalVerts * 3);
  const uv = new Float32Array(totalVerts * 2);
  let off = 0;
  for (const g of nonIndexed) {
    const p = g.attributes.position!;
    const n = g.attributes.normal!;
    const u = g.attributes.uv;
    pos.set(p.array as Float32Array, off * 3);
    norm.set(n.array as Float32Array, off * 3);
    if (u) uv.set(u.array as Float32Array, off * 2);
    off += p.count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(norm, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  out.computeBoundingSphere();
  nonIndexed.forEach((g) => g.dispose());
  return out;
}

/**
 * Triplock Crown oriented along local +X axis (outer face at +X, stem toward -X).
 */
export function createCrownGeometries(): CrownGeometries {
  // 1. 24-flute smooth lofted gold crown body with chamfered shoulders & welded seam normals
  const fluteCount = 24;
  const stepsPerFlute = 6;
  const segsAng = fluteCount * stepsPerFlute;
  // Cross-section [x, radiusBase, fluteDepthFactor]
  const crownProfile: Array<[number, number, number]> = [
    [-0.00170, 0.00180, 0.0],
    [-0.00145, 0.00282, 0.0],
    [-0.00095, 0.00338, 0.25],
    [-0.00072, 0.00382, 0.90],
    [-0.00025, 0.00388, 1.0],
    [0.00085, 0.00388, 1.0],
    [0.00118, 0.00380, 0.85],
    [0.00142, 0.00348, 0.25],
    [0.00168, 0.00314, 0.0],
    [0.00180, 0.00255, 0.0],
    [0.00183, 0.00001, 0.0],
  ];
  const cpLen = crownProfile.length;
  const kPos: number[] = [];
  const kUv: number[] = [];
  const kIdx: number[] = [];

  for (let ia = 0; ia <= segsAng; ia++) {
    const theta = (ia / segsAng) * Math.PI * 2;
    const cos = Math.cos(theta);
    const sin = Math.sin(theta);
    const frac = (ia % stepsPerFlute) / stepsPerFlute;
    // Rounded Rolex-style fluted grip (wide smooth crest, clean curved valley)
    const valley = 0.5 - 0.5 * Math.cos(frac * Math.PI * 2);
    const notch = Math.pow(valley, 1.35) * 0.00042;
    for (let ip = 0; ip < cpLen; ip++) {
      const [x, rBase, fac] = crownProfile[ip]!;
      const r = Math.max(0.00001, rBase - notch * fac);
      const y = cos * r;
      const z = sin * r;
      kPos.push(x, y, z);
      kUv.push(0.5 + x * 120, 0.5 + theta / (Math.PI * 2));
    }
  }
  for (let ia = 0; ia < segsAng; ia++) {
    for (let ip = 0; ip < cpLen - 1; ip++) {
      const a = ia * cpLen + ip;
      const b = (ia + 1) * cpLen + ip;
      const c = (ia + 1) * cpLen + (ip + 1);
      const d = ia * cpLen + (ip + 1);
      kIdx.push(a, b, c, a, c, d);
    }
  }
  const crownKnurledBody = new THREE.BufferGeometry();
  crownKnurledBody.setAttribute('position', new THREE.Float32BufferAttribute(kPos, 3));
  crownKnurledBody.setAttribute('uv', new THREE.Float32BufferAttribute(kUv, 2));
  crownKnurledBody.setIndex(kIdx);
  crownKnurledBody.computeVertexNormals();
  {
    const nAttr = crownKnurledBody.attributes.normal!;
    for (let ip = 0; ip < cpLen; ip++) {
      const i0 = ip;
      const i1 = segsAng * cpLen + ip;
      const nx = nAttr.getX(i0) + nAttr.getX(i1);
      const ny = nAttr.getY(i0) + nAttr.getY(i1);
      const nz = nAttr.getZ(i0) + nAttr.getZ(i1);
      const len = Math.hypot(nx, ny, nz) || 1;
      nAttr.setXYZ(i0, nx / len, ny / len, nz / len);
      nAttr.setXYZ(i1, nx / len, ny / len, nz / len);
    }
    nAttr.needsUpdate = true;
  }
  crownKnurledBody.computeBoundingSphere();

  // 2. Sculpted 3D Raised Coronet + 3 Triplock Dots on Crown Outer Face (+X)
  const emblemParts: THREE.BufferGeometry[] = [];
  const ring = new THREE.TorusGeometry(0.00082, 0.000135, 14, 32);
  ring.scale(1.0, 0.33, 1.0);
  ring.translate(0, -0.00064, 0);
  emblemParts.push(ring);

  const angles = [-0.44, -0.22, 0, 0.22, 0.44];
  const lengths = [0.00162, 0.00196, 0.00214, 0.00196, 0.00162];
  angles.forEach((ang, idx) => {
    const len = lengths[idx]!;
    const pGeo = new THREE.CylinderGeometry(0.000095, 0.000165, len, 12);
    pGeo.translate(0, len * 0.5, 0);
    pGeo.rotateZ(-ang);
    pGeo.translate(Math.sin(ang) * 0.00044, -0.00054, 0);
    emblemParts.push(pGeo);

    const tip = new THREE.SphereGeometry(0.000155, 14, 10);
    tip.translate(
      Math.sin(ang) * (0.00044 + len),
      -0.00054 + Math.cos(ang) * len,
      0
    );
    emblemParts.push(tip);
  });

  // 3 Triplock dots below coronet (equal sized for 18 ct yellow gold Triplock crown)
  [-0.00078, 0, 0.00078].forEach((dx) => {
    const dot = new THREE.SphereGeometry(0.000165, 14, 10);
    dot.translate(dx, -0.00148, 0);
    emblemParts.push(dot);
  });

  const crownFaceEmblem = mergeList(emblemParts);
  emblemParts.forEach((g) => g.dispose());
  crownFaceEmblem.rotateY(Math.PI / 2);
  // Orient coronet upright toward dial (+Z) at rest (Phase 01 hero upright per PDF p.1 & p.3)
  crownFaceEmblem.rotateX(Math.PI / 2);
  crownFaceEmblem.translate(0.00180, 0, 0.00018);

  // 3. Precision CNC Helical-Threaded Steel Crown Tube (exposed during unscrewing & pull)
  const tubeParts: THREE.BufferGeometry[] = [];
  const tubeCore = new THREE.CylinderGeometry(0.00168, 0.00168, 0.0052, 40);
  tubeCore.rotateZ(-Math.PI / 2);
  tubeCore.translate(0.0003, 0, 0);
  tubeParts.push(tubeCore);
  const collar = new THREE.CylinderGeometry(0.00195, 0.00208, 0.00078, 40);
  collar.rotateZ(-Math.PI / 2);
  collar.translate(-0.00172, 0, 0);
  tubeParts.push(collar);

  const helixPts: THREE.Vector3[] = [];
  const helixTurns = 8.5;
  const helixSteps = 210;
  for (let i = 0; i <= helixSteps; i++) {
    const f = i / helixSteps;
    const x = THREE.MathUtils.lerp(-0.00110, 0.00265, f);
    const ang = f * helixTurns * Math.PI * 2;
    const r = 0.00173;
    helixPts.push(new THREE.Vector3(x, Math.cos(ang) * r, Math.sin(ang) * r));
  }
  const helixCurve = new THREE.CatmullRomCurve3(helixPts);
  const helixThread = new THREE.TubeGeometry(helixCurve, 190, 0.000072, 8, false);
  tubeParts.push(helixThread);

  const tubeThreaded = mergeList(tubeParts);
  tubeParts.forEach((g) => g.dispose());

  // 4. Winding Stem (machined stepped steel arbor extending into movement & pulled crown)
  const stemPts: THREE.Vector2[] = [
    new THREE.Vector2(0.00042, -0.0075),
    new THREE.Vector2(0.00042, -0.0025),
    new THREE.Vector2(0.00065, -0.0023),
    new THREE.Vector2(0.00065, 0.0032),
    new THREE.Vector2(0.00052, 0.0034),
    new THREE.Vector2(0.00052, 0.0094),
  ];
  const stem = new THREE.LatheGeometry(stemPts, 24);
  stem.rotateZ(-Math.PI / 2);

  // 5. Three Slim Triplock Viton O-Ring Seals recessed cleanly along tube/stem (never burying helical threads)
  const sealParts: THREE.BufferGeometry[] = [];
  [-0.0014, 0.0002, 0.0020].forEach((sx, idx) => {
    const rad = idx === 2 ? 0.00158 : 0.00172;
    const oRing = new THREE.TorusGeometry(rad, 0.000068, 12, 36);
    oRing.rotateY(Math.PI / 2);
    oRing.translate(sx, 0, 0);
    sealParts.push(oRing);
  });
  const seals = mergeList(sealParts);
  sealParts.forEach((g) => g.dispose());

  return {
    crownKnurledBody,
    crownFaceEmblem,
    tubeThreaded,
    stem,
    seals,
    dispose: () => {
      crownKnurledBody.dispose();
      crownFaceEmblem.dispose();
      tubeThreaded.dispose();
      stem.dispose();
      seals.dispose();
    },
  };
}
