import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  PHASES,
  phaseAt,
  phasePresence,
  smoothstep,
  lerp,
  clamp01,
  type PhaseDef,
  type PhaseId,
} from '../timeline/phases';
import {
  effectiveProgress,
  finishIntro,
  runtime,
} from '../timeline/runtime';
import { seekToProgress, setPose as setLockedPose } from '../timeline/navigation';
import { bezelStateAt, crownStateAt, dateStateAt, stateAt } from '../timeline/mechanics';
import { environmentAt } from '../timeline/choreography';
import { Annotations } from './Annotations';
import { ArrowRightGlyph, CloseGlyph, CrownGlyph } from './icons';

const LAYOUT: Record<PhaseId, string> = {
  arrival: 'hero',
  optics: 'left-bottom',
  crown: 'left-bottom',
  bezel: 'left-bottom',
  anatomy: 'left-top',
  architecture: 'left-top',
  chromalight: 'left-mid',
  predive: 'left-top',
  impact: 'left-top',
  depth: 'left-top',
  finale: 'finale',
};

const PANEL_THEME: Record<PhaseId, 'light' | 'dark'> = {
  arrival: 'light',
  optics: 'dark',
  crown: 'dark',
  bezel: 'dark',
  anatomy: 'light',
  architecture: 'light',
  chromalight: 'dark',
  predive: 'light',
  impact: 'dark',
  depth: 'dark',
  finale: 'dark',
};

/** Representative pose for each chapter, used by Chapter Index and Calm view. */
export const POSE_TARGETS: Record<PhaseId, number> = {
  arrival: 0.06,
  optics: 0.14,
  crown: 0.235,
  bezel: 0.321,
  anatomy: 0.448,
  architecture: 0.522,
  chromalight: 0.684,
  predive: 0.795,
  impact: 0.842,
  depth: 0.912,
  finale: 0.996,
};

const EYEBROW: Partial<Record<PhaseId, string>> = {};

function toneForPose(p: number): 'light' | 'dark' {
  return p < 0.098 || (p >= 0.335 && p < 0.601) || (p >= 0.715 && p < 0.822) ? 'light' : 'dark';
}

function ChapterDialog({
  open,
  onClose,
  onJump,
}: {
  open: boolean;
  onClose: () => void;
  onJump: (phase: PhaseDef) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dlg = ref.current;
    if (!dlg) return;
    if (open) {
      if (!dlg.open) dlg.showModal();
    } else if (dlg.open) {
      dlg.close();
    }
  }, [open]);
  return (
    <dialog
      ref={ref}
      className="chapter-dialog"
      aria-labelledby="chapter-dialog-title"
      onClose={onClose}
      onCancel={onClose}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
    >
      <div className="dialog-sheet">
        <div className="dialog-head">
          <span className="micro">The journey · eleven chapters</span>
          <button type="button" className="icon-button" onClick={onClose} aria-label="Close chapter index">
            <CloseGlyph />
          </button>
        </div>
        <h2 id="chapter-dialog-title" className="dialog-title">
          One watch, <em>end to end.</em>
        </h2>
        <p className="dialog-lead">
          Jump to any movement, material study or environment. Everything you see is the same persistent, procedurally modelled Submariner Date.
        </p>
        <ol className="chapter-list">
          {PHASES.map((phase) => (
            <li key={phase.id}>
              <button type="button" className="chapter-row" onClick={() => onJump(phase)}>
                <span className="chapter-row-index">{String(phase.index).padStart(2, '0')}</span>
                <span className="chapter-row-name">{phase.navLabel}</span>
                <span className="chapter-row-note">{phase.eyebrow}</span>
                <span className="chapter-row-range">
                  {Math.round(phase.start * 100)}–{Math.round(phase.end * 100)}%
                </span>
                <span className="chapter-row-arrow">
                  <ArrowRightGlyph />
                </span>
              </button>
            </li>
          ))}
        </ol>
        <p className="dialog-foot">
          Independent concept study, not affiliated with or endorsed by Rolex SA. Geometry and the movement are illustrative approximations, not manufacturer CAD.
        </p>
      </div>
    </dialog>
  );
}

