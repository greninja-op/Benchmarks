import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Bloom, EffectComposer } from '@react-three/postprocessing';
import * as THREE from 'three';
import {
  BLOOM_THRESHOLD,
  CALLOUT_SPECS,
  CLEAN_PLATE_CONFIGS,
  FRONT_LAYER_NODES,
  REAR_LAYER_NODES,
  SAPPHIRE_IOR,
  WATER_IOR,
  WATER_LEVEL_Y,
} from '../timeline/constants';
import { evaluateTimeline } from '../timeline/evaluate';
import { clamp01, invLerp, smoothstep } from '../timeline/math';
import {
  REQUIRED_NODE_NAMES,
  type CleanPlateName,
  type NodeTransformReport,
  type ProjectedBoundsReport,
  type QualityPreset,
  type RequiredNodeName,
  type SubmarinerDebugState,
  type TimelineState,
  type Vec3Tuple,
} from '../types/watch';
import { StudioEnvironment } from '../shaders/studioEnv';
import { WaterSystem } from '../shaders/waterSystem';
import { loadWatchAsset, type LoadedWatchAsset } from '../watch/loader';

export interface ProjectedCalloutPoint {
  id: string;
  x: number;
  y: number;
  visible: boolean;
}

export interface SceneCallbacks {
  onTimelineChange: (state: TimelineState) => void;
  onCalloutProjections: (points: ProjectedCalloutPoint[]) => void;
  onQualityChange: (preset: QualityPreset) => void;
  onCleanPlateChange: (plate: CleanPlateName | null) => void;
}

export interface SubmarinerSceneProps {
  progressRef: React.MutableRefObject<number>;
  quality: QualityPreset;
  cleanPlate: CleanPlateName | null;
  callbacks: SceneCallbacks;
  onSeekScrollSync?: (p: number) => void;
  onLoadProgress?: (fraction: number, label: string) => void;
  onLoadComplete?: (isGlb: boolean) => void;
}

const CLEAN_PLATE_ALIASES: Record<string, CleanPlateName> = {
  white_studio: 'white_studio',
  white: 'white_studio',
  studio: 'white_studio',
  dry_navy: 'dry_navy',
  navy: 'dry_navy',
  blue: 'dry_navy',
  black_lume: 'black_lume',
  black: 'black_lume',
  lume: 'black_lume',
  split_air_water: 'split_air_water',
  split: 'split_air_water',
  air_water: 'split_air_water',
  underwater_depth: 'underwater_depth',
  underwater: 'underwater_depth',
  depth: 'underwater_depth',
};

const _tmpVec = new THREE.Vector3();
const _tmpQuat = new THREE.Quaternion();
const _tmpEuler = new THREE.Euler();
const _tmpScale = new THREE.Vector3();
const _tmpBox = new THREE.Box3();
const _zAxis = new THREE.Vector3(0, 0, 1);
const _xAxis = new THREE.Vector3(1, 0, 0);

const _cornerVecs = Array.from({ length: 8 }, () => new THREE.Vector3());

