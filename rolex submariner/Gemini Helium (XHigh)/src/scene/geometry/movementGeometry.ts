import * as THREE from 'three';
import { WATCH_DIM } from '../constants';
import type { WatchMaterialBundle } from '../materials/watchMaterials';

export interface MovementAssembly {
  mainplateGroup: THREE.Group;
  calendarGroup: THREE.Group;
  barrelGroup: THREE.Group;
  gearTrainGroup: THREE.Group;
  gearWheels: THREE.Object3D[];
  balanceGroup: THREE.Group;
  balanceWheel: THREE.Object3D;
  escapementGroup: THREE.Group;
  escapeWheel: THREE.Object3D;
  bridgesGroup: THREE.Group;
  rotorGroup: THREE.Group;
  dispose: () => void;
}

/** Create a clean involute-inspired spoked horological gear mesh */
function buildGearGeometry(
  outerR: number,
  toothDepth: number,
  teeth: number,
  thickness: number,
  innerHoleR: number,
  spokeCount = 5
): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  const baseR = outerR - toothDepth;
  for (let i = 0; i < teeth; i++) {
    const a0 = (i / teeth) * Math.PI * 2;
    const step = (Math.PI * 2) / teeth;
    const a1 = a0 + step * 0.2;
    const a2 = a0 + step * 0.34;
    const a3 = a0 + step * 0.62;
    const a4 = a0 + step * 0.76;
    if (i === 0) shape.moveTo(Math.cos(a0) * baseR, Math.sin(a0) * baseR);
    else shape.lineTo(Math.cos(a0) * baseR, Math.sin(a0) * baseR);
    shape.lineTo(Math.cos(a1) * baseR, Math.sin(a1) * baseR);
    shape.lineTo(Math.cos(a2) * outerR, Math.sin(a2) * outerR);
    shape.lineTo(Math.cos(a3) * outerR, Math.sin(a3) * outerR);
    shape.lineTo(Math.cos(a4) * baseR, Math.sin(a4) * baseR);
  }
  shape.closePath();

  // Sector cutouts between spokes for authentic open gear aesthetics
  if (spokeCount > 0 && baseR - innerHoleR > 0.0014) {
    const r0 = innerHoleR + 0.0005;
    const r1 = baseR - 0.00065;
    const secStep = (Math.PI * 2) / spokeCount;
    for (let s = 0; s < spokeCount; s++) {
      const sa0 = s * secStep + secStep * 0.14;
      const sa1 = (s + 1) * secStep - secStep * 0.14;
      const hole = new THREE.Path();
      const segs = 10;
      for (let j = 0; j <= segs; j++) {
        const a = sa0 + ((sa1 - sa0) * j) / segs;
        if (j === 0) hole.moveTo(Math.cos(a) * r1, Math.sin(a) * r1);
        else hole.lineTo(Math.cos(a) * r1, Math.sin(a) * r1);
      }
      for (let j = segs; j >= 0; j--) {
        const a = sa0 + ((sa1 - sa0) * j) / segs;
        hole.lineTo(Math.cos(a) * r0, Math.sin(a) * r0);
      }
      hole.closePath();
      shape.holes.push(hole);
    }
  } else if (innerHoleR > 0) {
    const hole = new THREE.Path();
    hole.absarc(0, 0, innerHoleR, 0, Math.PI * 2, true);
    shape.holes.push(hole);
  }

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: false,
    curveSegments: 8,
  });
  geo.translate(0, 0, -thickness * 0.5);
  return geo;
}

/**
 * Representative Rolex Calibre 3235 automatic mechanical movement.
 * Note: Approximated horological visualization — NOT certified manufacturer CAD.
 * Zero batteries, zero circuit boards, pure mechanical architecture.
 */
