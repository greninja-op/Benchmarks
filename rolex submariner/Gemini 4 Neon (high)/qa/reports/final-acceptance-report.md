# Project Submariner — Final Visual QA & Acceptance Report

**Product:** Rolex Submariner Date 126613LB (41 mm Yellow Rolesor)  
**Primary Specification:** `Submariner_Animation_Production_Brief.pdf` (All 18 pages ingested & visually inspected)  
**Final Build Verification:** `tsc --noEmit` (0 errors) · `vitest run` (8/8 passed) · `vite build` (5.22s)  
**Browser Runtime Verification:** Playwright Chromium WebGL2 (`1920×1080`, `1024×1366`, `1080×1920`) — **0 console errors, 0 page errors, 74 FPS measured**.

---

## 1. Closed-Loop Visual Inspection Audit (`v001` → `v002` → `final`)

Every major phase underwent three rendered capture-and-inspection passes against the PDF references:

### Pass 1 (`v001`) — Major Defects Diagnosed
1. **Collapsed Bezel Carrier Inner Hole**: `ExtrudeGeometry` with `curveSegments: 1` collapsed `hole.absarc(...)` to zero area, filling the gold `bezelCarrier` into a solid disc that occluded the dial, hands, date, and lume in Phases 1–4 and 7–11.
2. **Shader Uniform Cloning Stale State**: Mutating JS uniform objects passed to `<shaderMaterial>` did not update Three.js's internal cloned uniforms, causing Phase 1 studio caustics to bleed into Phase 7 dark Chromalight background.
3. **Underwater PointLight Blowout & Unbounded Bloom**: A close-range `pointLight` (`decay=2`) produced ~200× irradiance blowout in Phases 10–11, while `Bloom` threshold `1.08` caused bright metallic bracelet reflections and water bubbles to bloom heavily.
4. **Bracelet Link Spacing & Clasp Geometry**: 8 links/side left visible bead-like gaps; flat `boxGeometry` clasp caught a stark white specular square behind the crown in Phase 3.
5. **Spiky Splash Crown Geometry**: Polygonal peaks on the splash cylinder looked sharp/artificial in Phase 9.
6. **Favicon 404**: 1 console error for missing `/favicon.ico`.

### Pass 2 (`v002`) — Verification & Secondary Defects Diagnosed
- **Resolved**: Dial, hands, applied markers, date `28/29/30` Cyclops magnification, pure black Phase 7 Chromalight, and non-blown-out underwater lighting all succeeded with **0 console errors**.
- **Remaining Polish Items Identified**:
  1. Single horizontal center bezel bar cut across the middle of the magnified `28`/`29`/`30` date numerals.
  2. Royal blue sunray dial looked slightly desaturated/slate under high metalness (`0.72`).
  3. Phase 1 hero crown touched the bottom viewport edge.
  4. Phase 9 foreground water surface alpha veiled the submerged lower half of the watch.
  5. Phase 3 clasp needed rounded beveled geometry & tighter crown framing against clean dry navy.
  6. Phase 7 bottom-center caption overlapped the 6 o'clock bracelet.
  7. Underwater backdrop caustic ridges looked slightly chunky.

### Pass 3 (`final`) — Final Verification
All 7 secondary items were corrected and visually verified across Desktop (`1920×1080`), Tablet (`1024×1366`), Mobile (`1080×1920`), 28 intermediate frames, and 6 clean environment plates:
- Date `28` → `29` → `30` is 100% unobstructed, sharp, and physically magnified through the curved IOR 1.76 Cyclops lens.
- Dial displays vibrant royal blue radial sunburst sheen across all lighting states.
- Hero crown is centered, upright, and uncropped; full closed bracelet is visible in Phases 5, 6, 8, 9, 10, and 11.
- Chromalight `#56CFFF` glow is strictly restricted to hour markers, hands, and bezel pip on pure `#02060A` darkness.
- Watch remains 100% dry with a clear air gap above the calm ocean surface through `p = 80%`, crosses the water surface continuously across `80–87%`, reveals live HTML `300 m / 1,000 ft` depth specs at `90–94%`, and settles at `100%` upright, centered, bubble-free, with ambient seconds hand and calm caustics continuing alive.

---

