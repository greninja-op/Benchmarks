import { useEffect, useRef } from "react";
import { useUiStore } from "../core/runtime";

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex]:not([tabindex="-1"])';

const SPECS: readonly { term: string; value: string }[] = [
  { term: "Reference", value: "126613LB" },
  { term: "Case", value: "41 mm Oyster case, Oystersteel and 18 ct yellow gold" },
  {
    term: "Bezel",
    value: "Unidirectional rotatable 60-minute graduated, blue Cerachrom insert with gold numerals",
  },
  {
    term: "Dial",
    value: "Blue sunray finish, Chromalight display, instantaneous date with cyclops lens",
  },
  { term: "Crystal", value: "Scratch-resistant sapphire with Cyclops lens over the date" },
  {
    term: "Movement",
    value: "Calibre 3235, automatic, 28,800 vph, approximately 70-hour power reserve, 31 jewels",
  },
  { term: "Water resistance", value: "300 m / 1,000 ft, Triplock screw-down crown" },
  {
    term: "Bracelet",
    value: "Oyster bracelet with Oysterlock folding safety clasp and Glidelock extension",
  },
];

/**
 * Accessible product-details dialog. It is an independent reading surface, not
 * a modal trap on top of the film: scroll is never locked and the page position
 * is therefore preserved. On close, focus returns to whichever control opened
 * it (normally the Product details button).
 */
export function DetailsPanel(): JSX.Element {
  const open = useUiStore((s) => s.detailsOpen);
  const setOpen = useUiStore((s) => s.setDetailsOpen);
  const panel = useRef<HTMLDivElement | null>(null);
  const sheet = useRef<HTMLDivElement | null>(null);
  const closeButton = useRef<HTMLButtonElement | null>(null);
  const restoreFocus = useRef<HTMLElement | null>(null);
  const openRef = useRef(open);
  openRef.current = open;

  useEffect(() => {
    const root = panel.current;
    if (!root) return;
    if (open) root.removeAttribute("inert");
    else root.setAttribute("inert", "");
    document.documentElement.classList.toggle("details-open", open);
    return () => {
      document.documentElement.classList.remove("details-open");
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    restoreFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    closeButton.current?.focus({ preventScroll: true });
    // If a paint/animation frame moved focus back to the page chrome, reclaim it
    // once. This keeps focus inside the modal without relying on a timer.
    const focusFrame = window.requestAnimationFrame(() => {
      if (!sheet.current?.contains(document.activeElement)) {
        closeButton.current?.focus({ preventScroll: true });
      }
    });

    const focusables = (): HTMLElement[] => {
      const nodes = sheet.current?.querySelectorAll<HTMLElement>(FOCUSABLE);
      if (!nodes) return [];
      return Array.from(nodes).filter((node) => node.getClientRects().length > 0);
    };

    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === "Escape") {
        event.preventDefault();
        setOpen(false);
        return;
      }
      if (event.key !== "Tab") return;
      const items = focusables();
      if (items.length === 0) {
        event.preventDefault();
        sheet.current?.focus();
        return;
      }
      const first = items[0];
      const last = items[items.length - 1];
      if (!first || !last) return;
      const active = document.activeElement;
      if (event.shiftKey) {
        if (active === first || !sheet.current?.contains(active)) {
          event.preventDefault();
          last.focus();
        }
      } else if (active === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", onKeyDown, true);
    return () => {
      window.cancelAnimationFrame(focusFrame);
      document.removeEventListener("keydown", onKeyDown, true);
      if (!openRef.current) {
        const previous = restoreFocus.current;
        restoreFocus.current = null;
        const fallback = document.querySelector<HTMLElement>(".hud-action");
        const target = previous && previous !== document.body ? previous : fallback;
        window.requestAnimationFrame(() => {
          target?.focus({ preventScroll: true });
        });
      }
    };
  }, [open, setOpen]);

  return (
    <div
      ref={panel}
      id="product-details-panel"
      className={`details-panel${open ? " is-open" : ""}`}
      aria-hidden={!open}
    >
      <div className="details-scrim" onClick={() => setOpen(false)} aria-hidden="true" />
      <div
        ref={sheet}
        className="details-sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="details-title"
        aria-describedby="details-intro"
        tabIndex={-1}
      >
        <div className="details-head">
          <p className="details-lockup">
            <span className="details-crown" aria-hidden="true" />
            SUBMARINER
            <span className="details-lockup-ref">126613LB</span>
          </p>
          <button
            ref={closeButton}
            type="button"
            className="details-close"
            onClick={() => setOpen(false)}
            aria-label="Close product details"
          >
            <span>Close</span>
            <span className="details-close-rule" aria-hidden="true" />
          </button>
        </div>

        <div className="details-body">
          <p className="details-eyebrow">Reference 126613LB</p>
          <h2 id="details-title" className="details-title">
            Submariner <span>Date</span>
          </h2>
          <p className="details-deck">41 mm · Oystersteel &amp; 18 ct yellow gold · Blue dial</p>

          <p id="details-intro" className="details-intro">
            The Submariner was created in 1953 as the first divers&apos; wristwatch waterproof to a depth of 100
            metres. This independent concept study presents the current Submariner Date in Oystersteel and 18 ct
            yellow gold, reference 126613LB, with its blue Cerachrom bezel and blue sunray dial.
          </p>

          <section className="details-specs" aria-labelledby="details-specs-title">
            <div className="details-section-head">
              <h3 id="details-specs-title">Specification</h3>
              <span aria-hidden="true">02</span>
            </div>
            <dl className="spec-list">
              {SPECS.map((spec) => (
                <div className="spec-row" key={spec.term}>
                  <dt>{spec.term}</dt>
                  <dd>{spec.value}</dd>
                </div>
              ))}
            </dl>
          </section>

          <p className="details-note">
            This is an independently produced interactive visualisation. It is not an official Rolex website and is
            not affiliated with Rolex SA. Internal movement geometry is a representative approximation, not a
            manufacturer CAD model. No image-sequence playback is used: every frame in the experience is rendered live
            from one persistent 3D watch.
          </p>

          <p className="details-signoff" aria-hidden="true">
            A journey into depth
            <span />
          </p>
        </div>
      </div>
    </div>
  );
}
