import { useEffect } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { runtime, useUiStore } from "../core/runtime";
import { CHECKPOINTS } from "../core/timeline";
import { progressFromScroll, seekToProgress } from "../debug/api";
import { detectInitialQuality } from "../debug/storeQuality";
import { phaseAt } from "../core/timeline";

gsap.registerPlugin(ScrollTrigger);
gsap.ticker.lagSmoothing(0);

/**
 * Scroll architecture: a tall document drives one normalized timeline. GSAP
 * ScrollTrigger owns the mapping from scroll to progress and the load-driven
 * entrance; the render loop damps the value for a cinematic scrub. Debug seeks
 * bypass damping and are deterministic.
 */
export function useScrollDriver(): void {
  useEffect(() => {
    if ("scrollRestoration" in history) history.scrollRestoration = "manual";
    window.scrollTo(0, 0);
    runtime.pTarget = progressFromScroll();
    runtime.p = runtime.pTarget;

    const store = useUiStore.getState();
    store.setQuality(detectInitialQuality());

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    runtime.reducedMotion = reduce.matches;
    store.setReducedMotion(reduce.matches);
    const onReduce = () => {
      runtime.reducedMotion = reduce.matches;
      useUiStore.getState().setReducedMotion(reduce.matches);
      document.documentElement.classList.toggle("reduced-motion", reduce.matches);
    };
    if (reduce.addEventListener) reduce.addEventListener("change", onReduce);
    document.documentElement.classList.toggle("reduced-motion", reduce.matches);

    const track = document.getElementById("scroll-track");
    const trigger = track && !reduce.matches
      ? ScrollTrigger.create({
          trigger: track,
          start: "top top",
          end: "bottom bottom",
          onUpdate: (self) => {
            runtime.pTarget = self.progress;
            const ui = useUiStore.getState();
            const phase = phaseAt(self.progress);
            if (phase.index !== ui.phaseIndex) ui.setPhase(phase.id, phase.index);
          },
        })
      : null;

    if (reduce.matches) {
      // Reduced motion: stable chapter poses, no pinned scroll film.
      runtime.entrance = 1;
      runtime.pTarget = 0.06;
      runtime.p = 0.06;
      document.documentElement.classList.add("is-reduced");
    }
    const entrance = gsap.to(runtime, {
      entrance: 1,
      duration: reduce.matches ? 0.01 : 1.5,
      ease: "power2.out",
      delay: reduce.matches ? 0 : 0.5,
    });

    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && /input|textarea|select|button|a/i.test(target.tagName)) return;
      const p = runtime.pTarget;
      const next = CHECKPOINTS.find((c) => c.p > p + 0.0005);
      const prev = [...CHECKPOINTS].reverse().find((c) => c.p < p - 0.0005);
      switch (event.key) {
        case "ArrowDown":
        case "PageDown":
        case " ":
          event.preventDefault();
          if (next) seekToProgress(next.p);
          break;
        case "ArrowUp":
        case "PageUp":
          event.preventDefault();
          if (prev) seekToProgress(prev.p);
          break;
        case "Home":
          event.preventDefault();
          seekToProgress(0);
          break;
        case "End":
          event.preventDefault();
          seekToProgress(1);
          break;
        default:
          break;
      }
    };
    window.addEventListener("keydown", onKey, { passive: false });

    const onResize = () => ScrollTrigger.refresh();
    window.addEventListener("resize", onResize);

    const finish = () => {
      const ui = useUiStore.getState();
      ui.setLoading("Calibrating optics", 92);
      window.setTimeout(() => {
        ui.setLoading("Ready", 100);
        ui.setReady(true);
        runtime.ready = true;
      }, 380);
    };

    if (document.fonts?.ready) {
      useUiStore.getState().setLoading("Setting type", 55);
      document.fonts.ready
        .then(() => {
          useUiStore.getState().setLoading("Winding calibre 3235", 78);
          window.setTimeout(finish, 200);
        })
        .catch(finish);
    } else {
      finish();
    }

    return () => {
      trigger?.kill();
      entrance.kill();
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", onResize);
      ScrollTrigger.getAll().forEach((t) => t.kill());
      if (reduce.removeEventListener) reduce.removeEventListener("change", onReduce);
    };
  }, []);
}
