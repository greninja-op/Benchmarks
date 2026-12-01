import React, { useEffect, useMemo, useState } from 'react';
import { PHASE_RANGES, PhaseId, TimelineEvaluation } from '../timeline/masterTimeline';
import { ProjectedAnchor } from '../three/SubmarinerWatch';

interface OverlayUIProps {
  ev: TimelineEvaluation;
  anchors: ProjectedAnchor[];
  showAnnotations: boolean;
  cleanPlate?: boolean;
  reducedMotion: boolean;
  onSelectProgress: (p: number) => void;
}

const PHASE_COPY: Record<PhaseId, { kicker: string; title: string; body: string }> = {
  PHASE_01_ARRIVAL: {
    kicker: '01 · Oystersteel & 18 ct Yellow Gold',
    title: 'Submariner Date 126613LB',
    body: 'Crafted in yellow Rolesor with a royal blue sunray dial and unidirectional Cerachrom bezel.',
  },
  PHASE_02_DATE_OPTICS: {
    kicker: '02 · Sapphire & Cyclops Lens',
    title: 'Instantaneous Date Optics',
    body: 'Scratch-resistant sapphire with an integrated convex Cyclops lens magnifying the 31-day calendar aperture.',
  },
  PHASE_03_CROWN_SETTING: {
    kicker: '03 · Triplock Waterproofness',
    title: 'Triple-Sealed Winding Crown',
    body: 'Screw-down 18 ct yellow gold crown with triple gasket zones, stop-seconds hacking, and precision setting.',
  },
  PHASE_04_BEZEL_TRANSITION: {
    kicker: '04 · Cerachrom Ceramic',
    title: '120-Click Dive Bezel',
    body: 'Unidirectional counterclockwise rotation with gold-coated engraved 60-minute graduations.',
  },
  PHASE_05_FRONT_EXPLODED: {
    kicker: '05 · Modular Architecture',
    title: 'Front Exploded Assembly',
    body: 'Axial separation of crystal, bezel, central hand stack, dial, calendar ring, and mechanical core.',
  },
  PHASE_06_REAR_REASSEMBLY: {
    kicker: '06 · Calibre 3235',
    title: 'Self-Winding Architecture',
    body: 'Representative visualization of the Perpetual rotor, bridges, gear train, and 4 Hz balance assembly.',
  },
  PHASE_07_CHROMALIGHT: {
    kicker: '07 · Chromalight Display',
    title: 'Long-Lasting Blue Lume',
    body: 'Luminous material confined strictly to the bezel pip, hour markers, and hands in deep darkness.',
  },
  PHASE_08_PRE_DIVE: {
    kicker: '08 · Sealed & Ready',
    title: 'Oyster Case & Glidelock Bracelet',
    body: 'Crown locked down and three-piece Oyster bracelet secured prior to immersion.',
  },
  PHASE_09_WATER_IMPACT: {
    kicker: '09 · Moment of Impact',
    title: 'Entering the Element',
    body: 'Hermetic sapphire, caseback, and Triplock sealing cross cleanly through the air-water boundary.',
  },
  PHASE_10_UNDERWATER_DEPTH: {
    kicker: '10 · Deep Sea Rating',
    title: 'Engineered for Depth',
    body: 'Cinematic study of the 300-meter waterproof specification beneath filtered ocean light.',
  },
  PHASE_11_FINAL_SIGNATURE: {
    kicker: '11 · Reference 126613LB',
    title: 'The Submariner',
    body: '41 mm Oystersteel & yellow gold · Calibre 3235 · 70-hour reserve · 300 m / 1,000 ft.',
  },
};

interface PlacedAnnotation extends ProjectedAnchor {
  cardX: number;
  cardY: number;
  cardW: number;
  cardH: number;
  edgeY: number;
}

