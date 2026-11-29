import React, { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { COMPONENT_MANIFEST, WATCH_SPECS, type WatchNodeId } from './watchManifest';
import { createWatchMaterials } from './watchMaterials';
import {
  computeClosedBraceletLoop,
  createBezelInsertGeometry,
  createCasebackGeometry,
  createCrownEmblemGeometry,
  createCrownGuardGeometry,
  createCyclopsLensGeometry,
  createDateDiscGeometry,
  createDialGeometry,
  createFlutedBezelCarrierGeometry,
  createGearWheelGeometry,
  createHairspringGeometry,
  createMercedesHourHandGeometries,
  createMidcaseGeometry,
  createMinuteHandGeometries,
  createOysterLinkPieceGeometry,
  createOysterLugGeometry,
  createPerpetualRotorGeometry,
  createSapphireCrystalGeometry,
  createSecondsHandGeometries,
  createThreadedCrownTubeGeometry,
  createTriplockCrownGeometry,
} from './WatchGeometry';
import type { MechanicalSnapshot } from '../timeline/mechanicalState';
import type { TimelinePose } from '../timeline/masterTimeline';

export interface WatchRuntimeRefs {
  getWatchRoot: () => THREE.Group | null;
  getNodeWorldPosition: (id: WatchNodeId, target: THREE.Vector3) => boolean;
}

interface SubmarinerWatchProps {
  timelineRef: React.MutableRefObject<{
    mechanical: MechanicalSnapshot;
    pose: TimelinePose;
    elapsed: number;
    hideWatchForCleanPlate: boolean;
  }>;
  onRefsReady?: (refs: WatchRuntimeRefs) => void;
}

// Hour marker specs (12h inverted triangle, 6h & 9h batons, 1,2,4,5,7,8,10,11 circles; 3h is Date Window!)
const HOUR_MARKERS: Array<{ hour: number; kind: 'triangle' | 'baton' | 'circle' }> = [
  { hour: 12, kind: 'triangle' },
  { hour: 1, kind: 'circle' },
  { hour: 2, kind: 'circle' },
  // 3 o'clock is the physical Date Aperture
  { hour: 4, kind: 'circle' },
  { hour: 5, kind: 'circle' },
  { hour: 6, kind: 'baton' },
  { hour: 7, kind: 'circle' },
  { hour: 8, kind: 'circle' },
  { hour: 9, kind: 'baton' },
  { hour: 10, kind: 'circle' },
  { hour: 11, kind: 'circle' },
];

export const SubmarinerWatch: React.FC<SubmarinerWatchProps> = ({
  timelineRef,
  onRefsReady,
}) => {
  const watchRootRef = useRef<THREE.Group>(null);
  const nodeMapRef = useRef<Partial<Record<WatchNodeId, THREE.Object3D | null>>>({});

  // Individual refs for dynamic animation
  const bezelGroupRef = useRef<THREE.Group>(null);
  const bezelCarrierRef = useRef<THREE.Group>(null);
  const bezelInsertRef = useRef<THREE.Group>(null);
  const pipRef = useRef<THREE.Group>(null);
  const crystalRef = useRef<THREE.Group>(null);
  const cyclopsRef = useRef<THREE.Mesh>(null);
  const dialRef = useRef<THREE.Group>(null);
  const hourHandRef = useRef<THREE.Group>(null);
  const minuteHandRef = useRef<THREE.Group>(null);
  const secondsHandRef = useRef<THREE.Group>(null);
  const dateDiscRef = useRef<THREE.Mesh>(null);
  const crownRef = useRef<THREE.Group>(null);
  const tubeRef = useRef<THREE.Group>(null);
  const stemRef = useRef<THREE.Mesh>(null);
  const sealsRef = useRef<THREE.Group>(null);
  const caseRef = useRef<THREE.Group>(null);
  const caseGasketRef = useRef<THREE.Mesh>(null);
  const casebackRef = useRef<THREE.Group>(null);
  const calendarRef = useRef<THREE.Group>(null);
  const mainplateRef = useRef<THREE.Group>(null);
  const barrelRef = useRef<THREE.Group>(null);
  const gearTrainRef = useRef<THREE.Group>(null);
  const gearCenterRef = useRef<THREE.Mesh>(null);
  const gearThirdRef = useRef<THREE.Mesh>(null);
  const gearFourthRef = useRef<THREE.Mesh>(null);
  const escapementRef = useRef<THREE.Group>(null);
  const balanceRef = useRef<THREE.Group>(null);
  const bridgesRef = useRef<THREE.Group>(null);
  const rotorRef = useRef<THREE.Group>(null);
  const braceletRef = useRef<THREE.Group>(null);
  const claspRef = useRef<THREE.Group>(null);

  const materials = useMemo(() => createWatchMaterials(), []);

  // Build all procedural industrial geometries once
  const geos = useMemo(() => {
    const midcase = createMidcaseGeometry();
    const lug = createOysterLugGeometry();
    const crownGuard = createCrownGuardGeometry();
    const caseback = createCasebackGeometry();
    const bezelCarrier = createFlutedBezelCarrierGeometry();
    const bezelInsert = createBezelInsertGeometry();
    const crystal = createSapphireCrystalGeometry();
    const cyclops = createCyclopsLensGeometry();
    const dial = createDialGeometry();
    const dateDisc = createDateDiscGeometry();
    const hourHand = createMercedesHourHandGeometries();
    const minuteHand = createMinuteHandGeometries();
    const secondsHand = createSecondsHandGeometries();
    const crown = createTriplockCrownGeometry();
    const crownEmblem = createCrownEmblemGeometry();
    const crownTube = createThreadedCrownTubeGeometry();
    const rotor = createPerpetualRotorGeometry();
    const hairspring = createHairspringGeometry();

    // Movement gear wheels
    const barrelGear = createGearWheelGeometry(0.0052, 42, 0.00075, 0);
    const centerGear = createGearWheelGeometry(0.0042, 36, 0.00042, 5);
    const thirdGear = createGearWheelGeometry(0.0030, 28, 0.00038, 5);
    const fourthGear = createGearWheelGeometry(0.0024, 24, 0.00035, 4);
    const escapeWheel = createGearWheelGeometry(0.0021, 15, 0.00028, 3);
    const balanceWheel = createGearWheelGeometry(0.0036, 12, 0.00034, 4);

    // 12 o'clock inverted triangle hour marker (gold frame + lume inset)
    const triOuter = new THREE.Shape();
    triOuter.moveTo(0, -0.00175);
    triOuter.lineTo(-0.00145, 0.0011);
    triOuter.lineTo(0.00145, 0.0011);
    triOuter.closePath();
    const triMarkerGold = new THREE.ExtrudeGeometry(triOuter, {
      depth: 0.00034,
      bevelEnabled: true,
      bevelThickness: 0.00008,
      bevelSize: 0.00006,
      bevelSegments: 2,
    });
    const triInner = new THREE.Shape();
    triInner.moveTo(0, -0.0012);
    triInner.lineTo(-0.0010, 0.00076);
    triInner.lineTo(0.0010, 0.00076);
    triInner.closePath();
    const triMarkerLume = new THREE.ExtrudeGeometry(triInner, {
      depth: 0.00022,
      bevelEnabled: false,
    });

    // Oyster bracelet pieces
    const outerLinkGeo = createOysterLinkPieceGeometry(0.0064, 0.0064, 0.0031);
    const centerLinkGeo = createOysterLinkPieceGeometry(0.0074, 0.0066, 0.0033);
    const endLinkOuterGeo = createOysterLinkPieceGeometry(0.0066, 0.0076, 0.0039);
    const endLinkCenterGeo = createOysterLinkPieceGeometry(0.0075, 0.0078, 0.0041);

    const braceletLoop = computeClosedBraceletLoop();

    return {
      midcase,
      lug,
      crownGuard,
      caseback,
      bezelCarrier,
      bezelInsert,
      crystal,
      cyclops,
      dial,
      dateDisc,
      hourHand,
      minuteHand,
      secondsHand,
      crown,
      crownEmblem,
      crownTube,
      rotor,
      hairspring,
      barrelGear,
      centerGear,
      thirdGear,
      fourthGear,
      escapeWheel,
      balanceWheel,
      triMarkerGold,
      triMarkerLume,
      outerLinkGeo,
      centerLinkGeo,
      endLinkOuterGeo,
      endLinkCenterGeo,
      braceletLoop,
    };
  }, []);

  // Register refs for projection / inspection
  useEffect(() => {
    nodeMapRef.current = {
      watchRoot: watchRootRef.current,
      case: caseRef.current,
      caseback: casebackRef.current,
      caseGasket: caseGasketRef.current,
      crystal: crystalRef.current,
      cyclops: cyclopsRef.current,
      bezelCarrier: bezelCarrierRef.current,
      bezelInsert: bezelInsertRef.current,
      pip: pipRef.current,
      dial: dialRef.current,
      hourHand: hourHandRef.current,
      minuteHand: minuteHandRef.current,
      secondsHand: secondsHandRef.current,
      dateDisc: dateDiscRef.current,
      crown: crownRef.current,
      stem: stemRef.current,
      tube: tubeRef.current,
      seals: sealsRef.current,
      mainplate: mainplateRef.current,
      calendar: calendarRef.current,
      barrel: barrelRef.current,
      gearTrain: gearTrainRef.current,
      balance: balanceRef.current,
      escapement: escapementRef.current,
      bridges: bridgesRef.current,
      rotor: rotorRef.current,
      braceletLinks: braceletRef.current,
      clasp: claspRef.current,
    };

    onRefsReady?.({
      getWatchRoot: () => watchRootRef.current,
      getNodeWorldPosition: (id, target) => {
        const obj = nodeMapRef.current[id];
        if (!obj) return false;
        obj.getWorldPosition(target);
        return true;
      },
    });
  }, [onRefsReady]);

  // Clean GPU resource disposal on unmount
  useEffect(() => {
    return () => {
      materials.dispose();
      Object.values(geos).forEach((val) => {
        if (val instanceof THREE.BufferGeometry) val.dispose();
        else if (val && typeof val === 'object') {
          Object.values(val).forEach((nested) => {
            if (nested instanceof THREE.BufferGeometry) nested.dispose();
          });
        }
      });
    };
  }, [geos, materials]);

  // Reusable quaternion to apply SLERP root rotation cleanly every frame
  const _rootQuat = useMemo(() => new THREE.Quaternion(), []);

  useFrame(() => {
    const { mechanical, pose, elapsed, hideWatchForCleanPlate } = timelineRef.current;
    const root = watchRootRef.current;
    if (!root) return;

    root.visible = !hideWatchForCleanPlate;

    // 1. Watch root transform (single persistent watch!)
    root.position.set(pose.watchPos[0], pose.watchPos[1], pose.watchPos[2]);
    _rootQuat.set(
      pose.watchQuat[0],
      pose.watchQuat[1],
      pose.watchQuat[2],
      pose.watchQuat[3]
    );
    root.quaternion.copy(_rootQuat);

    const offsets = mechanical.componentExplodeOffsets;

    // Helper to apply assembled + exploded offset cleanly
    const setNodeOffset = (obj: THREE.Object3D | null, id: WatchNodeId) => {
      if (!obj) return;
      const base = COMPONENT_MANIFEST[id].assembledPosition;
      const off = offsets[id];
      obj.position.set(base[0] + off[0], base[1] + off[1], base[2] + off[2]);
    };

    // 2. Crystal & Cyclops (true screen-space IOR 1.76 transmission during dial/date/crown/bezel phases;
    // fast dielectric sapphire during wide exploded & water phases to eliminate duplicate full-scene pass!)
    setNodeOffset(crystalRef.current, 'crystal');
    setNodeOffset(cyclopsRef.current, 'cyclops');
    if (cyclopsRef.current) {
      const wantTransmission = mechanical.progress < 0.36;
      const targetMat = wantTransmission ? materials.cyclopsLens : materials.sapphireCrystal;
      if (cyclopsRef.current.material !== targetMat) {
        cyclopsRef.current.material = targetMat;
      }
    }

    // 3. Unidirectional rotating Bezel Assembly (independent of dial!)
    if (bezelGroupRef.current) {
      bezelGroupRef.current.rotation.z = mechanical.bezelAngle;
    }
    setNodeOffset(bezelCarrierRef.current, 'bezelCarrier');
    setNodeOffset(bezelInsertRef.current, 'bezelInsert');
    setNodeOffset(pipRef.current, 'pip');

    // 4. Dial & Date Disc (Dial stays FIXED; Date Disc physically indexes behind 3 o'clock aperture!)
    setNodeOffset(dialRef.current, 'dial');
    setNodeOffset(dateDiscRef.current, 'dateDisc');
    if (dateDiscRef.current) {
      dateDiscRef.current.rotation.z = mechanical.dateDiscAngle;
    }

    // 5. Geared Hands Stack (linked 12:1 minute/hour; seconds ticks at 8Hz and halts during TIME_SETTING!)
    setNodeOffset(hourHandRef.current, 'hourHand');
    setNodeOffset(minuteHandRef.current, 'minuteHand');
    setNodeOffset(secondsHandRef.current, 'secondsHand');
    if (hourHandRef.current) hourHandRef.current.rotation.z = mechanical.hourAngle;
    if (minuteHandRef.current) minuteHandRef.current.rotation.z = mechanical.minuteAngle;
    if (secondsHandRef.current) secondsHandRef.current.rotation.z = mechanical.secondsAngle;

    // 6. Crown Assembly (axial unscrewing + pulling along local +X, rotating around local +X!)
    if (crownRef.current) {
      const base = COMPONENT_MANIFEST.crown.assembledPosition;
      const off = offsets.crown;
      crownRef.current.position.set(
        base[0] + off[0] + mechanical.crownAxialOffset,
        base[1] + off[1],
        base[2] + off[2]
      );
      crownRef.current.rotation.x = mechanical.crownSpinAngle;
    }
    setNodeOffset(tubeRef.current, 'tube');
    if (stemRef.current) {
      const base = COMPONENT_MANIFEST.stem.assembledPosition;
      const off = offsets.stem;
      stemRef.current.position.set(
        base[0] + off[0] + mechanical.crownAxialOffset,
        base[1] + off[1],
        base[2] + off[2]
      );
      stemRef.current.rotation.x = mechanical.crownSpinAngle;
    }
    setNodeOffset(sealsRef.current, 'seals');

    // 7. Case, Caseback & Gasket
    setNodeOffset(caseRef.current, 'case');
    setNodeOffset(caseGasketRef.current, 'caseGasket');
    setNodeOffset(casebackRef.current, 'caseback');
    if (casebackRef.current) {
      // Subtle unscrew rotation as caseback retracts during explosion
      casebackRef.current.rotation.z = mechanical.explosionFactor * Math.PI * 1.5;
    }

    // 8. Calibre 3235 Representative Movement
    setNodeOffset(calendarRef.current, 'calendar');
    setNodeOffset(mainplateRef.current, 'mainplate');
    setNodeOffset(barrelRef.current, 'barrel');
    setNodeOffset(gearTrainRef.current, 'gearTrain');
    setNodeOffset(escapementRef.current, 'escapement');
    setNodeOffset(balanceRef.current, 'balance');
    setNodeOffset(bridgesRef.current, 'bridges');
    setNodeOffset(rotorRef.current, 'rotor');

    // Illustrative balance wheel 4 Hz oscillation & subtle rotor/gear motion during rear inspection
    const osc = Math.sin(elapsed * Math.PI * 8) * 0.45;
    if (balanceRef.current) {
      balanceRef.current.rotation.z = osc;
    }
    if (mechanical.rearMovementSpinActive) {
      if (rotorRef.current) {
        rotorRef.current.rotation.z = Math.sin(elapsed * 0.7) * 0.65;
      }
      if (gearCenterRef.current) gearCenterRef.current.rotation.z = -elapsed * 0.25;
      if (gearThirdRef.current) gearThirdRef.current.rotation.z = elapsed * 0.6;
      if (gearFourthRef.current) gearFourthRef.current.rotation.z = -elapsed * 1.2;
      if (escapementRef.current) escapementRef.current.rotation.z = Math.floor(elapsed * 8) * 0.21;
    } else if (rotorRef.current) {
      rotorRef.current.rotation.z = 0;
    }

    // 9. Complete Oyster Bracelet + Oysterlock Clasp (follows case assembly cleanly!)
    setNodeOffset(braceletRef.current, 'braceletLinks');
    setNodeOffset(claspRef.current, 'clasp');

    // 10. Chromalight Lume Intensity (strictly confined to chromalightLume material on markers, hands, bezel pip!)
    const lume = mechanical.lumeIntensity;
    materials.chromalightLume.emissiveIntensity = lume * 3.6;
    materials.chromalightLume.color.setRGB(
      0.95 - lume * 0.42,
      0.97 - lume * 0.06,
      0.95 + lume * 0.05
    );
  });

  const baseCasePos = COMPONENT_MANIFEST.case.assembledPosition;

  return (
    <group ref={watchRootRef} name="watchRoot">
      {/* ==================== CASE ASSEMBLY ==================== */}
      <group name="CaseAssembly">
        <group ref={caseRef} name="case" position={baseCasePos}>
          {/* Sculpted hollow Oystersteel midcase */}
          <mesh geometry={geos.midcase} material={materials.polishedSteel} castShadow receiveShadow />

          {/* Brushed top lug surfaces & 4 curved tapered Oyster lugs */}
          <mesh geometry={geos.lug} material={materials.brushedSteel} castShadow receiveShadow />
          <mesh
            geometry={geos.lug}
            material={materials.brushedSteel}
            scale={[-1, 1, 1]}
            castShadow
            receiveShadow
          />
          <mesh
            geometry={geos.lug}
            material={materials.brushedSteel}
            scale={[1, -1, 1]}
            castShadow
            receiveShadow
          />
          <mesh
            geometry={geos.lug}
            material={materials.brushedSteel}
            scale={[-1, -1, 1]}
            castShadow
            receiveShadow
          />

          {/* Asymmetric contoured Oyster crown guards framing 3 o'clock */}
          <mesh geometry={geos.crownGuard} material={materials.polishedSteel} castShadow receiveShadow />
          <mesh
            geometry={geos.crownGuard}
            material={materials.polishedSteel}
            scale={[1, -1, 1]}
            castShadow
            receiveShadow
          />

          {/* Engraved stainless rehaut inner flange ring ("ROLEXROLEX...") */}
          <mesh
            position={[0, 0, 0.0029]}
            rotation={[Math.PI / 2, 0, 0]}
            material={materials.rehautMat}
          >
            <cylinderGeometry
              args={[
                WATCH_SPECS.rehautInnerRadius,
                WATCH_SPECS.rehautInnerRadius,
                0.0022,
                72,
                1,
                true,
              ]}
            />
          </mesh>
        </group>

        {/* Hermetic black rubber caseback gasket */}
        <mesh
          ref={caseGasketRef}
          name="caseGasket"
          position={COMPONENT_MANIFEST.caseGasket.assembledPosition}
          material={materials.rubberGasket}
        >
          <torusGeometry args={[0.0168, 0.00055, 16, 72]} />
        </mesh>

        {/* Screw-down fluted Oystersteel caseback */}
        <group
          ref={casebackRef}
          name="caseback"
          position={COMPONENT_MANIFEST.caseback.assembledPosition}
        >
          <mesh geometry={geos.caseback} material={materials.polishedSteel} castShadow />
          {/* Raised satin-brushed dome center of caseback */}
          <mesh
            position={[0, 0, -0.00075]}
            rotation={[Math.PI / 2, 0, 0]}
            material={materials.brushedSteel}
            castShadow
          >
            <cylinderGeometry args={[0.0154, 0.0168, 0.0016, 72]} />
          </mesh>
        </group>
      </group>

      {/* ==================== BEZEL ASSEMBLY (Unidirectional Rotating) ==================== */}
      <group ref={bezelGroupRef} name="BezelAssembly">
        {/* 120-tooth 18ct yellow gold scalloped bezel carrier */}
        <group
          ref={bezelCarrierRef}
          name="bezelCarrier"
          position={COMPONENT_MANIFEST.bezelCarrier.assembledPosition}
        >
          <mesh geometry={geos.bezelCarrier} material={materials.polishedGold} castShadow receiveShadow />
        </group>

        {/* Sloped glossy Blue Cerachrom ceramic insert with engraved gold numerals */}
        <group
          ref={bezelInsertRef}
          name="bezelInsert"
          position={COMPONENT_MANIFEST.bezelInsert.assembledPosition}
        >
          <mesh geometry={geos.bezelInsert} material={materials.blueCeramic} castShadow receiveShadow />
        </group>

        {/* 12 o'clock 18ct gold bezel pip capsule + Chromalight luminous pearl */}
        <group ref={pipRef} name="pip" position={COMPONENT_MANIFEST.pip.assembledPosition}>
          {/* Gold capsule bezel setting */}
          <mesh rotation={[Math.PI / 2, 0, 0]} material={materials.polishedGold}>
            <cylinderGeometry args={[0.00105, 0.00112, 0.00045, 28]} />
          </mesh>
          {/* Domed Chromalight luminous pearl */}
          <mesh position={[0, 0, 0.00018]} material={materials.chromalightLume}>
            <sphereGeometry args={[0.00084, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.55]} />
          </mesh>
        </group>
      </group>

      {/* ==================== CRYSTAL ASSEMBLY (Sapphire + Cyclops) ==================== */}
      <group name="CrystalAssembly">
        <group
          ref={crystalRef}
          name="crystal"
          position={COMPONENT_MANIFEST.crystal.assembledPosition}
        >
          <mesh geometry={geos.crystal} material={materials.sapphireCrystal} renderOrder={4} />
          {/* Subtle crystal sealing ring around outer edge */}
          <mesh position={[0, 0, 0.0001]} material={materials.polishedSteel}>
            <torusGeometry args={[WATCH_SPECS.crystalRadius + 0.00005, 0.00018, 12, 72]} />
          </mesh>
        </group>

        {/* Separate curved plano-convex Cyclops magnifying lens over 3 o'clock date */}
        <mesh
          ref={cyclopsRef}
          name="cyclops"
          position={COMPONENT_MANIFEST.cyclops.assembledPosition}
          geometry={geos.cyclops}
          material={materials.cyclopsLens}
          renderOrder={5}
        />
      </group>

      {/* ==================== DIAL ASSEMBLY ==================== */}
      <group name="DialAssembly">
        {/* Royal Blue Sunray Dial + Applied 18ct Gold Chromalight Hour Markers */}
        <group ref={dialRef} name="dial" position={COMPONENT_MANIFEST.dial.assembledPosition}>
          <mesh geometry={geos.dial} material={materials.sunrayDial} receiveShadow />

          {/* Crisp 4-sided hollow chamfered inner date window frame around 3 o'clock aperture */}
          <group position={[WATCH_SPECS.dateWindowX, 0, 0.00018]}>
            <mesh position={[0, WATCH_SPECS.dateWindowHeight * 0.5 + 0.00006, 0]} material={materials.polishedSteel}>
              <boxGeometry args={[WATCH_SPECS.dateWindowWidth + 0.00024, 0.00012, 0.0002]} />
            </mesh>
            <mesh position={[0, -(WATCH_SPECS.dateWindowHeight * 0.5 + 0.00006), 0]} material={materials.polishedSteel}>
              <boxGeometry args={[WATCH_SPECS.dateWindowWidth + 0.00024, 0.00012, 0.0002]} />
            </mesh>
            <mesh position={[-(WATCH_SPECS.dateWindowWidth * 0.5 + 0.00006), 0, 0]} material={materials.polishedSteel}>
              <boxGeometry args={[0.00012, WATCH_SPECS.dateWindowHeight, 0.0002]} />
            </mesh>
            <mesh position={[WATCH_SPECS.dateWindowWidth * 0.5 + 0.00006, 0, 0]} material={materials.polishedSteel}>
              <boxGeometry args={[0.00012, WATCH_SPECS.dateWindowHeight, 0.0002]} />
            </mesh>
          </group>

          {/* Applied 18ct Yellow Gold Hour Markers with recessed Chromalight inserts */}
          <group name="HourMarkers" position={[0, 0, 0.00025]}>
            {HOUR_MARKERS.map(({ hour, kind }) => {
              const angle = -(hour / 12) * Math.PI * 2 + Math.PI / 2;
              const radius = kind === 'triangle' ? 0.0112 : kind === 'baton' ? 0.0112 : 0.01135;
              const x = Math.cos(angle) * radius;
              const y = Math.sin(angle) * radius;

              if (kind === 'triangle') {
                return (
                  <group key={hour} position={[x, y, 0]}>
                    <mesh geometry={geos.triMarkerGold} material={materials.polishedGold} />
                    <mesh
                      position={[0, 0, 0.00022]}
                      geometry={geos.triMarkerLume}
                      material={materials.chromalightLume}
                    />
                  </group>
                );
              }
              if (kind === 'baton') {
                const isHorizontal = hour === 9;
                const w = isHorizontal ? 0.0031 : 0.00125;
                const h = isHorizontal ? 0.00125 : 0.0031;
                return (
                  <group key={hour} position={[x, y, 0]}>
                    <mesh position={[0, 0, 0.00018]} material={materials.polishedGold}>
                      <boxGeometry args={[w, h, 0.00038]} />
                    </mesh>
                    <mesh position={[0, 0, 0.00032]} material={materials.chromalightLume}>
                      <boxGeometry args={[w - 0.00042, h - 0.00042, 0.00016]} />
                    </mesh>
                  </group>
                );
              }
              // Circular Chromalight hour dots (1,2,4,5,7,8,10,11)
              return (
                <group key={hour} position={[x, y, 0]}>
                  <mesh
                    position={[0, 0, 0.00018]}
                    rotation={[Math.PI / 2, 0, 0]}
                    material={materials.polishedGold}
                  >
                    <cylinderGeometry args={[0.00112, 0.00118, 0.00038, 28]} />
                  </mesh>
                  <mesh
                    position={[0, 0, 0.00031]}
                    rotation={[Math.PI / 2, 0, 0]}
                    material={materials.chromalightLume}
                  >
                    <cylinderGeometry args={[0.00084, 0.00084, 0.00018, 24]} />
                  </mesh>
                </group>
              );
            })}
          </group>
        </group>

        {/* Physical rotating 31-day Date Disc behind dial */}
        <mesh
          ref={dateDiscRef}
          name="dateDisc"
          position={COMPONENT_MANIFEST.dateDisc.assembledPosition}
          geometry={geos.dateDisc}
          material={materials.dateDiscMat}
          receiveShadow
        />

        {/* Mercedes Hour Hand */}
        <group
          ref={hourHandRef}
          name="hourHand"
          position={COMPONENT_MANIFEST.hourHand.assembledPosition}
        >
          <mesh geometry={geos.hourHand.goldFrame} material={materials.polishedGold} castShadow />
          <mesh geometry={geos.hourHand.lumeInsert} material={materials.chromalightLume} />
        </group>

        {/* Faceted Minute Hand */}
        <group
          ref={minuteHandRef}
          name="minuteHand"
          position={COMPONENT_MANIFEST.minuteHand.assembledPosition}
        >
          <mesh geometry={geos.minuteHand.goldFrame} material={materials.polishedGold} castShadow />
          <mesh geometry={geos.minuteHand.lumeInsert} material={materials.chromalightLume} />
        </group>

        {/* Lollipop Seconds Hand + Central Gold Pinion Cap */}
        <group
          ref={secondsHandRef}
          name="secondsHand"
          position={COMPONENT_MANIFEST.secondsHand.assembledPosition}
        >
          <mesh geometry={geos.secondsHand.goldFrame} material={materials.polishedGold} castShadow />
          <mesh geometry={geos.secondsHand.lumeInsert} material={materials.chromalightLume} />
          {/* Central gold pinion cap */}
          <mesh
            position={[0, 0, 0.00015]}
            rotation={[Math.PI / 2, 0, 0]}
            material={materials.polishedGold}
          >
            <cylinderGeometry args={[0.00072, 0.00088, 0.00042, 24]} />
          </mesh>
        </group>
      </group>

      {/* ==================== CROWN ASSEMBLY (Triplock) ==================== */}
      <group name="CrownAssembly">
        {/* 24-flute 18ct yellow gold Triplock Crown + embossed Rolex coronet & 3 dots */}
        <group
          ref={crownRef}
          name="crown"
          position={COMPONENT_MANIFEST.crown.assembledPosition}
        >
          <mesh geometry={geos.crown} material={materials.polishedGold} castShadow receiveShadow />
          {/* Smooth convex gold end cap */}
          <mesh
            position={[WATCH_SPECS.crownLength - 0.00045, 0, 0]}
            rotation={[0, 0, -Math.PI / 2]}
            material={materials.polishedGold}
          >
            <cylinderGeometry args={[0.0029, 0.0032, 0.00045, 36]} />
          </mesh>
          {/* Embossed 3D coronet + 3 Triplock dots */}
          <mesh
            position={[WATCH_SPECS.crownLength - 0.00024, 0, 0]}
            geometry={geos.crownEmblem}
            material={materials.brushedGold}
          />
        </group>

        {/* Threaded stainless steel crown tube (visible when crown unscrews in Phase 3!) */}
        <group
          ref={tubeRef}
          name="tube"
          position={COMPONENT_MANIFEST.tube.assembledPosition}
        >
          <mesh geometry={geos.crownTube} material={materials.polishedSteel} castShadow />
        </group>

        {/* Internal winding stem coupling crown to movement keyless works */}
        <mesh
          ref={stemRef}
          name="stem"
          position={COMPONENT_MANIFEST.stem.assembledPosition}
          rotation={[0, 0, Math.PI / 2]}
          material={materials.polishedSteel}
        >
          <cylinderGeometry args={[0.00058, 0.00058, 0.0115, 20]} />
        </mesh>

        {/* Three Triplock O-ring waterproof seals */}
        <group
          ref={sealsRef}
          name="seals"
          position={COMPONENT_MANIFEST.seals.assembledPosition}
        >
          <mesh position={[0.0005, 0, 0]} rotation={[0, Math.PI / 2, 0]} material={materials.rubberGasket}>
            <torusGeometry args={[0.00232, 0.00024, 12, 32]} />
          </mesh>
          <mesh position={[0.0017, 0, 0]} rotation={[0, Math.PI / 2, 0]} material={materials.rubberGasket}>
            <torusGeometry args={[0.00222, 0.00022, 12, 32]} />
          </mesh>
          <mesh position={[0.0029, 0, 0]} rotation={[0, Math.PI / 2, 0]} material={materials.rubberGasket}>
            <torusGeometry args={[0.00205, 0.00020, 12, 32]} />
          </mesh>
        </group>
      </group>

      {/* ==================== MOVEMENT ASSEMBLY (Representative Calibre 3235) ==================== */}
      <group name="MovementAssembly">
        {/* Calendar mechanism plate & date jumper */}
        <group
          ref={calendarRef}
          name="calendar"
          position={COMPONENT_MANIFEST.calendar.assembledPosition}
        >
          <mesh rotation={[Math.PI / 2, 0, 0]} material={materials.rhodiumBridge}>
            <cylinderGeometry args={[0.0138, 0.0138, 0.00045, 64]} />
          </mesh>
          {/* Date driving star gear */}
          <mesh position={[0.0068, 0.0032, 0.0002]} geometry={geos.fourthGear} material={materials.brassGear} />
          <mesh position={[0.0068, 0.0032, 0.00042]} rotation={[Math.PI / 2, 0, 0]} material={materials.rubyJewel}>
            <cylinderGeometry args={[0.00052, 0.00052, 0.00025, 16]} />
          </mesh>
        </group>

        {/* Rhodium mainplate */}
        <group
          ref={mainplateRef}
          name="mainplate"
          position={COMPONENT_MANIFEST.mainplate.assembledPosition}
        >
          <mesh rotation={[Math.PI / 2, 0, 0]} material={materials.rhodiumBridge}>
            <cylinderGeometry args={[WATCH_SPECS.movementRadius, WATCH_SPECS.movementRadius, 0.00095, 72]} />
          </mesh>
          {/* Outer movement spacer retaining ring */}
          <mesh material={materials.polishedSteel}>
            <torusGeometry args={[WATCH_SPECS.movementRadius + 0.0003, 0.00038, 12, 64]} />
          </mesh>
        </group>

        {/* High-capacity 70h Mainspring Barrel */}
        <group
          ref={barrelRef}
          name="barrel"
          position={COMPONENT_MANIFEST.barrel.assembledPosition}
        >
          <mesh geometry={geos.barrelGear} material={materials.brassGear} />
          <mesh position={[0, 0, -0.00042]} rotation={[Math.PI / 2, 0, 0]} material={materials.brushedSteel}>
            <cylinderGeometry args={[0.0044, 0.0044, 0.00032, 42]} />
          </mesh>
          <mesh position={[0, 0, -0.0006]} rotation={[Math.PI / 2, 0, 0]} material={materials.polishedSteel}>
            <cylinderGeometry args={[0.0009, 0.0009, 0.0003, 20]} />
          </mesh>
        </group>

        {/* Going Gear Train (Center, Third, Fourth wheels) */}
        <group
          ref={gearTrainRef}
          name="gearTrain"
          position={COMPONENT_MANIFEST.gearTrain.assembledPosition}
        >
          <mesh ref={gearCenterRef} position={[0, 0, 0]} geometry={geos.centerGear} material={materials.brassGear} />
          <mesh
            ref={gearThirdRef}
            position={[0.0042, 0.0022, -0.00018]}
            geometry={geos.thirdGear}
            material={materials.brassGear}
          />
          <mesh
            ref={gearFourthRef}
            position={[-0.0038, -0.0042, -0.00024]}
            geometry={geos.fourthGear}
            material={materials.polishedGold}
          />
        </group>

        {/* Chronergy-inspired Escapement Wheel */}
        <group
          ref={escapementRef}
          name="escapement"
          position={COMPONENT_MANIFEST.escapement.assembledPosition}
        >
          <mesh geometry={geos.escapeWheel} material={materials.brassGear} />
          <mesh position={[0, 0, -0.00025]} rotation={[Math.PI / 2, 0, 0]} material={materials.rubyJewel}>
            <cylinderGeometry args={[0.00045, 0.00045, 0.00028, 16]} />
          </mesh>
        </group>

        {/* Oscillating Gold Balance Wheel + Blue Parachrom Hairspring */}
        <group
          ref={balanceRef}
          name="balance"
          position={COMPONENT_MANIFEST.balance.assembledPosition}
        >
          <mesh geometry={geos.balanceWheel} material={materials.polishedGold} />
          <mesh position={[0, 0, -0.00015]} geometry={geos.hairspring} material={materials.parachromBlue} />
          <mesh position={[0, 0, -0.0003]} rotation={[Math.PI / 2, 0, 0]} material={materials.rubyJewel}>
            <cylinderGeometry args={[0.00062, 0.00062, 0.00032, 20]} />
          </mesh>
        </group>

        {/* Sculpted Rhodium Movement Bridges + Synthetic Ruby Jewels & Fasteners */}
        <group
          ref={bridgesRef}
          name="bridges"
          position={COMPONENT_MANIFEST.bridges.assembledPosition}
        >
          {/* Upper automatic & barrel bridge */}
          <mesh position={[-0.0018, 0.0038, 0]} rotation={[Math.PI / 2, 0, 0]} material={materials.rhodiumBridge}>
            <cylinderGeometry args={[0.0124, 0.0124, 0.00058, 48, 1, false, -0.5, Math.PI * 1.15]} />
          </mesh>
          {/* Traversing balance bridge */}
          <mesh position={[0.0032, -0.0068, -0.0002]} material={materials.rhodiumBridge}>
            <boxGeometry args={[0.0115, 0.0022, 0.00048]} />
          </mesh>
          {/* Synthetic crimson ruby jewels seated in gold chatons */}
          {[
            [0, 0],
            [-0.0046, 0.0042],
            [0.0042, 0.0022],
            [-0.0038, -0.0042],
            [0.0052, -0.0036],
            [0.0032, -0.0068],
          ].map(([jx, jy], idx) => (
            <group key={idx} position={[jx, jy, -0.00032]}>
              <mesh rotation={[Math.PI / 2, 0, 0]} material={materials.polishedGold}>
                <cylinderGeometry args={[0.00086, 0.00086, 0.00022, 16]} />
              </mesh>
              <mesh position={[0, 0, -0.00008]} rotation={[Math.PI / 2, 0, 0]} material={materials.rubyJewel}>
                <cylinderGeometry args={[0.00062, 0.00062, 0.00024, 16]} />
              </mesh>
            </group>
          ))}
        </group>

        {/* Bidirectional Perpetual Skeletonized Rotor */}
        <group
          ref={rotorRef}
          name="rotor"
          position={COMPONENT_MANIFEST.rotor.assembledPosition}
        >
          <mesh geometry={geos.rotor} material={materials.brushedSteel} castShadow />
          {/* Heavy gold/rhodium outer inertia rim */}
          <mesh position={[0, 0, -0.00018]} material={materials.polishedGold}>
            <torusGeometry args={[0.0132, 0.00055, 12, 48, Math.PI * 0.88]} />
          </mesh>
          {/* Central ball-bearing race */}
          <mesh rotation={[Math.PI / 2, 0, 0]} material={materials.polishedSteel}>
            <cylinderGeometry args={[0.0024, 0.0024, 0.00075, 24]} />
          </mesh>
          {/* Gold bearing jewel ring */}
          <mesh position={[0, 0, -0.00035]} rotation={[Math.PI / 2, 0, 0]} material={materials.polishedGold}>
            <cylinderGeometry args={[0.0014, 0.0014, 0.00022, 20]} />
          </mesh>
        </group>
      </group>

      {/* ==================== BRACELET ASSEMBLY (Full Closed Oyster Bracelet + Clasp) ==================== */}
      <group name="BraceletAssembly">
        <group
          ref={braceletRef}
          name="braceletLinks"
          position={COMPONENT_MANIFEST.braceletLinks.assembledPosition}
        >
          {geos.braceletLoop.links.map((lk, idx) => {
            const outerX = 0.00655 * lk.widthScale;
            const lenScale = lk.length / (lk.isEndLink ? 0.0076 : 0.0064);
            return (
              <group
                key={idx}
                position={lk.position}
                rotation={[lk.rotationX, 0, 0]}
              >
                {/* Left brushed Oystersteel outer link */}
                <mesh
                  position={[-outerX, 0, 0]}
                  scale={[lk.widthScale, lenScale, 1]}
                  geometry={lk.isEndLink ? geos.endLinkOuterGeo : geos.outerLinkGeo}
                  material={materials.brushedSteel}
                  castShadow
                  receiveShadow
                />
                {/* Center mirror-polished 18ct yellow gold link */}
                <mesh
                  position={[0, 0, 0.00012]}
                  scale={[lk.widthScale, lenScale * 1.02, 1]}
                  geometry={lk.isEndLink ? geos.endLinkCenterGeo : geos.centerLinkGeo}
                  material={materials.polishedGold}
                  castShadow
                  receiveShadow
                />
                {/* Right brushed Oystersteel outer link */}
                <mesh
                  position={[outerX, 0, 0]}
                  scale={[lk.widthScale, lenScale, 1]}
                  geometry={lk.isEndLink ? geos.endLinkOuterGeo : geos.outerLinkGeo}
                  material={materials.brushedSteel}
                  castShadow
                  receiveShadow
                />
                {/* Recessed satin side link screw pins (flush with outer steel edges) */}
                {!lk.isEndLink && (
                  <mesh
                    rotation={[0, 0, Math.PI / 2]}
                    material={materials.brushedSteel}
                  >
                    <cylinderGeometry
                      args={[0.00052, 0.00052, 0.0196 * lk.widthScale, 12]}
                    />
                  </mesh>
                )}
              </group>
            );
          })}
        </group>

        {/* Sculpted Beveled Oysterlock Folding Clasp with Glidelock Extension Cover */}
        <group
          ref={claspRef}
          name="clasp"
          position={COMPONENT_MANIFEST.clasp.assembledPosition}
        >
          <mesh
            position={[-0.0054, 0, 0]}
            scale={[0.82, 2.55, 1.25]}
            geometry={geos.outerLinkGeo}
            material={materials.brushedSteel}
            castShadow
            receiveShadow
          />
          <mesh
            position={[0.0054, 0, 0]}
            scale={[0.82, 2.55, 1.25]}
            geometry={geos.outerLinkGeo}
            material={materials.brushedSteel}
            castShadow
            receiveShadow
          />
          <mesh
            position={[0, 0, -0.00015]}
            scale={[0.82, 2.58, 1.28]}
            geometry={geos.centerLinkGeo}
            material={materials.polishedGold}
            castShadow
            receiveShadow
          />
          {/* Safety flip-lock catch */}
          <mesh
            position={[0, 0.0066, -0.0022]}
            scale={[1.05, 0.65, 0.42]}
            geometry={geos.centerLinkGeo}
            material={materials.polishedGold}
          />
        </group>
      </group>
    </group>
  );
};
