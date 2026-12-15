import * as THREE from 'three';
import type { WatchMaterials } from './materials';
import { getNumeralMaterial } from './materials';
import {
  annulus,
  circleHolePath,
  clockAngle,
  DEG,
  extrude,
  latheZ,
  mergeGeos,
  mesh,
  polar,
  ringShape,
  roundedBox,
  roundedRectShape,
  scallopedRingShape,
  TAU,
  triangleShape,
} from './geometry';
import {
  makeBezelNumeralTexture,
  makeCrownCapTextures,
  makeDateAtlasTexture,
} from './textures';

export const WATCH = {
  caseRadius: 0.0205,
  dialRadius: 0.01445,
  bezelInsertOuter: 0.0195,
  bezelInsertInner: 0.01535,
  crystalRadius: 0.0150,
  crystalBaseZ: 0.00835,
  crystalRise: 0.00155,
  dialZ: 0.00455,
  dateCenterX: 0.0114,
  dateCenterY: 0.00025,
  apertureHalfW: 0.0013,
  apertureHalfH: 0.00112,
  lensRadius: 0.00318,
  bezelTopZ: 0.00902,
} as const;

function asShape(points: [number, number][]) {
  const s = new THREE.Shape();
  points.forEach(([x, y], i) => (i === 0 ? s.moveTo(x, y) : s.lineTo(x, y)));
  s.closePath();
  return s;
}

/* ------------------------------------------------------------------ */
/* Case middle, lugs, crown guards and rehaut                          */
/* ------------------------------------------------------------------ */

export function createCaseBody(materials: WatchMaterials) {
  const g = new THREE.Group();
  g.name = 'Case';

  // Oyster case middle: a closed lathe section with brushed flanks.
  const profile: [number, number][] = [
    [0.0168, -0.0069],
    [0.0188, -0.0068],
    [0.0201, -0.0060],
    [0.02065, -0.0044],
    [0.02078, -0.0018],
    [0.02072, 0.0014],
    [0.02038, 0.0038],
    [0.01972, 0.0057],
    [0.01872, 0.00655],
    [0.0174, 0.0070],
    [0.0159, 0.0070],
    [0.01542, 0.00658],
    [0.01442, 0.0052],
    [0.01442, -0.0046],
    [0.0150, -0.0064],
    [0.0168, -0.0069],
  ];
  const bodyGeo = latheZ(profile, 192);
  const body = mesh(bodyGeo, materials.steelBrushed, 'Case_Body');
  g.add(body);

  // Polished chamfers catch the softboxes along the flanks.
  const chamferTop = mesh(
    new THREE.TorusGeometry(0.02008, 0.00038, 14, 192),
    materials.steelPolished,
    'Case_Chamfer_Top',
  );
  chamferTop.position.z = 0.00415;
  g.add(chamferTop);
  const chamferBottom = mesh(
    new THREE.TorusGeometry(0.0198, 0.00042, 14, 192),
    materials.steelPolished,
    'Case_Chamfer_Back',
  );
  chamferBottom.position.z = -0.00595;
  g.add(chamferBottom);

  // Rehaut: the sloped polished flange between dial and crystal.
  const rehautProfile: [number, number][] = [
    [0.01448, 0.00645],
    [0.01442, 0.0059],
    [0.01434, 0.00505],
    [0.01434, 0.00445],
    [0.0147, 0.00445],
    [0.01512, 0.0051],
    [0.01538, 0.0061],
    [0.01538, 0.00655],
  ];
  const rehaut = mesh(latheZ(rehautProfile, 160), materials.steelPolished, 'Rehaut');
  g.add(rehaut);

  // Fine engraved minute markers on the rehaut lip.
  const tickGeos: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 60; i++) {
    const a = clockAngle(i / 60);
    const geo = new THREE.BoxGeometry(i % 5 === 0 ? 0.00011 : 0.000065, 0.00062, 0.00006);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.42, 0, a - Math.PI / 2, 'XYZ'));
    m.compose(
      new THREE.Vector3(Math.cos(a) * 0.01472, Math.sin(a) * 0.01472, 0.00613),
      q,
      new THREE.Vector3(1, 1, 1),
    );
    geo.applyMatrix4(m);
    tickGeos.push(geo);
  }
  // Keep these as a tiny merged group via individual meshes is wasteful; one
  // instanced mesh gives a clean single draw call.
  const ticks = new THREE.InstancedMesh(
    new THREE.BoxGeometry(1, 1, 1),
    materials.steelPolished,
    60,
  );
  ticks.name = 'Rehaut_Minute_Engraving';
  ticks.castShadow = false;
  ticks.receiveShadow = false;
  const dummy = new THREE.Object3D();
  for (let i = 0; i < 60; i++) {
    const a = clockAngle(i / 60);
    dummy.position.set(Math.cos(a) * 0.01474, Math.sin(a) * 0.01474, 0.00612);
    dummy.rotation.set(0.42, 0, a - Math.PI / 2);
    dummy.scale.set(i % 5 === 0 ? 0.00013 : 0.00007, 0.00058, 0.00005);
    dummy.updateMatrix();
    ticks.setMatrixAt(i, dummy.matrix);
  }
  ticks.instanceMatrix.needsUpdate = true;
  g.add(ticks);
  tickGeos.forEach((geo) => geo.dispose());

  return g;
}

