# Project Submariner — Acceptance & Engineering Verification Report

## 1. Architecture Summary

- **Persistent Single Watch Model (`src/three/SubmarinerWatch.tsx`)**: All exterior, optical, dial/hand, Calibre 3235 movement, Triplock crown/tube/seal, caseback/gasket, and full Oystersteel + 18 ct yellow gold bracelet assemblies remain mounted inside one continuous `watchRoot` hierarchy across scroll progress `p ∈ [0, 1]`. No scene uses static product-photo swaps, video stand-ins, or image sequences.
- **Deterministic Reversible Timeline (`src/timeline/masterTimeline.ts`)**: Evaluates watch pose, quaternion interpolation, Cyclops magnification state, Triplock crown unscrewing/rotation, hands progression (anchored from `10:10:25`), 120-click unidirectional Cerachrom bezel stepping, monotonically separated front/rear Calibre 3235 exploded layers, Chromalight luminescence & bloom modulation, sealed pre-dive preparation, air-to-water impact, underwater depth, and full-bracelet finale directly as pure functions of `p ∈ [0, 1]`.
- **Custom Geometry, PBR Materials & GLSL Shaders**:
  - `src/three/geometry/`: Sculpted Oyster lugs & lofted crown shoulders (`caseGeometry.ts`), 120 scalloped bezel flutes (`bezelGeometry.ts`), 24 scalloped Triplock flutes + Coronet + 3 dots (`crownGeometry.ts`), solid end links + cambered Oyster bracelet + Oysterlock clasp (`braceletGeometry.ts`), parabolic convex Cyclops + sunray dial (`dialAndHandsGeometry.ts`), UV-mapped Perlage/Côtes de Genève plates & escapement assembly (`movementGeometry.ts`).
  - `src/three/textures/proceduralTextures.ts`: Royal cobalt sunray dial texture, Cerachrom gold PVD numeral ring, date wheel, Perlage/Côtes de Genève finish maps, and smooth domain-warped liquid caustic texture.
  - `src/three/environment/StudioEnvironments.tsx` & `WaterSystem.tsx`: Continuous studio reflection dome shader (`ENV_DOME_FRAG`), ACES-inverse matched engineering backdrop (`invertACES()` in `BACKDROP_FRAG`) for white-room transmission matching, pre-compiled air/water interface surface, splash crest, droplets/bubbles, and seabed caustics.
  - `src/three/WatchScene.tsx`: Persistent `EffectComposer` (`multisampling={4}`, `<Bloom luminanceThreshold={1.25} />`, `<ToneMapping mode={ToneMappingMode.ACES_FILMIC} />`) preventing dynamic mount tone-mapping discontinuities, plus production-gated `window.__SUBMARINER_DEBUG__` (`?qa=1` only).

---

## 2. Resolved Defects Across Verification Loops