function applyWatchState(
  asset: LoadedWatchAsset,
  state: TimelineState,
  visible: boolean,
) {
  const {
    root,
    nodes,
    parentNames,
    basePositions,
    baseQuaternions,
    explodedOffsets,
    subNodes,
  } = asset;
  root.visible = visible;
  root.position.set(...state.watchPose.position);
  root.quaternion.set(...state.watchPose.quaternion);
  root.scale.setScalar(state.watchPose.scale);

  // Reset every required node to exact assembled base transform first (guaranteed zero gaps!)
  for (const name of REQUIRED_NODE_NAMES) {
    if (name === 'watchRoot') continue;
    const obj = nodes[name];
    obj.position.copy(basePositions[name]);
    obj.quaternion.copy(baseQuaternions[name]);
  }
  // Reset articulated sub-nodes cleanly
  if (subNodes.crystalGasket && subNodes.crystalGasketBasePos) {
    subNodes.crystalGasket.position.copy(subNodes.crystalGasketBasePos);
  }
  if (subNodes.centerWheel && subNodes.centerWheelBaseQuat) {
    subNodes.centerWheel.quaternion.copy(subNodes.centerWheelBaseQuat);
  }
  if (subNodes.thirdWheel && subNodes.thirdWheelBaseQuat) {
    subNodes.thirdWheel.quaternion.copy(subNodes.thirdWheelBaseQuat);
  }
  if (subNodes.fourthWheel && subNodes.fourthWheelBaseQuat) {
    subNodes.fourthWheel.quaternion.copy(subNodes.fourthWheelBaseQuat);
  }
  if (subNodes.escapeWheel && subNodes.escapeWheelBaseQuat) {
    subNodes.escapeWheel.quaternion.copy(subNodes.escapeWheelBaseQuat);
  }
  if (subNodes.palletFork && subNodes.palletForkBaseQuat) {
    subNodes.palletFork.quaternion.copy(subNodes.palletForkBaseQuat);
  }

  const m = state.mechanical;

  // Compute effective world-space explosion offset per required node (parent-aware so
  // nested children like bezelInsert/pip inside bezelCarrier do NOT double-translate!).
  const targetOffsets = new Map<RequiredNodeName, THREE.Vector3>();

  if (m.frontExplosion > 0) {
    for (const layer of FRONT_LAYER_NODES) {
      const f = smoothstep(layer.start, layer.end, m.frontExplosion);
      if (f > 0) {
        targetOffsets.set(
          layer.node,
          explodedOffsets[layer.node].clone().multiplyScalar(f),
        );
      }
    }
  }
  if (m.rearExplosion > 0) {
    for (const layer of REAR_LAYER_NODES) {
      // Calendar moves forward (+Z) with frontExplosion when present in manifest as +Z layer.
      if (layer.node === 'calendar' && explodedOffsets.calendar.z > 0) continue;
      const f = smoothstep(layer.start, layer.end, m.rearExplosion);
      if (f > 0) {
        targetOffsets.set(
          layer.node,
          explodedOffsets[layer.node].clone().multiplyScalar(f),
        );
      }
    }
  }
  // Ensure +Z calendar separates cleanly during front explosion
  if (m.frontExplosion > 0 && explodedOffsets.calendar.z > 0) {
    const f = smoothstep(0.46, 0.96, m.frontExplosion);
    if (f > 0) {
      targetOffsets.set('calendar', explodedOffsets.calendar.clone().multiplyScalar(f));
    }
  }
  if (m.crownExplosion > 0) {
    for (const cn of ['tube', 'seals', 'stem', 'crown'] as const) {
      targetOffsets.set(cn, explodedOffsets[cn].clone().multiplyScalar(m.crownExplosion));
    }
  }

  for (const [name, worldOff] of targetOffsets) {
    const pName = parentNames[name];
    if (pName && targetOffsets.has(pName)) {
      const pOff = targetOffsets.get(pName)!;
      nodes[name].position.x += worldOff.x - pOff.x;
      nodes[name].position.y += worldOff.y - pOff.y;
      nodes[name].position.z += worldOff.z - pOff.z;
    } else if (pName) {
      nodes[name].position.add(worldOff);
    } else {
      nodes[name].position.add(worldOff);
    }
  }

  // If Pass-4 GLB provides seals_crystalGasket inside seals, translate it along dial +Z
  // right behind crystal (exact manifest.children.seals_crystalGasket offset, canceling seals +X!)
  if (subNodes.crystalGasket) {
    const sealsShift = targetOffsets.get('seals');
    if (sealsShift) {
      subNodes.crystalGasket.position.x -= sealsShift.x;
      subNodes.crystalGasket.position.y -= sealsShift.y;
      subNodes.crystalGasket.position.z -= sealsShift.z;
    }
    const cryFactor =
      m.frontExplosion > 0 ? smoothstep(0.0, 0.38, m.frontExplosion) : 0;
    if (cryFactor > 0) {
      subNodes.crystalGasket.position.addScaledVector(
        subNodes.crystalGasketExplodedOffset,
        cryFactor,
      );
    }
  }

  // 4. Mechanical rotations & crown helical motion (strictly deterministic!)
  // Dial is FIXED — never rotates!
  nodes.dial.quaternion.copy(baseQuaternions.dial);

  // Date disc discrete rotation behind dial
  _tmpQuat.setFromAxisAngle(_zAxis, m.dateDiscAngleRad);
  nodes.dateDisc.quaternion.multiply(_tmpQuat);

  // Unidirectional CCW bezel rotation (avoid double-rotating children of bezelCarrier!)
  _tmpQuat.setFromAxisAngle(_zAxis, m.bezelAngleRad);
  nodes.bezelCarrier.quaternion.multiply(_tmpQuat);
  if (parentNames.bezelInsert !== 'bezelCarrier') {
    nodes.bezelInsert.quaternion.multiply(_tmpQuat);
  }
  if (parentNames.pip !== 'bezelCarrier') {
    nodes.pip.quaternion.multiply(_tmpQuat);
  }

  // Hands (strictly 12:1 linked hour/minute, hacking seconds halted at p=0.23..0.28!)
  _tmpQuat.setFromAxisAngle(_zAxis, m.hourHandAngleRad);
  nodes.hourHand.quaternion.multiply(_tmpQuat);

  _tmpQuat.setFromAxisAngle(_zAxis, m.minuteHandAngleRad);
  nodes.minuteHand.quaternion.multiply(_tmpQuat);

  _tmpQuat.setFromAxisAngle(_zAxis, m.secondsHandAngleRad);
  nodes.secondsHand.quaternion.multiply(_tmpQuat);

  // Triplock crown helical pull & spin along +X
  nodes.crown.position.x += m.crownPullMeters;
  nodes.stem.position.x += m.stemPullMeters;
  if (Math.abs(m.crownSpinRad) > 1e-6) {
    if (asset.isGlbLoaded) {
      // Real GLB crown origin is already centered on its exact +X axis!
      _tmpQuat.setFromAxisAngle(_xAxis, m.crownSpinRad);
      nodes.crown.quaternion.multiply(_tmpQuat);
    } else {
      const pivotY = nodes.crown.position.y;
      const pivotZ = -0.0012;
      nodes.crown.position.y -= pivotY;
      nodes.crown.position.z -= pivotZ;
      _tmpQuat.setFromAxisAngle(_xAxis, m.crownSpinRad);
      nodes.crown.quaternion.multiply(_tmpQuat);
      nodes.crown.position.y += pivotY;
      nodes.crown.position.z += pivotZ;
    }
  }

  // Illustrative Calibre 3235 movement kinematics (centered on local node/sub-node origins!)
  _tmpQuat.setFromAxisAngle(_zAxis, m.barrelAngleRad);
  nodes.barrel.quaternion.multiply(_tmpQuat);

  if (subNodes.centerWheel || subNodes.thirdWheel || subNodes.fourthWheel) {
    // Rotate individual real-GLB wheels on their own axes (keylessWorks stays stationary!)
    if (subNodes.centerWheel) {
      _tmpQuat.setFromAxisAngle(_zAxis, m.gearTrainAngleRad);
      subNodes.centerWheel.quaternion.multiply(_tmpQuat);
    }
    if (subNodes.thirdWheel) {
      _tmpQuat.setFromAxisAngle(_zAxis, -m.gearTrainAngleRad * 1.15);
      subNodes.thirdWheel.quaternion.multiply(_tmpQuat);
    }
    if (subNodes.fourthWheel) {
      _tmpQuat.setFromAxisAngle(_zAxis, m.gearTrainAngleRad * 1.38);
      subNodes.fourthWheel.quaternion.multiply(_tmpQuat);
    }
  } else {
    _tmpQuat.setFromAxisAngle(_zAxis, m.gearTrainAngleRad);
    nodes.gearTrain.quaternion.multiply(_tmpQuat);
  }

  if (subNodes.escapeWheel) {
    _tmpQuat.setFromAxisAngle(_zAxis, m.escapementAngleRad);
    subNodes.escapeWheel.quaternion.multiply(_tmpQuat);
    if (subNodes.palletFork) {
      _tmpQuat.setFromAxisAngle(_zAxis, Math.sin(m.balanceAngleRad * 2.0) * 0.14);
      subNodes.palletFork.quaternion.multiply(_tmpQuat);
    }
  } else {
    _tmpQuat.setFromAxisAngle(_zAxis, m.escapementAngleRad);
    nodes.escapement.quaternion.multiply(_tmpQuat);
  }

  _tmpQuat.setFromAxisAngle(_zAxis, m.balanceAngleRad);
  nodes.balance.quaternion.multiply(_tmpQuat);
  _tmpQuat.setFromAxisAngle(_zAxis, m.rotorAngleRad);
  nodes.rotor.quaternion.multiply(_tmpQuat);

  // 5. Selective Chromalight lume HDR emission (STRICTLY mat_lume only!)
  const hdrEmissive = m.lumeIntensity * 2.65;
  for (const lmat of asset.lumeMaterials) {
    lmat.emissiveIntensity = hdrEmissive;
  }

  // 6. Sync real-time 2.44x optical Cyclops shader uniforms to live dateDisc angle & lighting
  if (asset.cyclopsShaderMaterial) {
    const cu = asset.cyclopsShaderMaterial.uniforms;
    cu.uDateAngleRad.value = m.dateDiscAngleRad;
    // Scale unlit white date card down cleanly in black lume so it stays dark & unlit!
    cu.uLightDim.value = Math.max(
      0.16,
      Math.min(1.08, state.environment.envIntensity * 0.92),
    );
    // Switch to clear convex sapphire glass when separated off crystal during explosion!
    cu.uDetached.value = smoothstep(0.02, 0.14, m.frontExplosion);
  }

  root.updateMatrixWorld(true);
}

