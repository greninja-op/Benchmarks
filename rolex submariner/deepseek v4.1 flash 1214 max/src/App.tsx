import { Component, useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SceneCanvas } from './scene/Scene';
import { Overlay } from './ui/Overlay';
import {
  effectiveProgress,
  finishIntro,
  runtime,
  setTargetProgress,
  subscribeRuntime,
} from './timeline/runtime';
import { CrownGlyph } from './ui/icons';

gsap.registerPlugin(ScrollTrigger);

class WebGLErrorBoundary extends Component<
  { children: ReactNode; fallback: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error: unknown) {
    console.error?.('WebGL scene failed:', error);
    document.documentElement.dataset.webglFallback = 'true';
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

function Fallback({ reduced, children }: { reduced: boolean; children: ReactNode }) {
  return (
    <div className="fallback-mode">
      <div className="fallback-visual" aria-hidden="true">
        <div className="fallback-orb" />
        <div className="fallback-dial">
          <CrownGlyph size={38} />
          <span>SUBMARINER</span>
        </div>
      </div>
      <div className="fallback-copy" role="status">
        <p className="micro">WebGL 2 unavailable</p>
        <h1>The 3D film needs WebGL 2.</h1>
        <p>
          This browser or device did not provide a usable WebGL 2 context, so the interactive persistent watch cannot be drawn. The complete written walkthrough remains available below.
        </p>
        <a href="#reading-view" className="primary-link">
          Continue to the reading view
        </a>
      </div>
      {children}
    </div>
  );
}

function hasWebGL2() {
  try {
    const c = document.createElement('canvas');
    return !!(window.WebGL2RenderingContext && c.getContext('webgl2'));
  } catch {
    return false;
  }
}

export default function App() {
  const prefersReduced =
    typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const [reduced, setReduced] = useState(!!prefersReduced);
  const [webglOk, setWebglOk] = useState<boolean>(() => hasWebGL2());
  const [initialPose, setInitialPose] = useState(0.06);
  const journeyRef = useRef<HTMLDivElement>(null);
  const pinRef = useRef<HTMLDivElement>(null);
  const reducedRef = useRef(reduced);
  reducedRef.current = reduced;

  const applyReduced = useCallback((next: boolean, fromOS = false) => {
    if (next === reducedRef.current) {
      runtime.reducedMotion = next;
      return;
    }
    if (next) {
      const p = Math.max(runtime.scrollMinP, effectiveProgress());
      setInitialPose(p);
      runtime.reducedMotion = true;
      runtime.lockP = p;
      runtime.progress = p;
      runtime.target = p;
      finishIntro(true);
      setReduced(true);
      window.scrollTo({ top: 0, behavior: 'auto' });
      document.documentElement.dataset.reduced = 'true';
    } else {
      runtime.reducedMotion = false;
      runtime.lockP = null;
      runtime.progress = runtime.scrollMinP;
      runtime.target = runtime.scrollMinP;
      setReduced(false);
      delete document.documentElement.dataset.reduced;
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
    if (fromOS) {
      // Reflect the OS change without a special toast; the header label updates via state.
    }
  }, []);

  // Initial reduced-motion handling and OS preference changes.
  useEffect(() => {
    if (prefersReduced) {
      runtime.reducedMotion = true;
      runtime.lockP = runtime.scrollMinP;
      runtime.progress = runtime.scrollMinP;
      runtime.target = runtime.scrollMinP;
      runtime.introDone = true;
      runtime.introT = 1;
      document.documentElement.dataset.reduced = 'true';
    }
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    const onChange = (e: MediaQueryListEvent) => applyReduced(e.matches, true);
    mq?.addEventListener?.('change', onChange);
    return () => mq?.removeEventListener?.('change', onChange);
  }, [prefersReduced, applyReduced]);

  // External/test toggles through __INSPECT__.setReducedMotion.
  useEffect(() => {
    const onEvent = (e: Event) => {
      const detail = (e as CustomEvent<boolean>).detail;
      applyReduced(!!detail);
    };
    window.addEventListener('submariner:reduced', onEvent);
    return () => window.removeEventListener('submariner:reduced', onEvent);
  }, [applyReduced]);

  // Detect GPU/context failure early; preserve an accessible fallback.
  useEffect(() => {
    if (!webglOk) document.documentElement.dataset.webglFallback = 'true';
    const canvas = document.querySelector('#submariner-canvas');
    if (!canvas) return;
    const onLost = () => {
      // Keep the canvas for a possible restore; flag it for QA.
      document.documentElement.dataset.contextLost = 'true';
    };
    canvas.addEventListener('webglcontextlost', onLost);
    return () => canvas.removeEventListener('webglcontextlost', onLost);
  }, [webglOk]);

  // ScrollTrigger: one pinned canvas, mapped onto timeline p ∈ [0.06, 1].
  // The first 6% is the load-driven arrival, so returning to the top shows the
  // settled hero instead of replaying the entrance.
  useEffect(() => {
    if (reduced) return;
    const journey = journeyRef.current;
    const pin = pinRef.current;
    if (!journey || !pin) return;
    let killed = false;
    const ctx = gsap.context(() => {
      const st = ScrollTrigger.create({
        trigger: journey,
        start: 'top top',
        end: 'bottom bottom',
        pin,
        pinSpacing: true,
        anticipatePin: 1,
        invalidateOnRefresh: true,
        fastScrollEnd: false,
        onRefresh: (self) => {
          runtime.scrollStart = self.start;
          runtime.scrollEnd = self.end;
        },
        onUpdate: (self) => {
          if (killed) return;
          const mapped = runtime.scrollMinP + (1 - runtime.scrollMinP) * self.progress;
          if (runtime.lockP !== null && self.progress > 0.0008) runtime.lockP = null;
          // During the load entrance the intro clock owns the pose; we still
          // record the target so that a scroll made mid-entrance continues smoothly.
          setTargetProgress(mapped);
          if (runtime.reducedMotion) setTargetProgress(runtime.scrollMinP);
        },
      });
      runtime.scrollStart = st.start;
      runtime.scrollEnd = st.end;
      runtime.target = runtime.scrollMinP;
      if (!runtime.reducedMotion && !runtime.introDone) {
        // ScrollTrigger does not emit an update at load; target stays at the hero pose.
        runtime.target = runtime.scrollMinP;
      }
    }, journey);

    // Recalculate after layout/fonts settle; tied to actual viewport and pin spacer.
    const refresh = () => {
      if (!killed) ScrollTrigger.refresh();
    };
    const t1 = window.setTimeout(refresh, 80);
    const t2 = window.setTimeout(refresh, 500);
    window.addEventListener('load', refresh);
    let resizeTimer = 0;
    const onResize = () => {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(refresh, 180);
    };
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);

    return () => {
      killed = true;
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(resizeTimer);
      window.removeEventListener('load', refresh);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
      ctx.revert();
    };
  }, [reduced]);

  // Keep viewport height variables stable for browsers with dynamic toolbars.
  useEffect(() => {
    const setVh = () => {
      document.documentElement.style.setProperty('--vh', `${window.innerHeight * 0.01}px`);
    };
    setVh();
    window.addEventListener('resize', setVh);
    return () => window.removeEventListener('resize', setVh);
  }, []);

  const toggleReduced = useCallback(() => {
    applyReduced(!reducedRef.current);
  }, [applyReduced]);

  const fallback = (
    <Fallback reduced={reduced}>
      <Overlay reduced initialReducedPose={initialPose} onToggleReduced={toggleReduced} />
    </Fallback>
  );

  return (
    <div className={`app ${reduced ? 'is-reduced' : 'is-film'}`} id="top">
      <a className="skip-link" href={reduced ? '#reading-view' : '#chapter-menu-trigger'}>
        Skip to chapters
      </a>
      <div className="boot-veil" aria-hidden="true">
        <div className="boot-mark">
          <CrownBoot />
          <span>SUBMARINER</span>
        </div>
      </div>
      {webglOk ? (
        <WebGLErrorBoundary fallback={fallback}>
          <SceneCanvas />
        </WebGLErrorBoundary>
      ) : (
        <div className="canvas-host" aria-hidden="true" />
      )}
      {!webglOk ? (
        <Fallback reduced={reduced}>
          <Overlay reduced initialReducedPose={initialPose} onToggleReduced={toggleReduced} />
        </Fallback>
      ) : reduced ? (
        <Overlay reduced initialReducedPose={initialPose} onToggleReduced={toggleReduced} />
      ) : (
        <div className="journey" ref={journeyRef} id="journey">
          <div className="pin-stage" ref={pinRef}>
            <Overlay reduced={false} initialReducedPose={initialPose} onToggleReduced={toggleReduced} />
          </div>
        </div>
      )}
      <div className="sr-only" aria-live="polite" id="live-region" />
    </div>
  );
}

function CrownBoot() {
  return (
    <span style={{ color: '#cba66a', display: 'inline-flex' }}>
      <CrownGlyph size={30} />
    </span>
  );
}
