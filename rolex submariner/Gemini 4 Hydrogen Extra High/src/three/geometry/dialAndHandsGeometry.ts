import * as THREE from 'three';

export interface DialAndHandsGeometries {
  dialPlate: THREE.BufferGeometry;
  dateFrameGold: THREE.BufferGeometry;
  markerGoldSurrounds: THREE.BufferGeometry;
  markerLumeInserts: THREE.BufferGeometry;
  hourHandGold: THREE.BufferGeometry;
  hourHandLume: THREE.BufferGeometry;
  minuteHandGold: THREE.BufferGeometry;
  minuteHandLume: THREE.BufferGeometry;
  secondsHandGold: THREE.BufferGeometry;
  secondsHandLume: THREE.BufferGeometry;
  crystal: THREE.BufferGeometry;
  cyclops: THREE.BufferGeometry;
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

function roundedRectPath(
  path: THREE.Path | THREE.Shape,
  cx: number,
  cy: number,
  w: number,
  h: number,
  r: number,
  clockwise = false
) {
  const hw = w / 2;
  const hh = h / 2;
  if (clockwise) {
    path.moveTo(cx - hw + r, cy + hh);
    path.lineTo(cx + hw - r, cy + hh);
    path.quadraticCurveTo(cx + hw, cy + hh, cx + hw, cy + hh - r);
    path.lineTo(cx + hw, cy - hh + r);
    path.quadraticCurveTo(cx + hw, cy - hh, cx + hw - r, cy - hh);
    path.lineTo(cx - hw + r, cy - hh);
    path.quadraticCurveTo(cx - hw, cy - hh, cx - hw, cy - hh + r);
    path.lineTo(cx - hw, cy + hh - r);
    path.quadraticCurveTo(cx - hw, cy + hh, cx - hw + r, cy + hh);
  } else {
    path.moveTo(cx - hw + r, cy - hh);
    path.lineTo(cx + hw - r, cy - hh);
    path.quadraticCurveTo(cx + hw, cy - hh, cx + hw, cy - hh + r);
    path.lineTo(cx + hw, cy + hh - r);
    path.quadraticCurveTo(cx + hw, cy + hh, cx + hw - r, cy + hh);
    path.lineTo(cx - hw + r, cy + hh);
    path.quadraticCurveTo(cx - hw, cy + hh, cx - hw, cy + hh - r);
    path.lineTo(cx - hw, cy - hh + r);
    path.quadraticCurveTo(cx - hw, cy - hh, cx - hw + r, cy - hh);
  }
}

export function createDialAndHandsGeometries(): DialAndHandsGeometries {
  const dialR = 0.01525;

  // 1. Dial Plate with crisp punched 3 o'clock Date Window
  const dialShape = new THREE.Shape();
  dialShape.absarc(0, 0, dialR, 0, Math.PI * 2, false);
  const dateHole = new THREE.Path();
  roundedRectPath(dateHole, 0.0102, 0, 0.00295, 0.00168, 0.00018, true);
  dialShape.holes.push(dateHole);

  const dialPlateRaw = new THREE.ExtrudeGeometry(dialShape, {
    depth: 0.00050,
    bevelEnabled: false,
    curveSegments: 72,
  });
  const dPosRaw = dialPlateRaw.attributes.position!;
  const dUvRaw = dialPlateRaw.attributes.uv!;
  const uvScale = 0.48 / dialR;
  for (let i = 0; i < dPosRaw.count; i++) {
    const x = dPosRaw.getX(i);
    const y = dPosRaw.getY(i);
    dUvRaw.setXY(i, 0.5 + x * uvScale, 0.5 + y * uvScale);
  }
  dUvRaw.needsUpdate = true;

  // Separate front face (group 0: sunray dial) from side/rear metal backing (group 1: brushed rhodium/steel)
  const dialNonIdx = dialPlateRaw.index ? dialPlateRaw.toNonIndexed() : dialPlateRaw;
  dialNonIdx.computeVertexNormals();
  const dpAttr = dialNonIdx.attributes.position!;
  const dnAttr = dialNonIdx.attributes.normal!;
  const duAttr = dialNonIdx.attributes.uv!;
  const frontIndices: number[] = [];
  const backIndices: number[] = [];
  const vCount = dpAttr.count;
  const fPos: number[] = [];
  const fNorm: number[] = [];
  const fUv: number[] = [];
  const bPos: number[] = [];
  const bNorm: number[] = [];
  const bUv: number[] = [];
  for (let i = 0; i < vCount; i += 3) {
    const nz = (dnAttr.getZ(i) + dnAttr.getZ(i + 1) + dnAttr.getZ(i + 2)) / 3;
    const dstP = nz > 0.5 ? fPos : bPos;
    const dstN = nz > 0.5 ? fNorm : bNorm;
    const dstU = nz > 0.5 ? fUv : bUv;
    for (let k = 0; k < 3; k++) {
      dstP.push(dpAttr.getX(i + k), dpAttr.getY(i + k), dpAttr.getZ(i + k));
      dstN.push(dnAttr.getX(i + k), dnAttr.getY(i + k), dnAttr.getZ(i + k));
      dstU.push(duAttr.getX(i + k), duAttr.getY(i + k));
    }
  }
  void frontIndices;
  void backIndices;
  const frontCount = fPos.length / 3;
  const backCount = bPos.length / 3;
  const dialPlate = new THREE.BufferGeometry();
  dialPlate.setAttribute('position', new THREE.Float32BufferAttribute([...fPos, ...bPos], 3));
  dialPlate.setAttribute('normal', new THREE.Float32BufferAttribute([...fNorm, ...bNorm], 3));
  dialPlate.setAttribute('uv', new THREE.Float32BufferAttribute([...fUv, ...bUv], 2));
  dialPlate.addGroup(0, frontCount, 0);
  dialPlate.addGroup(frontCount, backCount, 1);
  dialPlate.computeBoundingSphere();
  dialPlateRaw.dispose();
  if (dialNonIdx !== dialPlateRaw) dialNonIdx.dispose();

  // Recessed stepped beveled inner aperture around 3 o'clock date window (authentic dark royal chamfered well)
  const dfOuter = new THREE.Shape();
  roundedRectPath(dfOuter, 0.0102, 0, 0.00334, 0.00202, 0.00024, false);
  const dfInner = new THREE.Path();
  roundedRectPath(dfInner, 0.0102, 0, 0.00288, 0.00160, 0.00015, true);
  dfOuter.holes.push(dfInner);
  const dateFrameOuter = new THREE.ExtrudeGeometry(dfOuter, {
    depth: 0.00058,
    bevelEnabled: true,
    bevelSize: 0.000055,
    bevelThickness: 0.000055,
    bevelSegments: 2,
  });
  dateFrameOuter.translate(0, 0, -0.00004);
  // Inner stepped shadow bezel frame just above date disc
  const dfStepOut = new THREE.Shape();
  roundedRectPath(dfStepOut, 0.0102, 0, 0.00296, 0.00168, 0.00016, false);
  const dfStepIn = new THREE.Path();
  roundedRectPath(dfStepIn, 0.0102, 0, 0.00264, 0.00142, 0.00012, true);
  dfStepOut.holes.push(dfStepIn);
  const dateFrameStep = new THREE.ExtrudeGeometry(dfStepOut, {
    depth: 0.00026,
    bevelEnabled: false,
  });
  dateFrameStep.translate(0, 0, -0.00008);
  const dateFrameGold = mergeList([dateFrameOuter, dateFrameStep]);
  dateFrameOuter.dispose();
  dateFrameStep.dispose();

  // 2. Applied 18ct Gold Hour Markers & Chromalight Lume Inserts
  const goldSurrounds: THREE.BufferGeometry[] = [];
  const lumeInserts: THREE.BufferGeometry[] = [];
  const rMarker = 0.0112;

  for (let h = 0; h < 12; h++) {
    if (h === 3) continue;
    const ang = ((12 - h) / 12) * Math.PI * 2 + Math.PI / 2;
    const cx = Math.cos(ang) * rMarker;
    const cy = Math.sin(ang) * rMarker;

    if (h === 0) {
      const triG = new THREE.Shape();
      triG.moveTo(0, -0.00165);
      triG.lineTo(-0.00145, 0.00145);
      triG.lineTo(0.00145, 0.00145);
      triG.closePath();
      const triHole = new THREE.Path();
      triHole.moveTo(0, -0.0011);
      triHole.lineTo(0.00102, 0.0011);
      triHole.lineTo(-0.00102, 0.0011);
      triHole.closePath();
      triG.holes.push(triHole);

      const gMesh = new THREE.ExtrudeGeometry(triG, {
        depth: 0.00034,
        bevelEnabled: true,
        bevelSize: 0.000085,
        bevelThickness: 0.000085,
        bevelSegments: 3,
      });
      gMesh.translate(0, 0.0114, 0.00026);
      goldSurrounds.push(gMesh);

      const triL = new THREE.Shape();
      triL.moveTo(0, -0.00112);
      triL.lineTo(-0.00104, 0.00112);
      triL.lineTo(0.00104, 0.00112);
      triL.closePath();
      const lMesh = new THREE.ExtrudeGeometry(triL, { depth: 0.00032, bevelEnabled: false });
      lMesh.translate(0, 0.0114, 0.00028);
      lumeInserts.push(lMesh);
    } else if (h === 6 || h === 9) {
      const w = h === 6 ? 0.00115 : 0.0029;
      const ht = h === 6 ? 0.0029 : 0.00115;
      const bOuter = new THREE.Shape();
      roundedRectPath(bOuter, 0, 0, w, ht, 0.00018, false);
      const bInner = new THREE.Path();
      roundedRectPath(bInner, 0, 0, w - 0.00038, ht - 0.00038, 0.0001, true);
      bOuter.holes.push(bInner);

      const gMesh = new THREE.ExtrudeGeometry(bOuter, {
        depth: 0.00034,
        bevelEnabled: true,
        bevelSize: 0.000085,
        bevelThickness: 0.000085,
        bevelSegments: 3,
      });
      gMesh.translate(cx * 0.96, cy * 0.96, 0.00026);
      goldSurrounds.push(gMesh);

      const lShape = new THREE.Shape();
      roundedRectPath(lShape, 0, 0, w - 0.00036, ht - 0.00036, 0.0001, false);
      const lMesh = new THREE.ExtrudeGeometry(lShape, { depth: 0.00032, bevelEnabled: false });
      lMesh.translate(cx * 0.96, cy * 0.96, 0.00028);
      lumeInserts.push(lMesh);
    } else {
      const rOut = 0.00118;
      const rIn = 0.00094;
      const cOuter = new THREE.Shape();
      cOuter.absarc(0, 0, rOut, 0, Math.PI * 2, false);
      const cHole = new THREE.Path();
      cHole.absarc(0, 0, rIn, 0, Math.PI * 2, true);
      cOuter.holes.push(cHole);

      const gMesh = new THREE.ExtrudeGeometry(cOuter, {
        depth: 0.00034,
        bevelEnabled: true,
        bevelSize: 0.000085,
        bevelThickness: 0.000085,
        bevelSegments: 3,
        curveSegments: 28,
      });
      gMesh.translate(cx, cy, 0.00026);
      goldSurrounds.push(gMesh);

      const lShape = new THREE.Shape();
      lShape.absarc(0, 0, rIn + 0.00002, 0, Math.PI * 2, false);
      const lMesh = new THREE.ExtrudeGeometry(lShape, {
        depth: 0.00032,
        bevelEnabled: false,
        curveSegments: 24,
      });
      lMesh.translate(cx, cy, 0.00028);
      lumeInserts.push(lMesh);
    }
  }

  const markerGoldSurrounds = mergeList(goldSurrounds);
  const markerLumeInserts = mergeList(lumeInserts);
  goldSurrounds.forEach((g) => g.dispose());
  lumeInserts.forEach((g) => g.dispose());

  // 3. Hands (built pointing along +Y at angle 0, with open gold frames so Chromalight inlays sit cleanly exposed)
  // 3a. Mercedes Hour Hand
  const hhShaft = new THREE.Shape();
  hhShaft.absarc(0, 0, 0.00125, 0, Math.PI * 2, false);
  const hhShaftExtr = new THREE.ExtrudeGeometry(hhShaft, {
    depth: 0.00020,
    bevelEnabled: true,
    bevelSize: 0.00004,
    bevelThickness: 0.00004,
    curveSegments: 24,
  });

  const hhArm = new THREE.Shape();
  hhArm.moveTo(-0.00048, 0.0006);
  hhArm.lineTo(-0.00055, 0.0053);
  hhArm.lineTo(0.00055, 0.0053);
  hhArm.lineTo(0.00048, 0.0006);
  hhArm.closePath();
  const hhArmHole = new THREE.Path();
  hhArmHole.moveTo(-0.00027, 0.0014);
  hhArmHole.lineTo(0.00027, 0.0014);
  hhArmHole.lineTo(0.00027, 0.0049);
  hhArmHole.lineTo(-0.00027, 0.0049);
  hhArmHole.closePath();
  hhArm.holes.push(hhArmHole);
  const hhArmExtr = new THREE.ExtrudeGeometry(hhArm, {
    depth: 0.00017,
    bevelEnabled: true,
    bevelSize: 0.000035,
    bevelThickness: 0.000035,
  });

  const mercRing = new THREE.Shape();
  mercRing.absarc(0, 0.0067, 0.00165, 0, Math.PI * 2, false);
  const mercHole = new THREE.Path();
  mercHole.absarc(0, 0.0067, 0.00135, 0, Math.PI * 2, true);
  mercRing.holes.push(mercHole);
  const mercRingExtr = new THREE.ExtrudeGeometry(mercRing, {
    depth: 0.00017,
    bevelEnabled: true,
    bevelSize: 0.000035,
    bevelThickness: 0.000035,
    curveSegments: 32,
  });

  const spokeGeos: THREE.BufferGeometry[] = [];
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI * 2 + Math.PI / 2;
    const sp = new THREE.BoxGeometry(0.00016, 0.00142, 0.00020);
    sp.translate(0, 0.00071, 0.00010);
    sp.rotateZ(a - Math.PI / 2);
    sp.translate(0, 0.0067, 0);
    spokeGeos.push(sp);
  }

