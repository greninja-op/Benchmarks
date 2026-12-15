# Architecture

## 1. The scroll contract

The whole film is a pure function of one scalar: **master progress `p ∈ [0, 1]`**.

`src/main.tsx` starts the single runtime frame clock (`startRuntimeClock()`) unconditionally for
every visitor once fonts are ready. It is the only loop that steps the intro, the smoothed scroll
progress and the ambient clock; it must never be coupled to the dev-only inspection API.

- `App.tsx` gives the page a tall `.journey` element (1400 `svh`) and pins a `.pin-stage` with
  GSAP ScrollTrigger. ScrollTrigger reports a raw 0–1 progress.
- `runtime.ts` smooths that into `runtime.progress` with a frame-rate-independent exponential
  scrub (`α = 1 − e^(−dt/τ)`, τ = 0.13 s) and exposes `effectiveProgress()`.
- Every subsystem reads `p` — camera, watch mechanics, materials, water, copy, annotations.
  Nothing accumulates state across frames, so any pose can be reproduced exactly by seeking.

`runtime.scrollMinP = 0.06` reserves the first 6% of the timeline for the load intro: the watch
rises from below frame to the hero pose. The intro is time-driven once, then scroll takes over.

### Why a pure timeline

Determinism is what makes the visual QA possible. `window.__INSPECT__.seek(p)` sets the scroll
offset, forces `runtime.progress = p`, and restores the exact value on the next frame so
ScrollTrigger's integer-offset rounding cannot drift a chapter boundary. Every screenshot in
`qa/` is therefore reproducible from `(p, clock)`.

## 2. Chapters and copy

`timeline/phases.ts` is the editorial source of truth: eleven `PhaseDef`s with start/end, theme,
eyebrow, title, body, meta rows, optional big stat and checkpoints. `phaseAt(p)` resolves the
active phase; `phasePresence(p, phase)` returns opacity/in/out curves with a deliberate
non-overlap hand-off (the outgoing panel is gone by the boundary, the incoming panel is at full
strength). Two special cases:

- **Pre-dive → impact.** The dry tableau (“The last breath of air.”) is held through 80% and the
  impact panel only fades in at 80.6–81.4%, so the 80% checkpoint is unambiguously dry.
- **Finale.** The end card is held from 95% so the last chapter reads as a signature, not a
  transition.

`CHECKPOINTS` flattens every phase's checkpoints into the canonical evidence list used by the
capture script and the chapter rail.

## 3. Camera and staging

`timeline/choreography.ts` holds the entire camera language:

- `CAMERA_KEYS` — position, target, FOV at ~40 progress keys, from the close hero through the
  date macro, crown orbit, bezel overhead, front/rear exploded views, dark lume, dive and finale.
- `ROOT_ROT_KEYS` — the watch's own orientation as slerped quaternions (Euler YXZ), so the
  exploded views can be read from the side and the finale can stand the watch upright.
- Aspect-aware tables — portrait viewports get their own distances, Y offsets and pans; the
  exploded assemblies are scaled by `explodeK = 0.7` below aspect 0.85 so the layers still fit.
- `environmentAt(p)` — a parametric table of key/fill/rim/hemi intensities, exposure, vignette,
  water tint and preset (`studio`, `navy`, `dark`, `ocean`). Presets swap at fixed thresholds
  and the lights cross-fade, so there is never a visible pop.

The camera is a single perspective camera; there is no post-processing composer. The “cinematic”
look comes from ACES filmic tone mapping, a procedural PMREM environment, a full-screen backdrop
shader and the material work.

## 4. The watch

`watch/buildWatch.ts` assembles one `THREE.Group` and returns an update function. The hierarchy:

```
root
├─ caseAssembly      case body, lugs, crown guards, caseback, gasket
├─ bezelAssembly     fluted gold carrier, ceramic insert, graduations, pip
├─ crystalAssembly   sapphire overlay, gasket, Cyclops + magnified-view plate
├─ dialAssembly      dial, applied gold markers, lume inserts
├─ handsAssembly     hour, minute, seconds (merged by material)
├─ dateAssembly      date disc + ivory backing
├─ movementAssembly  representative calibre (31 addressable parts)
├─ crownAssembly     crown, tube, seals, stem
└─ braceletAssembly  Oyster links, end links, Oysterlock clasp
```

