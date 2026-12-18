import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { TimelineState } from '../../timeline/types';
import { createWatchTextures } from '../textures';
import { createSharedWaterUniforms } from '../shaders/waterEffects';
import { createWatchMaterials } from '../materials/watchMaterials';
import { buildCaseAssembly } from '../geometry/caseGeometry';
import { buildBezelAssembly } from '../geometry/bezelGeometry';
import { buildCrystalAssembly } from '../geometry/crystalGeometry';
import { buildDialAssembly } from '../geometry/dialGeometry';
import { buildCrownAssembly } from '../geometry/crownGeometry';
import { buildMovementAssembly } from '../geometry/movementGeometry';
import { buildBraceletAssembly } from '../geometry/braceletGeometry';
import { MANIFEST_BY_ID } from '../transformManifest';

export interface WatchNodesMap {
  [nodeId: string]: THREE.Object3D | undefined;
}

interface SubmarinerWatchProps {
  timelineRef: React.MutableRefObject<TimelineState>;
  clockRef: React.MutableRefObject<number>;
  nodesRef: React.MutableRefObject<WatchNodesMap>;
}

/**
 * SINGLE persistent Rolex Submariner Date 126613LB scene graph (`watchRoot`).
 * Constructed once; all 28+ named mechanical components retain stable pivots
 * and update strictly from `timelineRef.current` every frame.
 */
