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

function smoothCornerNormals(geo: THREE.BufferGeometry, dotThreshold = 0.72): THREE.BufferGeometry {
  const nonIdx = geo.index ? geo.toNonIndexed() : geo;
  nonIdx.computeVertexNormals();
  const pArr = nonIdx.attributes.position!;
  const nArr = nonIdx.attributes.normal!;
  const count = pArr.count;
  const smoothN = new Float32Array(count * 3);
  const buckets = new Map<string, number[]>();

  for (let i = 0; i < count; i++) {
    const key = `${Math.round(pArr.getX(i) * 25000)}_${Math.round(pArr.getY(i) * 25000)}_${Math.round(pArr.getZ(i) * 25000)}`;
    const list = buckets.get(key);
    if (list) list.push(i);
    else buckets.set(key, [i]);
  }
  for (let i = 0; i < count; i++) {
    const key = `${Math.round(pArr.getX(i) * 25000)}_${Math.round(pArr.getY(i) * 25000)}_${Math.round(pArr.getZ(i) * 25000)}`;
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
      if (nx * jx + ny * jy + nz * jz > dotThreshold) {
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

/**
 * Builds one sculpted Submariner Oyster lug cleanly split into two non-overlapping vertex shells:
 * - `chamferOnly = false`: brushed top surface + inner bracelet wall + bottom lug face + brushed tip
 * - `chamferOnly = true`: smooth multi-step mirror-polished top bevel, convex flank, and bottom bevel
 */
function buildSingleLugGeometry(
  sideX: 1 | -1,
  sideY: 1 | -1,
  chamferOnly: boolean
): THREE.BufferGeometry {
  const segsY = 32;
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
    topChamferMid: [number, number, number];
    flankTop: [number, number, number];
    flankMid: [number, number, number];
    flankBot: [number, number, number];
    botChamferMid: [number, number, number];
    botBevel: [number, number, number];
    botIn: [number, number, number];
  }

  const slices: LugSlice[] = [];
  for (let i = 0; i <= segsY; i++) {
    const t = i / segsY;
    // Start tangent inside middleCase flank (y = 10.6mm -> 24.2mm)
    const yAbs = THREE.MathUtils.lerp(0.0106, 0.0242, t);
    const y = sideY * yAbs;

    // Smooth tapered Oyster lug arch matching Submariner 41mm silhouette
    const zTop = THREE.MathUtils.lerp(0.00222, -0.00092, Math.pow(t, 1.18));
    const zBot = THREE.MathUtils.lerp(-0.00440, -0.00488, Math.pow(t, 1.12));

    // Monotonic smooth tangent sweep from 41mm middle case (y=10.6mm, x=17.48mm) to sleek Submariner lug tip (y=24.2mm, x=12.75mm)
    // Eliminates circular chord clamping kinks and square end-link shoulder steps
    const omt = 1 - t;
    const p0x = 0.01748;
    const p1x = 0.01465;
    const p2x = 0.01322;
    const p3x = 0.01278;
    const bezierX =
      omt * omt * omt * p0x +
      3 * omt * omt * t * p1x +
      3 * omt * t * t * p2x +
      t * t * t * p3x;
    const tipRound = t > 0.88 ? Math.pow((t - 0.88) / 0.12, 2) * 0.00042 : 0;
    const xOuterMid = sideX * Math.max(0.01225, bezierX - tipRound);
    const xOuterTop = sideX * (Math.abs(xOuterMid) - 0.00052);

    // Flush 21.0mm strap pocket inner wall overlapping curved Solid End Links seamlessly
    const wallR = Math.sqrt(Math.max(0, 0.0172 * 0.0172 - yAbs * yAbs));
    const innerBlend = 0.5 * (wallR + 0.01048 + Math.sqrt((wallR - 0.01048) ** 2 + 0.00048 ** 2));
    const xInner = sideX * Math.min(Math.abs(xOuterTop) - 0.00045, innerBlend);

    const chX = sideX * 0.00038;
    const chZ = 0.00046;
    const zMid = (zTop + zBot) * 0.5;

    slices.push({
      topIn: [xInner, y, zTop],
      topBevel: [xOuterTop, y, zTop],
      topChamferMid: [xOuterTop + chX * 0.62, y, zTop - chZ * 0.42],
      flankTop: [xOuterMid, y, zTop - chZ],
      flankMid: [xOuterMid + sideX * 0.00012, y, zMid],
      flankBot: [xOuterMid, y, zBot + chZ * 0.82],
      botChamferMid: [xOuterTop + chX * 0.58, y, zBot + chZ * 0.32],
      botBevel: [xOuterTop + chX * 0.18, y, zBot],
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
      pushQuad(s0.topBevel, s0.topChamferMid, s1.topChamferMid, s1.topBevel);
      pushQuad(s0.topChamferMid, s0.flankTop, s1.flankTop, s1.topChamferMid);
      pushQuad(s0.flankTop, s0.flankMid, s1.flankMid, s1.flankTop);
      pushQuad(s0.flankMid, s0.flankBot, s1.flankBot, s1.flankMid);
      pushQuad(s0.flankBot, s0.botChamferMid, s1.botChamferMid, s1.flankBot);
      pushQuad(s0.botChamferMid, s0.botBevel, s1.botBevel, s1.botChamferMid);
    }
  }

  // Cap front lug tip cleanly
  if (!chamferOnly) {
    const end = slices[segsY]!;
    pushQuad(end.topIn, end.topBevel, end.botBevel, end.botIn);
    pushQuad(end.topBevel, end.flankTop, end.flankBot, end.botBevel);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  const smoothed = smoothCornerNormals(geo, 0.72);
  geo.dispose();
  return smoothed;
}

/**
 * Builds sculpted, smoothly contoured Submariner Crown Guards lofted along the 3 o'clock case shoulder
 * so reflections sweep seamlessly from the round middle case out around the crown.
 */
function buildCrownGuardsGeometry(): THREE.BufferGeometry {
  const guards: THREE.BufferGeometry[] = [];

  for (const side of [1, -1] as const) {
    const uSegs = 22; // sweep along Y / case arc toward crown
    const vSegs = 16; // loop around Z cross-section
    const positions: number[] = [];
    const uvs: number[] = [];
    const indices: number[] = [];

    for (let iu = 0; iu <= uSegs; iu++) {
      const u = iu / uSegs; // 0 = tucked cleanly inside case shoulder, 1 = sleek rounded crown guard tip
      // Taper Y smoothly from 10.6mm (blended flush in middleCase wall) to 4.35mm (hugging 3.88mm crown)
      const yAbs = THREE.MathUtils.lerp(0.0108, 0.00435, Math.pow(u, 0.88));
      const y = side * yAbs;

      // Case wall radius at this y
      const caseWallX = Math.sqrt(Math.max(0, 0.0201 * 0.0201 - yAbs * yAbs));
      // Sleek streamlined Submariner shoulder seamlessly rounding into crown guard tip
      const shoulderArc = Math.sin(u * Math.PI * 0.80);
      const tipTuck = u > 0.78 ? Math.pow((u - 0.78) / 0.22, 1.8) * 0.00145 : 0;
      const xOuter = Math.max(caseWallX, 0.0176 + shoulderArc * 0.0044 - tipTuck);
      const xInner = Math.max(0.0172, caseWallX - 0.0008);

      // Sloped Oyster crown-guard Z profile (matches case flank at base, rounds gently at tip)
      const zCenter = THREE.MathUtils.lerp(-0.0008, -0.00090, u);
      const tipCollapse = u > 0.88 ? Math.sqrt(Math.max(0.06, 1 - Math.pow((u - 0.88) / 0.12, 2))) : 1.0;
      const halfThick = THREE.MathUtils.lerp(0.00205, 0.00136, Math.pow(u, 0.92)) * tipCollapse;

      for (let iv = 0; iv <= vSegs; iv++) {
        const theta = (iv / vSegs) * Math.PI * 2;
        const c = Math.cos(theta); // -1 = inner case side, +1 = outer tip
        const s = Math.sin(theta); // -1 = bottom, +1 = top

        // Crisp beveled shoulder cross-section (flat top/bottom plateau with smooth chamfered flank)
        const cx = c >= 0 ? Math.pow(c, 0.58) : -Math.pow(-c, 0.58);
        const sz = s >= 0 ? Math.pow(s, 0.52) : -Math.pow(-s, 0.52);
        const px = THREE.MathUtils.lerp(xInner, xOuter, cx * 0.5 + 0.5);
        const pz = zCenter + sz * halfThick;

        positions.push(px, y, pz);
        uvs.push(px * 80, y * 80);
      }
    }

    const row = vSegs + 1;
    for (let iu = 0; iu < uSegs; iu++) {
      for (let iv = 0; iv < vSegs; iv++) {
        const a = iu * row + iv;
        const b = (iu + 1) * row + iv;
        const c = (iu + 1) * row + iv + 1;
        const d = iu * row + iv + 1;
        if (side > 0) {
          indices.push(a, d, c, a, c, b);
        } else {
          indices.push(a, b, c, a, c, d);
        }
      }
    }

    // Cap tip cleanly at u = 1
    const tipStart = uSegs * row;
    const tipCenterIdx = positions.length / 3;
    let tx = 0, ty = 0, tz = 0;
    for (let iv = 0; iv < vSegs; iv++) {
      tx += positions[(tipStart + iv) * 3]!;
      ty += positions[(tipStart + iv) * 3 + 1]!;
      tz += positions[(tipStart + iv) * 3 + 2]!;
    }
    positions.push(tx / vSegs, ty / vSegs + side * -0.00008, tz / vSegs);
    uvs.push((tx / vSegs) * 80, (ty / vSegs) * 80);
    for (let iv = 0; iv < vSegs; iv++) {
      const a = tipStart + iv;
      const b = tipStart + iv + 1;
      if (side > 0) indices.push(tipCenterIdx, b, a);
      else indices.push(tipCenterIdx, a, b);
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    const smoothed = smoothCornerNormals(geo, 0.45);
    geo.dispose();
    guards.push(smoothed);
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
  const middleCase = new THREE.LatheGeometry(casePts, 96);
  middleCase.rotateX(Math.PI / 2);
  {
    const p = middleCase.attributes.position!;
    const u = middleCase.attributes.uv!;
    for (let i = 0; i < p.count; i++) {
      u.setXY(i, (p.getX(i) + p.getZ(i)) * 80, p.getY(i) * 80);
    }
    u.needsUpdate = true;
  }

  // Polished mirror flank band
  const lipPts: THREE.Vector2[] = [
    new THREE.Vector2(0.0198, 0.0020),
    new THREE.Vector2(0.0205, 0.0011),
    new THREE.Vector2(0.0205, -0.0021),
    new THREE.Vector2(0.0198, -0.0033),
  ];
  const caseInteriorLip = new THREE.LatheGeometry(lipPts, 96);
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

  // 3. Sculpted Crown Guards
  const crownGuards = buildCrownGuardsGeometry();

  // 4. Inner Engraved Rehaut Ring (aligned crisply inside bezel/crystal opening)
  const rehaut = new THREE.CylinderGeometry(0.01532, 0.01548, 0.00142, 96, 1, true);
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
  rehaut.translate(0, 0, 0.00216);

  // 5. Screw-Down Caseback — crisp split crease at r=0.0132 eliminates conical pole pie-wedge shading!
  const cbFlatDisc = new THREE.CircleGeometry(0.0132, 96);
  cbFlatDisc.rotateY(Math.PI);
  cbFlatDisc.translate(0, 0, -0.0018);

  const cbRingPts: THREE.Vector2[] = [
    new THREE.Vector2(0.0132, -0.0018),
    new THREE.Vector2(0.0138, -0.0015),
    new THREE.Vector2(0.0166, 0.0002),
    new THREE.Vector2(0.0172, 0.0006),
    new THREE.Vector2(0.0158, 0.0012),
    new THREE.Vector2(0.0148, 0.0012),
    new THREE.Vector2(0.0148, -0.0002),
    new THREE.Vector2(0.0, -0.0002),
  ];
  const cbBevelRing = new THREE.LatheGeometry(cbRingPts, 96);
  cbBevelRing.rotateX(Math.PI / 2);

  const casebackBody = mergeGeometries([cbFlatDisc, cbBevelRing]);
  cbFlatDisc.dispose();
  cbBevelRing.dispose();
  {
    const p = casebackBody.attributes.position!;
    const u = casebackBody.attributes.uv!;
    for (let i = 0; i < p.count; i++) {
      u.setXY(i, p.getX(i) * 80, p.getY(i) * 80);
    }
    u.needsUpdate = true;
  }

  // 72 machined caseback opening flutes
  const teethShape = new THREE.Shape();
  const toothCount = 72;
  const rBase = 0.0161;
  const rTip = 0.0168;
  for (let i = 0; i < toothCount; i++) {
    const a0 = (i / toothCount) * Math.PI * 2;
    const a1 = ((i + 0.42) / toothCount) * Math.PI * 2;
    const a2 = ((i + 0.58) / toothCount) * Math.PI * 2;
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
