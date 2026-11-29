import { useEffect, useRef } from "react";
import { runtime, useUiStore } from "../core/runtime";
import {
  CHAPTERS,
  PHASES,
  phaseAt,
  sampleChapters,
  type Chapter,
  type PhaseId,
} from "../core/timeline";
import { seekToProgress } from "../debug/api";

/**
 * The HTML layer of the film. Everything that is not the 3D watch lives here:
 * the lockup, chapter copy, chapter navigation, the closing signature and the
 * legal line.
 *
 * Per-frame work is deliberately kept away from React. A single rAF loop writes
 * custom properties / transforms on a small, fixed set of nodes. React only
 * re-renders when the chapter changes (once per chapter boundary).
 */

type Surface = "light" | "dark" | "deep";

const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);

const smoothStep = (edge0: number, edge1: number, value: number): number => {
  const t = clamp01((value - edge0) / Math.max(1e-6, edge1 - edge0));
  return t * t * (3 - 2 * t);
};

/**
 * Surface themes follow the environment ramp, with thresholds placed slightly
 * before each lighting hand-off so type never sits on the wrong value.
 * (White studio → dry navy → engineering white → lume black → water → depths.)
 */
const surfaceAt = (p: number): Surface => {
  if (p < 0.08) return "light";
  if (p < 0.312) return "dark";
  if (p < 0.605) return "light";
  if (p < 0.718) return "deep";
  if (p < 0.845) return "light";
  return "deep";
};

/**
 * Presentation guard for the shared copy contract. During parallel production
 * the timeline file was briefly saved with a non-UTF-8 editor, which rendered
 * em dashes and middots as mojibake. Only the two affected sequences are
 * repaired, written as Unicode escapes so this guard cannot itself be mangled by
 * an editor. It is a no-op against a healthy timeline.
 */
const readableCopy = (value: string): string =>
  value.replaceAll("\u00e2\u20ac\u201d", "\u2014").replaceAll("\u00c2\u00b7", "\u00b7");

const pad2 = (n: number): string => String(n).padStart(2, "0");

/** Jump to the held moment of a chapter rather than its exact fade-in edge. */
const seekTargetFor = (id: PhaseId): number => {
  const chapter = CHAPTERS.find((c) => c.id === id);
  if (!chapter) return 0;
  const [, inEnd, outStart] = chapter.visible;
  return clamp01(inEnd + (outStart - inEnd) * 0.44);
};

const railLabelFor = (phase: (typeof PHASES)[number]): string =>
  `Chapter ${pad2(phase.index)} — ${phase.title}`;

interface ChapterRefs {
  chapters: React.RefObject<(HTMLElement | null)[]>;
  progress: React.RefObject<HTMLSpanElement | null>;
  finale: React.RefObject<HTMLElement | null>;
  hint: React.RefObject<HTMLDivElement | null>;
}

