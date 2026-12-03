import { useCallback, useEffect, useRef, useState } from 'react';
import { Experience } from './Experience';
import { PHASES, clamp01, phaseAt, pulse } from './timeline';
import { initialDebugControls, type RuntimeSnapshot } from './debug';
import './styles.css';

const SCROLL_HEIGHT = 1700;

const COPY: Record<string, { title: string; body: string; detail?: string; align: 'left' | 'right' | 'center' }> = {
  arrival: { title: 'Submariner', body: 'Oyster Perpetual Date · 41 mm · Yellow Rolesor', align: 'center' },
  date: { title: 'Date, in focus.', body: 'Sapphire crystal and a Cyclops lens bring the date into precise relief.', detail: '28 → 29 → 30', align: 'left' },
  crown: { title: 'Time, set by hand.', body: 'The Triplock crown unscrews, releases the movement and seals again before the descent.', detail: 'Screw-down crown · Calibre 3235', align: 'right' },
  bezel: { title: 'Sixty minutes. One direction.', body: 'A blue Cerachrom insert turns in measured increments above a stationary dial.', detail: 'Unidirectional rotatable bezel', align: 'left' },
  'front-explosion': { title: 'Every layer, considered.', body: 'Crystal, ceramic, dial and calendar separate along their assembly axes.', detail: 'Front assembly · interactive inspection', align: 'left' },
  'rear-explosion': { title: 'Mechanical by nature.', body: 'A representative view of the self-winding architecture, followed by complete reassembly.', detail: 'Calibre 3235 · Approximately 70-hour power reserve', align: 'right' },
  chromalight: { title: 'Light, held in reserve.', body: 'Chromalight appears only where it belongs: on the hands, hour markers and bezel pip.', detail: 'Long-lasting blue luminescence', align: 'left' },
  'pre-dive': { title: 'Before the descent.', body: 'The crown is sealed. The complete Oyster bracelet hangs above a calm surface.', detail: 'Dry pre-dive preparation', align: 'right' },
  'water-entry': { title: 'The moment of entry.', body: 'One continuous movement crosses the surface, from studio air to ocean blue.', detail: 'Surface deformation · deterministic water study', align: 'left' },
  underwater: { title: '300 m / 1,000 ft', body: 'Water resistance', detail: 'A cinematic expression of depth, not a pressure-test demonstration.', align: 'left' },
  finale: { title: 'Submariner', body: 'Reference 126613LB', detail: 'Oystersteel and yellow gold · Blue dial · 300 m', align: 'center' },
};

function themeFor(p: number) {
  if ((p >= 0.13 && p < 0.36) || (p >= 0.62 && p < 0.72) || p >= 0.855) return 'dark';
  if (p >= 0.78 && p < 0.855) return 'water';
  return 'light';
}

