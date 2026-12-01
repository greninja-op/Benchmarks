import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { Canvas } from '@react-three/fiber';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { WATCH_NODES_MANIFEST } from './config/watchSpec';
import {
  evaluateTimeline,
  PHASE_RANGES,
  TimelineEvaluation,
} from './timeline/masterTimeline';
import { ProjectedAnchor } from './three/SubmarinerWatch';
import { SceneControlState, WatchScene } from './three/WatchScene';
import { OverlayUI } from './ui/OverlayUI';

gsap.registerPlugin(ScrollTrigger);

declare global {
  interface Window {
    __SUBMARINER_DEBUG__?: {
      seekTo: (p: number, entrance?: number) => void;
      setEntrance: (e: number) => void;
      pauseAmbient: (paused: boolean) => void;
      setDeterministicClock: (t: number | null) => void;
      freezeWater: (freeze: boolean) => void;
      setCleanPlate: (hideWatch: boolean) => void;
      toggleAnnotations: (show: boolean) => void;
      setQualityTier: (tier: 'high' | 'medium') => void;
      setQaFrozen: (frozen: boolean) => void;
      getState: () => TimelineEvaluation;
      getAnchors: () => ProjectedAnchor[];
      getCameraQuaternion: () => [number, number, number, number];
      getComponentTransforms: () => Record<
        string,
        { position: [number, number, number]; quaternion: [number, number, number, number] }
      >;
      getStats: () => {
        dpr: number;
        width: number;
        height: number;
      };
    };
  }
}

function detectWebGL2(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const ctx = window.WebGL2RenderingContext ? canvas.getContext('webgl2') : null;
    if (!ctx) return false;
    ctx.getExtension('WEBGL_lose_context')?.loseContext();
    return true;
  } catch {
    return false;
  }
}

