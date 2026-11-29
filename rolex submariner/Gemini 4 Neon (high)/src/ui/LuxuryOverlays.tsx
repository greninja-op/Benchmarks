import React, { useMemo } from 'react';
import type { MechanicalSnapshot } from '../timeline/mechanicalState';
import { smootherstep } from '../timeline/mechanicalState';
import type { TimelinePose } from '../timeline/masterTimeline';
import type { ProjectedLabelPoint } from '../scene/SubmarinerScene';

interface LuxuryOverlaysProps {
  mechanical: MechanicalSnapshot;
  pose: TimelinePose;
  labels: ProjectedLabelPoint[];
  entranceProgress: number;
  hideForCleanPlate: boolean;
  reducedMotion: boolean;
  onJumpToProgress: (p: number) => void;
}

const CHAPTERS = [
  { id: 1, title: 'Arrival', p: 0.06 },
  { id: 2, title: 'Date & Cyclops', p: 0.145 },
  { id: 3, title: 'Triplock Crown', p: 0.255 },
  { id: 4, title: 'Cerachrom Bezel', p: 0.32 },
  { id: 5, title: 'Front Anatomy', p: 0.46 },
  { id: 6, title: 'Rear Calibre 3235', p: 0.52 },
  { id: 7, title: 'Chromalight', p: 0.68 },
  { id: 8, title: 'Pre-Dive', p: 0.79 },
  { id: 9, title: 'Water Impact', p: 0.842 },
  { id: 10, title: 'Depth 300 m', p: 0.915 },
  { id: 11, title: 'Submariner', p: 1.0 },
];

