# QA evidence summary

- Full QA capture completed against the production build (`vite preview`, `?qa=1`).
- **40/40** canonical checkpoints captured (1600×900, safe preset), **0 console errors**.
- **11** cinematic hero frames at 1920×1080 (cinematic preset).
- **8** mobile frames (1080×1920 via 540×960 @2×), **6** tablet frames.
- **11** ten-percent intermediate frames.
- **7** clean environment-only plates.
- **11** side-by-side reference/browser comparisons.
- **1** 22-second full-scroll motion recording (WebM + MP4).
- Performance sampled at 10 phases: 10–11 FPS under the SwiftShader software rasteriser
  (≈690–725 draw calls, ≈480–515k triangles, 153 shader programs). Hardware GPU performance
  has not been measured.
- Deterministic Vitest suite: 17/17 passing (timeline semantics, reverse seeking, water gating,
  crown sealing, date indexing, bezel clicks, movement run gating).

See `../keyframe-manifest.json`, `../performance/performance-report.json`,
`../screenshots/`, `../reference-comparisons/`, `../motion-recordings/`, and the visual QA
report at `../../docs/QA_REPORT.md`.
