import React, { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { WATCH_NODES_MANIFEST, WatchNodeId } from '../config/watchSpec';
import { TimelineEvaluation } from '../timeline/masterTimeline';
import { createWatchMaterials } from './materials/watchMaterials';
import { createCaseGeometries } from './geometry/caseGeometry';
import { createBezelGeometries } from './geometry/bezelGeometry';
import { createDialAndHandsGeometries } from './geometry/dialAndHandsGeometry';
import { createCrownGeometries } from './geometry/crownGeometry';
import { createMovementGeometries } from './geometry/movementGeometry';
import { createBraceletGeometries } from './geometry/braceletGeometry';

export interface ProjectedAnchor {
  id: WatchNodeId;
  label: string;
  subtitle: string;
  x: number;
  y: number;
  visible: boolean;
  alignBottom?: boolean;
}

interface SubmarinerWatchProps {
  timelineRef: React.MutableRefObject<TimelineEvaluation>;
  elapsedClockRef: React.MutableRefObject<number>;
  anchorsOutRef?: React.MutableRefObject<ProjectedAnchor[]>;
}

const FRONT_ANNOTATED_NODES: ReadonlyArray<{
  id: WatchNodeId;
  localOffset: [number, number, number];
  alignBottom?: boolean;
}> = [
  { id: 'crystal', localOffset: [0, 0.0155, 0] },
  { id: 'bezelInsert', localOffset: [0, 0.0190, 0] },
  { id: 'secondsHand', localOffset: [-0.0045, -0.0055, 0.019], alignBottom: true },
  { id: 'dial', localOffset: [0, 0.0150, 0] },
  { id: 'dateDisc', localOffset: [0, -0.0135, 0], alignBottom: true },
  { id: 'mainplate', localOffset: [0, 0.0142, 0] },
  { id: 'case', localOffset: [0, 0.0215, -0.001] },
  { id: 'crown', localOffset: [0.0022, -0.0038, 0], alignBottom: true },
  { id: 'caseback', localOffset: [0, -0.0165, -0.0008], alignBottom: true },
];

const REAR_ANNOTATED_NODES: ReadonlyArray<{
  id: WatchNodeId;
  localOffset: [number, number, number];
  alignBottom?: boolean;
}> = [
  { id: 'caseback', localOffset: [0, 0.0165, 0] },
  { id: 'caseGasket', localOffset: [0, -0.0162, 0], alignBottom: true },
  { id: 'case', localOffset: [0, 0.0215, -0.001] },
  { id: 'rotor', localOffset: [-0.0085, -0.0088, -0.0002], alignBottom: true },
  { id: 'bridges', localOffset: [0.002, 0.0132, 0] },
  { id: 'balance', localOffset: [0, -0.0038, 0], alignBottom: true },
  { id: 'gearTrain', localOffset: [-0.0048, 0.0038, 0] },
  { id: 'mainplate', localOffset: [0, 0.0140, 0] },
];

const _vec3 = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _hingeQuat = new THREE.Quaternion();
const _mat4 = new THREE.Matrix4();
const _scale = new THREE.Vector3();
const _axisX = new THREE.Vector3(1, 0, 0);
const _lumeDayColor = new THREE.Color('#f4f8fc');
const _lumeGlowColor = new THREE.Color('#1492cc');
const _dateDayColor = new THREE.Color('#ffffff');
const _dateDarkColor = new THREE.Color('#222a34');

function applyExplodedPos(
  obj: THREE.Object3D | null,
  nodeId: WatchNodeId,
  factor: number,
  extraOffset: readonly [number, number, number] = [0, 0, 0]
) {
  if (!obj) return;
  const spec = WATCH_NODES_MANIFEST[nodeId];
  obj.position.set(
    spec.assembledPosition[0] + spec.explodedOffset[0] * factor + extraOffset[0],
    spec.assembledPosition[1] + spec.explodedOffset[1] * factor + extraOffset[1],
    spec.assembledPosition[2] + spec.explodedOffset[2] * factor + extraOffset[2]
  );
}

export const SubmarinerWatch: React.FC<SubmarinerWatchProps> = ({
  timelineRef,
  elapsedClockRef,
  anchorsOutRef,
}) => {
  const { size, camera } = useThree();

  const materials = useMemo(() => createWatchMaterials(), []);
  const caseGeo = useMemo(() => createCaseGeometries(), []);
  const bezelGeo = useMemo(() => createBezelGeometries(), []);
  const dialGeo = useMemo(() => createDialAndHandsGeometries(), []);
  const crownGeo = useMemo(() => createCrownGeometries(), []);
  const moveGeo = useMemo(() => createMovementGeometries(), []);
  const braceGeo = useMemo(() => createBraceletGeometries(), []);

  useEffect(() => {
    return () => {
      materials.dispose();
      caseGeo.dispose();
      bezelGeo.dispose();
      dialGeo.dispose();
      crownGeo.dispose();
      moveGeo.dispose();
      braceGeo.dispose();
    };
  }, [materials, caseGeo, bezelGeo, dialGeo, crownGeo, moveGeo, braceGeo]);

  // Refs to all required scene graph nodes
  const watchRootRef = useRef<THREE.Group>(null);
  const caseGroupRef = useRef<THREE.Group>(null);
  const claspGroupRef = useRef<THREE.Group>(null);
  const caseGasketRef = useRef<THREE.Mesh>(null);
  const casebackRef = useRef<THREE.Group>(null);
  const crystalGasketRef = useRef<THREE.Mesh>(null);
  const crystalGroupRef = useRef<THREE.Group>(null);
  const cyclopsRef = useRef<THREE.Mesh>(null);
  const bezelCarrierRef = useRef<THREE.Group>(null);
  const bezelInsertRef = useRef<THREE.Group>(null);
  const pipRef = useRef<THREE.Group>(null);
  const dialGroupRef = useRef<THREE.Group>(null);
  const dialRetainerRef = useRef<THREE.Mesh>(null);
  const hourHandRef = useRef<THREE.Group>(null);
  const minuteHandRef = useRef<THREE.Group>(null);
  const secondsHandRef = useRef<THREE.Group>(null);
  const dateDiscRef = useRef<THREE.Mesh>(null);
  const calendarRef = useRef<THREE.Group>(null);
  const mainplateRef = useRef<THREE.Group>(null);
  const barrelRef = useRef<THREE.Mesh>(null);
  const gearTrainRef = useRef<THREE.Group>(null);
  const balanceRef = useRef<THREE.Group>(null);
  const escapementRef = useRef<THREE.Group>(null);
  const bridgesRef = useRef<THREE.Group>(null);
  const rotorRef = useRef<THREE.Group>(null);
  const tubeRef = useRef<THREE.Mesh>(null);
  const sealsRef = useRef<THREE.Mesh>(null);
  const stemRef = useRef<THREE.Mesh>(null);
  const crownRef = useRef<THREE.Group>(null);

  const outerLinksInstRef = useRef<THREE.InstancedMesh>(null);
  const centerLinksInstRef = useRef<THREE.InstancedMesh>(null);
  const deployantARef = useRef<THREE.Mesh>(null);
  const deployantBRef = useRef<THREE.Mesh>(null);
  const lastBraceletOpenRef = useRef<number>(-1);

  const updateBraceletMatrices = (openFactor: number) => {
    const outer = outerLinksInstRef.current;
    const center = centerLinksInstRef.current;
    if (!outer || !center) return;

    const hingeAngleMag = openFactor * 0.145;
    braceGeo.linkTransforms.forEach((lt, idx) => {
      const hingeAngle = lt.half * hingeAngleMag;
      const pivotY = lt.half * 0.0222;
      const pivotZ = -0.0024;

      let py = lt.position[1];
      let pz = lt.position[2];
      if (hingeAngle !== 0) {
        const dy = py - pivotY;
        const dz = pz - pivotZ;
        const c = Math.cos(hingeAngle);
        const s = Math.sin(hingeAngle);
        py = pivotY + dy * c - dz * s;
        pz = pivotZ + dy * s + dz * c;
      }

      _quat.setFromAxisAngle(_axisX, lt.rotationX);
      if (hingeAngle !== 0) {
        _hingeQuat.setFromAxisAngle(_axisX, hingeAngle);
        _quat.premultiply(_hingeQuat);
      }
      _vec3.set(lt.position[0], py, pz);
      _scale.set(lt.widthScale, 1, 1);
      _mat4.compose(_vec3, _quat, _scale);
      outer.setMatrixAt(idx, _mat4);
      center.setMatrixAt(idx, _mat4);
    });
    outer.instanceMatrix.needsUpdate = true;
    center.instanceMatrix.needsUpdate = true;

    // Clasp sits on the lower (-1) half and opens smoothly with articulated Oysterlock deployant blades
    if (claspGroupRef.current) {
      const base = WATCH_NODES_MANIFEST.clasp.assembledPosition;
      const hingeAngle = -hingeAngleMag;
      if (hingeAngle === 0) {
        claspGroupRef.current.position.set(base[0], base[1], base[2]);
        claspGroupRef.current.rotation.set(0, 0, 0);
      } else {
        const pivotY = -0.0222;
        const pivotZ = -0.0024;
        const dy = base[1] - pivotY;
        const dz = base[2] - pivotZ;
        const c = Math.cos(hingeAngle);
        const s = Math.sin(hingeAngle);
        claspGroupRef.current.position.set(
          base[0],
          pivotY + dy * c - dz * s,
          pivotZ + dy * s + dz * c
        );
        claspGroupRef.current.rotation.set(hingeAngle, 0, 0);
      }
    }

    // 2-bar folding Oysterlock deployant linkage connecting lower clasp upper edge to 12 o'clock bracelet tip
    const bA = deployantARef.current;
    const bB = deployantBRef.current;
    if (bA && bB) {
      if (openFactor <= 0.01) {
        bA.visible = false;
        bB.visible = false;
      } else {
        // Compute exact top link tip (half = +1, last link index 14) & bottom clasp tip in case-local YZ plane
        const topLink = braceGeo.linkTransforms[14]!;
        const topAngle = hingeAngleMag;
        const topPivotY = 0.0222;
        const topPivotZ = -0.0024;
        const dyT = topLink.position[1] - topPivotY;
        const dzT = topLink.position[2] - topPivotZ;
        const pBy = topPivotY + dyT * Math.cos(topAngle) - dzT * Math.sin(topAngle);
        const pBz = topPivotZ + dyT * Math.sin(topAngle) + dzT * Math.cos(topAngle);

        // Clasp upper attachment point (y=+0.0175, z=-0.0472 in assembled frame, rotated with lower half)
        const botPivotY = -0.0222;
        const botPivotZ = -0.0024;
        const dyC = 0.0175 - botPivotY;
        const dzC = -0.0472 - botPivotZ;
        const botAngle = -hingeAngleMag;
        const pAy = botPivotY + dyC * Math.cos(botAngle) - dzC * Math.sin(botAngle);
        const pAz = botPivotZ + dyC * Math.sin(botAngle) + dzC * Math.cos(botAngle);

        const dY = pBy - pAy;
        const dZ = pBz - pAz;
        const dist = Math.hypot(dY, dZ);
        const bladeLen = 0.0096;
        const halfD = Math.min(bladeLen * 0.98, dist * 0.5);
        const h = Math.sqrt(Math.max(0, bladeLen * bladeLen - halfD * halfD));
        const uY = dY / Math.max(1e-6, dist);
        const uZ = dZ / Math.max(1e-6, dist);
        // Fold outward toward -Z so deployant arch never collides with exploded caseback
        const nY = uZ;
        const nZ = -uY;
        const midY = (pAy + pBy) * 0.5 + nY * h;
        const midZ = (pAz + pBz) * 0.5 + nZ * h;

        bA.visible = true;
        bB.visible = true;
        bA.position.set(0, pAy, pAz);
        bA.rotation.set(Math.atan2(midZ - pAz, midY - pAy), 0, 0);
        bB.position.set(0, midY, midZ);
        bB.rotation.set(Math.atan2(pBz - midZ, pBy - midY), 0, 0);
      }
    }
  };

  useLayoutEffect(() => {
    updateBraceletMatrices(0);
    lastBraceletOpenRef.current = 0;
  }, [braceGeo]);

  useFrame(() => {
    const ev = timelineRef.current;
    const t = elapsedClockRef.current;

    materials.sharedUniforms.uWaterActive.value = ev.waterVisible ? 1 : 0;
    materials.sharedUniforms.uWaterLevel.value = ev.waterSurfaceY;
    materials.sharedUniforms.uTime.value = t;
    materials.sharedUniforms.uImpactProgress.value = ev.impactProgress;
    materials.sharedUniforms.uCausticIntensity.value = ev.causticIntensity;
    materials.sharedUniforms.uUnderwaterTint.value = ev.underwaterTintFactor;
    materials.sharedUniforms.uDialSheen.value = THREE.MathUtils.clamp(
      ev.studioLightIntensity * 1.1,
      0,
      1
    );
    materials.sharedUniforms.uCrystalRimBoost.value = ev.layerFactors.crystal;

    materials.chromalight.emissiveIntensity = ev.lumeIntensity * 1.48;
    materials.chromalight.color.copy(_lumeDayColor).lerp(_lumeGlowColor, THREE.MathUtils.clamp(ev.lumeIntensity * 1.15, 0, 1));
    // Prevent ambient/rim fill from turning recessed white date disc into a glowing gray patch during dark Lume display
    const darkLumeMask = ev.p >= 0.60 && ev.p <= 0.725 ? ev.lumeIntensity : 0;
    materials.dateWheel.color.copy(_dateDayColor).lerp(_dateDarkColor, darkLumeMask * 0.88);

    const root = watchRootRef.current;
    if (!root) return;
    root.position.set(ev.watchPosition[0], ev.watchPosition[1], ev.watchPosition[2]);
    root.quaternion.set(
      ev.watchQuaternion[0],
      ev.watchQuaternion[1],
      ev.watchQuaternion[2],
      ev.watchQuaternion[3]
    );

    const lf = ev.layerFactors;

    // Articulated bracelet smoothly opens during explosion so rear movement & caseback have zero obstruction
    if (Math.abs(lf.rear - lastBraceletOpenRef.current) > 1e-4) {
      updateBraceletMatrices(lf.rear);
      lastBraceletOpenRef.current = lf.rear;
    }

    applyExplodedPos(caseGroupRef.current, 'case', lf.rear);
    applyExplodedPos(caseGasketRef.current, 'caseGasket', lf.rear);
    applyExplodedPos(casebackRef.current, 'caseback', lf.rear);

    applyExplodedPos(crystalGasketRef.current, 'crystalGasket', lf.crystal);
    applyExplodedPos(crystalGroupRef.current, 'crystal', lf.crystal);
    if (cyclopsRef.current) {
      const cycSpec = WATCH_NODES_MANIFEST.cyclops;
      cyclopsRef.current.position.set(
        cycSpec.assembledPosition[0],
        cycSpec.assembledPosition[1],
        cycSpec.assembledPosition[2] + cycSpec.explodedOffset[2] * lf.crystal * 0.25
      );
    }

    applyExplodedPos(bezelCarrierRef.current, 'bezelCarrier', lf.bezel);
    if (bezelCarrierRef.current) {
      bezelCarrierRef.current.rotation.z = ev.bezelAngleRad;
    }
    applyExplodedPos(bezelInsertRef.current, 'bezelInsert', lf.bezel * 0.65);

    applyExplodedPos(hourHandRef.current, 'hourHand', lf.hands);
    if (hourHandRef.current) hourHandRef.current.rotation.z = ev.hourHandAngleRad;

    applyExplodedPos(minuteHandRef.current, 'minuteHand', lf.hands);
    if (minuteHandRef.current) minuteHandRef.current.rotation.z = ev.minuteHandAngleRad;

    applyExplodedPos(secondsHandRef.current, 'secondsHand', lf.hands);
    if (secondsHandRef.current) secondsHandRef.current.rotation.z = ev.secondsHandAngleRad;

    applyExplodedPos(dialGroupRef.current, 'dial', lf.dial);
    applyExplodedPos(dialRetainerRef.current, 'dialRetainer', lf.dial);

    applyExplodedPos(dateDiscRef.current, 'dateDisc', lf.calendar);
    if (dateDiscRef.current) {
      dateDiscRef.current.rotation.z = ev.dateDiscAngleRad;
    }
    applyExplodedPos(calendarRef.current, 'calendar', lf.calendar);

    applyExplodedPos(mainplateRef.current, 'mainplate', lf.movement);
    applyExplodedPos(barrelRef.current, 'barrel', lf.movement);
    applyExplodedPos(gearTrainRef.current, 'gearTrain', lf.movement);
    applyExplodedPos(balanceRef.current, 'balance', lf.movement);
    applyExplodedPos(escapementRef.current, 'escapement', lf.movement);
    applyExplodedPos(bridgesRef.current, 'bridges', lf.rear);
    applyExplodedPos(rotorRef.current, 'rotor', lf.rear);

    if (ev.movementRunning) {
      if (balanceRef.current) {
        balanceRef.current.rotation.z = Math.sin(t * Math.PI * 8) * 1.45;
      }
      if (gearTrainRef.current) {
        gearTrainRef.current.rotation.z = -t * 0.25;
      }
      if (escapementRef.current) {
        escapementRef.current.rotation.z = -Math.floor(t * 8) * 0.14;
      }
      if (rotorRef.current) {
        rotorRef.current.rotation.z =
          ev.p >= 0.49 && ev.p <= 0.56 ? -0.18 + Math.sin(t * 0.85) * 0.22 : -0.15;
      }
    }

    applyExplodedPos(tubeRef.current, 'tube', lf.crown);
    applyExplodedPos(sealsRef.current, 'seals', lf.crown);
    applyExplodedPos(stemRef.current, 'stem', lf.crown, [ev.crownOutOffset * 0.75, 0, 0]);
    applyExplodedPos(crownRef.current, 'crown', lf.crown, [ev.crownOutOffset, 0, 0]);
    if (crownRef.current) {
      crownRef.current.rotation.x = ev.crownRotationRad;
    }

    if (anchorsOutRef) {
      if (ev.annotationsOpacity > 0.01) {
        root.updateWorldMatrix(true, true);
        const nodeMap: Partial<Record<WatchNodeId, THREE.Object3D | null>> = {
          crystal: crystalGroupRef.current,
          bezelInsert: bezelCarrierRef.current,
          // Anchor Hands Set from non-rotating dialGroupRef + axial offset so rotation doesn't flip Y upward
          secondsHand: dialGroupRef.current,
          dial: dialGroupRef.current,
          dateDisc: dateDiscRef.current,
          balance: balanceRef.current,
          gearTrain: gearTrainRef.current,
          mainplate: mainplateRef.current,
          bridges: bridgesRef.current,
          rotor: rotorRef.current,
          case: caseGroupRef.current,
          caseGasket: caseGasketRef.current,
          caseback: casebackRef.current,
          crown: crownRef.current,
        };
        const activeNodes = ev.p < 0.495 ? FRONT_ANNOTATED_NODES : REAR_ANNOTATED_NODES;
        const projected: ProjectedAnchor[] = [];
        for (const item of activeNodes) {
          const obj = nodeMap[item.id];
          const spec = WATCH_NODES_MANIFEST[item.id];
          if (!obj) continue;
          _vec3.set(item.localOffset[0], item.localOffset[1], item.localOffset[2]);
          obj.localToWorld(_vec3);
          _vec3.project(camera);
          const inFront = _vec3.z >= -1 && _vec3.z <= 1;
          const sx = (_vec3.x * 0.5 + 0.5) * size.width;
          const sy = (-_vec3.y * 0.5 + 0.5) * size.height;
          projected.push({
            id: item.id,
            label: spec.label,
            subtitle: spec.subtitle ?? '',
            x: sx,
            y: sy,
            visible: inFront && sx > 36 && sx < size.width - 36 && sy > 24 && sy < size.height - 24,
            alignBottom: item.alignBottom,
          });
        }
        anchorsOutRef.current = projected;
      } else if (anchorsOutRef.current.length > 0) {
        anchorsOutRef.current = [];
      }
    }
  });

  const linkCount = braceGeo.linkTransforms.length;

  return (
    <group ref={watchRootRef} name="watchRoot">
      {/* CASE & BRACELET ASSEMBLY */}
      <group ref={caseGroupRef} name="case">
        <mesh geometry={caseGeo.middleCase} material={materials.oystersteelBrushed} castShadow />
        <mesh geometry={caseGeo.caseInteriorLip} material={materials.oystersteelPolished} />
        <mesh name="rehaut" geometry={caseGeo.rehaut} material={materials.rehautSteel} />

        <group name="lugs">
          <mesh geometry={caseGeo.lugsBrushed} material={materials.oystersteelBrushed} castShadow />
          <mesh geometry={caseGeo.lugsPolishedChamfer} material={materials.oystersteelPolished} castShadow />
        </group>

        <group name="crownGuards">
          <mesh geometry={caseGeo.crownGuards} material={materials.oystersteelPolished} castShadow />
        </group>

        <group name="endLinks">
          <mesh geometry={braceGeo.endLinksSteel} material={materials.oystersteelBrushed} castShadow />
          <mesh geometry={braceGeo.endLinksGold} material={materials.yellowGoldPolished} castShadow />
        </group>

        <group name="braceletLinks">
          <instancedMesh
            ref={outerLinksInstRef}
            args={[braceGeo.outerSteelLinksUnit, materials.oystersteelBrushed, linkCount]}
            castShadow
          />
          <instancedMesh
            ref={centerLinksInstRef}
            args={[braceGeo.centerGoldLinkUnit, materials.yellowGoldPolished, linkCount]}
            castShadow
          />
        </group>

        <group ref={claspGroupRef} name="clasp" position={WATCH_NODES_MANIFEST.clasp.assembledPosition}>
          <mesh geometry={braceGeo.claspSteel} material={materials.oystersteelBrushed} castShadow />
          <mesh geometry={braceGeo.claspGold} material={materials.yellowGoldPolished} castShadow />
        </group>

        <mesh
          ref={deployantARef}
          geometry={braceGeo.deployantBladeUnit}
          material={materials.oystersteelPolished}
          visible={false}
        />
        <mesh
          ref={deployantBRef}
          geometry={braceGeo.deployantBladeUnit}
          material={materials.oystersteelPolished}
          visible={false}
        />
      </group>

      {/* CASEBACK & GASKET */}
      <mesh
        ref={caseGasketRef}
        name="caseGasket"
        geometry={caseGeo.caseGasket}
        material={materials.gasketRubber}
        position={WATCH_NODES_MANIFEST.caseGasket.assembledPosition}
      />
      <group
        ref={casebackRef}
        name="caseback"
        position={WATCH_NODES_MANIFEST.caseback.assembledPosition}
      >
        <mesh geometry={caseGeo.casebackBody} material={materials.oystersteelBrushed} castShadow />
        <mesh geometry={caseGeo.casebackFlutes} material={materials.oystersteelPolished} />
      </group>

      {/* MOVEMENT (CALIBRE 3235 REPRESENTATIVE ARCHITECTURE) */}
      <group ref={mainplateRef} name="mainplate" position={WATCH_NODES_MANIFEST.mainplate.assembledPosition}>
        <mesh geometry={moveGeo.mainplate} material={materials.rhodiumPerlage} />
        <mesh geometry={moveGeo.jewels} material={materials.rubyJewel} />
        <mesh geometry={moveGeo.jewelChatons} material={materials.yellowGoldPolished} />
        <mesh geometry={moveGeo.fasteners} material={materials.steelMovement} />
      </group>

      <mesh
        ref={barrelRef}
        name="barrel"
        geometry={moveGeo.barrel}
        material={materials.steelMovement}
        position={WATCH_NODES_MANIFEST.barrel.assembledPosition}
      />

      <group ref={gearTrainRef} name="gearTrain" position={WATCH_NODES_MANIFEST.gearTrain.assembledPosition}>
        <mesh geometry={moveGeo.gearTrainWheels} material={materials.gearBrass} />
        <mesh geometry={moveGeo.gearTrainPinions} material={materials.steelMovement} />
      </group>

      <group ref={balanceRef} name="balance" position={WATCH_NODES_MANIFEST.balance.assembledPosition}>
        <mesh geometry={moveGeo.balanceWheel} material={materials.yellowGoldPolished} />
        <mesh geometry={moveGeo.balanceHairspring} material={materials.bluedHairspring} />
      </group>

      <group ref={escapementRef} name="escapement" position={WATCH_NODES_MANIFEST.escapement.assembledPosition}>
        <mesh geometry={moveGeo.escapementForkAndWheel} material={materials.steelMovement} />
      </group>

      <group ref={bridgesRef} name="bridges" position={WATCH_NODES_MANIFEST.bridges.assembledPosition}>
        <mesh geometry={moveGeo.bridges} material={materials.rhodiumGeneve} />
        <mesh geometry={moveGeo.jewels} material={materials.rubyJewel} />
        <mesh geometry={moveGeo.jewelChatons} material={materials.yellowGoldPolished} />
        <mesh geometry={moveGeo.fasteners} material={materials.steelMovement} />
      </group>

      <group ref={rotorRef} name="rotor" position={WATCH_NODES_MANIFEST.rotor.assembledPosition}>
        <mesh geometry={moveGeo.rotorSteel} material={materials.rhodiumGeneve} />
        <mesh geometry={moveGeo.rotorGoldEmblem} material={materials.yellowGoldPolished} />
      </group>

      {/* CALENDAR & DATE DISC */}
      <group ref={calendarRef} name="calendar" position={WATCH_NODES_MANIFEST.calendar.assembledPosition}>
        <mesh geometry={moveGeo.calendarPlate} material={materials.rhodiumPerlage} />
        <mesh geometry={moveGeo.calendarGears} material={materials.gearBrass} />
      </group>

      <mesh
        ref={dateDiscRef}
        name="dateDisc"
        geometry={moveGeo.dateDisc}
        material={[materials.dateWheel, materials.steelMovement]}
        position={WATCH_NODES_MANIFEST.dateDisc.assembledPosition}
      />

      <mesh
        ref={dialRetainerRef}
        name="dialRetainer"
        geometry={moveGeo.dialRetainer}
        material={materials.oystersteelPolished}
        position={WATCH_NODES_MANIFEST.dialRetainer.assembledPosition}
      />

      {/* DIAL & APPLIED MARKERS */}
      <group ref={dialGroupRef} name="dial" position={WATCH_NODES_MANIFEST.dial.assembledPosition}>
        <mesh
          geometry={dialGeo.dialPlate}
          material={[materials.sunrayDial, materials.steelMovement]}
          receiveShadow
        />
        <mesh geometry={dialGeo.dateFrameGold} material={materials.dialApertureBevel} />
        <group name="hourMarkers" position={WATCH_NODES_MANIFEST.hourMarkers.assembledPosition}>
          <mesh geometry={dialGeo.markerGoldSurrounds} material={materials.yellowGoldPolished} />
          <mesh geometry={dialGeo.markerLumeInserts} material={materials.chromalight} />
        </group>
      </group>

      {/* CENTRAL HAND STACK */}
      <group ref={hourHandRef} name="hourHand" position={WATCH_NODES_MANIFEST.hourHand.assembledPosition}>
        <mesh geometry={dialGeo.hourHandGold} material={materials.yellowGoldPolished} />
        <mesh geometry={dialGeo.hourHandLume} material={materials.chromalight} />
      </group>

      <group ref={minuteHandRef} name="minuteHand" position={WATCH_NODES_MANIFEST.minuteHand.assembledPosition}>
        <mesh geometry={dialGeo.minuteHandGold} material={materials.yellowGoldPolished} />
        <mesh geometry={dialGeo.minuteHandLume} material={materials.chromalight} />
      </group>

      <group ref={secondsHandRef} name="secondsHand" position={WATCH_NODES_MANIFEST.secondsHand.assembledPosition}>
        <mesh geometry={dialGeo.secondsHandGold} material={materials.yellowGoldPolished} />
        <mesh geometry={dialGeo.secondsHandLume} material={materials.chromalight} />
      </group>

      {/* BEZEL ASSEMBLY */}
      <group
        ref={bezelCarrierRef}
        name="bezelCarrier"
        position={WATCH_NODES_MANIFEST.bezelCarrier.assembledPosition}
      >
        <mesh geometry={bezelGeo.carrierKnurledGold} material={materials.yellowGoldPolished} castShadow />
        <mesh geometry={bezelGeo.carrierSteelInner} material={materials.oystersteelPolished} />
        <group
          ref={bezelInsertRef}
          name="bezelInsert"
          position={WATCH_NODES_MANIFEST.bezelInsert.assembledPosition}
        >
          <mesh name="bezelGraduations" geometry={bezelGeo.cerachromInsert} material={materials.cerachromBlue} castShadow />
          <group
            ref={pipRef}
            name="pip"
            position={WATCH_NODES_MANIFEST.pip.assembledPosition}
            rotation={WATCH_NODES_MANIFEST.pip.assembledRotation}
          >
            <mesh geometry={bezelGeo.pipGoldFrame} material={materials.yellowGoldPolished} />
            <mesh geometry={bezelGeo.pipLumePearl} material={materials.chromalight} />
          </group>
        </group>
      </group>

      {/* CRYSTAL GASKET, SAPPHIRE CRYSTAL & CYCLOPS */}
      <mesh
        ref={crystalGasketRef}
        name="crystalGasket"
        geometry={caseGeo.crystalGasket}
        material={materials.gasketRubber}
        position={WATCH_NODES_MANIFEST.crystalGasket.assembledPosition}
      />

      <group
        ref={crystalGroupRef}
        name="crystal"
        position={WATCH_NODES_MANIFEST.crystal.assembledPosition}
      >
        <mesh geometry={dialGeo.crystal} material={materials.sapphire} renderOrder={1} />
        <mesh
          ref={cyclopsRef}
          name="cyclops"
          geometry={dialGeo.cyclops}
          material={materials.sapphireCyclops}
          position={WATCH_NODES_MANIFEST.cyclops.assembledPosition}
          renderOrder={2}
        />
      </group>

      {/* TRIPLOCK CROWN, TUBE, STEM, SEALS */}
      <mesh
        ref={tubeRef}
        name="tube"
        geometry={crownGeo.tubeThreaded}
        material={materials.oystersteelPolished}
        position={WATCH_NODES_MANIFEST.tube.assembledPosition}
      />
      <mesh
        ref={sealsRef}
        name="seals"
        geometry={crownGeo.seals}
        material={materials.gasketRubber}
        position={WATCH_NODES_MANIFEST.seals.assembledPosition}
      />
      <mesh
        ref={stemRef}
        name="stem"
        geometry={crownGeo.stem}
        material={materials.steelMovement}
        position={WATCH_NODES_MANIFEST.stem.assembledPosition}
      />
      <group ref={crownRef} name="crown" position={WATCH_NODES_MANIFEST.crown.assembledPosition}>
        <mesh geometry={crownGeo.crownKnurledBody} material={materials.yellowGoldFluted} castShadow />
        <mesh geometry={crownGeo.crownFaceEmblem} material={materials.yellowGoldPolished} />
      </group>
    </group>
  );
};