export function buildMovementAssembly(mats: WatchMaterialBundle): MovementAssembly {
  const disposables: THREE.BufferGeometry[] = [];
  const track = <T extends THREE.BufferGeometry>(g: T): T => {
    disposables.push(g);
    return g;
  };

  const R = WATCH_DIM.movementRadius;

  // 1. Circular-grained rhodium mainplate (`mainplate`)
  const mainplateGroup = new THREE.Group();
  mainplateGroup.name = 'mainplate';

  const mpGeo = track(new THREE.CylinderGeometry(R, R, 0.0014, 72));
  mpGeo.rotateX(Math.PI / 2);
  const mpMesh = new THREE.Mesh(mpGeo, mats.mainplatePerlage);
  mpMesh.position.z = WATCH_DIM.mainplateZ;
  mpMesh.castShadow = true;
  mpMesh.receiveShadow = true;
  mainplateGroup.add(mpMesh);

  // Outer retaining movement spacer ring
  const spacerGeo = track(new THREE.TorusGeometry(R + 0.00025, 0.00045, 12, 72));
  const spacer = new THREE.Mesh(spacerGeo, mats.steelPolished);
  spacer.position.z = WATCH_DIM.mainplateZ - 0.00015;
  mainplateGroup.add(spacer);

  // Tiny center pinion post emerging forward toward hands stack
  const pinionGeo = track(new THREE.CylinderGeometry(0.00072, 0.00095, 0.0046, 24));
  pinionGeo.rotateX(Math.PI / 2);
  const pinion = new THREE.Mesh(pinionGeo, mats.steelPolished);
  pinion.position.z = 0.0014;
  mainplateGroup.add(pinion);

  // Blued screws & ruby bearings seated on front perimeter of mainplate
  const screwGeo = track(new THREE.CylinderGeometry(0.00048, 0.00048, 0.00032, 16));
  screwGeo.rotateX(Math.PI / 2);
  const jewelGeo = track(new THREE.CylinderGeometry(0.00056, 0.00056, 0.00036, 18));
  jewelGeo.rotateX(Math.PI / 2);

  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.25;
    const sc = new THREE.Mesh(screwGeo, mats.bluedScrew);
    sc.position.set(Math.cos(a) * 0.0118, Math.sin(a) * 0.0118, WATCH_DIM.mainplateZ + 0.00072);
    mainplateGroup.add(sc);
  }

  // 2. Calendar mechanism layer (`calendar`) — sits between mainplate and dateDisc
  const calendarGroup = new THREE.Group();
  calendarGroup.name = 'calendar';

  const calShape = new THREE.Shape();
  calShape.absarc(0, 0, R * 0.96, 0, Math.PI * 2, false);
  const calHole = new THREE.Path();
  calHole.absarc(0, 0, 0.0055, 0, Math.PI * 2, true);
  calShape.holes.push(calHole);
  // Decorative engineering apertures revealing underlying gears
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.6;
    const h = new THREE.Path();
    h.absarc(Math.cos(a) * 0.0092, Math.sin(a) * 0.0092, 0.0020, 0, Math.PI * 2, true);
    calShape.holes.push(h);
  }
  const calGeo = track(new THREE.ExtrudeGeometry(calShape, { depth: 0.00048, bevelEnabled: false, curveSegments: 48 }));
  calGeo.translate(0, 0, WATCH_DIM.calendarZ - 0.00024);
  const calMesh = new THREE.Mesh(calGeo, mats.mainplatePerlage);
  calendarGroup.add(calMesh);

  // Brass date-driving wheel & jumper lever visible on front explosion
  const dateDriveGeo = track(buildGearGeometry(0.0038, 0.00034, 31, 0.00036, 0.0012, 4));
  const dateDrive = new THREE.Mesh(dateDriveGeo, mats.brassGear);
  dateDrive.position.set(0.0038, -0.0018, WATCH_DIM.calendarZ + 0.0002);
  calendarGroup.add(dateDrive);

  const calWheel2Geo = track(buildGearGeometry(0.0024, 0.00026, 20, 0.00032, 0.0006, 0));
  const calWheel2 = new THREE.Mesh(calWheel2Geo, mats.nickelEscapement);
  calWheel2.position.set(0.0076, 0.0028, WATCH_DIM.calendarZ + 0.0002);
  calendarGroup.add(calWheel2);

  // 3. Mainspring barrel (`barrel`)
  const barrelGroup = new THREE.Group();
  barrelGroup.name = 'barrel';

  const barrelDrumGeo = track(new THREE.CylinderGeometry(0.0054, 0.0054, 0.0013, 48));
  barrelDrumGeo.rotateX(Math.PI / 2);
  const barrelDrum = new THREE.Mesh(barrelDrumGeo, mats.rotorBrush);
  barrelDrum.position.set(-0.0054, 0.0045, WATCH_DIM.barrelZ);
  barrelGroup.add(barrelDrum);

  const ratchetGeo = track(buildGearGeometry(0.0058, 0.00036, 48, 0.00036, 0.0015, 0));
  const ratchet = new THREE.Mesh(ratchetGeo, mats.brassGear);
  ratchet.position.set(-0.0054, 0.0045, WATCH_DIM.barrelZ - 0.00065);
  barrelGroup.add(ratchet);

  const barrelCapGeo = track(new THREE.CylinderGeometry(0.0012, 0.0012, 0.0006, 24));
  barrelCapGeo.rotateX(Math.PI / 2);
  const barrelCap = new THREE.Mesh(barrelCapGeo, mats.bluedScrew);
  barrelCap.position.set(-0.0054, 0.0045, WATCH_DIM.barrelZ - 0.00072);
  barrelGroup.add(barrelCap);

  // 4. Multi-wheel involute-style gear train (`gearTrain`)
  const gearTrainGroup = new THREE.Group();
  gearTrainGroup.name = 'gearTrain';
  const gearWheels: THREE.Object3D[] = [];

  const gearSpecs: Array<{ x: number; y: number; r: number; t: number; z: number; mat: THREE.Material; spokes: number }> = [
    { x: 0.0, y: 0.0, r: 0.0042, t: 36, z: WATCH_DIM.gearTrainZ, mat: mats.brassGear, spokes: 5 },
    { x: -0.0046, y: -0.0052, r: 0.0033, t: 30, z: WATCH_DIM.gearTrainZ - 0.0002, mat: mats.brassGear, spokes: 5 },
    { x: 0.0048, y: 0.0042, r: 0.0034, t: 28, z: WATCH_DIM.gearTrainZ - 0.0001, mat: mats.nickelEscapement, spokes: 4 },
    { x: 0.0086, y: 0.0008, r: 0.0024, t: 22, z: WATCH_DIM.gearTrainZ - 0.0002, mat: mats.brassGear, spokes: 4 },
    { x: 0.0004, y: -0.0074, r: 0.0022, t: 20, z: WATCH_DIM.gearTrainZ - 0.00025, mat: mats.brassGear, spokes: 4 },
  ];

  for (const spec of gearSpecs) {
    const gGeo = track(buildGearGeometry(spec.r, 0.00032, spec.t, 0.00034, spec.r * 0.2, spec.spokes));
    const mesh = new THREE.Mesh(gGeo, spec.mat);
    mesh.position.set(spec.x, spec.y, spec.z);
    gearTrainGroup.add(mesh);
    gearWheels.push(mesh);

    const jewel = new THREE.Mesh(jewelGeo, mats.rubyJewel);
    jewel.scale.setScalar(0.65);
    jewel.position.set(spec.x, spec.y, spec.z - 0.0002);
    gearTrainGroup.add(jewel);
  }

  // 5. Chronergy-inspired escapement (`escapement`)
  const escapementGroup = new THREE.Group();
  escapementGroup.name = 'escapement';
  const escapeWheelGeo = track(buildGearGeometry(0.0023, 0.00048, 15, 0.00028, 0.0006, 3));
  const escapeWheel = new THREE.Mesh(escapeWheelGeo, mats.nickelEscapement);
  escapeWheel.position.set(0.0068, -0.0038, WATCH_DIM.escapementZ);
  escapementGroup.add(escapeWheel);

  // Pallet fork
  const forkGeo = track(new THREE.BoxGeometry(0.0030, 0.00032, 0.00022));
  const fork = new THREE.Mesh(forkGeo, mats.steelPolished);
  fork.position.set(0.0052, -0.0052, WATCH_DIM.escapementZ);
  fork.rotation.z = -0.65;
  escapementGroup.add(fork);

  const forkJewel = new THREE.Mesh(jewelGeo, mats.rubyJewel);
  forkJewel.scale.setScalar(0.48);
  forkJewel.position.set(0.0056, -0.0049, WATCH_DIM.escapementZ - 0.00014);
  escapementGroup.add(forkJewel);

  // 6. Free-sprung balance wheel + coiled blue Parachrom hairspring (`balance`)
  const balanceGroup = new THREE.Group();
  balanceGroup.name = 'balance';
  const balanceWheel = new THREE.Group();
  balanceWheel.position.set(0.0042, -0.0068, WATCH_DIM.balanceZ);

  const bwRimGeo = track(new THREE.TorusGeometry(0.0042, 0.00036, 12, 48));
  balanceWheel.add(new THREE.Mesh(bwRimGeo, mats.goldPolished));

  // Crossbar arms
  const armGeo = track(new THREE.BoxGeometry(0.0082, 0.00046, 0.00024));
  balanceWheel.add(new THREE.Mesh(armGeo, mats.goldPolished));

  // Microstella regulating inertia weights along inner rim
  const weightGeo = track(new THREE.CylinderGeometry(0.00032, 0.00032, 0.00028, 12));
  weightGeo.rotateX(Math.PI / 2);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const wt = new THREE.Mesh(weightGeo, mats.goldBrushed);
    wt.position.set(Math.cos(a) * 0.00368, Math.sin(a) * 0.00368, 0);
    balanceWheel.add(wt);
  }

  // Coiled blue Parachrom spiral hairspring!
  const spiralPts: THREE.Vector3[] = [];
  const turns = 5.5;
  for (let i = 0; i <= 140; i++) {
    const t = i / 140;
    const a = t * turns * Math.PI * 2;
    const sr = 0.00055 + t * 0.00235;
    spiralPts.push(new THREE.Vector3(Math.cos(a) * sr, Math.sin(a) * sr, -0.00018));
  }
  const spiralCurve = new THREE.CatmullRomCurve3(spiralPts);
  const spiralGeo = track(new THREE.TubeGeometry(spiralCurve, 140, 0.00007, 6, false));
  balanceWheel.add(new THREE.Mesh(spiralGeo, mats.hairspringBlue));

  const shockJewel = new THREE.Mesh(jewelGeo, mats.rubyJewel);
  shockJewel.scale.setScalar(0.85);
  shockJewel.position.z = -0.00035;
  balanceWheel.add(shockJewel);

  balanceGroup.add(balanceWheel);

  // 7. Geneva-striped rhodium bridges (`bridges`) — rear architectural view showcase!
  const bridgesGroup = new THREE.Group();
  bridgesGroup.name = 'bridges';

  const makeBridge = (pts: Array<[number, number]>, z: number, thickness: number): THREE.Mesh => {
    const s = new THREE.Shape();
    pts.forEach(([x, y], idx) => (idx === 0 ? s.moveTo(x, y) : s.lineTo(x, y)));
    s.closePath();
    const g = track(
      new THREE.ExtrudeGeometry(s, {
        depth: thickness,
        bevelEnabled: true,
        bevelSize: 0.00016,
        bevelThickness: 0.00014,
        bevelSegments: 2,
      })
    );
    g.translate(0, 0, z - thickness * 0.5);
    return new THREE.Mesh(g, mats.bridgesGeneva);
  };

  // Large barrel/train main bridge
  bridgesGroup.add(
    makeBridge(
      [
        [-0.0128, 0.003],
        [-0.009, 0.0102],
        [0.001, 0.0128],
        [0.0092, 0.0096],
        [0.0112, 0.0015],
        [0.004, 0.0012],
        [-0.0035, -0.0002],
        [-0.0122, -0.0012],
      ],
      WATCH_DIM.bridgesZ,
      0.00072
    )
  );

  // Transverse balance bridge (signature Rolex twin-pillar style!)
  bridgesGroup.add(
    makeBridge(
      [
        [-0.0015, -0.0085],
        [0.0098, -0.0085],
        [0.0104, -0.0052],
        [-0.0015, -0.0052],
      ],
      WATCH_DIM.bridgesZ - 0.00045,
      0.00058
    )
  );

  // Ruby jewels & blued screws mounted cleanly on rear bridge surface
  const bridgeJewels: Array<[number, number]> = [
    [-0.0054, 0.0045],
    [0.0, 0.0028],
    [0.0048, 0.0042],
    [0.0042, -0.0068],
  ];
  for (const [jx, jy] of bridgeJewels) {
    const j = new THREE.Mesh(jewelGeo, mats.rubyJewel);
    j.position.set(jx, jy, WATCH_DIM.bridgesZ - 0.00046);
    bridgesGroup.add(j);

    const goldChatonGeo = track(new THREE.TorusGeometry(0.00068, 0.00012, 10, 20));
    const ch = new THREE.Mesh(goldChatonGeo, mats.goldPolished);
    ch.position.set(jx, jy, WATCH_DIM.bridgesZ - 0.00056);
    bridgesGroup.add(ch);
  }

  const bridgeScrews: Array<[number, number]> = [
    [-0.0095, 0.007],
    [0.0075, 0.0072],
    [0.0085, 0.0024],
    [-0.0004, -0.0068],
    [0.0088, -0.0068],
  ];
  for (const [sx, sy] of bridgeScrews) {
    const sc = new THREE.Mesh(screwGeo, mats.bluedScrew);
    sc.position.set(sx, sy, WATCH_DIM.bridgesZ - 0.00052);
    bridgesGroup.add(sc);
  }

  // 8. Perpetual skeletonized automatic winding rotor (`rotor`)
  const rotorGroup = new THREE.Group();
  rotorGroup.name = 'rotor';
  rotorGroup.position.z = WATCH_DIM.rotorZ;

  // Heavy semicircular outer tungsten/rhodium rim
  const rotorShape = new THREE.Shape();
  rotorShape.absarc(0, 0, R * 0.96, Math.PI, Math.PI * 2, false);
  rotorShape.lineTo(R * 0.96, -0.0008);
  rotorShape.lineTo(0.0036, -0.0008);
  rotorShape.absarc(0, 0, 0.0036, 0, Math.PI, true);
  rotorShape.lineTo(-R * 0.96, -0.0008);
  rotorShape.closePath();

  // Skeletonized weight-reduction cutaway arc
  const cutHole = new THREE.Path();
  cutHole.absarc(0, 0, 0.0094, Math.PI + 0.35, Math.PI * 2 - 0.35, false);
  cutHole.absarc(0, 0, 0.0056, Math.PI * 2 - 0.35, Math.PI + 0.35, true);
  cutHole.closePath();
  rotorShape.holes.push(cutHole);

  const rotorGeo = track(
    new THREE.ExtrudeGeometry(rotorShape, {
      depth: 0.00082,
      bevelEnabled: true,
      bevelThickness: 0.00014,
      bevelSize: 0.00012,
      bevelSegments: 2,
      curveSegments: 48,
    })
  );
  rotorGeo.translate(0, 0, -0.00041);
  const rotorMesh = new THREE.Mesh(rotorGeo, mats.rotorBrush);
  rotorMesh.castShadow = true;
  rotorGroup.add(rotorMesh);

  // Heavy weighted gold rim lip on outer semicircular edge
  const weightArcGeo = track(new THREE.TorusGeometry(R * 0.935, 0.00045, 10, 48, Math.PI));
  weightArcGeo.rotateZ(Math.PI);
  const weightArc = new THREE.Mesh(weightArcGeo, mats.goldPolished);
  weightArc.position.z = -0.00032;
  rotorGroup.add(weightArc);

  // Central ball-bearing rotor hub (7 tiny steel balls inside race!)
  const hubRingGeo = track(new THREE.CylinderGeometry(0.0028, 0.0028, 0.0009, 32));
  hubRingGeo.rotateX(Math.PI / 2);
  rotorGroup.add(new THREE.Mesh(hubRingGeo, mats.steelPolished));

  const ballGeo = track(new THREE.SphereGeometry(0.00038, 10, 8));
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    const ball = new THREE.Mesh(ballGeo, mats.steelPolished);
    ball.position.set(Math.cos(a) * 0.00175, Math.sin(a) * 0.00175, -0.00046);
    rotorGroup.add(ball);
  }

  // Embossed tiny gold coronet on rotor face
  const rCapGeo = track(new THREE.CylinderGeometry(0.0009, 0.0009, 0.00095, 20));
  rCapGeo.rotateX(Math.PI / 2);
  rotorGroup.add(new THREE.Mesh(rCapGeo, mats.goldPolished));

  return {
    mainplateGroup,
    calendarGroup,
    barrelGroup,
    gearTrainGroup,
    gearWheels,
    balanceGroup,
    balanceWheel,
    escapementGroup,
    escapeWheel,
    bridgesGroup,
    rotorGroup,
    dispose: () => disposables.forEach((g) => g.dispose()),
  };
}
