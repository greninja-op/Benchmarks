import * as THREE from 'three';
import type { AirPodsFinish } from './finishes';
import {
  CUP_POWER,
  CUP_RY,
  CUP_RZ,
  createAcousticBaffleGeometry,
  createCurvedPcbGeometry,
  createCushionBasketRimGeometry,
  createDigitalCrownDialGeometry,
  createEarCupShellGeometry,
  createEarCushionGeometry,
  createHeadbandCanopyGeometry,
  createHeadbandSleeveGeometry,
  createInternalChassisGeometry,
  createMagneticRingGeometry,
  createPillGeometry,
  createSmartCaseBodyGeometry,
  createSuperellipseCap,
  earCupShoulderFrame,
} from './geometry';
import type { ProceduralTextureSet } from './textures';

export interface AnchorSockets {
  crown: THREE.Object3D;
  noiseControl: THREE.Object3D;
  canopy: THREE.Object3D;
  shell: THREE.Object3D;
  chassis: THREE.Object3D;
  electronics: THREE.Object3D;
  driver: THREE.Object3D;
  baffle: THREE.Object3D;
  cushion: THREE.Object3D;
}

export interface AirPodsMaxRig {
  root: THREE.Group;
  headsetGroup: THREE.Group;
  rightCupPivot: THREE.Group;
  leftCupPivot: THREE.Group;
  crownDial: THREE.Object3D;
  smartCaseGroup: THREE.Group;
  flapPivot: THREE.Group;
  shadowPlane: THREE.Mesh;
  anchors: AnchorSockets;
  applyFinish: (a: AirPodsFinish, b: AirPodsFinish, t: number) => void;
  setMechanicalState: (opts: {
    cupSwivel: number;
    cupTilt: number;
    crownAngle: number;
    detachAmount: number;
    explodeAmount: number;
    caseY: number;
    caseOpacity: number;
    flapOpenAngle: number;
    headsetOffsetY: number;
    shadowOpacity: number;
  }) => void;
  dispose: () => void;
}

function orientOnSurface(obj: THREE.Object3D, pos: THREE.Vector3, normal: THREE.Vector3, tangent: THREE.Vector3) {
  obj.position.copy(pos);
  const binormal = new THREE.Vector3().crossVectors(normal, tangent).normalize();
  const orthoTangent = new THREE.Vector3().crossVectors(binormal, normal).normalize();
  // Local +Y aligns with outward normal, local +X aligns with perimeter tangent
  const mat = new THREE.Matrix4().makeBasis(orthoTangent, normal, binormal);
  obj.quaternion.setFromRotationMatrix(mat);
}

