# Project Submariner — Acceptance & Engineering Verification Report

## 1. Architecture Summary

- **Persistent Single Watch Model (`src/three/SubmarinerWatch.tsx`)**: All exterior, optical, dial/hand, Calibre 3235 movement, Triplock crown/tube/seal, caseback/gasket, and full Oystersteel + 18 ct yellow gold bracelet + curved Oysterlock clasp assemblies remain mounted inside one continuous `watchRoot` hierarchy (including all 28 required PDF page 16 named nodes) across scroll progress `p ∈ [0, 1]`. No scene uses static product-photo swaps, video stand-ins, or image sequences.
- **Deterministic Reversible Timeline (`src/timeline/masterTimeline.ts`)**: Evaluates watch pose, quaternion interpolation, Cyclops magnification state, Triplock crown unscrewing/rotation/resealing (fully sealed by `p = 0.285`), linked 12:1 hands progression anchored at `10:10:37` with zero-discontinuity timekeeping pause (`timekeepingClockRef` in `src/three/WatchScene.tsx`), 120-click unidirectional Cerachrom bezel stepping, monotonically separated front/rear Calibre 3235 exploded layers, Chromalight luminescence & bloom modulation, sealed dry pre-dive preparation, air-to-water impact, deep underwater descent, and full-bracelet finale directly as pure functions of `p ∈ [0, 1]`.
- **Custom Geometry, PBR Materials & GLSL Shaders**:
  - `src/three/geometry/`: Smooth monotonic cubic-Bezier tapered Oyster lugs & sculpted crown guards (`caseGeometry.ts`), welded-normal 120-scallop coin-edge bezel with 0.63 mm luminous pip (`bezelGeometry.ts`), smooth sinusoidal lofted 24-flute Triplock crown + extended 8.5-turn 3D helical machined tube threads & recessed seals (`crownGeometry.ts`), recessed curved Solid End Links + 15-link-per-side continuously tapering (`21 -> 15.6 mm`) ergonomic elliptical Oyster bracelet & Oysterlock clasp with articulated folding deployant linkage (`braceletGeometry.ts`), polar-grid spherical-cap optical Cyclops + 0.64 mm stepped glossy date aperture + separate front sunray / rear rhodium-metal dial & date-disc material groups + faceted dihedral-ridge gold hands & pinion collets (`dialAndHandsGeometry.ts`), UV-mapped Perlage/Côtes de Genève plates, 18 ct gold jewel chatons, sculpted rotor Coronet, and 7-bearing Perpetual rotor (`movementGeometry.ts`).
  - `src/three/textures/proceduralTextures.ts`: Royal cobalt sunray dial texture, Cerachrom gold PVD numeral ring with bevel-ramped bump map and gold-outlined 12 o'clock ceramic triangle surrounding the 3D pip, 4096×4096 date wheel, high-contrast mirror-brushed rehaut engraving, Perlage/bright Côtes de Genève finish maps, and smooth domain-warped liquid caustic texture.
  - `src/three/materials/watchMaterials.ts` & `src/three/environment/`: High-contrast studio IBL (`ENV_DOME_FRAG` with balanced front-silver bounce for rear rhodium movement clarity), infinite-resolution analytical radial sunray micro-brushing, AR-coated `IOR 1.76` Snell transmission across flat crystal and convex Cyclops lens, studio-modulated crystal bevel highlights (eliminating dark-mode white halo), triplanar-projected underwater watch caustics, opaque studio tabletop footprint eliminating 9:16 portrait bracelet bleed, and a real half-res **planar refraction `WebGLRenderTarget` (`IOR 1.333`)** in `WaterSystem.tsx` refracting submerged geometry strictly beneath the waterline during Phases 08–09.
  - `src/three/WatchScene.tsx` & `src/App.tsx`: Hook-order-safe WebGL2 availability & live context-loss fallback, persistent `EffectComposer` (`multisampling={2}`), dynamic `transmissionResolutionScale` (`1.0` during `p ∈ [0.08, 0.31]` macro optics, `0.55–0.75` elsewhere) + automatic slow-GPU quality downgrade, production-gated `window.__SUBMARINER_DEBUG__` (`?qa=1` only), and full responsive/reduced-motion chapter navigation (`src/styles/main.css`).

---

## 2. Resolved Defects Across Verification & Review Loops

