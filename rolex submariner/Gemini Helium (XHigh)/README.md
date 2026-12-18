# PROJECT SUBMARINER — Interactive 3D Showcase (Ref. 126613LB)

An interactive, scroll-driven WebGL2 product film showcasing the blue-dial, yellow Rolesor **Rolex Submariner Date 126613LB** using **one persistent, modular 3D watch scene graph** driven by a single deterministic normalized scroll timeline (`p = 0..1`).

> Independent technical concept built from `Submariner_Animation_Production_Brief.pdf` (18 pages). Not affiliated with or endorsed by Rolex SA. Typefaces used (`Bodoni Moda`, `Inter`) are self-hosted open-source fonts via `@fontsource`, not proprietary Rolex typefaces. The internal Calibre 3235 movement is a representative mechanical approximation, not certified manufacturer CAD.

## Quick start

```bash
# Install reproducible dependencies
npm ci

# Start local dev server
npm run dev

# Run deterministic mechanical & timeline invariants
npm test

# Typecheck & build production bundle
npm run build

# Serve production build locally
npm run preview
```

## Automated visual QA & comparison pipeline

```bash
# Capture desktop (1920x1080), tablet (1024x768), mobile (1080x1920),
# clean background-only environment plates, and JSON state manifest
node scripts/capture_qa.mjs --quick --plates --tablet --rev=final

# Capture all 42 PDF checkpoints + midpoints
node scripts/capture_qa.mjs --rev=full

# Generate side-by-side reference comparison sheets
python scripts/compare_visuals.py final
```

## Project architecture

- `references/`: Separated reference archive ingested from `Submariner_Animation_Production_Brief.pdf` (all 18 rendered pages, extracted text, 25 unique native-resolution embedded images, canonical `reference-manifest.json`). Separate from production assets.
- `src/scene/constants.ts`: Canonical metric dimensions (`caseDiameter = 0.041 m` per PDF p15), palette, and shared `WATER_LEVEL_Y`.
- `src/scene/transformManifest.ts`: Authoritative manifest of all 28+ required nodes (`watchRoot`, `case`, `caseback`, `caseGasket`, `crystal`, `cyclops`, `bezelCarrier`, `bezelInsert`, `pip`, `dial`, `hourHand`, `minuteHand`, `secondsHand`, `dateDisc`, `crown`, `stem`, `tube`, `seals`, `mainplate`, `calendar`, `barrel`, `gearTrain`, `balance`, `escapement`, `bridges`, `rotor`, `braceletLinks`, `clasp`) with assembled positions, pivots, local axes, exploded offsets, and assembly order.
- `src/scene/textures.ts`: Procedural 2048px PBR texture generators (royal blue sunray dial, recessed gold Cerachrom bezel insert, 31-numeral date disc, engraved `ROLEX` rehaut, brushed 904L steel, circular-grained perlage, Geneva stripes, concentric caseback brushing, crown coronet + 3 Triplock dots).
- `src/scene/geometry/`: Parametric modular builders (`caseGeometry`, `bezelGeometry`, `crystalGeometry`, `dialGeometry`, `crownGeometry`, `movementGeometry`, `braceletGeometry`).
- `src/scene/materials/watchMaterials.ts`: Physically calibrated PBR materials with shared world-space waterline shader injection (`src/scene/shaders/waterEffects.ts`).
- `src/scene/components/`: Persistent `SubmarinerWatch`, `StudioEnvironment` (360-degree procedural HDR softbox dome), `EnvironmentBackdrop`, `WaterSystem` (world-space animated surface, concentric ripples, translucent splash crown, seeded glassy micro-bubbles), `PostEffects` (selective bloom `luminanceThreshold={1.42}` strictly for Chromalight lume), `SceneController` (single camera rig + QA bridge), and `ExperienceCanvas` (adaptive DPR, WebGL2 context-loss handler, error boundary).
- `src/timeline/`: Pure deterministic `evaluateTimeline(p, opts)` state engine (`masterTimeline.ts`), phase definitions, and projected 3D leader-line annotation definitions (`annotations.ts`).
- `src/ui/`: Minimal luxury campaign overlays (`LuxuryOverlay.tsx`, `EngineeringLabels.tsx`, `WebGLFallback.tsx`).
- `tests/timeline.test.ts`: 10 Vitest checks verifying all 28 nodes, timeline continuity, zero water before Phase 08, dry air gap at `p=0.80`, discrete `28 -> 29 -> 30` date indexing, stop-seconds + 1:12 hour:minute gearing during crown setting, crown sealing before dive, zero residual explosion error on reassembly, Chromalight confinement, bubble-free finale, and reverse-seek determinism.
- `qa/`: Visual QA screenshots (`desktop/`, `tablet/`, `mobile/`), clean background-only plates (`environments/`), side-by-side PDF comparison sheets (`reference-comparisons/`), and JSON state manifests (`reports/`).

## Verified stack versions

| Package | Version |
|---|---|
| `react` / `react-dom` | `19.3.1` |
| `three` | `0.187.0` |
| `@react-three/fiber` | `9.8.2` |
| `@react-three/drei` | `10.7.9` |
| `@react-three/postprocessing` | `3.2.2` |
| `postprocessing` | `6.39.6` |
| `gsap` | `3.15.1` |
| `vite` | `8.4.4` |
| `typescript` | `5.9.3` |
| `vitest` | `5.1.2` |
| `@playwright/test` | `1.66.1` |
| `@fontsource/bodoni-moda` | `5.3.1` |
| `@fontsource/inter` | `5.3.2` |

## Known approximations and fidelity notes

- Internal Calibre 3235 geometry (mainplate, barrel, gear train, escapement, balance wheel, blue Parachrom hairspring, bridges, Perpetual rotor) is a representative horological visualization rather than certified manufacturer CAD. No electronic parts, batteries, or PCBs exist anywhere in the assembly.
- Cyclops magnification (`~1.92x`) uses a custom optical Snell/parallax GLSL lens sampling the live `dateDisc` texture beneath a curved beveled sapphire shell to eliminate double-transmission artifacts in WebGL2.
- Water impact uses a deterministic hybrid of world-space wave/ripple displacement, translucent sculpted splash crown mesh, waterline fragment split shader, and seeded glassy micro-bubbles so forward and reverse scrubbing are 100% repeatable.
- Headless Playwright captures run on Chromium SwiftShader (CPU WebGL2); frame pacing figures on hardware GPUs should be benchmarked on the target client hardware.
