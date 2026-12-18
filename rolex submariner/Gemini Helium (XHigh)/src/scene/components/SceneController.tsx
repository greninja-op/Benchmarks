import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { evaluateTimeline } from '../../timeline/masterTimeline';
import type { TimelineState } from '../../timeline/types';
import { ENGINEERING_ANNOTATIONS } from '../../timeline/annotations';
import type { WatchNodesMap } from './SubmarinerWatch';

export interface ProjectedLabel {
  id: string;
  name: string;
  detail: string;
  anchorX: number;
  anchorY: number;
  labelX: number;
  labelY: number;
  side: 'left' | 'right';
  opacity: number;
}

export interface QaBridgeApi {
  setProgress: (p: number, opts?: { entrance?: number }) => void;
  getProgress: () => number;
  setFrozenClock: (seconds: number | null) => void;
  setWatchVisible: (visible: boolean) => void;
  setAnnotationsEnabled: (enabled: boolean) => void;
  getState: () => {
    timeline: TimelineState;
    stats: {
      calls: number;
      triangles: number;
      geometries: number;
      textures: number;
    };
    viewport: { width: number; height: number };
    watchWorldBounds: {
      minX: number;
      maxX: number;
      minY: number;
      maxY: number;
    } | null;
  };
}

declare global {
  interface Window {
    __SUBMARINER_QA__?: QaBridgeApi;
  }
}

interface SceneControllerProps {
  targetProgressRef: React.MutableRefObject<number>;
  timelineRef: React.MutableRefObject<TimelineState>;
  clockRef: React.MutableRefObject<number>;
  nodesRef: React.MutableRefObject<WatchNodesMap>;
  onUiUpdate: (state: TimelineState, labels: ProjectedLabel[]) => void;
  forceStaticMode?: boolean;
  onReady?: () => void;
}

const _projVec = new THREE.Vector3();
const _box = new THREE.Box3();
const _corners = [
  new THREE.Vector3(),
  new THREE.Vector3(),
  new THREE.Vector3(),
  new THREE.Vector3(),
  new THREE.Vector3(),
  new THREE.Vector3(),
  new THREE.Vector3(),
  new THREE.Vector3(),
];