1. **Zero-Discontinuity Stop-Seconds Hacking (`src/timeline/masterTimeline.ts`, `src/three/WatchScene.tsx`)**: Fixed backward/forward seconds-hand teleportation upon entering/exiting `TIME_SETTING` (`p = 0.232..0.268`) by separating `timekeepingClockRef` (paused cleanly while `secondsHalted` is active) from `waterClockRef` and forwarding `haltedClockSeconds` to `evaluateTimeline`.
2. **React Hooks Order Fix on WebGL Context-Loss Fallback (`src/App.tsx`)**: Moved `canvasStage = useMemo(...)` above the `if (!webglAvailable || contextLost)` guard so triggering `WEBGL_lose_context` cleanly renders `.webgl-fallback` without throwing a React hook-count mismatch error.
3. **Mobile `390×844` Reduced-Motion Bar Overflow & Overlap Fix (`src/styles/main.css`)**: Replaced `flex-wrap: nowrap; justify-content: center; overflow-x: auto` (which pushed 6 of 11 buttons outside the `390px` viewport) with responsive `flex-wrap: wrap` and bottom caption/finale clearance so every chapter button is accessible and collision-free.
4. **Phase 03 Rear Bracelet Curtain & Helical Thread Visibility (`src/timeline/masterTimeline.ts`, `src/three/geometry/crownGeometry.ts`)**: Adjusted Phase 03 camera azimuth to `~14°` (`[0.028, 0.0003, 0.055]`), hiding the rear Oysterlock clasp completely behind the middle case against pure `#081C30` navy, while extending the 8.5-turn CNC helical threads and slimming the Viton seals so threads and seals are unmistakably legible.
5. **Phase 07 White Crystal Halo & Phase 01/08 AR Clarity (`src/three/materials/watchMaterials.ts`, `src/three/environment/StudioEnvironments.tsx`)**: Modulated sapphire/Cyclops edge bevel glints by `uDialSheen` (eliminating the glowing white ring in Chromalight dark mode), tuned AR-coated sapphire reflectance (`clearcoat: 0.06`, `reflectivity: 0.26`) and Cerachrom clearcoat so royal blue dial/bezel contrast stays rich at grazing angles, and eliminated the 9:16 mobile portrait bottom-corner floor alpha bleed.
6. **Phase 04/05/06 Fidelity & Planar Water Refraction (`src/three/geometry/*`, `src/three/environment/WaterSystem.tsx`)**: Changed the 12 o'clock bezel triangle to a gold-bordered ceramic cutout around the 3D pip, added distinct brushed metal rear material groups to `dialPlate` and `dateDisc` for Phase 06 rear inspection, fixed `FRONT_ANNOTATED_NODES` `caseback` and `secondsHand` anchor positions, added live `refractRT` (`IOR 1.333`) planar refraction in `WaterSystem.tsx`, fixed bright water droplet shading, and softened the abyssal caustic seabed (`y = -0.52`) + Phase 11 finale camera margin (`z = 0.194`).

---

## 3. Automated Verification Results

| Check | Command | Verified Result | Source |
| :--- | :--- | :--- | :--- |
| Timeline & Contract Tests | `npm test` (`vitest run`) | `16/16` tests passed in `src/timeline/masterTimeline.test.ts` (reversibility, 8-bps ticks, zero-jump `TIME_SETTING` halt, 12:1 gearing, crown seal at `p=0.285`, 120-click bezel, all 28 required nodes, normalized quaternions across `0..1`, underwater depth & bloom confinement) | Latest Vitest run |
| Strict Typecheck & Bundle | `npm run build` (`tsc --noEmit && vite build`) | Exited `0` (`593` modules transformed) | Latest build run |
| Automated Browser E2E & Video | `npm run qa:capture` (Chromium Playwright WebGL2) | `consoleErrorCount: 0`, `pageErrorCount: 0`, `debugExposedInProduction: false`, `wheelScrollWorks: true`, `keyboardScrollWorks: true`, `webglContextLossFallbackWorks: true`, `missingRequiredNodesCount: 0`, `phoneReducedMotionButtonsInBounds: true`, `phoneReducedMotionNoOverlapCyclops: true`, `phoneReducedMotionNoOverlapFinale: true`, `secondsHaltedInSetting: true`, `secondsNoJumpOnHalt: true`, `motionVideoRecorded: true` (`qa/motion-recordings/journey-highlights.webm`) | `qa/reports/e2e-results.json` |
| Capture & Comparison Plates | `npm run qa:capture` & `npm run qa:compare` | `41` desktop (`1920×1080`), `7` clean environment plates, `21` intermediate frames (`0%..100%`), `12` dive frames + `dive-contact-sheet.png`, `journey-highlights.webm`, `8` mobile (`1080×1920`), `3` tablet (`1024×1366`), `reduced-motion-mode.png`, `11` PDF-to-render comparison boards | `qa/` directories |
| Reverse-Scroll Sweep (Headless ANGLE) | `desktopSweep` in `qa:capture` | `samples: 59`, `reverseConsistencyCheck: true`, `avgFrameMs: 74.58`, `maxFrameMs: 1344.2`, `estimatedFps: 13.4` | `qa/performance/perf-metrics.json` |
| Hero & Mobile WebP Evidence | Playwright D3D11 + `sharp` (`verifyImage`) | `screenshots/hero.webp` (`1440×900`, `p=0.06`, `entrance=1`) and `screenshots/mobile.webp` (`390×844`, `p=0.06`, `entrance=1`) verified decodable & non-blank (`consoleErrorCount: 0`, `pageErrorCount: 0`) | `screenshots/` |
| Isolated Clean-Room Build | `npm ci --no-audit --no-fund && npm run build` | Verified `243` eligible submission files build cleanly in a disposable sanitized environment (`dist/index.html` emitted, `593` modules transformed) | Isolated staging check |

