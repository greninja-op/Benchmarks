import * as THREE from 'three';
import { CASE_RADIUS_M, LUG_WIDTH_M } from '../timeline/constants';
import { createWatchMaterials } from './materials';

export interface ProxyWatchResult {
  root: THREE.Group;
  dispose: () => void;
}

/** Builds a clean extruded 3D 5-point Rolex-style coronet emblem centered at origin, facing +Z. */
function buildCoronet3D(
  width: number,
  depth: number,
  mat: THREE.Material,
): THREE.Group {
  const g = new THREE.Group();
  const baseGeo = new THREE.CylinderGeometry(width * 0.34, width * 0.36, depth, 16);
  baseGeo.rotateX(Math.PI / 2);
  baseGeo.scale(1, 0.32, 1);
  const base = new THREE.Mesh(baseGeo, mat);
  base.position.y = -width * 0.34;
  g.add(base);

  const rays = [
    { ang: -0.66, len: 0.72 },
    { ang: -0.33, len: 0.85 },
    { ang: 0.0, len: 0.94 },
    { ang: 0.33, len: 0.85 },
    { ang: 0.66, len: 0.72 },
  ];
  for (const r of rays) {
    const spikeGeo = new THREE.ConeGeometry(width * 0.062, width * r.len, 8);
    spikeGeo.scale(1, 1, 0.55);
    const spike = new THREE.Mesh(spikeGeo, mat);
    spike.position.set(
      Math.sin(r.ang) * width * (0.18 + r.len * 0.24),
      -width * 0.28 + Math.cos(r.ang) * width * r.len * 0.5,
      0,
    );
    spike.rotation.z = -r.ang;
    g.add(spike);

    const ballGeo = new THREE.SphereGeometry(width * 0.068, 10, 8);
    const ball = new THREE.Mesh(ballGeo, mat);
    ball.position.set(
      Math.sin(r.ang) * width * (0.18 + r.len * 0.48),
      -width * 0.28 + Math.cos(r.ang) * width * r.len,
      0,
    );
    g.add(ball);
  }
  return g;
}

/** Builds a fluted annular ring geometry using an extruded 2D scalloped shape (exact flute count!). */
function createFlutedRingGeometry(
  fluteCount: number,
  outerR: number,
  fluteDepth: number,
  innerR: number,
  height: number,
  samplesPerFlute = 6,
): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  const totalSamples = fluteCount * samplesPerFlute;
  for (let i = 0; i <= totalSamples; i++) {
    const theta = (i / totalSamples) * Math.PI * 2;
    const phase = (i % samplesPerFlute) / samplesPerFlute;
    // Concave scallop trough between flat/rounded polished crests
    const scallop = Math.pow(Math.sin(phase * Math.PI), 0.7);
    const r = outerR - fluteDepth * scallop;
    const x = Math.cos(theta) * r;
    const y = Math.sin(theta) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  const hole = new THREE.Path();
  const holeSegs = 96;
  for (let i = 0; i <= holeSegs; i++) {
    const theta = (i / holeSegs) * Math.PI * 2;
    const x = Math.cos(theta) * innerR;
    const y = Math.sin(theta) * innerR;
    if (i === 0) hole.moveTo(x, y);
    else hole.lineTo(x, y);
  }
  shape.holes.push(hole);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: height,
    bevelEnabled: true,
    bevelThickness: Math.min(height * 0.08, 0.00018),
    bevelSize: 0.00014,
    bevelSegments: 2,
    curveSegments: 2,
  });
  geo.translate(0, 0, -height * 0.5);
  return geo;
}

/** Builds a planar disc/ring with a rectangular 3 o'clock date aperture cutout and clean planar 0..1 UVs. */
function createDialGeometryWithDateHole(
  radius: number,
  thickness: number,
): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  const segs = 96;
  for (let i = 0; i <= segs; i++) {
    const a = (i / segs) * Math.PI * 2;
    const x = Math.cos(a) * radius;
    const y = Math.sin(a) * radius;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  // 3 o'clock rectangular date window (no gold frame on Submariner 126613LB!)
  const hx0 = 0.0067;
  const hx1 = 0.0097;
  const hy = 0.00145;
  const hole = new THREE.Path();
  hole.moveTo(hx0, -hy);
  hole.lineTo(hx1, -hy);
  hole.lineTo(hx1, hy);
  hole.lineTo(hx0, hy);
  hole.closePath();
  shape.holes.push(hole);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: true,
    bevelThickness: 0.00005,
    bevelSize: 0.00005,
    bevelSegments: 1,
  });
  geo.translate(0, 0, -thickness * 0.5);

  // Clean planar UVs mapped strictly to [-radius, +radius] -> [0, 1]
  const pos = geo.attributes.position;
  const uvs = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    uvs[i * 2] = pos.getX(i) / (radius * 2.04) + 0.5;
    uvs[i * 2 + 1] = pos.getY(i) / (radius * 2.04) + 0.5;
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  return geo;
}

/** Builds a spoked gear wheel mesh for the approximated Calibre 3235 movement. */
function buildGearWheel(
  outerR: number,
  teeth: number,
  thickness: number,
  spokeCount: number,
  mat: THREE.Material,
): THREE.Mesh {
  const shape = new THREE.Shape();
  const rootR = outerR * 0.89;
  for (let i = 0; i < teeth; i++) {
    const a0 = (i / teeth) * Math.PI * 2;
    const step = (Math.PI * 2) / teeth;
    const p0 = [Math.cos(a0) * rootR, Math.sin(a0) * rootR];
    const p1 = [Math.cos(a0 + step * 0.22) * outerR, Math.sin(a0 + step * 0.22) * outerR];
    const p2 = [Math.cos(a0 + step * 0.52) * outerR, Math.sin(a0 + step * 0.52) * outerR];
    const p3 = [Math.cos(a0 + step * 0.74) * rootR, Math.sin(a0 + step * 0.74) * rootR];
    if (i === 0) shape.moveTo(p0[0], p0[1]);
    else shape.lineTo(p0[0], p0[1]);
    shape.lineTo(p1[0], p1[1]);
    shape.lineTo(p2[0], p2[1]);
    shape.lineTo(p3[0], p3[1]);
  }
  shape.closePath();

  const innerRim = outerR * 0.72;
  const hubR = outerR * 0.24;
  for (let s = 0; s < spokeCount; s++) {
    const sa0 = (s / spokeCount) * Math.PI * 2 + 0.14;
    const sa1 = ((s + 1) / spokeCount) * Math.PI * 2 - 0.14;
    const hole = new THREE.Path();
    const segs = 6;
    for (let k = 0; k <= segs; k++) {
      const a = sa0 + ((sa1 - sa0) * k) / segs;
      const x = Math.cos(a) * innerRim;
      const y = Math.sin(a) * innerRim;
      if (k === 0) hole.moveTo(x, y);
      else hole.lineTo(x, y);
    }
    for (let k = segs; k >= 0; k--) {
      const a = sa0 + ((sa1 - sa0) * k) / segs;
      hole.lineTo(Math.cos(a) * hubR, Math.sin(a) * hubR);
    }
    hole.closePath();
    shape.holes.push(hole);
  }

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: false,
  });
  geo.translate(0, 0, -thickness * 0.5);
  return new THREE.Mesh(geo, mat);
}

