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
  roundedRectPath(dateHole, 0.0102, 0, 0.00325, 0.00182, 0.00018, true);
  dialShape.holes.push(dateHole);

  const dialPlate = new THREE.ExtrudeGeometry(dialShape, {
    depth: 0.0004,
    bevelEnabled: false,
    curveSegments: 72,
  });
  const dPos = dialPlate.attributes.position!;
  const dUv = dialPlate.attributes.uv!;
  const uvScale = 0.48 / dialR;
  for (let i = 0; i < dPos.count; i++) {
    const x = dPos.getX(i);
    const y = dPos.getY(i);
    dUv.setXY(i, 0.5 + x * uvScale, 0.5 + y * uvScale);
  }
  dUv.needsUpdate = true;

  // Fine gold chamfered surround around 3 o'clock date aperture
  const dfOuter = new THREE.Shape();
  roundedRectPath(dfOuter, 0.0102, 0, 0.00368, 0.00224, 0.00022, false);
  const dfInner = new THREE.Path();
  roundedRectPath(dfInner, 0.0102, 0, 0.00322, 0.00180, 0.00016, true);
  dfOuter.holes.push(dfInner);
  const dateFrameGold = new THREE.ExtrudeGeometry(dfOuter, {
    depth: 0.00018,
    bevelEnabled: true,
    bevelSize: 0.00006,
    bevelThickness: 0.00006,
    bevelSegments: 2,
  });
  dateFrameGold.translate(0, 0, 0.00038);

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
        depth: 0.00032,
        bevelEnabled: true,
        bevelSize: 0.00007,
        bevelThickness: 0.00007,
        bevelSegments: 2,
      });
      gMesh.translate(0, 0.0114, 0.0002);
      goldSurrounds.push(gMesh);

      const triL = new THREE.Shape();
      triL.moveTo(0, -0.00112);
      triL.lineTo(-0.00104, 0.00112);
      triL.lineTo(0.00104, 0.00112);
      triL.closePath();
      const lMesh = new THREE.ExtrudeGeometry(triL, { depth: 0.00029, bevelEnabled: false });
      lMesh.translate(0, 0.0114, 0.00022);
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
        depth: 0.00032,
        bevelEnabled: true,
        bevelSize: 0.00007,
        bevelThickness: 0.00007,
        bevelSegments: 2,
      });
      gMesh.translate(cx * 0.96, cy * 0.96, 0.0002);
      goldSurrounds.push(gMesh);

      const lShape = new THREE.Shape();
      roundedRectPath(lShape, 0, 0, w - 0.00036, ht - 0.00036, 0.0001, false);
      const lMesh = new THREE.ExtrudeGeometry(lShape, { depth: 0.00029, bevelEnabled: false });
      lMesh.translate(cx * 0.96, cy * 0.96, 0.00022);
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
        depth: 0.00032,
        bevelEnabled: true,
        bevelSize: 0.00007,
        bevelThickness: 0.00007,
        bevelSegments: 2,
        curveSegments: 28,
      });
      gMesh.translate(cx, cy, 0.0002);
      goldSurrounds.push(gMesh);

      const lShape = new THREE.Shape();
      lShape.absarc(0, 0, rIn + 0.00002, 0, Math.PI * 2, false);
      const lMesh = new THREE.ExtrudeGeometry(lShape, {
        depth: 0.00029,
        bevelEnabled: false,
        curveSegments: 24,
      });
      lMesh.translate(cx, cy, 0.00022);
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
    bevelSize: 0.000035,
    bevelThickness: 0.000035,
  });

  const hourHandGold = mergeList([hhShaftExtr, hhArmExtr, mercRingExtr, hhTipExtr, ...spokeGeos]);
  hhShaftExtr.dispose();
  hhArmExtr.dispose();
  mercRingExtr.dispose();
  hhTipExtr.dispose();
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
    bevelSize: 0.000035,
    bevelThickness: 0.000035,
  });
  const minuteHandGold = mergeList([mhHub, mhBodyExtr]);
  mhHub.dispose();
  mhBodyExtr.dispose();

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

  // 4. Flat Beveled Sapphire Crystal (authentic 0.84mm optical profile)
  const crysPts: THREE.Vector2[] = [
    new THREE.Vector2(0.0, -0.00042),
    new THREE.Vector2(0.01542, -0.00042),
    new THREE.Vector2(0.01556, 0.00018),
    new THREE.Vector2(0.01508, 0.00042),
    new THREE.Vector2(0.0, 0.00042),
  ];
  const crystal = new THREE.LatheGeometry(crysPts, 96);
  crystal.rotateX(Math.PI / 2);

  // 5. Broad Flush-Mounted Convex Cyclops Lens (6.4mm x 4.7mm smooth parabolic lens dome)
  // Smooth gentle dome curvature avoids cliff-edge lateral UV tearing while magnifying date cleanly
  const cyclopsShape = new THREE.Shape();
  roundedRectPath(cyclopsShape, 0, 0, 0.0061, 0.0044, 0.00125, false);
  const cyclops = new THREE.ExtrudeGeometry(cyclopsShape, {
    depth: 0.00003,
    bevelEnabled: true,
    bevelSegments: 8,
    steps: 1,
    bevelSize: 0.00020,
    bevelThickness: 0.00014,
    curveSegments: 32,
  });
  const cPos = cyclops.attributes.position!;
  for (let i = 0; i < cPos.count; i++) {
    const z = cPos.getZ(i);
    if (z > 0.00002) {
      const x = cPos.getX(i) / 0.00325;
      const y = cPos.getY(i) / 0.00240;
      const r2 = Math.min(1.0, x * x + y * y);
      // Smooth cosine/parabolic optical cap profile
      const dome = Math.pow(Math.max(0, 1.0 - r2), 0.92) * 0.00038;
      cPos.setZ(i, z + dome);
    } else if (z < 0) {
      cPos.setZ(i, 0);
    }
  }
  cPos.needsUpdate = true;
  cyclops.computeVertexNormals();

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
