# Performance engineering

## What was measured
All measurements come from **Chromium headless with the SwiftShader software rasteriser**
(no hardware GPU) on the development machine. Software rendering is single-threaded CPU
rasterisation: it is agnostic to GPU performance and is typically an order of magnitude slower
than a discrete or integrated GPU for this workload. The figures below are therefore
**conservative lower bounds**, not representative of a real device.

The QA harness samples FPS (from the running render loop), draw calls, triangles and shader
programs at ten representative phases; the raw data is in
[`qa/performance/performance-report.json`](../qa/performance/performance-report.json).

Measured in the committed QA run (safe preset, 1600×900, software rasteriser):

| Phase | FPS (software, safe preset) | Draw calls | Triangles | Shader programs |
|---|---|---|---|---|
| Arrival | 11 | 691 | 483,794 | 153 |
| Date | 11 | 696 | 485,950 | 153 |
| Crown | 11 | 696 | 485,950 | 153 |
| Front explosion | 11 | 717 | 492,886 | 153 |
| Rear | 11 | 711 | 488,798 | 153 |
| Chromalight | 11 | 717 | 492,886 | 153 |
| Pre-dive | 11 | 718 | 511,515 | 153 |
| Impact | 11 | 724 | 514,591 | 153 |
| Depth | 10 | 724 | 511,521 | 153 |
| Finale | 10 | 721 | 511,519 | 153 |

These figures are from a 1600×900 safe-preset capture; the cinematic preset at 1920×1080 is
slower still under software rendering. Hardware-GPU numbers are expected to be dramatically
higher for the same scene, but were not measured.

These are deliberately reported as measured, not as targets. Hardware-GPU performance has
**not** been verified for this deliverable (see `docs/LIMITATIONS.md`).

## Scene budget (as reported by the renderer)
- Geometry: 480–515k triangles depending on phase (movement + bracelet + case/bezel/dial +
  water/backdrop). The movement alone is ~64k triangles and the bracelet ~40k.
- Draw calls: ~690–725 per frame because every component is individually addressable; the
  movement alone contributes ~180 small draws. This is the main optimisation target if the site
  needs to run on low-end hardware.
- Shader programs: 153 compiled programs (material variants incl. the shared waterline patch,
  water, backdrop, post and annotation materials). Unifying material cache keys is a known
  future optimisation.
- Extra render target: the EffectComposer pipeline (half-float) with 4× MSAA in cinematic,
  plus the transmissive pass for sapphire/water. The `safe` preset removes the composer.
- No shadow maps, no screen-space reflection/refraction render targets, no volumetrics.
- Water: ~19k triangles; particle budget 140 points (70 in safe); 8–9 additional draws.
- Annotations: at most 12 drei Html anchors, DOM-only, no raycasting/occlusion queries.

## Techniques used
- Adaptive device pixel ratio and three quality presets; auto-selected at boot from device class
  and `hardwareConcurrency`, overrideable via the QA seam.
- Shared geometries and instanced bracelet links/screws; reused materials across assemblies.
- Procedural textures generated once (not per frame) and disposed on unmount.
- Fixed, capped particle systems driven deterministically from timeline + ambient clock.
- Frustum culling left enabled; no shadow maps; no realtime physics.
- Single shared frame-state sampler, zero React re-renders during scroll; DOM writes batched to
  CSS custom properties.
- Bloom disabled outside the Chromalight chapter; transmission only for sapphire and water.

## Known performance risks
- The high draw-call count of the detailed movement/bracelet may be CPU-bound on low-end mobile
  hardware. The `balanced`/`safe` presets and the automatic preset selection mitigate this, but
  hardware mobile profiling is still required before shipping.
- The transmission pass for the crystal and water is the most expensive fill-rate feature; on
  weak GPUs the `safe` preset still uses the direct render path with no post-processing.
- WebGL context loss and slow-GPU behaviour have a fallback message but have not been tested on
  physical low-end hardware.

## How to reproduce
```bash
npm run build
npm run preview -- --port 4173
python scripts/qa_final.py     # writes qa/performance/performance-report.json
```
The QA script reports the renderer string and per-phase samples. Hardware measurements should
be added on the target devices with the same harness before production launch.