  const hhTip = new THREE.Shape();
  hhTip.moveTo(-0.00062, 0.0080);
  hhTip.lineTo(0, 0.0102);
  hhTip.lineTo(0.00062, 0.0080);
  hhTip.closePath();
  const hhTipHole = new THREE.Path();
  hhTipHole.moveTo(-0.00034, 0.00825);
  hhTipHole.lineTo(0.00034, 0.00825);
  hhTipHole.lineTo(0, 0.00955);
  hhTipHole.closePath();
  hhTip.holes.push(hhTipHole);
  const hhTipExtr = new THREE.ExtrudeGeometry(hhTip, {
    depth: 0.00017,
    bevelEnabled: true,
    bevelSize: 0.00005,
    bevelThickness: 0.00005,
    bevelSegments: 2,
  });

  // Faceted dihedral center ridge along hour hand tip & collar for crisp left/right gold catchlights
  const hhRidge = new THREE.CylinderGeometry(0.00004, 0.00009, 0.0020, 4);
  hhRidge.scale(1.6, 1.0, 0.65);
  hhRidge.translate(0, 0.0091, 0.00021);
  const hhCollet = new THREE.TorusGeometry(0.00105, 0.00012, 10, 24);
  hhCollet.translate(0, 0, 0.00022);

  const hourHandGold = mergeList([hhShaftExtr, hhArmExtr, mercRingExtr, hhTipExtr, hhRidge, hhCollet, ...spokeGeos]);
  hhShaftExtr.dispose();
  hhArmExtr.dispose();
  mercRingExtr.dispose();
  hhTipExtr.dispose();
  hhRidge.dispose();
  hhCollet.dispose();
  spokeGeos.forEach((g) => g.dispose());

