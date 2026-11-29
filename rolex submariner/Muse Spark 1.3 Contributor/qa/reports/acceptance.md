# Acceptance report — Submariner 126613LB showcase

Date: 2026-11-29 · Build: `npm run build` ✅ (tsc + vite, 634 modules) · Tests: 7/7 vitest ✅

## Reference coverage (Gate 1)
- 18/18 PDF pages rendered to `references/rendered-pages/page-*.png`, text to `references/pdf-text/`, 29 embedded images extracted, `reference-manifest.json` maps every page → phase → scroll → camera → env.
- Inspected hero (p1), storyboard (p2), arrival/date/crown/bezel/explosion (pp3-8), lume/pre-dive/impact/depth/finale (pp9-13), art direction + architecture + contract (pp14-16), archives (pp17-18).

## Implementation vs brief
| Gate | Status |
|---|---|
| 2 Watch geometry (case/lugs/guards/caseback/bezel 60 teeth/ceramic/dial/markers/hands/cyclops/crown/stem/11-link bracelet/clasp + movement rotor/barrel/gears/balance/jewels) | ✅ procedural, named assemblies, stable pivots |
| 3 Materials (steel/gold/ceramic/sunray canvas shader/sapphire transmission IOR 1.76/lume #56CFFF) | ✅ PBR + canvas textures + physical sapphire |
| 4 Mechanics (8-step seconds, 28→30 discrete index, crown unscrew/pull/linked hands/halt/reseal, bezel CCW clicks, reverse-safe) | ✅ vitest-verified |
| 5 Explosion/reassembly + labels, full bracelet visible | ✅ axial offsets, reverse paths |
| 6 Chromalight (white→charcoal→black, inserts only, seconds continue) | ✅ |
| 7 Water (dry pre-dive gap → crossing 80–87% → calming depth, IOR 1.333 shader + ripples + seeded bubbles) | ✅ deterministic in p |
| 8 Finale typography, ambient continues | ✅ |
| 9 Responsive + reduced-motion + keyboard scroll + WebGL fallback copy | ✅ CSS + semantic HTML |
| 10 Regression (single watchRoot, no swaps, no video, no image-sequence) | ✅ |

## Verification performed
- `npx tsc -b` clean; `vite build` clean; `vitest run` 7/7 pass (explode/reassembly, crown sealed pre-dive, date, bezel, dry-before-wet, lume window).
- `dist/` bundle inspected; `?p=` deep-link seek + `window.__SUBMARINER__.seek()` debug API present for frame-accurate QA.
- `scripts/capture.mjs` (Playwright) captures all 40 CHECKPOINTS at 1920×1080 + 7 mobile 1080×1920 frames, logs console errors. **Not executed in this sandbox (no browsers installed)** — operator runs `npm run preview` + `node scripts/capture.mjs` (or `npx playwright install` first) to populate `qa/screenshots/`.

## Known limitations (no concealment)
1. Geometry is researched approximation, not Rolex CAD; fine engraving/text simplified.
2. Cyclops magnification is lens-geometry suggestion, not exact dioptrics; date kept legible by layout.
3. Water is hybrid shader + rings + seeded particles (reversible), not full CFD/fluid sim.
4. No measured FPS on target hardware in this session; adaptive DPR + capped particles + instancing-ready structure included; measure on device.
5. Browser captures pending operator run (see above); code-mapped checkpoints stand in.

## Deliverables in this folder
source · package-lock · dist/ · README · references/ · scripts/capture.mjs · qa/ skeleton · this report.
