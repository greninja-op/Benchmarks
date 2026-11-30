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
    bevelSegments: 5,
    steps: 1,
    bevelSize: 0.00022,
    bevelThickness: 0.00020,
    curveSegments: 12,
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
  // 1. Flush Curved Solid End Links (SEL) contoured to seat seamlessly against the circular Oyster mid-case & 21mm lug pocket
  const endSteelParts: THREE.BufferGeometry[] = [];
  const endGoldParts: THREE.BufferGeometry[] = [];

  for (const sy of [1, -1] as const) {
    // Inner crescent saddle bridging the circular case wall (r=16.5..20.1mm) out to y=21.2mm with zero void
    const saddleSteelShape = new THREE.Shape();
    const yInner = 0.0156;
    const yOuter = 0.0218;
    for (const sx of [-1, 1] as const) {
      const wing = roundedLinkBlock(0.00615, 0.0062, 0.0038, 0.00032);
      wing.translate(sx * 0.00742, 0, 0);
      wing.rotateX(sy * -0.24);
      wing.translate(0, sy * 0.0192, -0.0022);
      endSteelParts.push(wing);

      // Flush inner shoulder filler closing the triangular lug-to-case corner cleanly
      const xIn = sx === -1 ? -0.0105 : 0.00445;
      const xOut = sx === -1 ? -0.00445 : 0.0105;
      const fill = new THREE.Shape();
      fill.moveTo(xIn, yInner * sy);
      fill.lineTo(xOut, yInner * sy);
      fill.lineTo(xOut, yOuter * sy);
      fill.lineTo(xIn, yOuter * sy);
      fill.closePath();
      const fillExtr = new THREE.ExtrudeGeometry(fill, {
        depth: 0.0038,
        bevelEnabled: true,
        bevelSize: 0.00018,
        bevelThickness: 0.00018,
        bevelSegments: 2,
      });
      fillExtr.translate(0, 0, -0.0041);
      endSteelParts.push(fillExtr);
    }
    void saddleSteelShape;

    const center = roundedLinkBlock(0.0090, 0.0064, 0.0040, 0.00036);
    center.rotateX(sy * -0.24);
    center.translate(0, sy * 0.0192, -0.0020);
    endGoldParts.push(center);

    // Inner gold saddle filler matching SEL profile right up to bezel edge
    const cFill = roundedLinkBlock(0.0090, 0.0052, 0.0036, 0.00024);
    cFill.rotateX(sy * -0.10);
    cFill.translate(0, sy * 0.0172, -0.0021);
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
  const pinL = new THREE.CylinderGeometry(0.00028, 0.00028, 0.00018, 12);
  pinL.rotateZ(Math.PI / 2);
  pinL.translate(-0.01028, 0, 0);
  const pinR = new THREE.CylinderGeometry(0.00028, 0.00028, 0.00018, 12);
  pinR.rotateZ(Math.PI / 2);
  pinR.translate(0.01028, 0, 0);
  // Recessed inner joint barrel blocks light leaks while creating a realistic dark shadow seam between links
  const jointPin = new THREE.CylinderGeometry(0.00086, 0.00086, 0.0188, 12);
  jointPin.rotateZ(Math.PI / 2);
  jointPin.translate(0, 0.0026, 0);

  const outerSteelLinksUnit = mergeList([leftOuter, rightOuter, pinL, pinR, jointPin]);
  leftOuter.dispose();
  rightOuter.dispose();
  pinL.dispose();
  pinR.dispose();
  jointPin.dispose();

  const centerGoldLinkUnit = roundedLinkBlock(0.0090, 0.00455, 0.00322, 0.00040);

  // 3. Natural Contoured Wrist Loop Curve (88mm height, 48mm depth -> smooth 5-6 link vertical taper for Phase 11)
  const loopCurve = new THREE.CatmullRomCurve3(
    [
      new THREE.Vector3(0, 0.0222, -0.0032),
      new THREE.Vector3(0, 0.0342, -0.0080),
      new THREE.Vector3(0, 0.0434, -0.0196),
      new THREE.Vector3(0, 0.0384, -0.0362),
      new THREE.Vector3(0, 0.0202, -0.0474),
      new THREE.Vector3(0, -0.0202, -0.0474),
      new THREE.Vector3(0, -0.0384, -0.0362),
      new THREE.Vector3(0, -0.0434, -0.0196),
      new THREE.Vector3(0, -0.0342, -0.0080),
      new THREE.Vector3(0, -0.0222, -0.0032),
    ],
    false,
    'catmullrom',
    0.55
  );

  const linkTransforms: LinkTransform[] = [];
  const perSide = 15;
  for (let i = 0; i < perSide; i++) {
    const t = THREE.MathUtils.lerp(0.012, 0.392, i / (perSide - 1));
    const pt = loopCurve.getPointAt(t);
    const tan = loopCurve.getTangentAt(t);
    const rotX = Math.atan2(tan.z, tan.y);
    const distFromEnds = Math.pow(1 - Math.abs(t - 0.5) * 2, 0.85);
    const widthScale = THREE.MathUtils.lerp(1.0, 0.78, distFromEnds);
    linkTransforms.push({
      position: [pt.x, pt.y, pt.z],
      rotationX: rotX,
      widthScale,
      half: 1,
    });
  }
  for (let i = 0; i < perSide; i++) {
    const t = THREE.MathUtils.lerp(0.608, 0.988, i / (perSide - 1));
    const pt = loopCurve.getPointAt(t);
    const tan = loopCurve.getTangentAt(t);
    const rotX = Math.atan2(tan.z, tan.y);
    const distFromEnds = Math.pow(1 - Math.abs(t - 0.5) * 2, 0.85);
    const widthScale = THREE.MathUtils.lerp(1.0, 0.78, distFromEnds);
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

  const claspBody = buildCurvedClaspPlate(0.0156, 0.0030, 0.372, 0.628, 0.0);
  const safetyCatch = buildCurvedClaspPlate(0.0152, 0.0022, 0.376, 0.440, -0.0011);
  const glidelockRail = buildCurvedClaspPlate(0.0124, 0.0012, 0.405, 0.595, 0.0015);
  const claspSteel = mergeList([claspBody, safetyCatch, glidelockRail]);
  claspBody.dispose();
  safetyCatch.dispose();
  glidelockRail.dispose();

  const claspGoldStrip = buildCurvedClaspPlate(0.0068, 0.0032, 0.370, 0.630, 0.0);
  const claspCrest = buildCurvedClaspPlate(0.0024, 0.0008, 0.398, 0.418, -0.0020);
  const claspGold = mergeList([claspGoldStrip, claspCrest]);
  claspGoldStrip.dispose();
  claspCrest.dispose();

  // 5. Folding Oysterlock Deployant Blade (tucked cleanly inside clasp curve)
  const bladeBody = roundedLinkBlock(0.0124, 0.020, 0.0010, 0.00008);
  bladeBody.translate(0, 0.010, 0);
  const hingePin = new THREE.CylinderGeometry(0.00055, 0.00055, 0.0140, 14);
  hingePin.rotateZ(Math.PI / 2);
  const deployantBladeUnit = mergeList([bladeBody, hingePin]);
  bladeBody.dispose();
  hingePin.dispose();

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
