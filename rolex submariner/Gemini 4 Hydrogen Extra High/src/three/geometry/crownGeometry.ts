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
  // 1. 24-flute smooth scalloped gold crown body + beveled inner collar & domed outer plateau
  const fluteShape = new THREE.Shape();
  const teeth = 24;
  const steps = 8;
  const rOut = 0.00388;
  const rIn = 0.00346;
  for (let i = 0; i < teeth * steps; i++) {
    const frac = (i % steps) / steps;
    const a = (i / (teeth * steps)) * Math.PI * 2;
    const cosWave = 0.5 + 0.65 * Math.cos(frac * Math.PI * 2);
    const p = THREE.MathUtils.clamp(cosWave, 0, 1);
    const smoothCrest = p * p * (3 - 2 * p);
    const r = THREE.MathUtils.lerp(rIn, rOut, smoothCrest);
    if (i === 0) fluteShape.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else fluteShape.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  fluteShape.closePath();

  const knurl = new THREE.ExtrudeGeometry(fluteShape, {
    depth: 0.00195,
    bevelEnabled: true,
    bevelSegments: 4,
    steps: 1,
    bevelSize: 0.00018,
    bevelThickness: 0.00028,
  });
  knurl.rotateY(Math.PI / 2);
  knurl.translate(-0.0008, 0, 0);

  // Inner tapered collar & cleanly chamfered outer face plateau
  const capPts: THREE.Vector2[] = [
    new THREE.Vector2(0.0018, -0.0017),
    new THREE.Vector2(0.0028, -0.0015),
    new THREE.Vector2(0.00338, -0.0009),
    new THREE.Vector2(0.00346, 0.00125),
    new THREE.Vector2(0.00315, 0.00166),
    new THREE.Vector2(0.00265, 0.00178),
    new THREE.Vector2(0.0, 0.00182),
  ];
  const capDome = new THREE.LatheGeometry(capPts, 64);
  capDome.rotateZ(-Math.PI / 2);

  const crownKnurledBody = mergeList([knurl, capDome]);
  knurl.dispose();
  capDome.dispose();

  // 2. Sculpted 3D Raised Coronet + 3 Triplock Dots on Crown Outer Face (+X)
  const emblemParts: THREE.BufferGeometry[] = [];
  const ring = new THREE.TorusGeometry(0.00084, 0.00015, 14, 32);
  ring.scale(1.0, 0.34, 1.0);
  ring.translate(0, -0.00062, 0);
  emblemParts.push(ring);

  const angles = [-0.46, -0.23, 0, 0.23, 0.46];
  const lengths = [0.00168, 0.00202, 0.00222, 0.00202, 0.00168];
  angles.forEach((ang, idx) => {
    const len = lengths[idx]!;
    const pGeo = new THREE.CylinderGeometry(0.000105, 0.000175, len, 12);
    pGeo.translate(0, len * 0.5, 0);
    pGeo.rotateZ(-ang);
    pGeo.translate(Math.sin(ang) * 0.00046, -0.00052, 0);
    emblemParts.push(pGeo);

    const tip = new THREE.SphereGeometry(0.00019, 16, 12);
    tip.translate(
      Math.sin(ang) * (0.00046 + len),
      -0.00052 + Math.cos(ang) * len,
      0
    );
    emblemParts.push(tip);
  });

  // 3 Triplock dots below coronet (equal sized for 18 ct yellow gold Triplock crown)
  [-0.00082, 0, 0.00082].forEach((dx) => {
    const dot = new THREE.SphereGeometry(0.00018, 16, 12);
    dot.translate(dx, -0.00152, 0);
    emblemParts.push(dot);
  });

  const crownFaceEmblem = mergeList(emblemParts);
  emblemParts.forEach((g) => g.dispose());
  crownFaceEmblem.rotateY(Math.PI / 2);
  // Orient coronet upright toward dial (+Z) at rest (Phase 01 hero upright per PDF p.1 & p.3)
  crownFaceEmblem.rotateX(Math.PI / 2);
  crownFaceEmblem.translate(0.00184, 0, 0.00018);

  // 3. Precision CNC-Threaded Steel Crown Tube (exposed during unscrewing & pull)
  const tubeParts: THREE.BufferGeometry[] = [];
  const tubeCore = new THREE.CylinderGeometry(0.00168, 0.00168, 0.0046, 40);
  tubeCore.rotateZ(-Math.PI / 2);
  tubeParts.push(tubeCore);
  const collar = new THREE.CylinderGeometry(0.00192, 0.00202, 0.00075, 40);
  collar.rotateZ(-Math.PI / 2);
  collar.translate(-0.0017, 0, 0);
  tubeParts.push(collar);
  for (let i = 0; i < 14; i++) {
    const rib = new THREE.TorusGeometry(0.00176, 0.000052, 10, 40);
    rib.rotateY(Math.PI / 2);
    rib.translate(-0.00115 + i * 0.00021, 0, 0);
    tubeParts.push(rib);
  }
  const tubeThreaded = mergeList(tubeParts);
  tubeParts.forEach((g) => g.dispose());

  // 4. Winding Stem (machined stepped steel arbor extending into movement)
  const stemPts: THREE.Vector2[] = [
    new THREE.Vector2(0.00042, -0.0075),
    new THREE.Vector2(0.00042, -0.0025),
    new THREE.Vector2(0.00065, -0.0023),
    new THREE.Vector2(0.00065, 0.0020),
    new THREE.Vector2(0.00052, 0.0022),
    new THREE.Vector2(0.00052, 0.0078),
  ];
  const stem = new THREE.LatheGeometry(stemPts, 24);
  stem.rotateZ(-Math.PI / 2);

  // 5. Three Seated Triplock Viton O-Ring Seals along tube/stem
  const sealParts: THREE.BufferGeometry[] = [];
  [-0.0008, 0.0003, 0.0013].forEach((sx) => {
    const oRing = new THREE.TorusGeometry(0.00178, 0.00011, 14, 36);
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