export function buildAirPodsMaxRig(textures: ProceduralTextureSet): AirPodsMaxRig {
  const root = new THREE.Group();
  const headsetGroup = new THREE.Group();
  root.add(headsetGroup);

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  // --- Shared PBR Materials (dynamically morphed across all 5 finishes) ---
  const aluminumMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#d7dadf',
      metalness: 0.92,
      roughness: 0.24,
      normalMap: textures.aluminumNormal,
      normalScale: new THREE.Vector2(0.08, 0.08),
      roughnessMap: textures.aluminumRoughness,
      envMapIntensity: 1.15,
      clearcoat: 0.14,
      clearcoatRoughness: 0.22,
      transparent: false,
      opacity: 1,
    })
  );

  // Separate clone for Right shell so exploded-view cutaway translucency leaves Left cup crisp
  const rightShellMat = trackMat(aluminumMat.clone());

  const chromeMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#f2f4f8',
      metalness: 1.0,
      roughness: 0.055,
      envMapIntensity: 1.35,
      clearcoat: 0.4,
      clearcoatRoughness: 0.04,
    })
  );

  const crownCapMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#d7dadf',
      metalness: 0.85,
      roughness: 0.34,
      normalMap: textures.aluminumNormal,
      normalScale: new THREE.Vector2(0.12, 0.12),
      envMapIntensity: 1.05,
    })
  );

  const sleeveMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#eaecee',
      metalness: 0.0,
      roughness: 0.62,
      clearcoat: 0.06,
      clearcoatRoughness: 0.72,
    })
  );

  const canopyMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#e0e3e7',
      map: textures.canopyColor,
      alphaMap: textures.canopyAlpha,
      alphaTest: 0.36,
      normalMap: textures.canopyNormal,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughness: 0.86,
      metalness: 0.0,
      sheen: 0.55,
      sheenRoughness: 0.6,
      sheenColor: new THREE.Color('#ffffff'),
      side: THREE.DoubleSide,
    })
  );

  const cushionMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#e4e6ea',
      map: textures.knitColor,
      normalMap: textures.knitNormal,
      normalScale: new THREE.Vector2(1.15, 1.15),
      roughnessMap: textures.knitRoughness,
      roughness: 0.96,
      metalness: 0.0,
      sheen: 0.9,
      sheenRoughness: 0.52,
      sheenColor: new THREE.Color('#f7f8fa'),
    })
  );

  const innerMeshMatL = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#cfd2d8',
      map: textures.innerMeshL,
      normalMap: textures.innerMeshNormal,
      normalScale: new THREE.Vector2(0.55, 0.55),
      roughness: 0.95,
      metalness: 0.0,
      sheen: 0.4,
    })
  );

  const innerMeshMatR = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#cfd2d8',
      map: textures.innerMeshR,
      normalMap: textures.innerMeshNormal,
      normalScale: new THREE.Vector2(0.55, 0.55),
      roughness: 0.95,
      metalness: 0.0,
      sheen: 0.4,
    })
  );

  const baffleMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#c5c8ce',
      roughness: 0.46,
      metalness: 0.12,
      clearcoat: 0.08,
    })
  );

  const baffleGrilleMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#c5c8ce',
      map: textures.baffleGrilleColor,
      normalMap: textures.baffleGrilleNormal,
      normalScale: new THREE.Vector2(1.25, 1.25),
      roughnessMap: textures.baffleGrilleRoughness,
      roughness: 0.85,
      metalness: 0.14,
    })
  );

  const basketVentMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#bfc3ca',
      map: textures.basketVentColor,
      normalMap: textures.basketVentNormal,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughness: 0.65,
      metalness: 0.25,
      side: THREE.DoubleSide,
    })
  );

  const darkRecessMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#181a1f',
      roughness: 0.42,
      metalness: 0.35,
    })
  );

  const magnetRingMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#2c3037',
      roughness: 0.32,
      metalness: 0.68,
    })
  );

  const chassisMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#1c1f24',
      roughness: 0.38,
      metalness: 0.52,
    })
  );

  const copperFlexMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#c8804a',
      roughness: 0.28,
      metalness: 0.88,
    })
  );

  const batteryMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#24272c',
      roughness: 0.36,
      metalness: 0.4,
    })
  );

  const pcbMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#ffffff',
      map: textures.pcbColor,
      roughnessMap: textures.pcbRoughness,
      roughness: 0.85,
      metalness: 0.35,
    })
  );

  const driverConeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#ffffff',
      map: textures.driverConeColor,
      normalMap: textures.driverConeNormal,
      normalScale: new THREE.Vector2(1.0, 1.0),
      roughness: 0.62,
      metalness: 0.22,
    })
  );

  const neodymiumMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#cfd4dc',
      roughness: 0.16,
      metalness: 0.96,
    })
  );

  const smartCaseOuterMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#d5d8de',
      normalMap: textures.caseNormal,
      normalScale: new THREE.Vector2(0.28, 0.28),
      roughnessMap: textures.caseRoughness,
      roughness: 0.78,
      metalness: 0.0,
      sheen: 0.32,
      sheenRoughness: 0.75,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
    })
  );

  const smartCaseLiningMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#9ea2ab',
      roughness: 0.96,
      metalness: 0.0,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
    })
  );

  // --- 1. Headband Arch, Canopy, Silicone Sleeves, Chrome Collars & Telescoping Rods ---
  const headbandGroup = new THREE.Group();
  headsetGroup.add(headbandGroup);

  const { geometry: canopyGeo, frontRailPoints, backRailPoints } = createHeadbandCanopyGeometry();
  trackGeo(canopyGeo);
  const canopyMesh = new THREE.Mesh(canopyGeo, canopyMat);
  canopyMesh.castShadow = true;
  canopyMesh.receiveShadow = true;
  headbandGroup.add(canopyMesh);

  // Twin curved stainless steel / silicone-coated frame rails hugging canopy front & back edges
  const frontRailGeo = trackGeo(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(frontRailPoints), 64, 0.017, 16, false)
  );
  const backRailGeo = trackGeo(
    new THREE.TubeGeometry(new THREE.CatmullRomCurve3(backRailPoints), 64, 0.017, 16, false)
  );
  const frontRail = new THREE.Mesh(frontRailGeo, sleeveMat);
  const backRail = new THREE.Mesh(backRailGeo, sleeveMat);
  frontRail.castShadow = true;
  backRail.castShadow = true;
  headbandGroup.add(frontRail, backRail);

  // Tapered matte silicone sleeves curving gracefully down to the chrome end collars
  const sleeveL = new THREE.Mesh(trackGeo(createHeadbandSleeveGeometry(-1)), sleeveMat);
  const sleeveR = new THREE.Mesh(trackGeo(createHeadbandSleeveGeometry(1)), sleeveMat);
  sleeveL.castShadow = true;
  sleeveR.castShadow = true;
  headbandGroup.add(sleeveL, sleeveR);

  // Chrome collars & telescoping stainless-steel arms descending directly into cup hinge wells
  const collarGeo = trackGeo(new THREE.CylinderGeometry(0.059, 0.057, 0.038, 40));
  const ringLipGeo = trackGeo(new THREE.TorusGeometry(0.057, 0.004, 12, 36));
  ringLipGeo.rotateX(Math.PI / 2);

  for (const side of [-1, 1] as const) {
    const xBase = side * 0.688;
    const collar = new THREE.Mesh(collarGeo, chromeMat);
    collar.position.set(xBase, 0.215, 0);
    collar.castShadow = true;
    headbandGroup.add(collar);

    const lip = new THREE.Mesh(ringLipGeo, darkRecessMat);
    lip.position.set(xBase, 0.197, 0);
    headbandGroup.add(lip);

    // Smooth curved telescoping stem seats DEEP inside the ear cup hinge socket (zero gap!)
    const rodCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(xBase, 0.215, 0),
      new THREE.Vector3(side * 0.668, 0.125, 0),
      new THREE.Vector3(side * 0.642, 0.025, 0),
    ]);
    const curvedRod = new THREE.Mesh(
      trackGeo(new THREE.TubeGeometry(rodCurve, 24, 0.0285, 28, false)),
      chromeMat
    );
    curvedRod.castShadow = true;
    headbandGroup.add(curvedRod);
  }

  // Canopy anchor socket for macro leader lines
  const canopyAnchor = new THREE.Object3D();
  canopyAnchor.position.set(0, 0.945, 0.08);
  headbandGroup.add(canopyAnchor);

  // --- Shared Cup Sub-Geometries ---
  const shellGeo = trackGeo(createEarCupShellGeometry());
  const baffleGeo = trackGeo(createAcousticBaffleGeometry());
  const baffleGrilleGeo = trackGeo(createSuperellipseCap(-0.008, CUP_RY * 0.77, CUP_RZ * 0.75, 2.9, 72, false, 0.032));
  const cushionGeo = trackGeo(createEarCushionGeometry());
  const cushionBasketRimGeo = trackGeo(createCushionBasketRimGeometry());
  const cushionBasketBackGeo = trackGeo(createSuperellipseCap(0.118, CUP_RY * 0.495, CUP_RZ * 0.48, 3.1, 64, true, 0.0));
  const innerMeshGeo = trackGeo(createSuperellipseCap(-0.056, CUP_RY * 0.565, CUP_RZ * 0.555, CUP_POWER, 64, false, 0.015));
  const magRingCushionGeo = trackGeo(createMagneticRingGeometry(0.0, 0.805, 0.935, 0.016));
  const magRingBaffleGeo = trackGeo(createMagneticRingGeometry(0.002, 0.81, 0.92, 0.012));
  const wellGeo = trackGeo(new THREE.CylinderGeometry(0.048, 0.040, 0.016, 32));
  const screwGeo = trackGeo(new THREE.CylinderGeometry(0.009, 0.009, 0.008, 12));
  screwGeo.rotateZ(Math.PI / 2);

  // Ultra-slim flat recessed microphone slit geometry (zero bevel protrusion on curved shoulder!)
  const micSlitGeo = trackGeo(new THREE.BoxGeometry(0.056, 0.004, 0.011));
  const sensorDotGeo = trackGeo(new THREE.CylinderGeometry(0.018, 0.018, 0.006, 20));
  sensorDotGeo.rotateZ(Math.PI / 2);

  // Internal Exploded-View Sub-Geometries (Right Ear Cup hero explosion!)
  const chassisGeo = trackGeo(createInternalChassisGeometry());
  const pcbGeo = trackGeo(createCurvedPcbGeometry());
  const crownDialGeo = trackGeo(createDigitalCrownDialGeometry(0.064, 0.036, 48));
  const crownBezelGeo = trackGeo(new THREE.CylinderGeometry(0.073, 0.078, 0.022, 48));
  const crownCapGeo = trackGeo(new THREE.CylinderGeometry(0.057, 0.057, 0.008, 48));
  const pillGeo = trackGeo(createPillGeometry(0.116, 0.046, 0.024));
  const pillBezelGeo = trackGeo(createPillGeometry(0.132, 0.060, 0.014));

  // Tracking layer references for Right cup explosion + Left/Right cushion detach
  const rightLayerGroups: {
    shell: THREE.Group;
    chassis: THREE.Group;
    electronics: THREE.Group;
    driver: THREE.Group;
    baffle: THREE.Group;
    cushion: THREE.Group;
  } = {
    shell: new THREE.Group(),
    chassis: new THREE.Group(),
    electronics: new THREE.Group(),
    driver: new THREE.Group(),
    baffle: new THREE.Group(),
    cushion: new THREE.Group(),
  };

  let leftCushionGroup!: THREE.Group;
  let crownDialMesh!: THREE.Mesh;

  const anchorRefs: Partial<AnchorSockets> = {
    canopy: canopyAnchor,
  };

  const buildCup = (side: 1 | -1): THREE.Group => {
    const isRight = side === 1;
    const pivot = new THREE.Group();
    // Hinge pivot placed at x = ±0.642, y = 0.078 matching curved chrome telescoping rod
    pivot.position.set(side * 0.642, 0.078, 0);

    // Offset cup body slightly toward +Z from hinge so flat Smart Case swivel tucks cups snugly center!
    const cupRoot = new THREE.Group();
    cupRoot.position.set(0, -0.468, 0.19);
    pivot.add(cupRoot);

    // Mirror left cup cleanly via inner scale X? Better: rotate Y by PI on left cup inner assembly
    // so normals and vertex winding stay 100% outward with zero negative determinant glitches!
    const cupFrame = new THREE.Group();
    if (!isRight) cupFrame.rotation.y = Math.PI;
    cupRoot.add(cupFrame);

    // 1. OUTER ANODIZED ALUMINUM SHELL
    const shellGroup = isRight ? rightLayerGroups.shell : new THREE.Group();
    cupFrame.add(shellGroup);

    const shellMesh = new THREE.Mesh(shellGeo, isRight ? rightShellMat : aluminumMat);
    shellMesh.castShadow = true;
    shellMesh.receiveShadow = true;
    shellGroup.add(shellMesh);

    // Recessed dark hinge socket well flush on top curve right around telescoping rod entry
    const well = new THREE.Mesh(wellGeo, darkRecessMat);
    well.position.set(0.095, 0.483, isRight ? -0.19 : 0.19);
    shellGroup.add(well);

    // Top-front + bottom dual microphone slits matching f7c74c35.jpg & 2dbbb877.jpg
    const micAngles = [
      { a: Math.PI * 0.25, x: 0.138 }, // Upper front mic slit (below Digital Crown!)
      { a: -Math.PI * 0.42, x: 0.125 }, // Lower front mic slit
      { a: -Math.PI * 0.54, x: 0.122 }, // Bottom rear mic / Lightning port slot
    ];
    for (const m of micAngles) {
      const fr = earCupShoulderFrame(m.a, m.x);
      const slit = new THREE.Mesh(micSlitGeo, darkRecessMat);
      orientOnSurface(slit, fr.position.clone().addScaledVector(fr.normal, -0.0018), fr.normal, fr.tangent);
      shellGroup.add(slit);
    }

    // Bottom Lightning port stainless bezel ring on bottom curve (matching f7c74c35.jpg)
    const portFrame = earCupShoulderFrame(-Math.PI * 0.5, 0.145);
    const portMesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.072, 0.004, 0.02)), darkRecessMat);
    orientOnSurface(portMesh, portFrame.position.clone().addScaledVector(portFrame.normal, -0.0018), portFrame.normal, portFrame.tangent);
    shellGroup.add(portMesh);

    if (isRight) {
      // Digital Crown perched on upper +Z curve of Right ear cup (matches 2dbbb877.jpg!)
      const crownFrame = earCupShoulderFrame(Math.PI * 0.365, 0.106);
      const crownSocket = new THREE.Group();
      orientOnSurface(crownSocket, crownFrame.position.clone().addScaledVector(crownFrame.normal, 0.004), crownFrame.normal, crownFrame.tangent);
      shellGroup.add(crownSocket);

      const bezel = new THREE.Mesh(crownBezelGeo, darkRecessMat);
      bezel.position.y = -0.003;
      crownSocket.add(bezel);

      const dialPivot = new THREE.Group();
      dialPivot.position.y = 0.018;
      crownSocket.add(dialPivot);

      crownDialMesh = new THREE.Mesh(crownDialGeo, rightShellMat);
      crownDialMesh.castShadow = true;
      dialPivot.add(crownDialMesh);

      const cap = new THREE.Mesh(crownCapGeo, crownCapMat);
      cap.position.y = 0.02;
      dialPivot.add(cap);

      const crownAnchor = new THREE.Object3D();
      crownAnchor.position.set(0, 0.036, 0);
      crownSocket.add(crownAnchor);
      anchorRefs.crown = crownAnchor;

      // Flush Oval Noise Control Pill on opposite side of telescoping stem (-Z top curve)
      const ncFrame = earCupShoulderFrame(Math.PI * 0.655, 0.112);
      const ncSocket = new THREE.Group();
      orientOnSurface(ncSocket, ncFrame.position.clone().addScaledVector(ncFrame.normal, 0.002), ncFrame.normal, ncFrame.tangent);
      shellGroup.add(ncSocket);

      const ncBezel = new THREE.Mesh(pillBezelGeo, darkRecessMat);
      ncBezel.position.y = -0.003;
      ncSocket.add(ncBezel);

      const ncPill = new THREE.Mesh(pillGeo, rightShellMat);
      ncPill.position.y = 0.006;
      ncPill.castShadow = true;
      ncSocket.add(ncPill);

      const ncAnchor = new THREE.Object3D();
      ncAnchor.position.set(0, 0.022, 0);
      ncSocket.add(ncAnchor);
      anchorRefs.noiseControl = ncAnchor;

      // Small chrome stub stem shown ONLY during Exploded View (matches cef2069f.jpg!)
      const explodedStem = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.028, 0.028, 0.19, 24)),
        chromeMat
      );
      explodedStem.name = 'explodedStem';
      explodedStem.position.set(0.11, 0.575, -0.19);
      explodedStem.visible = false;
      shellGroup.add(explodedStem);

      const shellAnchor = new THREE.Object3D();
      shellAnchor.position.set(0.24, 0.34, 0.14);
      shellGroup.add(shellAnchor);
      anchorRefs.shell = shellAnchor;

      // 2. INTERNAL DARK STRUCTURAL CHASSIS (visible in exploded view inside cutaway shell)
      const chassisGroup = rightLayerGroups.chassis;
      cupFrame.add(chassisGroup);

      const chassis = new THREE.Mesh(chassisGeo, chassisMat);
      chassis.position.x = 0.135;
      chassisGroup.add(chassis);

      // Copper ribbon flex trace curving around inner rim (matches cef2069f.jpg layer 1!)
      const flexPts: THREE.Vector3[] = [];
      for (let i = 0; i <= 16; i++) {
        const a = -Math.PI * 0.52 + (i / 16) * Math.PI * 1.04;
        flexPts.push(new THREE.Vector3(0.165, Math.sin(a) * 0.35, Math.cos(a) * 0.255));
      }
      const copperTrace = new THREE.Mesh(
        trackGeo(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(flexPts), 32, 0.0065, 8, false)),
        copperFlexMat
      );
      chassisGroup.add(copperTrace);

      // Corner screw standoffs
      for (const ang of [0.65, 2.5, -0.65, -2.5]) {
        const boss = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.024, 0.024, 0.04, 16)), neodymiumMat);
        boss.rotation.z = Math.PI / 2;
        boss.position.set(0.14, Math.sin(ang) * 0.28, Math.cos(ang) * 0.22);
        chassisGroup.add(boss);
      }

      const chassisAnchor = new THREE.Object3D();
      chassisAnchor.position.set(0.145, -0.34, 0.2);
      chassisGroup.add(chassisAnchor);
      anchorRefs.chassis = chassisAnchor;

      // 3. H1 CHIP, BATTERY CELLS & SENSOR ELECTRONICS MODULE (exploded layer 2)
      const elecGroup = rightLayerGroups.electronics;
      cupFrame.add(elecGroup);

      // Twin rounded battery / shield enclosures matching cef2069f.jpg layer 2
      const cellLGeo = trackGeo(new THREE.BoxGeometry(0.068, 0.36, 0.14));
      const cellRGeo = trackGeo(new THREE.BoxGeometry(0.056, 0.28, 0.16));
      const cellL = new THREE.Mesh(cellLGeo, batteryMat);
      cellL.position.set(0.125, -0.02, 0.115);
      const cellR = new THREE.Mesh(cellRGeo, batteryMat);
      cellR.position.set(0.115, -0.01, -0.105);
      elecGroup.add(cellL, cellR);

      // Curved bottom C-shaped logic PCB with H1 SoP texture
      const pcbMesh = new THREE.Mesh(pcbGeo, pcbMat);
      pcbMesh.position.set(0.12, -0.04, 0);
      elecGroup.add(pcbMesh);

      // Top switch encoder blocks (Digital Crown + Noise Control internal actuators!)
      const encA = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.045, 0.045, 0.04, 24)), neodymiumMat);
      encA.position.set(0.12, 0.33, 0.105);
      const encB = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.048, 0.048, 0.078)), chassisMat);
      encB.position.set(0.12, 0.32, -0.095);
      elecGroup.add(encA, encB);

      // Curving black ribbon flex cables joining top encoders to mainboard
      const cableCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.12, 0.31, 0.08),
        new THREE.Vector3(0.128, 0.22, 0.01),
        new THREE.Vector3(0.12, 0.05, -0.02),
        new THREE.Vector3(0.12, -0.18, 0.0),
      ]);
      const cable = new THREE.Mesh(
        trackGeo(new THREE.TubeGeometry(cableCurve, 24, 0.011, 8, false)),
        darkRecessMat
      );
      elecGroup.add(cable);

      const elecAnchor = new THREE.Object3D();
      elecAnchor.position.set(0.125, 0.34, 0.06);
      elecGroup.add(elecAnchor);
      anchorRefs.electronics = elecAnchor;

      // 4. CUSTOM 40MM DUAL-NEODYMIUM DYNAMIC DRIVER (exploded layer 3)
      const driverGroup = rightLayerGroups.driver;
      cupFrame.add(driverGroup);

      // Outer anodized mounting flange ring with tabs
      const flange = new THREE.Mesh(
        trackGeo(new THREE.TorusGeometry(0.215, 0.018, 16, 64)),
        chassisMat
      );
      flange.rotation.y = Math.PI / 2;
      flange.position.set(0.09, -0.01, 0);
      driverGroup.add(flange);

      // Dual-neodymium concentric ring magnet assembly facing outward (+X)
      const outerMag = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.125, 0.132, 0.048, 48)),
        neodymiumMat
      );
      outerMag.rotation.z = Math.PI / 2;
      outerMag.position.set(0.115, -0.01, 0);
      const innerMag = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.078, 0.082, 0.062, 40)),
        darkRecessMat
      );
      innerMag.rotation.z = Math.PI / 2;
      innerMag.position.set(0.122, -0.01, 0);
      driverGroup.add(outerMag, innerMag);

      // Woven acoustic diaphragm cone & pleated surround facing ear (-X)
      const coneGeo = trackGeo(new THREE.CircleGeometry(0.205, 64));
      coneGeo.rotateY(-Math.PI / 2);
      const cone = new THREE.Mesh(coneGeo, driverConeMat);
      cone.position.set(0.082, -0.01, 0);
      driverGroup.add(cone);

      const backBasket = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.185, 0.212, 0.042, 40, 1, true)),
        chassisMat
      );
      backBasket.rotation.z = Math.PI / 2;
      backBasket.position.set(0.095, -0.01, 0);
      driverGroup.add(backBasket);

      // 6 mounting tabs around perimeter
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const tab = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.016, 0.032, 0.028)), chassisMat);
        tab.position.set(0.09, -0.01 + Math.sin(a) * 0.242, Math.cos(a) * 0.242);
        tab.rotation.x = a;
        driverGroup.add(tab);
      }

      const driverAnchor = new THREE.Object3D();
      driverAnchor.position.set(0.10, -0.25, 0.1);
      driverGroup.add(driverAnchor);
      anchorRefs.driver = driverAnchor;
    }

    // 5. INNER ACOUSTIC BAFFLE & HONEYCOMB SPEAKER GRILLE (visible on cushion detach!)
    const baffleGroup = isRight ? rightLayerGroups.baffle : new THREE.Group();
    cupFrame.add(baffleGroup);

    const baffleBody = new THREE.Mesh(baffleGeo, baffleMat);
    baffleBody.receiveShadow = true;
    baffleGroup.add(baffleBody);

    const baffleGrille = new THREE.Mesh(baffleGrilleGeo, baffleGrilleMat);
    baffleGrille.receiveShadow = true;
    baffleGroup.add(baffleGrille);

    // Perimeter dark magnetic mating ring on baffle face
    const baffleMagRing = new THREE.Mesh(magRingBaffleGeo, magnetRingMat);
    baffleGroup.add(baffleMagRing);

    // Optical proximity sensor window + tiny perimeter magnetic pins (matching d82706f4.jpg!)
    const proxWindow = new THREE.Mesh(sensorDotGeo, darkRecessMat);
    proxWindow.position.set(-0.012, 0.34, 0);
    baffleGroup.add(proxWindow);

    for (const ang of [0.65, 2.48, -0.65, -2.48]) {
      const pin = new THREE.Mesh(screwGeo, neodymiumMat);
      pin.position.set(-0.012, Math.sin(ang) * 0.365, Math.cos(ang) * 0.305);
      baffleGroup.add(pin);
    }

    // Rear optical sensor flex bracket (visible behind baffle in Exploded View layer 4)
    if (isRight) {
      const rearBracket = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.036, 0.12, 0.08)), darkRecessMat);
      rearBracket.position.set(0.135, 0.01, -0.02);
      baffleGroup.add(rearBracket);

      const baffleAnchor = new THREE.Object3D();
      baffleAnchor.position.set(0.0, 0.36, 0.05);
      baffleGroup.add(baffleAnchor);
      anchorRefs.baffle = baffleAnchor;
    }

    // 6. MAGNETIC KNIT-MESH EAR CUSHION & INNER WOVEN "L" / "R" MESH
    const cushionGroup = isRight ? rightLayerGroups.cushion : new THREE.Group();
    if (!isRight) leftCushionGroup = cushionGroup;
    cupFrame.add(cushionGroup);

    const cushionMesh = new THREE.Mesh(cushionGeo, cushionMat);
    cushionMesh.castShadow = true;
    cushionMesh.receiveShadow = true;
    cushionGroup.add(cushionMesh);

    // Subtle darker-woven "R" / "L" inner acoustic mesh floor inside ear cushion!
    // Left cup is rotated PI around Y, so flip innerMesh plane appropriately so letter reads upright!
    const innerMesh = new THREE.Mesh(
      innerMeshGeo,
      isRight ? innerMeshMatR : innerMeshMatL
    );
    if (!isRight) {
      innerMesh.rotation.x = 0;
    }
    cushionGroup.add(innerMesh);

    // Rear magnetic attachment ring & raised side-vented acoustic basket (matches cef2069f.jpg layer 5!)
    const cushionMagRing = new THREE.Mesh(magRingCushionGeo, magnetRingMat);
    cushionGroup.add(cushionMagRing);

    const basketRim = new THREE.Mesh(cushionBasketRimGeo, basketVentMat);
    cushionGroup.add(basketRim);

    const basketBack = new THREE.Mesh(cushionBasketBackGeo, baffleGrilleMat);
    cushionGroup.add(basketBack);

    if (isRight) {
      const cushionAnchor = new THREE.Object3D();
      cushionAnchor.position.set(-0.18, -0.25, 0.25);
      cushionGroup.add(cushionAnchor);
      anchorRefs.cushion = cushionAnchor;
    }

    return pivot;
  };

  const rightCupPivot = buildCup(1);
  const leftCupPivot = buildCup(-1);
  headsetGroup.add(rightCupPivot, leftCupPivot);

  // --- 2. Color-Matched Smart Case with Articulated Magnetic Top Flap ---
  const smartCaseGroup = new THREE.Group();
  root.add(smartCaseGroup);

  const scGeo = createSmartCaseBodyGeometry();
  trackGeo(scGeo.frontWall);
  trackGeo(scGeo.backWall);
  trackGeo(scGeo.gusset);
  trackGeo(scGeo.innerBack);
  trackGeo(scGeo.flap);
  trackGeo(scGeo.flapBorder);

  const scFront = new THREE.Mesh(scGeo.frontWall, smartCaseOuterMat);
  const scBack = new THREE.Mesh(scGeo.backWall, smartCaseOuterMat);
  const scGusset = new THREE.Mesh(scGeo.gusset, smartCaseOuterMat);
  const scLining = new THREE.Mesh(scGeo.innerBack, smartCaseLiningMat);
  scFront.castShadow = true;
  scFront.receiveShadow = true;
  scBack.castShadow = true;
  scGusset.receiveShadow = true;
  smartCaseGroup.add(scFront, scBack, scGusset, scLining);

  // Hinged top magnetic flap rotating smoothly over center upper seam
  const flapPivot = new THREE.Group();
  flapPivot.position.set(0, 0.085, -0.22);
  smartCaseGroup.add(flapPivot);

  // Offset flap mesh forward cleanly outside front twin-pocket pillows when closed (`flapPivot.rotation.x = 0`)
  const flapArm = new THREE.Group();
  flapArm.position.set(0, 0.032, 0.705);
  flapPivot.add(flapArm);

  const flapMesh = new THREE.Mesh(scGeo.flap, smartCaseOuterMat);
  flapMesh.castShadow = true;
  flapMesh.receiveShadow = true;
  const flapTopBridgeGeo = trackGeo(new THREE.BoxGeometry(0.89, 0.024, 0.69));
  const flapTopBridge = new THREE.Mesh(flapTopBridgeGeo, smartCaseOuterMat);
  flapTopBridge.position.set(0, 0.005, -0.345);
  const flapBorderMesh = new THREE.Mesh(scGeo.flapBorder, smartCaseLiningMat);
  flapArm.add(flapMesh, flapTopBridge, flapBorderMesh);

  // --- 3. Soft Ground Contact Shadow Plane ---
  const shadowGeo = trackGeo(new THREE.PlaneGeometry(3.8, 2.4));
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: textures.groundShadow,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    })
  );
  const shadowPlane = new THREE.Mesh(shadowGeo, shadowMat);
  shadowPlane.position.set(0, -1.14, 0);
  root.add(shadowPlane);

  // Color scratch objects (zero per-frame GC allocation)
  const cA = new THREE.Color();
  const cB = new THREE.Color();

  const lerpMatColor = (mat: THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial, hexA: string, hexB: string, t: number) => {
    cA.set(hexA);
    cB.set(hexB);
    mat.color.copy(cA).lerp(cB, t);
  };

  const applyFinish = (a: AirPodsFinish, b: AirPodsFinish, t: number) => {
    lerpMatColor(aluminumMat, a.aluminum, b.aluminum, t);
    lerpMatColor(rightShellMat, a.aluminum, b.aluminum, t);
    lerpMatColor(crownCapMat, a.aluminum, b.aluminum, t);
    aluminumMat.roughness = THREE.MathUtils.lerp(a.aluminumRoughness, b.aluminumRoughness, t);
    aluminumMat.metalness = THREE.MathUtils.lerp(a.aluminumMetalness, b.aluminumMetalness, t);
    rightShellMat.roughness = aluminumMat.roughness;
    rightShellMat.metalness = aluminumMat.metalness;

    lerpMatColor(sleeveMat, a.sleeve, b.sleeve, t);
    lerpMatColor(canopyMat, a.canopy, b.canopy, t);
    lerpMatColor(cushionMat, a.cushion, b.cushion, t);
    lerpMatColor(innerMeshMatL, a.innerMesh, b.innerMesh, t);
    lerpMatColor(innerMeshMatR, a.innerMesh, b.innerMesh, t);
    lerpMatColor(baffleMat, a.baffle, b.baffle, t);
    lerpMatColor(baffleGrilleMat, a.baffle, b.baffle, t);
    lerpMatColor(smartCaseOuterMat, a.caseOuter, b.caseOuter, t);
    lerpMatColor(smartCaseLiningMat, a.caseLining, b.caseLining, t);
  };

  const setMechanicalState: AirPodsMaxRig['setMechanicalState'] = ({
    cupSwivel,
    cupTilt,
    crownAngle,
    detachAmount,
    explodeAmount,
    caseY,
    caseOpacity,
    flapOpenAngle,
    headsetOffsetY,
    shadowOpacity,
  }) => {
    headsetGroup.position.y = headsetOffsetY;

    // Right cup swivels -90° around Y, Left cup swivels +90° around Y so both domes face +Z flat!
    rightCupPivot.rotation.set(0, -cupSwivel * (Math.PI * 0.5), -cupTilt);
    leftCupPivot.rotation.set(0, cupSwivel * (Math.PI * 0.5), cupTilt);

    // Physical radial Digital Crown spin around its local Y axis
    crownDialMesh.rotation.y = crownAngle;

    // Magnetic Ear Cushion Detach (Stage 5 fans BOTH cushions symmetrically OUTWARD revealing baffles, matches d82706f4.jpg!)
    const detachPullX = -detachAmount * 0.24;
    const detachFanZ = detachAmount * 1.05;
    const detachDropY = -detachAmount * 0.16;
    const detachYaw = detachAmount * 0.28;

    // 6-layer horizontal separation matching reference exploded view (`cef2069f.jpg`)
    // In Right cup local frame: +X is outer anodized shell, -X is ear cushion
    rightLayerGroups.shell.position.x = explodeAmount * 0.72;
    rightLayerGroups.chassis.position.x = explodeAmount * 0.50;
    rightLayerGroups.electronics.position.x = explodeAmount * 0.20;
    rightLayerGroups.driver.position.x = -explodeAmount * 0.14;
    rightLayerGroups.baffle.position.x = -explodeAmount * 0.48;
    rightLayerGroups.cushion.position.set(
      detachPullX - explodeAmount * 0.84,
      detachDropY,
      -detachFanZ
    );
    rightLayerGroups.cushion.rotation.set(0, -detachYaw, 0);

    // Give Left cup & headband clean clearance during Right-cup horizontal explosion
    headbandGroup.visible = explodeAmount < 0.25;
    const stemObj = rightLayerGroups.shell.getObjectByName('explodedStem');
    if (stemObj) stemObj.visible = explodeAmount >= 0.25;
    leftCupPivot.visible = explodeAmount < 0.12;
    leftCupPivot.position.x = -0.642 - explodeAmount * 0.55;
    leftCushionGroup.position.set(detachPullX, detachDropY, detachFanZ);
    leftCushionGroup.rotation.set(0, detachYaw, 0);

    // Subtle cutaway smoked anodized shell during Exploded View so internal chassis shines through!
    if (explodeAmount > 0.02) {
      rightShellMat.transparent = true;
      rightShellMat.opacity = THREE.MathUtils.lerp(1.0, 0.34, Math.min(1, explodeAmount * 1.35));
      rightShellMat.depthWrite = rightShellMat.opacity > 0.65;
    } else {
      rightShellMat.transparent = false;
      rightShellMat.opacity = 1.0;
      rightShellMat.depthWrite = true;
    }

    // Smart Case positioning & flap hinge angle (tuck neatly behind/around flat folded ear cups)
    smartCaseGroup.position.set(headsetGroup.position.x, caseY - 0.02, 0);
    smartCaseGroup.visible = caseOpacity > 0.01;
    smartCaseOuterMat.opacity = caseOpacity;
    smartCaseLiningMat.opacity = caseOpacity;
    smartCaseOuterMat.depthWrite = caseOpacity > 0.55;
    smartCaseLiningMat.depthWrite = caseOpacity > 0.55;
    flapPivot.rotation.x = -flapOpenAngle;

    shadowMat.opacity = shadowOpacity;
    shadowPlane.visible = shadowOpacity > 0.01;
  };

  return {
    root,
    headsetGroup,
    rightCupPivot,
    leftCupPivot,
    crownDial: crownDialMesh!,
    smartCaseGroup,
    flapPivot,
    shadowPlane,
    anchors: anchorRefs as AnchorSockets,
    applyFinish,
    setMechanicalState,
    dispose() {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}
