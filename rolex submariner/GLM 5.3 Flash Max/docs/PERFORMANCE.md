# Performance Measurements

Measured on the development/preview build, headed Chromium, 1920×1080 and 1080×1920,
Windows (target machine), `window.__sub.state()` sampling every 500 ms of frames.
All numbers are real measurements from the QA sweeps — not theoretical claims.

## Steady-state frame rate (final sweep, desktop 1920×1080)

| Phase window | Typical fps | Draws | Triangles |
| --- | --- | --- | --- |
| Hero / studio (p ≤ 0.10) | 38–56 | 260–430 | 198k–302k |
| Date / crown / bezel macros | 24–56 | 240–432 | 174k–302k |
| Exploded engineering | 25–43 | 244–554 | 174k–295k |
| Chromalight darkness | 38–43 | ~424 | ~295k |
| Water phases (surface + particles) | 30–53 | 250–554 | 174k–302k |

First-load compilation stall: the first seek after boot renders at 1–14 fps for the
first ~1–2 s while GLSL programs compile (39 checkpoint captures include this warm-up).
Steady state recovers immediately after.

## Mobile (1080×1920, same machine)

| Checkpoints | fps |
| --- | --- |
| hero / date / bezel / anatomy / lume | 30–38 |
| pre-dive / impact / underwater / finale | 28–32 |

(The capture machine is a desktop GPU; true handheld-device numbers require on-device
testing — documented as a limitation rather than extrapolated.)

## Budget notes

- Draw calls are dominated by the bracelet link meshes (~64 rows × 4 pieces), movement
  parts and the water particle instanced draws. All within one render pass + a
  shadow pass; no post-processing chain.
- Particle counts are hard-capped (42 droplets, 64 bubbles, 6 caustic shafts).
- Adaptive DPR cap [1, 2]; shadow map 2048² on the key light only.
- Production bundle: 1.29 MB JS (370 KB gzip) + 4.4 KB CSS; fonts load from Google
  Fonts with `display=swap`.

## Reproduce

```bash
node scripts/shot.mjs --tag=perf 0 0.06 0.13 0.21 0.32 0.46 0.52 0.70 0.84 0.91 1.0
# each capture logs state.fps / draws / tris; qa/screenshots/desktop/manifest-perf.json
```
