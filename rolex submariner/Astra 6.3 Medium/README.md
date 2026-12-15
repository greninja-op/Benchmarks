# Submariner Date · Astra 6.3 Medium

A scroll-driven independent study of the 126613LB. One model travels from a dry studio through setting, disassembly, lume, water entry and the final signature.

![Live browser capture](screenshots/hero.webp)

## Run

Use Node 22.13+ or 24 and npm. The production site requires WebGL 2 for 3D and provides a text fallback.

```sh
npm ci
npm run dev
npm test
npm run build
npm run preview
```

Serve the dist folder over HTTP for static hosting. Paths are relative. Use Chapters, Page Down, touch or scroll. Escape closes the chapter picker. With reduced motion, select stable poses from Chapters. Sound is opt-in synthesized audio.

## Structure

- src/main.ts creates WatchRoot and orchestrates the camera, explosion, projected labels, light and render passes. Camera keys use percentage, pitch/yaw/roll in degrees, vertical span and focus XYZ. Layer rows contain node, local Z displacement and release interval. Coordinates use millimetres to make the 41 mm case readable in code.
- src/timeline.ts derives mechanical states from progress and an independent clock. Update boundaries, stops, names and camera keys together when adding chapters.
- src/exterior.ts, face.ts and movement.ts build modular geometry. materials.ts builds the light tent and metal finishes. optics.ts refracts a framebuffer sample through the curved date lens. ocean.ts renders the shared surface, seeded spray and submerged scene.
- The dev console exposes window.study. Call freeze(12), then seek(46) on that object to examine a fixed front explosion. Use labels(false), plate(true), stats() and manifest to inspect overlays, lighting, draw statistics and pivots. Reload to resume.
- docs/prompt.md preserves the assignment. See docs/provenance.md for assumptions and qa/reports/acceptance.md for review findings.

## Reproduce evidence

```sh
npx playwright install chromium
node scripts/qa.mjs full
node scripts/qa.mjs probe
node scripts/qa.mjs motion
python scripts/compare.py
```

Set CHROMIUM to a local binary if needed. QA_PORT selects a dev port. QA_FRAMES=121 reproduces the short recording. Motion requires FFmpeg with libx264. Comparison uses Python with Pillow 10.1+ and the private reference and initial capture folders from the evidence archive. Preserve the historical initial files. The initial and refined script modes overwrite the corresponding working captures.

The separate evidence archive expands alongside src. It includes the extracted brief, split boards, all capture revisions, comparison sheets, clean environment plates, transform records and motion study.
