# Project Submariner — Acceptance & Engineering Verification Report

## 1. Architecture Summary

- **Persistent Single Watch Model (`src/three/SubmarinerWatch.tsx`)**: All exterior, optical, dial/hand, Calibre 3235 movement, Triplock crown/tube/seal, caseback/gasket, and full Oystersteel + 18 ct yellow gold bracelet + articulated Oysterlock deployant clasp assemblies remain mounted inside one continuous `watchRoot` hierarchy across scroll progress `p ∈ [0, 1]`. No scene uses static product-photo swaps, video stand-ins, or image sequences.
- **Deterministic Reversible Timeline (`src/timeline/masterTimeline.ts`)**: Evaluates watch pose, quaternion interpolation, Cyclops magnification state, Triplock crown unscrewing/rotation, hands progression (anchored from `10:10:25`), 120-click unidirectional Cerachrom bezel stepping, monotonically separated front/rear Calibre 3235 exploded layers, Chromalight luminescence & bloom modulation, sealed pre-dive preparation, air-to-water impact, deep underwater descent, and full-bracelet finale directly as pure functions of `p ∈ [0, 1]`.
- **Custom Geometry, PBR Materials & GLSL Shaders**:
  - `src/three/geometry/`: Sculpted Oyster lugs & beveled crown shoulders (`caseGeometry.ts`), tapered 120-scallop coin-edge bezel (`bezelGeometry.ts`), 24 scalloped Triplock flutes + Coronet + 3 dots (`crownGeometry.ts`), solid end links + cambered Oyster bracelet + Oysterlock clasp with articulated two-blade deployant scissor hinge (`braceletGeometry.ts`), polar-grid spherical-cap optical Cyclops + sunray dial (`dialAndHandsGeometry.ts`), UV-mapped Perlage/Côtes de Genève plates & escapement assembly (`movementGeometry.ts`).
  - `src/three/textures/proceduralTextures.ts`: Royal cobalt sunray dial texture, Cerachrom gold PVD numeral ring, date wheel, Perlage/Côtes de Genève finish maps, and smooth domain-warped liquid caustic texture.
  - `src/three/environment/StudioEnvironments.tsx` & `WaterSystem.tsx`: Luxury silver-studio HDR light-tent with dark camera lens aperture baffle (`ENV_DOME_FRAG`), ACES-inverse matched engineering backdrop (`invertACES()` in `BACKDROP_FRAG`), caustic-textured studio tabletop, pre-compiled air/water interface surface with underwater distance attenuation, Fresnel-edge splash crest, droplets/bubbles, and seabed caustics.
  - `src/three/WatchScene.tsx`: Persistent `EffectComposer` (`multisampling={4}`, `<Bloom luminanceThreshold={1.25} />`, `<ToneMapping mode={ToneMappingMode.ACES_FILMIC} />`), signature-gated HUD synchronization (`onHudTick`), and production-gated `window.__SUBMARINER_DEBUG__` (`?qa=1` only).

---

## 2. Resolved Defects Across Verification Loops

