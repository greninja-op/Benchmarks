import * as THREE from 'three';
import type { WatchMaterials } from './materials';
import {
  clockAngle,
  extrude,
  latheZ,
  mergeGeos,
  mergeGroupMeshesByMaterial,
  mesh,
  roundedRectShape,
  roundedBox,
  TAU,
  triangleShape,
} from './geometry';
import { WATCH } from './exterior';

export interface DialBuild {
  dialAssembly: THREE.Group;
  dialMesh: THREE.Mesh;
  markers: THREE.Group;
  lumeGroup: THREE.Group;
  glowSprites: THREE.Sprite[];
  dialAnchor: THREE.Object3D;
}

function roundedRectHole(w: number, h: number, r: number, cx: number, cy: number) {
  const p = new THREE.Path();
  const x = cx - w / 2;
  const y = cy - h / 2;
  const rad = Math.min(r, w / 2, h / 2);
  p.moveTo(x + rad, y);
  p.lineTo(x + w - rad, y);
  p.quadraticCurveTo(x + w, y, x + w, y + rad);
  p.lineTo(x + w, y + h - rad);
  p.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  p.lineTo(x + rad, y + h);
  p.quadraticCurveTo(x, y + h, x, y + h - rad);
  p.lineTo(x, y + rad);
  p.quadraticCurveTo(x, y, x + rad, y);
  return p;
}

function addGlow(
  parent: THREE.Object3D,
  material: THREE.SpriteMaterial,
  x: number,
  y: number,
  z: number,
  sx: number,
  sy: number,
  name: string,
) {
  const sprite = new THREE.Sprite(material);
  sprite.name = name;
  sprite.position.set(x, y, z);
  sprite.scale.set(sx, sy, 1);
  parent.add(sprite);
  return sprite;
}

