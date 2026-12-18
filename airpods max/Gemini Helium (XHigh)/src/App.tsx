import { useCallback, useEffect, useRef, useState } from 'react';
import Lenis from 'lenis';
import { CalloutOverlay } from './components/CalloutOverlay';
import { FinishPicker } from './components/FinishPicker';
import { Header } from './components/Header';
import { ScrollSections } from './components/ScrollSections';
import { type StageId } from './scene/choreography';
import type { FinishId } from './scene/finishes';
import { SceneController, type CalloutDomRef } from './scene/SceneController';

export function App() {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const progressBarRef = useRef<HTMLDivElement | null>(null);
  const controllerRef = useRef<SceneController | null>(null);
  const pendingCalloutRefs = useRef<CalloutDomRef[] | null>(null);
  const lenisRef = useRef<Lenis | null>(null);

  const [scrolled, setScrolled] = useState(false);
  const [activeStage, setActiveStage] = useState<StageId>('hero');
  const [activeFinishId, setActiveFinishId] = useState<FinishId>('silver');
  const [isAutoFinish, setIsAutoFinish] = useState(true);

  const handleCalloutRefsReady = useCallback((refs: CalloutDomRef[]) => {
    pendingCalloutRefs.current = refs;
    controllerRef.current?.setCalloutRefs(refs);
  }, []);

  const handleSelectFinish = useCallback((id: FinishId) => {
    setIsAutoFinish(false);
    setActiveFinishId(id);
    controllerRef.current?.setPinnedFinish(id);
  }, []);

  const handleToggleAuto = useCallback(() => {
    setIsAutoFinish((prev) => {
      const next = !prev;
      controllerRef.current?.setPinnedFinish(next ? null : activeFinishId);
      return next;
    });
  }, [activeFinishId]);

  const handleJumpTo = useCallback((selector: string) => {
    const el = document.querySelector<HTMLElement>(selector);
    if (!el) return;
    if (lenisRef.current) {
      // Land nicely inside each stage window so animations settle cleanly
      const offsetMap: Record<string, number> = {
        '#stage-hero': 0,
        '#stage-finishes': el.offsetTop + el.offsetHeight * 0.25,
        '#stage-controls': el.offsetTop + el.offsetHeight * 0.45,
        '#stage-canopy': el.offsetTop + el.offsetHeight * 0.35,
        '#stage-exploded': el.offsetTop + el.offsetHeight * 0.48,
        '#stage-case': document.documentElement.scrollHeight - window.innerHeight,
      };
      const targetY = offsetMap[selector] ?? el.offsetTop;
      lenisRef.current.scrollTo(targetY, { duration: 1.25 });
    } else {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  }, []);

  useEffect(() => {
    if (!stageRef.current) return;

    const controller = new SceneController(stageRef.current, {
      onStageChange: (stage) => {
        setActiveStage(stage);
      },
      onActiveFinishChange: (finishId) => {
        setActiveFinishId(finishId);
      },
      onProgressUpdate: (progress) => {
        if (progressBarRef.current) {
          progressBarRef.current.style.transform = `scaleX(${progress.toFixed(4)})`;
        }
        setScrolled(progress > 0.015);
      },
    });
    controllerRef.current = controller;
    if (pendingCalloutRefs.current) {
      controller.setCalloutRefs(pendingCalloutRefs.current);
    }

    // Smooth Lenis inertia scroll synced seamlessly to SceneController
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const lenis = new Lenis({
      duration: prefersReduced ? 0 : 1.05,
      smoothWheel: !prefersReduced,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
    });
    lenisRef.current = lenis;

    const computeScrollProgress = () => {
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      const y = window.scrollY || document.documentElement.scrollTop || 0;
      controller.setScrollProgress(y / maxScroll);
    };

    let rafId = 0;
    const raf = (time: number) => {
      lenis.raf(time);
      computeScrollProgress();
      rafId = requestAnimationFrame(raf);
    };
    rafId = requestAnimationFrame(raf);

    const onNativeScroll = () => computeScrollProgress();
    window.addEventListener('scroll', onNativeScroll, { passive: true });
    window.addEventListener('resize', onNativeScroll);

    // Expose tiny debug hook for deterministic visual inspection
    (window as unknown as { __airpodsScrollTo?: (p: number) => void }).__airpodsScrollTo = (
      p: number
    ) => {
      const clamped = Math.max(0, Math.min(1, p));
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      lenis.scrollTo(clamped * maxScroll, { immediate: true });
      controller.setScrollProgress(clamped);
    };

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', onNativeScroll);
      window.removeEventListener('resize', onNativeScroll);
      lenis.destroy();
      controller.dispose();
      controllerRef.current = null;
      lenisRef.current = null;
    };
  }, []);

  const hideFinishDock = activeStage === 'controls' || activeStage === 'exploded';

  return (
    <>
      <div className="studio-backdrop" aria-hidden="true" />
      <div className="webgl-stage" ref={stageRef} aria-hidden="true" />

      <Header
        scrolled={scrolled}
        activeStage={activeStage}
        progressRef={progressBarRef}
        onJumpTo={handleJumpTo}
      />

      <CalloutOverlay onRefsReady={handleCalloutRefsReady} />

      <ScrollSections activeStage={activeStage} onJumpTo={handleJumpTo} />

      <FinishPicker
        activeFinishId={activeFinishId}
        isAuto={isAutoFinish}
        hidden={hideFinishDock}
        onSelectFinish={handleSelectFinish}
        onToggleAuto={handleToggleAuto}
      />
    </>
  );
}
