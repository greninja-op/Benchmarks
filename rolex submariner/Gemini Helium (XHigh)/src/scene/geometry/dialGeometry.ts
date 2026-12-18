import * as THREE from 'three';
import { WATCH_DIM } from '../constants';
import type { WatchMaterialBundle } from '../materials/watchMaterials';

export interface DialAssembly {
  dialGroup: THREE.Group;
  dateDiscGroup: THREE.Group;
  hourHandGroup: THREE.Group;
  minuteHandGroup: THREE.Group;
  secondsHandGroup: THREE.Group;
  dispose: () => void;
}

/**
 * Dial assembly with physical date window aperture, applied 18k gold hour markers
 * with discrete Chromalight inserts, sculpted 3D coronet at 12, rotating date disc
 * behind the dial, Mercedes hour hand, tapered minute hand, and lollipop seconds hand.
 */
export function buildDialAssembly(mats: WatchMaterialBundle): DialAssembly {
  const disposables: THREE.BufferGeometry[] = [];
  const track = <T extends THREE.BufferGeometry>(g: T): T => {
    disposables.push(g);
    return g;
  };

  const dialGroup = new THREE.Group();
  dialGroup.name = 'dial';

  const dialTopZ = WATCH_DIM.dialZ + WATCH_DIM.dialThickness * 0.5;

  // 1. Dial disc WITH physical cutout aperture at 3 o'clock
  const dialShape = new THREE.Shape();
  dialShape.absarc(0, 0, WATCH_DIM.dialRadius, 0, Math.PI * 2, false);

  const dw = WATCH_DIM.dateWindowWidth;
  const dh = WATCH_DIM.dateWindowHeight;
  const dcx = WATCH_DIM.dateWindowCenterX;
  const dr = 0.00022;
  const winHole = new THREE.Path();
  winHole.moveTo(dcx - dw / 2 + dr, -dh / 2);
  winHole.lineTo(dcx + dw / 2 - dr, -dh / 2);
  winHole.quadraticCurveTo(dcx + dw / 2, -dh / 2, dcx + dw / 2, -dh / 2 + dr);
  winHole.lineTo(dcx + dw / 2, dh / 2 - dr);
  winHole.quadraticCurveTo(dcx + dw / 2, dh / 2, dcx + dw / 2 - dr, dh / 2);
  winHole.lineTo(dcx - dw / 2 + dr, dh / 2);
  winHole.quadraticCurveTo(dcx - dw / 2, dh / 2, dcx - dw / 2, dh / 2 - dr);
  winHole.lineTo(dcx - dw / 2, -dh / 2 + dr);
  winHole.quadraticCurveTo(dcx - dw / 2, -dh / 2, dcx - dw / 2 + dr, -dh / 2);
  dialShape.holes.push(winHole);

  const dialGeo = track(
    new THREE.ExtrudeGeometry(dialShape, {
      depth: WATCH_DIM.dialThickness,
      bevelEnabled: false,
      curveSegments: 72,
    })
  );
  // Assign planar square UVs matching buildDialTextures (R = 0.485 * S)
  const dp = dialGeo.attributes.position as THREE.BufferAttribute;
  const duv = dialGeo.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < dp.count; i++) {
    const x = dp.getX(i);
    const y = dp.getY(i);
    duv.setXY(
      i,
      0.5 + (x / WATCH_DIM.dialRadius) * 0.485,
      0.5 + (y / WATCH_DIM.dialRadius) * 0.485
    );
  }
  duv.needsUpdate = true;
  dialGeo.translate(0, 0, WATCH_DIM.dialZ - WATCH_DIM.dialThickness * 0.5);

  const dialEdgeMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#041C48'),
    metalness: 0.75,
    roughness: 0.45,
  });
  const dialMesh = new THREE.Mesh(dialGeo, [mats.sunrayDial, dialEdgeMat]);
  dialMesh.receiveShadow = true;
  dialGroup.add(dialMesh);

  // Brass/rhodium solid rear dial backplate (prevents mirrored dial text in rear exploded view!)
  const dialBackGeo = track(new THREE.CircleGeometry(WATCH_DIM.dialRadius - 0.00015, 72));
  dialBackGeo.rotateY(Math.PI);
  const dialBackMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#BFC5CC'),
    metalness: 0.85,
    roughness: 0.38,
  });
  const dialBack = new THREE.Mesh(dialBackGeo, dialBackMat);
  dialBack.position.z = WATCH_DIM.dialZ - WATCH_DIM.dialThickness * 0.52;
  dialGroup.add(dialBack);

  // Clean chamfered date aperture metallic recess frame
  const winFrameShape = new THREE.Shape();
  const pad = 0.00028;
  winFrameShape.moveTo(dcx - dw / 2 - pad, -dh / 2 - pad);
  winFrameShape.lineTo(dcx + dw / 2 + pad, -dh / 2 - pad);
  winFrameShape.lineTo(dcx + dw / 2 + pad, dh / 2 + pad);
  winFrameShape.lineTo(dcx - dw / 2 - pad, dh / 2 + pad);
  winFrameShape.closePath();
  winFrameShape.holes.push(winHole);
  const winFrameGeo = track(
    new THREE.ExtrudeGeometry(winFrameShape, {
      depth: 0.00022,
      bevelEnabled: true,
      bevelSize: 0.00008,
      bevelThickness: 0.00008,
      bevelSegments: 2,
    })
  );
  winFrameGeo.translate(0, 0, dialTopZ - 0.00005);
  const winFrame = new THREE.Mesh(winFrameGeo, mats.steelPolished);
  dialGroup.add(winFrame);

  // 2. Applied 18k yellow gold hour markers + Chromalight blue luminous inserts
  const markerR = 0.01105;

  // 12 o'clock inverted triangle marker
  const triOuter = new THREE.Shape();
  triOuter.moveTo(-0.00205, 0.0133);
  triOuter.lineTo(0.00205, 0.0133);
  triOuter.lineTo(0, 0.00915);
  triOuter.closePath();
  const triOuterGeo = track(
    new THREE.ExtrudeGeometry(triOuter, {
      depth: 0.00038,
      bevelEnabled: true,
      bevelSize: 0.00014,
      bevelThickness: 0.00012,
      bevelSegments: 3,
    })
  );
  triOuterGeo.translate(0, 0, dialTopZ);
  const triGold = new THREE.Mesh(triOuterGeo, mats.goldPolished);
  triGold.castShadow = true;
  dialGroup.add(triGold);

  const triLumeShape = new THREE.Shape();
  triLumeShape.moveTo(-0.00155, 0.01292);
  triLumeShape.lineTo(0.00155, 0.01292);
  triLumeShape.lineTo(0, 0.00975);
  triLumeShape.closePath();
  const triLumeGeo = track(new THREE.ExtrudeGeometry(triLumeShape, { depth: 0.00032, bevelEnabled: false }));
  triLumeGeo.translate(0, 0, dialTopZ + 0.00019);
  dialGroup.add(new THREE.Mesh(triLumeGeo, mats.chromalightLume));

  // 6 & 9 o'clock rectangular applied batons
  const addBaton = (angle: number) => {
    const g = new THREE.Group();
    g.position.set(Math.cos(angle) * 0.0108, Math.sin(angle) * 0.0108, dialTopZ);
    g.rotation.z = angle;

    const bShape = new THREE.Shape();
    bShape.moveTo(-0.00215, -0.00086);
    bShape.lineTo(0.00215, -0.00086);
    bShape.lineTo(0.00215, 0.00086);
    bShape.lineTo(-0.00215, 0.00086);
    bShape.closePath();
    const bGeo = track(
      new THREE.ExtrudeGeometry(bShape, {
        depth: 0.00036,
        bevelEnabled: true,
        bevelSize: 0.00012,
        bevelThickness: 0.00011,
        bevelSegments: 2,
      })
    );
    const bGold = new THREE.Mesh(bGeo, mats.goldPolished);
    bGold.castShadow = true;
    g.add(bGold);

    const lGeo = track(new THREE.BoxGeometry(0.00385, 0.00134, 0.00028));
    const bLume = new THREE.Mesh(lGeo, mats.chromalightLume);
    bLume.position.z = 0.00036;
    g.add(bLume);

    dialGroup.add(g);
  };
  addBaton(-Math.PI / 2); // 6 o'clock
  addBaton(Math.PI); // 9 o'clock

  // Circular applied hour markers at 1, 2, 4, 5, 7, 8, 10, 11
  const dotRimGeo = track(new THREE.TorusGeometry(0.00132, 0.00024, 14, 32));
  const dotFillGeo = track(new THREE.CylinderGeometry(0.00118, 0.00118, 0.00032, 32));
  dotFillGeo.rotateX(Math.PI / 2);
  for (const h of [1, 2, 4, 5, 7, 8, 10, 11]) {
    const ang = Math.PI / 2 - (h / 12) * Math.PI * 2;
    const x = Math.cos(ang) * markerR;
    const y = Math.sin(ang) * markerR;
    const rim = new THREE.Mesh(dotRimGeo, mats.goldPolished);
    rim.position.set(x, y, dialTopZ + 0.00024);
    rim.castShadow = true;
    dialGroup.add(rim);

    const fill = new THREE.Mesh(dotFillGeo, mats.chromalightLume);
    fill.position.set(x, y, dialTopZ + 0.00021);
    dialGroup.add(fill);
  }

  // 3. Applied 3D metallic 5-point Rolex coronet beneath 12 o'clock
  const coronetGroup = new THREE.Group();
  coronetGroup.position.set(0, 0.00705, dialTopZ + 0.00022);
  const spikes: Array<[number, number]> = [
    [-0.00125, 0.0005],
    [-0.00065, 0.0011],
    [0, 0.00135],
    [0.00065, 0.0011],
    [0.00125, 0.0005],
  ];
  const tipGeo = track(new THREE.SphereGeometry(0.00018, 12, 10));
  const baseRingGeo = track(new THREE.TorusGeometry(0.00048, 0.00011, 10, 24));
  const baseRing = new THREE.Mesh(baseRingGeo, mats.steelPolished);
  baseRing.scale.set(1.25, 0.45, 0.7);
  baseRing.position.y = -0.0009;
  coronetGroup.add(baseRing);

  for (const [tx, ty] of spikes) {
    const tip = new THREE.Mesh(tipGeo, mats.steelPolished);
    tip.position.set(tx, ty, 0.00004);
    coronetGroup.add(tip);

    const len = Math.hypot(tx * 0.55, ty + 0.0008);
    const spikeGeo = track(new THREE.CylinderGeometry(0.000065, 0.00013, len, 8));
    const spike = new THREE.Mesh(spikeGeo, mats.steelPolished);
    spike.position.set(tx * 0.72, (ty - 0.0008) * 0.5, 0.00002);
    spike.rotation.z = -Math.atan2(tx * 0.55, ty + 0.0008);
    coronetGroup.add(spike);
  }
  dialGroup.add(coronetGroup);

  // 4. Physical rotating date disc ring behind dial (named `dateDisc`)
  const dateDiscGroup = new THREE.Group();
  dateDiscGroup.name = 'dateDisc';
  const discRingGeo = track(
    new THREE.RingGeometry(WATCH_DIM.dateDiscInnerR, WATCH_DIM.dateDiscOuterR, 128, 2)
  );
  const ddPos = discRingGeo.attributes.position as THREE.BufferAttribute;
  const ddUv = discRingGeo.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < ddPos.count; i++) {
    ddUv.setXY(
      i,
      0.5 + (ddPos.getX(i) / WATCH_DIM.dateDiscOuterR) * 0.49,
      0.5 + (ddPos.getY(i) / WATCH_DIM.dateDiscOuterR) * 0.49
    );
  }
  ddUv.needsUpdate = true;
  const discMesh = new THREE.Mesh(discRingGeo, mats.dateDisc);
  discMesh.position.z = WATCH_DIM.dateDiscZ;
  dateDiscGroup.add(discMesh);

  // Slight disc thickness backing so side/exploded views read solid
  const discBackGeo = track(
    new THREE.CylinderGeometry(
      WATCH_DIM.dateDiscOuterR,
      WATCH_DIM.dateDiscOuterR,
      0.00032,
      96,
      1,
      true
    )
  );
  discBackGeo.rotateX(Math.PI / 2);
  const discBackMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#D5DAE0'),
    metalness: 0.45,
    roughness: 0.45,
    side: THREE.DoubleSide,
  });
  const discRim = new THREE.Mesh(discBackGeo, discBackMat);
  discRim.position.z = WATCH_DIM.dateDiscZ - 0.00016;
  dateDiscGroup.add(discRim);

  // 5. Mercedes Hour Hand (local +Y = 12 o'clock pointing direction)
  const hourHandGroup = new THREE.Group();
  hourHandGroup.name = 'hourHand';
  hourHandGroup.position.z = WATCH_DIM.hourHandZ;

  // Base collar
  const hHubGeo = track(new THREE.CylinderGeometry(0.00125, 0.00125, 0.00028, 32));
  hHubGeo.rotateX(Math.PI / 2);
  hourHandGroup.add(new THREE.Mesh(hHubGeo, mats.goldPolished));

  // Tapered gold shaft + spear tip
  const hShape = new THREE.Shape();
  hShape.moveTo(-0.00072, -0.0010);
  hShape.lineTo(0.00072, -0.0010);
  hShape.lineTo(0.00084, 0.0072);
  hShape.lineTo(0, 0.0094);
  hShape.lineTo(-0.00084, 0.0072);
  hShape.closePath();
  const hShaftGeo = track(
    new THREE.ExtrudeGeometry(hShape, {
      depth: 0.00022,
      bevelEnabled: true,
      bevelSize: 0.00005,
      bevelThickness: 0.00004,
      bevelSegments: 2,
    })
  );
  const hShaft = new THREE.Mesh(hShaftGeo, mats.goldPolished);
  hShaft.castShadow = true;
  hourHandGroup.add(hShaft);

  // Lower Chromalight fill strip on hour shaft
  const hLumeStripGeo = track(new THREE.BoxGeometry(0.0009, 0.0033, 0.00018));
  const hLumeStrip = new THREE.Mesh(hLumeStripGeo, mats.chromalightLume);
  hLumeStrip.position.set(0, 0.0029, 0.00019);
  hourHandGroup.add(hLumeStrip);

  // Iconic Mercedes circular badge + 3-spoke gold dividers
  const mercRingGeo = track(new THREE.TorusGeometry(0.00182, 0.00022, 12, 36));
  const mercRing = new THREE.Mesh(mercRingGeo, mats.goldPolished);
  mercRing.position.set(0, 0.00595, 0.00016);
  mercRing.castShadow = true;
  hourHandGroup.add(mercRing);

  const mercDiscGeo = track(new THREE.CylinderGeometry(0.00166, 0.00166, 0.0002, 32));
  mercDiscGeo.rotateX(Math.PI / 2);
  const mercDisc = new THREE.Mesh(mercDiscGeo, mats.chromalightLume);
  mercDisc.position.set(0, 0.00595, 0.00015);
  hourHandGroup.add(mercDisc);

  const spokeGeo = track(new THREE.BoxGeometry(0.00022, 0.00172, 0.00026));
  for (const ang of [0, (2 * Math.PI) / 3, (4 * Math.PI) / 3]) {
    const spoke = new THREE.Mesh(spokeGeo, mats.goldPolished);
    spoke.position.set(
      Math.sin(ang) * 0.00084,
      0.00595 - Math.cos(ang) * 0.00084,
      0.00018
    );
    spoke.rotation.z = ang;
    hourHandGroup.add(spoke);
  }

  // 6. Tapered Minute Hand
  const minuteHandGroup = new THREE.Group();
  minuteHandGroup.name = 'minuteHand';
  minuteHandGroup.position.z = WATCH_DIM.minuteHandZ;

  const mHubGeo = track(new THREE.CylinderGeometry(0.00095, 0.00095, 0.00032, 32));
  mHubGeo.rotateX(Math.PI / 2);
  minuteHandGroup.add(new THREE.Mesh(mHubGeo, mats.goldPolished));

  const mShape = new THREE.Shape();
  mShape.moveTo(-0.00062, -0.0011);
  mShape.lineTo(0.00062, -0.0011);
  mShape.lineTo(0.00072, 0.0114);
  mShape.lineTo(0, 0.01385);
  mShape.lineTo(-0.00072, 0.0114);
  mShape.closePath();
  const mShaftGeo = track(
    new THREE.ExtrudeGeometry(mShape, {
      depth: 0.00022,
      bevelEnabled: true,
      bevelSize: 0.00004,
      bevelThickness: 0.00004,
      bevelSegments: 2,
    })
  );
  const mShaft = new THREE.Mesh(mShaftGeo, mats.goldPolished);
  mShaft.castShadow = true;
  minuteHandGroup.add(mShaft);

  const mLumeGeo = track(new THREE.BoxGeometry(0.00082, 0.0092, 0.00018));
  const mLume = new THREE.Mesh(mLumeGeo, mats.chromalightLume);
  mLume.position.set(0, 0.0067, 0.00019);
  minuteHandGroup.add(mLume);

  // 7. Lollipop Sweep Seconds Hand
  const secondsHandGroup = new THREE.Group();
  secondsHandGroup.name = 'secondsHand';
  secondsHandGroup.position.z = WATCH_DIM.secondsHandZ;

  const sHubGeo = track(new THREE.CylinderGeometry(0.00066, 0.00066, 0.00038, 24));
  sHubGeo.rotateX(Math.PI / 2);
  secondsHandGroup.add(new THREE.Mesh(sHubGeo, mats.goldPolished));

  // Center pinion cap hole dot
  const capDotGeo = track(new THREE.CylinderGeometry(0.00022, 0.00022, 0.00042, 16));
  capDotGeo.rotateX(Math.PI / 2);
  secondsHandGroup.add(new THREE.Mesh(capDotGeo, mats.steelPolished));

  const sNeedleGeo = track(new THREE.BoxGeometry(0.00022, 0.0185, 0.00012));
  const sNeedle = new THREE.Mesh(sNeedleGeo, mats.goldPolished);
  sNeedle.position.set(0, 0.0052, 0.00008);
  sNeedle.castShadow = true;
  secondsHandGroup.add(sNeedle);

  // Counterweight tail ring
  const tailGeo = track(new THREE.CylinderGeometry(0.0006, 0.0006, 0.00014, 24));
  tailGeo.rotateX(Math.PI / 2);
  const tail = new THREE.Mesh(tailGeo, mats.goldPolished);
  tail.position.set(0, -0.0038, 0.00008);
  secondsHandGroup.add(tail);

  // Iconic luminous lollipop circle (~65% down the needle)
  const lolliRingGeo = track(new THREE.TorusGeometry(0.00102, 0.00016, 12, 28));
  const lolliRing = new THREE.Mesh(lolliRingGeo, mats.goldPolished);
  lolliRing.position.set(0, 0.0086, 0.00012);
  secondsHandGroup.add(lolliRing);

  const lolliFillGeo = track(new THREE.CylinderGeometry(0.0009, 0.0009, 0.00016, 28));
  lolliFillGeo.rotateX(Math.PI / 2);
  const lolliFill = new THREE.Mesh(lolliFillGeo, mats.chromalightLume);
  lolliFill.position.set(0, 0.0086, 0.00012);
  secondsHandGroup.add(lolliFill);

  return {
    dialGroup,
    dateDiscGroup,
    hourHandGroup,
    minuteHandGroup,
    secondsHandGroup,
    dispose: () => {
      disposables.forEach((g) => g.dispose());
      dialEdgeMat.dispose();
      dialBackMat.dispose();
      discBackMat.dispose();
    },
  };
}