export function SubmarinerWatch({ timelineRef, clockRef, nodesRef }: SubmarinerWatchProps) {
  const rootRef = useRef<THREE.Group>(null);

  const built = useMemo(() => {
    const tex = createWatchTextures();
    const waterUniforms = createSharedWaterUniforms();
    const mats = createWatchMaterials(tex, waterUniforms);

    const caseAsm = buildCaseAssembly(mats);
    const bezelAsm = buildBezelAssembly(mats);
    const crystalAsm = buildCrystalAssembly(mats, tex);
    const dialAsm = buildDialAssembly(mats);
    const crownAsm = buildCrownAssembly(mats);
    const moveAsm = buildMovementAssembly(mats);
    const braceAsm = buildBraceletAssembly(mats);

    // Build canonical hierarchy matching transformManifest.ts
    const watchRoot = new THREE.Group();
    watchRoot.name = 'watchRoot';

    // Case assembly (bracelet, caseback, gasket, tube, seals, crown attach inside case)
    caseAsm.caseGroup.add(braceAsm.braceletLinksGroup);
    caseAsm.caseGroup.add(caseAsm.caseGasketMesh);
    caseAsm.caseGroup.add(caseAsm.casebackGroup);
    caseAsm.caseGroup.add(crownAsm.tubeGroup);
    caseAsm.caseGroup.add(crownAsm.sealsGroup);
    crownAsm.crownGroup.add(crownAsm.stemGroup);
    caseAsm.caseGroup.add(crownAsm.crownGroup);
    watchRoot.add(caseAsm.caseGroup);

    // Movement assembly (all rear layers nest inside mainplate so axial offsets compose cleanly!)
    moveAsm.mainplateGroup.add(moveAsm.barrelGroup);
    moveAsm.mainplateGroup.add(moveAsm.gearTrainGroup);
    moveAsm.mainplateGroup.add(moveAsm.escapementGroup);
    moveAsm.mainplateGroup.add(moveAsm.balanceGroup);
    moveAsm.mainplateGroup.add(moveAsm.bridgesGroup);
    moveAsm.mainplateGroup.add(moveAsm.rotorGroup);
    watchRoot.add(moveAsm.mainplateGroup);

    // Calendar & Date Disc
    watchRoot.add(moveAsm.calendarGroup);
    watchRoot.add(dialAsm.dateDiscGroup);

    // Dial & Hands stack
    watchRoot.add(dialAsm.dialGroup);
    watchRoot.add(dialAsm.hourHandGroup);
    watchRoot.add(dialAsm.minuteHandGroup);
    watchRoot.add(dialAsm.secondsHandGroup);

    // Bezel assembly (insert + pip nest inside bezelCarrier)
    watchRoot.add(bezelAsm.bezelCarrierGroup);

    // Crystal assembly (cyclops nests inside crystal)
    watchRoot.add(crystalAsm.crystalGroup);

    const nodes: WatchNodesMap = {
      watchRoot,
      case: caseAsm.caseGroup,
      caseback: caseAsm.casebackGroup,
      caseGasket: caseAsm.caseGasketMesh,
      crystal: crystalAsm.crystalGroup,
      cyclops: crystalAsm.cyclopsGroup,
      bezelCarrier: bezelAsm.bezelCarrierGroup,
      bezelInsert: bezelAsm.bezelInsertGroup,
      pip: bezelAsm.pipGroup,
      dial: dialAsm.dialGroup,
      hourHand: dialAsm.hourHandGroup,
      minuteHand: dialAsm.minuteHandGroup,
      secondsHand: dialAsm.secondsHandGroup,
      dateDisc: dialAsm.dateDiscGroup,
      crown: crownAsm.crownGroup,
      stem: crownAsm.stemGroup,
      tube: crownAsm.tubeGroup,
      seals: crownAsm.sealsGroup,
      mainplate: moveAsm.mainplateGroup,
      calendar: moveAsm.calendarGroup,
      barrel: moveAsm.barrelGroup,
      gearTrain: moveAsm.gearTrainGroup,
      balance: moveAsm.balanceGroup,
      escapement: moveAsm.escapementGroup,
      bridges: moveAsm.bridgesGroup,
      rotor: moveAsm.rotorGroup,
      braceletLinks: braceAsm.braceletLinksGroup,
      clasp: braceAsm.claspGroup,
    };

    // Remember base Z positions of key sub-assemblies before explosion offsets
    const basePos: Record<string, THREE.Vector3> = {};
    Object.entries(nodes).forEach(([id, obj]) => {
      if (obj) basePos[id] = obj.position.clone();
    });

    return {
      watchRoot,
      nodes,
      basePos,
      tex,
      waterUniforms,
      mats,
      cyclopsUniforms: crystalAsm.cyclopsUniforms,
      gearWheels: moveAsm.gearWheels,
      balanceWheel: moveAsm.balanceWheel,
      escapeWheel: moveAsm.escapeWheel,
      dispose: () => {
        caseAsm.dispose();
        bezelAsm.dispose();
        crystalAsm.dispose();
        dialAsm.dispose();
        crownAsm.dispose();
        moveAsm.dispose();
        braceAsm.dispose();
        mats.dispose();
        tex.dispose();
      },
    };
  }, []);

  useEffect(() => {
    nodesRef.current = built.nodes;
    return () => {
      built.dispose();
    };
  }, [built, nodesRef]);

  useFrame(() => {
    const s = timelineRef.current;
    const m = s.mechanical;
    const eg = m.explosionGroups;
    const w = built.watchRoot;

    // 1. Root transform
    w.position.set(s.watchPosition[0], s.watchPosition[1], s.watchPosition[2]);
    w.quaternion.set(
      s.watchQuaternion[0],
      s.watchQuaternion[1],
      s.watchQuaternion[2],
      s.watchQuaternion[3]
    );

    // 2. Mechanical hands (clockwise around +Z viewed from front -> negative rotation.z!)
    built.nodes.hourHand!.rotation.z = -m.hourAngle;
    built.nodes.minuteHand!.rotation.z = -m.minuteAngle;
    built.nodes.secondsHand!.rotation.z = -m.secondsAngle;

    // 3. Date disc physical rotation + synchronized Cyclops optical shader angle
    const dateRot = -((m.datePosition - 1) / 31) * Math.PI * 2;
    built.nodes.dateDisc!.rotation.z = dateRot;
    built.cyclopsUniforms.uDateAngle.value = dateRot;
    built.cyclopsUniforms.uLumeDim.value = m.lumeIntensity;
    built.cyclopsUniforms.uWaterActive.value = s.water.underwaterMaskActive ? 1.0 : 0.0;
    built.cyclopsUniforms.uWaterLevel.value = s.water.levelY;

    // 4. Bezel independent unidirectional rotation
    built.nodes.bezelCarrier!.rotation.z = m.bezelAngle;

    // 5. Crown unscrew/pull/time-set rotation along local +X axis
    const crownExp = eg.crownLateral;
    const crownOff = MANIFEST_BY_ID.crown.explodedOffset[0] * crownExp;
    const tubeOff = MANIFEST_BY_ID.tube.explodedOffset[0] * crownExp;
    const sealsOff = MANIFEST_BY_ID.seals.explodedOffset[0] * crownExp;
    const stemOff = MANIFEST_BY_ID.stem.explodedOffset[0] * crownExp;

    built.nodes.crown!.position.x = m.crownPullOffset + crownOff;
    built.nodes.crown!.rotation.x = m.crownRotation;
    built.nodes.tube!.position.x = tubeOff;
    built.nodes.seals!.position.x = sealsOff;
    built.nodes.stem!.position.x = Math.max(0, stemOff - crownOff) * 0.5;

    // 6. Axial explosion offsets (retracts to EXACT 0.000000 when assembled!)
    const applyExplodeZ = (id: string, groupFactor: number) => {
      const node = built.nodes[id];
      const base = built.basePos[id];
      if (!node || !base) return;
      const offset = MANIFEST_BY_ID[id].explodedOffset[2] * groupFactor;
      node.position.z = base.z + offset;
    };

    applyExplodeZ('crystal', eg.crystal);
    applyExplodeZ('cyclops', eg.crystal);
    applyExplodeZ('bezelCarrier', eg.bezel);
    applyExplodeZ('bezelInsert', eg.bezel);
    applyExplodeZ('pip', eg.bezel);
    applyExplodeZ('hourHand', eg.hands);
    applyExplodeZ('minuteHand', eg.hands);
    applyExplodeZ('secondsHand', eg.hands);
    applyExplodeZ('dial', eg.dial);
    applyExplodeZ('dateDisc', eg.calendar);
    applyExplodeZ('calendar', eg.calendar);
    applyExplodeZ('mainplate', eg.movement);
    applyExplodeZ('barrel', eg.movement);
    applyExplodeZ('gearTrain', eg.movement);
    applyExplodeZ('escapement', eg.movement);
    applyExplodeZ('balance', eg.movement);
    applyExplodeZ('bridges', eg.movement);
    applyExplodeZ('rotor', eg.movement);
    applyExplodeZ('caseGasket', eg.caseback);
    applyExplodeZ('caseback', eg.caseback);

    // 7. Illustrative internal movement motion (gear train, escapement, balance, rotor)
    built.balanceWheel.rotation.z = m.balanceAngle;
    built.escapeWheel.rotation.z = -m.gearAngle * 2.2;
    built.gearWheels.forEach((gw, i) => {
      gw.rotation.z = (i % 2 === 0 ? 1 : -1) * m.gearAngle * (1 + i * 0.25);
    });
    built.nodes.rotor!.rotation.z = m.rotorAngle;

    // 8. Chromalight luminescence strictly on luminous inserts (emissive > 1.42 triggers selective bloom!)
    built.mats.chromalightLume.emissiveIntensity = m.lumeIntensity * 2.85;

    // 9. Update shared world-space underwater shader uniforms across ALL watch materials
    built.waterUniforms.uTime.value = clockRef.current;
    built.waterUniforms.uWaterLevel.value = s.water.levelY;
    built.waterUniforms.uWaterActive.value = s.water.underwaterMaskActive ? 1.0 : 0.0;
    built.waterUniforms.uCausticsStrength.value = s.water.causticsStrength;
    built.waterUniforms.uRippleStrength.value = s.water.rippleStrength;
    built.waterUniforms.uImpactAge.value = s.water.impactAge;
  });

  return <primitive ref={rootRef} object={built.watchRoot} />;
}