export function createLugs(materials: WatchMaterials) {
  const group = new THREE.Group();
  group.name = 'Lugs';
  const centers = [-0.0148, 0.0148];
  for (const xCenter of centers) {
    for (const signY of [1, -1]) {
      const s = new THREE.Shape();
      const P = (u: number, v: number) => new THREE.Vector2(u, v * signY);
      const yz = (y: number, z: number) => P(-z, y);
      // Curved Oyster lug profile in the (Y,Z) plane, extruded across X.
      let start = yz(0.0123, 0.0055);
      s.moveTo(start.x, start.y);
      let c = yz(0.0188, 0.0064);
      let e = yz(0.0251, 0.0045);
      s.quadraticCurveTo(c.x, c.y, e.x, e.y);
      c = yz(0.0282, 0.0034);
      e = yz(0.0298, 0.0009);
      s.quadraticCurveTo(c.x, c.y, e.x, e.y);
      c = yz(0.0307, 0.0001);
      e = yz(0.0299, -0.0014);
      s.quadraticCurveTo(c.x, c.y, e.x, e.y);
      c = yz(0.0296, -0.0021);
      e = yz(0.0281, -0.0020);
      s.quadraticCurveTo(c.x, c.y, e.x, e.y);
      c = yz(0.0230, -0.0015);
      e = yz(0.0162, -0.0042);
      s.quadraticCurveTo(c.x, c.y, e.x, e.y);
      c = yz(0.0140, -0.0051);
      e = yz(0.0123, -0.0052);
      s.quadraticCurveTo(c.x, c.y, e.x, e.y);
      s.closePath();
      const geo = extrude(s, {
        depth: 0.0052,
        bevel: 0.00072,
        bevelThickness: 0.00072,
        bevelSegments: 4,
        curveSegments: 22,
      });
      geo.translate(0, 0, -0.0026);
      geo.rotateY(Math.PI / 2);
      geo.translate(xCenter, 0, 0);
      geo.computeVertexNormals();
      const lug = mesh(geo, materials.steelBrushed, `Lug_${signY > 0 ? '12' : '6'}_${xCenter > 0 ? 'R' : 'L'}`);
      group.add(lug);

      // Polished bevel inlay along the outer horn shoulder.
      const edge = mesh(
        new THREE.TorusGeometry(0.0033, 0.00034, 10, 48, Math.PI * 1.08),
        materials.steelPolished,
        `Lug_Shoulder_Polish_${signY > 0 ? '12' : '6'}_${xCenter > 0 ? 'R' : 'L'}`,
      );
      edge.rotation.set(Math.PI / 2, 0, Math.PI * (signY > 0 ? 0.02 : 0.96));
      edge.position.set(xCenter, 0.0255, 0.0004);
      edge.scale.set(1, 1, 0.8);
      group.add(edge);
    }
  }
  return group;
}