/**
 * Builds the procedural 28-node Submariner Date 126613LB fallback/proxy watch.
 * Right-handed Watch Space: +X=3h crown, +Y=12h UP, +Z=dial front, -Z=caseback rear.
 * Units: meters (0.04100 m case OD).
 */
export function buildProxyWatch(): ProxyWatchResult {
  const mats = createWatchMaterials();
  const root = new THREE.Group();
  root.name = 'watchRoot';

  const makeNode = (name: string): THREE.Group => {
    const g = new THREE.Group();
    g.name = name;
    root.add(g);
    return g;
  };

  // =========================================================================
  // 1. CASE (904L Oystersteel middle case + solid no-hole lugs + crown guards + rehaut)
  // =========================================================================
  const caseNode = makeNode('case');
  {
    // Main round midcase body (hollow cylinder so movement nests cleanly inside!)
    const midOuter = new THREE.Shape();
    midOuter.absarc(0, 0, 0.0199, 0, Math.PI * 2, false);
    const midInner = new THREE.Path();
    midInner.absarc(0, 0, 0.0145, 0, Math.PI * 2, true);
    midOuter.holes.push(midInner);
    const midGeo = new THREE.ExtrudeGeometry(midOuter, {
      depth: 0.0068,
      bevelEnabled: true,
      bevelSize: 0.0002,
      bevelThickness: 0.0002,
      bevelSegments: 2,
      curveSegments: 64,
    });
    midGeo.translate(0, 0, -0.0048);
    caseNode.add(new THREE.Mesh(midGeo, mats.steelPolished));

    // Four sleek solid modern 12661x lugs (NO drilled holes!)
    const lugWidth = 0.0046;
    const lugLen = 0.0125;
    const lugGeo = new THREE.BoxGeometry(lugWidth, lugLen, 0.0062, 2, 4, 2);
    // Gentle downward taper toward bracelet
    const lp = lugGeo.attributes.position;
    for (let i = 0; i < lp.count; i++) {
      const y = lp.getY(i);
      const x = lp.getX(i);
      const z = lp.getZ(i);
      const tipFrac = (Math.abs(y) + lugLen * 0.5) / lugLen;
      if (z < 0) lp.setZ(i, z + tipFrac * 0.0004);
      lp.setX(i, x * (1 - tipFrac * 0.09));
    }
    lugGeo.computeVertexNormals();

    const lugPositions: Array<[number, number, number]> = [
      [-LUG_WIDTH_M * 0.5 - lugWidth * 0.42, 0.0175, -0.0014],
      [LUG_WIDTH_M * 0.5 + lugWidth * 0.42, 0.0175, -0.0014],
      [-LUG_WIDTH_M * 0.5 - lugWidth * 0.42, -0.0175, -0.0014],
      [LUG_WIDTH_M * 0.5 + lugWidth * 0.42, -0.0175, -0.0014],
    ];
    for (const [lx, ly, lz] of lugPositions) {
      const lug = new THREE.Mesh(lugGeo, [
        mats.steelPolished,
        mats.steelPolished,
        mats.steelPolished,
        mats.steelPolished,
        mats.steelBrushed, // +Z top face satin-brushed
        mats.steelBrushed,
      ]);
      lug.position.set(lx, ly, lz);
      // Slight gentle wrist curve downward on outer end
      lug.rotation.x = ly > 0 ? -0.14 : 0.14;
      caseNode.add(lug);
    }

    // Symmetrical sculpted crown guards flanking +X tube seat
    const guardShape = new THREE.Shape();
    guardShape.moveTo(0, -0.0022);
    guardShape.quadraticCurveTo(0.0038, -0.0016, 0.0041, 0.0008);
    guardShape.quadraticCurveTo(0.0036, 0.0024, 0, 0.0028);
    guardShape.closePath();
    const guardGeo = new THREE.ExtrudeGeometry(guardShape, {
      depth: 0.0048,
      bevelEnabled: true,
      bevelThickness: 0.0005,
      bevelSize: 0.0004,
      bevelSegments: 2,
    });
    guardGeo.translate(0, 0, -0.0024);
    for (const side of [-1, 1]) {
      const gMesh = new THREE.Mesh(guardGeo, mats.steelPolished);
      gMesh.position.set(0.0185, side * 0.0048, -0.0012);
      gMesh.scale.y = side;
      caseNode.add(gMesh);
    }

    // Inner angled rehaut engraving cylinder (12h coronet, ROLEX repeating, 00CONCPT at 6)
    const rehautGeo = new THREE.CylinderGeometry(0.0144, 0.0135, 0.0018, 96, 1, true);
    rehautGeo.rotateX(Math.PI / 2);
    const rehaut = new THREE.Mesh(rehautGeo, mats.rehautEngraved);
    rehaut.position.z = 0.0031;
    caseNode.add(rehaut);
  }

  // =========================================================================
  // 2. CASEBACK (Solid 904L steel, ZERO outside text, EXACT 144 Bergeon flutes!)
  // =========================================================================
  const caseback = makeNode('caseback');
  {
    const cbFlutedGeo = createFlutedRingGeometry(144, 0.0168, 0.00042, 0.0136, 0.0014, 2);
    const cbFluted = new THREE.Mesh(cbFlutedGeo, mats.steelPolished);
    cbFluted.position.z = -0.0056;
    caseback.add(cbFluted);

    const cbLipGeo = new THREE.CylinderGeometry(0.0176, 0.0170, 0.0006, 72);
    cbLipGeo.rotateX(Math.PI / 2);
    const cbLip = new THREE.Mesh(cbLipGeo, mats.steelPolished);
    cbLip.position.z = -0.0050;
    caseback.add(cbLip);

    const cbDomeGeo = new THREE.CylinderGeometry(0.0136, 0.0124, 0.0011, 72);
    cbDomeGeo.rotateX(Math.PI / 2);
    const cbDome = new THREE.Mesh(cbDomeGeo, mats.steelPolished);
    cbDome.position.z = -0.0064;
    caseback.add(cbDome);

    // Circular satin-brushed sterile central medallion
    const cbCenterGeo = new THREE.CircleGeometry(0.0124, 72);
    cbCenterGeo.rotateY(Math.PI);
    const cbCenter = new THREE.Mesh(cbCenterGeo, mats.steelBrushedCircular);
    cbCenter.position.z = -0.00696;
    caseback.add(cbCenter);
  }

  // =========================================================================
  // 3. CASE GASKET (Black toroidal O-ring seal)
  // =========================================================================
  const caseGasket = makeNode('caseGasket');
  {
    const gasketGeo = new THREE.TorusGeometry(0.0152, 0.00038, 12, 72);
    const gasket = new THREE.Mesh(gasketGeo, mats.rubberSeal);
    gasket.position.z = -0.0049;
    caseGasket.add(gasket);
  }

  // =========================================================================
  // 4. BEZEL CARRIER (18k gold, EXACTLY 60 scalloped concave flutes!)
  // =========================================================================
  const bezelCarrier = makeNode('bezelCarrier');
  {
    const fluteGeo = createFlutedRingGeometry(60, CASE_RADIUS_M, 0.00072, 0.0148, 0.0026, 5);
    const flutes = new THREE.Mesh(fluteGeo, mats.goldPolished);
    flutes.position.z = 0.0035;
    bezelCarrier.add(flutes);

    // Outer & inner mirror-polished retaining lips (tightly framing royal blue insert!)
    const outerLipGeo = new THREE.TorusGeometry(0.0189, 0.00034, 10, 96);
    const outerLip = new THREE.Mesh(outerLipGeo, mats.goldPolished);
    outerLip.position.z = 0.00525;
    bezelCarrier.add(outerLip);

    const innerLipGeo = new THREE.TorusGeometry(0.01465, 0.0003, 10, 96);
    const innerLip = new THREE.Mesh(innerLipGeo, mats.goldPolished);
    innerLip.position.z = 0.00525;
    bezelCarrier.add(innerLip);
  }

  // =========================================================================
  // 5. BEZEL INSERT (Glossy royal blue Cerachrom + exact 0-15 hashes!)
  // =========================================================================
  const bezelInsert = makeNode('bezelInsert');
  {
    const ringGeo = new THREE.RingGeometry(0.01475, 0.01872, 96, 2);
    // Planar UVs so 0..1 circular texture maps seamlessly around annulus
    const pos = ringGeo.attributes.position;
    const uvs = new Float32Array(pos.count * 2);
    const outerTexR = 0.0191;
    for (let i = 0; i < pos.count; i++) {
      uvs[i * 2] = pos.getX(i) / (outerTexR * 2) + 0.5;
      uvs[i * 2 + 1] = pos.getY(i) / (outerTexR * 2) + 0.5;
    }
    ringGeo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    const insertMesh = new THREE.Mesh(ringGeo, mats.cerachromBezel);
    insertMesh.position.z = 0.00534;
    bezelInsert.add(insertMesh);

    // Subtle solid ceramic backing cylinder thickness
    const wallGeo = new THREE.CylinderGeometry(0.01865, 0.01865, 0.0009, 72, 1, true);
    wallGeo.rotateX(Math.PI / 2);
    const wall = new THREE.Mesh(wallGeo, mats.goldPolished);
    wall.position.z = 0.00478;
    bezelInsert.add(wall);
  }

  // =========================================================================
  // 6. PIP (12 o'clock gold cup + Chromalight pearl dot)
  // =========================================================================
  const pip = makeNode('pip');
  {
    const cupGeo = new THREE.TorusGeometry(0.00105, 0.00018, 10, 24);
    const cup = new THREE.Mesh(cupGeo, mats.goldPolished);
    cup.position.set(0, 0.0168, 0.00548);
    pip.add(cup);

    const pearlGeo = new THREE.SphereGeometry(0.00084, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.55);
    pearlGeo.rotateX(Math.PI / 2);
    const pearl = new THREE.Mesh(pearlGeo, mats.lume);
    pearl.position.set(0, 0.0168, 0.00542);
    pip.add(pearl);
  }

  // =========================================================================
  // 7. CRYSTAL (Flat sapphire dielectric IOR 1.76 + bright 45° outer chamfer)
  // =========================================================================
  const crystal = makeNode('crystal');
  {
    const glassGeo = new THREE.CylinderGeometry(0.01435, 0.01465, 0.0014, 72);
    glassGeo.rotateX(Math.PI / 2);
    const glass = new THREE.Mesh(glassGeo, mats.sapphireCrystal);
    glass.position.z = 0.0049;
    glass.renderOrder = 10;
    crystal.add(glass);

    // Crisp gleam chamfer ring around crystal perimeter
    const bevelGeo = new THREE.TorusGeometry(0.01438, 0.00016, 8, 96);
    const bevel = new THREE.Mesh(bevelGeo, mats.steelPolished);
    bevel.position.z = 0.00556;
    crystal.add(bevel);
  }

  // =========================================================================
  // 8. CYCLOPS (Separate curved rounded-stadium plano-convex lens at 3:00!)
  // =========================================================================
  const cyclops = makeNode('cyclops');
  {
    const cycGeo = new THREE.SphereGeometry(0.0031, 28, 16, 0, Math.PI * 2, 0, Math.PI * 0.42);
    cycGeo.rotateX(Math.PI / 2);
    // Elongated rounded-rectangle proportions (~5.6 x 4.5 mm, ~1.05 mm rise)
    cycGeo.scale(1.0, 0.80, 0.42);
    const cyc = new THREE.Mesh(cycGeo, mats.sapphireCyclops);
    cyc.position.set(0.0082, 0.0, 0.00552);
    cyc.renderOrder = 11;
    cyclops.add(cyc);
  }

  // =========================================================================
  // 9. DIAL (FIXED! Royal blue sunray + crisp white text + 11 gold markers + lume!)
  // =========================================================================
  const dial = makeNode('dial');
  {
    const dialGeo = createDialGeometryWithDateHole(0.0136, 0.0004);
    const dialMesh = new THREE.Mesh(dialGeo, mats.dialSunray);
    dialMesh.position.z = 0.0020;
    dial.add(dialMesh);

    // Applied 18k yellow gold 5-point Rolex coronet at 12 o'clock
    const dialCoronet = buildCoronet3D(0.0023, 0.00026, mats.goldPolished);
    dialCoronet.position.set(0, 0.0061, 0.00232);
    dial.add(dialCoronet);

    // 11 applied 18k gold hour markers (NO marker at 3 o'clock!)
    const markerR = 0.0099;
    const dotHours = [1, 2, 4, 5, 7, 8, 10, 11];
    const dotFrameGeo = new THREE.TorusGeometry(0.00142, 0.00024, 12, 28);
    const dotLumeGeo = new THREE.CircleGeometry(0.00125, 24);
    for (const h of dotHours) {
      const a = Math.PI / 2 - (h / 12) * Math.PI * 2;
      const mx = Math.cos(a) * markerR;
      const my = Math.sin(a) * markerR;
      const frame = new THREE.Mesh(dotFrameGeo, mats.goldPolished);
      frame.position.set(mx, my, 0.00234);
      dial.add(frame);

      const fill = new THREE.Mesh(dotLumeGeo, mats.lume);
      fill.position.set(mx, my, 0.00232);
      dial.add(fill);
    }

    // 12 o'clock inverted triangle marker
    const triOuter = new THREE.Shape();
    triOuter.moveTo(-0.0027, 0.0026);
    triOuter.lineTo(0.0027, 0.0026);
    triOuter.lineTo(0, -0.0029);
    triOuter.closePath();
    const triHole = new THREE.Path();
    triHole.moveTo(-0.0021, 0.0022);
    triHole.lineTo(0.0021, 0.0022);
    triHole.lineTo(0, -0.0021);
    triHole.closePath();
    triOuter.holes.push(triHole);
    const triFrameGeo = new THREE.ExtrudeGeometry(triOuter, {
      depth: 0.00032,
      bevelEnabled: true,
      bevelSize: 0.00008,
      bevelThickness: 0.00008,
      bevelSegments: 1,
    });
    const triFrame = new THREE.Mesh(triFrameGeo, mats.goldPolished);
    triFrame.position.set(0, 0.0099, 0.00218);
    dial.add(triFrame);

    const triLumeShape = new THREE.Shape();
    triLumeShape.moveTo(-0.00215, 0.00222);
    triLumeShape.lineTo(0.00215, 0.00222);
    triLumeShape.lineTo(0, -0.00215);
    triLumeShape.closePath();
    const triLume = new THREE.Mesh(new THREE.ShapeGeometry(triLumeShape), mats.lume);
    triLume.position.set(0, 0.0099, 0.00234);
    dial.add(triLume);

    // 6 & 9 o'clock broad rectangular batons
    const batonSpecs = [
      { x: 0, y: -0.0098, rotZ: Math.PI / 2 },
      { x: -0.0098, y: 0, rotZ: 0 },
    ];
    for (const b of batonSpecs) {
      const outer = new THREE.Shape();
      outer.moveTo(-0.0026, -0.0012);
      outer.lineTo(0.0026, -0.0012);
      outer.lineTo(0.0026, 0.0012);
      outer.lineTo(-0.0026, 0.0012);
      outer.closePath();
      const hole = new THREE.Path();
      hole.moveTo(-0.00215, -0.00082);
      hole.lineTo(0.00215, -0.00082);
      hole.lineTo(0.00215, 0.00082);
      hole.lineTo(-0.00215, 0.00082);
      hole.closePath();
      outer.holes.push(hole);
      const bGeo = new THREE.ExtrudeGeometry(outer, {
        depth: 0.00032,
        bevelEnabled: true,
        bevelSize: 0.00006,
        bevelThickness: 0.00006,
        bevelSegments: 1,
      });
      const frame = new THREE.Mesh(bGeo, mats.goldPolished);
      frame.position.set(b.x, b.y, 0.00218);
      frame.rotation.z = b.rotZ;
      dial.add(frame);

      const fill = new THREE.Mesh(
        new THREE.PlaneGeometry(0.0043, 0.00164),
        mats.lume,
      );
      fill.position.set(b.x, b.y, 0.00234);
      fill.rotation.z = b.rotZ;
      dial.add(fill);
    }
  }

  // =========================================================================
  // 10. DATE DISC (Matte white ring behind dial cutout, 28 centered at rot=0)
  // =========================================================================
  const dateDisc = makeNode('dateDisc');
  {
    const ddGeo = new THREE.RingGeometry(0.0056, 0.0128, 72, 1);
    const pos = ddGeo.attributes.position;
    const uvs = new Float32Array(pos.count * 2);
    // Map numeral ring (canvas rText = 0.39 * size) squarely onto x = 0.0082 m aperture center!
    const rScale = 0.0082 / 0.39;
    for (let i = 0; i < pos.count; i++) {
      uvs[i * 2] = pos.getX(i) / rScale + 0.5;
      uvs[i * 2 + 1] = pos.getY(i) / rScale + 0.5;
    }
    ddGeo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));

    const ddMesh = new THREE.Mesh(ddGeo, mats.dateDisc);
    ddMesh.position.z = 0.0015;
    dateDisc.add(ddMesh);
  }

  // =========================================================================
  // 11. HOUR HAND (18k gold Mercedes hand, 8.3 mm, Y-strut + mat_lume!)
  // =========================================================================
  const hourHand = makeNode('hourHand');
  {
    const zH = 0.00295;
    // Hub
    const hub = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0011, 0.0011, 0.00028, 20).rotateX(Math.PI / 2),
      mats.goldPolished,
    );
    hub.position.z = zH;
    hourHand.add(hub);

    // Shaft along +Y (12:00 at rotZ = 0)
    const shaft = new THREE.Mesh(
      new THREE.BoxGeometry(0.0013, 0.0044, 0.00022),
      mats.goldPolished,
    );
    shaft.position.set(0, 0.0025, zH);
    hourHand.add(shaft);

    const shaftLume = new THREE.Mesh(
      new THREE.PlaneGeometry(0.00062, 0.0028),
      mats.lume,
    );
    shaftLume.position.set(0, 0.0026, zH + 0.00012);
    hourHand.add(shaftLume);

    // Mercedes circle with 3-spoke Y-strut
    const mercFrame = new THREE.Mesh(
      new THREE.TorusGeometry(0.00135, 0.0002, 10, 28),
      mats.goldPolished,
    );
    mercFrame.position.set(0, 0.0056, zH + 0.00002);
    hourHand.add(mercFrame);

    const mercLume = new THREE.Mesh(
      new THREE.CircleGeometry(0.0012, 24),
      mats.lume,
    );
    mercLume.position.set(0, 0.0056, zH + 0.00004);
    hourHand.add(mercLume);

    for (let s = 0; s < 3; s++) {
      const strut = new THREE.Mesh(
        new THREE.BoxGeometry(0.00018, 0.00128, 0.00018),
        mats.goldPolished,
      );
      const ang = (s / 3) * Math.PI * 2;
      strut.position.set(
        Math.sin(ang) * 0.0006,
        0.0056 + Math.cos(ang) * 0.0006,
        zH + 0.00008,
      );
      strut.rotation.z = -ang;
      hourHand.add(strut);
    }

    // Pointer tip
    const tipShape = new THREE.Shape();
    tipShape.moveTo(-0.0006, 0.0067);
    tipShape.lineTo(0.0006, 0.0067);
    tipShape.lineTo(0, 0.0085);
    tipShape.closePath();
    const tip = new THREE.Mesh(
      new THREE.ExtrudeGeometry(tipShape, { depth: 0.0002, bevelEnabled: false }),
      mats.goldPolished,
    );
    tip.position.z = zH - 0.0001;
    hourHand.add(tip);
  }

  // =========================================================================
  // 12. MINUTE HAND (18k gold broad sword, 12.6 mm, continuous lume channel!)
  // =========================================================================
  const minuteHand = makeNode('minuteHand');
  {
    const zM = 0.00338;
    const hub = new THREE.Mesh(
      new THREE.CylinderGeometry(0.00095, 0.00095, 0.00028, 20).rotateX(Math.PI / 2),
      mats.goldPolished,
    );
    hub.position.z = zM;
    minuteHand.add(hub);

    const bladeShape = new THREE.Shape();
    bladeShape.moveTo(-0.00072, 0.0);
    bladeShape.lineTo(0.00072, 0.0);
    bladeShape.lineTo(0.0006, 0.0108);
    bladeShape.lineTo(0, 0.0126);
    bladeShape.lineTo(-0.0006, 0.0108);
    bladeShape.closePath();
    const blade = new THREE.Mesh(
      new THREE.ExtrudeGeometry(bladeShape, { depth: 0.00022, bevelEnabled: false }),
      mats.goldPolished,
    );
    blade.position.z = zM - 0.00011;
    minuteHand.add(blade);

    const lumeStrip = new THREE.Mesh(
      new THREE.PlaneGeometry(0.00062, 0.0086),
      mats.lume,
    );
    lumeStrip.position.set(0, 0.0062, zM + 0.00012);
    minuteHand.add(lumeStrip);
  }

  // =========================================================================
  // 13. SECONDS HAND (Lollipop near 70% outer third, counterweight, domed cap!)
  // =========================================================================
  const secondsHand = makeNode('secondsHand');
  {
    const zS = 0.00378;
    // Closed domed yellow gold central pinion cap
    const capGeo = new THREE.SphereGeometry(0.00078, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.55);
    capGeo.rotateX(Math.PI / 2);
    const cap = new THREE.Mesh(capGeo, mats.goldPolished);
    cap.position.z = zS - 0.0001;
    secondsHand.add(cap);

    // Tapered wire needle (-4.0 mm counterweight to +12.6 mm tip)
    const needle = new THREE.Mesh(
      new THREE.BoxGeometry(0.00022, 0.0166, 0.00014),
      mats.goldPolished,
    );
    needle.position.set(0, 0.0043, zS);
    secondsHand.add(needle);

    // Counterweight round tail disc
    const tail = new THREE.Mesh(
      new THREE.CylinderGeometry(0.00078, 0.00078, 0.00014, 18).rotateX(Math.PI / 2),
      mats.goldPolished,
    );
    tail.position.set(0, -0.0040, zS);
    secondsHand.add(tail);

    // Lollipop at EXACTLY ~70% outer third (y = 0.0088 m out of 0.0126 m!)
    const lolliRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.00072, 0.00015, 10, 24),
      mats.goldPolished,
    );
    lolliRing.position.set(0, 0.0088, zS);
    secondsHand.add(lolliRing);

    const lolliLume = new THREE.Mesh(
      new THREE.CircleGeometry(0.00062, 20),
      mats.lume,
    );
    lolliLume.position.set(0, 0.0088, zS + 0.00004);
    secondsHand.add(lolliLume);
  }

  // =========================================================================
  // 14. CROWN (18k gold Triplock, Ø7.0 mm, 24 flutes, coronet + small-LARGE-small dots!)
  // =========================================================================
  const crown = makeNode('crown');
  {
    const crownGroup = new THREE.Group();
    crownGroup.position.set(0.0216, 0, -0.0012);
    // Orient coronet upright along +Y (or +Z face-up in hero!)
    crownGroup.rotation.set(0, Math.PI / 2, Math.PI / 2);

    const cBodyGeo = createFlutedRingGeometry(24, 0.0035, 0.00048, 0.0012, 0.0034, 4);
    const cBody = new THREE.Mesh(cBodyGeo, mats.goldPolished);
    crownGroup.add(cBody);

    // Slightly domed outer mirror-polished face
    const domeGeo = new THREE.CylinderGeometry(0.0031, 0.00342, 0.00075, 36);
    domeGeo.rotateX(Math.PI / 2);
    const dome = new THREE.Mesh(domeGeo, mats.goldPolished);
    dome.position.z = 0.0019;
    crownGroup.add(dome);

    // Raised 5-point Rolex coronet on crown end-face
    const cCoronet = buildCoronet3D(0.0024, 0.00028, mats.goldPolished);
    cCoronet.position.set(0, 0.00045, 0.00232);
    crownGroup.add(cCoronet);

    // EXACT 18 ct gold Triplock triple-dot code: small — LARGE — small!
    const dotSpecs = [
      { x: -0.00095, y: -0.00112, r: 0.00022 },
      { x: 0.0, y: -0.00122, r: 0.00039 }, // LARGE center dot!
      { x: 0.00095, y: -0.00112, r: 0.00022 },
    ];
    for (const d of dotSpecs) {
      const dot = new THREE.Mesh(
        new THREE.SphereGeometry(d.r, 12, 10),
        mats.goldPolished,
      );
      dot.scale.z = 0.6;
      dot.position.set(d.x, d.y, 0.00228);
      crownGroup.add(dot);
    }

    crown.add(crownGroup);
  }

  // =========================================================================
  // 15. TUBE (Ref. 24-7030 Triplock threaded steel case tube along +X)
  // =========================================================================
  const tube = makeNode('tube');
  {
    const tCyl = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0024, 0.0024, 0.0056, 32).rotateZ(Math.PI / 2),
      mats.steelPolished,
    );
    tCyl.position.set(0.0188, 0, -0.0012);
    tube.add(tCyl);

    // Visible screw thread ridges when crown unscrews
    for (let i = 0; i < 6; i++) {
      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(0.00248, 0.00014, 8, 28).rotateY(Math.PI / 2),
        mats.steelBrushed,
      );
      ring.position.set(0.0188 + i * 0.00046, 0, -0.0012);
      tube.add(ring);
    }
  }

  // =========================================================================
  // 16. STEM (Winding stem shaft coupling crown to movement)
  // =========================================================================
  const stem = makeNode('stem');
  {
    const sCyl = new THREE.Mesh(
      new THREE.CylinderGeometry(0.00052, 0.00052, 0.013, 16).rotateZ(Math.PI / 2),
      mats.escapeSteel,
    );
    sCyl.position.set(0.0148, 0, -0.0012);
    stem.add(sCyl);
  }

  // =========================================================================
  // 17. SEALS (Triple-waterproofness tube O-rings + crystal gasket)
  // =========================================================================
  const seals = makeNode('seals');
  {
    for (const sx of [0.0178, 0.0195, 0.0211]) {
      const oRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.0025, 0.00022, 10, 28).rotateY(Math.PI / 2),
        mats.rubberSeal,
      );
      oRing.position.set(sx, 0, -0.0012);
      seals.add(oRing);
    }
    const cryGasket = new THREE.Mesh(
      new THREE.TorusGeometry(0.01455, 0.00025, 10, 64),
      mats.rubberSeal,
    );
    cryGasket.position.z = 0.0040;
    seals.add(cryGasket);
  }

  // =========================================================================
  // 18-25. APPROXIMATED CALIBRE 3235 MOVEMENT (Ø28.50 mm × 6.18 mm, NO electronics!)
  // =========================================================================
  const mainplate = makeNode('mainplate');
  {
    const mp = new THREE.Mesh(
      new THREE.CylinderGeometry(0.01425, 0.01425, 0.0018, 64).rotateX(Math.PI / 2),
      mats.perlage,
    );
    mp.position.z = 0.0001;
    mainplate.add(mp);
  }

  const calendar = makeNode('calendar');
  {
    const star = buildGearWheel(0.0112, 31, 0.00035, 5, mats.escapeSteel);
    star.position.z = 0.00105;
    calendar.add(star);

    const finger = buildGearWheel(0.0036, 12, 0.00032, 3, mats.brassGear);
    finger.position.set(0.0068, 0.0055, 0.0011);
    calendar.add(finger);
  }

  const barrel = makeNode('barrel');
  {
    const bGroup = new THREE.Group();
    bGroup.position.set(-0.0052, 0.0048, -0.0014);
    bGroup.add(buildGearWheel(0.0058, 36, 0.0019, 1, mats.steelBrushed));
    const ratchet = buildGearWheel(0.0052, 28, 0.0004, 1, mats.escapeSteel);
    ratchet.position.z = -0.0012;
    bGroup.add(ratchet);
    barrel.add(bGroup);
  }

  const gearTrain = makeNode('gearTrain');
  {
    const g1 = buildGearWheel(0.0046, 26, 0.00045, 5, mats.brassGear);
    g1.position.set(0, 0, -0.0018);
    gearTrain.add(g1);

    const g2 = buildGearWheel(0.0038, 22, 0.0004, 4, mats.brassGear);
    g2.position.set(0.0054, 0.0018, -0.0020);
    gearTrain.add(g2);

    const g3 = buildGearWheel(0.0031, 18, 0.00038, 4, mats.brassGear);
    g3.position.set(0.0038, -0.0046, -0.0022);
    gearTrain.add(g3);
  }

  const escapement = makeNode('escapement');
  {
    const esc = buildGearWheel(0.0027, 15, 0.00035, 3, mats.escapeSteel);
    esc.position.set(0.0062, -0.0062, -0.0024);
    escapement.add(esc);

    const rubyPallet = new THREE.Mesh(
      new THREE.BoxGeometry(0.0006, 0.0022, 0.0003),
      mats.rubyJewel,
    );
    rubyPallet.position.set(0.0028, -0.0070, -0.0024);
    rubyPallet.rotation.z = 0.5;
    escapement.add(rubyPallet);
  }

  const balance = makeNode('balance');
  {
    const balGroup = new THREE.Group();
    balGroup.position.set(-0.0042, -0.0068, -0.0026);
    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(0.0049, 0.00042, 12, 48),
      mats.goldPolished,
    );
    balGroup.add(rim);

    // 4 spokes + Microstella weights
    for (let s = 0; s < 4; s++) {
      const sp = new THREE.Mesh(
        new THREE.BoxGeometry(0.00045, 0.0094, 0.00028),
        mats.goldPolished,
      );
      sp.rotation.z = (s * Math.PI) / 2;
      balGroup.add(sp);
    }

    // Electric-BLUE Parachrom hairspring spiral!
    const spiralPts: THREE.Vector3[] = [];
    for (let i = 0; i <= 140; i++) {
      const t = i / 140;
      const ang = t * Math.PI * 10;
      const r = 0.0008 + t * 0.0029;
      spiralPts.push(new THREE.Vector3(Math.cos(ang) * r, Math.sin(ang) * r, -0.00018));
    }
    const spiralCurve = new THREE.CatmullRomCurve3(spiralPts);
    const hairspring = new THREE.Mesh(
      new THREE.TubeGeometry(spiralCurve, 120, 0.00009, 5, false),
      mats.parachromBlue,
    );
    balGroup.add(hairspring);

    // Paraflex shock absorber ruby cap
    const shock = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0009, 0.0009, 0.00035, 16).rotateX(Math.PI / 2),
      mats.goldPolished,
    );
    shock.position.z = -0.00045;
    balGroup.add(shock);

    const jewel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.00055, 0.00055, 0.00042, 16).rotateX(Math.PI / 2),
      mats.rubyJewel,
    );
    jewel.position.z = -0.0005;
    balGroup.add(jewel);

    balance.add(balGroup);
  }

  const bridges = makeNode('bridges');
  {
    // Main upper multi-bridge plate (rhodium sunray w/ UV text)
    const brShape = new THREE.Shape();
    brShape.absarc(0, 0, 0.0138, -0.25, Math.PI + 0.55, false);
    brShape.quadraticCurveTo(0.002, -0.003, 0.0134, -0.003);
    brShape.closePath();
    const brGeo = new THREE.ExtrudeGeometry(brShape, {
      depth: 0.0012,
      bevelEnabled: true,
      bevelSize: 0.0002,
      bevelThickness: 0.00018,
      bevelSegments: 2,
    });
    const pos = brGeo.attributes.position;
    const uvs = new Float32Array(pos.count * 2);
    for (let i = 0; i < pos.count; i++) {
      uvs[i * 2] = pos.getX(i) / 0.028 + 0.5;
      uvs[i * 2 + 1] = pos.getY(i) / 0.028 + 0.5;
    }
    brGeo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    const brMesh = new THREE.Mesh(brGeo, mats.bridgeRhodium);
    brMesh.position.z = -0.0038;
    bridges.add(brMesh);

    // Full traversing balance bridge
    const balBridge = new THREE.Mesh(
      new THREE.BoxGeometry(0.019, 0.0034, 0.0008),
      mats.bridgeRhodium,
    );
    balBridge.position.set(-0.0025, -0.0068, -0.0034);
    balBridge.rotation.z = 0.22;
    bridges.add(balBridge);

    // Tucked red anodized reversing wheel (authentic Cal. 3235 cue, NOT giant comic gear!)
    const redWheel = buildGearWheel(0.0024, 16, 0.0004, 3, mats.redReverser);
    redWheel.position.set(0.0072, 0.0052, -0.0028);
    bridges.add(redWheel);

    // Ruby bearing jewels & polished slotted screws
    const jewelCoords: Array<[number, number]> = [
      [0.0, 0.0],
      [-0.0052, 0.0048],
      [0.0054, 0.0018],
      [0.0038, -0.0046],
      [0.0062, -0.0062],
    ];
    for (const [jx, jy] of jewelCoords) {
      const rJewel = new THREE.Mesh(
        new THREE.CylinderGeometry(0.00062, 0.00062, 0.0004, 14).rotateX(Math.PI / 2),
        mats.rubyJewel,
      );
      rJewel.position.set(jx, jy, -0.0039);
      bridges.add(rJewel);
    }
  }

  // ROTOR — STRICTLY REAR-MOST MOVEMENT LAYER (closest to caseback!)
  const rotor = makeNode('rotor');
  {
    const rotShape = new THREE.Shape();
    rotShape.absarc(0, 0, 0.0139, Math.PI * 0.92, Math.PI * 2.08, false);
    rotShape.absarc(0, 0, 0.0092, Math.PI * 2.08, Math.PI * 0.92, true);
    rotShape.closePath();

    const outerArcGeo = new THREE.ExtrudeGeometry(rotShape, {
      depth: 0.0009,
      bevelEnabled: true,
      bevelSize: 0.00018,
      bevelThickness: 0.00014,
      bevelSegments: 2,
      curveSegments: 48,
    });
    const outerArc = new THREE.Mesh(outerArcGeo, mats.steelBrushedCircular);
    outerArc.position.z = -0.00485;
    rotor.add(outerArc);

    // 3 arched monobloc cut-out spokes meeting ball-bearing hub
    for (const ang of [Math.PI * 1.15, Math.PI * 1.5, Math.PI * 1.85]) {
      const spoke = new THREE.Mesh(
        new THREE.BoxGeometry(0.0020, 0.0086, 0.00055),
        mats.steelPolished,
      );
      spoke.position.set(Math.cos(ang) * 0.0056, Math.sin(ang) * 0.0056, -0.0044);
      spoke.rotation.z = ang - Math.PI / 2;
      rotor.add(spoke);
    }

    // Central ball-bearing race (7 steel balls!) + tri-lobe nut
    const bearingRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.0020, 0.00038, 10, 28),
      mats.steelPolished,
    );
    bearingRing.position.z = -0.0044;
    rotor.add(bearingRing);
    for (let b = 0; b < 7; b++) {
      const ba = (b / 7) * Math.PI * 2;
      const ball = new THREE.Mesh(
        new THREE.SphereGeometry(0.00028, 10, 8),
        mats.steelPolished,
      );
      ball.position.set(Math.cos(ba) * 0.0020, Math.sin(ba) * 0.0020, -0.0047);
      rotor.add(ball);
    }

    // Gold engraved 5-point coronet on weighted rim
    const rCor = buildCoronet3D(0.0028, 0.00025, mats.goldPolished);
    rCor.rotation.y = Math.PI;
    rCor.position.set(0, -0.0114, -0.0050);
    rotor.add(rCor);
  }

  // =========================================================================
  // 26. BRACELET LINKS (2 SELs + 11 solid 3-piece Oyster links in smooth closed loop!)
  // =========================================================================
  const braceletLinks = makeNode('braceletLinks');
  const clasp = makeNode('clasp');

  {
    const make3PieceLink = (
      totalWidth: number,
      pitch: number,
      thickness: number,
      hasScrew: boolean,
    ): THREE.Group => {
      const lg = new THREE.Group();
      const centerW = totalWidth * 0.40;
      const outerW = (totalWidth - centerW) * 0.5 - 0.00018;

      const outerGeo = new THREE.BoxGeometry(outerW, pitch * 0.94, thickness);
      const centerGeo = new THREE.BoxGeometry(centerW, pitch * 0.95, thickness * 1.03);

      const leftOuter = new THREE.Mesh(outerGeo, [
        mats.steelPolished,
        mats.steelPolished,
        mats.steelBrushed,
        mats.steelBrushed,
        mats.steelBrushed,
        mats.steelBrushed,
      ]);
      leftOuter.position.x = -(centerW * 0.5 + 0.00018 + outerW * 0.5);
      lg.add(leftOuter);

      const rightOuter = leftOuter.clone();
      rightOuter.position.x = centerW * 0.5 + 0.00018 + outerW * 0.5;
      lg.add(rightOuter);

      const centerGold = new THREE.Mesh(centerGeo, mats.goldPolished);
      lg.add(centerGold);

      if (hasScrew) {
        const screwGeo = new THREE.CylinderGeometry(0.00072, 0.00072, 0.00025, 14).rotateZ(Math.PI / 2);
        for (const sx of [-1, 1]) {
          const screw = new THREE.Mesh(screwGeo, mats.steelPolished);
          screw.position.x = sx * (totalWidth * 0.5 + 0.00002);
          lg.add(screw);
        }
      }
      return lg;
    };

    // Smooth closed oval wrist loop connecting 12h SEL -> 6 links -> clasp -> 5 links -> 6h SEL!
    const topCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.0218, -0.0018),
      new THREE.Vector3(0, 0.0258, -0.0150),
      new THREE.Vector3(0, 0.0246, -0.0365),
      new THREE.Vector3(0, 0.0175, -0.0525),
      new THREE.Vector3(0, 0.0095, -0.0575),
    ]);
    const botCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, -0.0218, -0.0018),
      new THREE.Vector3(0, -0.0258, -0.0150),
      new THREE.Vector3(0, -0.0246, -0.0365),
      new THREE.Vector3(0, -0.0175, -0.0510),
      new THREE.Vector3(0, -0.0095, -0.0565),
    ]);

    const placeLinksAlong = (
      curve: THREE.CatmullRomCurve3,
      count: number,
      widthStart: number,
      widthEnd: number,
    ) => {
      const length = curve.getLength();
      const segPitch = length / count;
      const up = new THREE.Vector3(0, 1, 0);
      const xAxis = new THREE.Vector3(1, 0, 0);

      for (let i = 0; i < count; i++) {
        const t = (i + 0.5) / count;
        const pt = curve.getPointAt(t);
        const tangent = curve.getTangentAt(t).normalize();
        const w = THREE.MathUtils.lerp(widthStart, widthEnd, t);
        const link = make3PieceLink(w, segPitch * 1.04, 0.0033, i > 0);
        link.position.copy(pt);
        // Local +Y follows curve tangent, local +X stays world +X!
        const zNormal = new THREE.Vector3().crossVectors(xAxis, tangent).normalize();
        const m = new THREE.Matrix4().makeBasis(xAxis, tangent, zNormal);
        link.quaternion.setFromRotationMatrix(m);
        if (tangent.lengthSq() < 1e-6) link.quaternion.setFromUnitVectors(up, tangent);
        braceletLinks.add(link);
      }
    };

    // 2 Solid End Links (flush between 21 mm lugs!)
    for (const s of [1, -1]) {
      const sel = make3PieceLink(LUG_WIDTH_M - 0.0002, 0.0074, 0.0044, false);
      sel.position.set(0, s * 0.0196, -0.0018);
      sel.rotation.x = s * -0.35;
      braceletLinks.add(sel);
    }

    // 6 removable links on 12h side, 5 on 6h side (taper 21.0 -> 16.4 mm!)
    placeLinksAlong(topCurve, 6, 0.0208, 0.0165);
    placeLinksAlong(botCurve, 5, 0.0208, 0.0165);

    // =========================================================================
    // 27. CLASP (Oysterlock safety clasp ~45 mm curved + gold center stripe + coronet + Glidelock!)
    // =========================================================================
    const claspWrap = new THREE.Group();
    claspWrap.position.set(0, 0.0, -0.0588);

    // Outer cover brushed steel outer rails + mirror-polished 18k yellow gold center stripe
    const cw = 0.0188;
    const ch = 0.022;
    const outerRailW = cw * 0.29;
    const goldStripeW = cw * 0.42;

    const railGeo = new THREE.BoxGeometry(outerRailW, ch, 0.0022);
    const lRail = new THREE.Mesh(railGeo, mats.steelBrushed);
    lRail.position.x = -(goldStripeW * 0.5 + outerRailW * 0.5);
    claspWrap.add(lRail);

    const rRail = lRail.clone();
    rRail.position.x = goldStripeW * 0.5 + outerRailW * 0.5;
    claspWrap.add(rRail);

    const goldStripe = new THREE.Mesh(
      new THREE.BoxGeometry(goldStripeW, ch * 1.02, 0.0025),
      mats.goldPolished,
    );
    claspWrap.add(goldStripe);

    // Side polished box flanks closing clasp cover cleanly
    const sideGeo = new THREE.BoxGeometry(0.0012, ch * 0.96, 0.0068);
    for (const sx of [-1, 1]) {
      const sideWall = new THREE.Mesh(sideGeo, mats.steelPolished);
      sideWall.position.set(sx * (cw * 0.5 - 0.0005), 0, 0.0026);
      claspWrap.add(sideWall);
    }

    // Raised 3D 18k yellow gold Rolex coronet on flip-lock safety catch (facing rear -Z!)
    const claspCoronet = buildCoronet3D(0.0046, 0.0005, mats.goldPolished);
    claspCoronet.rotation.y = Math.PI;
    claspCoronet.position.set(0, 0.0022, -0.0015);
    claspWrap.add(claspCoronet);

    // Interior Glidelock sliding rack with 10 crisp 2 mm detent notches (dark matte milled steel)
    const rackPlate = new THREE.Mesh(
      new THREE.BoxGeometry(0.0145, 0.019, 0.0012),
      mats.matteDarkMetal,
    );
    rackPlate.position.z = 0.0026;
    claspWrap.add(rackPlate);

    for (let n = 0; n < 10; n++) {
      const tooth = new THREE.Mesh(
        new THREE.BoxGeometry(0.0125, 0.0008, 0.0012),
        mats.steelPolished,
      );
      tooth.position.set(0, -0.0081 + n * 0.0018, 0.0033);
      claspWrap.add(tooth);
    }

    clasp.add(claspWrap);
  }

  return {
    root,
    dispose: () => {
      root.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry?.dispose();
        }
      });
      mats.dispose();
    },
  };
}
