import { PHASES } from '../timeline/masterTimeline';
import type { TimelineState } from '../timeline/types';

interface LuxuryOverlayProps {
  state: TimelineState;
  onJumpToProgress: (p: number) => void;
}

const NAV_ITEMS = [
  { label: 'Arrival', target: 0.06 },
  { label: 'Optics', target: 0.145 },
  { label: 'Crown', target: 0.255 },
  { label: 'Anatomy', target: 0.455 },
  { label: 'Lume', target: 0.68 },
  { label: 'Depth', target: 0.915 },
];

function WatchCoronetSvg({ color }: { color: string }) {
  return (
    <svg
      className="hero-crown-svg"
      viewBox="0 0 64 46"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M20 38 C20 34 44 34 44 38 C44 42 20 42 20 38 Z M22 36 L10 17 L25 32 L19 10 L29 30 L32 6 L35 30 L45 10 L39 32 L54 17 L42 36 Z"
        fill={color}
      />
      <circle cx="9.5" cy="14" r="2.6" fill={color} />
      <circle cx="19" cy="7.5" r="2.6" fill={color} />
      <circle cx="32" cy="3.5" r="2.8" fill={color} />
      <circle cx="45" cy="7.5" r="2.6" fill={color} />
      <circle cx="54.5" cy="14" r="2.6" fill={color} />
    </svg>
  );
}

export function LuxuryOverlay({ state, onJumpToProgress }: LuxuryOverlayProps) {
  const isLightInk = state.environment.inkMode === 'light';
  const inkColor = isLightInk ? 'var(--color-ink-light)' : 'var(--color-ink-dark)';
  const captionPhase = state.typography.activeCaptionPhase
    ? PHASES.find((ph) => ph.id === state.typography.activeCaptionPhase)
    : undefined;

  return (
    <>
      {/* Single-line minimal top header bar */}
      <header className="site-header" style={{ color: inkColor }}>
        <a
          href="#top"
          className="site-brand"
          onClick={(e) => {
            e.preventDefault();
            onJumpToProgress(0.06);
          }}
        >
          <span>Submariner</span>
          <span className="site-brand-ref">126613LB</span>
        </a>

        <nav className="site-nav" aria-label="Chapter navigation">
          {NAV_ITEMS.map((item) => {
            const active =
              Math.abs(state.p - item.target) < 0.06 ||
              (item.label === 'Arrival' && state.p < 0.1) ||
              (item.label === 'Anatomy' && state.p >= 0.36 && state.p < 0.59) ||
              (item.label === 'Depth' && state.p >= 0.87);
            return (
              <button
                key={item.label}
                type="button"
                className="site-nav-btn"
                aria-current={active ? 'true' : undefined}
                onClick={() => onJumpToProgress(item.target)}
              >
                {item.label}
              </button>
            );
          })}
        </nav>
      </header>

      {/* Arrival hero monumental wordmark (PDF p1 & p3) */}
      <div
        className="hero-wordmark"
        style={{
          color: 'var(--color-ink-dark)',
          opacity: state.typography.heroTitleOpacity,
          transform: `translate3d(0, ${state.typography.heroTitleOffsetY.toFixed(1)}px, 0)`,
        }}
        aria-hidden={state.typography.heroTitleOpacity < 0.05}
      >
        <WatchCoronetSvg color="#10283B" />
        <div className="hero-wordmark-brand">Rolex</div>
        <h1 className="hero-wordmark-title">Submariner</h1>
      </div>

      {/* Editorial chapter captions (only shown cleanly in negative space) */}
      {captionPhase && state.typography.captionOpacity > 0.01 && (
        <aside
          className={`chapter-caption ${
            captionPhase.captionAlign === 'right'
              ? 'align-right'
              : captionPhase.captionAlign === 'top-left'
              ? 'align-top-left'
              : ''
          } ${isLightInk ? 'ink-light' : ''}`}
          style={{
            color: inkColor,
            opacity: state.typography.captionOpacity,
          }}
        >
          <h2 className="chapter-caption-title">{captionPhase.captionTitle}</h2>
          <p className="chapter-caption-body">{captionPhase.captionBody}</p>
        </aside>
      )}

      {/* Phase 10 depth rating callout (live HTML per PDF p12) */}
      {state.typography.depthSpecOpacity > 0.01 && (
        <aside
          className="depth-spec"
          style={{
            opacity: state.typography.depthSpecOpacity,
            transform: `translate3d(0, calc(-50% + ${state.typography.depthSpecOffsetY.toFixed(1)}px), 0)`,
          }}
        >
          <div className="depth-spec-value">300 m</div>
          <div className="depth-spec-sub">/ 1,000 ft · Water resistance</div>
          <div className="depth-spec-rule" />
          <div className="depth-spec-list">
            <span>Oyster case · Yellow Rolesor</span>
            <span>Triplock screw-down crown</span>
            <span>Calibre 3235 · ~70 h power reserve</span>
          </div>
        </aside>
      )}

      {/* Phase 11 final signature typography (live HTML per PDF p13) */}
      {state.typography.finaleTitleOpacity > 0.01 && (
        <div
          className="finale-wordmark"
          style={{
            opacity: state.typography.finaleTitleOpacity,
            transform: `translate3d(0, ${state.typography.finaleTitleOffsetY.toFixed(1)}px, 0)`,
          }}
        >
          <WatchCoronetSvg color="#F4F5F2" />
          <div className="finale-wordmark-title">Submariner</div>
          <div className="finale-wordmark-meta">
            Reference 126613LB · 41 mm · Oystersteel and yellow gold · 300 m / 1,000 ft
          </div>
        </div>
      )}

      {/* Minimal scroll progress hairline */}
      <div
        className="timeline-rail"
        style={{
          backgroundColor: isLightInk
            ? 'rgba(244, 245, 242, 0.18)'
            : 'rgba(16, 40, 59, 0.14)',
        }}
        aria-hidden="true"
      >
        <div
          className="timeline-rail-fill"
          style={{ transform: `scaleY(${state.p.toFixed(4)})` }}
        />
      </div>
    </>
  );
}
