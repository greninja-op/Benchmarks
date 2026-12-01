import * as THREE from 'three';

export interface MovementGeometries {
  dateDisc: THREE.BufferGeometry;
  dialRetainer: THREE.BufferGeometry;
  calendarPlate: THREE.BufferGeometry;
  calendarGears: THREE.BufferGeometry;
  mainplate: THREE.BufferGeometry;
  barrel: THREE.BufferGeometry;
  gearTrainWheels: THREE.BufferGeometry;
  gearTrainPinions: THREE.BufferGeometry;
  balanceWheel: THREE.BufferGeometry;
  balanceHairspring: THREE.BufferGeometry;
  escapementForkAndWheel: THREE.BufferGeometry;
  bridges: THREE.BufferGeometry;
  rotorSteel: THREE.BufferGeometry;
  rotorGoldEmblem: THREE.BufferGeometry;
  jewels: THREE.BufferGeometry;
  jewelChatons: THREE.BufferGeometry;
  fasteners: THREE.BufferGeometry;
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

function buildGearGeometry(
  outerR: number,
  innerR: number,
  teeth: number,
  thickness: number,
  spokeCount = 5
): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  const rootR = outerR - Math.min(0.00038, outerR * 0.14);
  for (let i = 0; i < teeth; i++) {
    const a0 = (i / teeth) * Math.PI * 2;
    const a1 = ((i + 0.25) / teeth) * Math.PI * 2;
    const a2 = ((i + 0.55) / teeth) * Math.PI * 2;
    const a3 = ((i + 0.8) / teeth) * Math.PI * 2;
    if (i === 0) shape.moveTo(Math.cos(a0) * rootR, Math.sin(a0) * rootR);
    else shape.lineTo(Math.cos(a0) * rootR, Math.sin(a0) * rootR);
    shape.lineTo(Math.cos(a1) * outerR, Math.sin(a1) * outerR);
    shape.lineTo(Math.cos(a2) * outerR, Math.sin(a2) * outerR);
    shape.lineTo(Math.cos(a3) * rootR, Math.sin(a3) * rootR);
  }
  shape.closePath();

  if (spokeCount > 0 && innerR > 0.0008) {
    const hubR = innerR * 0.34;
    const rimR = innerR * 0.88;
    for (let s = 0; s < spokeCount; s++) {
      const sa0 = (s / spokeCount) * Math.PI * 2 + 0.14;
      const sa1 = ((s + 1) / spokeCount) * Math.PI * 2 - 0.14;
      if (sa1 > sa0) {
        const hole = new THREE.Path();
        hole.moveTo(Math.cos(sa0) * hubR, Math.sin(sa0) * hubR);
        hole.absarc(0, 0, rimR, sa0, sa1, false);
        hole.lineTo(Math.cos(sa1) * hubR, Math.sin(sa1) * hubR);
        hole.absarc(0, 0, hubR, sa1, sa0, true);
        shape.holes.push(hole);
      }
    }
  } else {
    const centerHole = new THREE.Path();
    centerHole.absarc(0, 0, 0.00038, 0, Math.PI * 2, true);
    shape.holes.push(centerHole);
  }

  return new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: true,
    bevelSize: 0.00003,
    bevelThickness: 0.00003,
    bevelSegments: 1,
    curveSegments: 16,
  });
}

/**
 * Representative Calibre 3235 mechanical architecture with open-worked skeletonized plates,
 * layered gear train, balance assembly, bridges, and ball-bearing Perpetual rotor.
 */
