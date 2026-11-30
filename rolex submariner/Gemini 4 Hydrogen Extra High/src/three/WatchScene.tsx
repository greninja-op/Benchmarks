import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { EffectComposer, Bloom } from '@react-three/postprocessing';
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
  onHudTick: (ev: TimelineEvaluation, anchors: ProjectedAnchor[]) => void;
}

export const WatchScene: React.FC<WatchSceneProps> = ({
  controlRef,
  timelineOutRef,
  anchorsOutRef,
  invalidateRef,
  onHudTick,
}) => {
  const { camera, size, gl, invalidate } = useThree();
  const elapsedClockRef = useRef<number>(0);
  const waterClockRef = useRef<number>(0);
  const watchHolderRef = useRef<THREE.Group>(null);
  const [bloomActive, setBloomActive] = useState(false);
  const bloomActiveRef = useRef(false);
  const bloomIntensityRef = useRef(0);
  const lastHudSyncRef = useRef<number>(0);

  useEffect(() => {
    gl.toneMapping = THREE.ACESFilmicToneMapping;
    gl.toneMappingExposure = 1.04;
    (gl as THREE.WebGLRenderer & { transmissionResolutionScale?: number }).transmissionResolutionScale =
      size.width < 1200 ? 0.65 : 1.0;
  }, [gl, size.width]);

  useEffect(() => {
    invalidateRef.current = invalidate;
    return () => {
      invalidateRef.current = null;
    };
  }, [invalidate, invalidateRef]);

  useFrame((_, delta) => {
    const ctrl = controlRef.current;
    const clampedDelta = Math.min(delta, 0.05);

    if (ctrl.deterministicClock !== null) {
      elapsedClockRef.current = ctrl.deterministicClock;
      waterClockRef.current = ctrl.freezeWater ? 0 : ctrl.deterministicClock;
    } else {
      if (!ctrl.ambientPaused) {
        elapsedClockRef.current += clampedDelta;
      }
      if (!ctrl.freezeWater && !ctrl.ambientPaused) {
        waterClockRef.current += clampedDelta;
      }
    }

    const aspect = size.width / Math.max(1, size.height);
    const ev = evaluateTimeline(
      ctrl.progress,
      elapsedClockRef.current,
      ctrl.entranceProgress,
      aspect
    );
    timelineOutRef.current = ev;

    if (watchHolderRef.current) {
      watchHolderRef.current.visible = !ctrl.hideWatchForPlate;
    }

    const persp = camera as THREE.PerspectiveCamera;
    persp.position.set(ev.cameraPosition[0], ev.cameraPosition[1], ev.cameraPosition[2]);
    persp.lookAt(ev.cameraTarget[0], ev.cameraTarget[1], ev.cameraTarget[2]);
    if (Math.abs(persp.fov - ev.cameraFov) > 0.01) {
      persp.fov = ev.cameraFov;
      persp.updateProjectionMatrix();
    }

    bloomIntensityRef.current = ev.bloomIntensity;
    const shouldBloom = ctrl.qualityTier === 'high' && ev.bloomIntensity > 0.015;
    if (shouldBloom !== bloomActiveRef.current) {
      bloomActiveRef.current = shouldBloom;
      setBloomActive(shouldBloom);
    }

    const now = performance.now();
    if (now - lastHudSyncRef.current > 24 || ctrl.deterministicClock !== null) {
      lastHudSyncRef.current = now;
      onHudTick(ev, ctrl.showAnnotations ? anchorsOutRef.current : []);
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
          elapsedClockRef={elapsedClockRef}
          anchorsOutRef={anchorsOutRef}
        />
      </group>

      <WaterSystem
        timelineRef={timelineOutRef}
        elapsedClockRef={waterClockRef}
      />

      {bloomActive && (
        <EffectComposer multisampling={0}>
          <Bloom
            luminanceThreshold={1.15}
            luminanceSmoothing={0.22}
            mipmapBlur
            intensity={timelineOutRef.current.bloomIntensity}
          />
        </EffectComposer>
      )}
    </>
  );
};
