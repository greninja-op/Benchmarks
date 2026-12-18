# Final Visual QA & Acceptance Report — Project Submariner (126613LB)

Date: 2026-12-19  
Final Capture Revision: `final` (`qa/reports/qa-manifest-final.json`)  
Build Status: **PASS** (`tsc --noEmit && vite build` in 689 ms, 0 errors)  
Unit Tests: **PASS** (`10/10` Vitest invariants passed in 18 ms)  
Browser Errors: **`consoleErrors: 0`**, **`pageErrors: 0`**  
Reverse-Seek Determinism: **PASS** (`p = 0.46 -> 0.95 -> 0.46` produced bit-identical watch bounds and explosion state)

## PDF Reference Coverage

All 18 pages of `Submariner_Animation_Production_Brief.pdf` were extracted to text, rendered at high resolution (`1800x1272`), visually inspected, and catalogued with 25 unique native-resolution embedded images inside `references/reference-manifest.json`.

## Iterative Visual Refinement Log

1. **`v001` (Initial Render & Diagnosis)**: Caught Cyclops GLSL rotation matrix sign (`5` instead of `28`), 90-degree rotated Oyster bracelet links, bezel carrier overlapping the outer Cerachrom ring, dark void reflections between sparse Lightformers, stale `uStudioCaustic` ribbon uniform, daylight bloom glare on white markers, and tight Phase 01 hero crop.
2. **`v002` (Structural Geometry & Shader Fixes)**: Fixed Cyclops `mat2` sign & `R_NUM` centering (`28 -> 29 -> 30` verified), oriented 22 tightly-interlocking Oyster links + curved 4-segment clasp along the wrist oval, lowered `bezelCarrier` strictly below full-width Cerachrom insert, switched all backdrop/water shaders to explicit `ShaderMaterial` refs, raised selective bloom threshold (`1.42`), added translucent vertical micro-bubble wake and dial rear backplate.
3. **`v003` (Studio Contrast & Framing Calibration)**: Calibrated 360-degree HDR `<Environment>` wrap dome (`#344252` cyclorama + balanced softbox ratios) eliminating washed-out pastel steel/gold; centered gold Triplock crown in Phase 01 beneath `SUBMARINER`; sharpened Phase 02–04 framing; widened rear explosion spacing (`caseback -0.036 m`).
4. **`final` (Polish & Full Verification)**: Added inline SVG favicon (0 console errors), shortened header ink transition to 120 ms, added subtle dark-mode caption text-shadow legibility, stacked portrait mobile exploded labels cleanly above/below bracelet (zero overlap), smoothed underwater water-plane fade across `p = 0.895..0.955` eliminating ceiling seam in finale, captured 14 desktop + 6 clean environment plates + 6 mobile (`1080x1920`) + 3 tablet (`1024x768`) + 11 side-by-side comparison sheets.

## Quality Gate Verification

| Gate | Requirement | Evidence | Status |
|---|---|---|---|
| 1. Reference comprehension | All 18 PDF pages inspected & indexed | `references/rendered-pages/`, `references/reference-manifest.json` | PASS |
| 2. Watch geometry | Complete 126613LB silhouette + 28 required named nodes | `src/scene/transformManifest.ts`, `tests/timeline.test.ts` | PASS |
| 3. Material realism | Brushed 904L steel, 18 ct gold, blue Cerachrom, sunray dial, sapphire | `compare-phase-01..04-final.png` | PASS |
| 4. Mechanical behavior | 8 bps ticking, discrete `28->29->30` date, stop-seconds crown 1:12 link, discrete bezel | `tests/timeline.test.ts`, `phase-02-date-p012/p015-final.png`, `phase-03-crown-p023/p026-final.png` | PASS |
| 5. Engineering view | Pure white front & rear explosion, full bracelet, non-overlapping labels, exact reassembly | `compare-phase-05-explode-final.png`, `compare-phase-06-rear-final.png`, `phase-06-rear-p058-final.png` | PASS |
| 6. Chromalight | Pure black fade, selective `#56CFFF` lume strictly on inserts, no glowing text/date/bezel | `compare-phase-07-lume-final.png`, `mob-lume-p067-final.png` | PASS |
| 7. Water sequence | Unmistakable dry air gap at `p=0.80`, surface crossing, ripples, splash, micro-bubbles | `compare-phase-08-predive-final.png`, `compare-phase-09-impact-final.png`, `compare-phase-10-depth-final.png` | PASS |
| 8. Finale & Typography | Live HTML `300 m / 1,000 ft` + calm bubble-free upright `SUBMARINER` finale | `compare-phase-11-finale-final.png`, `mob-finale-p100-final.png` | PASS |
| 9. Responsive & A11y | Desktop `1920x1080`, tablet `1024x768`, mobile `1080x1920`, reduced-motion view, WebGL fallback | `qa/screenshots/`, `src/App.tsx`, `src/ui/WebGLFallback.tsx` | PASS |
| 10. Regression | 0 console errors, 0 page errors, deterministic reverse seek | `qa/reports/qa-manifest-final.json` | PASS |

## Documented Fidelity Gaps & Limitations

- **Photorealistic water refraction & splash**: Real-time WebGL2 uses a deterministic hybrid of animated wave normals, concentric ripple displacement, translucent splash lobes, waterline split shader, and seeded glassy micro-bubbles rather than an offline ray-traced FLIP fluid simulation (so reverse scrubbing remains instant and deterministic).
- **Calibre 3235 CAD fidelity**: Internal gears, barrel, balance wheel, blue Parachrom hairspring, bridges, and rotor are carefully constructed representative geometries, not licensed Rolex manufacturing CAD.
- **Sapphire macro refraction**: The Cyclops magnifier uses an analytical Snell/parallax optical shader over the live date disc texture rather than full multi-bounce path-traced sapphire glass to prevent WebGL2 double-transmission artifacts and keep numerals razor-sharp.
- **Performance measurement context**: Automated captures ran in headless Chromium SwiftShader (software WebGL2); desktop 60 FPS / mobile 30 FPS targets depend on client GPU hardware and have not been benchmarked on physical mobile devices.