1. **Missing `ANNOTATED_NODES` Definition (`src/three/SubmarinerWatch.tsx`)**: Replaced stale reference with distinct `FRONT_ANNOTATED_NODES` (`p < 0.495`) and `REAR_ANNOTATED_NODES` (`p >= 0.495`) schedules mapped to verified `nodeMap` objects.
2. **Cyclops Double-Date Artifact (`src/config/watchSpec.ts`, `src/three/geometry/dialAndHandsGeometry.ts`)**: Widened Cyclops aperture to `0.0061 m × 0.0044 m` (spec `[0.0064, 0.0047, 0.00062]`) with smooth parabolic convexity and lowered seating (`z = 0.00040`), eliminating the `3|30` split distortion in macro phases.
3. **White-Studio Transmitted Sapphire Darkening (`src/three/environment/StudioEnvironments.tsx`, `src/three/WatchScene.tsx`)**: Added analytic `invertACES()` pre-compensation in `BACKDROP_FRAG` alongside `#include <tonemapping_fragment>` and persistent `EffectComposer` `ToneMappingMode.ACES_FILMIC`, eliminating the opaque grey sapphire puck in Phase 05/06.
4. **Faceted Geometry & Caseback Pie-Wedge Reflections (`src/three/geometry/*`)**: Increased `middleCase`/`caseInteriorLip` segments from `112` to `224`, lofted crown shoulders, separated flat caseback disc from beveled ring, and upgraded bezel (`120` flutes) and Triplock crown (`24` flutes).
5. **Chalky HDR Reflections & ANGLE `pow(0, y)` Hazard (`src/three/environment/StudioEnvironments.tsx`, `src/three/materials/watchMaterials.ts`)**: Replaced block `Lightformer` patches with continuous softbox lobes (`pow(max(0.0001, ...))`) over dark slate tones so 904L steel and 18 ct gold retain metallic contrast.
6. **Rear Exploded Occlusion & Texture UVs (`src/config/watchSpec.ts`, `src/three/geometry/movementGeometry.ts`, `src/timeline/masterTimeline.ts`)**: Separated rear stack (`bridges`, `rotor`, `case`, `caseGasket`, `caseback`) monotonically behind mainplate (`-0.013` to `-0.090 m`), oriented camera `Q_REAR_3Q`, and added planar UVs to movement plates.
7. **Wrist Loop Clipping & Anchor Drift (`src/three/SubmarinerWatch.tsx`, `src/config/watchSpec.ts`, `src/styles/main.css`)**: Expanded loop height (`0.096 m`), shifted bracelet hinges into `endLinks` pockets `(0, ±0.0226, -0.0022)`, anchored `Hands Set` from stationary `dialGroupRef`, suppressed HTML annotations when `setCleanPlate(true)` is active, and removed bordered chapter scrims in favor of corner vignette shadows.
8. **Dive Motion Sequence Tile 12 Gap (`scripts/qa_capture.mjs`, `qa/motion-recordings/dive-contact-sheet.png`)**: Updated sequence capture to 12 frames (`dive-seq-00.png`..`dive-seq-11.png`) filling all 4×3 contact-sheet tiles.

---

## 3. Automated Verification Results

| Check | Command | Verified Result | Source |
| :--- | :--- | :--- | :--- |
| Timeline Invariants | `npm test` (`vitest run`) | `13/13` tests passed in `src/timeline/masterTimeline.test.ts` (including open `10:10:25` pose and bloom confinement to dark lume phase) | Latest Vitest run |
| Strict Typecheck & Bundle | `npm run build` (`tsc --noEmit && vite build`) | Exited `0` (clean production bundle) | Latest build run |
| Automated Browser E2E | `npm run qa:capture` (Chromium Playwright WebGL2) | `consoleErrorCount: 0`, `pageErrorCount: 0`, `debugExposedInProduction: false`, `midPageAnnotationsVisibleAfterScroll: true`, `chapterNavFinaleJumpVisible: true`, `resizeCanvasResponsive: true`, `reducedMotionBarVisible: true`, `reducedMotionChapterJumpWorks: true` | `qa/reports/e2e-results.json` |
| Capture Coverage | `npm run qa:capture` & `npm run qa:compare` | `41` desktop renders, `7` clean environment plates, `15` intermediate frames, `12` dive sequence frames + 4×3 `dive-contact-sheet.png`, `8` mobile renders, `3` tablet renders, `reduced-motion-mode.png`, `11` PDF-to-render comparison plates, `11` refreshed `qa/regression-baselines/` snapshots | `qa/` directories |
| Reverse-Scroll Sweep (Headless ANGLE) | `desktopSweep` in `qa:capture` | `samples: 59`, `reverseConsistencyCheck: true`, `avgFrameMs: 45.47`, `maxFrameMs: 791.1`, `estimatedFps: 22` | `qa/performance/perf-metrics.json` |

---

## 4. Known Limitations & Honest Assessment

- **Headless ANGLE Frame Rate vs. Native GPU**: Under Playwright headless Chromium on ANGLE D3D11 (`transmissionResolutionScale: 1.0` + `multisampling={4}` + persistent `EffectComposer`), the rapid programmatic `0 -> 1 -> 0` sweep averages `45.47 ms/frame` (`~22 fps`) with a single `791.1 ms` `maxFrameMs` spike (not verified on native desktop 60 Hz display or hardware iOS/Android GPU).
- **Photorealistic Reference Gap**: PDF target frames (notably macro lighting, dense metallic reflections, underwater volumetric god-rays, and high-frequency water foam/droplet refractions on Pages 11 & 13) exceed what real-time procedural WebGL2 geometry + shader textures achieve without HDR baked photography or volumetric ray-marched light shafts.
- **Unverified Environments**: Real Safari/macOS WebGL2, real mobile iOS/Android touch-scroll physics, and external production hosting were not tested in this workspace.