function computeProjectedBounds(
  root: THREE.Object3D,
  camera: THREE.PerspectiveCamera,
  width: number,
  height: number,
): ProjectedBoundsReport {
  _tmpBox.setFromObject(root);
  if (_tmpBox.isEmpty()) {
    return {
      minX: 0,
      maxX: 0,
      minY: 0,
      maxY: 0,
      widthFrac: 0,
      heightFrac: 0,
      clipped: false,
      clippedEdges: [],
      viewportWidth: width,
      viewportHeight: height,
    };
  }
  const { min, max } = _tmpBox;
  _cornerVecs[0].set(min.x, min.y, min.z);
  _cornerVecs[1].set(min.x, min.y, max.z);
  _cornerVecs[2].set(min.x, max.y, min.z);
  _cornerVecs[3].set(min.x, max.y, max.z);
  _cornerVecs[4].set(max.x, min.y, min.z);
  _cornerVecs[5].set(max.x, min.y, max.z);
  _cornerVecs[6].set(max.x, max.y, min.z);
  _cornerVecs[7].set(max.x, max.y, max.z);

  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const c of _cornerVecs) {
    c.project(camera);
    const sx = (c.x * 0.5 + 0.5) * width;
    const sy = (-c.y * 0.5 + 0.5) * height;
    if (sx < minX) minX = sx;
    if (sx > maxX) maxX = sx;
    if (sy < minY) minY = sy;
    if (sy > maxY) maxY = sy;
  }

  const clippedEdges: Array<'left' | 'right' | 'top' | 'bottom'> = [];
  if (minX < 0) clippedEdges.push('left');
  if (maxX > width) clippedEdges.push('right');
  if (minY < 0) clippedEdges.push('top');
  if (maxY > height) clippedEdges.push('bottom');

  return {
    minX: Math.round(minX * 10) / 10,
    maxX: Math.round(maxX * 10) / 10,
    minY: Math.round(minY * 10) / 10,
    maxY: Math.round(maxY * 10) / 10,
    widthFrac: Math.round(((maxX - minX) / Math.max(1, width)) * 1000) / 1000,
    heightFrac: Math.round(((maxY - minY) / Math.max(1, height)) * 1000) / 1000,
    clipped: clippedEdges.length > 0,
    clippedEdges,
    viewportWidth: width,
    viewportHeight: height,
  };
}