1. **Cyclops Optical Magnification (`src/three/geometry/dialAndHandsGeometry.ts`, `src/three/materials/watchMaterials.ts`)**: Replaced low-curvature extruded Cyclops with a dense parametric polar-ring spherical-cap dome (`ior: 1.76`, `thickness: 0.0108`, softened outer bevel) delivering genuine ~2.1× optical refraction magnification of `28`/`29`/`30` without double-image splitting.
2. **Dark-Blue Steel & Blown-Out Bracelet Edges (`src/three/environment/StudioEnvironments.tsx`, `src/three/materials/watchMaterials.ts`)**: Replaced dark navy HDR environment dome with a balanced silver-studio light-tent + front camera aperture baffle, yielding authentic brushed 904L Oystersteel silver, warm 18 ct yellow gold, and deep royal cobalt dial/bezel contrast.
3. **Broken Bracelet Loop in Exploded Views (`src/three/geometry/braceletGeometry.ts`, `src/three/SubmarinerWatch.tsx`)**: Added an articulated two-blade Oysterlock deployant scissor hinge (`deployantBladeUnit`) that stays hidden inside the closed clasp during Phases 01–04/07–11 and unfolds cleanly behind the exploded caseback in Phases 05–06.
4. **Phase 06 Rear View Angle & Annotation Placement (`src/timeline/masterTimeline.ts`, `src/three/SubmarinerWatch.tsx`, `src/ui/OverlayUI.tsx`)**: Orbited `Q_REAR_3Q` to `-134°` exposing rotor, bridges, gear train, balance, and caseback ~44° face-on; pushed `Oyster Case` / `Caseback` anchors clear of the bracelet and expanded collision solver across desktop & mobile.
5. **Typography Contrast & Scrim Seam (`src/ui/OverlayUI.tsx`, `src/styles/main.css`, `src/timeline/masterTimeline.ts`)**: Switched caption/rail theme dynamically from actual `bgTopColor`/`bgBottomColor` perceptual luminance (fixing dark text on charcoal in Phase 07 `p = 0.63`), faded caption cleanly before `p = 0.865`, and fixed `.chapter-caption.on-dark::before` explicit ellipse fade radius (`92% 92%` -> `0%` at `94%`) eliminating the corner rectangle seam in Phases 08–09.
6. **Splash Crown Haze, Deep Underwater Framing & Clean Plates (`src/three/environment/WaterSystem.tsx`, `src/timeline/masterTimeline.ts`, `src/App.tsx`)**: Converted `splashCrownMat` to grazing-only Fresnel (`uBaseAlpha: 0`), lowered watch/camera depth in Phases 09–11 (`-0.106` to `-0.195 m`) with underwater surface attenuation so the watch sits genuinely submerged below Snell's window, and suppressed HTML/wake particles during clean environment plate captures.
7. **40 Hz Parent React Re-Render Churn (`src/three/WatchScene.tsx`)**: Added signature diffing (`hudSig`) before invoking `onHudTick`, eliminating unnecessary `<App>` / `<Canvas>` reconciliations when scrolling is idle.

---

## 3. Automated Verification Results

| Check | Command | Verified Result | Source |
| :--- | :--- | :--- | :--- |
| Timeline Invariants | `npm test` (`vitest run`) | `14/14` tests passed in `src/timeline/masterTimeline.test.ts` (reversibility, 8-bps seconds, 12:1 gearing, 120-click bezel, rear orientation angle, underwater depth margin, bloom confinement) | Latest Vitest run |
| Strict Typecheck & Bundle | `npm run build` (`tsc --noEmit && vite build`) | Exited `0` (`593` modules transformed) | Latest build run |
| Automated Browser E2E | `npm run qa:capture` (Chromium Playwright WebGL2) | `consoleErrorCount: 0`, `pageErrorCount: 0`, `debugExposedInProduction: false`, `midPageAnnotationsVisibleAfterScroll: true`, `chapterNavFinaleJumpVisible: true`, `resizeCanvasResponsive: true`, `reducedMotionBarVisible: true`, `reducedMotionChapterJumpWorks: true`, `ambientTicksInLume: true`, `ambientTicksInFinale: true`, `secondsHaltedInSetting: true` | `qa/reports/e2e-results.json` |
| Capture Coverage | `npm run qa:capture` & `npm run qa:compare` | `41` desktop renders, `7` clean environment plates, `15` intermediate frames, `12` dive sequence frames + 4×3 `dive-contact-sheet.png`, `8` mobile renders, `3` tablet renders, `reduced-motion-mode.png`, `11` PDF-to-render comparison plates, `11` synced `qa/regression-baselines/` snapshots | `qa/` directories |
| Reverse-Scroll Sweep (Headless ANGLE) | `desktopSweep` in `qa:capture` | `samples: 59`, `reverseConsistencyCheck: true`, `avgFrameMs: 48.03`, `maxFrameMs: 771.2`, `estimatedFps: 20.8` | `qa/performance/perf-metrics.json` |

---

## 4. Known Limitations & Honest Assessment

- **Headless ANGLE Frame Rate vs. Native GPU**: Under Playwright headless Chromium on ANGLE D3D11 (`transmissionResolutionScale: 1.0` + `multisampling={4}` + persistent `EffectComposer`), the rapid programmatic `0 -> 1 -> 0` sweep averages `48.03 ms/frame` (`~20.8 fps`) with a `771.2 ms` `maxFrameMs` spike during sweeping; real 60 Hz desktop and 30 FPS mobile hardware frame pacing remain unverified on native hardware GPUs.
- **Photorealistic Reference Gap**: PDF target illustrations (notably ultra-high-frequency anisotropic studio reflections, dense water foam ribbons, and ray-traced droplet refraction on Pages 11 & 13) exceed what real-time procedural WebGL2 geometry + shader textures achieve.
- **Unverified Environments**: Real Safari/macOS WebGL2, real mobile iOS/Android touch-scroll physics, and external production hosting were not tested in this workspace.