function Header({
  onOpenMenu,
  reduced,
  onToggleReduced,
  onGoHome,
}: {
  onOpenMenu: () => void;
  reduced: boolean;
  onToggleReduced: () => void;
  onGoHome: () => void;
}) {
  return (
    <header className="site-header">
      <button type="button" className="brand" onClick={onGoHome} aria-label="Submariner — return to opening">
        <span className="brand-crown">
          <CrownGlyph size={25} />
        </span>
        <span className="brand-copy">
          <span className="brand-role">ROLEX</span>
          <span className="brand-sub">Oyster Perpetual</span>
        </span>
      </button>
      <div className="header-center" aria-hidden="true">
        SUBMARINER DATE <span className="header-dot">·</span> 126613LB
      </div>
      <nav className="header-actions" aria-label="Experience controls">
        <button type="button" className="text-button" id="chapter-menu-trigger" onClick={onOpenMenu}>
          Chapters
        </button>
        <span className="header-divider" aria-hidden="true" />
        <button
          type="button"
          className="text-button"
          onClick={onToggleReduced}
          aria-pressed={reduced}
          title={reduced ? 'Return to the scroll-driven film' : 'Static chapter poses and readable content'}
        >
          {reduced ? 'Motion view' : 'Calm view'}
        </button>
      </nav>
    </header>
  );
}

function MetaList({ phase }: { phase: PhaseDef }) {
  return (
    <dl className="phase-meta">
      {phase.meta.map((m) => (
        <div key={m.label} className="meta-row">
          <dt>{m.label}</dt>
          <dd>{m.value}</dd>
        </div>
      ))}
    </dl>
  );
}

function PhasePanel({
  phase,
  panelRef,
}: {
  phase: PhaseDef;
  panelRef: (el: HTMLElement | null) => void;
}) {
  const isDepth = phase.id === 'depth';
  const liveKind = phase.id === 'optics' ? 'optics' : phase.id === 'crown' ? 'crown' : phase.id === 'bezel' ? 'bezel' : null;
  const ariaLabel = `${String(phase.index).padStart(2, '0')} — ${phase.navLabel}`;
  return (
    <section
      ref={panelRef}
      className={`phase-panel panel-${phase.id} theme-${PANEL_THEME[phase.id]} layout-${LAYOUT[phase.id]}`}
      data-phase={phase.id}
      data-theme={PANEL_THEME[phase.id]}
      aria-label={ariaLabel}
    >
      <div className="phase-copy">
        <p className="phase-eyebrow">{phase.eyebrow}</p>
        <h2 className={`phase-title ${isDepth ? 'is-depth-title' : ''}`}>{phase.title}</h2>
        <p className="phase-body">{phase.body}</p>
        {liveKind && (
          <div className={`live-readout live-${liveKind}`} data-live={liveKind}>
            <span className="live-dot" aria-hidden="true" />
            <span className="live-text" />
          </div>
        )}
        <MetaList phase={phase} />
      </div>
    </section>
  );
}

