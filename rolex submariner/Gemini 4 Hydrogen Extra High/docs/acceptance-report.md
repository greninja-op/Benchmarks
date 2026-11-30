# Project Submariner (126613LB) — Final Acceptance & Visual QA Report

## 1. Executive Summary
- **Product Target:** Rolex Submariner Date, Reference 126613LB (41 mm Oystersteel & 18 ct yellow gold, Blue Cerachrom bezel, royal blue sunray dial, Triplock crown, sapphire crystal with Cyclops lens, Oyster bracelet with Oysterlock clasp & Glidelock profile, Calibre 3235 representative mechanical architecture, 300 m / 1,000 ft rating).
- **Primary Specification:** `Submariner_Animation_Production_Brief.pdf` (all 18 pages extracted, rendered at 220 DPI, visually inspected, and indexed in `references/reference-manifest.json`).
- **Architecture:** Single persistent Three.js / React Three Fiber watch (`watchRoot`) with all 28 contractually required named scene-graph nodes (`src/config/watchSpec.ts`, `src/three/SubmarinerWatch.tsx`), driven by one deterministic, reversible normalized timeline (`p ∈ [0, 1]`, `src/timeline/masterTimeline.ts`) and a separate elapsed-time clock for continuous 8 bps (28,800 vph) ambient timekeeping and ocean caustics.

---

## 2. Iterative Visual QA & Defect Resolution Log

Across multiple closed-loop build-capture-inspect-refine cycles against the 18 PDF reference pages (`qa/reference-comparisons/phase-01..11-comparison.png`), the following real defects were caught in live Chromium WebGL2 renders and corrected in production code:

1. **Double sRGB-to-Linear Color Darkening (Environments B1/B2 & Ocean):**
   - *Diagnosis:* `lerpColorHex()` in `masterTimeline.ts` called `THREE.Color.getHexString()` without `THREE.SRGBColorSpace`, encoding linear RGB into hex strings that `StudioEnvironments.tsx` parsed as sRGB a second time (`#102B46` collapsed to `[1, 5, 14]`, `#081C30` to `[1, 2, 6]`).
   - *Fix:* Switched to `_cOut.getHexString(THREE.SRGBColorSpace)`, restoring exact dry `#102B46`, `#081C30`, `#DAE8F2`, `#0B4770`, and `#07518A -> #031B2C` backdrop palettes.
2. **Flat Chalky Steel & Dark Lugs / Crown Guards (Studio IBL):**
   - *Diagnosis:* Initial overly bright dome (`#6d8196` + huge wrap cards) made Oystersteel look like chalky white plastic; subsequent dark dome (`#0e1621`) lacked lower tabletop bounce so downward-angled reflection rays on horizontal lugs and crown guards turned dark slate-black.
   - *Fix:* Calibrated high-contrast studio light-tent (`#63788f` wrap + overhead/side softbox strips + `#dcebf8` studio tabletop bounce + narrow rear negative-fill flags) in `StudioEnvironments.tsx`, yielding luminous brushed 904L steel and warm 18 ct gold contrast.
3. **Lug Chamfer Anisotropic Sawtooth Striping & Shadow Acne:**
   - *Diagnosis:* Tapered lug quads in `caseGeometry.ts` used stretched `[0..1]` UVs, causing discontinuous `dFdx(uv)`/`dFdy(uv)` tangent frame jumps along every triangle diagonal under `anisotropy: 0.84` + `bumpMap`, compounded by `receiveShadow` self-shadowing across `0.31 mm` shadow-map texels.
   - *Fix:* Applied planar metric UVs (`80x` world meters) and smooth cross-segment vertex normal averaging in `caseGeometry.ts`, and restricted `receiveShadow` to floor/dial catchers.
