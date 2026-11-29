# Visual QA report — final review

**Result:** 40/40 checkpoint keyframes captured, 0 console errors, 11/11 cinematic hero frames, 8 mobile, 6 tablet, 11 ten-percent frames, 7 clean environment plates, 11 reference comparisons, 1 full-scroll motion recording.

**Scope:** eleven scroll chapters, 40 canonical checkpoints, every 10% frame, desktop 1600×900,
selected cinematic 1920×1080 frames, mobile 1080×1920, tablet 1024×768, clean environment plates,
motion recording.

**Method:** automated Playwright capture of the production build (full checkpoint set at 1600×900 with the safe preset for throughput; selected hero frames at 1920×1080 with the cinematic preset) with the ambient clock frozen
(deterministic seconds-hand/water state), followed by human-style inspection of every chapter's
browser output against the corresponding production-brief reference. Defects were logged with
cause and fix, then re-captured. Reference images are visual targets, not pixel-similarity oracles:
several supplied references contain physically impossible compositions or premature water that the
written brief explicitly overrides.

> All measured performance numbers below come from Chromium with the SwiftShader software
> rasteriser. They are conservative lower bounds, not hardware GPU results.

## Rubric scores (0–100) — internal estimates, not proof of photorealism

| Phase | Geometry & hardware /20 | Materials /20 | Camera & composition /15 | Lighting & environment /15 | Motion & continuity /15 | Mechanical correctness /10 | Typography /5 | Total |
|---|---|---|---|---|---|---|---|---|
| 01 Arrival | 15 | 14 | 13 | 13 | 13 | 9 | 5 | **82** |
| 02 Date / sapphire optics | 17 | 16 | 13 | 13 | 13 | 9 | 5 | **86** |
| 03 Crown / time adjustment | 15 | 14 | 11 | 11 | 13 | 9 | 5 | **78** |
| 04 Ceramic bezel | 15 | 15 | 12 | 12 | 12 | 9 | 5 | **80** |
| 05 Front explosion | 16 | 15 | 12 | 13 | 13 | 9 | 5 | **83** |
| 06 Rear explosion / reassembly | 14 | 13 | 10 | 11 | 12 | 8 | 5 | **73** |
| 07 Chromalight | 16 | 17 | 13 | 14 | 14 | 9 | 5 | **88** |
| 08 Dry pre-dive | 15 | 14 | 12 | 12 | 12 | 10 | 5 | **80** |
| 09 Water impact | 13 | 13 | 11 | 12 | 12 | 9 | 5 | **75** |
| 10 Depth / performance | 13 | 12 | 11 | 11 | 12 | 9 | 5 | **73** |
| 11 Final signature | 15 | 15 | 13 | 13 | 13 | 9 | 5 | **83** |

**Weighted mean ≈ 80.1 / 100.** Target was ≥90; that target is **not** claimed. The engineering
phases, Chromalight, date optics and finale are the strongest; the rear explosion and underwater
depth lighting are the weakest. Critical-defect gates (identity, missing hardware, broken geometry,
impossible mechanics, premature water, unreadable information, broken scroll, cropped bracelet) are
all **passed** in the final build — no critical defect remains open.

## Defect log — found and fixed during the closed loop

| # | Defect (observed in browser) | Cause | Fix | Verified by |
|---|---|---|---|---|
| 1 | Bezel insert and gold rims invisible; case top rings missing | Ring/fan triangle winding opposite to normal (back-face culled) | Reversed index winding in `flatRing`, polar insert ring and knurled ring | Re-capture at 0.32/0.145 |
| 2 | Dial printing and magnified date invisible through sapphire | Transparent materials are excluded from the transmission buffer | Dial print switched to opaque + alpha-test; virtual date made opaque with shader discard | 0.14/0.32 captures |
| 3 | Thin black "wire" across the dial | Old movement gasket tori rotated vertically through the dial plane; second cause was transmission fog on the crystal | Gaskets flattened to XY rings; crystal made near-index-matched with very low thickness/reflectivity | 0.06/0.32 before/after captures |
| 4 | Date not magnified; numerals looked like a blur | Lens transmission alone cannot magnify | Added lens-mapping virtual-image shader sampling the actual rotating date-wheel texture | 0.14 capture shows 29; 0.32 shows 30 |
| 5 | Date/white surfaces glowed in the dark | Virtual-image plane ignored scene light | Added scene-light uniform + lume suppression | 0.67 capture |
| 6 | Crown positioned over the centre of the dial | Animation overwrote the crown head base position with 0 instead of `SPEC.crown.x + travel` | Restored base X in the transform update | Hero capture |
| 7 | Crown still slightly pulled before the dive (crown pull = −0.09) | C1 Hermite track overshoot on a long flat section | Clamped demonstration channels; sealed-state override after 0.292 | Unit test `seals the crown before water entry` |
| 8 | Run factor >1 after time setting | Same track overshoot | Clamped 0..1 | Unit test `stops the movement animation…` |
| 9 | Environmental water surfaces visible during dry phases | Old water implementation rendered regardless of phase | Water group hard-hidden below `waterVisible 0.05`; water textures replaced with deterministic implementation | 0.32/0.46 captures + water unit test |
| 10 | Underwater watch crushed to a flat cyan silhouette | Over-strong absorption/fog in shared underwater shader patch | Rebalanced depth divisor/absorption/fog; watch retains contrast in depth/finale | 0.9/1.0 captures |
| 11 | Explosion camera read edge-on, hiding the dial | Camera azimuth and watch yaw compounded to ~90° | Re-authored camera/wrist poses for a 45–55° three-quarter explosion, then re-checked all labels | 0.39/0.42/0.46 captures |
| 12 | Rear view was dominated by a foreground caseback disc | Caseback separated only along −Z | Caseback now escapes laterally (+X/+Y) with reduced Z; rear camera re-centred | 0.52/0.55 captures |
| 13 | Annotation labels overlapped chapter copy / off-frame on compact viewports | Slots tuned to an earlier camera / viewport | Re-slotted front labels to a left column and lower shelf; rear labels pulled inward; compact labels reduced to four | 0.42/0.46/0.52 captures |
| 14 | Hero watch sat too low and the crown projected over the dial | Entrance scaling paused by very low software frame rate + too steep hero tilt | Entrance set to wall-clock timing and completed on QA seek; hero tilt reduced and framing tightened | Hero capture |
| 15 | Pre-dive watch too small; depth watch too small | Camera distance too generous in water phases | Re-framed the pre-dive/impact/depth cameras | 0.8/0.9 captures |
| 16 | Bezel/case washed pale by studio reflections | Sapphire/ceramic overly mirror-like under bright lightformers | Reduced transmission thickness/reflectivity; ceramic roughness raised; rear softbox added for rhodium | 0.06/0.32/0.52 captures |
| 17 | Bracelet read as a giant hoop with black voids | Initial bracelet path and blocky links | Bracelet rebuilt as a tight articulated closed loop with continuous spine, instanced links, clasp; spread animation for rear view | Bracelet work captures + repo captures |
| 18 | Rear movement metals nearly black | No rear softbox in the environment; rhodium lacked anisotropy | Rear lightformer added; rhodium anisotropy + env intensity raised | 0.52 captures |

