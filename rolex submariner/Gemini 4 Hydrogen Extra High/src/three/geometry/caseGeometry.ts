import * as THREE from 'three';

export interface CaseGeometries {
  middleCase: THREE.BufferGeometry;
  caseInteriorLip: THREE.BufferGeometry;
  lugsBrushed: THREE.BufferGeometry;
  lugsPolishedChamfer: THREE.BufferGeometry;
  crownGuards: THREE.BufferGeometry;
  rehaut: THREE.BufferGeometry;
  casebackBody: THREE.BufferGeometry;
  casebackFlutes: THREE.BufferGeometry;
  caseGasket: THREE.BufferGeometry;
  crystalGasket: THREE.BufferGeometry;
  dispose: () => void;
}

function mergeGeometries(geos: THREE.BufferGeometry[]): THREE.BufferGeometry {
  if (geos.length === 1) return geos[0]!;
  let totalVerts = 0;
  const nonIndexed = geos.map((g) => (g.index ? g.toNonIndexed() : g));
  for (const g of nonIndexed) {
    totalVerts += g.attributes.position!.count;
  }
  const pos = new Float32Array(totalVerts * 3);
  const norm = new Float32Array(totalVerts * 3);
  const uv = new Float32Array(totalVerts * 2);

  let offset = 0;
  for (const g of nonIndexed) {
    const pAttr = g.attributes.position!;
    const nAttr = g.attributes.normal!;
    const uAttr = g.attributes.uv;
    pos.set(pAttr.array as Float32Array, offset * 3);
    norm.set(nAttr.array as Float32Array, offset * 3);
    if (uAttr) {
      uv.set(uAttr.array as Float32Array, offset * 2);
    }
    offset += pAttr.count;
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
 * Builds one sculpted Submariner Oyster lug cleanly split into two non-overlapping vertex shells:
 * - `chamferOnly = false`: brushed top surface + inner bracelet wall + bottom lug face
 * - `chamferOnly = true`: mirror-polished outer top bevel, vertical case flank, and bottom bevel
 * Sharing exact seam coordinates eliminates every Z-fighting sawtooth artifact while giving crisp
 * flat-shaded / edge-split reflections.
 */
function buildSingleLugGeometry(
  sideX: 1 | -1,
  sideY: 1 | -1,
  chamferOnly: boolean
): THREE.BufferGeometry {
  const segsY = 24;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const pushQuad = (
    a: [number, number, number],
    b: [number, number, number],
    c: [number, number, number],
    d: [number, number, number]
  ) => {
    const base = positions.length / 3;
    positions.push(...a, ...b, ...c, ...d);
    // Planar metric UVs prevent anisotropic tangent warping across tapered quad diagonals
    const uvScale = 80;
    uvs.push(
      a[0] * uvScale,
      a[1] * uvScale,
      b[0] * uvScale,
      b[1] * uvScale,
      c[0] * uvScale,
      c[1] * uvScale,
      d[0] * uvScale,
      d[1] * uvScale
    );
    if (sideX * sideY > 0) {
      indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
    } else {
      indices.push(base, base + 2, base + 1, base, base + 3, base + 2);
    }
  };

  interface LugSlice {
    topIn: [number, number, number];
    topBevel: [number, number, number];
    flankTop: [number, number, number];
    flankBot: [number, number, number];
    botBevel: [number, number, number];
    botIn: [number, number, number];
  }

  const slices: LugSlice[] = [];
  for (let i = 0; i <= segsY; i++) {
    const t = i / segsY;
    // Start outside the bezel outer shoulder (r=0.0191) so lugs emerge cleanly from the middleCase flank
    const y = sideY * THREE.MathUtils.lerp(0.0138, 0.0242, t);
    // Top profile stays below bezel shelf (z <= 0.0020) and curves down toward wrist
    const zTop = THREE.MathUtils.lerp(0.00205, -0.00185, Math.pow(t, 1.38));
    const zBot = THREE.MathUtils.lerp(-0.0044, -0.00525, Math.pow(t, 1.08));

    // Smooth Oyster lug taper from round case shoulder down to crisp 25.0mm outer tip span
    const xOuterTop = sideX * THREE.MathUtils.lerp(0.0159, 0.01245, Math.pow(t, 0.88));
    const xOuterMid = sideX * THREE.MathUtils.lerp(0.01655, 0.01285, Math.pow(t, 0.88));
    // Inner lug wall follows circular middleCase skirt until clearing bezel radius, then forms 21mm opening
    const caseWallX = Math.sqrt(Math.max(0, 0.0178 * 0.0178 - y * y));
    const xInner = sideX * Math.max(0.0105, caseWallX);

    const chX = sideX * 0.00055;
    const chZ = 0.00055;

    slices.push({
      topIn: [xInner, y, zTop],
      topBevel: [xOuterTop - chX, y, zTop],
      flankTop: [xOuterMid, y, zTop - chZ],
      flankBot: [xOuterMid, y, zBot + chZ * 0.7],
      botBevel: [xOuterTop - chX * 0.65, y, zBot],
      botIn: [xInner, y, zBot],
    });
  }

  for (let i = 0; i < segsY; i++) {
    const s0 = slices[i]!;
    const s1 = slices[i + 1]!;

    if (!chamferOnly) {
      pushQuad(s0.topIn, s0.topBevel, s1.topBevel, s1.topIn);
      pushQuad(s0.botIn, s0.topIn, s1.topIn, s1.botIn);
      pushQuad(s0.botBevel, s0.botIn, s1.botIn, s1.botBevel);
    } else {
      pushQuad(s0.topBevel, s0.flankTop, s1.flankTop, s1.topBevel);
      pushQuad(s0.flankTop, s0.flankBot, s1.flankBot, s1.flankTop);
      pushQuad(s0.flankBot, s0.botBevel, s1.botBevel, s1.flankBot);
    }
  }

  // Cap front lug tip cleanly (brushed end cap)
  if (!chamferOnly) {
    const end = slices[segsY]!;
    pushQuad(end.topIn, end.topBevel, end.botBevel, end.botIn);
    const base = positions.length / 3;
    positions.push(...end.topBevel, ...end.flankTop, ...end.flankBot, ...end.botBevel);
    uvs.push(
      end.topBevel[0] * 80,
      end.topBevel[1] * 80,
      end.flankTop[0] * 80,
      end.flankTop[1] * 80,
      end.flankBot[0] * 80,
      end.flankBot[1] * 80,
      end.botBevel[0] * 80,
      end.botBevel[1] * 80
    );
    if (sideX * sideY > 0) {
      indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
    } else {
      indices.push(base, base + 2, base + 1, base, base + 3, base + 2);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  // Smooth vertex normals per-strip (each quad strip shares Y-neighbors via indexed strips? No, each strip pushed 4 verts;
  // averaging normals only within vertices that share exact position AND matching face-normal orientation removes diagonal triangulation ripples!)
  const nonIdx = geo.toNonIndexed();
  geo.dispose();
  nonIdx.computeVertexNormals();

  // Smooth normals along the Y curve for vertices sharing identical position and similar face normal (dot > 0.85)
  const pArr = nonIdx.attributes.position!;
  const nArr = nonIdx.attributes.normal!;
  const count = pArr.count;
  const smoothN = new Float32Array(count * 3);
  const buckets = new Map<string, number[]>();
  for (let i = 0; i < count; i++) {
    const key = `${Math.round(pArr.getX(i) * 20000)}_${Math.round(pArr.getY(i) * 20000)}_${Math.round(pArr.getZ(i) * 20000)}`;
    const list = buckets.get(key);
    if (list) list.push(i);
    else buckets.set(key, [i]);
  }
  for (let i = 0; i < count; i++) {
    const key = `${Math.round(pArr.getX(i) * 20000)}_${Math.round(pArr.getY(i) * 20000)}_${Math.round(pArr.getZ(i) * 20000)}`;
    const nx = nArr.getX(i);
    const ny = nArr.getY(i);
    const nz = nArr.getZ(i);
    let sx = 0;
    let sy = 0;
    let sz = 0;
    for (const j of buckets.get(key)!) {
      const jx = nArr.getX(j);
      const jy = nArr.getY(j);
      const jz = nArr.getZ(j);
      if (nx * jx + ny * jy + nz * jz > 0.78) {
        sx += jx;
        sy += jy;
        sz += jz;
      }
    }
    const len = Math.hypot(sx, sy, sz) || 1;
    smoothN[i * 3] = sx / len;
    smoothN[i * 3 + 1] = sy / len;
    smoothN[i * 3 + 2] = sz / len;
  }
  nonIdx.setAttribute('normal', new THREE.BufferAttribute(smoothN, 3));
  return nonIdx;
}

function buildCrownGuardsGeometry(): THREE.BufferGeometry {
  const guards: THREE.BufferGeometry[] = [];
  for (const side of [1, -1] as const) {
    const shape = new THREE.Shape();
    shape.moveTo(0.0184, side * 0.00405);
    shape.quadraticCurveTo(0.0216, side * 0.00415, 0.0224, side * 0.00485);
    shape.quadraticCurveTo(0.0226, side * 0.00565, 0.0210, side * 0.00725);
    shape.quadraticCurveTo(0.0192, side * 0.0091, 0.0176, side * 0.0101);
    shape.lineTo(0.0176, side * 0.00405);
    shape.closePath();

    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: 0.0020,
      bevelEnabled: true,
      bevelSegments: 6,
      steps: 1,
      bevelSize: 0.00046,
      bevelThickness: 0.00052,
      curveSegments: 28,
    });
    geo.translate(0, 0, -0.0019);
    guards.push(geo);
  }
  const merged = mergeGeometries(guards);
  guards.forEach((g) => g.dispose());
  return merged;
}

export function createCaseGeometries(): CaseGeometries {
  // 1. Middle Case (hollowed Oyster case bore with realistic internal steps for exploded view)
  const casePts: THREE.Vector2[] = [
    new THREE.Vector2(0.0149, -0.0050),
    new THREE.Vector2(0.0165, -0.0052),
    new THREE.Vector2(0.0186, -0.0048),
    new THREE.Vector2(0.0201, -0.0032),
    new THREE.Vector2(0.02045, 0.0000),
    new THREE.Vector2(0.02005, 0.0024),
    new THREE.Vector2(0.0190, 0.0028),
    new THREE.Vector2(0.0160, 0.0028),
    new THREE.Vector2(0.0155, 0.0021),
    new THREE.Vector2(0.0150, 0.0002),
    new THREE.Vector2(0.0146, -0.0025),
    new THREE.Vector2(0.0149, -0.0050),
  ];
  const middleCase = new THREE.LatheGeometry(casePts, 112);
  middleCase.rotateX(Math.PI / 2);

  // Polished mirror flank band
  const lipPts: THREE.Vector2[] = [
    new THREE.Vector2(0.0198, 0.0020),
    new THREE.Vector2(0.0205, 0.0011),
    new THREE.Vector2(0.0205, -0.0021),
    new THREE.Vector2(0.0198, -0.0033),
  ];
  const caseInteriorLip = new THREE.LatheGeometry(lipPts, 112);
  caseInteriorLip.rotateX(Math.PI / 2);

  // 2. Four Curved Lugs (watertight non-overlapping brushed & polished shells)
  const brushedParts: THREE.BufferGeometry[] = [];
  const chamferParts: THREE.BufferGeometry[] = [];
  for (const sx of [-1, 1] as const) {
    for (const sy of [-1, 1] as const) {
      brushedParts.push(buildSingleLugGeometry(sx, sy, false));
      chamferParts.push(buildSingleLugGeometry(sx, sy, true));
    }
  }
  const lugsBrushed = mergeGeometries(brushedParts);
  const lugsPolishedChamfer = mergeGeometries(chamferParts);
  brushedParts.forEach((g) => g.dispose());
  chamferParts.forEach((g) => g.dispose());

  // 3. Crown Guards
  const crownGuards = buildCrownGuardsGeometry();

  // 4. Inner Engraved Rehaut Ring
  const rehaut = new THREE.CylinderGeometry(0.0153, 0.0155, 0.0021, 96, 1, true);
  rehaut.rotateX(Math.PI / 2);
  const rehautIdx = rehaut.index!;
  for (let i = 0; i < rehautIdx.count; i += 3) {
    const tmp = rehautIdx.getX(i + 1);
    rehautIdx.setX(i + 1, rehautIdx.getX(i + 2));
    rehautIdx.setX(i + 2, tmp);
  }
  const rehautUv = rehaut.attributes.uv!;
  for (let i = 0; i < rehautUv.count; i++) {
    rehautUv.setX(i, 1 - rehautUv.getX(i));
  }
  rehaut.computeVertexNormals();
  rehaut.translate(0, 0, 0.0024);

  // 5. Screw-Down Caseback (Domed Oyster plateau + sloped fluted skirt)
  const cbPts: THREE.Vector2[] = [
    new THREE.Vector2(0.0, -0.0018),
    new THREE.Vector2(0.0132, -0.0018),
    new THREE.Vector2(0.0138, -0.0015),
    new THREE.Vector2(0.0166, 0.0002),
    new THREE.Vector2(0.0172, 0.0006),
    new THREE.Vector2(0.0158, 0.0012),
    new THREE.Vector2(0.0148, 0.0012),
    new THREE.Vector2(0.0148, -0.0002),
    new THREE.Vector2(0.0, -0.0002),
  ];
  const casebackBody = new THREE.LatheGeometry(cbPts, 96);
  casebackBody.rotateX(Math.PI / 2);

  // 72 machined caseback opening flutes
  const teethShape = new THREE.Shape();
  const toothCount = 72;
  const rBase = 0.0161;
  const rTip = 0.0168;
  for (let i = 0; i < toothCount; i++) {
    const a0 = (i / toothCount) * Math.PI * 2;
    const a1 = ((i + 0.45) / toothCount) * Math.PI * 2;
    const a2 = ((i + 0.55) / toothCount) * Math.PI * 2;
    const a3 = ((i + 0.92) / toothCount) * Math.PI * 2;
    if (i === 0) teethShape.moveTo(Math.cos(a0) * rBase, Math.sin(a0) * rBase);
    else teethShape.lineTo(Math.cos(a0) * rBase, Math.sin(a0) * rBase);
    teethShape.lineTo(Math.cos(a1) * rTip, Math.sin(a1) * rTip);
    teethShape.lineTo(Math.cos(a2) * rTip, Math.sin(a2) * rTip);
    teethShape.lineTo(Math.cos(a3) * rBase, Math.sin(a3) * rBase);
  }
  teethShape.closePath();
  const teethHole = new THREE.Path();
  teethHole.absarc(0, 0, 0.0146, 0, Math.PI * 2, true);
  teethShape.holes.push(teethHole);
  const casebackFlutes = new THREE.ExtrudeGeometry(teethShape, {
    depth: 0.00065,
    bevelEnabled: true,
    bevelSize: 0.0001,
    bevelThickness: 0.00012,
    bevelSegments: 1,
  });
  casebackFlutes.translate(0, 0, -0.0008);

  // 6. Gaskets
  const caseGasket = new THREE.TorusGeometry(0.0162, 0.00038, 16, 80);
  const crystalGasket = new THREE.TorusGeometry(0.0155, 0.00028, 16, 80);

  return {
    middleCase,
    caseInteriorLip,
    lugsBrushed,
    lugsPolishedChamfer,
    crownGuards,
    rehaut,
    casebackBody,
    casebackFlutes,
    caseGasket,
    crystalGasket,
    dispose: () => {
      middleCase.dispose();
      caseInteriorLip.dispose();
      lugsBrushed.dispose();
      lugsPolishedChamfer.dispose();
      crownGuards.dispose();
      rehaut.dispose();
      casebackBody.dispose();
      casebackFlutes.dispose();
      caseGasket.dispose();
      crystalGasket.dispose();
    },
  };
}