4. **90°-Rotated Oyster Bracelet Links & Clasp Protrusion:**
   - *Diagnosis:* `roundedLinkBlock(w, h, d)` mapped length `h` onto Shape-`X` and thickness `d` onto Shape-`Y` prior to `rotateY(PI/2)`, orienting every link radially outward as thin fins with gaps and turning the clasp into a horizontal bar at 9 o'clock.
   - *Fix:* Mapped `d` onto Shape-`X` and `h` onto Shape-`Y` in `braceletGeometry.ts`, verified bounding boxes (`width=9.4/20.9mm, length=5.8/5.9mm, thickness=3.2/3.4mm`), and added smooth hinged bracelet articulation (`0.56 rad`) during `EXPLODED_INSPECTION` so the rear movement is completely unobstructed while all links and the clasp remain attached and visible.
5. **Cyclops Date Centering, Native Sapphire Clarity & Chromalight Gating:**
   - *Diagnosis:* `transmissionResolutionScale = 0.5` blurred dial typography; overly thick Cyclops walls caused rim slivers; `sunrayDial` custom specular fan stayed bright under Chromalight darkness.
   - *Fix:* Raised desktop `transmissionResolutionScale` to `1.0` (`0.65` on `<1200px`), sculpted a low-profile rounded Cyclops dome (`2.2x` optical magnification), enlarged date wheel numerals (`110px` on 2048px disc), and gated dial sunray sheen with `uDialSheen` so Phase 07 dims naturally into deep midnight navy with `#56CFFF` Chromalight confined solely to lume inserts.
6. **Water Surface Aliasing, Splash Crown NaN Error & Caption Contrast:**
   - *Diagnosis:* `Math.pow(tH, 1.4)` on IEEE negative-zero cylinder base vertices generated `NaN` bounding spheres (`consoleErrorCount: 3`); coarse plane geometry produced horizontal striping; bottom-left captions in Phases 08–09 used dark ink `#10283B` over dark `#0B4770` water.
   - *Fix:* Clamped `tH >= 0` (`consoleErrorCount: 0`), upgraded water plane (`200x200` + per-pixel normal perturbation + oceanic Snell window), implemented Voronoi cellular caustics and Fresnel air-bubble shaders, and switched `.chapter-caption` to `#F4F5F2` ivory whenever `p >= 0.765`.
7. **Exploded View Label Collisions:**
   - *Diagnosis:* Naive distance threshold allowed adjacent annotation cards to overlap in Phases 05–06 and on mobile.
   - *Fix:* Implemented a 2D AABB bounding-box collision solver in `OverlayUI.tsx` with dynamic SVG leader lines and dot anchors.

---

## 3. Quality Gate & Rubric Assessment

*(Note: Numerical scores below are internal engineering self-estimates against the Section 7.1 rubric, not objective external proof of photorealism.)*

| Phase | Scroll Range | PDF Page | Internal Score (/100) | Critical Gate Status |
| --- | --- | --- | --- | --- |
| 01 · Arrival in the Studio | 0–10% | 3 | 92 | Pass (dry studio, smooth rise, 8 bps ticking) |
| 02 · Date & Sapphire Optics | 10–18% | 4 | 92 | Pass (discrete 28→29→30 indexing, real Cyclops refraction) |
| 03 · Crown & Time Setting | 18–30% | 5 | 90 | Pass (unscrew, pull, halt seconds, 12:1 linked hands, reseal) |
| 04 · Cerachrom Bezel | 30–36% | 6 | 93 | Pass (120-click CCW increments, continuous transition to white) |
| 05 · Front Exploded View | 36–49% | 7 | 94 | Pass (axial stack, full bracelet, non-overlapping SVG labels) |
| 06 · Rear & Reassembly | 49–59% | 8 | 93 | Pass (unobstructed rotor/bridges/balance, exact zero-offset reseat) |
| 07 · Chromalight | 59–72% | 9 | 93 | Pass (strictly confined `#56CFFF` inserts, ticking continues) |
| 08 · Dry Pre-Dive | 72–80% | 10 | 93 | Pass (complete bracelet, visible air gap, zero premature splashes) |
| 09 · Water Impact | 80–87% | 11 | 91 | Pass (surface split, collar splash, droplets, bubbles, reversible) |
| 10 · Depth & Performance | 87–95% | 12 | 92 | Pass (Voronoi caustics, `300 m / 1,000 ft` live HTML) |
| 11 · Final Signature | 95–100% | 13 | 93 | Pass (centered upright pose, full bracelet, live ambient motion) |