interface InnerSceneProps extends SubmarinerSceneProps {
  asset: LoadedWatchAsset;
}

const SceneContent: React.FC<InnerSceneProps> = ({
  asset,
  progressRef,
  quality,
  cleanPlate,
  callbacks,
  onSeekScrollSync,
}) => {
  const { camera, gl, scene, size } = useThree();
  const perspCam = camera as THREE.PerspectiveCamera;

  const ambientTimeRef = useRef(0);
  const frozenClockRef = useRef(false);
  const forceLumeRef = useRef<number | null>(null);
  const cleanPlateRef = useRef<CleanPlateName | null>(cleanPlate);
  const watchVisibleRef = useRef(true);
  const qualityRef = useRef<QualityPreset>(quality);
  const camOverrideRef = useRef<{
    pos: Vec3Tuple;
    target: Vec3Tuple | null;
    fov: number | null;
  } | null>(null);

  const lastFpsRef = useRef(60);
  const frameAccumRef = useRef(0);
  const frameCountRef = useRef(0);
  const lastUiNotifyP = useRef(-1);
  const lastUiNotifyTime = useRef(-1);

  const [renderEnv, setRenderEnv] = useState(() => evaluateTimeline(0, 0));

  useEffect(() => {
    cleanPlateRef.current = cleanPlate;
  }, [cleanPlate]);

  useEffect(() => {
    qualityRef.current = quality;
  }, [quality]);

  // Attach Watch root once and dispose cleanly on unmount
  useEffect(() => {
    scene.add(asset.root);
    return () => {
      scene.remove(asset.root);
    };
  }, [scene, asset]);

  const computeEffectiveState = useCallback(
    (pVal: number, clockVal: number): TimelineState => {
      const plate = cleanPlateRef.current;
      if (plate) {
        const cfg = CLEAN_PLATE_CONFIGS[plate];
        const base = evaluateTimeline(cfg.pEquivalent, clockVal, {
          forceLume: forceLumeRef.current,
        });
        return {
          ...base,
          environment: {
            ...base.environment,
            bgTop: cfg.bgTop,
            bgBottom: cfg.bgBottom,
            fogColor: cfg.fogColor,
            fogDensity: cfg.fogDensity,
            waterVisible: cfg.waterVisible,
            waterCausticsIntensity: cfg.waterCausticsIntensity,
            lightShaftIntensity: cfg.lightShaftIntensity,
            dryHeroLightPattern: 0,
            splashIntensity: 0,
            rippleProgress: 0,
            bloomIntensity: 0,
          },
          mechanical: {
            ...base.mechanical,
            bubbleDensity: 0,
          },
          calloutMode: 'none',
          calloutReveal: 0,
        };
      }
      return evaluateTimeline(pVal, clockVal, {
        forceLume: forceLumeRef.current,
      });
    },
    [],
  );

  const applyCamera = useCallback(
    (state: TimelineState) => {
      const ov = camOverrideRef.current;
      if (ov) {
        perspCam.position.set(...ov.pos);
        if (ov.fov != null) perspCam.fov = ov.fov;
        const tgt = ov.target ?? state.camera.target;
        perspCam.lookAt(tgt[0], tgt[1], tgt[2]);
        perspCam.updateProjectionMatrix();
        perspCam.updateMatrixWorld(true);
        return;
      }

      const [px, py, pz] = state.camera.position;
      const [tx, ty, tz] = state.camera.target;
      // Aspect-aware responsive pullback so mobile 9:16 portrait fits full closed bracelet cleanly!
      const aspect = size.width / Math.max(1, size.height);
      let pullMultiplier = 1.0;
      if (aspect < 1.15) {
        const narrowFactor = invLerp(1.15, 0.5625, aspect);
        // Stronger pullback on horizontal/wide shots (explosion, pre-dive, dive, finale)
        const widePhase = state.p >= 0.34 ? 1.0 : state.p >= 0.1 ? 0.55 : 0.72;
        pullMultiplier = 1.0 + narrowFactor * 1.48 * widePhase;
      }

      const dx = (px - tx) * pullMultiplier;
      const dy = (py - ty) * pullMultiplier;
      const dz = (pz - tz) * pullMultiplier;

      perspCam.position.set(tx + dx, ty + dy, tz + dz);
      perspCam.fov = state.camera.fov;
      perspCam.near = 0.004;
      perspCam.far = 6.0;
      perspCam.lookAt(tx, ty, tz);
      perspCam.updateProjectionMatrix();
      perspCam.updateMatrixWorld(true);
    },
    [perspCam, size.width, size.height],
  );

  const syncProjections = useCallback(
    (state: TimelineState) => {
      if (state.calloutMode === 'none' || cleanPlateRef.current || !watchVisibleRef.current) {
        callbacks.onCalloutProjections([]);
        return;
      }
      const pts: ProjectedCalloutPoint[] = CALLOUT_SPECS.filter(
        (s) => s.group === state.calloutMode,
      ).map((spec) => {
        const nodeObj = asset.nodes[spec.node];
        _tmpVec.set(...spec.anchorOffset);
        nodeObj.localToWorld(_tmpVec);
        _tmpVec.project(perspCam);
        const visible =
          _tmpVec.z >= -1 &&
          _tmpVec.z <= 1 &&
          _tmpVec.x >= -1.1 &&
          _tmpVec.x <= 1.1 &&
          _tmpVec.y >= -1.1 &&
          _tmpVec.y <= 1.1;
        return {
          id: spec.id,
          x: (_tmpVec.x * 0.5 + 0.5) * size.width,
          y: (-_tmpVec.y * 0.5 + 0.5) * size.height,
          visible,
        };
      });
      callbacks.onCalloutProjections(pts);
    },
    [asset, callbacks, perspCam, size.width, size.height],
  );

  const forceImmediateRender = useCallback(
    (pVal: number) => {
      const state = computeEffectiveState(pVal, ambientTimeRef.current);
      const visible = cleanPlateRef.current ? false : watchVisibleRef.current;
      applyWatchState(asset, state, visible);
      applyCamera(state);
      // Update Cyclops subtle optical parallax from active camera direction
      if (asset.cyclopsShaderMaterial) {
        _tmpVec.set(0.00985, 0, 0.0068).applyMatrix4(asset.root.matrixWorld);
        const vx = perspCam.position.x - _tmpVec.x;
        const vy = perspCam.position.y - _tmpVec.y;
        const vz = Math.max(0.015, perspCam.position.z - _tmpVec.z);
        asset.cyclopsShaderMaterial.uniforms.uParallax.value.set(
          THREE.MathUtils.clamp((vx / vz) * -0.00028, -0.00022, 0.00022),
          THREE.MathUtils.clamp((vy / vz) * -0.00022, -0.00018, 0.00018),
        );
      }
      // Flush React state synchronously so WebKit commits DOM overlays + SVG callouts in exact same frame!
      try {
        flushSync(() => {
          syncProjections(state);
          setRenderEnv(state);
          callbacks.onTimelineChange(state);
        });
      } catch {
        syncProjections(state);
        setRenderEnv(state);
        callbacks.onTimelineChange(state);
      }
      gl.render(scene, perspCam);
      lastUiNotifyP.current = pVal;
      lastUiNotifyTime.current = ambientTimeRef.current;
    },
    [applyCamera, asset, callbacks, computeEffectiveState, gl, perspCam, scene, syncProjections],
  );

  // Register window.__SUBMARINER_DEBUG__ contract
  useEffect(() => {
    window.__SUBMARINER_DEBUG__ = {
      ready: true,
      seek: (rawP: number) => {
        const p = clamp01(rawP);
        progressRef.current = p;
        onSeekScrollSync?.(p);
        forceImmediateRender(p);
      },
      setClock: (seconds: number) => {
        ambientTimeRef.current = Math.max(0, Number(seconds) || 0);
        forceImmediateRender(progressRef.current);
      },
      freezeClock: (freeze: boolean) => {
        frozenClockRef.current = Boolean(freeze);
      },
      setForceLume: (value: number | null) => {
        forceLumeRef.current = value === null ? null : clamp01(value);
        forceImmediateRender(progressRef.current);
      },
      setCleanPlate: (envName: string | null) => {
        if (!envName) {
          cleanPlateRef.current = null;
          callbacks.onCleanPlateChange(null);
        } else {
          const normalized = CLEAN_PLATE_ALIASES[envName.toLowerCase().trim()] ?? null;
          cleanPlateRef.current = normalized;
          callbacks.onCleanPlateChange(normalized);
        }
        forceImmediateRender(progressRef.current);
      },
      setWatchVisible: (visible: boolean) => {
        watchVisibleRef.current = Boolean(visible);
        forceImmediateRender(progressRef.current);
      },
      setQuality: (preset: QualityPreset) => {
        qualityRef.current = preset;
        callbacks.onQualityChange(preset);
      },
      setCameraOverride: (pos, target = null, fov = null) => {
        if (!pos) {
          camOverrideRef.current = null;
        } else {
          camOverrideRef.current = { pos, target: target ?? null, fov: fov ?? null };
        }
        forceImmediateRender(progressRef.current);
      },
      getState: (): SubmarinerDebugState => {
        const st = computeEffectiveState(progressRef.current, ambientTimeRef.current);
        const nodesReport = {} as Record<RequiredNodeName, NodeTransformReport>;
        for (const name of REQUIRED_NODE_NAMES) {
          const obj = asset.nodes[name];
          obj.getWorldPosition(_tmpVec);
          obj.getWorldQuaternion(_tmpQuat);
          obj.getWorldScale(_tmpScale);
          _tmpEuler.setFromQuaternion(_tmpQuat, 'XYZ');
          nodesReport[name] = {
            localPosition: [
              obj.position.x,
              obj.position.y,
              obj.position.z,
            ],
            localQuaternion: [
              obj.quaternion.x,
              obj.quaternion.y,
              obj.quaternion.z,
              obj.quaternion.w,
            ],
            localScale: [obj.scale.x, obj.scale.y, obj.scale.z],
            worldPosition: [_tmpVec.x, _tmpVec.y, _tmpVec.z],
            worldQuaternion: [_tmpQuat.x, _tmpQuat.y, _tmpQuat.z, _tmpQuat.w],
            worldEulerDeg: [
              THREE.MathUtils.radToDeg(_tmpEuler.x),
              THREE.MathUtils.radToDeg(_tmpEuler.y),
              THREE.MathUtils.radToDeg(_tmpEuler.z),
            ],
          };
        }

        const bounds = computeProjectedBounds(
          asset.root,
          perspCam,
          size.width,
          size.height,
        );

        return {
          p: st.p,
          ambientTime: ambientTimeRef.current,
          frozenClock: frozenClockRef.current,
          phase: {
            index: st.phaseIndex,
            id: st.phaseId,
            name: st.phaseName,
            range: st.phaseRange,
          },
          mechanicalState: st.mechanical,
          camera: {
            pos: [perspCam.position.x, perspCam.position.y, perspCam.position.z],
            target: camOverrideRef.current?.target ?? st.camera.target,
            fov: perspCam.fov,
            matrix: Array.from(perspCam.matrixWorld.elements),
            overrideActive: camOverrideRef.current !== null,
          },
          nodes: nodesReport,
          projectedWatchBounds: bounds,
          lighting: st.environment,
          materials: {
            lumeEmissiveStrength: st.mechanical.lumeIntensity * 2.65,
            lumeColor: '#56CFFF',
            sapphireIor: SAPPHIRE_IOR,
            waterIor: WATER_IOR,
            bloomThreshold: BLOOM_THRESHOLD,
            bloomIntensity: st.environment.bloomIntensity,
          },
          cleanPlate: cleanPlateRef.current,
          watchVisible: cleanPlateRef.current ? false : watchVisibleRef.current,
          quality: qualityRef.current,
          isGlbLoaded: asset.isGlbLoaded,
          missingNodes: asset.missingNodes,
          fpsEstimate: lastFpsRef.current,
        };
      },
    };
    return () => {
      delete window.__SUBMARINER_DEBUG__;
    };
  }, [
    applyCamera,
    asset,
    callbacks,
    computeEffectiveState,
    forceImmediateRender,
    onSeekScrollSync,
    perspCam,
    progressRef,
    size.height,
    size.width,
  ]);

  // Frame loop: advances ambientTime (8 bps seconds & caustics!) cleanly
  useFrame((_state, delta) => {
    const dt = Math.min(delta, 0.1);
    if (!frozenClockRef.current) {
      ambientTimeRef.current += dt;
    }

    // Track smoothed FPS estimate
    frameAccumRef.current += dt;
    frameCountRef.current += 1;
    if (frameAccumRef.current >= 0.5) {
      lastFpsRef.current = Math.round(frameCountRef.current / frameAccumRef.current);
      frameAccumRef.current = 0;
      frameCountRef.current = 0;
    }

    const pNow = clamp01(progressRef.current);
    const st = computeEffectiveState(pNow, ambientTimeRef.current);
    const visible = cleanPlateRef.current ? false : watchVisibleRef.current;

    applyWatchState(asset, st, visible);
    applyCamera(st);
    syncProjections(st);

    // Throttle React state syncs to ~15 Hz or significant scroll deltas
    const timeSince = Math.abs(ambientTimeRef.current - lastUiNotifyTime.current);
    if (Math.abs(pNow - lastUiNotifyP.current) > 0.0005 || timeSince > 0.12) {
      lastUiNotifyP.current = pNow;
      lastUiNotifyTime.current = ambientTimeRef.current;
      setRenderEnv(st);
      callbacks.onTimelineChange(st);
    }
  });

  const env = renderEnv.environment;

  return (
    <>
      <StudioEnvironment
        envState={env}
        ambientTime={ambientTimeRef.current}
        isCleanPlateSplit={cleanPlate === 'split_air_water'}
        isCleanPlateUnderwater={cleanPlate === 'underwater_depth'}
        isCleanPlateBlack={cleanPlate === 'black_lume'}
      />

      {/* Physically balanced studio 3-point rig (strictly dims in Chromalight lume mode!) */}
      <directionalLight
        position={[0.22, 0.35, 0.28]}
        intensity={cleanPlate === 'black_lume' ? 0 : env.keyIntensity}
        color={env.mode === 'underwater_depth' ? '#B9E2FF' : '#FFFBF2'}
      />
      <directionalLight
        position={[-0.28, 0.16, 0.18]}
        intensity={cleanPlate === 'black_lume' ? 0 : env.fillIntensity}
        color="#CFE3F7"
      />
      <directionalLight
        position={[0.12, 0.18, -0.32]}
        intensity={cleanPlate === 'black_lume' ? 0 : env.rimIntensity}
        color={env.mode === 'dry_navy' ? '#E4F0FF' : '#D9EBFF'}
      />
      <ambientLight
        intensity={
          cleanPlate === 'black_lume'
            ? 0.01
            : env.mode === 'black_lume'
              ? 0.02 + (1 - renderEnv.mechanical.lumeIntensity) * 0.22
              : 0.34
        }
        color={env.mode === 'underwater_depth' ? '#6BB8ED' : '#EEF3F8'}
      />

      {/* Shared world-space horizontal Water System (IOR 1.333, NO tank edges!) */}
      <WaterSystem
        envState={env}
        mechState={renderEnv.mechanical}
        p={renderEnv.p}
        ambientTime={ambientTimeRef.current}
        quality={quality}
      />

      {/* Subtle underwater tint plane beneath waterline (strictly below WATER_LEVEL_Y!) */}
      {env.waterVisible && !cleanPlate && (
        <mesh
          position={[0, WATER_LEVEL_Y - 0.18, -0.02]}
          renderOrder={15}
        >
          <planeGeometry args={[1.4, 0.36]} />
          <meshBasicMaterial
            color="#0B4770"
            transparent
            opacity={renderEnv.p < 0.86 ? 0.18 : 0.08}
            depthWrite={false}
          />
        </mesh>
      )}

      {/* Selective Bloom strictly for Chromalight HDR lume inserts (threshold > 1.0!) */}
      {env.bloomIntensity > 0.005 && quality !== 'low' && (
        <EffectComposer multisampling={quality === 'ultra' ? 4 : 2}>
          <Bloom
            mipmapBlur
            luminanceThreshold={renderEnv.p >= 0.62 && renderEnv.p <= 0.72 ? 1.38 : BLOOM_THRESHOLD}
            intensity={env.bloomIntensity}
            radius={0.5}
          />
        </EffectComposer>
      )}
    </>
  );
};

