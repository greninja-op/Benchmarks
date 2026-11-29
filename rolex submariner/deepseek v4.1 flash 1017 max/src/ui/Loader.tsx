import { useEffect, useRef } from "react";
import { useUiStore } from "../core/runtime";

/**
 * Branded loading veil. The experience is procedural, so this is a held breath
 * rather than a progress page: a crown, the wordmark, one hairline, and the
 * current stage. It leaves only when the renderer and fonts are ready, and fades
 * rather than cutting, so the first frame can never flash.
 */
export function Loader(): JSX.Element {
  const ready = useUiStore((s) => s.ready);
  const stage = useUiStore((s) => s.loadingStage);
  const progress = useUiStore((s) => s.loadingProgress);
  const webglFailed = useUiStore((s) => s.webglFailed);
  const bootError = useUiStore((s) => s.bootError);
  const veil = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = veil.current;
    if (!el || !ready) return;
    el.setAttribute("aria-hidden", "true");
    const fade = window.setTimeout(() => el.classList.add("is-leaving"), 320);
    const gone = window.setTimeout(() => el.classList.add("is-gone"), 1850);
    return () => {
      window.clearTimeout(fade);
      window.clearTimeout(gone);
    };
  }, [ready]);

  const pct = Math.round(clamp(progress));
  const shownStage = webglFailed && bootError ? bootError : stage;

  return (
    <div
      ref={veil}
      className="loader"
      aria-hidden={ready ? "true" : undefined}
      aria-busy={!ready}
      style={{ ["--load" as string]: String(pct / 100) }}
    >
      <div className="loader-frame">
        <div className="loader-lockup">
          <span className="loader-crown" aria-hidden="true">
            <span className="loader-crown-point loader-crown-point--out" />
            <span className="loader-crown-point loader-crown-point--in" />
            <span className="loader-crown-band" />
          </span>
          <p className="loader-eyebrow">A journey into depth</p>
          <p className="loader-wordmark">SUBMARINER</p>
          <p className="loader-model">Oystersteel &amp; 18 ct yellow gold — Ref. 126613LB</p>
        </div>

        <div className="loader-meter">
          <div
            className="loader-meter-track"
            role="progressbar"
            aria-label="Preparing the Submariner film"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={pct}
          >
            <span className="loader-meter-fill" />
            <span className="loader-meter-head" aria-hidden="true" />
          </div>
          <div className="loader-meter-labels">
            <p className="loader-stage" role="status" aria-live="polite">
              {shownStage}
            </p>
            <p className="loader-count" aria-hidden="true">
              {String(pct).padStart(3, "0")}
            </p>
          </div>
        </div>
      </div>

      <p className="loader-disclaimer">
        <span>Independent concept film</span>
        <span className="loader-disclaimer-rule" aria-hidden="true" />
        <span>Not affiliated with Rolex SA</span>
      </p>
    </div>
  );
}

function clamp(value: number): number {
  return Number.isFinite(value) ? Math.min(100, Math.max(0, value)) : 0;
}
