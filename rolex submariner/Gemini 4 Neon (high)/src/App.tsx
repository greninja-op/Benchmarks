import React, { useCallback, useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import {
  SubmarinerScene,
  type ProjectedLabelPoint,
  type SceneSharedState,
} from './scene/SubmarinerScene';
import { LuxuryOverlays } from './ui/LuxuryOverlays';
import {
  evaluateMechanicalState,
  type MechanicalSnapshot,
} from './timeline/mechanicalState';
import {
  evaluateMasterTimeline,
  getViewportProfile,
  type TimelinePose,
} from './timeline/masterTimeline';

gsap.registerPlugin(ScrollTrigger);

interface HudPayload {
  mechanical: MechanicalSnapshot;
  pose: TimelinePose;
  labels: ProjectedLabelPoint[];
  entranceProgress: number;
  hideForCleanPlate: boolean;
}

class SceneErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) {
      return (
        <main className="webgl-fallback">
          <h1>SUBMARINER</h1>
          <p>
            Oyster Perpetual Submariner Date 126613LB — 3D WebGL rendering could
            not be initialized on this device. Please refresh or enable hardware
            acceleration.
          </p>
        </main>
      );
    }
    return this.props.children;
  }
}

/**
 * Isolated HUD subscriber component so HUD updates NEVER re-render App or the 3D <Canvas>!
 */
const HudHost: React.FC<{
  registerListener: (fn: (payload: HudPayload) => void) => () => void;
  reducedMotion: boolean;
  onJumpToProgress: (p: number) => void;
}> = React.memo(({ registerListener, reducedMotion, onJumpToProgress }) => {
  const [hud, setHud] = useState<HudPayload>(() => ({
    mechanical: evaluateMechanicalState(0, 0),
    pose: evaluateMasterTimeline(0, 0, 'desktop'),
    labels: [],
    entranceProgress: 0,
    hideForCleanPlate: false,
  }));

  useEffect(() => registerListener(setHud), [registerListener]);

  return (
    <LuxuryOverlays
      mechanical={hud.mechanical}
      pose={hud.pose}
      labels={hud.labels}
      entranceProgress={hud.entranceProgress}
      hideForCleanPlate={hud.hideForCleanPlate}
      reducedMotion={reducedMotion}
      onJumpToProgress={onJumpToProgress}
    />
  );
});

function checkWebGL2Available(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    return Boolean(gl);
  } catch {
    return false;
  }
}

