# PROJECT SUBMARINER — Rolex Submariner Date 126613LB Interactive Showcase

An interactive, scroll-driven WebGL2 3D product film and mechanical showcase for the blue-dial, yellow Rolesor **Rolex Submariner Date (Reference 126613LB)**, engineered from `Submariner_Animation_Production_Brief.pdf`.

---

## Key Architectural Highlights

- **Single Persistent 3D Watch (`watchRoot`)**: One continuous Three.js / React Three Fiber assembly transitions seamlessly from dry white studio arrival through macro date optics, Triplock crown operation, unidirectional bezel clicks, front/rear axial explosion & reassembly, Chromalight luminescence, dry pre-dive suspension, water surface impact, underwater depth, and the final upright signature — without static photo crossfades, Spline embeds, or model swaps.
- **Deterministic Reversible Timeline (`src/timeline/masterTimeline.ts`)**: Normalized progress `p ∈ [0, 1]` driven by GSAP ScrollTrigger (`~1400vh` pinned stage) with quaternion slerp, continuous camera spline poses, and a separate elapsed-time clock for 8-beats-per-second (28,800 vph) timekeeping and ambient water caustics.
- **Modular Procedural Horology (`src/three/geometry/*`)**: Parametric Three.js mesh generators for the 41 mm Oyster case, watertight chamfered lugs, crown guards, 120-tooth coined bezel, Cerachrom insert, sapphire crystal & convex Cyclops lens (IOR 1.76), sunray dial, applied markers, Mercedes/sword/lollipop hand stack, threaded Triplock crown & triple seals, articulated closed/service-hinged Oyster bracelet & Oysterlock clasp, and representative Calibre 3235 mechanical core.
- **Custom GLSL Shaders (`src/three/materials/*`, `src/three/environment/*`)**: Radial anisotropic sunray dial sheen, underwater surface-split color absorption & Voronoi cellular caustics, multi-wave water surface with Fresnel IOR 1.333 & Snell's window, sculpted impact splash crown, and Fresnel air-bubble/droplet shaders.
- **Accessibility & Graceful Fallbacks**: Semantic chapter landmarks, keyboard-accessible chapter navigation rail, live HTML depth & signature overlays, `prefers-reduced-motion` chapter bar mode, and explicit WebGL2 unavailability/context-loss fallback.

---

## Tech Stack

- **TypeScript** (`strict: true`, `noUnusedLocals`, `noUncheckedIndexedAccess`)
- **React 19** + **Vite 8**
- **Three.js 0.187** + **React Three Fiber** + **Drei** + **Postprocessing** (high-threshold Bloom restricted to Chromalight emissives)
- **GSAP 3 + ScrollTrigger**
- **Vitest** (deterministic mechanical/timeline unit invariants)
- **Playwright** (automated Chromium WebGL2 visual captures & E2E verification)

---

## Quick Start

```bash
# 1. Install dependencies cleanly from lockfile
npm ci

# 2. Start development server
npm run dev

# 3. Typecheck + production build
npm run build

# 4. Preview production bundle on http://localhost:4173
npm run preview
```

---

## Verification & Visual QA Scripts

```bash
# Deterministic unit & mechanical invariant tests (Vitest)
npm test

# Automated Playwright desktop (1920x1080), tablet (1024x1366), mobile (1080x1920),
# clean environment plates, intermediate frames, dive sequence & perf metrics
npm run build && npm run qa:capture

# Generate side-by-side PDF reference vs live render comparison boards
npm run qa:compare
```

For development/QA timeline inspection, load the app with `?qa=1` (e.g. `http://localhost:4173/?qa=1`) to expose `window.__SUBMARINER_DEBUG__`. No debug controls are exposed in standard production URLs.

---

## Project Structure

- `src/config/watchSpec.ts` — Physical dimensions (1 unit = 1 m, 41 mm case) and canonical transform manifest (`WATCH_NODES_MANIFEST`).
- `src/timeline/masterTimeline.ts` — Deterministic state evaluator (`evaluateTimeline`) covering Phases 01–11.
- `src/three/geometry/` — Procedural CAD-like exterior & representative movement geometry generators.
- `src/three/textures/proceduralTextures.ts` — 2048px Canvas2D sunray dial, Cerachrom bezel PBR maps, 31-day date disc, rehaut engraving, brushed steel & movement finish maps.
- `src/three/materials/watchMaterials.ts` — PBR metals, dielectric ceramics/sapphire, Chromalight, and `onBeforeCompile` split-water/caustic shaders.
- `src/three/environment/` — High-contrast studio IBL light-tent, backdrop shaders, and deterministic water/splash/caustics system.
- `src/ui/OverlayUI.tsx` — Campaign typography, non-overlapping 2D collision-resolved engineering annotations with SVG leader lines, and chapter controls.
- `references/` — Extracted PDF pages, reference keyframes, environment targets, and `reference-manifest.json`.
- `qa/` — Automated browser captures, intermediate frames, side-by-side comparison plates, performance metrics, and acceptance reports.
- `docs/` — Stack version verification (`docs/stack-versions.md`), provenance & fidelity notes (`docs/asset-provenance.md`), and acceptance report (`docs/acceptance-report.md`).