export function createDialAssembly(
  materials: WatchMaterials,
  glowMaterial: THREE.SpriteMaterial,
): DialBuild {
  const dialAssembly = new THREE.Group();
  dialAssembly.name = 'DialAssembly';
  const glowSprites: THREE.Sprite[] = [];

  // Blue sunray dial, cut with the date aperture.
  const dialShape = new THREE.Shape();
  dialShape.absarc(0, 0, WATCH.dialRadius, 0, TAU, false);
  dialShape.holes.push(
    roundedRectHole(
      WATCH.apertureHalfW * 2 + 0.00068,
      WATCH.apertureHalfH * 2 + 0.00058,
      0.00042,
      WATCH.dateCenterX,
      WATCH.dateCenterY,
    ),
  );
  const dialGeo = new THREE.ShapeGeometry(dialShape, 128);
  // Sample the 2048px dial artwork so 16mm maps to the full canvas width.
  const pos = dialGeo.getAttribute('position');
  const uv = dialGeo.getAttribute('uv');
  for (let i = 0; i < pos.count; i++) {
    uv.setXY(i, 0.5 + pos.getX(i) / 0.032, 0.5 + pos.getY(i) / 0.032);
  }
  uv.needsUpdate = true;
  dialGeo.computeVertexNormals();
  const dialMesh = mesh(dialGeo, materials.dial, 'Dial', false, true);
  dialMesh.position.z = WATCH.dialZ + 0.00008;
  dialAssembly.add(dialMesh);

  // Date aperture frame: a thin, dark machined bezel that cleanly bounds the opening.
  const frameOuter = roundedRectShape(
    WATCH.apertureHalfW * 2 + 0.00068,
    WATCH.apertureHalfH * 2 + 0.00058,
    0.00042,
    WATCH.dateCenterX,
    WATCH.dateCenterY,
  );
  frameOuter.holes.push(
    roundedRectHole(
      WATCH.apertureHalfW * 2,
      WATCH.apertureHalfH * 2,
      0.0003,
      WATCH.dateCenterX,
      WATCH.dateCenterY,
    ),
  );
  const frameGeo = extrude(frameOuter, {
    depth: 0.00025,
    bevel: 0.000045,
    bevelThickness: 0.000045,
    bevelSegments: 2,
    curveSegments: 16,
  });
  const frame = mesh(frameGeo, materials.blackenedSteel, 'Date_Aperture_Frame', false, true);
  frame.position.z = WATCH.dialZ + 0.00009;
  dialAssembly.add(frame);

  // Applied gold markers.
  const markers = new THREE.Group();
  markers.name = 'HourMarkers';
  const lumeGroup = new THREE.Group();
  lumeGroup.name = 'LuminousInserts';
  const markerR = 0.0112;

  // All applied marker frames and inserts are merged per finish: two draw calls
  // for the whole applied marker set instead of two dozen tiny meshes.
  const goldGeos: THREE.BufferGeometry[] = [];
  const lumeGeos: THREE.BufferGeometry[] = [];

  const dotHours = [1, 2, 4, 5, 7, 8, 10, 11];
  for (const h of dotHours) {
    const a = clockAngle(h / 12);
    const x = Math.cos(a) * markerR;
    const y = Math.sin(a) * markerR;
    const setting = new THREE.CylinderGeometry(0.00158, 0.00166, 0.00068, 44);
    setting.rotateX(Math.PI / 2);
    setting.translate(x, y, 0.00499);
    goldGeos.push(setting);
    const lume = new THREE.CylinderGeometry(0.00112, 0.00116, 0.00064, 40);
    lume.rotateX(Math.PI / 2);
    lume.translate(x, y, 0.00512);
    lumeGeos.push(lume);
    const lip = new THREE.TorusGeometry(0.00136, 0.00025, 12, 48);
    lip.translate(x, y, 0.00545);
    goldGeos.push(lip);
    glowSprites.push(
      addGlow(lumeGroup, glowMaterial, x, y, 0.00572, 0.0062, 0.0062, `Glow_Marker_${h}`),
    );
  }

  for (const h of [6, 9]) {
    const a = clockAngle(h / 12);
    const x = Math.cos(a) * markerR;
    const y = Math.sin(a) * markerR;
    const rot = -h * (Math.PI / 6);
    const gold = roundedBox(0.0024, 0.00435, 0.00074, 0.00042, 4);
    gold.rotateZ(rot);
    gold.translate(x, y, 0.00502);
    goldGeos.push(gold);
    const lume = roundedBox(0.0015, 0.00342, 0.00064, 0.0003, 4);
    lume.rotateZ(rot);
    lume.translate(x, y, 0.00524);
    lumeGeos.push(lume);
    for (const s of [-1, 1]) {
      const cap = roundedBox(0.00038, 0.00428, 0.00074, 0.00018, 3);
      cap.rotateZ(rot);
      cap.translate(x + Math.cos(rot) * s * 0.00116, y + Math.sin(rot) * s * 0.00116, 0.00508);
      goldGeos.push(cap);
    }
    glowSprites.push(
      addGlow(lumeGroup, glowMaterial, x, y, 0.00576, 0.0048, 0.0082, `Glow_Marker_${h}`),
    );
  }

  // 12 o'clock inverted triangle (apex toward the centre, per the 126613LB).
  {
    const cy = markerR;
    const outer = triangleShape(0.00465, 0.00415, true);
    const hole = new THREE.Path();
    hole.moveTo(-0.00158, 0.00117);
    hole.lineTo(0.00158, 0.00117);
    hole.lineTo(0, -0.00122);
    hole.closePath();
    outer.holes.push(hole);
    const frameGeo2 = extrude(outer, {
      depth: 0.00058,
      bevel: 0.00009,
      bevelThickness: 0.00008,
      bevelSegments: 3,
      curveSegments: 4,
    });
    frameGeo2.translate(0, cy, 0.00497);
    goldGeos.push(frameGeo2);
    const lumeShape = triangleShape(0.00304, 0.00275, true);
    const lumeGeo = extrude(lumeShape, {
      depth: 0.00048,
      bevel: 0.00008,
      bevelThickness: 0.00008,
      bevelSegments: 2,
      curveSegments: 3,
    });
    lumeGeo.translate(0, cy + 0.00006, 0.00514);
    lumeGeos.push(lumeGeo);
    glowSprites.push(addGlow(lumeGroup, glowMaterial, 0, cy - 0.0001, 0.00582, 0.0074, 0.0074, 'Glow_Marker_12'));
  }

  const goldMarkers = mesh(mergeGeos(goldGeos), materials.goldPolished, 'HourMarkers_Gold_Settings', false, true);
  const lumeMarkers = mesh(mergeGeos(lumeGeos), materials.lume, 'HourMarkers_Lume_Inserts', false, true);
  markers.add(goldMarkers);
  lumeGroup.add(lumeMarkers);

  dialAssembly.add(markers);
  dialAssembly.add(lumeGroup);

  const dialAnchor = new THREE.Object3D();
  dialAnchor.name = 'anchor-dial';
  dialAnchor.position.set(-0.0098, -0.0082, 0.001);
  dialAssembly.add(dialAnchor);

  return { dialAssembly, dialMesh, markers, lumeGroup, glowSprites, dialAnchor };
}

