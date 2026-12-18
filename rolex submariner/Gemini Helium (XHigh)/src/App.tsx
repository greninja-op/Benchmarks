import { useCallback, useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { TOTAL_SCROLL_VH } from './scene/constants';
import { evaluateTimeline, PHASES } from './timeline/masterTimeline';
import type { TimelineState } from './timeline/types';
import { ExperienceCanvas } from './scene/components/ExperienceCanvas';
import type { ProjectedLabel } from './scene/components/SceneController';
import { LuxuryOverlay } from './ui/LuxuryOverlay';
import { EngineeringLabels } from './ui/EngineeringLabels';

gsap.registerPlugin(ScrollTrigger);

const REDUCED_MOTION_POSES = [
  { label: 'Studio arrival', p: 0.06, summary: 'Oystersteel and yellow gold profile in soft white studio light.' },
  { label: 'Date and sapphire optics', p: 0.145, summary: 'Cyclops magnifying lens above the 3 o’clock date aperture.' },
  { label: 'Triplock crown', p: 0.255, summary: 'Unscrewed triple-sealed crown engaged for stop-seconds time setting.' },
  { label: 'Exploded anatomy', p: 0.455, summary: 'Axial separation from sapphire crystal through representative Calibre 3235.' },
  { label: 'Rear architecture', p: 0.52, summary: 'Perpetual rotor, Geneva-striped bridges, balance wheel, and caseback.' },
  { label: 'Chromalight lume', p: 0.68, summary: 'Ice-blue luminescence confined strictly to luminous inserts.' },
  { label: 'Dry surface hold', p: 0.80, summary: 'Complete sealed watch held dry above calm water.' },
  { label: 'Depth and finale', p: 1.0, summary: 'Upright centered signature beneath calm ocean caustics to 300 m.' },
];

function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(
    () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const handler = (e: MediaQueryListEvent) => setReduced(e.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);
  return reduced;
}

export function App() {
  const prefersReducedMotion = usePrefersReducedMotion();
  const trackRef = useRef<HTMLDivElement>(null);
  const targetProgressRef = useRef(0);
  const [uiState, setUiState] = useState<TimelineState>(() =>
    evaluateTimeline(0, { elapsedSeconds: 0, entranceProgress: prefersReducedMotion ? 1 : 0 })
  );
  const [labels, setLabels] = useState<ProjectedLabel[]>([]);
  const [rmPose, setRmPose] = useState(0.06);

  const handleUiUpdate = useCallback((next: TimelineState, nextLabels: ProjectedLabel[]) => {
    setUiState(next);
    setLabels(nextLabels);
  }, []);

  // ScrollTrigger single normalized master timeline (p = 0..1)
  useEffect(() => {
    if (prefersReducedMotion || !trackRef.current) return;

    const trigger = ScrollTrigger.create({
      trigger: trackRef.current,
      start: 'top top',
      end: 'bottom bottom',
      scrub: 0.55,
      onUpdate: (self) => {
        targetProgressRef.current = self.progress;
      },
    });

    // Honor mid-page scroll position on reload immediately
    const syncInitial = () => {
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      const initP = Math.max(0, Math.min(1, window.scrollY / maxScroll));
      targetProgressRef.current = initP;
    };
    syncInitial();

    const onResize = () => {
      ScrollTrigger.refresh();
    };
    window.addEventListener('resize', onResize);

    return () => {
      window.removeEventListener('resize', onResize);
      trigger.kill();
    };
  }, [prefersReducedMotion]);

  const handleJumpToProgress = useCallback(
    (p: number) => {
      if (prefersReducedMotion) {
        targetProgressRef.current = p;
        setRmPose(p);
        return;
      }
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      window.scrollTo({ top: Math.round(p * maxScroll), behavior: 'smooth' });
    },
    [prefersReducedMotion]
  );

  // Reduced-motion accessible view: stable chapter poses with no pinned long scroll
  if (prefersReducedMotion) {
    return (
      <div className="experience-root">
        <ExperienceCanvas
          targetProgressRef={targetProgressRef}
          onUiUpdate={handleUiUpdate}
          forceStaticMode
        />
        <div
          className="reduced-motion-view"
          style={{ position: 'relative', zIndex: 10, background: 'rgba(247,248,250,0.88)', marginTop: '72dvh' }}
        >
          <div className="rm-header">
            <h1 className="rm-title">Submariner</h1>
            <p>
              Reference 126613LB. Select a chapter below to inspect each mechanical state on the
              persistent 3D watch.
            </p>
          </div>
          <div className="rm-chapters">
            {REDUCED_MOTION_POSES.map((item) => (
              <section key={item.label} className="rm-chapter">
                <h2>{item.label}</h2>
                <p>{item.summary}</p>
                <button
                  type="button"
                  className="rm-pose-btn"
                  aria-pressed={Math.abs(rmPose - item.p) < 0.01}
                  onClick={() => handleJumpToProgress(item.p)}
                >
                  Inspect pose
                </button>
              </section>
            ))}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div id="top" className="experience-root">
      <ExperienceCanvas
        targetProgressRef={targetProgressRef}
        onUiUpdate={handleUiUpdate}
      />

      <div className="ui-overlay-layer">
        <LuxuryOverlay state={uiState} onJumpToProgress={handleJumpToProgress} />
        <EngineeringLabels labels={labels} />
      </div>

      {/* Accessible invisible scroll track driving GSAP ScrollTrigger */}
      <main
        ref={trackRef}
        className="scroll-track"
        style={{ height: `${TOTAL_SCROLL_VH}vh` }}
        aria-label="Submariner Date 126613LB interactive product film"
      >
        {PHASES.map((ph) => (
          <section
            key={ph.id}
            id={ph.id}
            className="scroll-chapter-marker"
            style={{ top: `${ph.start * 100}%` }}
          >
            <h2>{ph.title}</h2>
            {ph.captionBody && <p>{ph.captionBody}</p>}
          </section>
        ))}
      </main>
    </div>
  );
}

export default App;
