import * as THREE from 'three';
import { createWatchMaterials, createWatchUniforms, type WatchMaterials, type WatchUniforms } from './materials';
import {
  createBezel,
  createCaseBody,
  createCaseGasket,
  createCaseback,
  createCrown,
  createCrownGuards,
  createCrystalAssembly,
  createDateRetainingRing,
  createDateWheel,
  createLugs,
  WATCH,
} from './exterior';
import { createDialAssembly, createHands } from './dial';
import { mergeGroupMeshesByMaterial } from './geometry';
import { createMovement, type MovementBuild } from './movement';
import { createBracelet, type BraceletBuild } from './bracelet';
import {
  BASE_CLOCK_SECONDS,
  bezelStateAt,
  clockAngles,
  crownStateAt,
  dateStateAt,
  dateWheelAngleAt,
  frontLayerFactor,
  lumeLevelAt,
  rearLayerFactor,
} from '../timeline/mechanics';
import { environmentAt, rootAt } from '../timeline/choreography';
import { clamp01, smoothstep } from '../timeline/phases';
import { projectionState, type ProjectedAnchor } from '../timeline/projection';

export interface AnchorDef {
  id: string;
  label: string;
  note: string;
  side: 'left' | 'right';
  kind: 'front' | 'rear';
  object: THREE.Object3D;
  /** Normalised appearance window during which the label is present. */
  appear: [number, number];
}

interface ExplodeEntry {
  object: THREE.Object3D;
  base: THREE.Vector3;
  offset: THREE.Vector3;
  sign: 1 | -1;
  order: number;
}

export interface SpinRuntime {
  id: string;
  object: THREE.Object3D;
  axis: 'x' | 'y' | 'z';
  mode: string;
  speed: number;
  phase: number;
  base: number;
  amplitude: number;
  stepAngle: number;
}

export interface WatchBuild {
  root: THREE.Group;
  materials: WatchMaterials;
  uniforms: WatchUniforms;
  nodes: {
    caseAssembly: THREE.Group;
    case: THREE.Group;
    lugs: THREE.Group;
    crownGuards: THREE.Group;
    caseback: THREE.Group;
    caseGasket: THREE.Group;
    bezelAssembly: THREE.Group;
    bezelCarrier: THREE.Group;
    bezelInsert: THREE.Group;
    bezelGraduations: THREE.Group;
    pip: THREE.Group;
    crystalAssembly: THREE.Group;
    crystal: THREE.Mesh;
    cyclops: THREE.Mesh;
    lensView: THREE.Mesh;
    lensViewMaterial: THREE.ShaderMaterial;
    dialAssembly: THREE.Group;
    dial: THREE.Mesh;
    hourMarkers: THREE.Group;
    lumeInserts: THREE.Group;
    handsAssembly: THREE.Group;
    hourHand: THREE.Group;
    minuteHand: THREE.Group;
    secondsHand: THREE.Group;
    dateAssembly: THREE.Group;
    dateDisc: THREE.Group;
    movementAssembly: THREE.Group;
    crownAssembly: THREE.Group;
    crown: THREE.Group;
    tube: THREE.Group;
    seals: THREE.Group;
    braceletAssembly: THREE.Group;
    braceletCore: THREE.Group;
  };
  movement: MovementBuild;
  bracelet: BraceletBuild;
  anchors: AnchorDef[];
  glowSprites: THREE.Sprite[];
  glowMaterial: THREE.SpriteMaterial;
  stats: {
    meshes: number;
    triangles: number;
    drawCallsEstimate: number;
    byAssembly: Record<string, number>;
    byAssemblyMeshes: Record<string, number>;
  };
  explodeGroups: ExplodeEntry[];
  update: (p: number, time: number, ambientSeconds: number, aspect?: number) => void;
  dispose: () => void;
}

function makeAnchor(
  id: string,
  label: string,
  note: string,
  side: 'left' | 'right',
  kind: 'front' | 'rear',
  object: THREE.Object3D,
  appear: [number, number],
): AnchorDef {
  return { id, label, note, side, kind, object, appear };
}