---

## 4. Known Limitations & Honest Assessment

- **Headless ANGLE Frame Rate vs. Native GPU**: Under Playwright headless Chromium on ANGLE D3D11 (`EffectComposer multisampling={2}` + `PCFShadowMap` + `refractRT` during `p ∈ [0.775, 0.87]`), the programmatic `0 -> 1 -> 0` sweep averages `74.58 ms/frame` (`~13.4 fps`) with a `1344.2 ms` `maxFrameMs` initial transition spike; native physical desktop 60 Hz and mobile 30 FPS hardware frame pacing remain unverified on physical GPUs.
- **Photorealistic Reference Gap**: AI-generated PDF target illustrations (ray-traced studio specular wraps, organic liquid splash ribbons, and individual droplet refraction on Pages 11 & 13) still exceed what self-contained real-time procedural WebGL2 geometry + shader textures achieve in-browser.
- **Unverified Environments**: Real macOS/iOS Safari WebGL2, Firefox WebGL2, physical touch-momentum scrolling on handheld hardware, and slow-network font/asset failure simulation were not tested in this workspace.

---

## 5. Benchmark Run Telemetry & Execution Summary

- **Configured / Resolved Model**: `Gemini 4 Hydrogen Extra High` (`resolvedModel`: `gemini-4-hydrogen-xhigh`, `provider`: `gemini`, `effort`: `xhigh`)
- **Active Execution Time vs. Raw Wall-Clock Span** *(measured up to final packaging/push preparation at `2026-12-01T16:39:15Z`; exact live final totals are committed in root `benchmark.json`)*:
  - **Active Execution (`elapsedMs`)**: `42,740,000 ms` (~11h 52m 20s), computed by merging all event and tool-execution intervals across all participating agent conversations and excluding idle/overnight/quota-reset/restart gaps `> 5 min` (`8` active execution segments).
  - **Raw Wall-Clock Span**: `167,019,000 ms` (~46h 23m 39s), from session start (`2026-11-29T18:15:36Z`) to `2026-12-01T16:39:15Z`, including multi-hour quota-reset (`429 RESOURCE_EXHAUSTED`), server-restart, and overnight/offline idle periods.
- **Aggregate Usage Accounting** *(across the recursive session graph: 1 root orchestrator + 1 coordinator + 14 worker invocations [13 executed, 1 aborted at launch with 0 tokens], including both `PLANNER_RESPONSE` and 3 context-compression `CHECKPOINT` calls; `cacheWriteTokens: 0` as provider telemetry omits separate cache-write counters)*:
  - **Input Tokens**: `14,298,093` (`14,277,831` planner + `20,262` checkpoint)
  - **Output Tokens**: `2,300,987` (`2,277,885` planner + `23,102` checkpoint)
  - **Cache Read Tokens**: `262,186,379` (`260,658,682` planner + `1,527,697` checkpoint)
  - **Cache Write Tokens**: `0`
  - **Observed Tool Calls**: `2,713`
  - **Observed Worker Invocations (`attempts`)**: `14` (`13` active worker runs across engineering, visual QA, and packaging + `1` launch-truncated spawn; `1` early worker run stopped on `429` quota exhaustion and was resumed in subsequent rounds).
