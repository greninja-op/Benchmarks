import * as THREE from 'three';
import type { WatchMaterialBundle } from '../materials/watchMaterials';

export interface BraceletAssembly {
  braceletLinksGroup: THREE.Group;
  claspGroup: THREE.Group;
  lowestLocalY: number;
  dispose: () => void;
}

/**
 * Closed ergonomic 3-piece solid Oyster bracelet loop + Oysterlock folding safety clasp.
 * Fixed axis orientation in v002:
 *   local X = wrist width (across bracelet)
 *   local Y = length along bracelet curve tangent
 *   local Z = thickness radially outward from wrist
 * Tightly interlocking brushed 904L steel outer links + mirror-polished 18 ct gold center links.
 */
export function buildBraceletAssembly(mats: WatchMaterialBundle): BraceletAssembly {
  const disposables: THREE.BufferGeometry[] = [];
  const track = <T extends THREE.BufferGeometry>(g: T): T => {
    disposables.push(g);
    return g;
  };

  const braceletLinksGroup = new THREE.Group();
  braceletLinksGroup.name = 'braceletLinks';

  // Chamfered pillowed Oyster link geometry oriented cleanly:
  // X = width across wrist, Y = length along tangent, Z = thickness outward
  const makeLinkPiece = (width: number, length: number, thickness: number): THREE.ExtrudeGeometry => {
    const s = new THREE.Shape();
    // Shape in (length, thickness) plane -> extruded along width (Z), then rotated into (X=width, Y=length, Z=thickness)
    const ht = thickness * 0.5;
    const hl = length * 0.5;
    const r = Math.min(0.00075, ht * 0.62);
    // Draw in (X = thickness, Y = length) so rotateY(+PI/2) puts X->-Z(thickness), Y->+Y(length), Z->+X(width)!
    s.moveTo(-ht + r, -hl);
    s.lineTo(ht - r, -hl);
    s.quadraticCurveTo(ht, -hl, ht, -hl + r);
    s.lineTo(ht, hl - r);
    s.quadraticCurveTo(ht, hl, ht - r, hl);
    s.lineTo(-ht + r, hl);
    s.quadraticCurveTo(-ht, hl, -ht, hl - r);
    s.lineTo(-ht, -hl + r);
    s.quadraticCurveTo(-ht, -hl, -ht + r, -hl);

    const geo = new THREE.ExtrudeGeometry(s, {
      depth: width,
      bevelEnabled: true,
      bevelThickness: 0.00018,
      bevelSize: 0.00016,
      bevelSegments: 2,
      curveSegments: 8,
    });
    geo.translate(0, 0, -width * 0.5);
    geo.rotateY(Math.PI / 2);
    return track(geo);
  };

  // Smooth ergonomic closed wrist oval in the Y-Z plane (front watch center near z=0, clasp at z ~ -0.056)
  // phi=0 -> front dial center (+Z), phi=PI -> rear clasp center (-Z)
  const rxY = 0.0365; // half-height along 12-6 axis
  const rzZ = 0.0272; // half-depth along front-back axis
  const centerZ = -0.0275;
  const curvePts: THREE.Vector3[] = [];
  const steps = 80;
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    // Start tightly at 12 o'clock lug pin (phi ~ 0.61), sweep smoothly around -Z to 6 o'clock lug pin (2*PI - 0.61)
    const phi = THREE.MathUtils.lerp(0.61, Math.PI * 2 - 0.61, u);
    const y = Math.sin(phi) * rxY;
    const z = Math.cos(phi) * rzZ + centerZ;
    curvePts.push(new THREE.Vector3(0, y, z));
  }
  const braceletCurve = new THREE.CatmullRomCurve3(curvePts);
  const curveLen = braceletCurve.getLength();

  // Solid Oyster End Links tucked seamlessly between the 21 mm lugs
  const addEndLink = (signY: 1 | -1) => {
    const g = new THREE.Group();
    const width = 0.0204;
    const outerW = 0.0064;
    const centerW = width - outerW * 2 - 0.0004;

    const outerGeo = makeLinkPiece(outerW, 0.0076, 0.0044);
    const centerGeo = makeLinkPiece(centerW, 0.0080, 0.0047);

    const oL = new THREE.Mesh(outerGeo, [mats.steelBrushed, mats.steelPolished]);
    oL.position.x = -(centerW * 0.5 + outerW * 0.5 + 0.0002);
    const oR = new THREE.Mesh(outerGeo, [mats.steelBrushed, mats.steelPolished]);
    oR.position.x = centerW * 0.5 + outerW * 0.5 + 0.0002;
    const cM = new THREE.Mesh(centerGeo, mats.goldPolished);
    oL.castShadow = oR.castShadow = cM.castShadow = true;
    oL.receiveShadow = oR.receiveShadow = cM.receiveShadow = true;

    g.add(oL, oR, cM);
    g.position.set(0, signY * 0.0206, -0.0029);
    g.rotation.x = signY * 0.45;
    braceletLinksGroup.add(g);
  };
  addEndLink(1);
  addEndLink(-1);

  // Place 22 tightly-interlocking articulated 3-piece Oyster links along the closed oval curve
  const totalLinks = 22;
  const pitch = curveLen / totalLinks;
  const linkL = pitch * 0.96; // Tight ~4% articulation seam!
  const linkT = 0.0034;

  const screwPinGeo = track(new THREE.CylinderGeometry(0.00058, 0.00058, 0.00042, 16));
  screwPinGeo.rotateZ(Math.PI / 2);

  const outerLinkCache = new Map<string, THREE.ExtrudeGeometry>();
  const centerLinkCache = new Map<string, THREE.ExtrudeGeometry>();

  const getOuterGeo = (wKey: number): THREE.ExtrudeGeometry => {
    const k = wKey.toFixed(4);
    let g = outerLinkCache.get(k);
    if (!g) {
      g = makeLinkPiece(wKey, linkL, linkT);
      outerLinkCache.set(k, g);
    }
    return g;
  };
  const getCenterGeo = (wKey: number): THREE.ExtrudeGeometry => {
    const k = wKey.toFixed(4);
    let g = centerLinkCache.get(k);
    if (!g) {
      g = makeLinkPiece(wKey, linkL * 1.01, linkT * 1.05);
      centerLinkCache.set(k, g);
    }
    return g;
  };

  const pt = new THREE.Vector3();
  const tan = new THREE.Vector3();
  const outward = new THREE.Vector3();
  const xAxis = new THREE.Vector3(1, 0, 0);
  const basisMat = new THREE.Matrix4();

  for (let i = 0; i < totalLinks; i++) {
    const u = (i + 0.5) / totalLinks;
    // Leave exact slot for the curved Oysterlock folding clasp at back center
    if (u > 0.39 && u < 0.61) continue;

    braceletCurve.getPointAt(u, pt);
    braceletCurve.getTangentAt(u, tan).normalize();
    // Outward radial normal points away from oval center (0, 0, centerZ)
    outward.set(0, pt.y, pt.z - centerZ).normalize();
    // Ensure right-handed orthonormal frame: X = xAxis, Y = tan, Z = outward
    const yOrtho = new THREE.Vector3().crossVectors(outward, xAxis).normalize();
    basisMat.makeBasis(xAxis, yOrtho, outward);

    // Classic Rolex Oyster taper: 21 mm at lugs -> 16 mm at clasp
    const distFromClasp = Math.abs(u - 0.5) * 2;
    const totalW = THREE.MathUtils.lerp(0.0162, 0.0202, Math.pow(distFromClasp, 0.68));
    const qStep = Math.round(totalW * 2000) / 2000;
    const outerW = qStep * 0.312;
    const centerW = qStep * 0.348;

    const linkGroup = new THREE.Group();
    linkGroup.position.copy(pt);
    linkGroup.quaternion.setFromRotationMatrix(basisMat);

    const oL = new THREE.Mesh(getOuterGeo(outerW), [mats.steelBrushed, mats.steelPolished]);
    oL.position.x = -(centerW * 0.5 + outerW * 0.5 + 0.00018);
    const oR = new THREE.Mesh(getOuterGeo(outerW), [mats.steelBrushed, mats.steelPolished]);
    oR.position.x = centerW * 0.5 + outerW * 0.5 + 0.00018;
    const cM = new THREE.Mesh(getCenterGeo(centerW), mats.goldPolished);

    oL.castShadow = oR.castShadow = cM.castShadow = true;
    oL.receiveShadow = oR.receiveShadow = cM.receiveShadow = true;
    linkGroup.add(oL, oR, cM);

    // Subtle screw pin heads on link sides
    const pinL = new THREE.Mesh(screwPinGeo, mats.steelPolished);
    pinL.position.x = -(qStep * 0.5 + 0.00016);
    const pinR = new THREE.Mesh(screwPinGeo, mats.steelPolished);
    pinR.position.x = qStep * 0.5 + 0.00016;
    linkGroup.add(pinL, pinR);

    braceletLinksGroup.add(linkGroup);
  }

  // 2. Curved Oysterlock folding safety clasp hugging the back oval smoothly (`clasp`)
  const claspGroup = new THREE.Group();
  claspGroup.name = 'clasp';

  // Build 4 curved micro-segments for a sleek contoured clasp cover instead of one flat brick!
  const claspSegs = 4;
  const uStart = 0.39;
  const uEnd = 0.61;
  const segLen = ((uEnd - uStart) * curveLen) / claspSegs;
  const segSteelGeo = makeLinkPiece(0.0176, segLen * 1.04, 0.0046);
  const segGoldGeo = makeLinkPiece(0.0062, segLen * 1.04, 0.00495);

  for (let s = 0; s < claspSegs; s++) {
    const u = THREE.MathUtils.lerp(uStart, uEnd, (s + 0.5) / claspSegs);
    braceletCurve.getPointAt(u, pt);
    outward.set(0, pt.y, pt.z - centerZ).normalize();
    const yOrtho = new THREE.Vector3().crossVectors(outward, xAxis).normalize();
    basisMat.makeBasis(xAxis, yOrtho, outward);

    const segG = new THREE.Group();
    segG.position.copy(pt);
    segG.quaternion.setFromRotationMatrix(basisMat);

    const sSteel = new THREE.Mesh(segSteelGeo, [mats.claspBrushed, mats.steelPolished]);
    const sGold = new THREE.Mesh(segGoldGeo, mats.goldPolished);
    sSteel.castShadow = sGold.castShadow = true;
    sSteel.receiveShadow = sGold.receiveShadow = true;
    segG.add(sSteel, sGold);
    claspGroup.add(segG);
  }

  // Safety flip-lock cap on outer mid-clasp
  const cMidPt = braceletCurve.getPointAt(0.5);
  const cMidOut = new THREE.Vector3(0, cMidPt.y, cMidPt.z - centerZ).normalize();
  const cMidY = new THREE.Vector3().crossVectors(cMidOut, xAxis).normalize();
  basisMat.makeBasis(xAxis, cMidY, cMidOut);
  const flipG = new THREE.Group();
  flipG.position.copy(cMidPt).addScaledVector(cMidOut, 0.0024);
  flipG.quaternion.setFromRotationMatrix(basisMat);
  const flipGeo = makeLinkPiece(0.0148, 0.0086, 0.0014);
  const flipMesh = new THREE.Mesh(flipGeo, [mats.claspPolished, mats.steelPolished]);
  flipG.add(flipMesh);
  claspGroup.add(flipG);

  braceletLinksGroup.add(claspGroup);

  return {
    braceletLinksGroup,
    claspGroup,
    lowestLocalY: -0.0385,
    dispose: () => disposables.forEach((g) => g.dispose()),
  };
}