export function createMovementGeometries(): MovementGeometries {
  // 1. 31-day Date Disc Ring
  const ddShape = new THREE.Shape();
  ddShape.absarc(0, 0, 0.0135, 0, Math.PI * 2, false);
  const ddHole = new THREE.Path();
  ddHole.absarc(0, 0, 0.0080, 0, Math.PI * 2, true);
  ddShape.holes.push(ddHole);
  const ddRaw = new THREE.ExtrudeGeometry(ddShape, {
    depth: 0.00024,
    bevelEnabled: false,
    curveSegments: 72,
  });
  const dPosRaw = ddRaw.attributes.position!;
  const dUvRaw = ddRaw.attributes.uv!;
  const uvScale = 0.485 / 0.0135;
  for (let i = 0; i < dPosRaw.count; i++) {
    dUvRaw.setXY(i, 0.5 + dPosRaw.getX(i) * uvScale, 0.5 + dPosRaw.getY(i) * uvScale);
  }
  dUvRaw.needsUpdate = true;

  // Separate front printed calendar face (group 0) from brushed metal rear face/edge (group 1)
  const ddNonIdx = ddRaw.index ? ddRaw.toNonIndexed() : ddRaw;
  ddNonIdx.computeVertexNormals();
  const ddp = ddNonIdx.attributes.position!;
  const ddn = ddNonIdx.attributes.normal!;
  const ddu = ddNonIdx.attributes.uv!;
  const dfP: number[] = [];
  const dfN: number[] = [];
  const dfU: number[] = [];
  const dbP: number[] = [];
  const dbN: number[] = [];
  const dbU: number[] = [];
  for (let i = 0; i < ddp.count; i += 3) {
    const nz = (ddn.getZ(i) + ddn.getZ(i + 1) + ddn.getZ(i + 2)) / 3;
    const dstP = nz > 0.5 ? dfP : dbP;
    const dstN = nz > 0.5 ? dfN : dbN;
    const dstU = nz > 0.5 ? dfU : dbU;
    for (let k = 0; k < 3; k++) {
      dstP.push(ddp.getX(i + k), ddp.getY(i + k), ddp.getZ(i + k));
      dstN.push(ddn.getX(i + k), ddn.getY(i + k), ddn.getZ(i + k));
      dstU.push(ddu.getX(i + k), ddu.getY(i + k));
    }
  }
  const dateDisc = new THREE.BufferGeometry();
  dateDisc.setAttribute('position', new THREE.Float32BufferAttribute([...dfP, ...dbP], 3));
  dateDisc.setAttribute('normal', new THREE.Float32BufferAttribute([...dfN, ...dbN], 3));
  dateDisc.setAttribute('uv', new THREE.Float32BufferAttribute([...dfU, ...dbU], 2));
  dateDisc.addGroup(0, dfP.length / 3, 0);
  dateDisc.addGroup(dfP.length / 3, dbP.length / 3, 1);
  dateDisc.computeBoundingSphere();
  ddRaw.dispose();
  if (ddNonIdx !== ddRaw) ddNonIdx.dispose();

  // 2. Dial Retaining Ring
  const retShape = new THREE.Shape();
  retShape.absarc(0, 0, 0.0150, 0, Math.PI * 2, false);
  const retHole = new THREE.Path();
  retHole.absarc(0, 0, 0.0136, 0, Math.PI * 2, true);
  retShape.holes.push(retHole);
  const dialRetainer = new THREE.ExtrudeGeometry(retShape, {
    depth: 0.00045,
    bevelEnabled: true,
    bevelSize: 0.00006,
    bevelThickness: 0.00006,
    curveSegments: 64,
  });

  // 3. Open-Worked Calendar Mechanism Plate & Quickset Star Gears
  const calShape = new THREE.Shape();
  calShape.absarc(0, 0, 0.0138, 0, Math.PI * 2, false);
  const calCenterHole = new THREE.Path();
  calCenterHole.absarc(0, 0, 0.0046, 0, Math.PI * 2, true);
  calShape.holes.push(calCenterHole);
  // Skeletonized cutouts so gears & plates behind calendar shine through in Front Exploded view
  for (let k = 0; k < 5; k++) {
    const a0 = (k / 5) * Math.PI * 2 + 0.16;
    const a1 = ((k + 1) / 5) * Math.PI * 2 - 0.16;
    const cut = new THREE.Path();
    cut.moveTo(Math.cos(a0) * 0.0062, Math.sin(a0) * 0.0062);
    cut.absarc(0, 0, 0.0118, a0, a1, false);
    cut.lineTo(Math.cos(a1) * 0.0062, Math.sin(a1) * 0.0062);
    cut.absarc(0, 0, 0.0062, a1, a0, true);
    calShape.holes.push(cut);
  }
  const calendarPlate = new THREE.ExtrudeGeometry(calShape, {
    depth: 0.00036,
    bevelEnabled: true,
    bevelSize: 0.00006,
    bevelThickness: 0.00006,
    curveSegments: 56,
  });
  {
    const p = calendarPlate.attributes.position!;
    const u = calendarPlate.attributes.uv!;
    for (let i = 0; i < p.count; i++) {
      u.setXY(i, 0.5 + p.getX(i) * 40, 0.5 + p.getY(i) * 40);
    }
    u.needsUpdate = true;
  }

  const cGear1 = buildGearGeometry(0.0036, 0.0028, 31, 0.00036, 5);
  cGear1.translate(0.0074, -0.0024, 0.00042);
  const cGear2 = buildGearGeometry(0.0026, 0.0018, 18, 0.00034, 4);
  cGear2.translate(0.0042, 0.0034, 0.00042);
  const cGear3 = buildGearGeometry(0.0022, 0.0014, 14, 0.00032, 0);
  cGear3.translate(-0.0052, 0.0028, 0.00042);
  const calendarGears = mergeList([cGear1, cGear2, cGear3]);
  cGear1.dispose();
  cGear2.dispose();
  cGear3.dispose();

  // 4. Open-Worked Mainplate (Perlage rhodium-plated structural chassis with milled wells)
  const mpShape = new THREE.Shape();
  mpShape.absarc(0, 0, 0.0143, 0, Math.PI * 2, false);
  // Milled windows for balance wheel, barrel, and center gear pocket
  const balWell = new THREE.Path();
  balWell.absarc(-0.0048, -0.0046, 0.0041, 0, Math.PI * 2, true);
  mpShape.holes.push(balWell);
  const barWell = new THREE.Path();
  barWell.absarc(0.0, 0.0052, 0.0044, 0, Math.PI * 2, true);
  mpShape.holes.push(barWell);
  const trainWell = new THREE.Path();
  trainWell.absarc(0.0052, -0.0022, 0.0034, 0, Math.PI * 2, true);
  mpShape.holes.push(trainWell);

  const mpCore = new THREE.ExtrudeGeometry(mpShape, {
    depth: 0.00065,
    bevelEnabled: true,
    bevelSize: 0.00008,
    bevelThickness: 0.00008,
    curveSegments: 56,
  });
  mpCore.translate(0, 0, -0.00032);
  const mpRim = new THREE.TorusGeometry(0.0141, 0.00042, 12, 64);
  mpRim.translate(0, 0, -0.00025);
  const mainplate = mergeList([mpCore, mpRim]);
  mpCore.dispose();
  mpRim.dispose();
  {
    const p = mainplate.attributes.position!;
    const u = mainplate.attributes.uv!;
    for (let i = 0; i < p.count; i++) {
      u.setXY(i, 0.5 + p.getX(i) * 42, 0.5 + p.getY(i) * 42);
    }
    u.needsUpdate = true;
  }

  // 5. Mainspring Barrel + Ratchet Wheel
  const barrelDrum = new THREE.CylinderGeometry(0.0049, 0.0049, 0.0012, 48);
  barrelDrum.rotateX(Math.PI / 2);
  const barrelTeeth = buildGearGeometry(0.0054, 0.0, 48, 0.00034, 0);
  barrelTeeth.translate(0, 0, -0.00018);
  const ratchetWheel = buildGearGeometry(0.0042, 0.0032, 32, 0.00026, 6);
  ratchetWheel.translate(0, 0, -0.00072);
  const barrel = mergeList([barrelDrum, barrelTeeth, ratchetWheel]);
  barrelDrum.dispose();
  barrelTeeth.dispose();
  ratchetWheel.dispose();

  // 6. Gear Train (Center, Third, Fourth, Winding wheels)
  const w1 = buildGearGeometry(0.0044, 0.0035, 38, 0.00032, 5);
  w1.translate(0, 0, 0);
  const w2 = buildGearGeometry(0.0033, 0.0025, 30, 0.00028, 5);
  w2.translate(0.0050, -0.0018, 0.00022);
  const w3 = buildGearGeometry(0.0026, 0.0019, 24, 0.00026, 4);
  w3.translate(0.0022, -0.0056, -0.00018);
  const w4 = buildGearGeometry(0.0024, 0.0017, 22, 0.00028, 4);
  w4.translate(-0.0052, 0.0018, 0.00018);
  const gearTrainWheels = mergeList([w1, w2, w3, w4]);
  w1.dispose();
  w2.dispose();
  w3.dispose();
  w4.dispose();

  const p1 = new THREE.CylinderGeometry(0.00065, 0.00065, 0.0013, 16);
  p1.rotateX(Math.PI / 2);
  const p2 = p1.clone();
  p2.translate(0.0050, -0.0018, 0.00022);
  const p3 = p1.clone();
  p3.translate(0.0022, -0.0056, 0);
  const gearTrainPinions = mergeList([p1, p2, p3]);
  p1.dispose();
  p2.dispose();
  p3.dispose();

  // 7. Free-sprung Balance Wheel + Blue Parachrom-style Spiral Hairspring
  const balRim = new THREE.TorusGeometry(0.00415, 0.00040, 14, 48);
  const balHub = new THREE.CylinderGeometry(0.00078, 0.00078, 0.00105, 18);
  balHub.rotateX(Math.PI / 2);
  const balParts: THREE.BufferGeometry[] = [balRim, balHub];
  for (let i = 0; i < 4; i++) {
    const sp = new THREE.BoxGeometry(0.00038, 0.0080, 0.00030);
    sp.rotateZ((i / 4) * Math.PI);
    balParts.push(sp);
    const nut = new THREE.BoxGeometry(0.00056, 0.00056, 0.00052);
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    nut.translate(Math.cos(a) * 0.00375, Math.sin(a) * 0.00375, 0);
    balParts.push(nut);
  }
  const balanceWheel = mergeList(balParts);
  balParts.forEach((g) => g.dispose());

  const spiralPts: THREE.Vector3[] = [];
  const turns = 5.5;
  const spSamples = 140;
  for (let i = 0; i <= spSamples; i++) {
    const t = i / spSamples;
    const ang = t * turns * Math.PI * 2;
    const rad = THREE.MathUtils.lerp(0.00072, 0.00305, t);
    spiralPts.push(new THREE.Vector3(Math.cos(ang) * rad, Math.sin(ang) * rad, 0.00028));
  }
  const spiralCurve = new THREE.CatmullRomCurve3(spiralPts);
  const balanceHairspring = new THREE.TubeGeometry(spiralCurve, 120, 0.000075, 6, false);

  // 8. Escapement (Skeleton Escape Wheel + Pallet Fork)
  const escWheel = buildGearGeometry(0.0020, 0.0014, 15, 0.00026, 3);
  const fork = new THREE.BoxGeometry(0.0026, 0.00034, 0.00024);
  fork.translate(-0.0017, -0.0002, 0.0001);
  const escapementForkAndWheel = mergeList([escWheel, fork]);
  escWheel.dispose();
  fork.dispose();

  // 9. Movement Bridges (Open-worked Barrel/Train Bridge + Traversing Balance Bridge)
  const trainBrShape = new THREE.Shape();
  trainBrShape.absarc(0, 0, 0.0136, -0.32, Math.PI * 0.88, false);
  trainBrShape.quadraticCurveTo(-0.004, 0.0014, 0.0024, -0.0024);
  trainBrShape.closePath();
  // Cutout pocket to reveal barrel ratchet wheel underneath
  const ratchetHole = new THREE.Path();
  ratchetHole.absarc(0, 0.0052, 0.0036, 0, Math.PI * 2, true);
  trainBrShape.holes.push(ratchetHole);
  const trainBridge = new THREE.ExtrudeGeometry(trainBrShape, {
    depth: 0.00052,
    bevelEnabled: true,
    bevelSize: 0.00008,
    bevelThickness: 0.00008,
    curveSegments: 48,
  });

  const balBrShape = new THREE.Shape();
  balBrShape.moveTo(-0.0114, -0.0055);
  balBrShape.quadraticCurveTo(-0.0048, -0.0032, 0.0018, -0.0055);
  balBrShape.lineTo(0.0015, -0.0072);
  balBrShape.quadraticCurveTo(-0.0048, -0.0050, -0.0110, -0.0072);
  balBrShape.closePath();
  const balBridge = new THREE.ExtrudeGeometry(balBrShape, {
    depth: 0.00046,
    bevelEnabled: true,
    bevelSize: 0.00008,
    bevelThickness: 0.00008,
  });
  balBridge.translate(0, 0, -0.00042);

  const bridges = mergeList([trainBridge, balBridge]);
  trainBridge.dispose();
  balBridge.dispose();
  {
    const p = bridges.attributes.position!;
    const u = bridges.attributes.uv!;
    for (let i = 0; i < p.count; i++) {
      u.setXY(i, 0.5 + p.getX(i) * 42, 0.5 + p.getY(i) * 42);
    }
    u.needsUpdate = true;
  }

  // 10. Perpetual Winding Rotor (Sleek smooth crescent weight + 7 ball bearings + gold arc)
  const rotShape = new THREE.Shape();
  const rRotOuter = 0.0137;
  const rRotInner = 0.0036;
  rotShape.absarc(0, 0, rRotOuter, Math.PI * 1.06, Math.PI * 1.94, false);
  rotShape.lineTo(Math.cos(Math.PI * 1.94) * rRotInner, Math.sin(Math.PI * 1.94) * rRotInner);
  rotShape.absarc(0, 0, rRotInner, Math.PI * 1.94, Math.PI * 1.06, true);
  rotShape.closePath();

  const cutL = new THREE.Path();
  cutL.absarc(0, 0, 0.0086, Math.PI * 1.15, Math.PI * 1.38, false);
  cutL.absarc(0, 0, 0.0052, Math.PI * 1.38, Math.PI * 1.15, true);
  cutL.closePath();
  rotShape.holes.push(cutL);

  const cutR = new THREE.Path();
  cutR.absarc(0, 0, 0.0086, Math.PI * 1.62, Math.PI * 1.85, false);
  cutR.absarc(0, 0, 0.0052, Math.PI * 1.85, Math.PI * 1.62, true);
  cutR.closePath();
  rotShape.holes.push(cutR);

  const rotorBody = new THREE.ExtrudeGeometry(rotShape, {
    depth: 0.00058,
    bevelEnabled: true,
    bevelSize: 0.00008,
    bevelThickness: 0.00008,
    curveSegments: 72,
  });
  const rPos = rotorBody.attributes.position!;
  const rUv = rotorBody.attributes.uv!;
  for (let i = 0; i < rPos.count; i++) {
    rUv.setXY(i, 0.5 + rPos.getX(i) * 35, 0.5 + rPos.getY(i) * 35);
  }
  rUv.needsUpdate = true;

  const rotorHub = new THREE.CylinderGeometry(0.0033, 0.0033, 0.00075, 36);
  rotorHub.rotateX(Math.PI / 2);
  rotorHub.translate(0, 0, 0.00028);

  // 7 ceramic/steel ball bearings visible inside central hub race
  const bearingBalls: THREE.BufferGeometry[] = [];
  for (let b = 0; b < 7; b++) {
    const ba = (b / 7) * Math.PI * 2;
    const ball = new THREE.SphereGeometry(0.00032, 10, 8);
    ball.translate(Math.cos(ba) * 0.00175, Math.sin(ba) * 0.00175, -0.00012);
    bearingBalls.push(ball);
  }

  const rotorSteel = mergeList([rotorBody, rotorHub, ...bearingBalls]);
  rotorBody.dispose();
  rotorHub.dispose();
  bearingBalls.forEach((g) => g.dispose());

  // Gold peripheral weight arc, jewel chaton bearing ring & sculpted 3D Coronet inlay on rotor rear face
  const rimArc = new THREE.TorusGeometry(0.01385, 0.00028, 12, 64, Math.PI * 0.86);
  rimArc.rotateZ(Math.PI * 1.07);
  rimArc.translate(0, 0, 0.00029);
  const bearingCollar = new THREE.TorusGeometry(0.00235, 0.00018, 10, 32);
  bearingCollar.translate(0, 0, -0.00018);

  const rotorCoronetParts: THREE.BufferGeometry[] = [rimArc, bearingCollar];
  const crownBase = new THREE.TorusGeometry(0.00072, 0.00012, 8, 20);
  crownBase.scale(1.0, 0.36, 1.0);
  crownBase.translate(0, -0.0110, -0.00016);
  rotorCoronetParts.push(crownBase);
  [-0.44, -0.22, 0, 0.22, 0.44].forEach((ang, idx) => {
    const len = [0.00125, 0.00148, 0.00162, 0.00148, 0.00125][idx]!;
    const pr = new THREE.CylinderGeometry(0.00009, 0.00015, len, 8);
    pr.translate(0, len * 0.5, 0);
    pr.rotateZ(-ang);
    pr.translate(Math.sin(ang) * 0.00038, -0.0109, -0.00016);
    rotorCoronetParts.push(pr);
  });
  // Gold chatons surrounding movement ruby bearings
  const jewelCoordsList: Array<[number, number, number]> = [
    [0, 0, -0.00028],
    [0.0050, -0.0018, -0.00028],
    [0.0022, -0.0056, -0.00028],
    [-0.0048, -0.0046, -0.00052],
    [-0.0052, 0.0018, -0.00028],
    [0.0065, 0.0048, -0.00028],
    [-0.0074, 0.0038, -0.00028],
  ];
  const rotorGoldEmblem = mergeList(rotorCoronetParts);
  rotorCoronetParts.forEach((g) => g.dispose());

  // 11. Synthetic Ruby Jewels & Retaining Screws
  const jewelCoords = jewelCoordsList;
  const jParts = jewelCoords.map(([x, y, z]) => {
    const j = new THREE.CylinderGeometry(0.0005, 0.0005, 0.00024, 16);
    j.rotateX(Math.PI / 2);
    j.translate(x, y, z);
    return j;
  });
  const jewels = mergeList(jParts);
  jParts.forEach((g) => g.dispose());

  const jcParts = jewelCoords.map(([x, y, z]) => {
    const c = new THREE.TorusGeometry(0.00056, 0.00010, 8, 18);
    c.translate(x, y, z - 0.00004);
    return c;
  });
  const jewelChatons = mergeList(jcParts);
  jcParts.forEach((g) => g.dispose());

  const screwCoords: Array<[number, number, number]> = [
    [0.0112, 0.0045, -0.00032],
    [-0.0112, 0.0045, -0.00032],
    [0.0112, -0.0045, -0.00032],
    [-0.0105, -0.0056, -0.00048],
    [0.0012, -0.0062, -0.00048],
    [0.0035, 0.0108, -0.00032],
  ];
  const sParts = screwCoords.map(([x, y, z]) => {
    const s = new THREE.CylinderGeometry(0.00054, 0.00054, 0.00028, 16);
    s.rotateX(Math.PI / 2);
    s.translate(x, y, z);
    return s;
  });
  const fasteners = mergeList(sParts);
  sParts.forEach((g) => g.dispose());

  return {
    dateDisc,
    dialRetainer,
    calendarPlate,
    calendarGears,
    mainplate,
    barrel,
    gearTrainWheels,
    gearTrainPinions,
    balanceWheel,
    balanceHairspring,
    escapementForkAndWheel,
    bridges,
    rotorSteel,
    rotorGoldEmblem,
    jewels,
    jewelChatons,
    fasteners,
    dispose: () => {
      dateDisc.dispose();
      dialRetainer.dispose();
      calendarPlate.dispose();
      calendarGears.dispose();
      mainplate.dispose();
      barrel.dispose();
      gearTrainWheels.dispose();
      gearTrainPinions.dispose();
      balanceWheel.dispose();
      balanceHairspring.dispose();
      escapementForkAndWheel.dispose();
      bridges.dispose();
      rotorSteel.dispose();
      rotorGoldEmblem.dispose();
      jewels.dispose();
      jewelChatons.dispose();
      fasteners.dispose();
    },
  };
}