export function App() {
  const targetProgress = useRef(0);
  const progress = useRef(0);
  const elapsed = useRef(42);
  const entrance = useRef(0);
  const debug = useRef(initialDebugControls());
  const runtime = useRef<RuntimeSnapshot | null>(null);
  const restored = useRef(false);
  const [uiProgress, setUiProgress] = useState(0);
  const [ready, setReady] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => {
      setReducedMotion(query.matches);
      document.body.classList.toggle('reduced-motion', query.matches);
      if (query.matches) entrance.current = 1;
    };
    update();
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);

  useEffect(() => {
    let frame = 0;
    if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
    let saved = 0;
    if (!restored.current) {
      saved = Number(sessionStorage.getItem('submariner-scroll-progress-v1') ?? 0);
      restored.current = true;
    }
    let restoring = saved > 0.001 && !reducedMotion;
    const update = () => {
      frame = 0;
      if (restoring) return;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const raw = clamp01(max > 0 ? window.scrollY / max : 0);
      targetProgress.current = reducedMotion ? Math.round(raw * 20) / 20 : raw;
      sessionStorage.setItem('submariner-scroll-progress-v1', String(raw));
      setUiProgress(raw);
      document.documentElement.dataset.theme = themeFor(raw);
    };
    const request = () => { if (!frame) frame = requestAnimationFrame(update); };
    if (restoring) {
      requestAnimationFrame(() => {
        const max = document.documentElement.scrollHeight - window.innerHeight;
        window.scrollTo({ top: saved * max, behavior: 'auto' });
        requestAnimationFrame(() => { restoring = false; update(); });
      });
    } else {
      update();
    }
    window.addEventListener('scroll', request, { passive: true });
    window.addEventListener('resize', request);
    return () => {
      window.removeEventListener('scroll', request);
      window.removeEventListener('resize', request);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [reducedMotion]);

  const handleRuntime = useCallback((snapshot: RuntimeSnapshot) => {
    runtime.current = snapshot;
    if (!ready) setReady(true);
  }, [ready]);

  const seek = (value: number) => {
    const top = clamp01(value) * (document.documentElement.scrollHeight - window.innerHeight);
    window.scrollTo({ top, behavior: reducedMotion ? 'auto' : 'smooth' });
  };

  const currentPhase = phaseAt(uiProgress);
  const heroOpacity = pulse(uiProgress, 0, 0.107, 0.012);
  const finalOpacity = clamp01((uiProgress - 0.965) / 0.025);

  return (
    <>
      <a className="skip-link" href="#story">Skip to the product story</a>
      <div className={`loader ${ready ? 'loader-hidden' : ''}`} aria-hidden={ready}>
        <span>SUBMARINER</span>
        <i />
      </div>

      <header className="site-header">
        <a className="wordmark" href="#arrival" onClick={(event) => { event.preventDefault(); seek(0); }} aria-label="Submariner, return to opening">
          <span className="wordmark-crown" aria-hidden="true">♛</span>
          <span>ROLEX</span>
        </a>
        <div className="header-reference">Submariner Date <strong>126613LB</strong></div>
        <div className="header-chapter" aria-live="polite">{currentPhase.title}</div>
      </header>

      <div className="canvas-wrap" aria-hidden="false">
        <Experience
          targetProgress={targetProgress}
          progress={progress}
          elapsed={elapsed}
          entrance={entrance}
          debug={debug}
          reducedMotion={reducedMotion}
          onRuntime={handleRuntime}
        />
      </div>

      <div className="hero-title" style={{ opacity: heroOpacity }} aria-hidden="true">
        <span>SUBMARINER</span>
        <small>A journey into depth</small>
      </div>
      <div className="final-title" style={{ opacity: finalOpacity }} aria-hidden="true">SUBMARINER</div>

      <nav className="chapter-nav" aria-label="Product story chapters">
        {PHASES.map((phase) => (
          <button
            key={phase.id}
            className={currentPhase.id === phase.id ? 'active' : ''}
            aria-label={`${phase.title}, ${Math.round(phase.start * 100)} percent`}
            aria-current={currentPhase.id === phase.id ? 'step' : undefined}
            onClick={() => seek(phase.start + 0.0001)}
          />
        ))}
      </nav>

      <main id="story" className="story">
        {PHASES.map((phase, index) => {
          const copy = COPY[phase.id];
          return (
            <section
              className={`chapter chapter-${copy.align}`}
              id={phase.id}
              key={phase.id}
              style={{ height: `${(phase.end - phase.start) * SCROLL_HEIGHT}vh` }}
              aria-labelledby={`${phase.id}-heading`}
            >
              <div className="chapter-inner">
                <div className="chapter-copy">
                  {index === 0 ? <h1 id={`${phase.id}-heading`}>{copy.title}</h1> : <h2 id={`${phase.id}-heading`}>{copy.title}</h2>}
                  <p>{copy.body}</p>
                  {copy.detail && <span className="chapter-detail">{copy.detail}</span>}
                </div>
              </div>
            </section>
          );
        })}
      </main>

      <footer className="fallback-note" style={{ opacity: finalOpacity }}>
        <p>Representative procedural movement geometry. Product specifications follow the supplied production brief; no manufacturer CAD data is claimed.</p>
      </footer>
    </>
  );
}