/* ------------------------------------------------------------------ */
/* Hands                                                               */
/* ------------------------------------------------------------------ */

export interface HandsBuild {
  group: THREE.Group;
  hour: THREE.Group;
  minute: THREE.Group;
  seconds: THREE.Group;
  glowSprites: THREE.Sprite[];
}

function symPoly(points: [number, number][]) {
  const s = new THREE.Shape();
  points.forEach(([x, y], i) => (i === 0 ? s.moveTo(x, y) : s.lineTo(x, y)));
  s.closePath();
  return s;
}

function taperedBlade(y0: number, y1: number, w0: number, w1: number, yShoulder?: number, wShoulder?: number) {
  const s = new THREE.Shape();
  const pts: [number, number][] = [];
  if (yShoulder !== undefined && wShoulder !== undefined) {
    pts.push([-w0, y0], [-wShoulder, yShoulder], [-w1, y1], [0, y1 + w1 * 0.9], [w1, y1], [wShoulder, yShoulder], [w0, y0]);
  } else {
    pts.push([-w0, y0], [-w1, y1], [0, y1 + w1], [w1, y1], [w0, y0]);
  }
  pts.forEach(([x, y], i) => (i === 0 ? s.moveTo(x, y) : s.lineTo(x, y)));
  s.closePath();
  return s;
}