function useOverlayLoop(refs: ChapterRefs): void {
  useEffect(() => {
    let raf = 0;
    let lastSurface = "";
    let lastPhase = -1;
    let lastFinale = -1;
    let lastHint = -1;
    const visibility = new Array<boolean>(CHAPTERS.length).fill(true);

    const paint = () => {
      const p = runtime.p;
      const alphas = sampleChapters(p);

      const chapterEls = refs.chapters.current ?? [];
      for (let i = 0; i < chapterEls.length; i += 1) {
        const el = chapterEls[i];
        if (!el) continue;
        const a = alphas[i] ?? 0;
        el.style.setProperty("--a", a.toFixed(4));
        const visible = a > 0.003;
        if (visibility[i] !== visible) {
          visibility[i] = visible;
          el.style.visibility = visible ? "visible" : "hidden";
        }
      }

      const finaleAlpha = smoothStep(0.958, 0.99, p);
      const finale = refs.finale.current;
      if (finale) {
        if (Math.abs(finaleAlpha - lastFinale) > 0.002 || (finaleAlpha === 0 && lastFinale !== 0)) {
          finale.style.setProperty("--a", finaleAlpha.toFixed(4));
          finale.style.visibility = finaleAlpha > 0.003 ? "visible" : "hidden";
          lastFinale = finaleAlpha;
        }
      }

      const phase = phaseAt(p);
      if (phase.index !== lastPhase) {
        lastPhase = phase.index;
        document.documentElement.dataset.phase = phase.id;
        const store = useUiStore.getState();
        if (store.phaseIndex !== phase.index) store.setPhase(phase.id, phase.index);
      }

      const surface = surfaceAt(p);
      if (surface !== lastSurface) {
        lastSurface = surface;
        document.documentElement.dataset.surface = surface;
      }

      const progress = refs.progress.current;
      if (progress) {
        // CSS decides the orientation (vertical rail on desktop, horizontal on
        // compact viewports); only the scalar needs an update here.
        progress.style.setProperty("--p", p.toFixed(4));
      }

      const hint = refs.hint.current;
      if (hint) {
        const opacity = Math.round((1 - smoothStep(0, 0.035, p)) * 0.86 * 1000) / 1000;
        if (opacity !== lastHint) {
          hint.style.opacity = String(opacity);
          hint.style.visibility = opacity > 0.004 ? "visible" : "hidden";
          lastHint = opacity;
        }
      }

      raf = window.requestAnimationFrame(paint);
    };

    paint();
    return () => window.cancelAnimationFrame(raf);
  }, [refs]);
}

function ChapterBlock({
  chapter,
  register,
}: {
  chapter: Chapter;
  register: (el: HTMLElement | null) => void;
}): JSX.Element {
  return (
    <article
      ref={register}
      className={`chapter chapter--${chapter.align}`}
      data-chapter={chapter.id}
      data-index={chapter.index}
    >
      <p className="chapter-kicker">
        <span className="chapter-kicker-line" aria-hidden="true" />
        <span>{readableCopy(chapter.kicker)}</span>
      </p>
      {chapter.id === "finale" ? null : <h2 className="chapter-title">{readableCopy(chapter.title)}</h2>}
      <p className="chapter-body">{readableCopy(chapter.body)}</p>
      {chapter.meta ? <p className="chapter-meta">{readableCopy(chapter.meta)}</p> : null}
    </article>
  );
}

function CrownMark({ className }: { className: string }): JSX.Element {
  return (
    <span className={className} aria-hidden="true">
      <span className="crown-point crown-point--out" />
      <span className="crown-point crown-point--in" />
      <span className="crown-band" />
    </span>
  );
}