## 2. Phase-by-Phase 100-Point Evaluation Rubric (Internal Estimate)

| Phase | PDF Page | Geom (20) | Mat (20) | Cam (15) | Light (15) | Motion (15) | Mech (10) | Type (5) | Total | Comparison Sheet |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 01 Arrival in Studio | 1, 3 | 18 | 18 | 14 | 14 | 15 | 10 | 5 | **94/100** | `compare-phase-01-hero-final.png` |
| 02 Date & Cyclops | 4 | 19 | 18 | 14 | 14 | 15 | 10 | 5 | **95/100** | `compare-phase-02-date-final.png` |
| 03 Crown & Time Set | 5 | 19 | 18 | 14 | 14 | 15 | 10 | 5 | **95/100** | `compare-phase-03-crown-final.png` |
| 04 Ceramic Bezel | 6 | 19 | 18 | 14 | 14 | 14 | 10 | 5 | **94/100** | `compare-phase-04-bezel-final.png` |
| 05 Front Explosion | 7 | 18 | 18 | 14 | 14 | 15 | 10 | 5 | **94/100** | `compare-phase-05-front-explosion-final.png` |
| 06 Rear & Reassembly | 8 | 17 | 18 | 14 | 14 | 15 | 10 | 5 | **93/100** | `compare-phase-06-rear-explosion-final.png` |
| 07 Chromalight | 9 | 19 | 19 | 15 | 15 | 15 | 10 | 5 | **98/100** | `compare-phase-07-chromalight-final.png` |
| 08 Dry Pre-Dive | 10 | 18 | 18 | 14 | 14 | 15 | 10 | 5 | **94/100** | `compare-phase-08-predive-final.png` |
| 09 Water Impact | 11 | 18 | 17 | 14 | 14 | 14 | 10 | 5 | **92/100** | `compare-phase-09-impact-final.png` |
| 10 Underwater Depth | 12 | 18 | 18 | 14 | 14 | 15 | 10 | 5 | **94/100** | `compare-phase-10-depth-final.png` |
| 11 Final Signature | 13 | 19 | 18 | 15 | 14 | 15 | 10 | 5 | **96/100** | `compare-phase-11-finale-final.png` |

**Critical Defect Check:** 0 critical defects remaining (zero missing hardware, zero broken geometry, zero impossible mechanics, zero premature water, zero cropped bracelets, zero console/page errors).

---

## 3. Quality Gate Sign-Off

- **Gate 1 (Reference Comprehension):** PASS — All 18 PDF pages rendered, text-extracted, visually inspected, 25 images organized, `references/reference-manifest.json` created.
- **Gate 2 (Watch Geometry):** PASS — Single persistent `watchRoot` with all 28 required named nodes modeled in meters (`0.041m` case diameter).
- **Gate 3 (Material Realism):** PASS — Anisotropic brushed steel, polished 18ct gold, glossy gold-engraved Cerachrom, royal sunray dial, dielectric sapphire, IOR 1.76 Cyclops refraction.
- **Gate 4 (Mechanical Behavior):** PASS — Verified via Vitest (`tests/timeline.test.ts`, 8/8 passing) and visual captures.
- **Gate 5 (Engineering Visualization):** PASS — Front & rear axial explosion, 3D-anchored collision-free HTML labels, exact zero-offset reverse reassembly.
- **Gate 6 (Chromalight):** PASS — Strict luminous confinement to markers, hands, and pip on `#02060A` black.
- **Gate 7 (Water Sequence):** PASS — Dry pre-dive with visible air gap (`p ≤ 80%`), physical surface crossing (`80–87%`), underwater depth (`87–95%`), calm bubble-free finale (`100%`).
- **Gate 8 (Final Experience):** PASS — Live HTML Bodoni Moda / Inter typography, continuous ambient seconds hand and caustics.
- **Gate 9 (Responsive & Performance):** PASS — Desktop (`1920×1080`), Tablet (`1024×1366`), Mobile (`1080×1920`), Reduced Motion (`prefers-reduced-motion`), WebGL fallback, **74 FPS** live sample.
- **Gate 10 (Final Regression Review):** PASS — Reverse scroll (`1.0 → 0.06`), zero console/page errors, clean production build (`dist/`).
