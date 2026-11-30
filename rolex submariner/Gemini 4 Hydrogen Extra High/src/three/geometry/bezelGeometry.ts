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
  // 1. 120-Tooth Authentic Tapered & Scalloped 18ct Yellow Gold Submariner Bezel Ring
  // Smooth rounded coin-edge finger-grip scallops matching Submariner 126613LB reference.
  const fluteCount = 120;
  const stepsPerFlute = 8;
  const segsAng = fluteCount * stepsPerFlute;

  // Cross-section rings: [radiusBase, z, scallopDepthFactor]
  // Inner bore wall -> bottom chamfer -> rounded scalloped outer grip -> top bezel shoulder -> inner seat
  const ringProfile: Array<[number, number, number]> = [
    [0.01820, -0.00022, 0.0],
    [0.01980, -0.00022, 0.12],
    [0.02038, -0.00002, 0.65],
    [0.02052,  0.00028, 1.00],
    [0.02034,  0.00062, 0.90],
    [0.01986,  0.00084, 0.35],
    [0.01928,  0.00088, 0.0],
    [0.01820,  0.00084, 0.0],
  ];

  const kPositions: number[] = [];
  const kUvs: number[] = [];
  const kIndices: number[] = [];
  const rpLen = ringProfile.length;

  for (let ia = 0; ia <= segsAng; ia++) {
    const theta = (ia / segsAng) * Math.PI * 2;
    const cos = Math.cos(theta);
    const sin = Math.sin(theta);
    const frac = (ia % stepsPerFlute) / stepsPerFlute;
    // Smooth sinusoidal concave finger scallop with rounded polished crests (never sharp sawteeth)
    const groove = 0.5 - 0.5 * Math.cos(frac * Math.PI * 2);
    const notch = Math.pow(groove, 1.05) * 0.00038;

    for (let ir = 0; ir < rpLen; ir++) {
      const [baseR, z, depthFac] = ringProfile[ir]!;
      const r = baseR - notch * depthFac;
      const x = cos * r;
      const y = sin * r;
      kPositions.push(x, y, z);
      kUvs.push(0.5 + x * 24, 0.5 + y * 24);
    }
  }

  for (let ia = 0; ia < segsAng; ia++) {
    for (let ir = 0; ir < rpLen; ir++) {
      const nr = (ir + 1) % rpLen;
      const a = ia * rpLen + ir;
      const b = (ia + 1) * rpLen + ir;
      const c = (ia + 1) * rpLen + nr;
      const d = ia * rpLen + nr;
      kIndices.push(a, b, c, a, c, d);
    }
  }

  const carrierKnurledGold = new THREE.BufferGeometry();
  carrierKnurledGold.setAttribute('position', new THREE.Float32BufferAttribute(kPositions, 3));
  carrierKnurledGold.setAttribute('uv', new THREE.Float32BufferAttribute(kUvs, 2));
  carrierKnurledGold.setIndex(kIndices);
  carrierKnurledGold.computeVertexNormals();
  // Weld periodic theta=0/2pi seam normals on knurled bezel ring
  {
    const nAttr = carrierKnurledGold.attributes.normal!;
    for (let ir = 0; ir < rpLen; ir++) {
      const i0 = ir;
      const i1 = segsAng * rpLen + ir;
      const nx = nAttr.getX(i0) + nAttr.getX(i1);
      const ny = nAttr.getY(i0) + nAttr.getY(i1);
      const nz = nAttr.getZ(i0) + nAttr.getZ(i1);
      const len = Math.hypot(nx, ny, nz) || 1;
      nAttr.setXYZ(i0, nx / len, ny / len, nz / len);
      nAttr.setXYZ(i1, nx / len, ny / len, nz / len);
    }
    nAttr.needsUpdate = true;
  }
  carrierKnurledGold.computeBoundingSphere();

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
  // Weld periodic theta=0/2pi vertex normals at 3 o'clock so no horizontal lighting seam cuts across the 15-min baton!
  {
    const nAttr = cerachromInsert.attributes.normal!;
    for (let p = 0; p < pLen; p++) {
      const i0 = p;
      const i1 = segsT * pLen + p;
      const nx = nAttr.getX(i0) + nAttr.getX(i1);
      const ny = nAttr.getY(i0) + nAttr.getY(i1);
      const nz = nAttr.getZ(i0) + nAttr.getZ(i1);
      const len = Math.hypot(nx, ny, nz) || 1;
      nAttr.setXYZ(i0, nx / len, ny / len, nz / len);
      nAttr.setXYZ(i1, nx / len, ny / len, nz / len);
    }
    nAttr.needsUpdate = true;
  }

  // 3. 12 o'clock Gold Pip Collar & Luminous Chromalight Pearl centered inside the gold triangle
  const pipGoldFrame = new THREE.TorusGeometry(0.00066, 0.00012, 16, 36);
  const pipLumePearl = new THREE.SphereGeometry(0.00057, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.56);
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
