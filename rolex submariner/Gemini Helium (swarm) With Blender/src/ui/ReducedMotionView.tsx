import React from 'react';
import { CANONICAL_PHASES, DISCLAIMER_TEXT } from '../timeline/constants';

export const ReducedMotionView: React.FC = () => {
  return (
    <main className="reduced-motion-page">
      <header className="rm-header">
        <p className="rm-kicker">126613LB · YELLOW ROLESOR · REDUCED MOTION MODE</p>
        <h1 className="rm-title">SUBMARINER</h1>
        <p className="rm-lead">
          Static chapter summary presented for reduced-motion accessibility preference.
          Full 3D horological timeline includes 11 canonical chapters across 44 checkpoints.
        </p>
      </header>

      <section className="rm-grid" aria-label="Canonical chapters">
        {CANONICAL_PHASES.map((ph) => (
          <article key={ph.id} className="rm-card">
            <div className="rm-card-meta">
              <span>{String(ph.index + 1).padStart(2, '0')}</span>
              <span>
                {Math.round(ph.range[0] * 100)}–{Math.round(ph.range[1] * 100)}%
              </span>
            </div>
            <h2>{ph.name}</h2>
            <p>{ph.caption}</p>
          </article>
        ))}
      </section>

      <footer className="rm-footer">
        <strong>300 m / 1,000 ft · Water resistance</strong>
        <span>{DISCLAIMER_TEXT}</span>
      </footer>
    </main>
  );
};