export const App: React.FC = () => {
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const hudListenerRef = useRef<((payload: HudPayload) => void) | null>(null);
  const [webglSupported] = useState<boolean>(() => checkWebGL2Available());
  const [reducedMotion, setReducedMotion] = useState<boolean>(() =>
    typeof window !== 'undefined'
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false
  );

  const sharedStateRef = useRef<SceneSharedState>({
    progress: 0,
    smoothedProgress: 0,
    entranceProgress: 0,
    entranceCompleted: false,
    frozenElapsed: null,
    hideWatchForCleanPlate: false,
    reducedMotion: false,
    viewportProfile:
      typeof window !== 'undefined'
        ? getViewportProfile(window.innerWidth, window.innerHeight)
        : 'desktop',
  });

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (e: MediaQueryListEvent) => {
      setReducedMotion(e.matches);
      sharedStateRef.current.reducedMotion = e.matches;
    };
    sharedStateRef.current.reducedMotion = mq.matches;
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  // Single-source-of-truth scroll sync: GSAP ScrollTrigger scrub:true (zero double-damping beat!)
  // Feeds directly into R3F's silky frame-rate-independent inertial damper inside useFrame!
  useEffect(() => {
    if (!webglSupported || reducedMotion) return;
    const container = scrollContainerRef.current;
    if (!container) return;

    const trigger = ScrollTrigger.create({
      trigger: container,
      start: 'top top',
      end: 'bottom bottom',
      scrub: true,
      onUpdate: (self) => {
        sharedStateRef.current.progress = self.progress;
      },
    });

    const maxScroll = Math.max(
      1,
      document.documentElement.scrollHeight - window.innerHeight
    );
    const initialP = Math.max(0, Math.min(1, window.scrollY / maxScroll));
    if (initialP > 0.005) {
      sharedStateRef.current.progress = initialP;
      sharedStateRef.current.smoothedProgress = initialP;
      sharedStateRef.current.entranceCompleted = true;
      sharedStateRef.current.entranceProgress = 1;
    }

    return () => {
      trigger.kill();
    };
  }, [webglSupported, reducedMotion]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (reducedMotion) {
        if (e.key === 'ArrowDown' || e.key === 'ArrowRight') {
          e.preventDefault();
          const next = Math.min(1, sharedStateRef.current.progress + 0.09);
          sharedStateRef.current.progress = next;
          sharedStateRef.current.smoothedProgress = next;
        } else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') {
          e.preventDefault();
          const prev = Math.max(0, sharedStateRef.current.progress - 0.09);
          sharedStateRef.current.progress = prev;
          sharedStateRef.current.smoothedProgress = prev;
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [reducedMotion]);

  const registerHudListener = useCallback(
    (fn: (payload: HudPayload) => void) => {
      hudListenerRef.current = fn;
      return () => {
        if (hudListenerRef.current === fn) hudListenerRef.current = null;
      };
    },
    []
  );

  // Pushing HUD updates directly to HudHost NEVER triggers a re-render in App or <Canvas>!
  const handleHudUpdate = useCallback(
    (data: {
      mechanical: MechanicalSnapshot;
      pose: TimelinePose;
      labels: ProjectedLabelPoint[];
    }) => {
      hudListenerRef.current?.({
        mechanical: data.mechanical,
        pose: data.pose,
        labels: data.labels,
        entranceProgress: sharedStateRef.current.entranceProgress,
        hideForCleanPlate: sharedStateRef.current.hideWatchForCleanPlate,
      });
    },
    []
  );

  const handleJumpToProgress = useCallback(
    (targetP: number) => {
      const clamped = Math.max(0, Math.min(1, targetP));
      sharedStateRef.current.entranceCompleted = true;
      sharedStateRef.current.entranceProgress = 1;
      if (reducedMotion) {
        sharedStateRef.current.progress = clamped;
        sharedStateRef.current.smoothedProgress = clamped;
      } else {
        const maxScroll = Math.max(
          1,
          document.documentElement.scrollHeight - window.innerHeight
        );
        window.scrollTo({ top: clamped * maxScroll, behavior: 'smooth' });
      }
    },
    [reducedMotion]
  );

  if (!webglSupported) {
    return (
      <main className="webgl-fallback">
        <h1>SUBMARINER</h1>
        <p>
          Oyster Perpetual Submariner Date, reference 126613LB — 41 mm Yellow
          Rolesor (Oystersteel and 18ct yellow gold), blue Cerachrom bezel,
          royal blue sunray Chromalight dial, Calibre 3235 automatic movement
          (70-hour power reserve), waterproof to 300 m / 1,000 ft. Please enable
          WebGL2 to experience the interactive 3D horological showcase.
        </p>
      </main>
    );
  }

  return (
    <div
      ref={scrollContainerRef}
      className={`scroll-experience ${reducedMotion ? 'is-reduced-motion' : ''}`}
    >
      <div className="stage-fixed" aria-hidden="true">
        <SceneErrorBoundary>
          <SubmarinerScene
            sharedStateRef={sharedStateRef}
            onHudUpdate={handleHudUpdate}
          />
        </SceneErrorBoundary>
      </div>

      <HudHost
        registerListener={registerHudListener}
        reducedMotion={reducedMotion}
        onJumpToProgress={handleJumpToProgress}
      />

      <main className="sr-chapters">
        <h1>Rolex Submariner Date 126613LB — Interactive 3D Showcase</h1>
        <section>
          <h2>01. Arrival in the studio</h2>
          <p>41 mm Yellow Rolesor Oystersteel and 18ct yellow gold Submariner Date.</p>
        </section>
        <section>
          <h2>02. Date and sapphire optics</h2>
          <p>Scratch-resistant sapphire crystal with 2.5x Cyclops lens over instantaneous date.</p>
        </section>
        <section>
          <h2>03. Triplock crown and time adjustment</h2>
          <p>Triple waterproofness screw-down crown with hacking seconds time-setting.</p>
        </section>
        <section>
          <h2>04. Blue Cerachrom unidirectional bezel</h2>
          <p>60-minute graduated ceramic bezel with gold-coated numerals.</p>
        </section>
        <section>
          <h2>05 &amp; 06. Calibre 3235 exploded engineering &amp; reassembly</h2>
          <p>Perpetual automatic movement with ~70-hour power reserve and 31 jewels.</p>
        </section>
        <section>
          <h2>07. Chromalight display</h2>
          <p>Long-lasting ice-blue luminescence on hour markers, hands, and bezel capsule.</p>
        </section>
        <section>
          <h2>08–11. Waterproof to 300 m / 1,000 ft</h2>
          <p>Hermetically sealed dive performance from dry pre-dive through ocean depths.</p>
        </section>
      </main>
    </div>
  );
};

export default App;