function hexLuminance(hex: string): number {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return 1;
  const r = parseInt(clean.slice(0, 2), 16) / 255;
  const g = parseInt(clean.slice(2, 4), 16) / 255;
  const b = parseInt(clean.slice(4, 6), 16) / 255;
  const lin = (c: number) => (c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

function resolveAnnotationCollisions(
  anchors: ProjectedAnchor[],
  vw: number,
  vh: number
): PlacedAnnotation[] {
  const isCompact = vw < 1200;
  const maxCardW = vw < 700 ? 128 : isCompact ? 152 : 210;
  const baseStem = isCompact ? 54 : 64;
  const placed: PlacedAnnotation[] = [];

  const visible = anchors.filter((a) => a.visible);
  if (visible.length === 0) return placed;

  // Estimate watch/bracelet envelope bounds from projected anchors so labels stay clear of bracelet links & bezel
  const minY = Math.min(...visible.map((v) => v.y));
  const maxY = Math.max(...visible.map((v) => v.y));
  const minX = Math.min(...visible.map((v) => v.x));
  const maxX = Math.max(...visible.map((v) => v.x));
  const caseSpanPx = Math.max(80, maxY - minY);
  const braceletClearTop = Math.max(24, minY - caseSpanPx * 0.72);
  const braceletClearBot = Math.min(vh - 24, maxY + caseSpanPx * 0.72);

  // Process left-to-right for deterministic stable layout
  visible.sort((a, b) => a.x - b.x);

  for (const a of visible) {
    const estW = Math.min(
      maxCardW,
      Math.max(114, a.label.length * 7.2 + 22, a.subtitle.length * 5.2 + 20)
    );
    const estH = a.subtitle ? (isCompact && a.subtitle.length > 22 ? 52 : 44) : 28;
    const isBottom = Boolean(a.alignBottom);

    let cx = Math.min(vw - estW / 2 - 14, Math.max(estW / 2 + 14, a.x));
    let cy = isBottom ? a.y + baseStem + estH / 2 : a.y - baseStem - estH / 2;

    // Push cards strictly clear of the full watch + bracelet loop envelope
    const insideStackX = a.x >= minX - 24 && a.x <= maxX + 24;
    if (!isBottom && insideStackX) {
      cy = Math.min(cy, braceletClearTop - estH / 2 - 8);
    } else if (isBottom && insideStackX) {
      cy = Math.max(cy, braceletClearBot + estH / 2 + 8);
    }
    if (a.id === 'crown' && a.x > (minX + maxX) * 0.5) {
      cx = Math.min(vw - estW / 2 - 14, a.x + (isCompact ? 18 : 64));
    }

    const overlapsAny = (x: number, y: number) =>
      placed.some((p) => {
        const padX = 18;
        const padY = 14;
        return (
          Math.abs(x - p.cardX) < (estW + p.cardW) / 2 + padX &&
          Math.abs(y - p.cardY) < (estH + p.cardH) / 2 + padY
        );
      });

    // Resolve any collision cleanly: exhaust horizontal side-by-side slots first so leader lines never cross stacked cards
    let resolved = false;
    for (let stepIdx = 1; stepIdx <= 5 && overlapsAny(cx, cy); stepIdx++) {
      const shiftMag = stepIdx * (estW * 0.56 + 18);
      const firstDir = cx > vw * 0.5 ? -1 : 1;
      for (const dirX of [firstDir, -firstDir]) {
        const candX = Math.min(vw - estW / 2 - 14, Math.max(estW / 2 + 14, a.x + dirX * shiftMag));
        if (!overlapsAny(candX, cy)) {
          cx = candX;
          resolved = true;
          break;
        }
      }
      if (resolved) break;
    }
    for (let iter = 0; iter < 12 && overlapsAny(cx, cy); iter++) {
      const stepY = (Math.floor(iter / 2) + 1) * (estH + 16);
      const candY = isBottom
        ? Math.min(vh - estH / 2 - 14, cy + stepY)
        : Math.max(estH / 2 + 14, cy - stepY);
      if (!overlapsAny(cx, candY)) {
        cy = candY;
        break;
      }
      const dirX = iter % 2 === 0 ? 1 : -1;
      const candX = Math.min(vw - estW / 2 - 14, Math.max(estW / 2 + 14, a.x + dirX * (estW * 0.65)));
      if (!overlapsAny(candX, candY)) {
        cx = candX;
        cy = candY;
        break;
      }
      cy = candY;
    }

    cy = Math.min(vh - estH / 2 - 14, Math.max(estH / 2 + 14, cy));
    const edgeY = cy > a.y ? cy - estH / 2 : cy + estH / 2;

    placed.push({
      ...a,
      cardX: cx,
      cardY: cy,
      cardW: estW,
      cardH: estH,
      edgeY,
    });
  }

  return placed;
}

export const OverlayUI: React.FC<OverlayUIProps> = ({
  ev,
  anchors,
  showAnnotations,
  cleanPlate = false,
  reducedMotion,
  onSelectProgress,
}) => {
  if (cleanPlate) return null;
  const copy = PHASE_COPY[ev.phase];
  const topLum = hexLuminance(ev.bgTopColor);
  const botLum = hexLuminance(ev.bgBottomColor);
  const isDarkBg =
    topLum < 0.28 ||
    ev.environmentMode === 'BLUE_OPTICS' ||
    ev.environmentMode === 'NAVY_CROWN' ||
    ev.environmentMode === 'UNDERWATER_OCEAN' ||
    ev.p >= 0.84;

  // Bottom-left caption sits over the dark water zone once water plane enters (p >= 0.765) or whenever lower studio darkens
  const captionOnDark = isDarkBg || botLum < 0.28 || ev.p >= 0.765;
  const navOnDark = isDarkBg || (topLum + botLum) * 0.5 < 0.28 || ev.p >= 0.81;

  const inkColor = isDarkBg ? 'var(--text-ivory)' : 'var(--text-dark)';
  const captionInk = captionOnDark ? 'var(--text-ivory)' : 'var(--text-dark)';
  const navInk = navOnDark ? 'var(--text-ivory)' : 'var(--text-dark)';

  const [viewport, setViewport] = useState<{ vw: number; vh: number }>(() => ({
    vw: typeof window !== 'undefined' ? window.innerWidth : 1920,
    vh: typeof window !== 'undefined' ? window.innerHeight : 1080,
  }));

  useEffect(() => {
    const onResize = () => {
      setViewport({ vw: window.innerWidth, vh: window.innerHeight });
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const { vw, vh } = viewport;

  const arrangedAnchors = useMemo(
    () =>
      showAnnotations && ev.annotationsOpacity > 0.02
        ? resolveAnnotationCollisions(anchors, vw, vh)
        : [],
    [anchors, showAnnotations, ev.annotationsOpacity, vw, vh]
  );

  const showEditorialCaption =
    ev.p >= 0.105 &&
    ev.p < 0.865 &&
    !(ev.p >= 0.39 && ev.p <= 0.57) &&
    !(ev.p >= 0.635 && ev.p <= 0.715);

  const captionPosClass =
    ev.phase === 'PHASE_02_DATE_OPTICS' || ev.phase === 'PHASE_03_CROWN_SETTING'
      ? 'caption-top-right'
      : ev.phase === 'PHASE_04_BEZEL_TRANSITION' && ev.p < 0.34
        ? 'caption-top-left'
        : '';

  return (
    <div className="overlay-root" style={{ color: inkColor }}>
      {/* Phase 01 Hero Title */}
      {ev.heroTitleOpacity > 0.01 && (
        <header
          className="hero-title-layer"
          style={{ opacity: ev.heroTitleOpacity }}
          aria-hidden={ev.heroTitleOpacity < 0.1}
        >
          <div className="hero-eyebrow">Oyster Perpetual · Ref. 126613LB</div>
          <h1 className="hero-wordmark">SUBMARINER</h1>
          <div className="hero-subline">Yellow Rolesor · Calibre 3235 · 300 m</div>
        </header>
      )}

      {ev.heroTitleOpacity > 0.5 && !reducedMotion && (
        <div
          className="scroll-cue"
          style={{ opacity: Math.max(0, 1 - ev.p / 0.05) * ev.heroTitleOpacity }}
          aria-hidden="true"
        >
          <span>Scroll to Explore</span>
          <div className="scroll-cue-line" />
        </div>
      )}

      {/* Phase 05-06 Projected Engineering Annotations with dynamic non-overlapping leader lines */}
      {arrangedAnchors.length > 0 && (
        <div
          className="annotations-layer"
          style={{ opacity: ev.annotationsOpacity }}
          aria-label="Watch mechanical component annotations"
        >
          <svg className="annotations-leaders" width={vw} height={vh} aria-hidden="true">
            {arrangedAnchors.map((a, idx) => {
              const itemOpacity = Math.min(
                1,
                Math.max(0, (ev.annotationsOpacity - idx * 0.05) * 1.45)
              );
              return (
                <g key={a.id} style={{ opacity: itemOpacity }}>
                  <line
                    x1={a.x}
                    y1={a.y}
                    x2={a.cardX}
                    y2={a.edgeY}
                    stroke="rgba(16, 40, 59, 0.45)"
                    strokeWidth="1"
                  />
                  <circle cx={a.x} cy={a.y} r="2.6" fill="#10283B" />
                </g>
              );
            })}
          </svg>

          {arrangedAnchors.map((a, idx) => (
            <div
              key={a.id}
              className="annotation-card-wrap"
              style={{
                left: `${a.cardX.toFixed(1)}px`,
                top: `${a.cardY.toFixed(1)}px`,
                maxWidth: `${a.cardW}px`,
                opacity: Math.min(1, Math.max(0, (ev.annotationsOpacity - idx * 0.05) * 1.45)),
              }}
            >
              <div className="annotation-card">
                <div className="annotation-title">{a.label}</div>
                {a.subtitle && <div className="annotation-sub">{a.subtitle}</div>}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Restrained Editorial Phase Caption */}
      {showEditorialCaption && (
        <aside
          className={`chapter-caption ${captionPosClass} ${captionOnDark ? 'on-dark' : ''}`}
          style={{
            opacity: ev.chapterCardOpacity,
            color: captionInk,
          }}
        >
          <div className="chapter-index">{copy.kicker}</div>
          <h2 className="chapter-heading">{copy.title}</h2>
          <p className="chapter-body">{copy.body}</p>
        </aside>
      )}

      {/* Phase 10 Depth & Water Resistance Rating (HTML Typography) */}
      {ev.depthRatingOpacity > 0.01 && (
        <section
          className="depth-rating-layer"
          style={{ opacity: ev.depthRatingOpacity }}
          aria-label="Water resistance specifications"
        >
          <p className="depth-metric">
            300<span>m</span>
          </p>
          <p className="depth-submetric">/ 1,000 ft</p>
          <div className="depth-kicker">Water Resistance</div>
          <ul className="depth-specs-list">
            <li>
              <span className="depth-spec-name">Oyster Case</span>
              <span className="depth-spec-desc">41 mm Oystersteel middle case &amp; screw-down caseback</span>
            </li>
            <li>
              <span className="depth-spec-name">Triplock Crown</span>
              <span className="depth-spec-desc">Three-zone waterproofness system in 18 ct yellow gold</span>
            </li>
            <li>
              <span className="depth-spec-name">Calibre 3235</span>
              <span className="depth-spec-desc">Self-winding mechanical · approx. 70-hour power reserve</span>
            </li>
          </ul>
        </section>
      )}

      {/* Phase 11 Final Signature */}
      {ev.finaleTitleOpacity > 0.01 && (
        <section
          className="finale-layer"
          style={{ opacity: ev.finaleTitleOpacity }}
          aria-label="Submariner final signature"
        >
          <div className="finale-ref">Oyster Perpetual · Ref. 126613LB</div>
          <h2 className="finale-wordmark">SUBMARINER</h2>
          <div className="finale-meta">300 m / 1,000 ft · Calibre 3235</div>
        </section>
      )}

      {/* Keyboard-Accessible Side Chapter Rail */}
      {!reducedMotion && (
        <nav className="chapter-nav" aria-label="Story chapters" style={{ color: navInk }}>
          {PHASE_RANGES.map((ph) => {
            const active = ev.phase === ph.id;
            return (
              <button
                key={ph.id}
                type="button"
                className="chapter-dot-btn"
                aria-current={active ? 'step' : undefined}
                aria-label={`Jump to ${ph.label}`}
                onClick={() => onSelectProgress(ph.checkpoint)}
              >
                <span className="chapter-dot-label">{ph.shortTitle}</span>
                <span className="chapter-dot-pip" />
              </button>
            );
          })}
        </nav>
      )}

      {/* Reduced-Motion Stable Chapter Bar */}
      {reducedMotion && (
        <nav className="reduced-motion-bar" aria-label="Chapter selector">
          {PHASE_RANGES.map((ph) => {
            const active = ev.phase === ph.id;
            return (
              <button
                key={ph.id}
                type="button"
                className="reduced-motion-btn"
                aria-current={active ? 'step' : undefined}
                onClick={() => onSelectProgress(ph.checkpoint)}
              >
                {ph.shortTitle}
              </button>
            );
          })}
        </nav>
      )}
    </div>
  );
};