export function createCrownGuards(materials: WatchMaterials) {
  const group = new THREE.Group();
  group.name = 'CrownGuards';
  for (const signY of [1, -1]) {
    const s = new THREE.Shape();
    const P = (x: number, y: number) => new THREE.Vector2(x, y * signY);
    let p = P(0.0160, 0.0102);
    s.moveTo(p.x, p.y);
    let c = P(0.0192, 0.0100);
    let e = P(0.0228, 0.0070);
    s.quadraticCurveTo(c.x, c.y, e.x, e.y);
    c = P(0.0247, 0.0061);
    e = P(0.02505, 0.00475);
    s.quadraticCurveTo(c.x, c.y, e.x, e.y);
    c = P(0.0251, 0.0042);
    e = P(0.0236, 0.00415);
    s.quadraticCurveTo(c.x, c.y, e.x, e.y);
    e = P(0.0176, 0.00415);
    s.lineTo(e.x, e.y);
    c = P(0.0164, 0.0048);
    e = P(0.0160, 0.0102);
    s.quadraticCurveTo(c.x, c.y, e.x, e.y);
    s.closePath();
    const geo = extrude(s, {
      depth: 0.0058,
      bevel: 0.00095,
      bevelThickness: 0.0009,
      bevelSegments: 5,
      curveSegments: 20,
      centered: true,
    });
    const guard = mesh(geo, materials.steelBrushed, `Crown_Guard_${signY > 0 ? 'Upper' : 'Lower'}`);
    guard.position.z = -0.0009;
    group.add(guard);
    const polish = mesh(
      roundedBox(0.0022, 0.0010, 0.0052, 0.0004, 4),
      materials.steelPolished,
      `Crown_Guard_Polish_${signY > 0 ? 'Upper' : 'Lower'}`,
    );
    polish.position.set(0.0241, 0.00475 * signY, -0.0009);
    polish.rotation.z = signY * 0.36;
    group.add(polish);
  }
  return group;
}

/* ------------------------------------------------------------------ */
/* Caseback and gasket                                                 */
/* ------------------------------------------------------------------ */

export function createCaseback(materials: WatchMaterials) {
  const group = new THREE.Group();
  group.name = 'Caseback';

  // Fluted outer rim, mirroring the coin edge of the bezel.
  const rimShape = scallopedRingShape(46, 0.01825, 0.00052, 0.0150, 0.82, 0.1);
  const rimGeo = extrude(rimShape, {
    depth: 0.00115,
    bevel: 0.00023,
    bevelThickness: 0.0002,
    bevelSegments: 3,
    curveSegments: 40,
    centered: true,
  });
  const rim = mesh(rimGeo, materials.steelPolished, 'Caseback_Fluted_Rim');
  rim.position.z = -0.00755;
  group.add(rim);

  // Sunburst-brushed screw-down cover.
  const profile: [number, number][] = [
    [0.0, -0.00835],
    [0.005, -0.00833],
    [0.0100, -0.0082],
    [0.0132, -0.00795],
    [0.0149, -0.00762],
    [0.01525, -0.0072],
    [0.01525, -0.00675],
    [0.0, -0.00675],
  ];
  const cover = mesh(latheZ(profile, 128), materials.sunburstSteel, 'Caseback_Cover');
  group.add(cover);

  // Concentric machined rings and an embossed rim.
  const ring1 = mesh(new THREE.TorusGeometry(0.01285, 0.00016, 10, 128), materials.steelPolished, 'Caseback_Engraving_Ring_A');
  ring1.position.z = -0.0083;
  group.add(ring1);
  const ring2 = mesh(new THREE.TorusGeometry(0.0117, 0.0001, 8, 128), materials.steelPolished, 'Caseback_Engraving_Ring_B');
  ring2.position.z = -0.008345;
  group.add(ring2);
  const ring3 = mesh(new THREE.TorusGeometry(0.0149, 0.00034, 14, 128), materials.steelPolished, 'Caseback_Rim_Polish');
  ring3.position.z = -0.00795;
  group.add(ring3);

  // Radial engraving strokes at the perimeter, like a machine-turned seal.
  const engraving = new THREE.InstancedMesh(
    new THREE.BoxGeometry(1, 1, 1),
    materials.steelPolished,
    84,
  );
  engraving.name = 'Caseback_Perimeter_Milling';
  engraving.castShadow = false;
  const dummy = new THREE.Object3D();
  for (let i = 0; i < 84; i++) {
    const a = (i / 84) * TAU;
    dummy.position.set(Math.cos(a) * 0.0139, Math.sin(a) * 0.0139, -0.0081);
    dummy.rotation.set(0, 0, a);
    dummy.scale.set(0.00072, 0.0001, 0.00012);
    dummy.updateMatrix();
    engraving.setMatrixAt(i, dummy.matrix);
  }
  engraving.instanceMatrix.needsUpdate = true;
  group.add(engraving);

  return group;
}

