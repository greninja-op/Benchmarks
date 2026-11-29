import { useEffect, useRef } from "react";
import { useUiStore } from "../core/runtime";
import { CHAPTERS } from "../core/timeline";
import { seekToProgress } from "../debug/api";

/**
 * Reduced-motion experience: no pinned long scroll. The visitor selects one of
 * eleven stable chapter poses; the persistent watch jumps to that chapter and
 * the chapter typography is presented statically. Ambient timekeeping is paused
 * by the render loop when `reducedMotion` is set.
 */
const POSE_BY_CHAPTER: Record<string, number> = {
  arrival: 0.06,
  date: 0.125,
  crown: 0.215,
  bezel: 0.33,
  "front-explosion": 0.4,
  "rear-reassembly": 0.53,
  chromalight: 0.64,
  "pre-dive": 0.75,
  impact: 0.83,
  depth: 0.9,
  finale: 0.995,
};

export function ReducedNav(): JSX.Element {
  const reduced = useUiStore((s) => s.reducedMotion);
  const active = useRef<string>("arrival");
  const container = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!reduced) return;
    // pin to the arrival pose without any motion
    seekToProgress(POSE_BY_CHAPTER.arrival ?? 0.06, true);
    document.documentElement.classList.add("is-reduced");
    return () => document.documentElement.classList.remove("is-reduced");
  }, [reduced]);

  if (!reduced) return <></>;

  return (
    <div ref={container} className="reduced-nav" role="navigation" aria-label="Choose a chapter">
      <p className="reduced-nav-label">Reduced motion · choose a chapter</p>
      <div className="reduced-nav-list">
        {CHAPTERS.map((chapter) => (
          <button
            key={chapter.id}
            className={`reduced-nav-button ${active.current === chapter.id ? "is-active" : ""}`}
            onClick={() => {
              active.current = chapter.id;
              seekToProgress(POSE_BY_CHAPTER[chapter.id] ?? 0.06, true);
              if (container.current) {
                container.current.querySelectorAll("button").forEach((b) => b.classList.remove("is-active"));
                const el = container.current.querySelector(`[data-chapter="${chapter.id}"]`);
                el?.classList.add("is-active");
              }
            }}
            data-chapter={chapter.id}
            aria-label={`Chapter ${chapter.index}: ${chapter.title}`}
          >
            <span>{String(chapter.index).padStart(2, "0")}</span>
            {chapter.title}
          </button>
        ))}
      </div>
    </div>
  );
}
