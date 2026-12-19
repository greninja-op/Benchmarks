import React from 'react';
import { CANONICAL_PHASES, DISCLAIMER_TEXT, FOOTER_TAGLINE } from '../timeline/constants';
import { clamp01, smoothstep } from '../timeline/math';
import type { TimelineState } from '../types/watch';

interface EditorialOverlayProps {
  state: TimelineState;
  hidden: boolean;
}

/** Compute perceived WCAG relative luminance [0..1] from hex color string. */
export function hexRelativeLuminance(hex: string): number {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return 1;
  const toLin = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  const r = toLin(parseInt(clean.slice(0, 2), 16));
  const g = toLin(parseInt(clean.slice(2, 4), 16));
  const b = toLin(parseInt(clean.slice(4, 6), 16));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export const EditorialOverlay: React.FC<EditorialOverlayProps> = ({ state, hidden }) => {
  if (hidden) return null;

  const { p, phaseIndex, mechanical, environment } = state;
  const phase = CANONICAL_PHASES[phaseIndex] ?? CANONICAL_PHASES[0];

  // Derive contrast theme STRICTLY from actual rendered bottom background luminance
  // so transition stops (p=0.63, p=0.72) NEVER show dark text on dark pixels!
  const bottomLum = hexRelativeLuminance(environment.bgBottom);
  const isDark = bottomLum < 0.36;

  // Hero arrival live HTML title (p = 0.00..0.10): pops cleanly & fast so p=0.03 hits full WCAG AA contrast!
  const heroTitleOpacity =
    p < 0.1 ? (p < 0.01 ? 0.0 : smoothstep(0.0, 0.016, p) * (1 - smoothstep(0.082, 0.1, p))) : 0;

  // Depth rating live HTML text (p = 0.885..0.958)
  const depthTextOpacity =
    p >= 0.885 && p < 0.958
      ? smoothstep(0.885, 0.905, p) * (1 - smoothstep(0.94, 0.958, p))
      : 0;

  // Finale upright signature (p = 0.972..1.00)
  const finaleOpacity = p >= 0.972 ? smoothstep(0.972, 0.992, p) : 0;

  // Hide bottom-left chapter card while callout labels occupy side columns (ZERO overlap!)
  const showingCallouts = state.calloutMode !== 'none' && state.calloutReveal > 0.05;
  const chapterOpacity =
    p >= 0.105 && p <= 0.962 && !showingCallouts
      ? clamp01(Math.min(1, heroTitleOpacity < 0.1 ? 1 : 0))
      : 0;

  // During tight 3 o'clock date macro (p=0.115..0.178), park chapter caption cleanly in
  // top-right empty navy studio so it NEVER covers dial "SUPERLATIVE CHRONOMETER" text!
  const isDateMacro = p >= 0.115 && p < 0.178;

  return (
    <div className={`editorial-overlay ${isDark ? 'tone-dark' : 'tone-light'}`}>
      {/* Hero Arrival Widely Tracked SUBMARINER Title */}
      {heroTitleOpacity > 0.01 && (
        <header
          className="hero-title-lockup"
          style={{ opacity: heroTitleOpacity }}
        >
          <span className="hero-kicker">126613LB · YELLOW ROLESOR</span>
          <h1 className="hero-wordmark">SUBMARINER</h1>
          <p className="hero-subtitle">Interactive Horological Study</p>
        </header>
      )}

      {/* Compact top-center phase header during exploded callout views */}
      {showingCallouts && (
        <div className="explosion-header">
          <span className="chapter-num">{String(phase.index + 1).padStart(2, '0')}</span>
          <span className="explosion-title">{phase.name}</span>
          <span className="explosion-meta">{phase.caption}</span>
        </div>
      )}

      {/* Subtle Editorial Chapter Caption (frosted glass pill ensures WCAG AA over every pixel!) */}
      {chapterOpacity > 0.01 && (
        <aside
          className={`chapter-caption ${isDateMacro ? 'pos-top-right' : ''}`}
          style={{ opacity: chapterOpacity }}
        >
          <div className="chapter-index">
            <span className="chapter-num">{String(phase.index + 1).padStart(2, '0')}</span>
            <span className="chapter-range">
              {Math.round(phase.range[0] * 100)}–{Math.round(phase.range[1] * 100)}%
            </span>
          </div>
          <h2 className="chapter-heading">{phase.name}</h2>
          <p className="chapter-meta">{phase.caption}</p>

          {p >= 0.12 && p < 0.18 && (
            <div className="chapter-telemetry">
              Date Wheel <span>{mechanical.dateNumeral}</span>
            </div>
          )}
          {p >= 0.18 && p < 0.305 && (
            <div className="chapter-telemetry">
              Crown <span>{mechanical.crownState.toUpperCase()}</span> · Seconds{' '}
              <span>{mechanical.secondsHacked ? 'HALTED' : 'TICKING'}</span>
            </div>
          )}
          {p >= 0.305 && p < 0.36 && (
            <div className="chapter-telemetry">
              Bezel CCW <span>{mechanical.bezelClicks % 120} / 120 clicks</span>
            </div>
          )}
          {p >= 0.605 && p < 0.72 && (
            <div className="chapter-telemetry">
              Chromalight <span>#56CFFF</span> ·{' '}
              <span>{mechanical.displayedTime}</span>
            </div>
          )}
          {p >= 0.75 && p < 0.805 && (
            <div className="chapter-telemetry">
              Crown <span>SEALED</span> · Surface <span>DRY AIR GAP</span>
            </div>
          )}
        </aside>
      )}

      {/* Depth / Performance Live HTML Rating (exact strings required by PDF p.12!) */}
      {depthTextOpacity > 0.01 && (
        <section className="depth-callout" style={{ opacity: depthTextOpacity }}>
          <div className="depth-value">300 m / 1,000 ft</div>
          <div className="depth-label">Water resistance</div>
          <p className="depth-note">
            Cinematic representation of the depth rating, not a pressure test.
          </p>
        </section>
      )}

      {/* Upright Underwater Finale Live HTML Signature (PDF p.13!) */}
      {finaleOpacity > 0.01 && (
        <footer className="finale-signature" style={{ opacity: finaleOpacity }}>
          <h1 className="finale-wordmark">SUBMARINER</h1>
          <div className="finale-meta">
            <span>126613LB</span>
            <span className="gold-dot">·</span>
            <span>300 m / 1,000 ft</span>
          </div>
          <p className="finale-disclaimer">{DISCLAIMER_TEXT}</p>
        </footer>
      )}

      {/* Persistent bottom legal tagline inside subtle WCAG-AA frosted strip */}
      <div className="concept-footer">
        <span className="footer-chip">{FOOTER_TAGLINE}</span>
        {p < 0.97 && <span className="footer-chip footer-sep">{DISCLAIMER_TEXT}</span>}
      </div>
    </div>
  );
};