function addChildAnchor(parent: THREE.Object3D, pos: [number, number, number], name: string) {
  const a = new THREE.Object3D();
  a.name = name;
  a.position.set(pos[0], pos[1], pos[2]);
  parent.add(a);
  return a;
}

function countAssembly(object: THREE.Object3D) {
  let meshes = 0;
  let triangles = 0;
  object.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    meshes++;
    const g = m.geometry;
    const count = g.index ? g.index.count : g.attributes.position ? g.attributes.position.count : 0;
    let tris = Math.floor(count / 3);
    if ((m as THREE.InstancedMesh).isInstancedMesh) tris *= (m as THREE.InstancedMesh).count;
    triangles += tris;
  });
  return { meshes, triangles };
}

export function buildWatch(): WatchBuild {
  const uniforms = createWatchUniforms();
  const materials = createWatchMaterials(uniforms);
  const root = new THREE.Group();
  root.name = 'watchRoot';

  const glowMaterial = new THREE.SpriteMaterial({
    map: materials.glowTexture,
    color: 0x56cfff,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    depthTest: true,
    toneMapped: false,
  });
  materials.all.push(glowMaterial);

  /* ---------------- case ---------------- */
  const caseAssembly = new THREE.Group();
  caseAssembly.name = 'caseAssembly';
  const caseGroup = createCaseBody(materials);
  caseGroup.name = 'case';
  const lugs = createLugs(materials);
  lugs.name = 'lugs';
  const crownGuards = createCrownGuards(materials);
  crownGuards.name = 'crownGuards';
  const caseback = createCaseback(materials);
  caseback.name = 'caseback';
  const caseGasket = createCaseGasket(materials);
  caseGasket.name = 'caseGasket';
  caseAssembly.add(caseGroup, lugs, crownGuards, caseback, caseGasket);
  root.add(caseAssembly);

  /* ---------------- bezel ---------------- */
  const bezelAssembly = createBezel(materials);
  bezelAssembly.name = 'bezelAssembly';
  const bezelCarrier = bezelAssembly.getObjectByName('BezelCarrier') as THREE.Group;
  bezelCarrier.name = 'bezelCarrier';
  const bezelInsert = bezelAssembly.getObjectByName('BezelInsert') as THREE.Group;
  bezelInsert.name = 'bezelInsert';
  const bezelGraduations = bezelAssembly.getObjectByName('BezelGraduations') as THREE.Group;
  bezelGraduations.name = 'bezelGraduations';
  const pip = bezelAssembly.getObjectByName('LuminousPip') as THREE.Group;
  pip.name = 'pip';
  root.add(bezelAssembly);

  /* ---------------- crystal & cyclops ---------------- */
  const crystalBuild = createCrystalAssembly(materials);
  const crystalAssembly = crystalBuild.group;
  crystalAssembly.name = 'crystalAssembly';
  crystalBuild.crystalMesh.name = 'crystal';
  crystalBuild.lensMesh.name = 'cyclops';
  crystalBuild.lensView.name = 'cyclopsMagnifiedView';
  crystalBuild.crystalAnchor.name = 'anchor-crystal';
  const crystalGasket = crystalAssembly.getObjectByName('CrystalGasket');
  if (crystalGasket) crystalGasket.name = 'crystalGasket';
  root.add(crystalAssembly);

  /* ---------------- dial ---------------- */
  const dialBuild = createDialAssembly(materials, glowMaterial);
  dialBuild.dialAssembly.name = 'dialAssembly';
  dialBuild.dialMesh.name = 'dial';
  dialBuild.markers.name = 'hourMarkers';
  dialBuild.lumeGroup.name = 'lumeInserts';
  root.add(dialBuild.dialAssembly);

  /* ---------------- hands ---------------- */
  const handsBuild = createHands(materials, glowMaterial);
  handsBuild.group.name = 'handsAssembly';
  handsBuild.hour.name = 'hourHand';
  handsBuild.minute.name = 'minuteHand';
  handsBuild.seconds.name = 'secondsHand';
  root.add(handsBuild.group);

  /* ---------------- date system ---------------- */
  const dateAssembly = new THREE.Group();
  dateAssembly.name = 'dateAssembly';
  const dateWheel = createDateWheel(materials);
  dateWheel.rotating.name = 'dateDisc';
  dateAssembly.add(dateWheel.rotating);
  const retaining = createDateRetainingRing(materials);
  retaining.name = 'dateRetainingRing';
  retaining.position.z = 0.00434;
  dateAssembly.add(retaining);
  const DATE_ASSEMBLY_BASE_Z = 0.00434;
  dateAssembly.position.z = DATE_ASSEMBLY_BASE_Z;
  root.add(dateAssembly);

  /* ---------------- movement ---------------- */
  const movementAssembly = new THREE.Group();
  movementAssembly.name = 'movementAssembly';
  const movement = createMovement({
    steel: materials.movementSteel,
    polishedSteel: materials.steelPolished,
    gold: materials.movementGold,
    brushedGold: materials.movementBrushedGold,
    ruby: materials.ruby,
    dark: materials.blackenedSteel,
  });
  const movementCore = movement.group;
  movementCore.name = 'movementCore';
  movementAssembly.add(movementCore);
  root.add(movementAssembly);

  /* ---------------- crown ---------------- */
  const crownAssembly = new THREE.Group();
  crownAssembly.name = 'crownAssembly';
  const crownBuild = createCrown(materials);
  const crown = crownBuild.crown;
  crown.name = 'crown';
  // Rename inner meshes to contract-friendly identifiers while keeping detail names.
  const crownBodyMesh = crown.getObjectByName('Crown_Body');
  if (crownBodyMesh) crownBodyMesh.name = 'crownBody';
  const stemMesh = crown.getObjectByName('Stem');
  if (stemMesh) {
    stemMesh.name = 'stem';
    stemMesh.userData.noMerge = true;
  }
  crownBuild.tube.name = 'tube';
  crownBuild.seals.name = 'seals';
  mergeGroupMeshesByMaterial(crown, 'crown');
  mergeGroupMeshesByMaterial(crownBuild.tube, 'tube');
  mergeGroupMeshesByMaterial(crownBuild.seals, 'seals');
  crownAssembly.add(crown, crownBuild.tube, crownBuild.seals);
  root.add(crownAssembly);

  /* ---------------- bracelet ---------------- */
  const bracelet = createBracelet({
    steel: materials.steelBrushed,
    polishedSteel: materials.steelPolished,
    gold: materials.goldPolished,
    polishedGold: materials.goldPolished,
  });
  const braceletAssembly = new THREE.Group();
  braceletAssembly.name = 'braceletAssembly';
  bracelet.group.name = 'braceletCore';
  braceletAssembly.add(bracelet.group);
  root.add(braceletAssembly);

  // Contract aliases: keep searchable required nodes even where a module groups several meshes.
  addChildAnchor(caseGroup, [0, 0, 0], 'contract-case');
  addChildAnchor(caseback, [0, 0, 0], 'anchor-caseback');
  addChildAnchor(caseGasket, [0, 0, 0], 'anchor-caseGasket');

  /* ---------------- explode registry ---------------- */
  const explodeGroups: ExplodeEntry[] = [];
  const regExplode = (object: THREE.Object3D, offset: [number, number, number], sign: 1 | -1, order: number) => {
    explodeGroups.push({
      object,
      base: object.position.clone(),
      offset: new THREE.Vector3(...offset),
      sign,
      order,
    });
  };
  regExplode(crystalAssembly, [0, 0, 0.175], 1, 0.0);
  regExplode(bezelAssembly, [0, 0, 0.147], 1, 0.2);
  regExplode(handsBuild.group, [0, 0, 0.118], 1, 0.58);
  regExplode(dialBuild.dialAssembly, [0, 0, 0.097], 1, 0.64);
  regExplode(dateAssembly, [0, 0, 0.078], 1, 0.74);
  regExplode(caseback, [0, 0, -0.15], -1, 1.0);
  regExplode(caseGasket, [0, 0, -0.136], -1, 0.84);

  // Movement sub-layers: use offsets supplied by the builder, mapped into the
  // same front/rear retraction choreography (reverse order on reassembly).
  const movementParts = movement.parts ?? [];
  const rearOffsets = movementParts
    .map((p) => Math.abs(p.offset[2]))
    .filter((v) => v > 1e-7)
    .sort((a, b) => a - b);
  const rMin = rearOffsets[0] ?? 0;
  const rMax = rearOffsets[rearOffsets.length - 1] ?? 1;
  movementParts.forEach((part, idx) => {
    const [ox, oy, oz] = part.offset;
    if (Math.abs(ox) + Math.abs(oy) + Math.abs(oz) < 1e-7) return;
    if (oz >= 0) {
      // Open the fine movement tiers across the available depth so each layer
      // reads clearly in the engineering studio (calendar deck reaches +36 mm).
      const n = clamp01(oz / 0.028);
      regExplode(part.object, [ox, oy, oz * 1.5], 1, 0.8 + n * 0.11);
    } else {
      const norm = rMax > rMin ? (Math.abs(oz) - rMin) / (rMax - rMin) : 0.3;
      regExplode(part.object, [ox, oy, oz * 2.05], -1, 0.22 + norm * 0.42);
    }
  });

  /* ---------------- anchors ---------------- */
  const anchors: AnchorDef[] = [];
  anchors.push(
    makeAnchor(
      'crystal',
      'Sapphire crystal',
      'Domed sapphire · IOR 1.76',
      'left',
      'front',
      crystalBuild.crystalAnchor,
      [0.386, 0.485],
    ),
  );
  const bezelAnchor = addChildAnchor(bezelAssembly, [-0.0165, 0.0115, 0.0012], 'anchor-bezel');
  anchors.push(
    makeAnchor('bezel', 'Cerachrom bezel', 'Blue ceramic insert · gold carrier', 'right', 'front', bezelAnchor, [0.392, 0.486]),
  );
  const handsAnchor = addChildAnchor(handsBuild.group, [-0.0032, 0.0054, 0.0067], 'anchor-hands');
  anchors.push(makeAnchor('hands', 'Hands', 'Mercedes hour · baton minute', 'left', 'front', handsAnchor, [0.408, 0.486]));
  const dialAnchor = addChildAnchor(dialBuild.dialAssembly, [-0.0105, -0.0068, 0.0012], 'anchor-dial-label');
  anchors.push(makeAnchor('dial', 'Sunray dial', 'Royal blue · Chromalight markers', 'right', 'front', dialAnchor, [0.41, 0.486]));
  const dateAnchor = addChildAnchor(dateAssembly, [-0.0116, -0.0022, 0.0014], 'anchor-date');
  anchors.push(makeAnchor('date', 'Date disc', '31 printed days · rigid index', 'right', 'front', dateAnchor, [0.414, 0.486]));
  const movementAnchor = addChildAnchor(movementAssembly, [0.001, 0.0082, 0.0022], 'anchor-movement');
  anchors.push(
    makeAnchor('movement', 'Calibre 3235', 'Representative mechanical study', 'left', 'front', movementAnchor, [0.425, 0.486]),
  );

  // Rear labels attach to actual exploded movement objects where available.
  const partById = (id: string) => movementParts.find((p) => p.id === id) ?? null;
  const rotorPart = partById('rotor');
  const barrelPart = partById('barrel');
  const balancePart = partById('balanceWheel');
  const bridgePart = partById('trainBridge');
  const movementAnchorLocal = (part: { object: THREE.Object3D } | null, key: string) => {
    const a = movement.anchors?.[key] ?? new THREE.Vector3();
    return a.clone().sub(part?.object.position ?? new THREE.Vector3());
  };
  const cbAnchor = addChildAnchor(caseback, [0.0092, 0.0088, -0.0018], 'anchor-caseback-label');
  anchors.push(makeAnchor('caseback', 'Oyster caseback', 'Fluted rim · screw-down', 'right', 'rear', cbAnchor, [0.493, 0.585]));
  const gasketAnchor = addChildAnchor(caseGasket, [-0.0115, 0.0098, 0.0], 'anchor-gasket-label');
  anchors.push(makeAnchor('gasket', 'Caseback gasket', 'Elastomer pressure seal', 'left', 'rear', gasketAnchor, [0.495, 0.585]));
  if (rotorPart) {
    const p = movementAnchorLocal(rotorPart, 'rotorWeightMid');
    const a = addChildAnchor(rotorPart.object, [p.x + 0.004, p.y + 0.002, p.z], 'anchor-rotor');
    anchors.push(makeAnchor('rotor', 'Perpetual rotor', 'Bidirectional self-winding', 'right', 'rear', a, [0.505, 0.585]));
  }
  if (barrelPart) {
    const p = movementAnchorLocal(barrelPart, 'barrel');
    const a = addChildAnchor(barrelPart.object, [p.x - 0.0025, p.y + 0.0025, p.z + 0.0004], 'anchor-barrel');
    anchors.push(makeAnchor('barrel', 'Mainspring barrel', '≈ 70 h power reserve', 'left', 'rear', a, [0.507, 0.585]));
  }
  if (balancePart) {
    const p = movementAnchorLocal(balancePart, 'balance');
    const a = addChildAnchor(balancePart.object, [p.x + 0.0025, p.y + 0.0025, p.z + 0.0006], 'anchor-balance');
    anchors.push(makeAnchor('balance', 'Balance & hairspring', '28,800 vph · 4 Hz', 'left', 'rear', a, [0.509, 0.585]));
  }
  if (bridgePart) {
    movementAnchor.parent?.remove(movementAnchor);
    bridgePart.object.add(movementAnchor);
    movementAnchor.position.set(0.002, 0.0055, 0.001);
    const a = addChildAnchor(bridgePart.object, [0.005, 0.0055, 0.0012], 'anchor-bridges');
    anchors.push(makeAnchor('bridges', 'Bridges & gear train', 'Illustrative architecture', 'right', 'rear', a, [0.511, 0.585]));
  }

  // If movement sub-node names differ, still provide the rear annotation set
  // at useful positions on the assembly (labels must never disappear).
  const requiredRear: [string, string, string, 'left' | 'right', [number, number, number], [number, number]][] = [
    ['rotor', 'Perpetual rotor', 'Bidirectional self-winding', 'right', [0.006, -0.003, -0.005], [0.51, 0.585]],
    ['barrel', 'Mainspring barrel', '≈ 70 h power reserve', 'left', [-0.004, 0.004, 0.0005], [0.514, 0.585]],
    ['balance', 'Balance & hairspring', '28,800 vph · 4 Hz', 'left', [0.004, 0.004, 0.0004], [0.518, 0.585]],
    ['bridges', 'Bridges & gear train', 'Illustrative architecture', 'right', [0.006, 0.005, 0.0006], [0.521, 0.585]],
  ];
  for (const [id, label, note, side, pos, appear] of requiredRear) {
    if (anchors.some((a) => a.id === id)) continue;
    // Static fallback follows the movement group rather than the exploded part.
    const a = addChildAnchor(movementAssembly, pos, `anchor-${id}-fallback`);
    anchors.push(makeAnchor(id, label, note, side, 'rear', a, appear));
  }

  /* ---------------- glow sprites ---------------- */
  const glowSprites: THREE.Sprite[] = [...dialBuild.glowSprites, ...handsBuild.glowSprites];
  // Bezel pip glow lives in the rotating bezel assembly.
  const pipGlow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: materials.glowTexture,
    color: 0x56cfff,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    depthTest: true,
    toneMapped: false,
  }));
  pipGlow.name = 'Glow_Bezel_Pip';
  pipGlow.position.set(0, 0.01738, 0.00988);
  pipGlow.scale.set(0.0076, 0.0076, 1);
  bezelAssembly.add(pipGlow);
  const pipGlowMat = pipGlow.material as THREE.SpriteMaterial;
  materials.all.push(pipGlowMat);
  glowSprites.push(pipGlow);
  glowSprites.forEach((s) => {
    s.visible = false;
    s.userData.baseScale = s.scale.clone();
  });

  /* ---------------- shadows & culling budgets ---------------- */
  // Only the sculptural silhouette casts directional shadows. Fine markers,
  // hands, crystal, crown threads, movement and decor are lit without adding
  // hundreds of shadow-pass draw calls.
  root.traverse((o) => {
    if (!(o as THREE.Mesh).isMesh) return;
    const n = o.name;
    o.castShadow =
      /^(Case_Body|Lug_(12|6)_(L|R)|Crown_Guard_(Upper|Lower)|BezelCarrier_Fluted_Gold|BezelInsert_Blue_Ceramic)$/.test(n) ||
      /^bracelet\.(links\.(outerSteel|centerGold)|endLinks\.(steel|gold)|clasp\.(steel|polishedSteel|polishedGold))$/.test(n);
  });

  /* ---------------- movement spin runtime ---------------- */
  const spins: SpinRuntime[] = (movement.spins ?? []).map((s) => ({
    id: s.id,
    object: s.object,
    axis: s.axis,
    mode: s.mode,
    speed: s.speed ?? 1,
    phase: s.phase ?? 0,
    base: s.object.rotation[s.axis],
    amplitude: (s as { amplitude?: number }).amplitude ?? 1,
    stepAngle: (s as { stepAngle?: number }).stepAngle ?? 0.1,
  }));

  /* ---------------- update ---------------- */
  const envRef = { current: environmentAt(0) };
  const tmpVec = new THREE.Vector3();
  const tmpQuat = new THREE.Quaternion();
  const tmpObj = new THREE.Object3D();

  const update = (p: number, time: number, ambientSeconds: number, aspect = 16 / 9) => {
    const x = clamp01(p);
    const env = environmentAt(x);
    envRef.current = env;

    // Watch root pose.
    const rp = rootAt(x, aspect);
    root.position.copy(rp.position);
    root.quaternion.copy(rp.quaternion);
    root.updateMatrixWorld(true);

    // Bezel: discrete unidirectional clicks then forward reset during widening.
    const bez = bezelStateAt(x);
    bezelAssembly.rotation.z = bez.angle;

    // Crown: rotate about local +X and translate along local +X (the crown group
    // is a child of root, so the axis is the actual watch-local axis).
    const crownState = crownStateAt(x);
    crown.position.x = crownState.extension;
    crown.rotation.x = crownState.rotation;

    // Date wheel: rigid disc, staged index 28 → 29 → 30.
    dateWheel.rotating.rotation.z = dateWheelAngleAt(x);

    // Escapement-linked hands (8 beats/second).
    const totalSeconds = BASE_CLOCK_SECONDS + ambientSeconds + crownState.setOffsetMinutes * 60;
    const angles = clockAngles(totalSeconds);
    handsBuild.hour.rotation.z = angles.hour;
    handsBuild.minute.rotation.z = angles.minute;
    handsBuild.seconds.rotation.z = angles.seconds;

    // Explosion / reassembly layers.
    // Portrait screens receive a tighter (still strictly axial) spacing so the
    // full exploded train fits between the copy and the annotation legend.
    const explodeK = aspect < 0.85 ? 0.7 : 1;
    const cache: Record<string, number> = { '1:0': -1, '1:0.2': -1, '1:0.58': -1, '1:0.64': -1, '1:0.74': -1, '-1:1': -1, '-1:0.84': -1 };
    for (const e of explodeGroups) {
      const key = `${e.sign}:${e.order}`;
      let factor = cache[key];
      if (factor === undefined || factor < 0) {
        factor = e.sign > 0 ? frontLayerFactor(x, e.order) : rearLayerFactor(x, e.order);
        cache[key] = factor;
      }
      e.object.position.copy(e.base).addScaledVector(e.offset, factor * explodeK);
    }

    // Illustrative movement operation.
    for (const s of spins) {
      let angle = s.base;
      if (s.mode === 'oscillate') {
        // speed = Hz, amplitude = radians.
        angle += Math.sin(time * Math.PI * 2 * s.speed + s.phase * Math.PI * 2) * s.amplitude;
      } else if (s.mode === 'ratchet') {
        // speed = steps/second, stepAngle = radians per step.
        angle += s.stepAngle * Math.floor(time * s.speed + s.phase);
      } else {
        angle += s.phase + time * s.speed;
      }
      s.object.rotation[s.axis] = angle;
    }

    // Lume only inside the specified inserts and the bezel pip.
    const lume = env.lume;
    materials.lume.emissiveIntensity = lume * 8.8;
    materials.lumeSoft.emissiveIntensity = lume * 9.8;
    glowMaterial.opacity = lume * 0.92;
    pipGlowMat.opacity = lume * 0.98;
    // Printed date paper is not luminous: dim it with the studio so only the
    // Chromalight inserts appear to emit in the dark chapter.
    (dateWheel.mesh.material as THREE.MeshStandardMaterial).color.setScalar(1 - 0.82 * lume);
    materials.datePaper.color.setScalar(1 - 0.82 * lume);
    glowSprites.forEach((s, i) => {
      s.visible = lume > 0.004;
      const base = s.userData.baseScale as THREE.Vector3;
      const pulse = 1 + 0.06 * Math.sin(time * 1.7 + i * 0.8) * lume;
      const grow = 0.96 + 0.34 * lume;
      s.scale.set(base.x * grow * pulse, base.y * grow * pulse, 1);
    });

    // Lens view: only exists while the crystal is assembled and the date side is facing the lens.
    // The extra narrow-FOV pass is reserved for the date, lume and final chapters;
    // the optics are still present in every other shot, just without an RT pass.
    crystalBuild.lensView.visible =
      (x >= 0.104 && x < 0.196) || (x >= 0.591 && x < 0.716) || x > 0.95;
    crystalBuild.lensMesh.visible = true;

    // The calibre is enclosed by the dial/caseback in every non-engineering shot;
    // culling the entire movement there avoids drawing ~300k hidden triangles.
    movementAssembly.visible = x >= 0.36 && x < 0.59;
    // Occluded back-of-watch hardware and the screw-down tube are culled when
    // the dial side is facing the camera; they appear only when relevant.
    caseback.visible = x >= 0.47 && x < 0.59;
    caseGasket.visible = x >= 0.47 && x < 0.59;
    crownBuild.tube.visible = x >= 0.18 && x < 0.3;
    crownBuild.seals.visible = x >= 0.18 && x < 0.3;

    // Water shader uniforms.
    uniforms.uTime.value = time;
    uniforms.uWaterMix.value = env.waterMix;
    uniforms.uCaustic.value = env.caustic;
    uniforms.uDialBoost.value = 1.0;
    uniforms.uWaterFog.value.set(x < 0.87 ? 0x0b4770 : 0x07518a).lerp(new THREE.Color(0x031b2c), smoothstep(0.87, 1, x) * 0.85);
  };

  /* ---------------- stats ---------------- */
  const byAssembly: Record<string, number> = {};
  const byAssemblyMeshes: Record<string, number> = {};
  for (const [name, obj] of Object.entries({
    case: caseAssembly,
    bezel: bezelAssembly,
    crystal: crystalAssembly,
    dial: dialBuild.dialAssembly,
    hands: handsBuild.group,
    date: dateAssembly,
    movement: movementAssembly,
    crown: crownAssembly,
    bracelet: braceletAssembly,
  })) {
    const counts = countAssembly(obj);
    byAssembly[name] = counts.triangles;
    byAssemblyMeshes[name] = counts.meshes;
  }
  const total = countAssembly(root);
  const stats = {
    meshes: total.meshes,
    triangles: total.triangles,
    drawCallsEstimate: total.meshes,
    byAssembly,
    byAssemblyMeshes,
  };

  // Deterministic instance world matrices for static anchors are walked each
  // frame after transforms; projection is handled by the Scene observer.
  const projectAnchors = (camera: THREE.Camera, width: number, height: number, p: number) => {
    const out: ProjectedAnchor[] = [];
    const x = clamp01(p);
    for (const a of anchors) {
      const [start, end] = a.appear;
      const fadeIn = smoothstep(start, start + 0.008, x);
      const fadeOut = 1 - smoothstep(end - 0.007, end + 0.002, x);
      const alpha = clamp01(Math.min(fadeIn, fadeOut));
      a.object.getWorldPosition(tmpVec);
      tmpVec.project(camera);
      const sx = (tmpVec.x * 0.5 + 0.5) * width;
      const sy = (-tmpVec.y * 0.5 + 0.5) * height;
      const visible = alpha > 0.005 && tmpVec.z < 1 && tmpVec.z > -1 && Number.isFinite(sx) && Number.isFinite(sy);
      out.push({
        id: a.id,
        x: sx,
        y: sy,
        visible,
        alpha,
        side: a.side,
        label: a.label,
        note: a.note,
        kind: a.kind,
        bearing: tmpVec.z,
      });
    }
    projectionState.width = width;
    projectionState.height = height;
    projectionState.anchors = out;
    projectionState.cameraProgress = x;
  };

  const dispose = () => {
    root.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) m.geometry?.dispose();
    });
    materials.all.forEach((m) => m.dispose());
  };

  return {
    root,
    materials,
    uniforms,
    nodes: {
      caseAssembly,
      case: caseGroup,
      lugs,
      crownGuards,
      caseback,
      caseGasket,
      bezelAssembly,
      bezelCarrier,
      bezelInsert,
      bezelGraduations,
      pip,
      crystalAssembly,
      crystal: crystalBuild.crystalMesh,
      cyclops: crystalBuild.lensMesh,
      lensView: crystalBuild.lensView,
      lensViewMaterial: crystalBuild.lensViewMaterial,
      dialAssembly: dialBuild.dialAssembly,
      dial: dialBuild.dialMesh,
      hourMarkers: dialBuild.markers,
      lumeInserts: dialBuild.lumeGroup,
      handsAssembly: handsBuild.group,
      hourHand: handsBuild.hour,
      minuteHand: handsBuild.minute,
      secondsHand: handsBuild.seconds,
      dateAssembly,
      dateDisc: dateWheel.rotating,
      movementAssembly,
      crownAssembly,
      crown,
      tube: crownBuild.tube,
      seals: crownBuild.seals,
      braceletAssembly,
      braceletCore: bracelet.group,
    },
    movement,
    bracelet,
    anchors,
    glowSprites,
    glowMaterial,
    stats,
    explodeGroups,
    update,
    dispose,
  };
}