export function createCaseGasket(materials: WatchMaterials) {
  const group = new THREE.Group();
  group.name = 'CaseGasket';
  const torus = mesh(
    new THREE.TorusGeometry(0.01665, 0.00072, 16, 128),
    materials.seal,
    'Caseback_Gasket',
  );
  torus.position.z = -0.0068;
  torus.scale.z = 0.9;
  group.add(torus);
  const inner = mesh(
    new THREE.TorusGeometry(0.0156, 0.00018, 8, 128),
    materials.seal,
    'Caseback_Gasket_Inner_Lip',
  );
  inner.position.z = -0.00676;
  group.add(inner);
  return group;
}

/* ------------------------------------------------------------------ */
/* Rotating bezel                                                      */
/* ------------------------------------------------------------------ */

export function createBezel(materials: WatchMaterials) {
  const group = new THREE.Group();
  group.name = 'BezelAssembly';
  const carrier = new THREE.Group();
  carrier.name = 'BezelCarrier';

  const carrierShape = scallopedRingShape(
    60,
    WATCH.bezelInsertOuter + 0.00128,
    0.0009,
    WATCH.bezelInsertInner - 0.00013,
    0.68,
    0.0,
  );
  const carrierGeo = extrude(carrierShape, {
    depth: 0.0018,
    bevel: 0.00032,
    bevelThickness: 0.00028,
    bevelSegments: 4,
    curveSegments: 40,
    centered: true,
  });
  const carrierMesh = mesh(carrierGeo, materials.goldPolished, 'BezelCarrier_Fluted_Gold');
  carrierMesh.position.z = 0.00752;
  carrier.add(carrierMesh);

  const underRing = mesh(
    new THREE.TorusGeometry(WATCH.bezelInsertOuter + 0.00015, 0.00044, 14, 192),
    materials.goldPolished,
    'Bezel_Ceramic_Seat',
  );
  underRing.position.z = 0.00852;
  underRing.scale.z = 0.8;
  carrier.add(underRing);
  const innerLip = mesh(
    new THREE.TorusGeometry(WATCH.bezelInsertInner - 0.00002, 0.00027, 12, 192),
    materials.goldPolished,
    'Bezel_Inner_Gold_Lip',
  );
  innerLip.position.z = 0.00884;
  innerLip.scale.z = 0.72;
  carrier.add(innerLip);
  group.add(carrier);

  // Blue ceramic Cerachrom insert: bevelled annulus with a glossy domed top.
  const insert = new THREE.Group();
  insert.name = 'BezelInsert';
  const insertShape = ringShape(WATCH.bezelInsertOuter, WATCH.bezelInsertInner);
  const insertGeo = extrude(insertShape, {
    depth: 0.00042,
    bevel: 0.00025,
    bevelThickness: 0.00022,
    bevelSegments: 5,
    curveSegments: 48,
  });
  const insertMesh = mesh(insertGeo, materials.ceramic, 'BezelInsert_Blue_Ceramic');
  insertMesh.position.z = 0.00834;
  insert.add(insertMesh);
  group.add(insert);

  // Graduations, all physical gold geometry (no painted ring texture).
  const grads = new THREE.Group();
  grads.name = 'BezelGraduations';
  const gradZ = 0.00913;
  const gradGeos: THREE.BufferGeometry[] = [];
  for (let m = 0; m < 60; m++) {
    const alpha = (m / 60) * TAU;
    const std = clockAngle(m / 60);
    if (m === 0) continue;
    if (m % 10 === 0) {
      const label = String(m);
      const tex = makeBezelNumeralTexture(label);
      const mat = getNumeralMaterial(label, tex);
      const plane = new THREE.Mesh(new THREE.PlaneGeometry(0.00395, 0.00295), mat);
      plane.name = `BezelNumeral_${label}`;
      plane.position.set(Math.cos(std) * 0.0172, Math.sin(std) * 0.0172, gradZ + 0.00008);
      plane.rotation.z = -alpha;
      plane.renderOrder = 1;
      grads.add(plane);
    } else if (m % 5 === 0) {
      const g = roundedBox(0.00084, 0.00234, 0.00023, 0.0002, 3);
      g.rotateZ(-alpha);
      g.translate(Math.cos(std) * 0.01765, Math.sin(std) * 0.01765, gradZ);
      gradGeos.push(g);
    } else {
      const g = roundedBox(0.00032, 0.00132, 0.00017, 0.0001, 2);
      g.rotateZ(-alpha);
      g.translate(Math.cos(std) * 0.01815, Math.sin(std) * 0.01815, gradZ - 0.00003);
      gradGeos.push(g);
    }
  }
  const gradBars = mesh(mergeGeos(gradGeos), materials.goldPolished, 'BezelGraduations_BarsAndTicks', false, true);
  grads.add(gradBars);
  // 0/60 triangle + luminous pearl.
  const pip = new THREE.Group();
  pip.name = 'LuminousPip';
  const triShape = new THREE.Shape();
  triShape.moveTo(-0.00225, 0.00172);
  triShape.lineTo(0.00225, 0.00172);
  triShape.lineTo(0, -0.00188);
  triShape.closePath();
  const triHole = new THREE.Path();
  triHole.moveTo(-0.00155, 0.00112);
  triHole.lineTo(0.00155, 0.00112);
  triHole.lineTo(0, -0.00105);
  triHole.closePath();
  triShape.holes.push(triHole);
  const triGeo = extrude(triShape, {
    depth: 0.00028,
    bevel: 0.00008,
    bevelThickness: 0.00008,
    bevelSegments: 3,
    curveSegments: 12,
  });
  const tri = mesh(triGeo, materials.goldPolished, 'Bezel_Pip_Triangle');
  tri.position.set(0, 0.01745, 0.00897);
  pip.add(tri);
  const pearl = mesh(new THREE.SphereGeometry(0.00127, 40, 28), materials.lumeSoft, 'Bezel_Pip_Pearl');
  pearl.scale.z = 0.6;
  pearl.position.set(0, 0.01738, 0.00938);
  pip.add(pearl);
  const pearlBezel = mesh(
    new THREE.TorusGeometry(0.00134, 0.00022, 12, 64),
    materials.goldPolished,
    'Bezel_Pip_Pearl_Setting',
  );
  pearlBezel.position.set(0, 0.01738, 0.00939);
  pearlBezel.scale.z = 0.8;
  pip.add(pearlBezel);
  grads.add(pip);
  group.add(grads);

  return group;
}

