# Keyframe generation & automated browser verification

## Philosophy
The production brief provides principal visual targets only. Every intermediate frame in the
experience is generated live by the persistent 3D scene: no image-sequence playback, no
AI-generated filler frames, no video pretending to be 3D. The QA system records the same scene at
deterministic timeline positions to verify it.

## Determinism
The QA seam (`window.__SUBMARINER__`, available in development or with `?qa=1`) supports:

| Method | Purpose |
|--------|---------|
| `seek(p)` | Instantly set normalized timeline progress (entrance completed) |
| `freeze(bool)` | Freeze the ambient clock (seconds hand, water, caustics) |
| `setTime(seconds)` | Set the frozen ambient clock for reproducible captures |
| `setQuality(preset)` | Switch render preset |
| `state()` | Current camera pose/quaternion, watch pose, mechanical state, environment summary, FPS, draw calls, triangles |
| `captureMetadata()` | Full JSON record for a keyframe manifest |
| `transformManifest()` | World transforms of every addressable component |
| `setComponentVisible(id, bool)` / `raycast(nx, ny)` | Debugging/inspection helpers |

Screenshots use `freeze(true)` + a fixed `setTime(18.4)` so ordinary seconds-hand movement and
water animation cannot create false visual-regression differences.

## Capture protocol (`scripts/qa_final.py`)
1. Load the production preview with `?qa=1`; wait for `__SUBMARINER__.ready()`.
2. Freeze the clock.
3. For each checkpoint: `seek(p)`, settle, screenshot at 1600×900 (safe preset) or 1920×1080
   (cinematic preset), then record `captureMetadata()`.
4. Capture every 10% of the timeline as intermediate frames.
5. Capture clean environment-only plates by hiding the watch/water/motes.
6. Capture mobile (1080×1920 via 540×960 @2×) and tablet layouts.
7. Sample performance at ten representative phases.
8. Record a 22-second full-scroll motion take (WebM, converted to MP4 when ffmpeg is present).
9. Generate side-by-side reference/browser comparison images for eleven phases.
10. Write `qa/keyframe-manifest.json`, `qa/performance/performance-report.json`, and copy a
    regression baseline set.

## Keyframe manifest fields
`frameId`, `pdfPage`, `phase`, `scrollProgress`, `camera` (position/target/quaternion/fov),
`watch` (position/orientation), `mechanicalState`, `mechanical` angles/crown/bezel/date,
`assembly` (front/rear openness, bracelet spread), `lightingState`, `environmentState`
(colours, intensities, exposure, lume, water/underwater/fog), `waterState` (visible, level,
underwater, caustics, splash), `typographyState`, `captureResolution`, `time`, `performance`.

## Checkpoints covered
All checkpoints listed in the brief: 0/3/6/10%, 10/12/14/16/18%, 18/21/23/26/28/30%,
30/32/34/36%, 36/39/42/46/49%, 49/52/55/58/59%, 59/63/67/70/72%, 72/75/77/80%,
80/82/84/87%, 87/90/93/95%, 95/97/99/100%, plus every 10%.

## Reference comparisons
`qa/reference-comparisons/compare-<phase>-<checkpoint>.png` places the relevant production-brief
reference beside the actual browser render. These are review aids, not pixel-similarity targets:
several supplied references are impossible composites or contain premature water effects that the
written specification overrides.

## Evidence in this repository
- `qa/keyframe-manifest.json` — complete keyframe state manifest
- `qa/screenshots/desktop`, `cinematic`, `mobile`, `tablet` — captures
- `qa/intermediate-frames` — 10% increments
- `qa/reference-comparisons` — side-by-sides and environment plates
- `qa/performance/performance-report.json` — measured software-rendering figures
- `qa/motion-recordings` — full scroll motion take
- `qa/regression-baselines` — accepted baseline stills
- `qa/reports` — supplementary visual review notes
