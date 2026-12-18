import * as THREE from 'three';
import { WATCH_DIM } from '../constants';
import type { WatchMaterialBundle } from '../materials/watchMaterials';

export interface CaseAssembly {
  caseGroup: THREE.Group;
  casebackGroup: THREE.Group;
  caseGasketMesh: THREE.Mesh;
  dispose: () => void;
}

/**
 * Parametric Oyster monobloc middle case, curved beveled lugs, sculpted crown guards,
 * inner engraved rehaut, elastomer caseback gasket, and fluted screw-down caseback.
 */
export function buildCaseAssembly(mats: WatchMaterialBundle): CaseAssembly {
  const disposables: THREE.BufferGeometry[] = [];
  const track = <T extends THREE.BufferGeometry>(g: T): T => {
    disposables.push(g);
    return g;
  };

  const caseGroup = new THREE.Group();
  caseGroup.name = 'case';

  // 1. Middle case lathe barrel (axis rotated so profile revolves around Z)
  const midPts: THREE.Vector2[] = [
    new THREE.Vector2(0.0146, -0.0041),
    new THREE.Vector2(0.0176, -0.0041),
    new THREE.Vector2(0.0194, -0.0034),
    new THREE.Vector2(0.02015, -0.0020),
    new THREE.Vector2(0.02025, 0.0),
    new THREE.Vector2(0.02015, 0.0020),
    new THREE.Vector2(0.01945, 0.0032),
    new THREE.Vector2(0.0185, 0.00365),
    new THREE.Vector2(0.01615, 0.00365),
    new THREE.Vector2(0.01615, 0.0020),
    new THREE.Vector2(0.0146, 0.0020),
    new THREE.Vector2(0.0146, -0.0041),
  ];
  const caseBarrelGeo = track(new THREE.LatheGeometry(midPts, 96));
  caseBarrelGeo.rotateX(Math.PI / 2);
  const caseBarrel = new THREE.Mesh(caseBarrelGeo, mats.steelPolished);
  caseBarrel.name = 'caseBarrel';
  caseBarrel.castShadow = true;
  caseBarrel.receiveShadow = true;
  caseGroup.add(caseBarrel);

  // Subtle top flat bevel flange (brushed outer ring hugging bezel base)
  const flangeGeo = track(new THREE.RingGeometry(0.0162, 0.0196, 96));
  const flange = new THREE.Mesh(flangeGeo, mats.steelBrushed);
  flange.position.z = 0.00368;
  flange.receiveShadow = true;
  caseGroup.add(flange);

  // 2. Sculpted curved Oyster lugs (4 lugs, brushed top face + polished sides)
  const buildLug = (signX: 1 | -1, signY: 1 | -1): THREE.Group => {
    const g = new THREE.Group();
    const shape = new THREE.Shape();
    // Side-profile cross-section extruded inward/outward, OR top-down profile contoured smoothly
    // Top-down lug shape extruded in Z, then curved downward toward wrist (-Z)
    shape.moveTo(0.0094, 0.0140);
    shape.lineTo(0.0166, 0.0140);
    shape.quadraticCurveTo(0.0156, 0.0192, 0.0138, 0.0238);
    shape.lineTo(0.0103, 0.0238);
    shape.lineTo(0.0102, 0.0170);
    shape.closePath();

    const geo = track(
      new THREE.ExtrudeGeometry(shape, {
        depth: 0.0072,
        bevelEnabled: true,
        bevelThickness: 0.00055,
        bevelSize: 0.00045,
        bevelSegments: 4,
        curveSegments: 16,
      })
    );
    geo.translate(0, 0, -0.0036);

    // Bend lug gracefully downward toward wrist (-Z) along +Y
    const pos = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      const z = pos.getZ(i);
      const t = THREE.MathUtils.clamp((y - 0.0145) / 0.0095, 0, 1);
      const drop = t * t * 0.0046;
      const taperZ = 1 - t * 0.34;
      const topBias = z > 0 ? 0 : -0.0006 * t;
      pos.setZ(i, z * taperZ - drop + topBias);
      if (signX < 0) pos.setX(i, -pos.getX(i));
      if (signY < 0) pos.setY(i, -pos.getY(i));
    }
    // Flip winding if odd number of reflections
    if (signX * signY < 0) {
      const idx = geo.index;
      if (idx) {
        const arr = idx.array as Uint16Array | Uint32Array;
        for (let i = 0; i < arr.length; i += 3) {
          const tmp = arr[i + 1];
          arr[i + 1] = arr[i + 2];
          arr[i + 2] = tmp;
        }
        idx.needsUpdate = true;
      } else {
        const tmpVec = new THREE.Vector3();
        for (let i = 0; i < pos.count; i += 3) {
          tmpVec.fromBufferAttribute(pos, i + 1);
          pos.setXYZ(i + 1, pos.getX(i + 2), pos.getY(i + 2), pos.getZ(i + 2));
          pos.setXYZ(i + 2, tmpVec.x, tmpVec.y, tmpVec.z);
        }
      }
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();

    // Multi-material: front/back caps brushed, curved sides mirror polished
    const mesh = new THREE.Mesh(geo, [mats.steelBrushed, mats.steelPolished]);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    g.add(mesh);

    // Subtle crisp polished top outer chamfer strip
    return g;
  };

  caseGroup.add(buildLug(1, 1));
  caseGroup.add(buildLug(-1, 1));
  caseGroup.add(buildLug(1, -1));
  caseGroup.add(buildLug(-1, -1));

  // Case mid-shoulders connecting lug pairs smoothly (12 & 6 o'clock curved seat)
  const buildShoulder = (signY: 1 | -1): THREE.Mesh => {
    const sh = new THREE.Shape();
    sh.moveTo(-0.0110, 0.0155);
    sh.lineTo(0.0110, 0.0155);
    sh.lineTo(0.0110, 0.0196);
    sh.quadraticCurveTo(0, 0.0190, -0.0110, 0.0196);
    sh.closePath();
    const geo = track(
      new THREE.ExtrudeGeometry(sh, {
        depth: 0.0056,
        bevelEnabled: true,
        bevelSize: 0.00035,
        bevelThickness: 0.00035,
        bevelSegments: 3,
      })
    );
    geo.translate(0, 0, -0.0031);
    if (signY < 0) geo.scale(1, -1, 1);
    if (signY < 0) {
      const p = geo.attributes.position as THREE.BufferAttribute;
      const tmp = new THREE.Vector3();
      for (let i = 0; i < p.count; i += 3) {
        tmp.fromBufferAttribute(p, i + 1);
        p.setXYZ(i + 1, p.getX(i + 2), p.getY(i + 2), p.getZ(i + 2));
        p.setXYZ(i + 2, tmp.x, tmp.y, tmp.z);
      }
      p.needsUpdate = true;
      geo.computeVertexNormals();
    }
    const mesh = new THREE.Mesh(geo, mats.steelPolished);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  };
  caseGroup.add(buildShoulder(1));
  caseGroup.add(buildShoulder(-1));

  // 3. Sculpted twin crown guards hugging the Triplock crown at +X (3 o'clock)
  const buildCrownGuard = (signY: 1 | -1): THREE.Mesh => {
    const cg = new THREE.Shape();
    cg.moveTo(0.0176, 0.0040);
    cg.lineTo(0.0238, 0.0039);
    cg.quadraticCurveTo(0.0247, 0.0052, 0.0236, 0.0074);
    cg.quadraticCurveTo(0.0212, 0.0108, 0.0174, 0.0114);
    cg.closePath();

    const geo = track(
      new THREE.ExtrudeGeometry(cg, {
        depth: 0.0054,
        bevelEnabled: true,
        bevelThickness: 0.00065,
        bevelSize: 0.00045,
        bevelSegments: 4,
        curveSegments: 16,
      })
    );
    geo.translate(0, 0, -0.0029);

    const pos = geo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      const t = THREE.MathUtils.clamp((x - 0.0185) / 0.006, 0, 1);
      pos.setZ(i, z * (1 - t * 0.28) - t * 0.0005);
      if (signY < 0) pos.setY(i, -pos.getY(i));
    }
    if (signY < 0) {
      const tmp = new THREE.Vector3();
      for (let i = 0; i < pos.count; i += 3) {
        tmp.fromBufferAttribute(pos, i + 1);
        pos.setXYZ(i + 1, pos.getX(i + 2), pos.getY(i + 2), pos.getZ(i + 2));
        pos.setXYZ(i + 2, tmp.x, tmp.y, tmp.z);
      }
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();

    const mesh = new THREE.Mesh(geo, [mats.steelBrushed, mats.steelPolished]);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  };
  caseGroup.add(buildCrownGuard(1));
  caseGroup.add(buildCrownGuard(-1));

  // 4. Inner engraved steel rehaut wall sloping from dial rim up to crystal gasket
  const rehautGeo = track(
    new THREE.CylinderGeometry(
      WATCH_DIM.rehautOuterR,
      WATCH_DIM.rehautInnerR,
      WATCH_DIM.rehautTopZ - WATCH_DIM.rehautBottomZ,
      96,
      1,
      true
    )
  );
  rehautGeo.rotateX(Math.PI / 2);
  // Adjust UV so engraving reads upright from inside looking toward rim
  const rUv = rehautGeo.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < rUv.count; i++) {
    rUv.setX(i, 1 - rUv.getX(i));
  }
  const rehautMesh = new THREE.Mesh(rehautGeo, mats.steelRehaut);
  rehautMesh.position.z = (WATCH_DIM.rehautTopZ + WATCH_DIM.rehautBottomZ) * 0.5;
  rehautMesh.name = 'rehaut';
  caseGroup.add(rehautMesh);

  // Dark inner movement seat wall (ensures zero light leaks inside cavity)
  const cavitySeatGeo = track(
    new THREE.CylinderGeometry(0.0155, 0.0155, 0.0052, 64, 1, true)
  );
  cavitySeatGeo.rotateX(Math.PI / 2);
  const cavitySeat = new THREE.Mesh(cavitySeatGeo, mats.steelBrushed);
  cavitySeat.material = mats.steelBrushed.clone();
  (cavitySeat.material as THREE.MeshPhysicalMaterial).side = THREE.BackSide;
  cavitySeat.position.z = -0.0014;
  caseGroup.add(cavitySeat);

  // 5. Black elastomer caseback O-ring gasket (named `caseGasket`)
  const gasketGeo = track(new THREE.TorusGeometry(0.0170, 0.00052, 16, 96));
  const caseGasketMesh = new THREE.Mesh(gasketGeo, mats.rubberSeal);
  caseGasketMesh.name = 'caseGasket';
  caseGasketMesh.position.z = -0.00405;
  caseGasketMesh.castShadow = true;

  // 6. Screw-down Oyster caseback (named `caseback`)
  const casebackGroup = new THREE.Group();
  casebackGroup.name = 'caseback';
  casebackGroup.position.z = -0.0044;

  const cbProfile: THREE.Vector2[] = [
    new THREE.Vector2(0.0001, -0.0020),
    new THREE.Vector2(0.0112, -0.0020),
    new THREE.Vector2(0.0138, -0.00175),
    new THREE.Vector2(0.0164, -0.0008),
    new THREE.Vector2(0.0177, 0.0),
    new THREE.Vector2(0.0177, 0.00095),
    new THREE.Vector2(0.0148, 0.00095),
    new THREE.Vector2(0.0148, -0.0005),
    new THREE.Vector2(0.0001, -0.0008),
  ];
  const cbLatheGeo = track(new THREE.LatheGeometry(cbProfile, 96));
  cbLatheGeo.rotateX(Math.PI / 2);
  const cbMain = new THREE.Mesh(cbLatheGeo, mats.steelPolished);
  cbMain.castShadow = true;
  cbMain.receiveShadow = true;
  casebackGroup.add(cbMain);

  // Concentrically brushed center flat dome disc
  const cbFlatGeo = track(new THREE.CircleGeometry(0.0116, 64));
  cbFlatGeo.rotateY(Math.PI);
  const cbFlat = new THREE.Mesh(cbFlatGeo, mats.steelCaseback);
  cbFlat.position.z = -0.00204;
  casebackGroup.add(cbFlat);

  // Signature Rolex fine fluted tool-engagement ring (144 instanced ridges)
  const fluteGeo = track(new THREE.BoxGeometry(0.00026, 0.00052, 0.00085));
  const fluteCount = 144;
  const flutes = new THREE.InstancedMesh(fluteGeo, mats.steelPolished, fluteCount);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < fluteCount; i++) {
    const a = (i / fluteCount) * Math.PI * 2;
    const r = 0.0159;
    dummy.position.set(Math.cos(a) * r, Math.sin(a) * r, -0.0009);
    dummy.rotation.set(0, 0, a);
    dummy.updateMatrix();
    flutes.setMatrixAt(i, dummy.matrix);
  }
  flutes.instanceMatrix.needsUpdate = true;
  casebackGroup.add(flutes);

  return {
    caseGroup,
    casebackGroup,
    caseGasketMesh,
    dispose: () => disposables.forEach((g) => g.dispose()),
  };
}
