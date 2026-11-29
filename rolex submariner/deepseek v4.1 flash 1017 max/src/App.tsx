import { useEffect } from "react";
import { SceneCanvas } from "./three/SceneCanvas";
import { Overlay } from "./ui/Overlay";
import { Loader } from "./ui/Loader";
import { DetailsPanel } from "./ui/DetailsPanel";
import { ReducedNav } from "./ui/ReducedNav";
import { useScrollDriver } from "./ui/useScrollDriver";
import { TOTAL_SCROLL_VH } from "./core/timeline";
import { useUiStore } from "./core/runtime";

export default function App(): JSX.Element {
  useScrollDriver();
  const reduced = useUiStore((s) => s.reducedMotion);

  useEffect(() => {
    const onVisibility = () => {
      // pause ambient motion when the tab is hidden — no time skips on return
      document.documentElement.classList.toggle("is-hidden-tab", document.hidden);
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, []);

  return (
    <div className={`experience ${reduced ? "is-reduced" : ""}`}>
      <a className="skip-link" href="#product-details-static">
        Skip the cinematic experience — read product details
      </a>
      <div id="scroll-track" className="scroll-track" style={{ height: `${TOTAL_SCROLL_VH}vh` }} aria-hidden="true" />
      <SceneCanvas />
      <Overlay />
      <ReducedNav />
      <Loader />
      <DetailsPanel />
      <section id="product-details-static" className="sr-only product-details-static" aria-label="Product details">
        <h1>Rolex Submariner Date 126613LB — an independent interactive concept film</h1>
        <p>
          A scroll-driven cinematic study of the Submariner Date in Oystersteel and 18 ct yellow gold: 41 mm Oyster case,
          blue Cerachrom bezel insert with gold graduations, blue sunray dial with Chromalight display, cyclops lens over
          the instantaneous date, calibre 3235 with approximately 70 hours of power reserve, and 300 m / 1,000 ft water
          resistance.
        </p>
        <p>
          The experience uses one persistent, procedurally modelled 3D watch that is animated through eleven chapters:
          arrival, date and sapphire optics, crown and time adjustment, ceramic bezel, front exploded anatomy, rear
          mechanical architecture and reassembly, Chromalight, dry pre-dive preparation, water impact, underwater depth,
          and the final signature. All typography is live HTML.
        </p>
        <p>
          This is an independent concept and is not affiliated with, endorsed by, or connected to Rolex SA. The Rolex
          name and model reference are used solely to identify the product being studied. Internal movement geometry is
          a representative approximation, not a manufacturer CAD model.
        </p>
      </section>
      <div className="grain" aria-hidden="true" />
      <div className="vignette" aria-hidden="true" />
      <noscript>
        <div className="no-webgl-fallback">
          <h1>SUBMARINER</h1>
          <p>
            This interactive film requires JavaScript and WebGL. Product details: Rolex Submariner Date 126613LB, 41 mm
            Oystersteel and 18 ct yellow gold, calibre 3235, 300 m / 1,000 ft.
          </p>
        </div>
      </noscript>
    </div>
  );
}
