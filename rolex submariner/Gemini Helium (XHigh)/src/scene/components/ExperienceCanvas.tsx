import { Component, useEffect, useRef, useState, type ReactNode } from 'react';
import { Canvas } from '@react-three/fiber';
import * as THREE from 'three';
import { evaluateTimeline } from '../../timeline/masterTimeline';
import type { TimelineState } from '../../timeline/types';
import { SubmarinerWatch, type WatchNodesMap } from './SubmarinerWatch';
import { StudioEnvironment } from './StudioEnvironment';
import { EnvironmentBackdrop } from './EnvironmentBackdrop';
import { WaterSystem } from './WaterSystem';
import { PostEffects } from './PostEffects';
import { SceneController, type ProjectedLabel } from './SceneController';
import { WebGLFallback } from '../../ui/WebGLFallback';

interface ErrorBoundaryState {
  hasError: boolean;
}

class CanvasErrorBoundary extends Component<{ children: ReactNode }, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false };
  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) {
      return <WebGLFallback />;
    }
    return this.props.children;
  }
}

interface ExperienceCanvasProps {
  targetProgressRef: React.MutableRefObject<number>;
  onUiUpdate: (state: TimelineState, labels: ProjectedLabel[]) => void;
  forceStaticMode?: boolean;
  onReady?: () => void;
}

export function ExperienceCanvas({
  targetProgressRef,
  onUiUpdate,
  forceStaticMode = false,
  onReady,
}: ExperienceCanvasProps) {
  const [contextLost, setContextLost] = useState(false);
  const [webglSupported, setWebglSupported] = useState(true);

  const clockRef = useRef(0);
  const nodesRef = useRef<WatchNodesMap>({});
  const timelineRef = useRef<TimelineState>(
    evaluateTimeline(targetProgressRef.current, {
      elapsedSeconds: 0,
      entranceProgress: forceStaticMode ? 1 : 0,
    })
  );

  useEffect(() => {
    try {
      const c = document.createElement('canvas');
      const gl = c.getContext('webgl2') || c.getContext('webgl');
      if (!gl) setWebglSupported(false);
    } catch {
      setWebglSupported(false);
    }
  }, []);

  if (!webglSupported || contextLost) {
    return <WebGLFallback />;
  }

  return (
    <div className="canvas-stage" aria-hidden="true">
      <CanvasErrorBoundary>
        <Canvas
          shadows="percentage"
          dpr={[1, 2]}
          camera={{ fov: 30, near: 0.001, far: 3.0, position: [0, 0.006, 0.066] }}
          gl={{
            antialias: true,
            powerPreference: 'high-performance',
            toneMapping: THREE.ACESFilmicToneMapping,
            toneMappingExposure: 1.05,
            preserveDrawingBuffer: true, // Enables crisp deterministic WebGL captures
          }}
          onCreated={({ gl }) => {
            const canvas = gl.domElement;
            canvas.addEventListener('webglcontextlost', (e) => {
              e.preventDefault();
              setContextLost(true);
            });
            canvas.addEventListener('webglcontextrestored', () => {
              setContextLost(false);
            });
          }}
        >
          <EnvironmentBackdrop timelineRef={timelineRef} clockRef={clockRef} />
          <StudioEnvironment timelineRef={timelineRef} />
          <SubmarinerWatch
            timelineRef={timelineRef}
            clockRef={clockRef}
            nodesRef={nodesRef}
          />
          <WaterSystem timelineRef={timelineRef} clockRef={clockRef} />
          <PostEffects />
          <SceneController
            targetProgressRef={targetProgressRef}
            timelineRef={timelineRef}
            clockRef={clockRef}
            nodesRef={nodesRef}
            onUiUpdate={onUiUpdate}
            forceStaticMode={forceStaticMode}
            onReady={onReady}
          />
        </Canvas>
      </CanvasErrorBoundary>
    </div>
  );
}