export function createHands(
  materials: WatchMaterials,
  glowMaterial: THREE.SpriteMaterial,
): HandsBuild {
  const group = new THREE.Group();
  group.name = 'HandsAssembly';
  const glowSprites: THREE.Sprite[] = [];

  /* ---------------- Hour hand: Rolex Mercedes style ---------------- */
  const hour = new THREE.Group();
  hour.name = 'HourHand';
  {
    const stemShape = taperedBlade(0.0003, 0.0046, 0.00095, 0.00055, 0.00145, 0.00108);
    const stemGeo = extrude(stemShape, {
      depth: 0.00038,
      bevel: 0.000065,
      bevelThickness: 0.00006,
      bevelSegments: 2,
      curveSegments: 8,
    });
    const stem = mesh(stemGeo, materials.goldPolished, 'HourHand_Stem');
    stem.position.z = 0.00584;
    hour.add(stem);
    // Raised central spine creates the faceted sword-like profile.
    const spine = mesh(
      roundedBox(0.00032, 0.0036, 0.00022, 0.00012, 2),
      materials.goldPolished,
      'HourHand_Facet',
    );
    spine.position.set(0, 0.0028, 0.00627);
    hour.add(spine);

    const stripShape = taperedBlade(0.00115, 0.00465, 0.00046, 0.00036);
    const stripGeo = extrude(stripShape, {
      depth: 0.00014,
      bevel: 0.00003,
      bevelThickness: 0.00003,
      bevelSegments: 2,
      curveSegments: 6,
    });
    const strip = mesh(stripGeo, materials.lume, 'HourHand_Lume_Strip');
    strip.position.z = 0.00619;
    hour.add(strip);

    const ringCy = 0.00662;
    const ring = mesh(
      new THREE.TorusGeometry(0.00198, 0.00033, 16, 64),
      materials.goldPolished,
      'HourHand_Mercedes_Ring',
    );
    ring.position.set(0, ringCy, 0.00617);
    hour.add(ring);

    const lumeDisc = mesh(
      new THREE.CylinderGeometry(0.0018, 0.0018, 0.0003, 48),
      materials.lume,
      'HourHand_Lume_Disc',
    );
    lumeDisc.rotation.x = Math.PI / 2;
    lumeDisc.position.set(0, ringCy, 0.00608);
    hour.add(lumeDisc);

    // Mercedes three-point star over the luminous disc.
    for (const ang of [Math.PI / 2, Math.PI * 7 / 6, Math.PI * 11 / 6]) {
      const spoke = mesh(
        roundedBox(0.00033, 0.00176, 0.00025, 0.0001, 2),
        materials.goldPolished,
        'HourHand_Mercedes_Spoke',
      );
      const r = 0.00086;
      spoke.position.set(Math.cos(ang) * r, ringCy + Math.sin(ang) * r, 0.00631);
      spoke.rotation.z = ang - Math.PI / 2;
      hour.add(spoke);
    }
    const centerBoss = mesh(
      new THREE.CylinderGeometry(0.0005, 0.00055, 0.00032, 28),
      materials.goldPolished,
      'HourHand_Mercedes_Center',
    );
    centerBoss.rotation.x = Math.PI / 2;
    centerBoss.position.set(0, ringCy, 0.0063);
    hour.add(centerBoss);

    const hub = mesh(
      new THREE.CylinderGeometry(0.00105, 0.00125, 0.00095, 40),
      materials.goldPolished,
      'HourHand_Hub',
    );
    hub.rotation.x = Math.PI / 2;
    hub.position.set(0, 0, 0.00623);
    hour.add(hub);

    glowSprites.push(addGlow(hour, glowMaterial, 0, ringCy, 0.00642, 0.0067, 0.0067, 'Glow_HourHand'));
  }
  group.add(hour);

  /* ---------------- Minute hand: tapered baton ---------------- */
  const minute = new THREE.Group();
  minute.name = 'MinuteHand';
  {
    const stemShape = taperedBlade(0.0004, 0.0109, 0.0010, 0.00054, 0.0018, 0.00104);
    // Extend the blade into a sharp tip past y=0.0109.
    const tip = new THREE.Shape();
    tip.moveTo(-0.00054, 0.01085);
    tip.lineTo(0, 0.01275);
    tip.lineTo(0.00054, 0.01085);
    tip.closePath();
    const stemGeo = extrude(stemShape, {
      depth: 0.00038,
      bevel: 0.000065,
      bevelThickness: 0.00006,
      bevelSegments: 2,
      curveSegments: 8,
    });
    const stem = mesh(stemGeo, materials.goldPolished, 'MinuteHand_Stem');
    stem.position.z = 0.00649;
    minute.add(stem);
    const tipGeo = extrude(tip, {
      depth: 0.00038,
      bevel: 0.000065,
      bevelThickness: 0.00006,
      bevelSegments: 2,
      curveSegments: 4,
    });
    const tipMesh = mesh(tipGeo, materials.goldPolished, 'MinuteHand_Tip');
    tipMesh.position.z = 0.00649;
    minute.add(tipMesh);
    const facet = mesh(
      roundedBox(0.00028, 0.0082, 0.0002, 0.0001, 2),
      materials.goldPolished,
      'MinuteHand_Facet',
    );
    facet.position.set(0, 0.0061, 0.00692);
    minute.add(facet);

    const stripShape = taperedBlade(0.00155, 0.01055, 0.00042, 0.00028);
    const stripGeo = extrude(stripShape, {
      depth: 0.00015,
      bevel: 0.00003,
      bevelThickness: 0.00003,
      bevelSegments: 2,
      curveSegments: 6,
    });
    const strip = mesh(stripGeo, materials.lume, 'MinuteHand_Lume_Strip');
    strip.position.z = 0.00685;
    minute.add(strip);

    const hub = mesh(
      new THREE.CylinderGeometry(0.00115, 0.00135, 0.00095, 40),
      materials.goldPolished,
      'MinuteHand_Hub',
    );
    hub.rotation.x = Math.PI / 2;
    hub.position.set(0, 0, 0.00692);
    minute.add(hub);
    glowSprites.push(addGlow(minute, glowMaterial, 0, 0.0071, 0.00708, 0.0042, 0.0108, 'Glow_MinuteHand'));
  }
  group.add(minute);

  /* ---------------- Seconds hand: needle + luminous lollipop ---------------- */
  const seconds = new THREE.Group();
  seconds.name = 'SecondsHand';
  {
    const needleShape = symPoly([
      [-0.00018, -0.00225],
      [0.00018, -0.00225],
      [0.000105, 0.00995],
      [0.000065, 0.01315],
      [-0.000065, 0.01315],
      [-0.000105, 0.00995],
    ]);
    const needleGeo = extrude(needleShape, {
      depth: 0.00024,
      bevel: 0.000045,
      bevelThickness: 0.00004,
      bevelSegments: 2,
      curveSegments: 4,
    });
    const needle = mesh(needleGeo, materials.goldPolished, 'SecondsHand_Needle');
    needle.position.z = 0.00724;
    seconds.add(needle);

    // Counterweight: a small teardrop disc.
    const cw = mesh(
      new THREE.CylinderGeometry(0.00072, 0.00048, 0.00038, 32),
      materials.goldPolished,
      'SecondsHand_Counterweight',
    );
    cw.rotation.x = Math.PI / 2;
    cw.position.set(0, -0.00225, 0.00747);
    seconds.add(cw);

    const lolliCy = 0.01072;
    const lolliRing = mesh(
      new THREE.TorusGeometry(0.00096, 0.00022, 12, 48),
      materials.goldPolished,
      'SecondsHand_Lollipop_Ring',
    );
    lolliRing.position.set(0, lolliCy, 0.00745);
    seconds.add(lolliRing);
    const lolliLume = mesh(
      new THREE.CylinderGeometry(0.00078, 0.00078, 0.00026, 32),
      materials.lume,
      'SecondsHand_Lume_Dot',
    );
    lolliLume.rotation.x = Math.PI / 2;
    lolliLume.position.set(0, lolliCy, 0.00739);
    seconds.add(lolliLume);
    const cap = mesh(
      new THREE.CylinderGeometry(0.00078, 0.00084, 0.0005, 28),
      materials.goldPolished,
      'SecondsHand_Hub',
    );
    cap.rotation.x = Math.PI / 2;
    cap.position.set(0, 0, 0.00768);
    seconds.add(cap);
    glowSprites.push(addGlow(seconds, glowMaterial, 0, lolliCy, 0.00762, 0.0038, 0.0038, 'Glow_SecondsHand'));
  }
  group.add(seconds);

  // Each hand is rigid around its own pivot: collapse all its gold/lume facets
  // into two meshes per hand for a large draw-call saving in every frame.
  mergeGroupMeshesByMaterial(hour, 'hourHand');
  mergeGroupMeshesByMaterial(minute, 'minuteHand');
  mergeGroupMeshesByMaterial(seconds, 'secondsHand');

  // Central hand stack cap: lathed, chamfered gold collet with a ruby pivot.
  const stackProfile: [number, number][] = [
    [0.00001, 0.00803],
    [0.00042, 0.00803],
    [0.00068, 0.00798],
    [0.00092, 0.00786],
    [0.00108, 0.0077],
    [0.00108, 0.00755],
    [0.00086, 0.00746],
    [0.0005, 0.00742],
    [0.00001, 0.00742],
  ];
  const stack = mesh(latheZ(stackProfile, 48), materials.goldPolished, 'Central_Hand_Stack_Cap');
  group.add(stack);
  const pivotJewel = mesh(
    new THREE.SphereGeometry(0.00026, 20, 16),
    materials.ruby,
    'Central_Hand_Stack_Pivot',
  );
  pivotJewel.position.z = 0.00803;
  pivotJewel.scale.z = 0.55;
  group.add(pivotJewel);

  return { group, hour, minute, seconds, glowSprites };
}
