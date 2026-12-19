import React, { useEffect, useState } from 'react';
import { CANONICAL_PHASES } from '../timeline/constants';
import type { QualityPreset } from '../types/watch';

interface MinimalHudProps {
  p: number;
  phaseIndex: number;
  quality: QualityPreset;
  isDark: boolean;
  hidden: boolean;
  onJumpToProgress: (p: number) => void;
  onChangeQuality: (q: QualityPreset) => void;
}

const QUALITY_OPTIONS: Array<{ id: QualityPreset; label: string }> = [
  { id: 'low', label: 'Performance' },
  { id: 'balanced', label: 'Balanced' },
  { id: 'high', label: 'High' },
  { id: 'ultra', label: 'Ultra' },
];

export const MinimalHud: React.FC<MinimalHudProps> = ({
  p,
  phaseIndex,
  quality,
  isDark,
  hidden,
  onJumpToProgress,
  onChangeQuality,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'q' || e.key === 'Q') {
        setMenuOpen((prev) => !prev);
      } else if (e.key === 'ArrowDown' || e.key === 'j' || e.key === 'J') {
        const nextIdx = Math.min(CANONICAL_PHASES.length - 1, phaseIndex + 1);
        const ph = CANONICAL_PHASES[nextIdx];
        onJumpToProgress((ph.range[0] + ph.range[1]) * 0.5);
      } else if (e.key === 'ArrowUp' || e.key === 'k' || e.key === 'K') {
        const prevIdx = Math.max(0, phaseIndex - 1);
        const ph = CANONICAL_PHASES[prevIdx];
        onJumpToProgress(prevIdx === 0 ? 0.06 : (ph.range[0] + ph.range[1]) * 0.5);
      } else if (e.key === 'Home') {
        onJumpToProgress(0);
      } else if (e.key === 'End') {
        onJumpToProgress(1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onJumpToProgress, phaseIndex]);

  if (hidden) return null;

  return (
    <div className={`minimal-hud ${isDark ? 'tone-dark' : 'tone-light'}`}>
      {/* Top-left subtle progress readout */}
      <div className="hud-progress-pill" aria-label={`Progress ${Math.round(p * 100)} percent`}>
        <span className="hud-pct">{String(Math.round(p * 100)).padStart(2, '0')}%</span>
        <span className="hud-track">
          <span className="hud-fill" style={{ width: `${p * 100}%` }} />
        </span>
      </div>

      {/* Top-right discreet luxury quality menu trigger (shortcut: Q) */}
      <div className="hud-quality-wrap">
        <button
          type="button"
          className="hud-icon-btn"
          onClick={() => setMenuOpen((o) => !o)}
          aria-expanded={menuOpen}
          aria-label="Render quality settings (shortcut Q)"
        >
          <span>{quality.toUpperCase()}</span>
          <span className="hud-key">Q</span>
        </button>

        {menuOpen && (
          <div className="hud-quality-menu" role="menu">
            <div className="hud-menu-heading">Render Quality</div>
            {QUALITY_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                role="menuitemradio"
                aria-checked={quality === opt.id}
                className={`hud-menu-item ${quality === opt.id ? 'active' : ''}`}
                onClick={() => {
                  onChangeQuality(opt.id);
                  setMenuOpen(false);
                }}
              >
                {opt.label}
              </button>
            ))}
            <div className="hud-menu-hint">Keys: J / K or ↑ / ↓ chapters</div>
          </div>
        )}
      </div>

      {/* Discreet right-edge chapter dots */}
      <nav className="hud-chapter-dots" aria-label="Chapter navigation">
        {CANONICAL_PHASES.map((ph) => {
          const active = ph.index === phaseIndex;
          return (
            <button
              key={ph.id}
              type="button"
              className={`hud-dot ${active ? 'active' : ''}`}
              aria-label={`Jump to ${ph.name}`}
              title={`${ph.index + 1}. ${ph.name}`}
              onClick={() =>
                onJumpToProgress(
                  ph.index === 0
                    ? 0.06
                    : ph.index === CANONICAL_PHASES.length - 1
                      ? 1.0
                      : (ph.range[0] + ph.range[1]) * 0.5,
                )
              }
            />
          );
        })}
      </nav>
    </div>
  );
};