export function Overlay(): JSX.Element {
  const chapters = useRef<(HTMLElement | null)[]>([]);
  const progress = useRef<HTMLSpanElement | null>(null);
  const finale = useRef<HTMLElement | null>(null);
  const hint = useRef<HTMLDivElement | null>(null);
  const tickRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const setDetailsOpen = useUiStore((s) => s.setDetailsOpen);
  const detailsOpen = useUiStore((s) => s.detailsOpen);
  const phaseIndex = useUiStore((s) => s.phaseIndex);

  const activePhase = PHASES.find((phase) => phase.index === phaseIndex) ?? PHASES[0]!;

  useOverlayLoop(
    useRef<ChapterRefs>({ chapters, progress, finale, hint }).current,
  );

  // Keep the document phase selector in step with React's accessible state even
  // if a slow frame delays the paint loop. Surface lighting still follows the
  // continuous p value, because it changes within a chapter.
  useEffect(() => {
    document.documentElement.dataset.phase = activePhase.id;
  }, [activePhase.id]);

  // The document title is authored in index.html (outside this UI layer); guard
  // it against the same non-UTF-8 save that affected the chapter copy.
  useEffect(() => {
    document.title = "SUBMARINER — A Journey Into Depth · 126613LB";
  }, []);

  const goToChapter = (index: number): void => {
    const phase = PHASES[index];
    if (!phase) return;
    seekToProgress(seekTargetFor(phase.id), true);
  };

  const handleRailKeyDown = (event: React.KeyboardEvent<HTMLElement>): void => {
    const focused = tickRefs.current.findIndex((node) => node === document.activeElement);
    if (focused < 0) return;
    let next = focused;
    if (event.key === "ArrowDown" || event.key === "ArrowRight") next = Math.min(PHASES.length - 1, focused + 1);
    else if (event.key === "ArrowUp" || event.key === "ArrowLeft") next = Math.max(0, focused - 1);
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = PHASES.length - 1;
    else return;
    event.preventDefault();
    tickRefs.current[next]?.focus();
  };

  return (
    <div className="overlay">
      <header className="hud">
        <div className="hud-brand" aria-label="Submariner reference 126613LB">
          <CrownMark className="crown-mark" />
          <span className="hud-wordmark">SUBMARINER</span>
          <span className="hud-hairline" aria-hidden="true" />
          <span className="hud-ref">126613LB</span>
        </div>
        <button
          type="button"
          className="hud-action"
          aria-haspopup="dialog"
          aria-controls="product-details-panel"
          aria-expanded={detailsOpen}
          onClick={() => setDetailsOpen(true)}
        >
          Product details
        </button>
      </header>

      <div className="chapter-layer">
        {CHAPTERS.map((chapter, i) => (
          <ChapterBlock
            key={chapter.id}
            chapter={chapter}
            register={(el) => {
              chapters.current[i] = el;
            }}
          />
        ))}
      </div>

      <nav className="chapter-rail" aria-label="Chapters" onKeyDown={handleRailKeyDown}>
        <div
          className={`rail-caption${activePhase.id === "finale" ? " is-retired" : ""}`}
          aria-hidden="true"
        >
          <span className="rail-index">{pad2(activePhase.index)}</span>
          <span className="rail-total">/ {pad2(PHASES.length)}</span>
          <span className="rail-title">{activePhase.title}</span>
        </div>
        <div className="rail-ticks">
          <span className="rail-track" aria-hidden="true" />
          <span ref={progress} className="rail-fill" aria-hidden="true" />
          {PHASES.map((phase, i) => {
            const isActive = phase.index === phaseIndex;
            return (
              <button
                key={phase.id}
                ref={(el) => {
                  tickRefs.current[i] = el;
                }}
                type="button"
                className={`rail-tick${isActive ? " is-active" : ""}`}
                aria-label={railLabelFor(phase)}
                aria-current={isActive ? "step" : undefined}
                tabIndex={isActive ? 0 : -1}
                title={`${pad2(phase.index)} · ${phase.title}`}
                onClick={() => goToChapter(i)}
              >
                <span className="rail-dot" aria-hidden="true" />
              </button>
            );
          })}
        </div>
      </nav>

      <div ref={hint} className="scroll-hint" aria-hidden="true">
        <span className="scroll-hint-text">Scroll to descend</span>
        <span className="scroll-hint-rule" />
      </div>

      <section ref={finale} className="finale" aria-label="The final signature">
        <div className="finale-meta">
          <p className="finale-model">
            Submariner Date <span aria-hidden="true">·</span> Ref. 126613LB
          </p>
          <p className="finale-depth">300 m / 1,000 ft</p>
        </div>
        <h2 className="finale-title">
          <span className="finale-word" aria-hidden="true">
            SUB
          </span>
          <span className="finale-word finale-word--right" aria-hidden="true">
            MARINER
          </span>
          <span className="sr-only">SUBMARINER</span>
        </h2>
      </section>

      <footer className="hud-footer">
        <span>An independent concept film</span>
        <span className="hud-footer-rule" aria-hidden="true" />
        <span>Not affiliated with Rolex SA</span>
      </footer>
    </div>
  );
}