All geometry is procedural (`exterior.ts`, `dial.ts`, `movement.ts`, `bracelet.ts`) using lathe,
extrude, rounded shapes and merged buffers. `geometry.ts` provides the shared helpers and a
material-group merge that keeps the draw-call budget down (the bracelet is 9 draw calls for
~119k triangles; the movement is 46 meshes for ~318k triangles).

### Explosion

Front layers (crystal → bezel → hands → dial → date) and rear layers (movement parts, caseback,
gasket) are offset along ±Z by `frontLayerFactor` / `rearLayerFactor`, staggered by layer order.
The factors are exactly zero at 36% and 59%, so the watch is always perfectly seated at the
chapter boundaries. Occluded assemblies are hidden outside their window (movement only during
36–59%, caseback/gasket only 47–59%, tube/seals only 18–30%) to keep the draw calls honest.

### Mechanics

`timeline/mechanics.ts` is pure and unit-tested:

- **Date** — 28 → 29 → 30 via two `smootherstep` windows; the disc rotates rigidly by one
  31-day step per day and holds 30 afterwards.
- **Crown** — unscrew 1.4 mm, pull a further 3.2 mm, three turns of setting advance the hands
  30 minutes, push and reseal. The seconds stop only while the crown is out.
- **Bezel** — four discrete two-click stages (24° counter-clockwise), then a forward completion
  of the remaining 336° so the marker returns to 12 o'clock without ever reversing.
- **Clock** — 28,800 vph = 8 beats/s; the seconds hand steps in eighths, minute and hour hands
  are computed from the same clock.
- **Lume** — ramps in 59.8–67.2%, holds, fades by 74.8%.

## 5. Materials and shaders

`watch/materials.ts` builds the PBR library: brushed/polished Oystersteel, polished/brushed/
satin 18 ct gold, blue ceramic, sunray dial, lume, ruby, seals, date paper, movement steel and
perlage. Two `onBeforeCompile` extensions add:

- **Dial** — view-dependent sunburst sweep and fine radial lines on top of the 2048² procedural
  sunray texture.
- **Underwater** — a world-space water mask (`smoothstep` on world Y relative to the surface)
  that tints metal/ceramic, adds procedural caustics and depth absorption/fog. Gold stays warm.

The crystal is a transparent optical overlay (IOR 1.76, clearcoat, low roughness) rather than a
physical transmission pass — a deliberate cost/quality trade documented in LIMITATIONS.

The **Cyclops** is a real render-target magnification: a 512² half-float target renders the date
disc through a narrow-FOV camera aimed at the aperture, and a shader samples it with barrel
distortion, chromatic fringe and a cool rim. It is only rendered when the lens is on screen.

## 6. Environment and water

`textures.ts` paints four procedural equirectangular probes (studio, navy, dark, ocean) with
deliberate dark negative-fill cards and softboxes; `Scene.tsx` PMREM-filters them once and swaps
the active `scene.environment` at the preset thresholds.

`scene/backdrop.ts` is a full-screen fragment shader (no depth) that paints the studio gradient,
glow, caustic web, light shafts, flare, vignette and dither in display sRGB. It is the reason the
backgrounds read as photographed sets rather than flat colours.

`watch/waterfx.ts` is a self-contained water system: an analytic-noise surface shader (Fresnel,
sky/body layering, caustic threads, micro-glints, Snell window, foam, far haze) plus instanced
droplets, crown horns, foam clumps, torn sheet, ripple rings, bubbles and plankton. Everything is
seeded and progress-driven, so the splash is deterministic and disposes cleanly.

## 7. UI

`ui/Overlay.tsx` writes the DOM directly from a single rAF loop (no React re-render per frame):
hero fade, per-phase copy opacity/translate, depth stat, finale tracking, scrims, edge rail,
footer progress and live readouts. `ui/Annotations.tsx` projects world anchors to screen space
and lays out leader lines in two columns (a compact legend on mobile). `ui.css` is the entire
editorial design system — Bodoni Moda display, Inter support, Rajdhani for technical readouts.

The reduced-motion branch unmounts the film entirely and renders a long-form reading edition with
numbered pose chips, so the content is fully available without scroll choreography.

## 8. QA surface

`inspect.ts` installs `window.__INSPECT__` with `seek`, `setPose`, `seekPhase`, `setClock`,
`getState`, `getStats`, `probePixels`, `getAnchors`, `setReducedMotion` and `screenshotReady`.
It is the only way the capture/QA scripts drive the page, and it is what makes the evidence
reproducible. In production builds it is gated behind `?inspect=1` (see BUILD_AND_DEPLOY).
