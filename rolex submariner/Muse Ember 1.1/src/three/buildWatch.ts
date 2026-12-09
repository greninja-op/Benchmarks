import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { getWatchMaterials } from './materials';

/**
 * Procedural, parametric build of the Submariner Date 126613LB (PDF p.15).
 * Units are meters (case diameter 0.041). Local frame:
 *   +Z = dial front, +Y = 12 o'clock, +X = crown (3 o'clock).
 * Every contract node (PDF p.16) is a named Object3D with a cached assembled
 * transform and an exploded offset consumed by the scene timeline.
 */

const DIAL_Z = 0.0056;
const DATE_DISC_Z = 0.00505;
const RETAIN_Z = 0.00485;
const HOUR_Z = 0.00635;
const MIN_Z = 0.0070;
const SEC_Z = 0.00765;
const MARKER_R = 0.0109;
const DATE_X = 0.0108;

export interface ExplodeItem {
  node: THREE.Object3D;
  base: THREE.Vector3;
  offset: THREE.Vector3;
  amount: 'front' | 'rear' | 'crown';
}

export interface TransformEntry {
  node: string;
  assembledPosition: [number, number, number];
  assembledRotationDeg: [number, number, number];
  animationAxis: string;
  explodedOffset: [number, number, number];
}

export interface BuiltWatch {
  root: THREE.Group;
  nodes: Record<string, THREE.Object3D>;
  bezel: THREE.Group;
  hourHand: THREE.Group;
  minuteHand: THREE.Group;
  secondsHand: THREE.Group;
  dateDisc: THREE.Group;
  crownAssembly: THREE.Group;
  barrel: THREE.Group;
  gears: { obj: THREE.Object3D; ratio: number }[];
  balance: THREE.Group;
  hairspring: THREE.Object3D;
  pallet: THREE.Group;
  rotor: THREE.Group;
  escapeWheel: THREE.Object3D;
  explodeItems: ExplodeItem[];
  manifest: TransformEntry[];
}

// ---------------------------------------------------------------- helpers

function latheZ(points: [number, number][], segments = 128): THREE.BufferGeometry {
  const pts = points.map(([r, z]) => new THREE.Vector2(Math.max(r, 0.00001), z));
  const geo = new THREE.LatheGeometry(pts, segments);
  geo.rotateX(Math.PI / 2); // lathe axis +Y -> +Z
  return geo;
}

/** Coin-edge / knurl fluting: radial sine modulation in the XY plane. */
function flute(geo: THREE.BufferGeometry, teeth: number, depth: number, minR = 0) {
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const r = Math.hypot(x, y);
    if (r > minR && r > 1e-7) {
      const a = Math.atan2(y, x);
      const s = 1 + (depth / r) * Math.sin(teeth * a);
      pos.setX(i, x * s);
      pos.setY(i, y * s);
    }
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

function extrude(shape: THREE.Shape, depth: number, bevel = 0.00012): THREE.BufferGeometry {
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 1,
    curveSegments: 10,
  });
  geo.translate(0, 0, -depth / 2);
  return geo;
}

/** Toothed gear outline (optionally pointed escape-wheel teeth). */
export function gearGeometry(
  teeth: number,
  rTip: number,
  depth: number,
  pointed = false,
): THREE.BufferGeometry {
  const rRoot = rTip * (pointed ? 0.78 : 0.88);
  const shape = new THREE.Shape();
  const step = (Math.PI * 2) / teeth;
  let first = true;
  for (let i = 0; i < teeth; i++) {
    const a = i * step;
    const pts: [number, number][] = pointed
      ? [
          [rRoot, a],
          [rTip, a + step * 0.42],
          [rRoot, a + step * 0.62],
        ]
      : [
          [rRoot, a],
          [rRoot, a + step * 0.28],
          [rTip, a + step * 0.38],
          [rTip, a + step * 0.38 + step * 0.24],
          [rRoot, a + step * 0.72],
        ];
    for (const [r, ang] of pts) {
      const x = Math.cos(ang) * r;
      const y = Math.sin(ang) * r;
      if (first) {
        shape.moveTo(x, y);
        first = false;
      } else {
        shape.lineTo(x, y);
      }
    }
  }
  shape.closePath();
  const hole = new THREE.Path();
  hole.absarc(0, 0, rTip * 0.16, 0, Math.PI * 2, true);
  shape.holes.push(hole);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: false,
    curveSegments: 4,
  });
  geo.translate(0, 0, -depth / 2);
  return geo;
}

function capsuleShape(length: number, width: number): THREE.Shape {
  const s = new THREE.Shape();
  const hl = length / 2;
  const hw = width / 2;
  s.moveTo(-hl + hw, -hw);
  s.lineTo(hl - hw, -hw);
  s.absarc(hl - hw, 0, hw, -Math.PI / 2, Math.PI / 2, false);
  s.lineTo(-hl + hw, hw);
  s.absarc(-hl + hw, 0, hw, Math.PI / 2, Math.PI * 1.5, false);
  s.closePath();
  return s;
}

function mesh(
  geo: THREE.BufferGeometry,
  mat: THREE.Material | THREE.Material[],
  name: string,
  parent: THREE.Object3D,
  x = 0,
  y = 0,
  z = 0,
): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.name = name;
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

function group(name: string, parent: THREE.Object3D, x = 0, y = 0, z = 0): THREE.Group {
  const g = new THREE.Group();
  g.name = name;
  g.position.set(x, y, z);
  parent.add(g);
  return g;
}

// ---------------------------------------------------------------- build

