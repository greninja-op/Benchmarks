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
  geo.rotateY(Math.PI / 2);
  geo.translate(-w / 2, 0, 0);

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
  // 1. Flush Curved Solid End Links (SEL) seated snugly inside the 21mm lug pocket
  const endSteelParts: THREE.BufferGeometry[] = [];
  const endGoldParts: THREE.BufferGeometry[] = [];

  for (const sy of [1, -1] as const) {
    const yPos = sy * 0.0194;
    const tilt = sy * -0.34;
    for (const sx of [-1, 1] as const) {
      const wing = roundedLinkBlock(0.00585, 0.0056, 0.0035, 0.00032);
      wing.translate(sx * 0.00740, 0, 0);
      wing.rotateX(tilt);
      wing.translate(0, yPos, -0.0025);
      endSteelParts.push(wing);
    }
    const center = roundedLinkBlock(0.0090, 0.0058, 0.0038, 0.00036);
    center.rotateX(tilt);
    center.translate(0, yPos, -0.0023);
    endGoldParts.push(center);
  }
  const endLinksSteel = mergeList(endSteelParts);
  const endLinksGold = mergeList(endGoldParts);
  endSteelParts.forEach((g) => g.dispose());
  endGoldParts.forEach((g) => g.dispose());

  // 2. Unit Oyster Link (14 articulated links per side -> crisp inter-link bevel grooves + recessed joint pin)
  const leftOuter = roundedLinkBlock(0.00575, 0.00428, 0.00295, 0.00038);
  leftOuter.translate(-0.00745, 0, 0);
  const rightOuter = roundedLinkBlock(0.00575, 0.00428, 0.00295, 0.00038);
  rightOuter.translate(0.00745, 0, 0);
  const pinL = new THREE.CylinderGeometry(0.00028, 0.00028, 0.00018, 12);
  pinL.rotateZ(Math.PI / 2);
  pinL.translate(-0.01028, 0, 0);
  const pinR = new THREE.CylinderGeometry(0.00028, 0.00028, 0.00018, 12);
  pinR.rotateZ(Math.PI / 2);
  pinR.translate(0.01028, 0, 0);
  // Recessed inner joint barrel blocks light leaks while creating a realistic dark shadow seam between links
  const jointPin = new THREE.CylinderGeometry(0.00084, 0.00084, 0.0188, 12);
  jointPin.rotateZ(Math.PI / 2);
  jointPin.translate(0, 0.00252, 0);

  const outerSteelLinksUnit = mergeList([leftOuter, rightOuter, pinL, pinR, jointPin]);
  leftOuter.dispose();
  rightOuter.dispose();
  pinL.dispose();
  pinR.dispose();
  jointPin.dispose();

  const centerGoldLinkUnit = roundedLinkBlock(0.0090, 0.00438, 0.00322, 0.00040);

  // 3. Natural Contoured Wrist Loop Curve (78mm height, 48mm depth -> heroic watch-to-bracelet proportion)
  const loopCurve = new THREE.CatmullRomCurve3(
    [
      new THREE.Vector3(0, 0.0222, -0.0034),
      new THREE.Vector3(0, 0.0324, -0.0086),
      new THREE.Vector3(0, 0.0388, -0.0208),
      new THREE.Vector3(0, 0.0342, -0.0368),
      new THREE.Vector3(0, 0.0190, -0.0478),
      new THREE.Vector3(0, -0.0190, -0.0478),
      new THREE.Vector3(0, -0.0342, -0.0368),
      new THREE.Vector3(0, -0.0388, -0.0208),
      new THREE.Vector3(0, -0.0324, -0.0086),
      new THREE.Vector3(0, -0.0222, -0.0034),
    ],
    false,
    'catmullrom',
    0.55
  );

  const linkTransforms: LinkTransform[] = [];
  const perSide = 14;
  for (let i = 0; i < perSide; i++) {
    const t = THREE.MathUtils.lerp(0.014, 0.398, i / (perSide - 1));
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
    const t = THREE.MathUtils.lerp(0.602, 0.986, i / (perSide - 1));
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

  // 4. Sleek Flush Tapered Oysterlock Clasp (sized dynamically to bridge t=0.398..0.602 with zero gap!)
  const claspTopPt = loopCurve.getPointAt(0.398);
  const claspSpan = Math.abs(claspTopPt.y) * 2 + 0.0028;
  const claspBody = roundedLinkBlock(0.0156, claspSpan, 0.0031, 0.00022);
  const safetyCatch = roundedLinkBlock(0.0152, 0.0068, 0.0033, 0.00018);
  safetyCatch.translate(0, claspSpan * 0.38, -0.0003);
  const glidelockRail = roundedLinkBlock(0.0124, claspSpan * 0.82, 0.0010, 0.00008);
  glidelockRail.translate(0, 0, 0.0017);
  const claspSteel = mergeList([claspBody, safetyCatch, glidelockRail]);
  claspBody.dispose();
  safetyCatch.dispose();
  glidelockRail.dispose();

  const claspGoldStrip = roundedLinkBlock(0.0068, claspSpan + 0.0006, 0.0033, 0.00022);
  const claspCrest = roundedLinkBlock(0.0024, 0.0024, 0.0004, 0.00006);
  claspCrest.translate(0, claspSpan * 0.38, -0.0019);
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