  const hhLume1 = new THREE.CylinderGeometry(0.00136, 0.00136, 0.00015, 28);
  hhLume1.rotateX(Math.PI / 2);
  hhLume1.translate(0, 0.0067, 0.00009);
  const hhLume2Shape = new THREE.Shape();
  hhLume2Shape.moveTo(-0.00028, 0.0014);
  hhLume2Shape.lineTo(0.00028, 0.0014);
  hhLume2Shape.lineTo(0.00028, 0.0049);
  hhLume2Shape.lineTo(-0.00028, 0.0049);
  hhLume2Shape.closePath();
  const hhLume2 = new THREE.ExtrudeGeometry(hhLume2Shape, { depth: 0.00015, bevelEnabled: false });
  hhLume2.translate(0, 0, 0.00002);
  const hhLume3Shape = new THREE.Shape();
  hhLume3Shape.moveTo(-0.00035, 0.00825);
  hhLume3Shape.lineTo(0.00035, 0.00825);
  hhLume3Shape.lineTo(0, 0.00955);
  hhLume3Shape.closePath();
  const hhLume3 = new THREE.ExtrudeGeometry(hhLume3Shape, { depth: 0.00015, bevelEnabled: false });
  hhLume3.translate(0, 0, 0.00002);
  const hourHandLume = mergeList([hhLume1, hhLume2, hhLume3]);
  hhLume1.dispose();
  hhLume2.dispose();
  hhLume3.dispose();