/* ------------------------------------------------------------------ */
/* Triplock crown, tube, stem and seals                                */
/* ------------------------------------------------------------------ */

export function createCrown(materials: WatchMaterials) {
  const crown = new THREE.Group();
  crown.name = 'CrownAssembly';

  const tube = new THREE.Group();
  tube.name = 'Tube';
  const tubeBase = mesh(
    roundedBox(0.0032, 0.0062, 0.0062, 0.0016, 4),
    materials.steelPolished,
    'Crown_Tube_Flange',
  );
  tubeBase.position.x = 0.0204;
  tube.add(tubeBase);
  const tubeBody = mesh(
    new THREE.CylinderGeometry(0.00182, 0.00195, 0.0062, 48, 1, false),
    materials.steelPolished,
    'Crown_Tube_Body',
  );
  tubeBody.rotation.z = -Math.PI / 2;
  tubeBody.position.x = 0.0220;
  tube.add(tubeBody);
  // Thread ridges around the tube.
  for (let i = 0; i < 8; i++) {
    const ridge = mesh(
      new THREE.TorusGeometry(0.00186, 0.00019, 8, 48),
      materials.steelPolished,
      `Crown_Tube_Thread_${i}`,
    );
    ridge.rotation.y = Math.PI / 2;
    ridge.position.x = 0.0205 + i * 0.00038;
    tube.add(ridge);
  }

  const seals = new THREE.Group();
  seals.name = 'Seals';
  // Three sealing planes: case tube, crown gasket and inner stem O-ring.
  [0.0210, 0.02325, 0.02418].forEach((x, i) => {
    const oring = mesh(
      new THREE.TorusGeometry(i === 2 ? 0.00205 : 0.00222, i === 2 ? 0.00028 : 0.00036, 10, 56),
      materials.seal,
      `Triplock_Seal_${i + 1}`,
    );
    oring.rotation.y = Math.PI / 2;
    oring.position.x = x;
    seals.add(oring);
  });

  // Stem travels with the crown so pulling reveals its squared winding arbor.
  const stem = mesh(
    new THREE.CylinderGeometry(0.00072, 0.00072, 0.022, 24),
    materials.steelPolished,
    'Stem',
  );
  stem.rotation.z = -Math.PI / 2;
  stem.position.x = 0.0148;
  crown.add(stem);
  const stemSquare = mesh(
    roundedBox(0.0055, 0.00125, 0.00125, 0.00022, 3),
    materials.steelPolished,
    'Stem_Winding_Square',
  );
  stemSquare.position.x = 0.0110;
  stemSquare.rotation.x = 0.35;
  crown.add(stemSquare);

  // Gold 24-flute Triplock crown, extruded along +X.
  const flutedShape = scallopedRingShape(24, 0.00376, 0.00043, 0.00182, 0.78, 0.0);
  const flutedGeo = extrude(flutedShape, {
    depth: 0.0038,
    bevel: 0.00034,
    bevelThickness: 0.00032,
    bevelSegments: 3,
    curveSegments: 20,
    centered: true,
  });
  flutedGeo.rotateY(Math.PI / 2);
  const fluted = mesh(flutedGeo, materials.goldPolished, 'Crown_Body');
  fluted.position.x = 0.02645;
  crown.add(fluted);

  const neck = mesh(
    new THREE.CylinderGeometry(0.00255, 0.0028, 0.0009, 48),
    materials.goldPolished,
    'Crown_Neck',
  );
  neck.rotation.z = -Math.PI / 2;
  neck.position.x = 0.02395;
  crown.add(neck);
  const neckRing = mesh(
    new THREE.TorusGeometry(0.00255, 0.0003, 12, 48),
    materials.goldPolished,
    'Crown_Neck_Ring',
  );
  neckRing.rotation.y = Math.PI / 2;
  neckRing.position.x = 0.02435;
  crown.add(neckRing);

  // Cap and embossed coronet medallion.
  const cap = mesh(
    new THREE.CylinderGeometry(0.00395, 0.00395, 0.00072, 64),
    materials.goldPolished,
    'Crown_Cap',
  );
  cap.rotation.z = -Math.PI / 2;
  cap.position.x = 0.02887;
  crown.add(cap);
  const capRim = mesh(
    new THREE.TorusGeometry(0.00386, 0.00024, 14, 64),
    materials.goldPolished,
    'Crown_Cap_Rim',
  );
  capRim.rotation.y = Math.PI / 2;
  capRim.position.x = 0.02914;
  crown.add(capRim);

  const capTex = makeCrownCapTextures();
  const capMat = new THREE.MeshPhysicalMaterial({
    name: 'Crown_Medallion_Emboss',
    map: capTex.map,
    bumpMap: capTex.bump,
    bumpScale: 0.009,
    color: 0xffffff,
    metalness: 1,
    roughness: 0.115,
    envMapIntensity: 1.28,
  });
  materials.all.push(capMat);
  const medallion = new THREE.Mesh(new THREE.CircleGeometry(0.00369, 64), capMat);
  medallion.name = 'Crown_Emblem';
  medallion.rotation.y = Math.PI / 2;
  medallion.position.x = 0.029246;
  medallion.castShadow = false;
  crown.add(medallion);

  return { crown, tube, seals };
}