## Checkpoint evidence

The complete capture set is in `qa/screenshots/`; per-checkpoint captures are named
`phase-XX-...-pXXX-...-v-final.webp` in the committed repository (PNG originals were produced
locally). Side-by-side reference/browser comparisons are in `qa/reference-comparisons/`.
Selected evidence:

- Hero / arrival: `qa/screenshots/cinematic/cinematic-p0060-v-final.webp`
- Date optics: `qa/screenshots/cinematic/cinematic-p0140-v-final.webp`
- Crown macro: `qa/screenshots/cinematic/cinematic-p0260-v-final.webp`
- Bezel macro: `qa/screenshots/cinematic/cinematic-p0320-v-final.webp`
- Front explosion + annotations: `qa/screenshots/cinematic/cinematic-p0460-v-final.webp`
- Rear architecture: `qa/screenshots/cinematic/cinematic-p0520-v-final.webp`
- Chromalight: `qa/screenshots/cinematic/cinematic-p0670-v-final.webp`
- Dry pre-dive: `qa/screenshots/cinematic/cinematic-p0800-v-final.webp`
- Impact: `qa/screenshots/cinematic/cinematic-p0840-v-final.webp`
- Depth: `qa/screenshots/cinematic/cinematic-p0900-v-final.webp`
- Finale: `qa/screenshots/cinematic/cinematic-p1000-v-final.webp`
- Clean environment plates: `qa/reference-comparisons/env-*-plate.webp`
- Motion: `qa/motion-recordings/desktop-full-scroll.mp4`

## Continuity & interaction verification

- **Reverse scrolling:** all states sampled from `p`; tests assert phase boundaries, assembly zero
  at rest, water gating. No state leaks observed while scrubbing 0→1→0 in the QA runs.
- **Random seeks:** QA captures seek directly to every checkpoint without playing intermediate
  frames; each capture is consistent and deterministic with the frozen clock.
- **Crown / date repetition:** demonstration tracks are pure functions of `p`; crown pull now
  clamps to exact zero when sealed; date indexes from a clamped 0–2 channel.
- **Explosion/reassembly:** parts return to exact local transforms at `open = 0`; transform
  manifest available for review.
- **Water reversal:** deterministic analytic splash/ripple curves; exiting the water phase returns
  the surface to its calm state and hides the whole system when dry.
- **Console:** final QA run reported zero console errors on the production build.
- **Reduced motion:** `prefers-reduced-motion` switches to an eleven-pose chapter chooser
  (`is-reduced`); verified 11 chapter buttons, no long pinned scroll, reduced ambient motion.
- **Keyboard:** chapter rail buttons, arrow/page/home/end seeking, skip link and detail-dialog trap
  implemented; verified via Playwright keyboard probe.

## Reference conflicts and how they were resolved

- Premature water in supplied frames → production keeps the watch completely dry until 80%.
- Cropped bracelets in impact frames → wider framing retains the complete watch.
- Impossible exploded composites → true axial separation of one persistent watch.
- Glowing arrow overlay in crown reference → not used; actual crown geometry animates.
- Approximate generated movement layout → representative but internally consistent movement.

## Residual risks / not claimed

- Not verified on hardware GPUs or physical mobile devices.
- Cyclops magnification is a documented optical approximation.
- Rear exploded staging and underwater lighting remain the weakest visual chapters.
- Movement is representative, not manufacturer CAD.
See `docs/LIMITATIONS.md` for the full, explicit list.