  // 3b. Minute Hand (tapered sword gold frame WITH open cutout + luminous sword inlay)
  const mhHub = new THREE.CylinderGeometry(0.00095, 0.00095, 0.00024, 24);
  mhHub.rotateX(Math.PI / 2);
  mhHub.translate(0, 0, 0.00011);
  const mhBody = new THREE.Shape();
  mhBody.moveTo(-0.00044, -0.0022);
  mhBody.lineTo(-0.00062, 0.0015);
  mhBody.lineTo(-0.00052, 0.0114);
  mhBody.lineTo(0, 0.0141);
  mhBody.lineTo(0.00052, 0.0114);
  mhBody.lineTo(0.00062, 0.0015);
  mhBody.lineTo(0.00044, -0.0022);
  mhBody.closePath();
  const mhCutout = new THREE.Path();
  mhCutout.moveTo(-0.00033, 0.0023);
  mhCutout.lineTo(0.00033, 0.0023);
  mhCutout.lineTo(0.00027, 0.0111);
  mhCutout.lineTo(0, 0.0128);
  mhCutout.lineTo(-0.00027, 0.0111);
  mhCutout.closePath();
  mhBody.holes.push(mhCutout);
  const mhBodyExtr = new THREE.ExtrudeGeometry(mhBody, {
    depth: 0.00016,
    bevelEnabled: true,
    bevelSize: 0.000055,
    bevelThickness: 0.000055,
    bevelSegments: 2,
  });
  // Sculpted dihedral center gable & pinion collet along the sword minute hand
  const mhCollet = new THREE.TorusGeometry(0.00076, 0.00011, 10, 24);
  mhCollet.translate(0, 0, 0.00022);
  const mhTipRidge = new THREE.CylinderGeometry(0.00002, 0.00014, 0.0022, 4);
  mhTipRidge.scale(1.8, 1.0, 0.7);
  mhTipRidge.translate(0, 0.0128, 0.00019);
  const minuteHandGold = mergeList([mhHub, mhBodyExtr, mhCollet, mhTipRidge]);
  mhHub.dispose();
  mhBodyExtr.dispose();
  mhCollet.dispose();
  mhTipRidge.dispose();