export function App() {
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const [webglAvailable, setWebglAvailable] = useState<boolean>(() => detectWebGL2());
  const [contextLost, setContextLost] = useState<boolean>(false);
  const [qaFrozen, setQaFrozen] = useState<boolean>(false);
  const invalidateRef = useRef<(() => void) | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.Camera | null>(null);
  const [reducedMotion, setReducedMotion] = useState<boolean>(() =>
    typeof window !== 'undefined' &&
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  );

  const controlRef = useRef<SceneControlState>({
    progress: 0,
    entranceProgress: reducedMotion ? 1 : 0,
    ambientPaused: false,
    deterministicClock: null,
    freezeWater: false,
    hideWatchForPlate: false,
    showAnnotations: true,
    qualityTier: 'high',
  });

  const timelineRef = useRef<TimelineEvaluation>(
    evaluateTimeline(0, 0, reducedMotion ? 1 : 0, 16 / 9)
  );
  const anchorsRef = useRef<ProjectedAnchor[]>([]);

  const [hudState, setHudState] = useState<{
    ev: TimelineEvaluation;
    anchors: ProjectedAnchor[];
    showAnnotations: boolean;
    cleanPlate: boolean;
  }>(() => ({
    ev: timelineRef.current,
    anchors: [],
    showAnnotations: true,
    cleanPlate: false,
  }));

  // Listen for OS prefers-reduced-motion changes
  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (!mq) return;
    const handler = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  // One-shot initial entrance rise over ~1.4 seconds (never replays when returning to top)
  useEffect(() => {
    if (reducedMotion || controlRef.current.entranceProgress >= 1) return;
    const proxy = { v: 0 };
    const tween = gsap.to(proxy, {
      v: 1,
      duration: 1.4,
      ease: 'power3.out',
      onUpdate: () => {
        // Only overwrite if not manually controlled by QA seek
        if (controlRef.current.deterministicClock === null) {
          controlRef.current.entranceProgress = proxy.v;
        }
      },
      onComplete: () => {
        if (controlRef.current.deterministicClock === null) {
          controlRef.current.entranceProgress = 1;
        }
      },
    });
    return () => {
      tween.kill();
    };
  }, [reducedMotion]);

  // Restore exact scroll progress immediately on mid-page reload before first paint
  useLayoutEffect(() => {
    if (reducedMotion || !scrollContainerRef.current) return;
    const el = scrollContainerRef.current;
    const maxScroll = Math.max(1, el.scrollHeight - window.innerHeight);
    let restored: number | null = null;
    if (window.scrollY > 0) {
      restored = Math.max(0, Math.min(1, window.scrollY / maxScroll));
    } else {
      try {
        const navEntry = performance.getEntriesByType?.('navigation')[0] as
          | PerformanceNavigationTiming
          | undefined;
        const saved = sessionStorage.getItem('submariner_scroll_p');
        if (navEntry?.type === 'reload' && saved !== null) {
          const parsed = Number(saved);
          if (Number.isFinite(parsed) && parsed > 0.01) {
            restored = Math.max(0, Math.min(1, parsed));
            window.scrollTo(0, Math.round(restored * maxScroll));
          }
        }
      } catch {
        // Ignore storage access errors in restricted contexts
      }
    }
    if (restored !== null) {
      controlRef.current.progress = restored;
      controlRef.current.entranceProgress = 1;
      const aspect = window.innerWidth / Math.max(1, window.innerHeight);
      timelineRef.current = evaluateTimeline(restored, 0, 1, aspect);
    }
  }, [reducedMotion]);

  // GSAP ScrollTrigger master normalized timeline (p = 0..1)
  useEffect(() => {
    if (reducedMotion || !scrollContainerRef.current) return;
    const ctx = gsap.context(() => {
      ScrollTrigger.create({
        trigger: scrollContainerRef.current,
        start: 'top top',
        end: 'bottom bottom',
        scrub: 0.5,
        onUpdate: (self) => {
          if (controlRef.current.deterministicClock === null) {
            controlRef.current.progress = self.progress;
            try {
              sessionStorage.setItem('submariner_scroll_p', self.progress.toFixed(5));
            } catch {
              // Ignore storage quota errors
            }
          }
        },
      });
    }, scrollContainerRef);

    return () => ctx.revert();
  }, [reducedMotion]);

  const syncImmediate = useCallback(() => {
    const ctrl = controlRef.current;
    const aspect = window.innerWidth / Math.max(1, window.innerHeight);
    const clk = ctrl.deterministicClock ?? 0;
    const ev = evaluateTimeline(ctrl.progress, clk, ctrl.entranceProgress, aspect);
    timelineRef.current = ev;
    invalidateRef.current?.();
    requestAnimationFrame(() => {
      invalidateRef.current?.();
      setHudState({
        ev: timelineRef.current,
        anchors: ctrl.showAnnotations && !ctrl.hideWatchForPlate ? [...anchorsRef.current] : [],
        showAnnotations: ctrl.showAnnotations && !ctrl.hideWatchForPlate,
        cleanPlate: ctrl.hideWatchForPlate,
      });
    });
  }, []);

  const handleSelectProgress = useCallback(
    (targetP: number) => {
      if (reducedMotion) {
        controlRef.current.progress = targetP;
        controlRef.current.entranceProgress = 1;
        syncImmediate();
        return;
      }
      const el = scrollContainerRef.current;
      if (!el) return;
      const maxScroll = Math.max(1, el.scrollHeight - window.innerHeight);
      window.scrollTo({
        top: targetP * maxScroll,
        behavior: 'smooth',
      });
    },
    [reducedMotion, syncImmediate]
  );

  // Dev & QA Debug API (only attached in DEV or ?qa=1, zero visible controls in production UI)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const qaMode = import.meta.env.DEV || params.get('qa') === '1';
    if (!qaMode) return;

    window.__SUBMARINER_DEBUG__ = {
      seekTo: (p: number, entrance = 1) => {
        controlRef.current.progress = p;
        controlRef.current.entranceProgress = entrance;
        if (controlRef.current.deterministicClock !== null) {
          const el = scrollContainerRef.current;
          if (el) {
            const maxScroll = Math.max(1, el.scrollHeight - window.innerHeight);
            window.scrollTo(0, p * maxScroll);
          }
          syncImmediate();
        } else {
          invalidateRef.current?.();
        }
      },
      setEntrance: (e: number) => {
        controlRef.current.entranceProgress = e;
        syncImmediate();
      },
      pauseAmbient: (paused: boolean) => {
        controlRef.current.ambientPaused = paused;
      },
      setDeterministicClock: (t: number | null) => {
        controlRef.current.deterministicClock = t;
        syncImmediate();
      },
      freezeWater: (freeze: boolean) => {
        controlRef.current.freezeWater = freeze;
      },
      setCleanPlate: (hideWatch: boolean) => {
        controlRef.current.hideWatchForPlate = hideWatch;
        syncImmediate();
      },
      toggleAnnotations: (show: boolean) => {
        controlRef.current.showAnnotations = show;
        syncImmediate();
      },
      setQualityTier: (tier: 'high' | 'medium') => {
        controlRef.current.qualityTier = tier;
        syncImmediate();
      },
      setQaFrozen: (frozen: boolean) => {
        setQaFrozen(frozen);
        invalidateRef.current?.();
      },
      getState: () => timelineRef.current,
      getAnchors: () => anchorsRef.current,
      getCameraQuaternion: () => {
        const q = cameraRef.current?.quaternion;
        return q ? [q.x, q.y, q.z, q.w] : [0, 0, 0, 1];
      },
      getComponentTransforms: () => {
        const out: Record<
          string,
          { position: [number, number, number]; quaternion: [number, number, number, number] }
        > = {};
        const sc = sceneRef.current;
        if (!sc) return out;
        for (const id of Object.keys(WATCH_NODES_MANIFEST)) {
          const obj = sc.getObjectByName(id);
          if (obj) {
            out[id] = {
              position: [
                Number(obj.position.x.toFixed(6)),
                Number(obj.position.y.toFixed(6)),
                Number(obj.position.z.toFixed(6)),
              ],
              quaternion: [
                Number(obj.quaternion.x.toFixed(6)),
                Number(obj.quaternion.y.toFixed(6)),
                Number(obj.quaternion.z.toFixed(6)),
                Number(obj.quaternion.w.toFixed(6)),
              ],
            };
          }
        }
        return out;
      },
      getStats: () => ({
        dpr: Math.min(window.devicePixelRatio || 1, 2),
        width: window.innerWidth,
        height: window.innerHeight,
      }),
    };

    return () => {
      delete window.__SUBMARINER_DEBUG__;
    };
  }, [syncImmediate]);

  const handleHudTick = useCallback((ev: TimelineEvaluation, anchors: ProjectedAnchor[]) => {
    const showAnn = controlRef.current.showAnnotations && !controlRef.current.hideWatchForPlate;
    setHudState({
      ev,
      anchors: showAnn ? anchors : [],
      showAnnotations: showAnn,
      cleanPlate: controlRef.current.hideWatchForPlate,
    });
  }, []);

  const dprRange = useMemo<[number, number]>(() => {
    if (typeof window === 'undefined') return [1, 2];
    return window.innerWidth < 768 ? [1, 1.5] : [1, 2];
  }, []);

  const canvasStage = useMemo(
    () => (
      <div className="canvas-stage">
        <Canvas
          shadows={{ type: THREE.PCFShadowMap }}
          frameloop={qaFrozen ? 'demand' : 'always'}
          dpr={dprRange}
          gl={{
            antialias: false,
            powerPreference: 'high-performance',
            alpha: false,
            stencil: false,
          }}
          camera={{ fov: 32, near: 0.004, far: 10, position: [0, 0.036, 0.072] }}
          onCreated={({ gl }) => {
            const canvas = gl.domElement;
            const onLost = (e: Event) => {
              e.preventDefault();
              setContextLost(true);
            };
            const onRestored = () => setContextLost(false);
            canvas.addEventListener('webglcontextlost', onLost, false);
            canvas.addEventListener('webglcontextrestored', onRestored, false);
            if (!gl.capabilities.isWebGL2) {
              setWebglAvailable(false);
            }
          }}
        >
          <WatchScene
            controlRef={controlRef}
            timelineOutRef={timelineRef}
            anchorsOutRef={anchorsRef}
            invalidateRef={invalidateRef}
            sceneOutRef={sceneRef}
            cameraOutRef={cameraRef}
            onHudTick={handleHudTick}
          />
        </Canvas>
      </div>
    ),
    [dprRange, handleHudTick, qaFrozen]
  );

  if (!webglAvailable || contextLost) {
    return (
      <main className="webgl-fallback">
        <div className="webgl-fallback-card">
          <p className="hero-eyebrow">Oyster Perpetual · Ref. 126613LB</p>
          <h1>SUBMARINER</h1>
          <p>
            Interactive 3D rendering requires WebGL2 hardware acceleration. Your browser
            reported WebGL2 unavailable or interrupted.
          </p>
          <p>
            41 mm Oystersteel &amp; 18 ct Yellow Gold · Blue Cerachrom Bezel · Calibre 3235
            (70 h reserve) · Waterproof to 300 m / 1,000 ft.
          </p>
        </div>
      </main>
    );
  }

  return (
    <div
      ref={scrollContainerRef}
      className={`experience-container ${reducedMotion ? 'reduced-motion' : ''}`}
    >
      {/* Semantic accessible chapter landmarks */}
      <div className="sr-only-chapters" aria-hidden="false">
        {PHASE_RANGES.map((ph) => (
          <section key={ph.id} className="sr-only" aria-label={ph.label}>
            <h2>{ph.label}</h2>
          </section>
        ))}
      </div>

      {/* Persistent WebGL2 Canvas */}
      {canvasStage}

      {/* Live Accessible HTML Overlay */}
      <OverlayUI
        ev={hudState.ev}
        anchors={hudState.anchors}
        showAnnotations={hudState.showAnnotations}
        cleanPlate={hudState.cleanPlate}
        reducedMotion={reducedMotion}
        onSelectProgress={handleSelectProgress}
      />
    </div>
  );
}

export default App;
