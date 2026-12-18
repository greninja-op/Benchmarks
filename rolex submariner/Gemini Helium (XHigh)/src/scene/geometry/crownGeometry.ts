import * as THREE from 'three';
import { WATCH_DIM } from '../constants';
import type { WatchMaterialBundle } from '../materials/watchMaterials';

export interface CrownAssembly {
  crownGroup: THREE.Group;
  stemGroup: THREE.Group;
  tubeGroup: THREE.Group;
  sealsGroup: THREE.Group;
  dispose: () => void;
}

/**
 * Triplock screw-down crown assembly along +X axis (3 o'clock):
 * - Threaded stainless steel crown tube
 * - Three black elastomer O-ring seals (Triplock triple waterproofness cue)
 * - Steel winding stem connecting into movement
 * - 24-flute yellow gold crown with chamfered shoulders, recessed face, embossed
 *   5-point coronet & 3 raised Triplock dots (center dot larger for yellow gold)
 */
export function buildCrownAssembly(mats: WatchMaterialBundle): CrownAssembly {
  const disposables: THREE.BufferGeometry[] = [];
  const track = <T extends THREE.BufferGeometry>(g: T): T => {
    disposables.push(g);
    return g;
  };

  // 1. Threaded stainless steel crown tube (`tube`)
  const tubeGroup = new THREE.Group();
  tubeGroup.name = 'tube';

  const tubeCoreGeo = track(new THREE.CylinderGeometry(0.00202, 0.00202, 0.0056, 36));
  tubeCoreGeo.rotateZ(Math.PI / 2);
  const tubeCore = new THREE.Mesh(tubeCoreGeo, mats.steelPolished);
  tubeCore.position.x = 0.0206;
  tubeGroup.add(tubeCore);

  // Outer machined mounting collar welded to case flank
  const collarGeo = track(new THREE.CylinderGeometry(0.00285, 0.0031, 0.0012, 48));
  collarGeo.rotateZ(Math.PI / 2);
  const collar = new THREE.Mesh(collarGeo, mats.steelPolished);
  collar.position.x = 0.0196;
  tubeGroup.add(collar);

  // Crisp exterior screw thread ridges (7 machined rings along unscrewing travel!)
  const threadGeo = track(new THREE.TorusGeometry(0.00208, 0.00014, 8, 36));
  threadGeo.rotateY(Math.PI / 2);
  for (let i = 0; i < 8; i++) {
    const ring = new THREE.Mesh(threadGeo, mats.steelBrushed);
    ring.position.x = 0.02045 + i * 0.00038;
    tubeGroup.add(ring);
  }

  // 2. Triplock triple elastomer seals (`seals`)
  const sealsGroup = new THREE.Group();
  sealsGroup.name = 'seals';

  const oRingOuterGeo = track(new THREE.TorusGeometry(0.00222, 0.00019, 12, 36));
  oRingOuterGeo.rotateY(Math.PI / 2);
  const seal1 = new THREE.Mesh(oRingOuterGeo, mats.rubberSeal);
  seal1.position.x = 0.0202;
  sealsGroup.add(seal1);

  const seal2 = new THREE.Mesh(oRingOuterGeo, mats.rubberSeal);
  seal2.scale.setScalar(0.92);
  seal2.position.x = 0.02175;
  sealsGroup.add(seal2);

  const seal3 = new THREE.Mesh(oRingOuterGeo, mats.rubberSeal);
  seal3.scale.setScalar(0.84);
  seal3.position.x = 0.0230;
  sealsGroup.add(seal3);

  // 3. Winding crown (`crown`) — pivots cleanly at its sealed X position
  const crownGroup = new THREE.Group();
  crownGroup.name = 'crown';

  // Inner brass/gold threaded shoulder skirt revealed as crown unscrews
  const skirtGeo = track(new THREE.CylinderGeometry(0.00248, 0.00248, 0.0020, 36));
  skirtGeo.rotateZ(Math.PI / 2);
  const skirt = new THREE.Mesh(skirtGeo, mats.goldBrushed);
  skirt.position.x = 0.0221;
  crownGroup.add(skirt);

  // Fluted 24-tooth yellow gold outer crown grip
  const flutes = WATCH_DIM.crownFlutes;
  const rInner = 0.00318;
  const rOuter = WATCH_DIM.crownOuterR;
  const cShape = new THREE.Shape();
  const samples = flutes * 6;
  for (let i = 0; i <= samples; i++) {
    const a = (i / samples) * Math.PI * 2;
    const wave = Math.sin(a * flutes);
    const fluteProfile = Math.pow(Math.max(0, wave * 0.5 + 0.5), 0.72);
    const r = rInner + (rOuter - rInner) * fluteProfile;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) cShape.moveTo(x, y);
    else cShape.lineTo(x, y);
  }
  const crownGeo = track(
    new THREE.ExtrudeGeometry(cShape, {
      depth: 0.0029,
      bevelEnabled: true,
      bevelThickness: 0.00038,
      bevelSize: 0.00024,
      bevelSegments: 3,
      curveSegments: 4,
    })
  );
  crownGeo.rotateY(Math.PI / 2);
  crownGeo.translate(0.0227, 0, 0);
  const crownBody = new THREE.Mesh(crownGeo, [mats.goldPolished, mats.goldBrushed]);
  crownBody.castShadow = true;
  crownBody.receiveShadow = true;
  crownGroup.add(crownBody);

  // Slight domed gold end cap with coronet + 3 Triplock dots bump map
  const capGeo = track(new THREE.CylinderGeometry(0.00285, 0.00308, 0.00046, 48));
  capGeo.rotateZ(-Math.PI / 2);
  const capMesh = new THREE.Mesh(capGeo, mats.goldCrownFace);
  capMesh.position.x = 0.02595;
  crownGroup.add(capMesh);

  // Physical raised coronet emblem & 3 Triplock dots on the end face so oblique rims gleam!
  const emblemGroup = new THREE.Group();
  emblemGroup.position.set(0.02620, 0, 0);
  emblemGroup.rotation.y = Math.PI / 2;

  const baseOvalGeo = track(new THREE.TorusGeometry(0.00055, 0.00010, 10, 24));
  const baseOval = new THREE.Mesh(baseOvalGeo, mats.goldPolished);
  baseOval.scale.set(1.2, 0.42, 0.6);
  baseOval.position.set(0, -0.00062, 0);
  emblemGroup.add(baseOval);

  const spikes: Array<[number, number]> = [
    [-0.00112, 0.00062],
    [-0.00058, 0.00118],
    [0, 0.00138],
    [0.00058, 0.00118],
    [0.00112, 0.00062],
  ];
  const tipBallGeo = track(new THREE.SphereGeometry(0.00014, 10, 8));
  for (const [tx, ty] of spikes) {
    const b = new THREE.Mesh(tipBallGeo, mats.goldPolished);
    b.position.set(tx, ty, 0.00004);
    emblemGroup.add(b);

    const len = Math.hypot(tx * 0.56, ty + 0.00052);
    const spGeo = track(new THREE.CylinderGeometry(0.000055, 0.00011, len, 8));
    const sp = new THREE.Mesh(spGeo, mats.goldPolished);
    sp.position.set(tx * 0.72, (ty - 0.00052) * 0.5, 0.00001);
    sp.rotation.z = -Math.atan2(tx * 0.56, ty + 0.00052);
    emblemGroup.add(sp);
  }

  // Three Triplock dots (18k gold: center dot larger)
  const dotSmGeo = track(new THREE.SphereGeometry(0.00011, 10, 8));
  const dotLgGeo = track(new THREE.SphereGeometry(0.00016, 10, 8));
  const dotL = new THREE.Mesh(dotSmGeo, mats.goldPolished);
  dotL.position.set(-0.00056, -0.00132, 0.00004);
  const dotC = new THREE.Mesh(dotLgGeo, mats.goldPolished);
  dotC.position.set(0, -0.00132, 0.00004);
  const dotR = new THREE.Mesh(dotSmGeo, mats.goldPolished);
  dotR.position.set(0.00056, -0.00132, 0.00004);
  emblemGroup.add(dotL, dotC, dotR);
  crownGroup.add(emblemGroup);

  // 4. Hardened steel winding stem (`stem`) — travels inside crown!
  const stemGroup = new THREE.Group();
  stemGroup.name = 'stem';
  const stemShaftGeo = track(new THREE.CylinderGeometry(0.00058, 0.00058, 0.0115, 20));
  stemShaftGeo.rotateZ(Math.PI / 2);
  const stemShaft = new THREE.Mesh(stemShaftGeo, mats.steelPolished);
  stemShaft.position.x = 0.0172;
  stemGroup.add(stemShaft);

  // Square setting pinion clutch block at inner tip
  const clutchGeo = track(new THREE.BoxGeometry(0.0022, 0.00115, 0.00115));
  const clutch = new THREE.Mesh(clutchGeo, mats.steelBrushed);
  clutch.position.x = 0.0132;
  stemGroup.add(clutch);

  return {
    crownGroup,
    stemGroup,
    tubeGroup,
    sealsGroup,
    dispose: () => disposables.forEach((g) => g.dispose()),
  };
}