  const mhLumeShape = new THREE.Shape();
  mhLumeShape.moveTo(-0.00034, 0.0023);
  mhLumeShape.lineTo(-0.00028, 0.0111);
  mhLumeShape.lineTo(0, 0.0128);
  mhLumeShape.lineTo(0.00028, 0.0111);
  mhLumeShape.lineTo(0.00034, 0.0023);
  mhLumeShape.closePath();
  const minuteHandLume = new THREE.ExtrudeGeometry(mhLumeShape, {
    depth: 0.00015,
    bevelEnabled: false,
  });
  minuteHandLume.translate(0, 0, 0.00002);

  // 3c. Seconds Hand (Lollipop needle + counterbalance + center cap)
  const shCap = new THREE.CylinderGeometry(0.00056, 0.00064, 0.00028, 24);
  shCap.rotateX(Math.PI / 2);
  shCap.translate(0, 0, 0.00013);

  const shNeedle = new THREE.Shape();
  shNeedle.moveTo(-0.00024, -0.0042);
  shNeedle.lineTo(-0.00016, 0.0015);
  shNeedle.lineTo(-0.00008, 0.0142);
  shNeedle.lineTo(0.00008, 0.0142);
  shNeedle.lineTo(0.00016, 0.0015);
  shNeedle.lineTo(0.00024, -0.0042);
  shNeedle.closePath();
  const shNeedleExtr = new THREE.ExtrudeGeometry(shNeedle, { depth: 0.00012, bevelEnabled: false });

