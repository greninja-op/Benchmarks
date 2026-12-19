import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { CANONICAL_PHASES, SCROLL_VH_MULTIPLIER } from './timeline/constants';
import { evaluateTimeline } from './timeline/evaluate';
import {
  SubmarinerScene,
  type ProjectedCalloutPoint,
  type SceneCallbacks,
} from './scene/SubmarinerScene';
import type { CleanPlateName, QualityPreset, TimelineState } from './types/watch';
import { CalloutOverlay } from './ui/CalloutOverlay';
import { EditorialOverlay, hexRelativeLuminance } from './ui/EditorialOverlay';
import { MinimalHud } from './ui/MinimalHud';
import { ReducedMotionView } from './ui/ReducedMotionView';
import { WebGLFallback } from './ui/WebGLFallback';

gsap.registerPlugin(ScrollTrigger);

function detectWebGL2(): boolean {
  try {
    const canvas = document.createElement('canvas');
    return !!(window.WebGL2RenderingContext && canvas.getContext('webgl2'));
  } catch {
    return false;
  }
}

class SceneErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; message: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error?.message || 'Unexpected rendering error' };
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="webgl-fallback">
          <div className="webgl-fallback-card">
            <p className="eyebrow">RENDERER ERROR</p>
            <h1>Unable to Initialize 3D Stage</h1>
            <p>{this.state.message}</p>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export function App() {
  const [hasWebGL2] = useState<boolean>(() => detectWebGL2());
  const [reducedMotion, setReducedMotion] = useState<boolean>(() =>
    typeof window !== 'undefined'
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false,
  );
  const [quality, setQuality] = useState<QualityPreset>('high');
  const [cleanPlate, setCleanPlate] = useState<CleanPlateName | null>(null);
  const [timelineState, setTimelineState] = useState<TimelineState>(() =>
    evaluateTimeline(0.06, 0),
  );
  const [calloutPoints, setCalloutPoints] = useState<ProjectedCalloutPoint[]>([]);
  const [loadState, setLoadState] = useState<{ ready: boolean; fraction: number; label: string }>({
    ready: false,
    fraction: 0.04,
    label: 'Initializing studio…',
  });

  const handleLoadProgress = useCallback((fraction: number, label: string) => {
    setLoadState((prev) => ({ ...prev, fraction, label }));
  }, []);
  const handleLoadComplete = useCallback(() => {
    setLoadState({ ready: true, fraction: 1.0, label: 'Ready' });
  }, []);

  const progressRef = useRef<number>(0);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const isProgrammaticSeekRef = useRef<boolean>(false);

  // Respect prefers-reduced-motion dynamically
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  // Wire single master progress p in [0, 1] via GSAP ScrollTrigger (~14vh, scrub 0.55)
  useEffect(() => {
    if (reducedMotion || !hasWebGL2 || !scrollContainerRef.current) return;

    const trigger = ScrollTrigger.create({
      trigger: scrollContainerRef.current,
      start: 'top top',
      end: 'bottom bottom',
      scrub: 0.55,
      onUpdate: (self) => {
        if (!isProgrammaticSeekRef.current) {
          progressRef.current = self.progress;
        }
      },
    });

    // Honor mid-page reload position immediately
    const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    if (window.scrollY > 0) {
      progressRef.current = Math.min(1, Math.max(0, window.scrollY / maxScroll));
    }

    return () => {
      trigger.kill();
    };
  }, [hasWebGL2, reducedMotion]);

  const handleJumpToProgress = useCallback((p: number) => {
    const clamped = Math.min(1, Math.max(0, p));
    progressRef.current = clamped;
    const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    window.scrollTo({ top: clamped * maxScroll, behavior: 'smooth' });
  }, []);

  const handleSeekScrollSync = useCallback((p: number) => {
    isProgrammaticSeekRef.current = true;
    const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
    if (maxScroll > 0) {
      window.scrollTo({ top: p * maxScroll, behavior: 'instant' as ScrollBehavior });
    }
    requestAnimationFrame(() => {
      isProgrammaticSeekRef.current = false;
    });
  }, []);

  const sceneCallbacks = useMemo<SceneCallbacks>(
    () => ({
      onTimelineChange: (st) => setTimelineState(st),
      onCalloutProjections: (pts) => setCalloutPoints(pts),
      onQualityChange: (q) => setQuality(q),
      onCleanPlateChange: (plate) => setCleanPlate(plate),
    }),
    [],
  );

  if (reducedMotion) {
    return <ReducedMotionView />;
  }

  if (!hasWebGL2) {
    return <WebGLFallback />;
  }

  // Match MinimalHud top controls strictly to actual rendered bgTop luminance!
  const isDarkTop = hexRelativeLuminance(timelineState.environment.bgTop) < 0.36;

  const hideOverlays = cleanPlate !== null;

  return (
    <div className="app-root">
      {/* Pinned full-viewport WebGL2 stage */}
      <div className="canvas-stage" aria-hidden="true">
        <SceneErrorBoundary>
          <SubmarinerScene
            progressRef={progressRef}
            quality={quality}
            cleanPlate={cleanPlate}
            callbacks={sceneCallbacks}
            onSeekScrollSync={handleSeekScrollSync}
            onLoadProgress={handleLoadProgress}
            onLoadComplete={handleLoadComplete}
          />
        </SceneErrorBoundary>
      </div>

      {/* Discreet luxury loading screen while real GLB streams (prevents proxy flash!) */}
      {!loadState.ready && !hideOverlays && (
        <div className="loading-screen" role="status" aria-live="polite">
          <div className="loading-card">
            <p className="loading-kicker">126613LB · YELLOW ROLESOR</p>
            <div className="loading-wordmark">SUBMARINER</div>
            <div className="loading-bar-track">
              <div
                className="loading-bar-fill"
                style={{ width: `${Math.round(loadState.fraction * 100)}%` }}
              />
            </div>
            <p className="loading-label">{loadState.label}</p>
          </div>
        </div>
      )}

      {/* Live projected 3D anchor callouts (hidden cleanly in clean-plate mode) */}
      {!hideOverlays && (
        <CalloutOverlay
          mode={timelineState.calloutMode}
          reveal={timelineState.calloutReveal}
          points={calloutPoints}
          p={timelineState.p}
        />
      )}

      {/* Live editorial HTML typography & legal disclaimer */}
      <EditorialOverlay state={timelineState} hidden={hideOverlays} />

      {/* Minimal corner HUD & keyboard navigation */}
      <MinimalHud
        p={timelineState.p}
        phaseIndex={timelineState.phaseIndex}
        quality={quality}
        isDark={isDarkTop}
        hidden={hideOverlays}
        onJumpToProgress={handleJumpToProgress}
        onChangeQuality={setQuality}
      />

      {/* Accessible ~14vh scrollable narrative rail driving GSAP ScrollTrigger */}
      <div
        ref={scrollContainerRef}
        className="scroll-rail"
        style={{ height: `${SCROLL_VH_MULTIPLIER * 100}vh` }}
        aria-label="Scrollable horological timeline"
      >
        {CANONICAL_PHASES.map((phase) => {
          const span = (phase.range[1] - phase.range[0]) * 100;
          return (
            <section
              key={phase.id}
              id={`chapter-${phase.id}`}
              className="sr-only-section"
              style={{ height: `${span}%` }}
              aria-label={`${phase.name}: ${phase.caption}`}
            >
              <h2 className="sr-only">{phase.name}</h2>
              <p className="sr-only">{phase.caption}</p>
            </section>
          );
        })}
      </div>
    </div>
  );
}

export default App;