const CoronetSvg: React.FC<{ color: string; size?: number }> = ({
  color,
  size = 28,
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 64 64"
    fill={color}
    aria-hidden="true"
    style={{ display: 'block', margin: '0 auto' }}
  >
    <ellipse cx="32" cy="48" rx="14" ry="4.2" />
    <polygon points="21,46 11,22 24,45" />
    <polygon points="26,45 22,16 29,44" />
    <polygon points="30.5,44 32,12 33.5,44" />
    <polygon points="35,44 42,16 38,45" />
    <polygon points="40,45 53,22 43,46" />
    <circle cx="11" cy="20" r="2.7" />
    <circle cx="22" cy="14" r="2.7" />
    <circle cx="32" cy="10" r="2.9" />
    <circle cx="42" cy="14" r="2.7" />
    <circle cx="53" cy="20" r="2.7" />
  </svg>
);

export const LuxuryOverlays: React.FC<LuxuryOverlaysProps> = ({
  mechanical,
  pose,
  labels,
  entranceProgress,
  hideForCleanPlate,
  reducedMotion,
  onJumpToProgress,
}) => {
  const p = mechanical.progress;
  const isDark = pose.environment.isDarkTheme;

  // Collision-free layout for 3D-anchored engineering labels (alternates cleanly along top & bottom bands)
  const laidOutLabels = useMemo(() => {
    const visible = labels.filter((l) => l.visible);
    if (visible.length === 0) return [];
    const sorted = [...visible].sort((a, b) => a.x - b.x);
    const topBandY = 128;
    const bottomBandY =
      typeof window !== 'undefined' ? Math.max(460, window.innerHeight - 135) : 760;

    return sorted.map((item, idx) => {
      const isTop = idx % 2 === 0;
      const colCount = Math.ceil(sorted.length / 2);
      const colIdx = Math.floor(idx / 2);
      const vw = typeof window !== 'undefined' ? window.innerWidth : 1920;
      const marginX = Math.min(180, vw * 0.12);
      const usableW = Math.max(320, vw - marginX * 2);
      const targetX =
        colCount <= 1
          ? vw * 0.5
          : marginX + (colIdx / (colCount - 1)) * usableW;
      const targetY = isTop ? topBandY : bottomBandY;
      return {
        ...item,
        labelX: targetX,
        labelY: targetY,
        isTop,
        staggerDelay: idx * 0.015,
      };
    });
  }, [labels]);

  if (hideForCleanPlate) return null;

  // Opacity envelopes for each editorial section
  const heroEntranceFade = smootherstep(0.25, 0.95, entranceProgress);
  const heroOpacity = heroEntranceFade * (1 - smootherstep(0.068, 0.095, p));
  const dateCaptionOpacity =
    smootherstep(0.105, 0.12, p) * (1 - smootherstep(0.168, 0.182, p));
  const crownCaptionOpacity =
    smootherstep(0.188, 0.205, p) * (1 - smootherstep(0.285, 0.30, p));
  const bezelCaptionOpacity =
    smootherstep(0.302, 0.312, p) * (1 - smootherstep(0.338, 0.352, p));
  const anatomyHeaderOpacity =
    smootherstep(0.375, 0.395, p) * (1 - smootherstep(0.555, 0.578, p));
  const annotationsOpacity =
    p <= 0.495
      ? smootherstep(0.395, 0.43, p) * (1 - smootherstep(0.482, 0.496, p))
      : smootherstep(0.502, 0.515, p) * (1 - smootherstep(0.542, 0.556, p));
  const lumeCaptionOpacity =
    smootherstep(0.625, 0.655, p) * (1 - smootherstep(0.705, 0.722, p));
  const preDiveCaptionOpacity =
    smootherstep(0.745, 0.768, p) * (1 - smootherstep(0.798, 0.812, p));
  const depthRatingOpacity =
    smootherstep(0.885, 0.905, p) * (1 - smootherstep(0.942, 0.96, p));
  const finaleOpacity = smootherstep(0.968, 0.992, p);

  const textColor = isDark ? 'var(--color-ivory)' : 'var(--color-dark-ink)';
  const mutedColor = isDark
    ? 'rgba(244, 245, 242, 0.68)'
    : 'rgba(16, 40, 59, 0.64)';

  return (
    <div
      className={`hud-layer ${isDark ? 'theme-dark' : 'theme-light'}`}
      aria-live="polite"
    >
      {/* Top minimal campaign masthead */}
      <header className="masthead" style={{ color: textColor }}>
        <div className="masthead-brand">
          <span className="masthead-ref">REF. 126613LB</span>
          <span className="masthead-sep" aria-hidden="true" />
          <span className="masthead-sub">YELLOW ROLESOR · 41 MM</span>
        </div>
        <div className="masthead-phase" style={{ color: mutedColor }}>
          <span className="phase-num">
            {String(mechanical.phaseIndex).padStart(2, '0')} / 11
          </span>
          <span className="phase-label">{mechanical.phaseName}</span>
        </div>
      </header>

      {/* PHASE 01: Hero SUBMARINER behind/above rising watch */}
      {heroOpacity > 0.005 && (
        <section
          className="hero-title-block"
          style={{ opacity: heroOpacity }}
          aria-label="Submariner Date 126613LB Hero"
        >
          <div className="hero-coronet">
            <CoronetSvg color="#10283B" size={30} />
          </div>
          <p className="hero-brand">ROLEX</p>
          <h1 className="hero-title">SUBMARINER</h1>
          <p className="hero-tagline">OYSTER PERPETUAL DATE · 41 MM</p>
        </section>
      )}

      {/* Subtle scroll cue on settled hero */}
      {heroOpacity > 0.25 && !reducedMotion && (
        <div className="scroll-cue" style={{ opacity: heroOpacity * 0.85 }}>
          <span>Scroll to explore</span>
          <span className="scroll-cue-line" aria-hidden="true" />
        </div>
      )}

      {/* PHASE 02: Date & Cyclops Optics */}
      {dateCaptionOpacity > 0.005 && (
        <aside
          className="editorial-caption caption-bottom-left"
          style={{ opacity: dateCaptionOpacity, color: textColor }}
        >
          <span className="caption-eyebrow">02 · SAPPHIRE OPTICS</span>
          <h2 className="caption-heading">Cyclops Date Magnification</h2>
          <p className="caption-body" style={{ color: mutedColor }}>
            Scratch-resistant sapphire crystal (IOR 1.76) with 2.5× Cyclops lens
            magnifying the instantaneous date wheel — demonstrating discrete
            indexing ({mechanical.displayedDate}).
          </p>
        </aside>
      )}

      {/* PHASE 03: Triplock Crown & Time Setting */}
      {crownCaptionOpacity > 0.005 && (
        <aside
          className="editorial-caption caption-bottom-left"
          style={{ opacity: crownCaptionOpacity, color: textColor }}
        >
          <span className="caption-eyebrow">03 · WATERPROOF ARCHITECTURE</span>
          <h2 className="caption-heading">Triplock Winding Crown</h2>
          <p className="caption-body" style={{ color: mutedColor }}>
            {mechanical.state === 'CROWN_UNSCREWING' &&
              '18ct yellow gold crown unscrewing along its threaded Oystersteel tube.'}
            {mechanical.state === 'TIME_SETTING' &&
              'Pulled to setting detent — seconds halted for precision linked hand adjustment.'}
            {mechanical.state === 'CROWN_RESEALING' &&
              'Crown resealed against three waterproof zones; normal timekeeping restored.'}
          </p>
        </aside>
      )}

      {/* PHASE 04: Unidirectional Ceramic Bezel */}
      {bezelCaptionOpacity > 0.005 && (
        <aside
          className="editorial-caption caption-bottom-left"
          style={{ opacity: bezelCaptionOpacity, color: textColor }}
        >
          <span className="caption-eyebrow">04 · CERACHROM BEZEL</span>
          <h2 className="caption-heading">Unidirectional 60-Minute Scale</h2>
          <p className="caption-body" style={{ color: mutedColor }}>
            Corrosion-proof blue ceramic insert with gold-coated engraved
            graduations rotating in crisp counterclockwise detents.
          </p>
        </aside>
      )}

      {/* PHASE 05 & 06: Engineering Anatomy Header + 3D Projected Annotations */}
      {anatomyHeaderOpacity > 0.005 && (
        <div
          className="anatomy-header"
          style={{ opacity: anatomyHeaderOpacity }}
        >
          <span className="caption-eyebrow">
            {p < 0.495
              ? '05 · FRONT ANATOMY'
              : '06 · REAR CALIBRE 3235 & REASSEMBLY'}
          </span>
          <h2 className="anatomy-title">
            {p < 0.495
              ? 'Precision Engineered, Layer by Layer'
              : 'Perpetual Automatic Architecture'}
          </h2>
        </div>
      )}

      {annotationsOpacity > 0.01 && laidOutLabels.length > 0 && (
        <div
          className="annotations-layer"
          style={{ opacity: annotationsOpacity }}
          aria-label="Mechanical component annotations"
        >
          <svg className="annotations-svg" width="100%" height="100%">
            {laidOutLabels.map((item) => {
              const elbowY = item.isTop ? item.labelY + 42 : item.labelY - 12;
              return (
                <g key={item.id}>
                  <polyline
                    points={`${item.x},${item.y} ${item.labelX},${elbowY}`}
                    fill="none"
                    stroke="rgba(16, 40, 59, 0.34)"
                    strokeWidth="1"
                  />
                  <circle
                    cx={item.x}
                    cy={item.y}
                    r="3.2"
                    fill="#CBA66A"
                    stroke="#10283B"
                    strokeWidth="1"
                  />
                </g>
              );
            })}
          </svg>
          {laidOutLabels.map((item) => (
            <div
              key={item.id}
              className="annotation-node"
              style={{
                left: `${item.labelX}px`,
                top: `${item.labelY}px`,
              }}
            >
              <span className="annotation-title">{item.label}</span>
              <span className="annotation-sub">{item.subtitle}</span>
            </div>
          ))}
        </div>
      )}

      {/* PHASE 07: Chromalight Darkness */}
      {lumeCaptionOpacity > 0.005 && (
        <aside
          className="editorial-caption caption-bottom-left"
          style={{ opacity: lumeCaptionOpacity, color: '#F4F5F2' }}
        >
          <span className="caption-eyebrow">07 · CHROMALIGHT DISPLAY</span>
          <h2 className="caption-heading">Long-Lasting Blue Luminescence</h2>
          <p
            className="caption-body"
            style={{ color: 'rgba(244, 245, 242, 0.68)' }}
          >
            Luminous inserts in the hour markers, hands, and bezel capsule emit
            a calm ice-blue glow for effortless legibility in complete darkness.
          </p>
        </aside>
      )}

      {/* PHASE 08: Dry Pre-Dive */}
      {preDiveCaptionOpacity > 0.005 && (
        <aside
          className="editorial-caption caption-bottom-left"
          style={{ opacity: preDiveCaptionOpacity, color: '#10283B' }}
        >
          <span className="caption-eyebrow">08 · SEALED FOR DEPTH</span>
          <h2 className="caption-heading">Ready for Immersion</h2>
          <p
            className="caption-body"
            style={{ color: 'rgba(16, 40, 59, 0.72)' }}
          >
            Triplock crown hermetically screwed down. Oystersteel and 18ct
            yellow gold poised above the surface.
          </p>
        </aside>
      )}

      {/* PHASE 10: Depth & Performance — Live HTML 300 m / 1,000 ft */}
      {depthRatingOpacity > 0.005 && (
        <aside
          className="depth-rating-panel"
          style={{ opacity: depthRatingOpacity }}
          aria-label="Water resistance specification"
        >
          <span className="caption-eyebrow">10 · DEPTH &amp; PERFORMANCE</span>
          <div className="depth-hero-stat">
            <span className="depth-meters">300 m</span>
            <span className="depth-feet">/ 1,000 ft</span>
          </div>
          <p className="depth-subtitle">WATER RESISTANCE</p>
          <div className="depth-rule" aria-hidden="true" />
          <ul className="depth-specs-list">
            <li>
              <strong>OYSTER CASE</strong>
              <span>Hermetically sealed 904L Oystersteel &amp; 18ct gold</span>
            </li>
            <li>
              <strong>TRIPLOCK CROWN</strong>
              <span>Triple waterproofness screw-down system</span>
            </li>
            <li>
              <strong>CALIBRE 3235</strong>
              <span>Perpetual mechanical · ~70-hour power reserve</span>
            </li>
          </ul>
        </aside>
      )}

      {/* PHASE 11: Final Signature Reveal */}
      {finaleOpacity > 0.005 && (
        <section
          className="finale-signature"
          style={{ opacity: finaleOpacity }}
          aria-label="Submariner Final Reveal"
        >
          <div className="finale-backdrop-word" aria-hidden="true">
            SUBMARINER
          </div>
          <div className="finale-footer">
            <CoronetSvg color="#CBA66A" size={24} />
            <p className="finale-brand">ROLEX</p>
            <h2 className="finale-title">SUBMARINER</h2>
            <p className="finale-meta">
              OYSTER PERPETUAL DATE · REF. 126613LB · 300 m / 1,000 ft
            </p>
          </div>
        </section>
      )}

      {/* Keyboard-accessible minimal chapter rail */}
      <nav
        className={`chapter-rail ${reducedMotion ? 'rail-expanded' : ''}`}
        aria-label="Experience chapters"
      >
        {CHAPTERS.map((ch) => {
          const active = mechanical.phaseIndex === ch.id;
          return (
            <button
              key={ch.id}
              type="button"
              className={`rail-item ${active ? 'is-active' : ''}`}
              onClick={() => onJumpToProgress(ch.p)}
              aria-label={`Jump to chapter ${ch.id}: ${ch.title}`}
              aria-current={active ? 'step' : undefined}
              title={`${String(ch.id).padStart(2, '0')} · ${ch.title}`}
            >
              <span className="rail-tick" />
              {reducedMotion && <span className="rail-name">{ch.title}</span>}
            </button>
          );
        })}
      </nav>
    </div>
  );
};
