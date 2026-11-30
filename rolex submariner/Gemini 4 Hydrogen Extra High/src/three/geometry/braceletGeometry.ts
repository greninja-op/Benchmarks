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
  // 1. Flush Solid End Links (SEL) seated snugly inside the 21mm lug pocket and tucking under the bezel
  const endSteelParts: THREE.BufferGeometry[] = [];
  const endGoldParts: THREE.BufferGeometry[] = [];

  for (const sy of [1, -1] as const) {
    const yPos = sy * 0.0209;
    const tilt = sy * -0.22;
    for (const sx of [-1, 1] as const) {
      const wing = roundedLinkBlock(0.00595, 0.0068, 0.0038, 0.00032);
      wing.translate(sx * 0.00745, 0, 0);
      wing.rotateX(tilt);
      wing.translate(0, yPos, -0.0021);
      endSteelParts.push(wing);
    }
    const center = roundedLinkBlock(0.0091, 0.0071, 0.0041, 0.00034);
    center.rotateX(tilt);
    center.translate(0, yPos, -0.00195);
    endGoldParts.push(center);
  }
  const endLinksSteel = mergeList(endSteelParts);
  const endLinksGold = mergeList(endGoldParts);
  endSteelParts.forEach((g) => g.dispose());
  endGoldParts.forEach((g) => g.dispose());

  // 2. Unit Oyster Link (17 articulated links per side -> flush overlapping joints, zero visible air gaps)
  const leftOuter = roundedLinkBlock(0.00580, 0.0053, 0.0030, 0.00036);
  leftOuter.translate(-0.00742, 0, 0);
  const rightOuter = roundedLinkBlock(0.00580, 0.0053, 0.0030, 0.00036);
  rightOuter.translate(0.00742, 0, 0);
  const pinL = new THREE.CylinderGeometry(0.00040, 0.00040, 0.0004, 12);
  pinL.rotateZ(Math.PI / 2);
  pinL.translate(-0.0103, 0, 0);
  const pinR = new THREE.CylinderGeometry(0.00040, 0.00040, 0.0004, 12);
  pinR.rotateZ(Math.PI / 2);
  pinR.translate(0.0103, 0, 0);

  const outerSteelLinksUnit = mergeList([leftOuter, rightOuter, pinL, pinR]);
  leftOuter.dispose();
  rightOuter.dispose();
  pinL.dispose();
  pinR.dispose();

  const centerGoldLinkUnit = roundedLinkBlock(0.0091, 0.0054, 0.0032, 0.00038);

  // 3. Graceful Closed Wrist Loop Curve (96mm overall height so 5+ tapered links read cleanly in front & dive shots)
  const loopCurve = new THREE.CatmullRomCurve3(
    [
      new THREE.Vector3(0, 0.0236, -0.0029),
      new THREE.Vector3(0, 0.0368, -0.0082),
      new THREE.Vector3(0, 0.0452, -0.0205),
      new THREE.Vector3(0, 0.0402, -0.0365),
      new THREE.Vector3(0, 0.0220, -0.0446),
      new THREE.Vector3(0, -0.0220, -0.0446),
      new THREE.Vector3(0, -0.0402, -0.0365),
      new THREE.Vector3(0, -0.0452, -0.0205),
      new THREE.Vector3(0, -0.0368, -0.0082),
      new THREE.Vector3(0, -0.0236, -0.0029),
    ],
    false,
    'catmullrom',
    0.55
  );

  const linkTransforms: LinkTransform[] = [];
  const perSide = 17;
  for (let i = 0; i < perSide; i++) {
    const t = THREE.MathUtils.lerp(0.008, 0.426, i / (perSide - 1));
    const pt = loopCurve.getPointAt(t);
    const tan = loopCurve.getTangentAt(t);
    const rotX = Math.atan2(tan.z, tan.y);
    const distFromEnds = 1 - Math.abs(t - 0.5) * 2;
    const widthScale = THREE.MathUtils.lerp(0.99, 0.81, distFromEnds);
    linkTransforms.push({
      position: [pt.x, pt.y, pt.z],
      rotationX: rotX,
      widthScale,
      half: 1,
    });
  }
  for (let i = 0; i < perSide; i++) {
    const t = THREE.MathUtils.lerp(0.574, 0.992, i / (perSide - 1));
    const pt = loopCurve.getPointAt(t);
    const tan = loopCurve.getTangentAt(t);
    const rotX = Math.atan2(tan.z, tan.y);
    const distFromEnds = 1 - Math.abs(t - 0.5) * 2;
    const widthScale = THREE.MathUtils.lerp(0.99, 0.81, distFromEnds);
    linkTransforms.push({
      position: [pt.x, pt.y, pt.z],
      rotationX: rotX,
      widthScale,
      half: -1,
    });
  }

  // 4. Sleek Flush Oysterlock Clasp (length along Y=28mm, thin Z=3.1mm profile flush with back of loop)
  const claspBody = roundedLinkBlock(0.0170, 0.028, 0.0031, 0.00022);
  const safetyCatch = roundedLinkBlock(0.0166, 0.0068, 0.0033, 0.00018);
  safetyCatch.translate(0, 0.011, -0.0003);
  const glidelockRail = roundedLinkBlock(0.0130, 0.022, 0.0010, 0.00008);
  glidelockRail.translate(0, 0, 0.0017);
  const claspSteel = mergeList([claspBody, safetyCatch, glidelockRail]);
  claspBody.dispose();
  safetyCatch.dispose();
  glidelockRail.dispose();

  const claspGoldStrip = roundedLinkBlock(0.0074, 0.0285, 0.0033, 0.00022);
  const claspCrest = roundedLinkBlock(0.0026, 0.0026, 0.0004, 0.00006);
  claspCrest.translate(0, 0.011, -0.0019);
  const claspGold = mergeList([claspGoldStrip, claspCrest]);
  claspGoldStrip.dispose();
  claspCrest.dispose();

  // 5. Folding Oysterlock Deployant Scissor Blade (anchored at y=0, extending +0.0235m along +Y)
  const bladeBody = roundedLinkBlock(0.0136, 0.0235, 0.0011, 0.00008);
  bladeBody.translate(0, 0.01175, 0);
  const hingePin = new THREE.CylinderGeometry(0.00065, 0.00065, 0.0156, 14);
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