/* ------------------------------------------------------------------ */
/* Sapphire crystal, crystal gasket, Cyclops dome & magnified plate    */
/* ------------------------------------------------------------------ */

export interface CrystalAssembly {
  group: THREE.Group;
  crystalMesh: THREE.Mesh;
  lensMesh: THREE.Mesh;
  lensView: THREE.Mesh;
  lensViewMaterial: THREE.ShaderMaterial;
  crystalAnchor: THREE.Object3D;
}

export function createCrystalAssembly(materials: WatchMaterials): CrystalAssembly {
  const group = new THREE.Group();
  group.name = 'CrystalAssembly';

  const R = WATCH.crystalRadius;
  const base = WATCH.crystalBaseZ;
  const rise = WATCH.crystalRise;
  const profile: [number, number][] = [];
  const N = 36;
  for (let i = 0; i <= N; i++) {
    const r = (i / N) * R;
    const z = base + rise * Math.pow(Math.max(0, 1 - (r / R) ** 2), 0.74);
    profile.push([r, z]);
  }
  const crystalGeo = latheZ(profile, 160);
  const crystalMesh = mesh(crystalGeo, materials.crystal, 'SapphireCrystal', false, false);
  crystalMesh.renderOrder = 6;
  group.add(crystalMesh);

  const gasket = new THREE.Group();
  gasket.name = 'CrystalGasket';
  const gasketMesh = mesh(
    new THREE.TorusGeometry(R + 0.00012, 0.00031, 12, 160),
    materials.crystalGasket,
    'Sapphire_Gasket',
  );
  gasketMesh.position.z = base + 0.00002;
  gasket.add(gasketMesh);
  group.add(gasket);

  // Cyclops: actual domed planoconvex lens above the date aperture.
  const lr = WATCH.lensRadius;
  const lensBase = 0.00945;
  const lensRise = 0.00152;
  const lensProfile: [number, number][] = [];
  const LN = 24;
  for (let i = 0; i <= LN; i++) {
    const r = (i / LN) * lr;
    lensProfile.push([r, lensBase + lensRise * Math.pow(Math.max(0, 1 - (r / lr) ** 2), 0.62)]);
  }
  const lensGeo = latheZ(lensProfile, 96);
  const lensMesh = mesh(lensGeo, materials.lensGlass, 'CyclopsLens', false, false);
  lensMesh.position.set(WATCH.dateCenterX, WATCH.dateCenterY, 0);
  lensMesh.renderOrder = 8;
  group.add(lensMesh);

  // The magnified image plate: sampled from a narrow-FOV render-target camera
  // that physically frames the date aperture at 2.5× through this lens disc.
  const lensViewMaterial = new THREE.ShaderMaterial({
    name: 'Cyclops_RenderTarget_Magnifier',
    uniforms: {
      uDate: { value: null as THREE.Texture | null },
      uOpacity: { value: 0 },
      uAspect: { value: 1 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision highp float;
      uniform sampler2D uDate;
      uniform float uOpacity;
      uniform float uAspect;
      varying vec2 vUv;
      void main() {
        if (uOpacity < 0.001) discard;
        vec2 d = vUv - 0.5;
        float r2 = dot(d, d);
        // Gentle barrel + edge distortion, typical of a high-domed Cyclops.
        // r2 runs 0..0.25 across the inscribed circle's UV square.
        vec2 duv = 0.5 + d * (1.0 - 0.8 * r2 + 1.15 * r2 * r2);
        vec3 col = texture2D(uDate, duv).rgb;
        // Faint chromatic fringe near the rim and a cool sapphire edge.
        float edge = smoothstep(0.145, 0.247, r2);
        float rr = texture2D(uDate, duv + d * 0.05 * edge).r;
        float bb = texture2D(uDate, duv - d * 0.05 * edge).b;
        col.r = mix(col.r, rr, 0.35 * edge);
        col.b = mix(col.b, bb, 0.45 * edge);
        col = mix(col, vec3(0.66, 0.86, 1.0), edge * 0.12);
        // A crisp cool rim highlight completes the dome's optical edge.
        float rim = smoothstep(0.205, 0.244, r2);
        col += vec3(0.62, 0.84, 1.0) * rim * 0.5;
        // The RT contains scene-linear light; match the main framebuffer
        // pipeline exactly (ACES tone map + sRGB transfer).
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
    transparent: true,
    depthWrite: false,
    toneMapped: true,
    side: THREE.FrontSide,
  });
  const lensView = new THREE.Mesh(new THREE.CircleGeometry(lr * 0.982, 72), lensViewMaterial);
  lensView.name = 'Cyclops_Magnified_View';
  // The magnified image is seated at the aperture plane rather than on the
  // raised sapphire, so it stays perfectly registered with the date opening
  // from oblique viewing angles; the domed glass above supplies the highlights.
  lensView.position.set(WATCH.dateCenterX, WATCH.dateCenterY, 0.00494);
  lensView.renderOrder = 4;
  lensView.visible = true;
  group.add(lensView);

  const crystalAnchor = new THREE.Object3D();
  crystalAnchor.name = 'anchor-crystal';
  crystalAnchor.position.set(-0.0128, 0.0065, 0.0018);
  group.add(crystalAnchor);

  return { group, crystalMesh, lensMesh, lensView, lensViewMaterial, crystalAnchor };
}

/* ------------------------------------------------------------------ */
/* Date wheel atlas                                                    */
/* ------------------------------------------------------------------ */

export interface DateWheelBuild {
  rotating: THREE.Group;
  mesh: THREE.Mesh;
  backing: THREE.Mesh;
  atlas: THREE.Texture;
}

export function createDateWheel(materials: WatchMaterials): DateWheelBuild {
  const rotating = new THREE.Group();
  rotating.name = 'DateDisc';
  const atlas = makeDateAtlasTexture();
  const tex = atlas.texture;
  const dateMat = new THREE.MeshStandardMaterial({
    name: 'Date_Disc_31_Days',
    map: tex,
    color: 0xffffff,
    roughness: 0.6,
    metalness: 0,
  });
  materials.all.push(dateMat);

  const r = WATCH.dateCenterX;
  const cellHalfRadial = 0.00132;
  const cellHalfAngle = (TAU / 31) * 0.485;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const normals: number[] = [];
  const step = TAU / 31;

  for (let day = 1; day <= 31; day++) {
    const idx = day - 1;
    const col = idx % atlas.cols;
    const row = Math.floor(idx / atlas.cols);
    const pad = 0.012;
    const u0 = (col + pad) / atlas.cols;
    const u1 = (col + 1 - pad) / atlas.cols;
    // Canvas texture rows are top-down; flip V for WebGL.
    const vTop = 1 - (row + pad) / atlas.rows;
    const vBottom = 1 - (row + 1 - pad) / atlas.rows;

    const phi = (day - 1) * step;
    // Sector-shaped cell: radial direction = texture horizontal (u), tangential
    // CCW direction = texture vertical (v). Once the whole wheel rotates by -phi
    // the numeral sits upright at 3 o'clock and adjacent dates never overlap.
    const pt = (ur: number, vt: number): [number, number] => {
      const rad = r + (ur - 0.5) * 2 * cellHalfRadial;
      const ang = phi + (vt - 0.5) * 2 * cellHalfAngle;
      return [Math.cos(ang) * rad, Math.sin(ang) * rad];
    };
    let baseIndex = positions.length / 3;
    const corners: [number, number][] = [pt(0, 0), pt(1, 0), pt(1, 1), pt(0, 1)];
    corners.forEach(([x, y]) => {
      positions.push(x, y, 0);
      normals.push(0, 0, 1);
    });
    uvs.push(u0, vBottom, u1, vBottom, u1, vTop, u0, vTop);
    indices.push(baseIndex, baseIndex + 1, baseIndex + 2, baseIndex, baseIndex + 2, baseIndex + 3);
  }
  const dateGeo = new THREE.BufferGeometry();
  dateGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  dateGeo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  dateGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  dateGeo.setIndex(indices);

  const wheelMesh = mesh(dateGeo, dateMat, 'DateWheel_Printed_Cells', false, false);
  wheelMesh.position.z = 0.0;
  rotating.add(wheelMesh);

  // Dark skeleton backing ring; the date cells are opaque plates over it.
  const backingGeo = annulus(0.0090, 0.01295, 96);
  // Ivory carrier behind the individually printed cells: any gap around a date
  // stays paper-white inside the Cyclops instead of showing a dark ring.
  const backing = mesh(backingGeo, materials.datePaper, 'DateWheel_Backing', false, false);
  backing.position.z = -0.00018;
  rotating.add(backing);

  return { rotating, mesh: wheelMesh, backing, atlas: tex };
}

export function createDateRetainingRing(materials: WatchMaterials) {
  const group = new THREE.Group();
  group.name = 'DateRetainingRing';
  const ring = mesh(
    new THREE.TorusGeometry(0.01335, 0.00024, 10, 128),
    materials.steelPolished,
    'Dial_Retaining_Ring',
  );
  ring.position.z = 0.00452;
  group.add(ring);
  return group;
}
