# Project Submariner — SPEC

Scroll-driven photorealistic product film for the Rolex Submariner Date **126613LB**
(yellow Rolesor, blue Cerachrom bezel, blue sunray dial). One persistent 3D watch,
one camera rig, normalized scroll timeline `p = 0..1`. Primary specification:
`Submariner_Animation_Production_Brief.pdf` (18 pages, ingested into `references/`).

## Art direction

- **Feel:** luxury campaign × industrial product visualization. Perpetually rendered
  product film the visitor controls by scrolling. No cards/dashboard chrome.
- **Palette (PDF p.14):** studio white `#F7F8FA`, ice `#C4DCEB`, dry navy `#081C30`,
  engineering white `#FFFFFF`, charcoal `#101820`, lume black `#02060A`,
  Chromalight `#56CFFF`, ocean `#07518A`, depths `#031B2C`, dark type `#10283B`,
  ivory `#F4F5F2`, gold accent `#CBA66A` (accents only).
- **Type:** Bodoni Moda (campaign serif) + Inter (UI/labels), hero tracking
  0.14–0.24em. OFL Google Fonts; not Rolex proprietary faces.
- **Lens:** 35–50mm-equivalent feel; FOV ~32–42° desktop, widened on portrait.
  Camera moves on continuous splines; quaternion slerp for orientation.
- **Scale:** meters. Case Ø 0.041 m, case height ~0.0125 m, bracelet loop ~0.19 m tall.

## Architecture (PDF p.15, versions verified before install)

TypeScript strict + React + Vite · Three.js via React Three Fiber + Drei ·
GSAP ScrollTrigger (single normalized timeline, scrub ~0.5s) · GLSL water/caustics/
dial shaders · WebGL2 · HTML/CSS overlays + projected annotations · Playwright QA ·
Vitest for deterministic timeline/mechanics logic.

- **Geometry:** parametric generators (lathe case/bezel/crown/caseback with fluting,
  extruded hands/markers/lugs/bridges/gears, instanced bracelet links/screws).
  No single generated mesh: the brief mandates individually addressable nodes with
  stable pivots for crown/date/bezel/explosion. Required nodes per PDF p.16:
  `watchRoot, case, caseback, caseGasket, crystal, cyclops, bezelCarrier, bezelInsert,
  pip, dial, hourHand, minuteHand, secondsHand, dateDisc, crown, stem, tube, seals,
  mainplate, calendar, barrel, gearTrain, balance, escapement, bridges, rotor,
  braceletLinks, clasp`. Runtime transform manifest exported via debug API.
- **Movement:** representative Calibre 3235 (mainplate, barrel, center/third/fourth
  wheels, escapement, balance+hairspring, calendar, perpetual rotor, ruby jewels,
  screws). Approximations documented; never claimed as manufacturer CAD.
- **Materials:** PBR metals; brushed steel anisotropy (roughness/normal detail),
  polished gold, glossy blue ceramic, sunray dial (radial-brush canvas maps + sheen),
  sapphire `MeshPhysicalMaterial` transmission IOR 1.76 with thickness, separate
  Cyclops lens. Lume inserts share one emissive-controlled material (#56CFFF).
- **Water:** shared world plane `y=0`, custom shader surface (animated normals,
  fresnel, depth tint), deterministic splash crown + ripple rings + droplets/bubbles
  parametrized purely by `p` (+ ambient phase for calm drift). No fluid sim, so
  reverse scrolling is exact. Caustics injected into watch PBR materials and the
  underwater backdrop shader, strength driven by `p`.
- **Debug/QA contract `window.__INSPECT__`:** `ready`, `viewpoints` (checkpoint
  names), `teleport(name|progress)`, `screenshotReady()`, `getState()`,
  `getStats()`, `setState({progress})`, plus `window.__SUBMARINER_DEBUG__`
  (seek, freeze clock/water, mechanical state, transform manifest). Dev-only.

## Timeline (canonical, PDF pp.3–13)

| p | Phase | Key mechanics |
|---|-------|---------------|
| 0.00–0.10 | Arrival studio | load-driven rise 1.4s once; face 60–70° off front-on; seconds ticking |
| 0.10–0.18 | Date/sapphire | orbit to front-on, dolly to Cyclops; date disc indexes 28→29 (~0.14), 29→30 (~0.16) |
| 0.18–0.30 | Crown/time-set | unscrew 0.21, pull 0.23, crown↔hands linked + seconds halted ~0.23–0.28, reseal by 0.30 |
| 0.30–0.36 | Bezel | CCW discrete clicks; navy→white env crossfade; side-rest at 0.36 |
| 0.36–0.49 | Front explosion | axial layers separate; HTML annotations stagger in |
| 0.49–0.59 | Rear explosion + reassembly | orbit to rear; reverse paths; zero residual offset at 0.58–0.59 |
| 0.59–0.72 | Chromalight | front-on hold; light fades to black; only lume inserts emit |
| 0.72–0.80 | Dry pre-dive | wide side ¾ above water plane, visible air gap, crown sealed |
| 0.80–0.87 | Water impact | fall through surface; splash/ripples/droplets; waterline coherent |
| 0.87–0.95 | Underwater depth | ¾ descend, caustics, fog; HTML “300 m / 1,000 ft” ~0.90 |
| 0.95–1.00 | Finale | rotate upright front-on; SUBMARINER reveal; ambient continues |

Mechanical rules: dial fixed; hour/minute geared 12:1 via crown in setting window;
seconds (8 steps/s ≈ 28,800 vph) tick in ambient time, halt only while setting;
date changes only in the staged demo window; bezel is unidirectional CCW (return to
zero happens by reassembly seating, never CW while installed); crown fully sealed
before p=0.80; lume confined to inserts. No battery/circuit representations.

## Budgets & gates (measured, never promised)

- Desktop 1280×720: avg FPS ≥ 50, 1% low ≥ 30 (QA gate); brief target ~60 capable HW.
- Mobile: ≥ 30 FPS target on supported hardware (emulation labelled as such).
- Draw calls ≤ 180, triangles ≤ 1.5M, JS heap < 512 MB, 0 console/page/network errors.
- Viewports: 1920×1080, 1280×720, 390×844, 1080×1920 captures per checkpoint where feasible.
- Visual rubric per phase (100 pts): geometry 20, materials 20, camera 15, light/env 15,
  motion 15, mechanics 10, type 5; target ≥90, critical defects override score.

## Documented decisions / limitations (initial)

1. **Procedural parametric geometry** instead of a generated/Blender GLB hero asset:
  PDF pp.4/9/15 require named addressable components and parametric generators;
  a single generated mesh cannot articulate crown, date disc, bezel, or explosion.
2. **Cyclops magnification (known limitation):** date disc is true-scale under a
  real transmissive lens geometry (IOR 1.76). Three.js transmission does not
  reproduce the 2.5× plano-convex magnification of the physical Rolex stack, so
  numerals appear smaller than the reference macro (still legible; the disc
  physically indexes behind the dial). A custom render-target refraction lens
  was prototyped and removed after cross-driver sampling instability; numerals
  are never enlarged independently of the lens optics.
3. **Water** is a deterministic hybrid (shader surface + mesh splash + seeded
  particles), not a fluid simulation (PDF p.14/15 sanctioned hybrid).
4. **Movement layout** is representative Calibre 3235, not verified CAD (PDF p.8/16).
5. Scroll length ~1400vh (14 viewport heights), tuned after browser testing.
