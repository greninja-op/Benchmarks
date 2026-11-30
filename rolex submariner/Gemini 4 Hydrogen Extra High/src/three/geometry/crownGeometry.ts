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
  // 1. 28-flute knurled gold crown body + beveled inner shoulder & domed outer face
  const fluteShape = new THREE.Shape();
  const teeth = 28;
  const steps = 4;
  const rOut = 0.00386;
  const rIn = 0.00348;
  for (let i = 0; i < teeth * steps; i++) {
    const frac = (i % steps) / steps;
    const a = (i / (teeth * steps)) * Math.PI * 2;
    const wave = 0.5 + 0.5 * Math.cos(frac * Math.PI * 2);
    const r = THREE.MathUtils.lerp(rIn, rOut, Math.pow(wave, 0.55));
    if (i === 0) fluteShape.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else fluteShape.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  fluteShape.closePath();

  const knurl = new THREE.ExtrudeGeometry(fluteShape, {
    depth: 0.0020,
    bevelEnabled: true,
    bevelSegments: 3,
    steps: 1,
    bevelSize: 0.00016,
    bevelThickness: 0.00024,
  });
  // Extrude is along +Z -> rotate Y +90deg so +Z points along +X
  knurl.rotateY(Math.PI / 2);
  knurl.translate(-0.0008, 0, 0);

  // Inner tapered collar & domed outer plateau
  const capPts: THREE.Vector2[] = [
    new THREE.Vector2(0.0018, -0.0017),
    new THREE.Vector2(0.0028, -0.0015),
    new THREE.Vector2(0.00335, -0.0009),
    new THREE.Vector2(0.00342, 0.0012),
    new THREE.Vector2(0.0029, 0.00165),
    new THREE.Vector2(0.0, 0.00185),
  ];
  const capDome = new THREE.LatheGeometry(capPts, 48);
  // Lathe revolves around Y; rotate -PI/2 around Z so +Y becomes +X
  capDome.rotateZ(-Math.PI / 2);

  const crownKnurledBody = mergeList([knurl, capDome]);
  knurl.dispose();
  capDome.dispose();

  // 2. 3D Raised Coronet + 3 Horizontal Triplock Dots on Crown Outer Face (+X)
  const emblemParts: THREE.BufferGeometry[] = [];
  // Base oval ring
  const ring = new THREE.TorusGeometry(0.00058, 0.00009, 10, 24);
  ring.scale(1.0, 0.34, 1.0);
  ring.translate(0, -0.00055, 0);
  emblemParts.push(ring);

  // 5 prongs + pearl tips
  const angles = [-0.46, -0.23, 0, 0.23, 0.46];
  const lengths = [0.0012, 0.00145, 0.0016, 0.00145, 0.0012];
  angles.forEach((ang, idx) => {
    const len = lengths[idx]!;
    const pGeo = new THREE.ConeGeometry(0.00011, len, 10);
    pGeo.translate(0, len * 0.5, 0);
    pGeo.rotateZ(-ang);
    pGeo.translate(Math.sin(ang) * 0.00035, -0.00048, 0);
    emblemParts.push(pGeo);

    const tip = new THREE.SphereGeometry(0.00014, 12, 10);
    tip.translate(
      Math.sin(ang) * (0.00035 + len),
      -0.00048 + Math.cos(ang) * len,
      0
    );
    emblemParts.push(tip);
  });

  // 3 Triplock dots below coronet (center dot slightly larger on yellow gold / Rolesor crown)
  [-0.00062, 0, 0.00062].forEach((dx, idx) => {
    const dot = new THREE.SphereGeometry(idx === 1 ? 0.00016 : 0.00011, 12, 10);
    dot.translate(dx, -0.00122, 0);
    emblemParts.push(dot);
  });

  const crownFaceEmblem = mergeList(emblemParts);
  emblemParts.forEach((g) => g.dispose());
  // Rotate from +Z face onto +X face
  crownFaceEmblem.rotateY(Math.PI / 2);
  crownFaceEmblem.translate(0.00182, 0.00012, 0);

  // 3. Threaded Steel Crown Tube (exposed during unscrewing & pull)
  const tubeParts: THREE.BufferGeometry[] = [];
  const tubeCore = new THREE.CylinderGeometry(0.00175, 0.00175, 0.0044, 32);
  tubeCore.rotateZ(-Math.PI / 2);
  tubeParts.push(tubeCore);
  // External thread ribs along tube
  for (let i = 0; i < 8; i++) {
    const rib = new THREE.TorusGeometry(0.00182, 0.00009, 10, 32);
    rib.rotateY(Math.PI / 2);
    rib.translate(-0.0014 + i * 0.00034, 0, 0);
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
  const stem = new THREE.LatheGeometry(stemPts, 20);
  stem.rotateZ(-Math.PI / 2);

  // 5. Three Triplock O-Ring Seals along tube/stem
  const sealParts: THREE.BufferGeometry[] = [];
  [-0.0009, 0.0002, 0.0012].forEach((sx) => {
    const oRing = new THREE.TorusGeometry(0.00188, 0.00018, 12, 32);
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
