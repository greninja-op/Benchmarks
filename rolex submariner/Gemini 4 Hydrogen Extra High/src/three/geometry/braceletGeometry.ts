import * as THREE from 'three';

export interface LinkTransform {
  position: [number, number, number];
  rotationX: number;
  widthScale: number;
  half: 1 | -1; // +1 = 12 o'clock side, -1 = 6 o'clock side
}

export interface BraceletGeometries {
  endLinksSteel: THREE.BufferGeometry;
  endLinksGold: THREE.BufferGeometry;
  outerSteelLinksUnit: THREE.BufferGeometry;
  centerGoldLinkUnit: THREE.BufferGeometry;
  linkTransforms: LinkTransform[];
  claspSteel: THREE.BufferGeometry;
  claspGold: THREE.BufferGeometry;
  deployantBladeUnit: THREE.BufferGeometry;
  dispose: () => void;
}

/**
 * Sculpted Rolex Oyster link cross-section (gently cambered outer top + smooth beveled shoulders + metric brushed UVs).
 * Builds Shape with X = thickness `d` and Y = length `h`, extrudes along Z by width `w`,
 * then rotates +90 deg around Y so final bounding dimensions are:
 * X = w (width across wrist), Y = h (link pitch length), Z = d (radial thickness).
 */
function roundedLinkBlock(w: number, h: number, d: number, camber = 0.00036): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  const hh = h / 2;
  const hd = d / 2;
  const r = Math.min(hd * 0.45, hh * 0.30);
  shape.moveTo(-hd + r, -hh);
  shape.lineTo(hd - r, -hh);
  shape.quadraticCurveTo(hd, -hh, hd, -hh + r);
  // Smooth convex barrel camber along the outer face (+hd) for seamless brushed reflections
  shape.quadraticCurveTo(hd + camber, 0, hd, hh - r);
  shape.quadraticCurveTo(hd, hh, hd - r, hh);
  shape.lineTo(-hd + r, hh);
  shape.quadraticCurveTo(-hd, hh, -hd, hh - r);
  shape.lineTo(-hd, -hh + r);
  shape.quadraticCurveTo(-hd, -hh, -hd + r, -hh);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: w,
    bevelEnabled: true,
    bevelSegments: 3,
    steps: 1,
    bevelSize: 0.00022,
    bevelThickness: 0.00020,
    curveSegments: 8,
  });
  geo.rotateY(-Math.PI / 2);
  geo.translate(w / 2, 0, 0);

  // Planar metric UVs for consistent directional Oystersteel satin brushing across every link
  const p = geo.attributes.position!;
  const u = geo.attributes.uv!;
  for (let i = 0; i < p.count; i++) {
    u.setXY(i, p.getX(i) * 80, (p.getY(i) + p.getZ(i)) * 80);
  }
  u.needsUpdate = true;
  return geo;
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