function ReducedReading({
  pose,
  setPose,
}: {
  pose: number;
  setPose: (p: number, scroll?: boolean) => void;
}) {
  const current = phaseAt(pose);
  return (
    <main className="reading-view" id="reading-view">
      <div className="reading-head">
        <p className="micro">Calm view · static chapter poses</p>
        <h2>
          The Submariner, <em>at your own pace.</em>
        </h2>
        <p className="reading-lead">
          This reading view replaces the pinned scroll film with eleven stable poses and plain text. Choose any chapter pose above; the 3D watch stays still while you read.
        </p>
      </div>
      <div className="reading-chapters">
        {PHASES.map((phase) => (
          <article key={phase.id} className={`reading-chapter ${pose === POSE_TARGETS[phase.id] ? 'is-pose' : ''}`} id={`read-${phase.id}`}>
            <div className="reading-chapter-head">
              <span className="reading-chapter-index">{String(phase.index).padStart(2, '0')}</span>
              <span className="micro">{phase.eyebrow}</span>
            </div>
            <h3>{phase.title}</h3>
            <p className="reading-chapter-body">{phase.body}</p>
            <MetaList phase={phase} />
            {phase.bigStat && (
              <div className="reading-stat">
                <span className="reading-stat-value">
                  {phase.bigStat.value}
                  <small>{phase.bigStat.unit}</small>
                </span>
                <span className="reading-stat-detail">
                  {phase.bigStat.note}
                </span>
              </div>
            )}
            <button type="button" className="pose-button" onClick={() => setPose(POSE_TARGETS[phase.id], true)}>
              Show this pose <ArrowRightGlyph />
            </button>
          </article>
        ))}
      </div>
      <div className="reading-foot">
        <p>
          Independent concept study. Not affiliated with or endorsed by Rolex SA. Geometry and movement are illustrative approximations; the 3D model is the same persistent watch used in every chapter.
        </p>
        <button type="button" className="text-button" onClick={() => window.scrollTo({ top: 0, behavior: 'auto' })}>
          Return to the top
        </button>
      </div>
    </main>
  );
}

function ReducedHero({
  pose,
  setPose,
  onOpenMenu,
  tone,
}: {
  pose: number;
  setPose: (p: number, scroll?: boolean) => void;
  onOpenMenu: () => void;
  tone: 'light' | 'dark';
}) {
  const phase = phaseAt(pose);
  return (
    <div className={`reduced-hero tone-${tone}`}>
      <div className="reduced-hero-title">
        <p className="micro">A journey into depth</p>
        <h1>SUBMARINER</h1>
        <p className="reduced-hero-sub">Submariner Date · Reference 126613LB</p>
      </div>
      <div className="reduced-hero-panel">
        <p className="micro">Selected pose · {Math.round(pose * 100)}%</p>
        <h2>{phase.navLabel}</h2>
        <p>{phase.body}</p>
        <div className="reduced-pose-row" role="group" aria-label="Choose a chapter pose">
          {PHASES.map((ph) => (
            <button
              key={ph.id}
              type="button"
              className={`pose-chip ${phase.id === ph.id ? 'is-active' : ''}`}
              onClick={() => setPose(POSE_TARGETS[ph.id])}
              aria-label={`Show ${ph.navLabel} pose`}
              aria-pressed={phase.id === ph.id}
            >
              {String(ph.index).padStart(2, '0')}
            </button>
          ))}
        </div>
        <div className="reduced-hero-links">
          <a href="#reading-view" className="primary-link">
            Read the chapters <ArrowRightGlyph />
          </a>
          <button type="button" className="text-button" onClick={onOpenMenu}>
            Chapter index
          </button>
        </div>
      </div>
      <p className="reduced-hero-foot">Scroll for the reading view · The watch remains still</p>
    </div>
  );
}

