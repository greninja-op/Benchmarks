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
  dispose: () => void;
}

/**
 * Crisp Rolex Oyster link cross-section (flat brushed top face + subtly beveled shoulders).
 * Builds Shape with X = thickness `d` and Y = length `h`, extrudes along Z by width `w`,
 * then rotates +90 deg around Y so final bounding dimensions are strictly:
 * X = w (width across wrist), Y = h (link pitch length), Z = d (radial thickness).
 */
function roundedLinkBlock(w: number, h: number, d: number): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  const hh = h / 2;
  const hd = d / 2;
  const r = Math.min(hd * 0.42, hh * 0.22);
  shape.moveTo(-hd + r, -hh);
  shape.lineTo(hd - r, -hh);
  shape.quadraticCurveTo(hd, -hh, hd, -hh + r);
  shape.lineTo(hd, hh - r);
  shape.quadraticCurveTo(hd, hh, hd - r, hh);
  shape.lineTo(-hd + r, hh);
  shape.quadraticCurveTo(-hd, hh, -hd, hh - r);
  shape.lineTo(-hd, -hh + r);
  shape.quadraticCurveTo(-hd, -hh, -hd + r, -hh);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: w,
    bevelEnabled: true,
    bevelSegments: 2,
    steps: 1,
    bevelSize: 0.00014,
    bevelThickness: 0.00014,
    curveSegments: 8,
  });
  geo.rotateY(Math.PI / 2);
  geo.translate(-w / 2, 0, 0);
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
  // 1. Solid End Links seated cleanly between the 21mm lugs at y = ±0.0215
  const endSteelParts: THREE.BufferGeometry[] = [];
  const endGoldParts: THREE.BufferGeometry[] = [];

  for (const sy of [1, -1] as const) {
    const yPos = sy * 0.0215;
    const tilt = sy * -0.22;
    for (const sx of [-1, 1] as const) {
      const wing = roundedLinkBlock(0.0058, 0.0054, 0.0036);
      wing.translate(sx * 0.0074, 0, 0);
      wing.rotateX(tilt);
      wing.translate(0, yPos, -0.0024);
      endSteelParts.push(wing);
    }
    const center = roundedLinkBlock(0.0091, 0.0056, 0.0039);
    center.rotateX(tilt);
    center.translate(0, yPos, -0.0023);
    endGoldParts.push(center);
  }
  const endLinksSteel = mergeList(endSteelParts);
  const endLinksGold = mergeList(endGoldParts);
  endSteelParts.forEach((g) => g.dispose());
  endGoldParts.forEach((g) => g.dispose());

  // 2. Unit Oyster Link (15 articulated links per side -> 5.5mm link length at ~4.6mm pitch -> flush interlocking joints)
  const leftOuter = roundedLinkBlock(0.00575, 0.0055, 0.0029);
  leftOuter.translate(-0.0074, 0, 0);
  const rightOuter = roundedLinkBlock(0.00575, 0.0055, 0.0029);
  rightOuter.translate(0.0074, 0, 0);
  const pinL = new THREE.CylinderGeometry(0.00042, 0.00042, 0.0004, 12);
  pinL.rotateZ(Math.PI / 2);
  pinL.translate(-0.01025, 0, 0);
  const pinR = new THREE.CylinderGeometry(0.00042, 0.00042, 0.0004, 12);
  pinR.rotateZ(Math.PI / 2);
  pinR.translate(0.01025, 0, 0);

  const outerSteelLinksUnit = mergeList([leftOuter, rightOuter, pinL, pinR]);
  leftOuter.dispose();
  rightOuter.dispose();
  pinL.dispose();
  pinR.dispose();

  const centerGoldLinkUnit = roundedLinkBlock(0.0091, 0.0056, 0.0031);

  // 3. Smooth Closed Wrist Loop Curve from Top End Link (+Y) around Back (-Z) to Bottom End Link (-Y)
  const loopCurve = new THREE.CatmullRomCurve3(
    [
      new THREE.Vector3(0, 0.0236, -0.0028),
      new THREE.Vector3(0, 0.0352, -0.0088),
      new THREE.Vector3(0, 0.0422, -0.0212),
      new THREE.Vector3(0, 0.0382, -0.0365),
      new THREE.Vector3(0, 0.0210, -0.0445),
      new THREE.Vector3(0, -0.0210, -0.0445),
      new THREE.Vector3(0, -0.0382, -0.0365),
      new THREE.Vector3(0, -0.0422, -0.0212),
      new THREE.Vector3(0, -0.0352, -0.0088),
      new THREE.Vector3(0, -0.0236, -0.0028),
    ],
    false,
    'catmullrom',
    0.5
  );

  const linkTransforms: LinkTransform[] = [];
  const perSide = 15;
  for (let i = 0; i < perSide; i++) {
    const t = THREE.MathUtils.lerp(0.015, 0.422, i / (perSide - 1));
    const pt = loopCurve.getPointAt(t);
    const tan = loopCurve.getTangentAt(t);
    const rotX = Math.atan2(tan.z, tan.y);
    const distFromEnds = 1 - Math.abs(t - 0.5) * 2;
    const widthScale = THREE.MathUtils.lerp(0.99, 0.83, distFromEnds);
    linkTransforms.push({
      position: [pt.x, pt.y, pt.z],
      rotationX: rotX,
      widthScale,
      half: 1,
    });
  }
  for (let i = 0; i < perSide; i++) {
    const t = THREE.MathUtils.lerp(0.578, 0.985, i / (perSide - 1));
    const pt = loopCurve.getPointAt(t);
    const tan = loopCurve.getTangentAt(t);
    const rotX = Math.atan2(tan.z, tan.y);
    const distFromEnds = 1 - Math.abs(t - 0.5) * 2;
    const widthScale = THREE.MathUtils.lerp(0.99, 0.83, distFromEnds);
    linkTransforms.push({
      position: [pt.x, pt.y, pt.z],
      rotationX: rotX,
      widthScale,
      half: -1,
    });
  }

  // 4. Sleek Flush Oysterlock Clasp (length along Y=28mm, thin Z=3.1mm profile flush with back of loop)
  const claspBody = roundedLinkBlock(0.0170, 0.028, 0.0031);
  const safetyCatch = roundedLinkBlock(0.0166, 0.0068, 0.0033);
  safetyCatch.translate(0, 0.011, -0.0003);
  const glidelockRail = roundedLinkBlock(0.0130, 0.022, 0.0010);
  glidelockRail.translate(0, 0, 0.0017);
  const claspSteel = mergeList([claspBody, safetyCatch, glidelockRail]);
  claspBody.dispose();
  safetyCatch.dispose();
  glidelockRail.dispose();

  const claspGoldStrip = roundedLinkBlock(0.0074, 0.0285, 0.0033);
  const claspCrest = roundedLinkBlock(0.0026, 0.0026, 0.0004);
  claspCrest.translate(0, 0.011, -0.0019);
  const claspGold = mergeList([claspGoldStrip, claspCrest]);
  claspGoldStrip.dispose();
  claspCrest.dispose();

  return {
    endLinksSteel,
    endLinksGold,
    outerSteelLinksUnit,
    centerGoldLinkUnit,
    linkTransforms,
    claspSteel,
    claspGold,
    dispose: () => {
      endLinksSteel.dispose();
      endLinksGold.dispose();
      outerSteelLinksUnit.dispose();
      centerGoldLinkUnit.dispose();
      claspSteel.dispose();
      claspGold.dispose();
    },
  };
}
