import { useEffect } from 'react';
import { PHASES } from '../three/timeline';

export function Overlays({ progressRef }: { progressRef: React.MutableRefObject<number> }) {
  useEffect(() => {
    const onScroll = () => {
      const h = document.documentElement;
      const max = h.scrollHeight - h.clientHeight;
      progressRef.current = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
      document.querySelectorAll('[data-phase]').forEach((el) => {
        const id = el.getAttribute('data-phase')!;
        const ph = PHASES.find((p) => p.id === id)!;
        const p = progressRef.current;
        const active = p >= ph.start - 0.015 && p <= ph.end + 0.015;
        (el as HTMLElement).style.opacity = active ? '1' : '0.12';
        (el as HTMLElement).style.transform = active ? 'translateY(0)' : 'translateY(24px)';
      });
      const bar = document.getElementById('progress-bar');
      if (bar) bar.style.transform = `scaleX(${progressRef.current})`;
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [progressRef]);
  return (
    <div className="copy-layer">
      <div className="progress"><div id="progress-bar" /></div>
      <header className="topbar">
        <span className="crown">♛</span>
        <span>SUBMARINER · 126613LB · INDEPENDENT CONCEPT</span>
        <span className="debug" id="debug-state">p=0.000</span>
      </header>
      <section className="hero-spread" data-phase="arrival">
        <p className="eyebrow">01 · Arrival 0–10%</p>
        <h1>SUBMARINER<br /><em>A journey into depth</em></h1>
        <p className="lede">Blue sunray, yellow Rolesor, Cerachrom bezel. One persistent 3D watch — scroll to direct the film.</p>
        <p className="spec">41 mm Oystersteel + 18k gold · Calibre 3235 · 300 m / 1,000 ft</p>
      </section>
      {PHASES.slice(1).map((ph) => (
        <section key={ph.id} className="chapter" data-phase={ph.id}>
          <p className="eyebrow">{ph.id} · {(ph.start * 100).toFixed(0)}–{(ph.end * 100).toFixed(0)}%</p>
          <h2>{ph.title}</h2>
          <p>{ph.copy}</p>
          {ph.id === 'depth' && <p className="depth">300 m / 1,000 ft · Oyster case · Triplock crown</p>}
          {ph.id === 'finale' && <p className="depth">SUBMARINER · blue + gold · the final signature</p>}
          {ph.id === 'explode-front' && (
            <ul className="labels">
              <li>Sapphire crystal · IOR 1.76</li><li>Cerachrom bezel + gold pip</li><li>Hands · Chromalight</li>
              <li>Sunray dial</li><li>Date disc 28→30</li><li>Calibre 3235 · rotor · balance</li>
            </ul>
          )}
        </section>
      ))}
      <footer className="foot">
        <p>Independent concept study. Not affiliated with Rolex SA. Geometry is a researched approximation, not a manufacturer CAD model. No battery, no electronics — mechanical calibre only.</p>
      </footer>
    </div>
  );
}