export function SceneController({
  targetProgressRef,
  timelineRef,
  clockRef,
  nodesRef,
  onUiUpdate,
  forceStaticMode = false,
  onReady,
}: SceneControllerProps) {
  const { camera, gl, size } = useThree();
  const smoothPRef = useRef(targetProgressRef.current);
  const entranceRef = useRef(forceStaticMode ? 1 : 0);
  const entranceDoneRef = useRef(forceStaticMode);
  const frozenClockRef = useRef<number | null>(null);
  const instantSeekRef = useRef(false);
  const manualEntranceRef = useRef<number | null>(null);
  const annotationsEnabledRef = useRef(true);
  const lastUiPushRef = useRef(0);
  const readyFiredRef = useRef(false);

  // Register deterministic QA/test inspection bridge (no visible HUD in production)
  useEffect(() => {
    window.__SUBMARINER_QA__ = {
      setProgress: (p: number, opts?: { entrance?: number }) => {
        const clamped = Math.max(0, Math.min(1, p));
        targetProgressRef.current = clamped;
        smoothPRef.current = clamped;
        instantSeekRef.current = true;
        if (typeof opts?.entrance === 'number') {
          manualEntranceRef.current = Math.max(0, Math.min(1, opts.entrance));
          entranceRef.current = manualEntranceRef.current;
          entranceDoneRef.current = true;
        } else {
          manualEntranceRef.current = null;
          // At exact p=0 keep entrance visible at settled unless explicitly set
          entranceRef.current = clamped === 0 ? 0 : 1;
          entranceDoneRef.current = true;
        }
        // Synchronously push timeline & camera immediately
        const clock = frozenClockRef.current ?? clockRef.current;
        const next = evaluateTimeline(clamped, {
          elapsedSeconds: clock,
          entranceProgress: entranceRef.current,
          aspect: size.width / Math.max(1, size.height),
          freezeAmbient: frozenClockRef.current !== null,
        });
        timelineRef.current = next;
        camera.position.set(
          next.cameraPosition[0],
          next.cameraPosition[1],
          next.cameraPosition[2]
        );
        camera.lookAt(next.cameraTarget[0], next.cameraTarget[1], next.cameraTarget[2]);
        if (camera instanceof THREE.PerspectiveCamera && Math.abs(camera.fov - next.cameraFov) > 0.01) {
          camera.fov = next.cameraFov;
          camera.updateProjectionMatrix();
        }
        onUiUpdate(next, []);
        lastUiPushRef.current = -1; // Force immediate label re-projection next frame
      },
      getProgress: () => smoothPRef.current,
      setFrozenClock: (seconds: number | null) => {
        frozenClockRef.current = seconds;
        if (seconds !== null) {
          clockRef.current = seconds;
        }
        lastUiPushRef.current = -1;
      },
      setWatchVisible: (visible: boolean) => {
        const root = nodesRef.current.watchRoot;
        if (root) root.visible = visible;
      },
      setAnnotationsEnabled: (enabled: boolean) => {
        annotationsEnabledRef.current = enabled;
        lastUiPushRef.current = -1;
      },
      getState: () => {
        const root = nodesRef.current.watchRoot;
        let bounds: { minX: number; maxX: number; minY: number; maxY: number } | null = null;
        if (root && root.visible) {
          _box.setFromObject(root);
          const { min, max } = _box;
          _corners[0].set(min.x, min.y, min.z);
          _corners[1].set(min.x, min.y, max.z);
          _corners[2].set(min.x, max.y, min.z);
          _corners[3].set(min.x, max.y, max.z);
          _corners[4].set(max.x, min.y, min.z);
          _corners[5].set(max.x, min.y, max.z);
          _corners[6].set(max.x, max.y, min.z);
          _corners[7].set(max.x, max.y, max.z);
          let minX = 2,
            maxX = -2,
            minY = 2,
            maxY = -2;
          for (const c of _corners) {
            c.project(camera);
            minX = Math.min(minX, c.x * 0.5 + 0.5);
            maxX = Math.max(maxX, c.x * 0.5 + 0.5);
            minY = Math.min(minY, -c.y * 0.5 + 0.5);
            maxY = Math.max(maxY, -c.y * 0.5 + 0.5);
          }
          bounds = {
            minX: Number(minX.toFixed(4)),
            maxX: Number(maxX.toFixed(4)),
            minY: Number(minY.toFixed(4)),
            maxY: Number(maxY.toFixed(4)),
          };
        }
        return {
          timeline: timelineRef.current,
          stats: {
            calls: gl.info.render.calls,
            triangles: gl.info.render.triangles,
            geometries: gl.info.memory.geometries,
            textures: gl.info.memory.textures,
          },
          viewport: { width: size.width, height: size.height },
          watchWorldBounds: bounds,
        };
      },
    };
    return () => {
      delete window.__SUBMARINER_QA__;
    };
  }, [camera, clockRef, gl, nodesRef, onUiUpdate, size.height, size.width, targetProgressRef, timelineRef]);

  useFrame((_, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);

    // 1. One-shot load-driven arrival entrance (1.4s ease-out cubic)
    if (!entranceDoneRef.current) {
      entranceRef.current = Math.min(1, entranceRef.current + dt / 1.4);
      if (entranceRef.current >= 1) {
        entranceDoneRef.current = true;
      }
    }
    const effectiveEntrance =
      manualEntranceRef.current !== null
        ? manualEntranceRef.current
        : entranceDoneRef.current && targetProgressRef.current > 0.001
        ? 1
        : 1 - Math.pow(1 - entranceRef.current, 3);

    // 2. Smooth inertial scrub tracking (0.4-0.7s luxury damping)
    if (instantSeekRef.current || forceStaticMode) {
      smoothPRef.current = targetProgressRef.current;
      instantSeekRef.current = false;
    } else {
      const lerpAlpha = 1 - Math.exp(-dt * 9.5);
      smoothPRef.current += (targetProgressRef.current - smoothPRef.current) * lerpAlpha;
      if (Math.abs(targetProgressRef.current - smoothPRef.current) < 0.0001) {
        smoothPRef.current = targetProgressRef.current;
      }
    }

    // 3. Ambient elapsed clock (halted if frozen via QA bridge or time-setting!)
    if (frozenClockRef.current !== null) {
      clockRef.current = frozenClockRef.current;
    } else if (!timelineRef.current.mechanical.secondsHalted) {
      clockRef.current += dt;
    }

    // 4. Evaluate deterministic timeline snapshot
    const aspect = size.width / Math.max(1, size.height);
    const next = evaluateTimeline(smoothPRef.current, {
      elapsedSeconds: clockRef.current,
      entranceProgress: effectiveEntrance,
      aspect,
      freezeAmbient: frozenClockRef.current !== null,
    });
    timelineRef.current = next;

    // 5. Update single persistent camera rig
    camera.position.set(
      next.cameraPosition[0],
      next.cameraPosition[1],
      next.cameraPosition[2]
    );
    camera.lookAt(next.cameraTarget[0], next.cameraTarget[1], next.cameraTarget[2]);
    if (camera instanceof THREE.PerspectiveCamera && Math.abs(camera.fov - next.cameraFov) > 0.01) {
      camera.fov = next.cameraFov;
      camera.updateProjectionMatrix();
    }

    // 6. Compute projected 3D engineering annotations & push throttled UI updates
    const now = performance.now();
    if (now - lastUiPushRef.current > 24 || lastUiPushRef.current < 0) {
      lastUiPushRef.current = now;
      const labels: ProjectedLabel[] = [];
      if (
        annotationsEnabledRef.current &&
        next.typography.annotationsView !== 'none' &&
        next.typography.annotationsOpacity > 0.01
      ) {
        const view = next.typography.annotationsView;
        const viewDefs = ENGINEERING_ANNOTATIONS.filter((a) => a.view === view);
        const leftItems = viewDefs.filter((a) => a.side === 'left');
        const rightItems = viewDefs.filter((a) => a.side === 'right');
        const isMobile = size.width < 768;

        const mapSide = (items: typeof viewDefs, side: 'left' | 'right') => {
          const count = items.length;
          const isPortrait = size.height > size.width;
          const topFrac = isPortrait ? 0.16 : 0.28;
          const botFrac = isPortrait ? 0.8 : 0.74;
          items.forEach((def) => {
            const node = nodesRef.current[def.nodeId];
            if (!node) return;
            _projVec.set(def.localAnchor[0], def.localAnchor[1], def.localAnchor[2]);
            node.updateWorldMatrix(true, false);
            _projVec.applyMatrix4(node.matrixWorld);
            _projVec.project(camera);

            const anchorX = (_projVec.x * 0.5 + 0.5) * size.width;
            const anchorY = (-_projVec.y * 0.5 + 0.5) * size.height;

            const laneFrac = count > 1 ? def.laneIndex / (count - 1) : 0.5;
            // On portrait screens, stack labels cleanly ABOVE and BELOW the watch silhouette
            // to guarantee zero collision with the exploded Oyster bracelet!
            let labelY = (topFrac + (botFrac - topFrac) * laneFrac) * size.height;
            if (isPortrait) {
              const bandTop = side === 'left' ? 0.17 : 0.67;
              const bandBot = side === 'left' ? 0.34 : 0.84;
              labelY = (bandTop + (bandBot - bandTop) * laneFrac) * size.height;
            }
            const padX = isMobile ? 16 : isPortrait ? 36 : Math.max(36, size.width * 0.042);
            const labelX =
              side === 'left'
                ? padX + (isMobile ? 110 : isPortrait ? 190 : 195)
                : size.width - padX - (isMobile ? 110 : isPortrait ? 190 : 195);

            const tStagger = Math.max(
              0,
              Math.min(1, (next.p - def.revealStart) / Math.max(0.001, def.revealEnd - def.revealStart))
            );
            const opacity = tStagger * tStagger * (3 - 2 * tStagger) * next.typography.annotationsOpacity;

            labels.push({
              id: def.id,
              name: def.name,
              detail: def.detail,
              anchorX,
              anchorY,
              labelX,
              labelY,
              side,
              opacity,
            });
          });
        };

        mapSide(leftItems, 'left');
        mapSide(rightItems, 'right');
      }

      onUiUpdate(next, labels);
    }

    if (!readyFiredRef.current) {
      readyFiredRef.current = true;
      onReady?.();
    }
  });

  return null;
}