export function buildWatch(): BuiltWatch {
  const M = getWatchMaterials();
  const nodes: Record<string, THREE.Object3D> = {};
  const explodeItems: ExplodeItem[] = [];
  const manifest: TransformEntry[] = [];
  const reg = <T extends THREE.Object3D>(o: T): T => {
    nodes[o.name] = o;
    manifest.push({
      node: o.name,
      assembledPosition: o.position.toArray() as [number, number, number],
      assembledRotationDeg: [
        THREE.MathUtils.radToDeg(o.rotation.x),
        THREE.MathUtils.radToDeg(o.rotation.y),
        THREE.MathUtils.radToDeg(o.rotation.z),
      ],
      animationAxis: '',
      explodedOffset: [0, 0, 0],
    });
    return o;
  };
  const explode = (node: THREE.Object3D, offset: THREE.Vector3, amount: ExplodeItem['amount'], axis = 'Z') => {
    explodeItems.push({ node, base: node.position.clone(), offset, amount });
    const entry = manifest.find((e) => e.node === node.name);
    if (entry) {
      entry.explodedOffset = offset.toArray() as [number, number, number];
      entry.animationAxis = axis;
    }
  };
  const shadowed = (o: THREE.Object3D) =>
    o.traverse((c) => {
      if (c instanceof THREE.Mesh) {
        c.castShadow = true;
        c.receiveShadow = true;
      }
    });

  const root = group('watchRoot', new THREE.Group());

  // ---------------------------------------------------------- case assembly
  const caseGroup = reg(group('case', root));
  const caseMat = M.steelBrushed.clone();
  caseMat.side = THREE.DoubleSide;
  const caseGeo = latheZ([
    [0.0148, -0.0062], [0.0185, -0.0063], [0.0198, -0.0056], [0.0204, -0.0042],
    [0.02055, -0.0015], [0.02055, 0.0022], [0.0203, 0.0038], [0.0196, 0.0048],
    [0.0178, 0.0056], [0.0159, 0.0059], [0.0152, 0.0054],
  ]);
  mesh(caseGeo, caseMat, 'caseMiddle', caseGroup);
  // polished top bevel highlight ring
  const bevelRing = mesh(
    new THREE.TorusGeometry(0.01985, 0.00055, 10, 96),
    M.steelPolished, 'caseBevel', caseGroup, 0, 0, 0.00455,
  );
  bevelRing.scale.z = 0.6;
  // inner cavity wall (visible when dial/head are exploded away)
  const cavityMat = M.darkGap.clone();
  cavityMat.side = THREE.BackSide;
  const cavity = mesh(
    new THREE.CylinderGeometry(0.0146, 0.0146, 0.0118, 72, 1, true).rotateX(Math.PI / 2),
    cavityMat, 'caseCavity', caseGroup, 0, 0, -0.0004,
  );
  cavity.castShadow = false;
  // movement spacer ring
  mesh(new THREE.TorusGeometry(0.01405, 0.0008, 10, 72), M.steelBrushed, 'spacerRing', caseGroup, 0, 0, -0.0047);
  // chapter ring (rehaut) inside crystal
  const chapterMat = M.steelPolished.clone();
  chapterMat.side = THREE.BackSide;
  mesh(
    new THREE.CylinderGeometry(0.01505, 0.01505, 0.0022, 96, 1, true).rotateX(Math.PI / 2),
    chapterMat, 'chapterRing', caseGroup, 0, 0, 0.0067,
  ).castShadow = false;

  // lugs (4) + spring bars
  const lugGeo = new RoundedBoxGeometry(0.0056, 0.0072, 0.0042, 3, 0.0013);
  for (const sy of [1, -1]) {
    for (const sx of [1, -1]) {
      const lug = mesh(lugGeo, M.steelBrushed, `lug${sx > 0 ? 'R' : 'L'}${sy > 0 ? 'T' : 'B'}`, caseGroup, sx * 0.0122, sy * 0.0205, -0.0011);
      lug.rotation.x = -sy * 0.42;
    }
    const bar = mesh(
      new THREE.CylinderGeometry(0.0007, 0.0007, 0.019, 12).rotateZ(Math.PI / 2),
      M.steelPolished, `springBar${sy > 0 ? 'T' : 'B'}`, caseGroup, 0, sy * 0.0238, -0.0028,
    );
    bar.castShadow = false;
  }
  // crown guards (2)
  const guardGeo = new RoundedBoxGeometry(0.0042, 0.0026, 0.0038, 3, 0.001);
  for (const s of [1, -1]) {
    const a = (38 * Math.PI) / 180;
    const g = mesh(guardGeo, M.steelBrushed, `crownGuard${s > 0 ? 'T' : 'B'}`, caseGroup, Math.cos(a) * 0.0202, s * Math.sin(a) * 0.0202, 0.0004);
    g.rotation.z = s * a;
  }

  // crown tube (static, on case) + groove rings
  const tubeGroup = reg(group('tube', caseGroup, 0.0214, 0, 0));
  mesh(
    new THREE.CylinderGeometry(0.0027, 0.00285, 0.0044, 32).rotateZ(Math.PI / 2),
    M.steelPolished, 'crownTube', tubeGroup, 0, 0, 0,
  );

  // center pinion stack (hands arbor)
  mesh(new THREE.CylinderGeometry(0.0013, 0.0013, 0.005, 20).rotateX(Math.PI / 2), M.goldSatin, 'pinion', caseGroup, 0, 0, 0.0068);

  // ---------------------------------------------------------- bezel assembly
  const bezel = reg(group('bezelCarrier', root));
  const carrierGeo = flute(
    latheZ([
      [0.0159, 0.0046], [0.0192, 0.0048], [0.0206, 0.0054], [0.02115, 0.0068],
      [0.0212, 0.0080], [0.0207, 0.0090], [0.0199, 0.00935],
    ]),
    60, 0.0003, 0.0204,
  );
  mesh(carrierGeo, M.goldPolished, 'bezelCarrierRing', bezel);

  const insertGroup = reg(group('bezelInsert', bezel));
  const insertGeo = latheZ([
    [0.01595, 0.00755], [0.01595, 0.00835], [0.0172, 0.00895], [0.0185, 0.0093],
    [0.0198, 0.00928], [0.02055, 0.00895], [0.02075, 0.0083], [0.02035, 0.0077],
    [0.0188, 0.0074],
  ]);
  const insertMesh = mesh(insertGeo, M.ceramicBlue, 'cerachromInsert', insertGroup);
  insertMesh.rotation.z = Math.PI / 2; // u-offset: pip gap at 12 (tuned vs capture)
  explode(insertGroup, new THREE.Vector3(0, 0, 0.006), 'front');

  // luminous pip in gold triangle frame at 0
  const pipGroup = reg(group('pip', insertGroup, 0, 0.0191, 0.00905));
  const triShape = new THREE.Shape();
  triShape.moveTo(0, 0.00165);
  triShape.lineTo(0.00155, -0.00115);
  triShape.lineTo(-0.00155, -0.00115);
  triShape.closePath();
  const triHole = new THREE.Path();
  triHole.moveTo(0, 0.00095);
  triHole.lineTo(0.00088, -0.00062);
  triHole.lineTo(-0.00088, -0.00062);
  triHole.closePath();
  triShape.holes.push(triHole);
  const pipFrame = mesh(extrude(triShape, 0.0004, 0.00008), M.goldPolished, 'pipFrame', pipGroup);
  pipFrame.rotation.x = -0.18;
  const pipLume = mesh(new THREE.CircleGeometry(0.00085, 24), M.lume, 'pipLume', pipGroup, 0, -0.0001, 0.00028);
  pipLume.rotation.x = -0.18;
  pipLume.castShadow = false;

  // ---------------------------------------------------------- crystal + cyclops
  const crystalGroup = reg(group('crystal', root));
  const crystalGeo = latheZ([
    [0.0001, 0.00905], [0.008, 0.00908], [0.0135, 0.00902], [0.0152, 0.00875],
    [0.01585, 0.00815], [0.01585, 0.00755], [0.0152, 0.00735], [0.008, 0.00728],
    [0.0001, 0.00726], [0.0001, 0.00905],
  ], 96);
  const crystalMesh = mesh(crystalGeo, M.sapphire, 'sapphireCrystal', crystalGroup);
  crystalMesh.castShadow = false;
  crystalMesh.receiveShadow = false;
  const cyclopsGeo = new THREE.SphereGeometry(0.0075, 48, 24, 0, Math.PI * 2, 0, 0.61);
  cyclopsGeo.rotateX(Math.PI / 2);
  cyclopsGeo.scale(1, 1, 0.55);
  // SphereGeometry origin is the sphere center; shift so the cap rim sits
  // at z=0 (mesh origin = lens center for the refraction shader).
  cyclopsGeo.translate(0, 0, -0.0075 * Math.cos(0.61) * 0.55);
  const cyclopsMesh = mesh(cyclopsGeo, M.cyclops, 'cyclops', crystalGroup, DATE_X, 0, 0.00855);
  reg(cyclopsMesh);
  cyclopsMesh.castShadow = false;
  cyclopsMesh.receiveShadow = false;
  explode(crystalGroup, new THREE.Vector3(0, 0, 0.03), 'front');
  const crystalGasket = mesh(
    new THREE.TorusGeometry(0.01555, 0.0005, 10, 96),
    M.blackRubber, 'crystalGasket', caseGroup, 0, 0, 0.00745,
  );
  crystalGasket.castShadow = false;
  explode(crystalGasket, new THREE.Vector3(0, 0, 0.023), 'front');

  // ---------------------------------------------------------- dial assembly
  const dialGroup = reg(group('dial', root, 0, 0, DIAL_Z));
  const dialShape = new THREE.Shape();
  dialShape.absarc(0, 0, 0.0149, 0, Math.PI * 2, false);
  const aperture = new THREE.Path();
  aperture.absarc(DATE_X, 0, 0.00262, 0, Math.PI * 2, true);
  dialShape.holes.push(aperture);
  const dialGeo = new THREE.ShapeGeometry(dialShape, 48);
  {
    const pos = dialGeo.attributes.position as THREE.BufferAttribute;
    const uv = dialGeo.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      uv.setXY(i, pos.getX(i) / (2 * 0.0149) + 0.5, pos.getY(i) / (2 * 0.0149) + 0.5);
    }
    uv.needsUpdate = true;
  }
  mesh(dialGeo, M.dial, 'sunrayDial', dialGroup).castShadow = false;
  // dial substrate (extruded ring with the SAME aperture hole — must not
  // block the date disc behind the window)
  const blankGeo = new THREE.ExtrudeGeometry(dialShape, {
    depth: 0.00045,
    bevelEnabled: false,
    curveSegments: 48,
  });
  blankGeo.translate(0, 0, -0.0005);
  mesh(blankGeo, M.brass, 'dialBlank', dialGroup).castShadow = false;
  // date aperture polished frame
  const dateFrame = mesh(new THREE.TorusGeometry(0.0028, 0.0003, 10, 48), M.steelPolished, 'dateFrame', dialGroup, DATE_X, 0, 0.00012);
  dateFrame.scale.z = 0.55;

  // applied hour markers (instanced gold frames + lume inserts)
  const circleHours = [1, 2, 4, 5, 7, 8, 10, 11];
  const ringGeo = new THREE.CylinderGeometry(0.00118, 0.00118, 0.00042, 28).rotateX(Math.PI / 2);
  const circleLumeGeo = new THREE.CylinderGeometry(0.00084, 0.00084, 0.0005, 28).rotateX(Math.PI / 2);
  const rings = new THREE.InstancedMesh(ringGeo, M.goldPolished, circleHours.length);
  const circleLumes = new THREE.InstancedMesh(circleLumeGeo, M.lume, circleHours.length);
  rings.name = 'markerRings';
  circleLumes.name = 'markerLumeCircles';
  const tmpM = new THREE.Matrix4();
  const tmpQ = new THREE.Quaternion();
  const tmpS = new THREE.Vector3(1, 1, 1);
  circleHours.forEach((h, i) => {
    const th = (h / 12) * Math.PI * 2;
    const x = Math.sin(th) * MARKER_R;
    const y = Math.cos(th) * MARKER_R;
    tmpM.compose(new THREE.Vector3(x, y, 0.00021), tmpQ, tmpS);
    rings.setMatrixAt(i, tmpM);
    tmpM.compose(new THREE.Vector3(x, y, 0.00027), tmpQ, tmpS);
    circleLumes.setMatrixAt(i, tmpM);
  });
  rings.castShadow = true;
  dialGroup.add(rings, circleLumes);

  // rectangle markers at 6 and 9
  const rectFrameGeo = new RoundedBoxGeometry(0.0033, 0.00145, 0.00042, 2, 0.00018);
  const rectLumeGeo = new RoundedBoxGeometry(0.00268, 0.00088, 0.0005, 2, 0.00012);
  const rectFrames = new THREE.InstancedMesh(rectFrameGeo, M.goldPolished, 2);
  const rectLumes = new THREE.InstancedMesh(rectLumeGeo, M.lume, 2);
  rectFrames.name = 'markerRectFrames';
  rectLumes.name = 'markerLumeRects';
  [6, 9].forEach((h, i) => {
    const th = (h / 12) * Math.PI * 2;
    const x = Math.sin(th) * MARKER_R;
    const y = Math.cos(th) * MARKER_R;
    const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI / 2 - th);
    tmpM.compose(new THREE.Vector3(x, y, 0.00021), q, tmpS);
    rectFrames.setMatrixAt(i, tmpM);
    tmpM.compose(new THREE.Vector3(x, y, 0.00027), q, tmpS);
    rectLumes.setMatrixAt(i, tmpM);
  });
  rectFrames.castShadow = true;
  dialGroup.add(rectFrames, rectLumes);

  // triangle marker at 12 (gold frame + lume inset)
  const triMarkerShape = new THREE.Shape();
  triMarkerShape.moveTo(0, 0.0015);
  triMarkerShape.lineTo(0.00162, -0.0013);
  triMarkerShape.lineTo(-0.00162, -0.0013);
  triMarkerShape.closePath();
  const triMarkerHole = new THREE.Path();
  triMarkerHole.moveTo(0, 0.00082);
  triMarkerHole.lineTo(0.00092, -0.00072);
  triMarkerHole.lineTo(-0.00092, -0.00072);
  triMarkerHole.closePath();
  triMarkerShape.holes.push(triMarkerHole);
  mesh(extrude(triMarkerShape, 0.00042, 0.00008), M.goldPolished, 'markerTriangleFrame', dialGroup, 0, MARKER_R, 0.00021);
  const triLumeShape = new THREE.Shape();
  triLumeShape.moveTo(0, 0.00078);
  triLumeShape.lineTo(0.00086, -0.00068);
  triLumeShape.lineTo(-0.00086, -0.00068);
  triLumeShape.closePath();
  mesh(
    new THREE.ShapeGeometry(triLumeShape, 10),
    M.lume, 'markerLumeTriangle', dialGroup, 0, MARKER_R, 0.00046,
  ).castShadow = false;
  explode(dialGroup, new THREE.Vector3(0, 0, 0.013), 'front');

  // hands retaining ring + date disc + calendar
  const retain = mesh(
    new THREE.TorusGeometry(0.0143, 0.0005, 10, 96),
    M.steelBrushed, 'dialRetainingRing', root, 0, 0, RETAIN_Z,
  );
  explode(retain, new THREE.Vector3(0, 0, 0.0105), 'front');

  const dateGroup = reg(group('dateDisc', root, 0, 0, DATE_DISC_Z));
  const discFace = mesh(new THREE.CircleGeometry(0.0135, 72), M.dateDisc, 'dateWheelFace', dateGroup);
  discFace.castShadow = false;
  mesh(
    new THREE.CylinderGeometry(0.0135, 0.0135, 0.0004, 72).rotateX(Math.PI / 2),
    M.brass, 'dateWheelBlank', dateGroup, 0, 0, -0.00022,
  ).castShadow = false;
  explode(dateGroup, new THREE.Vector3(0, 0, 0.008), 'front', 'Z (index)');

  const calendarGroup = reg(group('calendar', root, 0, 0, 0.00455));
  const jumper = mesh(
    new THREE.TorusGeometry(0.0118, 0.00028, 8, 48, Math.PI * 0.7),
    M.bluedSteel, 'dateJumper', calendarGroup, 0, 0, 0,
  );
  jumper.rotation.z = 0.4;
  jumper.scale.z = 0.5;
  const driveWheel = mesh(gearGeometry(36, 0.0031, 0.0005), M.brass, 'dateDrivingWheel', calendarGroup, 0.0045, -0.0042, -0.0003);
  mesh(new THREE.BoxGeometry(0.0032, 0.0007, 0.0004), M.steelPolished, 'jumperFinger', calendarGroup, DATE_X, -0.0034, -0.0002).rotation.z = -0.5;
  explode(calendarGroup, new THREE.Vector3(0, 0, 0.005), 'front');
  void driveWheel;

  // ---------------------------------------------------------- hands
  const makeHand = (name: string, z: number, build: (g: THREE.Group) => void) => {
    const g = reg(group(name, root, 0, 0, z));
    build(g);
    explode(g, new THREE.Vector3(0, 0, z > SEC_Z - 0.001 ? 0.022 : z > MIN_Z - 0.001 ? 0.0195 : 0.017), 'front', 'Z (rotation)');
    return g;
  };

  const hourHand = makeHand('hourHand', HOUR_Z, (g) => {
    const shaft = new THREE.Shape();
    shaft.moveTo(-0.00088, -0.0022);
    shaft.lineTo(-0.0006, 0.0044);
    shaft.lineTo(0, 0.0052);
    shaft.lineTo(0.0006, 0.0044);
    shaft.lineTo(0.00088, -0.0022);
    shaft.closePath();
    mesh(extrude(shaft, 0.00032, 0.00006), M.goldPolished, 'hourShaft', g);
    mesh(new THREE.TorusGeometry(0.00142, 0.0003, 12, 32), M.goldPolished, 'mercedesRing', g, 0, 0.0061, 0.0001);
    mesh(new THREE.CircleGeometry(0.0013, 28), M.lume, 'mercedesLume', g, 0, 0.0061, 0.00002).castShadow = false;
    for (const a of [Math.PI / 2, Math.PI / 2 + (2 * Math.PI) / 3, Math.PI / 2 + (4 * Math.PI) / 3]) {
      const spoke = mesh(new THREE.BoxGeometry(0.0026, 0.00042, 0.00034), M.goldPolished, 'mercedesSpoke', g, 0, 0.0061, 0.00012);
      spoke.rotation.z = a;
    }
    const strip = mesh(new THREE.BoxGeometry(0.00078, 0.0042, 0.0001), M.lume, 'hourLumeStrip', g, 0, 0.0016, 0.00022);
    strip.castShadow = false;
    mesh(new THREE.CylinderGeometry(0.00085, 0.00085, 0.00034, 24).rotateX(Math.PI / 2), M.goldPolished, 'hourTail', g, 0, -0.0022, 0);
  });

  const minuteHand = makeHand('minuteHand', MIN_Z, (g) => {
    const blade = new THREE.Shape();
    blade.moveTo(-0.00095, -0.0026);
    blade.lineTo(-0.00055, 0.0108);
    blade.lineTo(0, 0.0134);
    blade.lineTo(0.00055, 0.0108);
    blade.lineTo(0.00095, -0.0026);
    blade.closePath();
    mesh(extrude(blade, 0.0003, 0.00006), M.goldPolished, 'minuteBlade', g);
    const inset = new THREE.Shape();
    inset.moveTo(-0.00048, -0.0012);
    inset.lineTo(-0.0003, 0.0102);
    inset.lineTo(0, 0.0122);
    inset.lineTo(0.0003, 0.0102);
    inset.lineTo(0.00048, -0.0012);
    inset.closePath();
    mesh(extrude(inset, 0.00012, 0), M.lume, 'minuteLume', g, 0, 0, 0.00022).castShadow = false;
  });

  const secondsHand = makeHand('secondsHand', SEC_Z, (g) => {
    const shaft = new THREE.Shape();
    shaft.moveTo(-0.00016, -0.0038);
    shaft.lineTo(-0.00016, 0.0143);
    shaft.lineTo(0.00016, 0.0143);
    shaft.lineTo(0.00016, -0.0038);
    shaft.closePath();
    mesh(extrude(shaft, 0.0002, 0.00003), M.goldPolished, 'secondsShaft', g);
    mesh(new THREE.TorusGeometry(0.00102, 0.00022, 10, 28), M.goldPolished, 'lollipopRing', g, 0, 0.0116, 0.00005);
    mesh(new THREE.CircleGeometry(0.00092, 24), M.lume, 'lollipopLume', g, 0, 0.0116, 0.00002).castShadow = false;
    mesh(new THREE.CylinderGeometry(0.00105, 0.00105, 0.00026, 24).rotateX(Math.PI / 2), M.goldPolished, 'counterweight', g, 0, -0.0034, 0);
    mesh(new THREE.CylinderGeometry(0.00095, 0.0011, 0.0005, 24).rotateX(Math.PI / 2), M.goldPolished, 'centerCap', g, 0, 0, 0.00025);
  });

  // ---------------------------------------------------------- movement
  const movementGroup = group('movement', root);
  reg(group('mainplate', movementGroup, 0, 0, -0.0018));
  const mainplate = nodes['mainplate'];
  const mpCyl = mesh(
    new THREE.CylinderGeometry(0.0138, 0.0138, 0.0011, 72).rotateX(Math.PI / 2),
    M.mainplate, 'mainplateBody', mainplate,
  );
  mpCyl.castShadow = false;
  const mpRear = mesh(new THREE.CircleGeometry(0.0138, 72), M.mainplate, 'mainplateRear', mainplate, 0, 0, -0.00056);
  mpRear.rotation.y = Math.PI;
  mpRear.castShadow = false;

  // mainspring barrel (front side of mainplate)
  const barrelGroup = reg(group('barrel', movementGroup, -0.0042, 0.0048, -0.0006));
  const barrelGeo = flute(
    new THREE.CylinderGeometry(0.0053, 0.0053, 0.0013, 96).rotateX(Math.PI / 2),
    84, 0.00016, 0.004,
  );
  mesh(barrelGeo, M.brass, 'barrelDrum', barrelGroup);
  const barrelLid = mesh(new THREE.CircleGeometry(0.0049, 64), M.goldSatin, 'barrelLid', barrelGroup, 0, 0, 0.00066);
  barrelLid.castShadow = false;
  mesh(new THREE.CylinderGeometry(0.0009, 0.0009, 0.0022, 16).rotateX(Math.PI / 2), M.steelPolished, 'barrelArbor', barrelGroup, 0, 0, 0.0004);
  explode(barrelGroup, new THREE.Vector3(0, 0, 0.0018), 'front', 'Z (rotation)');

  // gear train (center, third, fourth on the front of the mainplate)
  const gearTrainGroup = reg(group('gearTrain', movementGroup));
  const gears: BuiltWatch['gears'] = [];
  const gearDefs: [number, number, number, number, number][] = [
    // x, y, z, rTip, ratio
    [0, 0, -0.0004, 0.0046, 1],
    [0.0058, 0.0038, -0.0004, 0.0036, -6],
    [-0.0015, -0.0068, -0.0004, 0.003, 4],
  ];
  gearDefs.forEach(([x, y, z, r, ratio], i) => {
    const g = group(`wheel${i}`, gearTrainGroup, x, y, z);
    mesh(gearGeometry(Math.round(r * 12000), r, 0.0007), i === 0 ? M.brass : M.goldSatin, `wheelMesh${i}`, g);
    mesh(new THREE.CylinderGeometry(0.00055, 0.00055, 0.0018, 12).rotateX(Math.PI / 2), M.steelPolished, `wheelPinion${i}`, g);
    gears.push({ obj: g, ratio });
  });
  explode(gearTrainGroup, new THREE.Vector3(0, 0, 0.003), 'front', 'Z (rotation)');

  // escapement: escape wheel + pallet fork
  const escapementGroup = reg(group('escapement', movementGroup, -0.0038, -0.0042, -0.0012));
  const escapeWheelMesh = mesh(gearGeometry(15, 0.0026, 0.0005, true), M.steelPolished, 'escapeWheel', escapementGroup);
  const palletGroup = reg(group('palletFork', movementGroup, -0.0048, -0.0031, -0.0018));
  const palletShape = new THREE.Shape();
  palletShape.moveTo(0, 0.0026);
  palletShape.lineTo(0.0007, 0.0009);
  palletShape.lineTo(0.0019, 0.0012);
  palletShape.lineTo(0.0016, 0.0002);
  palletShape.lineTo(0.0004, 0.0001);
  palletShape.lineTo(0.0004, -0.0028);
  palletShape.lineTo(-0.0004, -0.0028);
  palletShape.lineTo(-0.0004, 0.0001);
  palletShape.lineTo(-0.0016, 0.0002);
  palletShape.lineTo(-0.0019, 0.0012);
  palletShape.lineTo(-0.0007, 0.0009);
  palletShape.closePath();
  mesh(extrude(palletShape, 0.00045, 0.00005), M.steelPolished, 'palletBody', palletGroup);
  mesh(new THREE.BoxGeometry(0.0006, 0.0009, 0.0005), M.ruby, 'palletJewelL', palletGroup, 0.0012, 0.0006, 0).rotation.z = 0.4;
  mesh(new THREE.BoxGeometry(0.0006, 0.0009, 0.0005), M.ruby, 'palletJewelR', palletGroup, -0.0012, 0.0006, 0).rotation.z = -0.4;
  explode(escapementGroup, new THREE.Vector3(0, 0, 0.0034), 'front', 'Z (rotation)');
  explode(palletGroup, new THREE.Vector3(0, 0, 0.0034), 'front', 'Z (rock)');

  // bridges (rear side): two train/barrel plates + balance cock
  const bridgesGroup = reg(group('bridges', movementGroup));
  const bridgeDefs: [number, number, number, number, number][] = [
    // fromX, fromY, toX, toY, width  (capsule fingers on the rear plate)
    [-0.0115, 0.0075, -0.0042, 0.0048, 0.0042], // barrel bridge
    [0.0118, 0.0012, 0.0028, 0.0034, 0.0038], // train bridge
    [-0.0122, -0.0078, -0.0058, -0.0052, 0.0023], // balance cock
  ];
  for (const [fx, fy, tx, ty, w] of bridgeDefs) {
    const len = Math.hypot(tx - fx, ty - fy) + w;
    const ang = Math.atan2(ty - fy, tx - fx);
    const b = mesh(
      extrude(capsuleShape(len, w), 0.00085, 0.00018),
      M.bridgeSteel, 'bridgeFinger', bridgesGroup,
      (fx + tx) / 2, (fy + ty) / 2, -0.0033,
    );
    b.rotation.z = ang;
  }
  // rear plate ring base under bridges
  mesh(
    new THREE.CylinderGeometry(0.0132, 0.0132, 0.0005, 72).rotateX(Math.PI / 2),
    M.bridgeSteel, 'bridgeBase', bridgesGroup, 0, 0, -0.0029,
  ).castShadow = false;
  explode(bridgesGroup, new THREE.Vector3(0, 0, -0.009), 'rear');

  // jewels + chatons (instanced, two sets: static mainplate / moving bridges)
  const jewelGeo = new THREE.CylinderGeometry(0.00062, 0.00062, 0.00032, 16).rotateX(Math.PI / 2);
  const chatonGeo = new THREE.TorusGeometry(0.00085, 0.0002, 8, 20);
  const jewelSpots: [number, number][] = [
    [0, 0], [0.0058, 0.0038], [-0.0015, -0.0068], [-0.0042, 0.0048],
    [-0.0038, -0.0042], [-0.0058, -0.0052], [0.0095, -0.0045], [-0.0085, 0.0015],
  ];
  const mkJewels = (parent: THREE.Object3D, z: number, name: string) => {
    const jewels = new THREE.InstancedMesh(jewelGeo, M.ruby, jewelSpots.length);
    const chatons = new THREE.InstancedMesh(chatonGeo, M.goldPolished, jewelSpots.length);
    jewels.name = `${name}Jewels`;
    chatons.name = `${name}Chatons`;
    jewelSpots.forEach(([x, y], i) => {
      tmpM.compose(new THREE.Vector3(x, y, z), tmpQ, tmpS);
      jewels.setMatrixAt(i, tmpM);
      tmpM.compose(new THREE.Vector3(x, y, z + 0.00012), tmpQ, tmpS);
      chatons.setMatrixAt(i, tmpM);
    });
    jewels.castShadow = false;
    parent.add(jewels, chatons);
  };
  mkJewels(movementGroup, -0.00275, 'mainplate');
  mkJewels(bridgesGroup, -0.00385, 'bridge');

  // bridge screws (instanced)
  const screwGeo = new THREE.CylinderGeometry(0.00052, 0.00052, 0.0003, 14).rotateX(Math.PI / 2);
  const screwSpots: [number, number][] = [
    [-0.011, 0.0072], [0.0112, 0.001], [-0.0118, -0.0075], [0.0078, -0.0062],
    [-0.002, 0.0108], [0.0035, -0.0105], [-0.0105, -0.0012], [0.0098, 0.0068],
  ];
  const screws = new THREE.InstancedMesh(screwGeo, M.steelPolished, screwSpots.length);
  screws.name = 'bridgeScrews';
  screwSpots.forEach(([x, y], i) => {
    tmpM.compose(new THREE.Vector3(x, y, -0.00405), tmpQ, tmpS);
    screws.setMatrixAt(i, tmpM);
  });
  bridgesGroup.add(screws);

  // balance + hairspring (rear, oscillates)
  const balanceGroup = reg(group('balance', movementGroup, -0.0058, -0.0052, -0.0035));
  mesh(new THREE.TorusGeometry(0.0033, 0.00048, 12, 56), M.goldSatin, 'balanceRim', balanceGroup);
  const arm1 = mesh(new THREE.BoxGeometry(0.0064, 0.00062, 0.0004), M.goldSatin, 'balanceArmA', balanceGroup);
  arm1.rotation.z = 0.5;
  const arm2 = mesh(new THREE.BoxGeometry(0.0064, 0.00062, 0.0004), M.goldSatin, 'balanceArmB', balanceGroup);
  arm2.rotation.z = 0.5 + Math.PI / 2;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.5;
    mesh(
      new THREE.CylinderGeometry(0.00042, 0.00042, 0.0007, 10).rotateX(Math.PI / 2),
      M.goldPolished, 'timingScrew', balanceGroup,
      Math.cos(a) * 0.0033, Math.sin(a) * 0.0033, 0,
    ).castShadow = false;
  }
  mesh(new THREE.CylinderGeometry(0.00085, 0.00085, 0.0006, 16).rotateX(Math.PI / 2), M.steelPolished, 'roller', balanceGroup, 0, 0, 0.0006);
  mesh(new THREE.CylinderGeometry(0.00016, 0.00016, 0.0008, 8).rotateX(Math.PI / 2), M.ruby, 'impulseJewel', balanceGroup, 0.0011, 0, 0.0006).castShadow = false;
  // hairspring: flat spiral tube (blued Parachrom approximation)
  const spiralPts: THREE.Vector3[] = [];
  const turns = 6;
  for (let i = 0; i <= 220; i++) {
    const t = i / 220;
    const a = t * turns * Math.PI * 2;
    const r = 0.00045 + t * 0.00195;
    spiralPts.push(new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r, 0));
  }
  const hairspringGeo = new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3(spiralPts), 300, 0.00007, 6, false,
  );
  const hairspring = mesh(hairspringGeo, M.bluedSteel, 'hairspring', balanceGroup, 0, 0, 0.00085);
  hairspring.castShadow = false;
  explode(balanceGroup, new THREE.Vector3(0, 0, -0.013), 'rear', 'Z (oscillation)');

  // winding wheels near crown (rear side)
  const windGroup = group('winding', movementGroup, 0.009, -0.0042, -0.0028);
  mesh(gearGeometry(24, 0.0021, 0.0005), M.goldPolished, 'crownWheel', windGroup, 0.0012, 0.0008, 0);
  mesh(gearGeometry(30, 0.0028, 0.00045), M.brass, 'ratchetWheel', windGroup, -0.0016, -0.0006, 0.0001);
  explode(windGroup, new THREE.Vector3(0, 0, -0.0055), 'rear', 'Z (rotation)');

  // perpetual rotor (rear-most movement layer)
  const rotorGroup = reg(group('rotor', movementGroup, 0, 0, -0.0046));
  if (M.rotor.map) {
    M.rotor.map.wrapS = THREE.RepeatWrapping;
    M.rotor.map.repeat.x = -1; // un-mirror text seen from behind
  }
  const rotorGeo = new THREE.CylinderGeometry(0.013, 0.013, 0.0011, 72, 1, false, 0, Math.PI);
  rotorGeo.rotateX(Math.PI / 2);
  rotorGeo.rotateZ(Math.PI / 2); // curved half toward +Y
  const rotorMesh = new THREE.Mesh(rotorGeo, [M.bridgeSteel, M.bridgeSteel, M.rotor]);
  rotorMesh.name = 'rotorPlate';
  rotorMesh.castShadow = true;
  rotorMesh.receiveShadow = true;
  rotorGroup.add(rotorMesh);
  mesh(new THREE.CylinderGeometry(0.0016, 0.0016, 0.0018, 20).rotateX(Math.PI / 2), M.goldPolished, 'rotorBearing', rotorGroup, 0, 0, 0);
  mesh(gearGeometry(18, 0.0018, 0.0004), M.brass, 'reversingWheelA', rotorGroup, 0.0022, 0.0018, -0.0008);
  mesh(gearGeometry(18, 0.0018, 0.0004), M.brass, 'reversingWheelB', rotorGroup, -0.0022, 0.0018, -0.0008);
  explode(rotorGroup, new THREE.Vector3(0, 0, -0.017), 'rear', 'Z (sway)');

  // ---------------------------------------------------------- caseback + gasket
  const casebackGroup = reg(group('caseback', root));
  const casebackGeo = flute(
    latheZ([
      [0.0001, -0.0077], [0.012, -0.0077], [0.0175, -0.0074], [0.0193, -0.0066], [0.0198, -0.0058],
    ]),
    60, 0.00022, 0.018,
  );
  mesh(casebackGeo, M.steelBrushed, 'casebackDisc', casebackGroup);
  mesh(new THREE.CylinderGeometry(0.0135, 0.0135, 0.0004, 64).rotateX(Math.PI / 2), M.darkGap, 'casebackInner', casebackGroup, 0, 0, -0.0056).castShadow = false;
  explode(casebackGroup, new THREE.Vector3(0, 0, -0.024), 'rear');
  const caseGasket = reg(group('caseGasket', root, 0, 0, -0.006));
  mesh(new THREE.TorusGeometry(0.0183, 0.00075, 10, 96), M.blackRubber, 'casebackGasketRing', caseGasket).castShadow = false;
  explode(caseGasket, new THREE.Vector3(0, 0, -0.0175), 'rear');

  // ---------------------------------------------------------- crown assembly
  const crownAssembly = reg(group('crown', root, 0.0208, 0, 0));
  const crownGeo = flute(
    latheZ([
      [0.0012, 0], [0.0029, 0.0004], [0.00335, 0.0012], [0.00345, 0.0026],
      [0.0031, 0.0036], [0.0022, 0.0041], [0.0009, 0.00435],
    ], 96),
    24, 0.00026, 0.0028,
  );
  crownGeo.rotateY(Math.PI / 2); // axis -> +X
  mesh(crownGeo, M.goldPolished, 'crownBody', crownAssembly);
  const capDisc = mesh(new THREE.CircleGeometry(0.00255, 40), M.crownCap, 'crownCapFace', crownAssembly, 0.00438, 0, 0);
  capDisc.rotation.y = Math.PI / 2;
  capDisc.castShadow = false;
  const crownVoid = mesh(new THREE.CircleGeometry(0.0026, 32), M.blackRubber, 'crownHollow', crownAssembly, -0.00005, 0, 0);
  crownVoid.rotation.y = -Math.PI / 2;
  crownVoid.castShadow = false;
  const stemMesh = mesh(
    new THREE.CylinderGeometry(0.00085, 0.00085, 0.014, 16).rotateZ(Math.PI / 2),
    M.steelPolished, 'stem', crownAssembly, -0.007, 0, 0,
  );
  reg(stemMesh);
  const sealsGroup = reg(group('seals', crownAssembly, 0.0007, 0, 0));
  for (const dx of [0, 0.0011, 0.0022]) {
    const seal = mesh(
      new THREE.TorusGeometry(0.00255, 0.00045, 10, 36).rotateY(Math.PI / 2),
      M.blackRubber, 'triplockSeal', sealsGroup, dx, 0, 0,
    );
    seal.castShadow = false;
  }
  explode(crownAssembly, new THREE.Vector3(0.011, 0, 0), 'crown', 'X (screw) + X (rotate)');

  // ---------------------------------------------------------- bracelet
  const braceletGroup = group('bracelet', root);
  const curvePts: THREE.Vector3[] = [
    [0, 0.0238, -0.0015], [0, 0.028, -0.0035], [0, 0.036, -0.009], [0, 0.044, -0.019],
    [0, 0.0495, -0.034], [0, 0.0505, -0.052], [0, 0.044, -0.068], [0, 0.028, -0.079],
    [0, 0.0, -0.0835], [0, -0.028, -0.079], [0, -0.044, -0.068], [0, -0.0505, -0.052],
    [0, -0.0495, -0.034], [0, -0.044, -0.019], [0, -0.036, -0.009], [0, -0.028, -0.0035],
    [0, -0.0238, -0.0015],
  ].map(([x, y, z]) => new THREE.Vector3(x, y, z));
  const curve = new THREE.CatmullRomCurve3(curvePts, false, 'centripetal');
  const rows = 54;
  const centerGeo = new RoundedBoxGeometry(0.0084, 0.0047, 0.0032, 3, 0.001);
  const outerGeo = new RoundedBoxGeometry(0.0045, 0.0047, 0.0031, 3, 0.0009);
  const centers = new THREE.InstancedMesh(centerGeo, M.goldPolished, rows);
  const outers = new THREE.InstancedMesh(outerGeo, M.steelBrushed, rows * 2);
  centers.name = 'braceletCenterLinks';
  outers.name = 'braceletOuterLinks';
  const pinGeo = new THREE.CylinderGeometry(0.0006, 0.0006, 0.0165, 10).rotateZ(Math.PI / 2);
  const pins = new THREE.InstancedMesh(pinGeo, M.steelPolished, rows - 1);
  pins.name = 'braceletPins';

  const xAxis = new THREE.Vector3(1, 0, 0);
  for (let i = 0; i < rows; i++) {
    const t = 0.012 + (i / (rows - 1)) * 0.976;
    const pos = curve.getPointAt(t);
    const tangent = curve.getTangentAt(t).normalize();
    const normal = new THREE.Vector3().crossVectors(xAxis, tangent).normalize();
    // outward must face away from loop interior (loop center ~ (0,0,-0.040))
    const toCenter = new THREE.Vector3(0, 0, -0.04).sub(pos);
    if (normal.dot(toCenter) > 0) normal.negate();
    const basis = new THREE.Matrix4().makeBasis(xAxis, tangent, normal);
    const quat = new THREE.Quaternion().setFromRotationMatrix(basis);
    const taper = 1 - 0.18 * Math.sin(t * Math.PI); // narrower at the clasp (back)
    const mid = pos.clone().addScaledVector(normal, 0.0012);
    const centerOffset = taper * 0.00675;
    tmpM.compose(mid, quat, new THREE.Vector3(taper, 1, 1));
    centers.setMatrixAt(i, tmpM);
    const leftPos = mid.clone().add(new THREE.Vector3(-centerOffset, 0, 0));
    const rightPos = mid.clone().add(new THREE.Vector3(centerOffset, 0, 0));
    tmpM.compose(leftPos, quat, new THREE.Vector3(taper, 1, 1));
    outers.setMatrixAt(i * 2, tmpM);
    tmpM.compose(rightPos, quat, new THREE.Vector3(taper, 1, 1));
    outers.setMatrixAt(i * 2 + 1, tmpM);
    if (i < rows - 1) {
      const t2 = 0.012 + ((i + 0.5) / (rows - 1)) * 0.976;
      const jp = curve.getPointAt(t2);
      const jt = curve.getTangentAt(t2).normalize();
      const jn = new THREE.Vector3().crossVectors(xAxis, jt).normalize();
      if (jn.dot(new THREE.Vector3(0, 0, -0.04).sub(jp)) > 0) jn.negate();
      const jq = new THREE.Quaternion().setFromRotationMatrix(
        new THREE.Matrix4().makeBasis(xAxis, jt, jn),
      );
      tmpM.compose(jp.clone().addScaledVector(jn, 0.0012), jq, tmpS);
      pins.setMatrixAt(i, tmpM);
    }
  }
  centers.castShadow = outers.castShadow = true;
  centers.receiveShadow = outers.receiveShadow = true;
  const braceletLinks = reg(group('braceletLinks', braceletGroup));
  braceletLinks.add(centers, outers, pins);
  shadowed(braceletLinks);

  // solid end links at the case
  for (const sy of [1, -1]) {
    const end = group(`endLink${sy > 0 ? 'T' : 'B'}`, braceletGroup, 0, sy * 0.0236, -0.0016);
    end.rotation.x = -sy * 0.3;
    mesh(new RoundedBoxGeometry(0.0195, 0.0072, 0.0042, 3, 0.0012), M.steelBrushed, 'endLinkSteel', end);
    mesh(new RoundedBoxGeometry(0.0084, 0.0072, 0.0044, 3, 0.0011), M.goldPolished, 'endLinkGold', end, 0, 0, 0.00015);
  }

  // Oysterlock clasp with Glidelock rail (back of the loop)
  const claspGroup = reg(group('clasp', braceletGroup, 0, 0.003, -0.0848));
  claspGroup.rotation.x = 0; // plate faces -Z (rear); fine-tuned by capture
  mesh(new RoundedBoxGeometry(0.0118, 0.017, 0.0016, 2, 0.0006), M.steelBrushed, 'claspPlate', claspGroup, 0, 0, -0.0008);
  mesh(new RoundedBoxGeometry(0.0072, 0.0162, 0.0009, 2, 0.0004), M.goldPolished, 'claspGoldStrip', claspGroup, 0, 0, -0.0018);
  mesh(new THREE.BoxGeometry(0.0118, 0.0006, 0.0004), M.darkGap, 'claspFoldLine1', claspGroup, 0, 0.0035, -0.0017).castShadow = false;
  mesh(new THREE.BoxGeometry(0.0118, 0.0006, 0.0004), M.darkGap, 'claspFoldLine2', claspGroup, 0, -0.0038, -0.0017).castShadow = false;
  for (let i = 0; i < 5; i++) {
    mesh(new THREE.BoxGeometry(0.0011, 0.0018, 0.0005), M.steelPolished, 'glidelockTooth', claspGroup, -0.0044 + i * 0.0022, -0.0068, -0.0019).castShadow = false;
  }

  shadowed(root);
  crystalMesh.castShadow = false;
  cyclopsMesh.castShadow = false;

  return {
    root,
    nodes,
    bezel,
    hourHand,
    minuteHand,
    secondsHand,
    dateDisc: dateGroup,
    crownAssembly,
    barrel: barrelGroup,
    gears,
    balance: balanceGroup,
    hairspring,
    pallet: palletGroup,
    rotor: rotorGroup,
    escapeWheel: escapeWheelMesh,
    explodeItems,
    manifest,
  };
}