  const shCounter = new THREE.CylinderGeometry(0.00042, 0.00042, 0.00014, 18);
  shCounter.rotateX(Math.PI / 2);
  shCounter.translate(0, -0.0041, 0.00007);

  const shDotRing = new THREE.Shape();
  shDotRing.absarc(0, 0.0098, 0.0009, 0, Math.PI * 2, false);
  const shDotHole = new THREE.Path();
  shDotHole.absarc(0, 0.0098, 0.00068, 0, Math.PI * 2, true);
  shDotRing.holes.push(shDotHole);
  const shDotExtr = new THREE.ExtrudeGeometry(shDotRing, {
    depth: 0.00014,
    bevelEnabled: true,
    bevelSize: 0.00003,
    bevelThickness: 0.00003,
    curveSegments: 24,
  });

  const secondsHandGold = mergeList([shCap, shNeedleExtr, shCounter, shDotExtr]);
  shCap.dispose();
  shNeedleExtr.dispose();
  shCounter.dispose();
  shDotExtr.dispose();

  const secondsHandLume = new THREE.CylinderGeometry(0.00070, 0.00070, 0.00015, 24);
  secondsHandLume.rotateX(Math.PI / 2);
  secondsHandLume.translate(0, 0.0098, 0.00008);

  // 4. Flat Beveled Sapphire Crystal (authentic low optical profile rising crisply above bezel with chamfer)
  const crysPts: THREE.Vector2[] = [
    new THREE.Vector2(0.0, -0.00038),
    new THREE.Vector2(0.01540, -0.00038),
    new THREE.Vector2(0.01556, -0.00008),
    new THREE.Vector2(0.01556, 0.00022),
    new THREE.Vector2(0.01530, 0.00038),
    new THREE.Vector2(0.01500, 0.00046),
    new THREE.Vector2(0.0, 0.00046),
  ];
  const crystal = new THREE.LatheGeometry(crysPts, 96);
  crystal.rotateX(Math.PI / 2);

  // 5. Optical Convex Cyclops Lens (5.75mm x 4.25mm parametric polar-ring spherical cap seated flush on crystal top)
  const cycRx = 0.002875;
  const cycRy = 0.002125;
  const cycRMax = Math.hypot(cycRx, cycRy);
  const cycSphereR = 0.0048;
  const cycRimZ = 0.00008;
  const cycPeakH = 0.00066;

  const angSegs = 72;
  const radSegs = 24;
  const cPositions: number[] = [];
  const cNormals: number[] = [];
  const cUvs: number[] = [];
  const cIndices: number[] = [];

  const evalRoundedRectBoundary = (theta: number): [number, number] => {
    const c = Math.cos(theta);
    const s = Math.sin(theta);
    // Smooth squircle/rounded-rectangle boundary matching Rolex Cyclops silhouette
    const p = 3.2;
    const denom = Math.pow(Math.pow(Math.abs(c), p) + Math.pow(Math.abs(s), p), 1 / p);
    return [(c / denom) * cycRx, (s / denom) * cycRy];
  };