export function createBraceletGeometries(): BraceletGeometries {
  // 1. Flush Curved Solid End Links (SEL) tucked seamlessly inside the 21mm lug pocket (zero protruding square tabs)
  const endSteelParts: THREE.BufferGeometry[] = [];
  const endGoldParts: THREE.BufferGeometry[] = [];

  for (const sy of [1, -1] as const) {
    for (const sx of [-1, 1] as const) {
      const wing = roundedLinkBlock(0.00585, 0.0048, 0.0031, 0.00024);
      wing.translate(sx * 0.00742, 0, 0);
      wing.rotateX(sy * -0.28);
      wing.translate(0, sy * 0.0206, -0.0018);
      endSteelParts.push(wing);

      // Curved inner pocket filler tucked cleanly below bezel & inside lug walls
      const xIn = sx === -1 ? -0.01038 : 0.00450;
      const xOut = sx === -1 ? -0.00450 : 0.01038;
      const xMid = (xIn + xOut) * 0.5;
      const yArcIn = Math.sqrt(Math.max(0.0001, 0.0182 * 0.0182 - xIn * xIn));
      const yArcMid = Math.sqrt(Math.max(0.0001, 0.0182 * 0.0182 - xMid * xMid));
      const yArcOut = Math.sqrt(Math.max(0.0001, 0.0182 * 0.0182 - xOut * xOut));
      const yOuter = 0.0200;
      const fill = new THREE.Shape();
      fill.moveTo(xIn, yArcIn * sy);
      fill.quadraticCurveTo(xMid, yArcMid * sy, xOut, yArcOut * sy);
      fill.lineTo(xOut, yOuter * sy);
      fill.lineTo(xIn, yOuter * sy);
      fill.closePath();
      const fillExtr = new THREE.ExtrudeGeometry(fill, {
        depth: 0.0026,
        bevelEnabled: true,
        bevelSize: 0.00010,
        bevelThickness: 0.00010,
        bevelSegments: 2,
      });
      fillExtr.translate(0, 0, -0.0037);
      endSteelParts.push(fillExtr);
    }

    const center = roundedLinkBlock(0.0088, 0.0050, 0.0033, 0.00028);
    center.rotateX(sy * -0.28);
    center.translate(0, sy * 0.0205, -0.0017);
    endGoldParts.push(center);

    const cFill = roundedLinkBlock(0.0088, 0.0038, 0.0028, 0.00018);
    cFill.rotateX(sy * -0.14);
    cFill.translate(0, sy * 0.0182, -0.0021);
    endGoldParts.push(cFill);
  }
  const endLinksSteel = mergeList(endSteelParts);
  const endLinksGold = mergeList(endGoldParts);
  endSteelParts.forEach((g) => g.dispose());
  endGoldParts.forEach((g) => g.dispose());

  // 2. Unit Oyster Link (15 articulated links per side -> crisp inter-link bevel grooves + recessed joint pin)
  const leftOuter = roundedLinkBlock(0.00585, 0.00445, 0.00295, 0.00038);
  leftOuter.translate(-0.00745, 0, 0);
  const rightOuter = roundedLinkBlock(0.00585, 0.00445, 0.00295, 0.00038);
  rightOuter.translate(0.00745, 0, 0);
  const pinL = new THREE.CylinderGeometry(0.00026, 0.00026, 0.00016, 12);
  pinL.rotateZ(Math.PI / 2);
  pinL.translate(-0.01028, 0, 0);
  const pinR = new THREE.CylinderGeometry(0.00026, 0.00026, 0.00016, 12);
  pinR.rotateZ(Math.PI / 2);
  pinR.translate(0.01028, 0, 0);
  // Subtle slim inner joint barrel prevents light leaks without poking past curved link shoulders
  const jointPin = new THREE.CylinderGeometry(0.00056, 0.00056, 0.0184, 12);
  jointPin.rotateZ(Math.PI / 2);
  jointPin.translate(0, 0.0022, 0);

  const outerSteelLinksUnit = mergeList([leftOuter, rightOuter, pinL, pinR, jointPin]);
  leftOuter.dispose();
  rightOuter.dispose();
  pinL.dispose();
  pinR.dispose();
  jointPin.dispose();

  const centerGoldLinkUnit = roundedLinkBlock(0.0089, 0.00455, 0.00320, 0.00040);

  // 3. Smooth Ergonomic Elliptical Wrist Loop Curve (88.4mm height, 49mm depth -> graceful continuous taper, zero boxy corners)
  const loopCurve = new THREE.CatmullRomCurve3(
    [
      new THREE.Vector3(0, 0.0230, -0.0024),
      new THREE.Vector3(0, 0.0365, -0.0076),
      new THREE.Vector3(0, 0.0442, -0.0188),
      new THREE.Vector3(0, 0.0382, -0.0358),
      new THREE.Vector3(0, 0.0215, -0.0472),
      new THREE.Vector3(0, 0.0, -0.0496),
      new THREE.Vector3(0, -0.0215, -0.0472),
      new THREE.Vector3(0, -0.0382, -0.0358),
      new THREE.Vector3(0, -0.0442, -0.0188),
      new THREE.Vector3(0, -0.0365, -0.0076),
      new THREE.Vector3(0, -0.0230, -0.0024),
    ],
    false,
    'catmullrom',
    0.5
  );

  const linkTransforms: LinkTransform[] = [];
  const perSide = 15;
  for (let i = 0; i < perSide; i++) {
    const t = THREE.MathUtils.lerp(0.014, 0.392, i / (perSide - 1));
    const pt = loopCurve.getPointAt(t);
    const tan = loopCurve.getTangentAt(t);
    const rotX = Math.atan2(tan.z, tan.y);
    // Noticeable Rolex Oyster taper across the visible top/bottom 6 links down to 15.6mm (0.745x) at clasp
    const taper = Math.pow(THREE.MathUtils.clamp(t / 0.38, 0, 1), 0.74);
    const widthScale = THREE.MathUtils.lerp(0.99, 0.745, taper);
    linkTransforms.push({
      position: [pt.x, pt.y, pt.z],
      rotationX: rotX,
      widthScale,
      half: 1,
    });
  }
  for (let i = 0; i < perSide; i++) {
    const t = THREE.MathUtils.lerp(0.608, 0.986, i / (perSide - 1));
    const pt = loopCurve.getPointAt(t);
    const tan = loopCurve.getTangentAt(t);
    const rotX = Math.atan2(tan.z, tan.y);
    const taper = Math.pow(THREE.MathUtils.clamp((1 - t) / 0.38, 0, 1), 0.74);
    const widthScale = THREE.MathUtils.lerp(0.99, 0.745, taper);
    linkTransforms.push({
      position: [pt.x, pt.y, pt.z],
      rotationX: rotX,
      widthScale,
      half: -1,
    });
  }

  // 4. Curved Flush Tapered Oysterlock Clasp contoured directly along loopCurve (t=0.376..0.624) for ZERO rear clasp gap!
  const buildCurvedClaspPlate = (
    width: number,
    thickness: number,
    tStart: number,
    tEnd: number,
    zOffset = 0
  ): THREE.BufferGeometry => {
    const samples = 24;
    const shape = new THREE.Shape();
    const outerPts: Array<[number, number]> = [];
    const innerPts: Array<[number, number]> = [];
    for (let s = 0; s <= samples; s++) {
      const t = THREE.MathUtils.lerp(tStart, tEnd, s / samples);
      const pt = loopCurve.getPointAt(t);
      const tan = loopCurve.getTangentAt(t).normalize();
      // Normal pointing outward toward -Z in YZ plane (tan is +Y -> -Y, so (-tan.z, tan.y) points outward!)
      const nz = tan.y;
      const ny = -tan.z;
      const len = Math.hypot(ny, nz) || 1;
      const nny = ny / len;
      const nnz = nz / len;
      const baseZ = pt.z + 0.048 + zOffset;
      const baseY = pt.y;
      outerPts.push([baseZ + nnz * (thickness * 0.5), baseY + nny * (thickness * 0.5)]);
      innerPts.push([baseZ - nnz * (thickness * 0.5), baseY - nny * (thickness * 0.5)]);
    }
    shape.moveTo(outerPts[0]![0], outerPts[0]![1]);
    for (let i = 1; i < outerPts.length; i++) {
      shape.lineTo(outerPts[i]![0], outerPts[i]![1]);
    }
    for (let i = innerPts.length - 1; i >= 0; i--) {
      shape.lineTo(innerPts[i]![0], innerPts[i]![1]);
    }
    shape.closePath();

    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: width,
      bevelEnabled: true,
      bevelSize: 0.00022,
      bevelThickness: 0.00022,
      bevelSegments: 3,
    });
    geo.rotateY(-Math.PI / 2);
    geo.translate(width / 2, 0, 0);
    const p = geo.attributes.position!;
    const u = geo.attributes.uv!;
    for (let i = 0; i < p.count; i++) {
      u.setXY(i, p.getX(i) * 80, (p.getY(i) + p.getZ(i)) * 80);
    }
    u.needsUpdate = true;
    return geo;
  };

  const claspBody = buildCurvedClaspPlate(0.0156, 0.0026, 0.382, 0.618, 0.0);
  const safetyCatch = buildCurvedClaspPlate(0.0152, 0.0018, 0.386, 0.442, -0.0010);
  const glidelockRail = buildCurvedClaspPlate(0.0122, 0.0010, 0.415, 0.585, 0.0013);
  const claspSteel = mergeList([claspBody, safetyCatch, glidelockRail]);
  claspBody.dispose();
  safetyCatch.dispose();
  glidelockRail.dispose();

  const claspGoldStrip = buildCurvedClaspPlate(0.0066, 0.0028, 0.380, 0.620, 0.0);
  const claspCrest = buildCurvedClaspPlate(0.0022, 0.0007, 0.402, 0.422, -0.0018);
  const claspGold = mergeList([claspGoldStrip, claspCrest]);
  claspGoldStrip.dispose();
  claspCrest.dispose();

  // 5. Folding Oysterlock Deployant Blade (0.0095 m exact hinge-to-hinge span bridging opened clasp seamlessly)
  const bladeBody = roundedLinkBlock(0.0118, 0.0095, 0.0011, 0.00006);
  bladeBody.translate(0, 0.00475, 0);
  const hingePinA = new THREE.CylinderGeometry(0.00058, 0.00058, 0.0136, 12);
  hingePinA.rotateZ(Math.PI / 2);
  const hingePinB = new THREE.CylinderGeometry(0.00058, 0.00058, 0.0136, 12);
  hingePinB.rotateZ(Math.PI / 2);
  hingePinB.translate(0, 0.0095, 0);
  const deployantBladeUnit = mergeList([bladeBody, hingePinA, hingePinB]);
  bladeBody.dispose();
  hingePinA.dispose();
  hingePinB.dispose();

  return {
    endLinksSteel,
    endLinksGold,
    outerSteelLinksUnit,
    centerGoldLinkUnit,
    linkTransforms,
    claspSteel,
    claspGold,
    deployantBladeUnit,
    dispose: () => {
      endLinksSteel.dispose();
      endLinksGold.dispose();
      outerSteelLinksUnit.dispose();
      centerGoldLinkUnit.dispose();
      claspSteel.dispose();
      claspGold.dispose();
      deployantBladeUnit.dispose();
    },
  };
}