export function Overlay({
  reduced,
  onToggleReduced,
  initialReducedPose = 0.06,
}: {
  reduced: boolean;
  onToggleReduced: () => void;
  initialReducedPose?: number;
}) {
  const heroRef = useRef<HTMLDivElement>(null);
  const heroTitleRef = useRef<HTMLHeadingElement>(null);
  const heroBodyRef = useRef<HTMLDivElement>(null);
  const heroMetaRef = useRef<HTMLDivElement>(null);
  const panelRefs = useRef<Record<string, HTMLElement | null>>({});
  const finaleRef = useRef<HTMLDivElement>(null);
  const finaleTitleRef = useRef<HTMLHeadingElement>(null);
  const depthStatRef = useRef<HTMLDivElement>(null);
  const railRef = useRef<HTMLDivElement>(null);
  const footerRef = useRef<HTMLElement>(null);
  const footerChapterRef = useRef<HTMLSpanElement>(null);
  const footerPctRef = useRef<HTMLSpanElement>(null);
  const progressFillRef = useRef<HTMLSpanElement>(null);
  const progressHeadRef = useRef<HTMLSpanElement>(null);
  const scrimRef = useRef<HTMLDivElement>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [reducedPose, setReducedPose] = useState(initialReducedPose);
  const wasReduced = useRef(reduced);
  const reducedTone = toneForPose(reducedPose);

  const openMenu = useCallback(() => setMenuOpen(true), []);
  const closeMenu = useCallback(() => setMenuOpen(false), []);

  const jumpToPhase = useCallback((phase: PhaseDef) => {
    setMenuOpen(false);
    if (runtime.reducedMotion) {
      setReducedPose(POSE_TARGETS[phase.id]);
      return;
    }
    finishIntro(true);
    const target = POSE_TARGETS[phase.id];
    seekToProgress(target);
  }, []);

  const goHome = useCallback(() => {
    if (runtime.reducedMotion) {
      setReducedPose(0.06);
      window.scrollTo({ top: 0, behavior: 'auto' });
      setLockedPose(0.06, true);
      return;
    }
    finishIntro(true);
    seekToProgress(runtime.scrollMinP);
  }, []);

  const setPose = useCallback((p: number, scroll = false) => {
    const target = Math.max(runtime.scrollMinP, Math.min(1, p));
    setReducedPose(target);
    setLockedPose(target, true);
    if (scroll) {
      const reading = document.getElementById('reading-view');
      if (reading) reading.scrollIntoView({ behavior: 'auto', block: 'start' });
    } else {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, []);

  // Entering calm view: freeze the current pose so the still frame is preserved.
  useEffect(() => {
    if (reduced) {
      document.documentElement.dataset.uiTheme = reducedTone;
    }
    if (reduced && !wasReduced.current) {
      const p = Math.max(runtime.scrollMinP, effectiveProgress());
      setReducedPose(p);
      runtime.lockP = p;
      runtime.progress = p;
      runtime.target = p;
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
    if (!reduced && wasReduced.current) {
      runtime.lockP = null;
      window.scrollTo({ top: 0, behavior: 'auto' });
      runtime.target = runtime.scrollMinP;
      runtime.progress = runtime.scrollMinP;
    }
    wasReduced.current = reduced;
  }, [reduced, reducedTone]);

  // Master overlay animator — DOM writes only, no React re-render per frame.
  useEffect(() => {
    if (reduced) return;
    let raf = 0;
    let lastTheme = '';
    let lastRail = -1;
    let lastChapter = '';
    let lastPct = -1;
    let lastLive: Record<string, string> = {};
    const headerEl = document.querySelector<HTMLElement>('.site-header');

    const tick = () => {
      try {
      const p = effectiveProgress();
      const phases = PHASES;
      const rawCurrent = phaseAt(p);
      // Keep the footer/rail in the pre-dive chapter while its copy still holds
      // through the 80% dry checkpoint (the Crossing hand-off completes at 81%).
      const current = rawCurrent.id === 'impact' && p < 0.808 ? PHASES.find((ph) => ph.id === 'predive')! : rawCurrent;

      // Chrome theme follows the luminance of the active environment.
      const theme = p < 0.098 || (p >= 0.335 && p < 0.601) || (p >= 0.715 && p < 0.808) ? 'light' : 'dark';
      if (theme !== lastTheme) {
        document.documentElement.dataset.uiTheme = theme;
        lastTheme = theme;
      }

      // Hero: follows the load-driven arrival within the first 10%.
      const heroIn = smoothstep(0.004, 0.043, p);
      const heroOut = 1 - smoothstep(0.071, 0.098, p);
      const heroAlpha = clamp01(heroIn * heroOut);
      if (heroRef.current) {
        heroRef.current.style.opacity = String(heroAlpha);
        heroRef.current.style.visibility = heroAlpha > 0.002 ? 'visible' : 'hidden';
        heroRef.current.style.pointerEvents = 'none';
      }
      if (heroTitleRef.current) {
        const tracking = lerp(0.168, 0.118, smoothstep(0.02, 0.06, p));
        heroTitleRef.current.style.letterSpacing = `${tracking.toFixed(4)}em`;
        heroTitleRef.current.style.transform = `translate3d(0, ${((1 - heroIn) * 24 - (1 - heroOut) * 14).toFixed(2)}px, 0)`;
      }
      if (heroBodyRef.current) {
        const a = smoothstep(0.028, 0.062, p) * (1 - smoothstep(0.071, 0.094, p));
        heroBodyRef.current.style.opacity = String(a);
        heroBodyRef.current.style.transform = `translate3d(0, ${((1 - smoothstep(0.028, 0.062, p)) * 14).toFixed(1)}px, 0)`;
      }
      if (heroMetaRef.current) {
        heroMetaRef.current.style.opacity = String(smoothstep(0.036, 0.066, p) * (1 - smoothstep(0.071, 0.094, p)));
      }

      // Standard phase panels.
      for (const phase of phases) {
        if (phase.id === 'arrival' || phase.id === 'finale') continue;
        const el = panelRefs.current[phase.id];
        if (!el) continue;
        const pr = phasePresence(p, phase);
        const visible = pr.opacity > 0.004;
        el.style.visibility = visible ? 'visible' : 'hidden';
        el.style.opacity = visible ? pr.opacity.toFixed(3) : '0';
        const shift = (1 - pr.inProgress) * 20 - (1 - pr.outProgress) * 12;
        el.style.transform = `translate3d(0, ${shift.toFixed(2)}px, 0)`;
        el.style.setProperty('--panel-opacity', pr.opacity.toFixed(3));
      }

      // Depth stat: enters around 90%, leaves before the final signature.
      const statIn = smoothstep(0.889, 0.907, p);
      const statOut = 1 - smoothstep(0.943, 0.956, p);
      const statA = clamp01(statIn * statOut);
      if (depthStatRef.current) {
        depthStatRef.current.style.visibility = statA > 0.003 ? 'visible' : 'hidden';
        depthStatRef.current.style.opacity = statA.toFixed(3);
        depthStatRef.current.style.transform = `translate3d(0, ${((1 - statIn) * 22).toFixed(2)}px, 0)`;
      }

      // Finale composition.
      const finIn = smoothstep(0.976, 0.993, p);
      const finAlpha = smoothstep(0.973, 0.989, p) * smoothstep(0.955, 0.973, p);
      if (finaleRef.current) {
        finaleRef.current.style.visibility = p > 0.952 ? 'visible' : 'hidden';
        finaleRef.current.style.opacity = finAlpha.toFixed(3);
      }
      if (finaleTitleRef.current) {
        const tracking = lerp(0.19, 0.135, finIn);
        finaleTitleRef.current.style.letterSpacing = `${tracking.toFixed(4)}em`;
        finaleTitleRef.current.style.transform = `translate3d(0, ${((1 - finIn) * 26).toFixed(2)}px, 0)`;
      }

      // Localised ocean scrim for the impact chapter (ivory copy over any sky tone).
      if (scrimRef.current) {
        const a = smoothstep(0.804, 0.813, p) * (1 - smoothstep(0.868, 0.881, p));
        scrimRef.current.style.opacity = (a * 0.82).toFixed(3);
      }

      // Chrome rail and footer.
      const chromeFade = 1 - smoothstep(0.972, 0.987, p);
      if (headerEl) {
        const hFade = 1 - smoothstep(0.983, 0.995, p);
        headerEl.style.opacity = hFade.toFixed(3);
        headerEl.style.pointerEvents = hFade > 0.2 ? 'auto' : 'none';
      }
      if (railRef.current) {
        railRef.current.style.opacity = String(chromeFade * 0.96);
        railRef.current.style.pointerEvents = chromeFade > 0.25 ? 'auto' : 'none';
      }
      if (footerRef.current) footerRef.current.style.opacity = String(chromeFade);
      if (current.index !== lastRail) {
        lastRail = current.index;
        if (railRef.current) {
          railRef.current.querySelectorAll<HTMLButtonElement>('.rail-tick').forEach((b) => {
            const isActive = b.dataset.phase === current.id;
            b.classList.toggle('is-active', isActive);
            b.setAttribute('aria-current', isActive ? 'step' : 'false');
          });
        }
      }
      const chapterText = `${String(current.index).padStart(2, '0')} / 11 · ${current.navLabel}`;
      if (chapterText !== lastChapter) {
        lastChapter = chapterText;
        if (footerChapterRef.current) footerChapterRef.current.textContent = chapterText;
      }
      const pct = Math.round(p * 100);
      if (pct !== lastPct) {
        lastPct = pct;
        if (footerPctRef.current) footerPctRef.current.textContent = `${String(pct).padStart(2, '0')}%`;
      }
      if (progressFillRef.current) progressFillRef.current.style.transform = `scaleX(${p.toFixed(4)})`;
      if (progressHeadRef.current) progressHeadRef.current.style.left = `${(p * 100).toFixed(2)}%`;

      // Live product readouts, driven by the same mechanical model as the geometry.
      const updateLive = (kind: string, text: string) => {
        if (lastLive[kind] === text) return;
        lastLive[kind] = text;
        const el = document.querySelector<HTMLElement>(`[data-live="${kind}"] .live-text`);
        if (el) el.textContent = text;
      };
      const date = dateStateAt(p);
      updateLive('optics', date.stepping ? `Date disc indexing → ${date.day}` : `Date disc · ${date.day}`);
      const cs = crownStateAt(p);
      let crownText = 'Triplock · sealed';
      if (p >= 0.182 && p < 0.214) crownText = `Unscrewing · ${cs.extensionMm.toFixed(1)} mm travel`;
      else if (p >= 0.214 && p < 0.232) crownText = 'Pulled · time-setting position';
      else if (p >= 0.232 && p < 0.266) crownText = `Time setting · seconds held · +${Math.round(cs.setOffsetMinutes)} min`;
      else if (p >= 0.266 && p < 0.28) crownText = `Pushed inward · +${Math.round(cs.setOffsetMinutes)} min set`;
      else if (p >= 0.28 && p < 0.3) crownText = 'Resealing · screwing down';
      else if (p >= 0.3 && p < 0.36) crownText = 'Timekeeping resumed';
      updateLive('crown', crownText);
      const bz = bezelStateAt(p);
      updateLive('bezel', `Bezel offset · ${Math.round(bz.displayDegrees)}° · unidirectional`);
      } catch (err) {
        console.error('OVERLAY_TICK_ERROR', err);
      } finally {
        raf = window.requestAnimationFrame(tick);
      }
    };
    raf = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(raf);
  }, [reduced]);

  const railPhase = (phase: PhaseDef) => {
    const target = POSE_TARGETS[phase.id];
    finishIntro(true);
    seekToProgress(target);
  };

  if (reduced) {
    return (
      <div className="overlay-root reduced-root">
        <Header onOpenMenu={openMenu} reduced onToggleReduced={onToggleReduced} onGoHome={goHome} />
        <div className="grain" aria-hidden="true" />
        <ReducedHero pose={reducedPose} setPose={setPose} onOpenMenu={openMenu} tone={reducedTone} />
        <ReducedReading pose={reducedPose} setPose={setPose} />
        <ChapterDialog open={menuOpen} onClose={closeMenu} onJump={jumpToPhase} />
      </div>
    );
  }

  return (
    <div className="overlay-root">
      <Header onOpenMenu={openMenu} reduced={false} onToggleReduced={onToggleReduced} onGoHome={goHome} />

      {/* Hero lockup */}
      <div className="hero-lockup" ref={heroRef}>
        <div className="hero-title-wrap">
          <p className="hero-kicker">Oyster Perpetual Date</p>
          <h1 className="hero-title" ref={heroTitleRef}>
            SUBMARINER
          </h1>
          <p className="hero-subtitle">
            <span>A journey into depth</span>
            <span className="hero-sub-rule" aria-hidden="true" />
            <span>Reference 126613LB</span>
          </p>
        </div>
        <div className="hero-body" ref={heroBodyRef}>
          <p>
            The Submariner Date in Oystersteel and yellow gold. Blue sunray dial, blue Cerachrom bezel, and a calibre built to keep going when the surface is no longer in sight.
          </p>
          <p className="hero-scroll-line">Scroll to follow one watch from first light to full immersion.</p>
        </div>
        <div className="hero-meta" ref={heroMetaRef}>
          <span>41 mm</span>
          <span className="hero-meta-dot" aria-hidden="true" />
          <span>Yellow Rolesor</span>
          <span className="hero-meta-dot" aria-hidden="true" />
          <span>300 m / 1,000 ft</span>
        </div>
      </div>

      {/* Impact-only soft scrim, sits under copy panels and annotations */}
      <div className="ocean-scrim" ref={scrimRef} aria-hidden="true" />

      {/* Chapters 2–10 */}
      {PHASES.filter((ph) => ph.id !== 'arrival' && ph.id !== 'finale').map((phase) => (
        <PhasePanel
          key={phase.id}
          phase={phase}
          panelRef={(el) => {
            panelRefs.current[phase.id] = el;
          }}
        />
      ))}

      {/* Depth rating typography */}
      <div className="depth-stat" ref={depthStatRef} aria-live="off">
        <div className="depth-stat-rule" aria-hidden="true" />
        <p className="depth-stat-eyebrow">Water resistance</p>
        <p className="depth-stat-value">
          <span className="depth-stat-num">300</span>
          <span className="depth-stat-unit">m</span>
        </p>
        <p className="depth-stat-secondary">/ 1,000 ft</p>
        <p className="depth-stat-label">Oyster case · Triplock crown</p>
        <p className="depth-stat-note">
          Cinematic visualization of the rated depth. Not a pressure test.
        </p>
      </div>

      {/* Final signature */}
      <div className="finale-lockup" ref={finaleRef} aria-hidden="true">
        <div className="finale-brandline">
          <CrownGlyph size={30} />
          <span>ROLEX</span>
        </div>
        <h2 className="finale-title" ref={finaleTitleRef}>
          SUBMARINER
        </h2>
        <div className="finale-details">
          <span>Submariner Date</span>
          <span className="finale-dot" />
          <span>Ref. 126613LB</span>
          <span className="finale-dot" />
          <span>300 m / 1,000 ft</span>
        </div>
      </div>

      <Annotations hidden={reduced} />

      {/* Right chapter rail */}
      <div className="edge-rail" ref={railRef} aria-label="Chapters">
        {PHASES.map((phase) => (
          <button
            key={phase.id}
            type="button"
            className="rail-tick"
            data-phase={phase.id}
            onClick={() => railPhase(phase)}
            aria-label={`Go to chapter ${phase.index}: ${phase.navLabel}`}
            title={`${String(phase.index).padStart(2, '0')} · ${phase.navLabel}`}
          >
            <span className="rail-line" />
            <span className="rail-tip">{phase.navLabel}</span>
          </button>
        ))}
      </div>

      <footer className="site-footer" ref={footerRef}>
        <span className="footer-chapter" ref={footerChapterRef}>
          01 / 11 · Arrival
        </span>
        <div className="footer-progress" aria-hidden="true">
          <span className="progress-track">
            <span className="progress-fill" ref={progressFillRef} />
            <span className="progress-head" ref={progressHeadRef} />
          </span>
        </div>
        <span className="footer-right">
          <span className="footer-ref">Ref. 126613LB</span>
          <span className="footer-pct" ref={footerPctRef}>
            06%
          </span>
        </span>
      </footer>

      <div className="grain" aria-hidden="true" />
      <ChapterDialog open={menuOpen} onClose={closeMenu} onJump={jumpToPhase} />
    </div>
  );
}