export const SubmarinerScene: React.FC<SubmarinerSceneProps> = (props) => {
  const [asset, setAsset] = useState<LoadedWatchAsset | null>(null);
  const [contextLost, setContextLost] = useState(false);

  useEffect(() => {
    let active = true;
    let loaded: LoadedWatchAsset | null = null;
    loadWatchAsset(props.onLoadProgress).then((res) => {
      if (!active) {
        res.dispose();
        return;
      }
      loaded = res;
      setAsset(res);
      props.onLoadComplete?.(res.isGlbLoaded);
    });
    return () => {
      active = false;
      loaded?.dispose();
    };
  }, []);

  const dpr: [number, number] = useMemo(() => {
    switch (props.quality) {
      case 'low':
        return [1, 1];
      case 'balanced':
        return [1, 1.5];
      case 'high':
        return [1, 2];
      case 'ultra':
        return [1, 2.5];
    }
  }, [props.quality]);

  if (contextLost) {
    return (
      <div className="webgl-fallback">
        <div className="webgl-fallback-card">
          <p className="eyebrow">WEBGL CONTEXT INTERRUPTED</p>
          <h1>Graphics Context Lost</h1>
          <p>The browser temporarily paused the 3D renderer. Reload to restore the interactive film.</p>
        </div>
      </div>
    );
  }

  return (
    <Canvas
      dpr={dpr}
      camera={{ fov: 28, near: 0.004, far: 6, position: [0, 0.024, 0.072] }}
      gl={{
        antialias: true,
        powerPreference: 'high-performance',
        toneMapping: THREE.ACESFilmicToneMapping,
        toneMappingExposure: 1.0,
        preserveDrawingBuffer: true,
      }}
      onCreated={({ gl }) => {
        gl.domElement.addEventListener('webglcontextlost', (e) => {
          e.preventDefault();
          setContextLost(true);
        });
      }}
    >
      {asset && <SceneContent {...props} asset={asset} />}
    </Canvas>
  );
};
