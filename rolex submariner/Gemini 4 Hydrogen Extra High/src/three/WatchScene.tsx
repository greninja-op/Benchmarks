import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { EffectComposer, Bloom, ToneMapping } from '@react-three/postprocessing';
import { ToneMappingMode } from 'postprocessing';
import { evaluateTimeline, TimelineEvaluation } from '../timeline/masterTimeline';
import { ProjectedAnchor, SubmarinerWatch } from './SubmarinerWatch';
import { StudioEnvironments } from './environment/StudioEnvironments';
import { WaterSystem } from './environment/WaterSystem';

export interface SceneControlState {
  progress: number;
  entranceProgress: number;
  ambientPaused: boolean;
  deterministicClock: number | null;
  freezeWater: boolean;
  hideWatchForPlate: boolean;
  showAnnotations: boolean;
  qualityTier: 'high' | 'medium';
}

interface WatchSceneProps {
  controlRef: React.MutableRefObject<SceneControlState>;
  timelineOutRef: React.MutableRefObject<TimelineEvaluation>;
  anchorsOutRef: React.MutableRefObject<ProjectedAnchor[]>;
  invalidateRef: React.MutableRefObject<(() => void) | null>;
  sceneOutRef?: React.MutableRefObject<THREE.Scene | null>;
  cameraOutRef?: React.MutableRefObject<THREE.Camera | null>;
  onHudTick: (ev: TimelineEvaluation, anchors: ProjectedAnchor[]) => void;
}