export { addChildAnchor, countAssembly };
export type { ProjectedAnchor };

// Re-export internal projection hook to keep the Scene observer independent.
export function projectWatchAnchors(
  build: Pick<WatchBuild, 'anchors'>,
  camera: THREE.Camera,
  width: number,
  height: number,
  p: number,
) {
  const { anchors } = build;
  const out: ProjectedAnchor[] = [];
  const x = clamp01(p);
  const v = new THREE.Vector3();
  for (const a of anchors) {
    const [start, end] = a.appear;
    const fadeIn = smoothstep(start, start + 0.008, x);
    const fadeOut = 1 - smoothstep(end - 0.007, end + 0.002, x);
    const alpha = clamp01(Math.min(fadeIn, fadeOut));
    a.object.getWorldPosition(v);
    v.project(camera);
    const sx = (v.x * 0.5 + 0.5) * width;
    const sy = (-v.y * 0.5 + 0.5) * height;
    const visible = alpha > 0.005 && v.z < 1 && v.z > -1 && Number.isFinite(sx) && Number.isFinite(sy);
    out.push({
      id: a.id,
      x: sx,
      y: sy,
      visible,
      alpha,
      side: a.side,
      label: a.label,
      note: a.note,
      kind: a.kind,
      bearing: v.z,
    });
  }
  projectionState.width = width;
  projectionState.height = height;
  projectionState.anchors = out;
  projectionState.cameraProgress = x;
  return out;
}