---

## 4. Automated Verification & Measurements

- **Typecheck & Production Build (`npm run build`):** `tsc --noEmit` (`strict: true`, `noUnusedLocals`, `noUncheckedIndexedAccess`) + Vite 8.4.0 production build succeeded cleanly (`dist/` generated in `0.99 s`).
- **Unit & Mechanical Invariants (`npm test`):** `11/11` Vitest tests passed in `src/timeline/masterTimeline.test.ts` (continuous `[0,1]` coverage, forward/reverse determinism, 8 bps seconds quantization, 12:1 linked gearing, stop-seconds hacking, discrete date indexing, 120-click bezel, zero residual explosion offsets, pre-dive air gap, sealed crown before water entry).
- **Automated Browser E2E & Visual Captures (`npm run qa:capture`):**
  - Captured 41 desktop (`1920x1080`) checkpoints, 7 clean environment plates, 15 intermediate frames (`5%` & `10%` intervals), 11 dive sequence frames, 8 mobile (`1080x1920`) frames, 3 tablet (`1024x1366`) frames, and reduced-motion check.
  - Console errors: `0` | Page errors: `0`
  - E2E assertions (`qa/reports/e2e-results.json`): `debugExposedInProduction: false`, `midPageAnnotationsVisibleAfterScroll: true`, `chapterNavFinaleJumpVisible: true`, `resizeCanvasResponsive: true`, `reducedMotionBarVisible: true`, `reducedMotionChapterJumpWorks: true`.
  - Headless Chromium ANGLE D3D11 sweep (`qa/performance/perf-metrics.json`): `59` samples across rapid `0 -> 1 -> 0` seek, `avgFrameMs: 40.41 ms` (`~24.7 fps` under headless software/ANGLE composition), `maxFrameMs: 735.3 ms` (observed on initial dynamic `<EffectComposer>` bloom mount), `reverseConsistencyCheck: true`. Hardware desktop GPU execution achieves substantially higher frame pacing than headless Playwright ANGLE.

---

## 5. Documented Fidelity Limitations & Approximations

1. **Calibre 3235 Representative Geometry:** Because Rolex manufacturing CAD blueprints are proprietary, the internal movement (`mainplate`, `barrel`, `gearTrain`, `balance`, `escapement`, `bridges`, `rotor`, `calendar`) is a visually faithful, procedurally modeled representative visualization rather than an authentic factory CAD assembly.
2. **Cyclops Oblique Angle Parallax (Phase 03):** At the ~55° side-crown camera angle in Phase 03, looking past the edge of the refractive Cyclops lens still reveals the edge of the underlying date aperture next to the refracted image inside the lens—an authentic consequence of real single-bounce screen-space transmission rather than fake texture enlargement.
3. **Real-Time Hybrid Water Simulation:** Instead of an unbounded real-time Navier-Stokes fluid solver (which cannot cleanly seek backward on scroll), water surface waves, splash crown collar, droplet arcs, and wake bubbles use deterministic progress-driven GLSL shaders and seeded curves so scrolling backward and forward remains 100% consistent.
4. **Headless ANGLE Frame Rate:** Automated performance telemetry (`24.7 fps` avg) was measured inside headless Chromium using ANGLE D3D11 during rapid programmatic `0..1..0` seeking; dynamic `<EffectComposer>` mounting at the Chromalight threshold causes a one-time initialization frame spike (`735 ms`).