export const WatchScene: React.FC<WatchSceneProps> = ({
  controlRef,
  timelineOutRef,
  anchorsOutRef,
  invalidateRef,
  sceneOutRef,
  cameraOutRef,
  onHudTick,
}) => {
  const { camera, scene, size, gl, invalidate } = useThree();
  const timekeepingClockRef = useRef<number>(0);
  const waterClockRef = useRef<number>(0);
  const hideParticlesRef = useRef<boolean>(false);
  const watchHolderRef = useRef<THREE.Group>(null);
  const bloomRef = useRef<{ intensity: number } | null>(null);
  const lastHudSigRef = useRef<string>('');
  const lastHudSyncRef = useRef<number>(0);
  const lastTransScaleRef = useRef<number>(1.0);
  const framePerfRef = useRef<{ accumMs: number; count: number }>({ accumMs: 0, count: 0 });

  useEffect(() => {
    gl.toneMapping = THREE.ACESFilmicToneMapping;
    gl.toneMappingExposure = 1.04;
    (gl as THREE.WebGLRenderer & { transmissionResolutionScale?: number }).transmissionResolutionScale = 1.0;
  }, [gl]);

  useEffect(() => {
    invalidateRef.current = invalidate;
    if (sceneOutRef) sceneOutRef.current = scene;
    if (cameraOutRef) cameraOutRef.current = camera;
    return () => {
      invalidateRef.current = null;
      if (sceneOutRef) sceneOutRef.current = null;
      if (cameraOutRef) cameraOutRef.current = null;
    };
  }, [invalidate, invalidateRef, scene, camera, sceneOutRef, cameraOutRef]);

  useFrame((_, delta) => {
    const ctrl = controlRef.current;
    const clampedDelta = Math.min(delta, 0.05);
    const isTimeSetting = ctrl.progress >= 0.232 && ctrl.progress <= 0.268;

    if (ctrl.deterministicClock !== null) {
      timekeepingClockRef.current = ctrl.deterministicClock;
      waterClockRef.current = ctrl.freezeWater ? 0 : ctrl.deterministicClock;
    } else {
      if (!ctrl.ambientPaused && !isTimeSetting) {
        timekeepingClockRef.current += clampedDelta;
      }
      if (!ctrl.freezeWater && !ctrl.ambientPaused) {
        waterClockRef.current += clampedDelta;
      }
      // Adaptive quality watchdog on sustained ultra-slow hardware (> 75ms/frame average over 45 frames)
      if (ctrl.qualityTier === 'high' && delta > 0 && delta < 0.25) {
        framePerfRef.current.accumMs += delta * 1000;
        framePerfRef.current.count += 1;
        if (framePerfRef.current.count >= 45) {
          const avg = framePerfRef.current.accumMs / framePerfRef.current.count;
          framePerfRef.current.accumMs = 0;
          framePerfRef.current.count = 0;
          if (avg > 75) {
            ctrl.qualityTier = 'medium';
          }
        }
      }
    }

    const aspect = size.width / Math.max(1, size.height);
    const ev = evaluateTimeline(
      ctrl.progress,
      timekeepingClockRef.current,
      ctrl.entranceProgress,
      aspect,
      timekeepingClockRef.current
    );
    timelineOutRef.current = ev;

    // Keep native 1.0 transmission resolution across all assembled phases so dial, hands & date stay razor sharp
    // and avoid mid-scroll transmission target reallocations.
    const targetTransScale =
      ctrl.qualityTier === 'medium'
        ? 0.75
        : ev.explosionFactor > 0.25
          ? 0.75
          : 1.0;
    if (Math.abs(targetTransScale - lastTransScaleRef.current) > 0.02) {
      (gl as THREE.WebGLRenderer & { transmissionResolutionScale?: number }).transmissionResolutionScale =
        targetTransScale;
      lastTransScaleRef.current = targetTransScale;
    }

    if (watchHolderRef.current) {
      watchHolderRef.current.visible = !ctrl.hideWatchForPlate;
    }
    hideParticlesRef.current = ctrl.hideWatchForPlate;

    const persp = camera as THREE.PerspectiveCamera;
    persp.position.set(ev.cameraPosition[0], ev.cameraPosition[1], ev.cameraPosition[2]);
    persp.lookAt(ev.cameraTarget[0], ev.cameraTarget[1], ev.cameraTarget[2]);
    if (Math.abs(persp.fov - ev.cameraFov) > 0.01) {
      persp.fov = ev.cameraFov;
      persp.updateProjectionMatrix();
    }

    if (bloomRef.current) {
      bloomRef.current.intensity = ctrl.qualityTier === 'high' ? ev.bloomIntensity : 0;
    }

    const now = performance.now();
    const anchorSig =
      ctrl.showAnnotations && ev.annotationsOpacity > 0.02
        ? anchorsOutRef.current.map((a) => `${a.id}:${Math.round(a.x)},${Math.round(a.y)}`).join(';')
        : '';
    const hudSig = `${size.width}x${size.height}|${ev.phase}|${ev.bgTopColor}|${ev.bgBottomColor}|${Math.round(ev.heroTitleOpacity * 50)}|${Math.round(ev.chapterCardOpacity * 50)}|${Math.round(ev.depthRatingOpacity * 50)}|${Math.round(ev.finaleTitleOpacity * 50)}|${Math.round(ev.annotationsOpacity * 50)}|${ctrl.showAnnotations}|${ctrl.hideWatchForPlate}|${anchorSig}`;
    if (
      hudSig !== lastHudSigRef.current &&
      (now - lastHudSyncRef.current > 16 || ctrl.deterministicClock !== null)
    ) {
      lastHudSigRef.current = hudSig;
      lastHudSyncRef.current = now;
      onHudTick(ev, ctrl.showAnnotations && !ctrl.hideWatchForPlate ? anchorsOutRef.current : []);
    }
  });

  return (
    <>
      <StudioEnvironments
        timelineRef={timelineOutRef}
        elapsedClockRef={waterClockRef}
      />

      <group ref={watchHolderRef}>
        <SubmarinerWatch
          timelineRef={timelineOutRef}
          elapsedClockRef={waterClockRef}
          anchorsOutRef={anchorsOutRef}
        />
      </group>

      <WaterSystem
        timelineRef={timelineOutRef}
        elapsedClockRef={waterClockRef}
        hideParticlesRef={hideParticlesRef}
      />

      {/* Persistent MSAA EffectComposer pre-warmed at mount to prevent mid-scroll frame spikes */}
      <EffectComposer multisampling={2}>
        <Bloom
          ref={bloomRef as never}
          luminanceThreshold={0.58}
          luminanceSmoothing={0.26}
          mipmapBlur
          intensity={0}
        />
        <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
      </EffectComposer>
    </>
  );
};