  // Top optical dome + smooth perimeter bevel (all vertices >= 0.0 so outer skirt never sinks below crystal top)
  cPositions.push(0, 0, cycRimZ + cycPeakH);
  cNormals.push(0, 0, 1);
  cUvs.push(0.5, 0.5);

  for (let ir = 1; ir <= radSegs; ir++) {
    const t = ir / radSegs; // 0..1
    const isBevel = t > 0.91;
    const domeT = isBevel ? 0.91 : t;
    const bevelT = isBevel ? (t - 0.91) / 0.09 : 0;

    for (let ia = 0; ia <= angSegs; ia++) {
      const theta = (ia / angSegs) * Math.PI * 2;
      const [bx, by] = evalRoundedRectBoundary(theta);
      const scaleR = isBevel ? THREE.MathUtils.lerp(0.91, 1.0, bevelT) : domeT;
      const px = bx * scaleR;
      const py = by * scaleR;
      const r2 = (px * px + py * py) / (cycRMax * cycRMax);
      const domeZ = cycRimZ + cycPeakH * Math.max(0, 1.0 - r2 * 0.90);

      let pz = domeZ;
      let nx = (2 * cycPeakH * 0.90 * px) / (cycRMax * cycRMax);
      let ny = (2 * cycPeakH * 0.90 * py) / (cycRMax * cycRMax);
      let nz = 1.0;

      if (isBevel) {
        // Crisp rounded chamfer dropping flush to sapphire crystal surface (pz >= 0.00001)
        const drop = Math.pow(bevelT, 1.35);
        pz = THREE.MathUtils.lerp(domeZ, 0.00001, drop);
        const edgeDir = Math.hypot(bx, by) || 1;
        nx = THREE.MathUtils.lerp(nx, (bx / edgeDir) * 0.52, bevelT);
        ny = THREE.MathUtils.lerp(ny, (by / edgeDir) * 0.52, bevelT);
        nz = THREE.MathUtils.lerp(1.0, 0.85, bevelT);
      }

      const nLen = Math.hypot(nx, ny, nz) || 1;
      cPositions.push(px, py, pz);
      cNormals.push(nx / nLen, ny / nLen, nz / nLen);
      cUvs.push(0.5 + (px / cycRx) * 0.5, 0.5 + (py / cycRy) * 0.5);
    }
  }

  const ringStride = angSegs + 1;
  // Center fan
  for (let ia = 0; ia < angSegs; ia++) {
    cIndices.push(0, 1 + ia, 1 + ia + 1);
  }
  // Radial rings
  for (let ir = 1; ir < radSegs; ir++) {
    const r0 = 1 + (ir - 1) * ringStride;
    const r1 = 1 + ir * ringStride;
    for (let ia = 0; ia < angSegs; ia++) {
      const a = r0 + ia;
      const b = r0 + ia + 1;
      const c = r1 + ia + 1;
      const d = r1 + ia;
      cIndices.push(a, d, c, a, c, b);
    }
  }
  void cycSphereR;

  const cyclops = new THREE.BufferGeometry();
  cyclops.setAttribute('position', new THREE.Float32BufferAttribute(cPositions, 3));
  cyclops.setAttribute('normal', new THREE.Float32BufferAttribute(cNormals, 3));
  cyclops.setAttribute('uv', new THREE.Float32BufferAttribute(cUvs, 2));
  cyclops.setIndex(cIndices);
  cyclops.computeBoundingSphere();

  return {
    dialPlate,
    dateFrameGold,
    markerGoldSurrounds,
    markerLumeInserts,
    hourHandGold,
    hourHandLume,
    minuteHandGold,
    minuteHandLume,
    secondsHandGold,
    secondsHandLume,
    crystal,
    cyclops,
    dispose: () => {
      dialPlate.dispose();
      dateFrameGold.dispose();
      markerGoldSurrounds.dispose();
      markerLumeInserts.dispose();
      hourHandGold.dispose();
      hourHandLume.dispose();
      minuteHandGold.dispose();
      minuteHandLume.dispose();
      secondsHandGold.dispose();
      secondsHandLume.dispose();
      crystal.dispose();
      cyclops.dispose();
    },
  };
}
