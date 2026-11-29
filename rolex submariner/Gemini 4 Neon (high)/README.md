# PROJECT SUBMARINER — Interactive 3D Product Showcase (Ref. 126613LB)

An autonomous, photorealistic, scroll-driven 3D horological web experience showcasing the **Rolex Submariner Date 126613LB** (41 mm Yellow Rolesor — Oystersteel & 18ct yellow gold, royal blue sunray dial, blue Cerachrom bezel, Calibre 3235 representative movement, Chromalight luminescence, and 300 m / 1,000 ft waterproofness).

Built strictly around **one persistent 3D watch (`watchRoot`)** driven by a single deterministic normalized scroll timeline (`p ∈ [0, 1]`), with continuous ambient timekeeping, reversible scroll scrubbing, and zero scene-swap shortcuts.

---

## Quick Start

```bash
# 1. Install dependencies (reproducible lockfile included)
npm install

# 2. Launch development server (http://localhost:5173)
npm run dev

# 3. Run deterministic mechanical & timeline unit tests (Vitest)
npm test

# 4. Type-check and build production bundle (dist/)
npm run build

# 5. Preview production build
npm run preview
```

### Automated Visual QA & Reference Comparison

With the dev server running (`npm run dev`), run the Playwright capture & comparison pipeline:

```bash
# Quick primary checkpoint capture (14 desktop 1920x1080 frames)
node scripts/qa_capture.mjs --rev v003 --quick
python scripts/qa_compare.py v003

# Full verification suite (14 desktop + 28 intermediate + 6 clean environment plates + tablet + mobile + reduced-motion + FPS)
node scripts/qa_capture.mjs --rev final --full
python scripts/qa_compare.py final
```

Dev/QA debug API is available ONLY in development mode or with `?qa=1` via `window.__SUBMARINER_DEBUG__` (`seek(p)`, `setEntranceProgress(e)`, `freezeTime(sec)`, `setHideWatch(bool)`, `getState()`).

---

## Architecture Overview

| Directory / File | Responsibility |
| --- | --- |
| `src/watch/watchManifest.ts` | Real-world meter specs (`caseDiameter = 0.041`), 28 required node IDs, assembled transforms, axes, pivots, and axial explosion offsets. |
| `src/watch/WatchGeometry.ts` | Parametric 3D builders for Oyster midcase, curved lugs, crown guards, 120-tooth fluted gold bezel carrier, sloped Cerachrom insert, beveled sapphire, curved plano-convex Cyclops lens, dial with physical 3 o'clock aperture, Mercedes/minute/lollipop hands, 24-flute Triplock crown with embossed coronet, threaded tube, representative Calibre 3235 gears/rotor/balance/hairspring, and full closed two-tone Oyster bracelet + beveled Oysterlock clasp. |
| `src/watch/proceduralTextures.ts` | High-resolution (2048px) procedural textures for royal blue sunray dial, engraved gold-PVD Cerachrom bezel (color/metalness/roughness/bump), 31-day date disc, brushed 904L steel, engraved rehaut, and movement perlage. |
| `src/watch/watchMaterials.ts` | Physically based materials: anisotropic brushed 904L steel, polished 18ct yellow gold, glossy ceramic, sunray dial, dielectric sapphire, IOR 1.76 refractive Cyclops transmission, and dynamic Chromalight `#56CFFF` emissive inserts. |
| `src/watch/SubmarinerWatch.tsx` | Single persistent R3F watch scene graph driven purely by deterministic timeline & ambient clock state. |
| `src/timeline/mechanicalState.ts` | Deterministic mechanical state machine (`NORMAL_TIMEKEEPING` through `FINALE`): 8 Hz ticking seconds hand (halted strictly during `TIME_SETTING`), 12:1 linked minute/hour gearing, discrete `28 → 29 → 30` date indexing, 120-click unidirectional CCW bezel rotation, axial explosion/zero-residual reassembly, Chromalight envelope, and strictly post-80% water/splash/bubble physics. |
| `src/timeline/masterTimeline.ts` | Continuous camera/watch interpolation (SLERP quaternions), 5 environment lighting/palette transitions, and responsive desktop/tablet/mobile framing. |
| `src/scene/EnvironmentRig.tsx` | Procedural HDRI softbox studio rig (`Lightformer`), seamless 5-environment GLSL backdrop shader, and underwater volumetric god-rays + webbed caustics. |
| `src/scene/WaterSystem.tsx` | Shared world-space water surface GLSL shader (waves, Fresnel IOR 1.333, expanding impact ripples), feathered liquid splash veil shader, and deterministic seeded airborne droplets & underwater bubbles. |
| `src/ui/LuxuryOverlays.tsx` | Restrained Bodoni Moda & Inter editorial typography, 3D-projected collision-free engineering callouts, live HTML `300 m / 1,000 ft` spec panel, keyboard-accessible chapter rail, Reduced Motion mode, and WebGL fallback. |
| `references/` | Extracted 18 PDF page renders, 25 embedded images, organized keyframes/storyboards/environments, clean background plates, and `reference-manifest.json`. |
| `qa/` | Revision `v001`, `v002`, and `final` screenshots (desktop/tablet/mobile), 28 intermediate frames + `frames-manifest.json`, side-by-side comparison sheets, and `reports/final-acceptance-report.md`. |
