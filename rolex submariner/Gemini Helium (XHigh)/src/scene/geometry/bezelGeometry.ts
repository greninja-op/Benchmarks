import * as THREE from 'three';
import { WATCH_DIM } from '../constants';
import type { WatchMaterialBundle } from '../materials/watchMaterials';

export interface BezelAssembly {
  bezelCarrierGroup: THREE.Group;
  bezelInsertGroup: THREE.Group;
  pipGroup: THREE.Group;
  dispose: () => void;
}

/**
 * Unidirectional 120-click bezel assembly (v002 fix):
 * - Gold fluted coin-edge carrier sits strictly BELOW the ceramic insert top face
 *   so the FULL wide glossy royal blue Cerachrom insert & gold numerals 10..50
 *   are 100% uncovered and razor crisp!
 */
export function buildBezelAssembly(mats: WatchMaterialBundle): BezelAssembly {
  const disposables: THREE.BufferGeometry[] = [];
  const track = <T extends THREE.BufferGeometry>(g: T): T => {
    disposables.push(g);
    return g;
  };

  const bezelCarrierGroup = new THREE.Group();
  bezelCarrierGroup.name = 'bezelCarrier';

  // 1. Gold fluted coin-edge bezel carrier ring (outer diameter 41.2 mm)
  const teeth = WATCH_DIM.bezelTeethCount;
  const rInner = WATCH_DIM.bezelInnerR;
  const rBase = 0.0199;
  const rPeak = WATCH_DIM.bezelOuterR + 0.00018;
  const carrierShape = new THREE.Shape();
  const samples = teeth * 4;
  for (let i = 0; i <= samples; i++) {
    const a = (i / samples) * Math.PI * 2;
    const wave = Math.sin(a * teeth);
    const tooth = Math.pow(Math.max(0, wave * 0.5 + 0.5), 0.55);
    const r = rBase + (rPeak - rBase) * tooth;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) carrierShape.moveTo(x, y);
    else carrierShape.lineTo(x, y);
  }
  const hole = new THREE.Path();
  for (let i = 0; i <= 96; i++) {
    const a = (i / 96) * Math.PI * 2;
    const x = Math.cos(a) * rInner;
    const y = Math.sin(a) * rInner;
    if (i === 0) hole.moveTo(x, y);
    else hole.lineTo(x, y);
  }
  carrierShape.holes.push(hole);

  // Carrier top surface strictly at z = 0.00508 (BELOW insertZ = 0.00525!)
  const carrierGeo = track(
    new THREE.ExtrudeGeometry(carrierShape, {
      depth: 0.00138,
      bevelEnabled: true,
      bevelThickness: 0.00016,
      bevelSize: 0.00012,
      bevelSegments: 2,
      curveSegments: 4,
    })
  );
  carrierGeo.translate(0, 0, WATCH_DIM.bezelBottomZ + 0.0001);
  const carrierMesh = new THREE.Mesh(carrierGeo, [mats.goldPolished, mats.goldBrushed]);
  carrierMesh.castShadow = true;
  carrierMesh.receiveShadow = true;
  bezelCarrierGroup.add(carrierMesh);

  // Crisp narrow inner gold retaining lip hugging sapphire crystal edge
  const innerLipGeo = track(new THREE.TorusGeometry(WATCH_DIM.insertInnerR, 0.00022, 16, 96));
  const innerLip = new THREE.Mesh(innerLipGeo, mats.goldPolished);
  innerLip.position.z = WATCH_DIM.insertZ + 0.00022;
  bezelCarrierGroup.add(innerLip);

  // Crisp narrow outer gold bezel rim framing the blue ceramic insert (outside insertOuterR!)
  const outerLipGeo = track(new THREE.TorusGeometry(WATCH_DIM.insertOuterR + 0.00016, 0.00024, 16, 96));
  const outerLip = new THREE.Mesh(outerLipGeo, mats.goldPolished);
  outerLip.position.z = WATCH_DIM.insertZ - 0.00008;
  bezelCarrierGroup.add(outerLip);

  // 2. Cerachrom glossy blue ceramic insert (planar UV ring sitting cleanly ABOVE carrier!)
  const bezelInsertGroup = new THREE.Group();
  bezelInsertGroup.name = 'bezelInsert';

  const insertZBase = WATCH_DIM.insertZ;
  const insertGeo = track(
    new THREE.RingGeometry(WATCH_DIM.insertInnerR, WATCH_DIM.insertOuterR, 128, 4)
  );
  const pos = insertGeo.attributes.position as THREE.BufferAttribute;
  const uv = insertGeo.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const u = 0.5 + (x / WATCH_DIM.insertOuterR) * 0.49;
    const v = 0.5 + (y / WATCH_DIM.insertOuterR) * 0.49;
    uv.setXY(i, u, v);
    const r = Math.hypot(x, y);
    const t = (r - WATCH_DIM.insertInnerR) / (WATCH_DIM.insertOuterR - WATCH_DIM.insertInnerR);
    // Subtle classic Rolex sloped ceramic bezel profile
    pos.setZ(i, (1 - t) * 0.00026 + 0.00004);
  }
  uv.needsUpdate = true;
  pos.needsUpdate = true;
  insertGeo.computeVertexNormals();

  const insertMesh = new THREE.Mesh(insertGeo, mats.cerachromBezel);
  insertMesh.position.z = insertZBase;
  insertMesh.receiveShadow = true;
  bezelInsertGroup.add(insertMesh);

  // Ceramic edge thickness walls for exploded view solidity
  const insertWallMat = mats.cerachromBezel.clone();
  insertWallMat.map = null;
  insertWallMat.metalnessMap = null;
  insertWallMat.roughnessMap = null;
  insertWallMat.bumpMap = null;
  insertWallMat.color = new THREE.Color('#063078');
  insertWallMat.metalness = 0.12;
  insertWallMat.roughness = 0.08;
  insertWallMat.side = THREE.DoubleSide;

  const outerWallGeo = track(
    new THREE.CylinderGeometry(WATCH_DIM.insertOuterR, WATCH_DIM.insertOuterR, 0.00065, 96, 1, true)
  );
  outerWallGeo.rotateX(Math.PI / 2);
  const outerWall = new THREE.Mesh(outerWallGeo, insertWallMat);
  outerWall.position.z = insertZBase - 0.00028;
  bezelInsertGroup.add(outerWall);

  const innerWallGeo = track(
    new THREE.CylinderGeometry(WATCH_DIM.insertInnerR, WATCH_DIM.insertInnerR, 0.0009, 96, 1, true)
  );
  innerWallGeo.rotateX(Math.PI / 2);
  const innerWall = new THREE.Mesh(innerWallGeo, insertWallMat);
  innerWall.position.z = insertZBase - 0.00018;
  bezelInsertGroup.add(innerWall);

  // 3. Raised luminous zero-marker pearl pip (`pip`)
  const pipGroup = new THREE.Group();
  pipGroup.name = 'pip';
  pipGroup.position.set(0, WATCH_DIM.pipRingRadius, insertZBase + 0.00026);

  const pipCupGeo = track(new THREE.TorusGeometry(WATCH_DIM.pipRadius * 0.78, 0.00024, 14, 32));
  const pipCup = new THREE.Mesh(pipCupGeo, mats.goldPolished);
  pipCup.castShadow = true;
  pipGroup.add(pipCup);

  const pipDomeGeo = track(
    new THREE.SphereGeometry(WATCH_DIM.pipRadius * 0.72, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.55)
  );
  pipDomeGeo.rotateX(Math.PI / 2);
  const pipDome = new THREE.Mesh(pipDomeGeo, mats.chromalightLume);
  pipDome.position.z = -0.00008;
  pipGroup.add(pipDome);

  bezelInsertGroup.add(pipGroup);
  bezelCarrierGroup.add(bezelInsertGroup);

  return {
    bezelCarrierGroup,
    bezelInsertGroup,
    pipGroup,
    dispose: () => {
      disposables.forEach((g) => g.dispose());
      insertWallMat.dispose();
    },
  };
}
