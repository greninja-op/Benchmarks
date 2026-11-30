import * as THREE from 'three';

export interface BezelGeometries {
  carrierKnurledGold: THREE.BufferGeometry;
  carrierSteelInner: THREE.BufferGeometry;
  cerachromInsert: THREE.BufferGeometry;
  pipGoldFrame: THREE.BufferGeometry;
  pipLumePearl: THREE.BufferGeometry;
  dispose: () => void;
}

export function createBezelGeometries(): BezelGeometries {
  // 1. 120-Tooth Authentic Rolex Scalloped 18ct Yellow Gold Bezel Edge
  // 8 samples per flute produces smooth concave scallops + crisp flat-topped lands (never jagged triangles)
  const teethShape = new THREE.Shape();
  const fluteCount = 120;
  const rOuter = 0.02058;
  const rValley = 0.01978;
  const stepsPerFlute = 8;
  const totalPts = fluteCount * stepsPerFlute;

  for (let i = 0; i < totalPts; i++) {
    const frac = (i % stepsPerFlute) / stepsPerFlute;
    const ang = (i / totalPts) * Math.PI * 2;
    // Scalloped profile: wide smooth concave groove with slightly flattened gold crest
    const cosWave = 0.5 + 0.68 * Math.cos(frac * Math.PI * 2);
    const plateau = THREE.MathUtils.clamp(cosWave, 0, 1);
    const smoothCrest = plateau * plateau * (3 - 2 * plateau);
    const r = THREE.MathUtils.lerp(rValley, rOuter, smoothCrest);
    const x = Math.cos(ang) * r;
    const y = Math.sin(ang) * r;
    if (i === 0) teethShape.moveTo(x, y);
    else teethShape.lineTo(x, y);
  }
  teethShape.closePath();

  const innerHole = new THREE.Path();
  innerHole.absarc(0, 0, 0.0182, 0, Math.PI * 2, true);
  teethShape.holes.push(innerHole);

  const carrierKnurledGold = new THREE.ExtrudeGeometry(teethShape, {
    depth: 0.00105,
    bevelEnabled: true,
    bevelSegments: 4,
    steps: 1,
    bevelSize: 0.00022,
    bevelThickness: 0.00028,
  });
  carrierKnurledGold.translate(0, 0, -0.00022);

  // Inner Oystersteel bezel retaining ring
  const carrierPts: THREE.Vector2[] = [
    new THREE.Vector2(0.0155, -0.0004),
    new THREE.Vector2(0.0191, -0.0004),
    new THREE.Vector2(0.0191, 0.0008),
    new THREE.Vector2(0.0155, 0.0008),
    new THREE.Vector2(0.0155, -0.0004),
  ];
  const carrierSteelInner = new THREE.LatheGeometry(carrierPts, 96);
  carrierSteelInner.rotateX(Math.PI / 2);

  // 2. Blue Cerachrom Bezel Insert with slight sloped camber & planar UVs
  const segsT = 128;
  const rIn = 0.01555;
  const rOut = 0.01925;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const profile: Array<[number, number]> = [
    [rIn, -0.0001],
    [rIn, 0.00068],
    [rIn + 0.0003, 0.00082],
    [rOut - 0.00035, 0.00058],
    [rOut, 0.00032],
    [rOut, -0.0001],
  ];

  for (let t = 0; t <= segsT; t++) {
    const theta = (t / segsT) * Math.PI * 2;
    const cos = Math.cos(theta);
    const sin = Math.sin(theta);
    for (let p = 0; p < profile.length; p++) {
      const [rad, z] = profile[p]!;
      const x = cos * rad;
      const y = sin * rad;
      positions.push(x, y, z);
      const uvScale = 0.485 / rOut;
      uvs.push(0.5 + x * uvScale, 0.5 + y * uvScale);
    }
  }
  const pLen = profile.length;
  for (let t = 0; t < segsT; t++) {
    for (let p = 0; p < pLen; p++) {
      const np = (p + 1) % pLen;
      const a = t * pLen + p;
      const b = (t + 1) * pLen + p;
      const c = (t + 1) * pLen + np;
      const d = t * pLen + np;
      indices.push(a, d, c, a, c, b);
    }
  }
  const cerachromInsert = new THREE.BufferGeometry();
  cerachromInsert.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  cerachromInsert.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  cerachromInsert.setIndex(indices);
  cerachromInsert.computeVertexNormals();

  // 3. 12 o'clock Gold Pip Collar & Luminous Chromalight Pearl (compact, cleanly centered inside triangle)
  const pipGoldFrame = new THREE.TorusGeometry(0.00054, 0.00011, 14, 32);
  const pipLumePearl = new THREE.SphereGeometry(0.00048, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.58);
  pipLumePearl.rotateX(Math.PI / 2);

  return {
    carrierKnurledGold,
    carrierSteelInner,
    cerachromInsert,
    pipGoldFrame,
    pipLumePearl,
    dispose: () => {
      carrierKnurledGold.dispose();
      carrierSteelInner.dispose();
      cerachromInsert.dispose();
      pipGoldFrame.dispose();
      pipLumePearl.dispose();
    },
  };
}
