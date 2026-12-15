# Provenance

## Source of the brief

The design brief is the supplied 18-page PDF `Submariner_Animation_Production_Brief.pdf`. It was
ingested without modification and is preserved in `references/pdf/` as extracted text
(`full-text.txt`, `page-01.txt` … `page-18.txt`). The rendered page images in
`references/rendered-pages/` and the extracted images in `references/extracted-images/` were
derived from that PDF by the scripts in `scripts/` (`extract_pdf.py`, `extract_images.py`,
`organize_references.py`).

`references/reference-manifest.json` records every page, extracted image, phase mapping and
checkpoint crosswalk, with hashes. `scripts/organize_references.py --check` verifies the archive
is reproducible and that the originals are unchanged.

## What was generated for this project

Everything in `src/`, `public/`, `scripts/`, `tests/`, `docs/` and `qa/` was written for this
project. Specifically:

- All 3D geometry is procedural (lathe/extrude/merge) — no downloaded or scanned models.
- All textures are procedural canvas textures — no photographic textures.
- All environments are procedural equirectangular probes — no HDRI captures.
- All UI is bespoke CSS — no UI framework or template.
- The fonts are self-hosted `@fontsource` builds of Bodoni Moda, Inter and Rajdhani.

## Reference imagery

The PDF's images are used as **design reference only**. They are not shipped as runtime assets.
The runtime scene contains no photographic product imagery; the only images in `dist/` are the
self-hosted fonts and the inline SVG favicon.

The reference archive in `references/` is included in the benchmark submission as provenance
(converted to WebP to keep the repository small). It remains the property of its owner.

## Third-party software

| Package | Licence |
|---------|---------|
| React, React DOM | MIT |
| Three.js | MIT |
| @react-three/fiber, @react-three/drei | MIT |
| GSAP + ScrollTrigger | GSAP standard no-charge licence (https://gsap.com/standard-license) |
| Vite, Vitest, TypeScript | MIT / Apache-2.0 |
| playwright-core | Apache-2.0 |
| @fontsource packages | SIL Open Font License 1.1 |
| Bodoni Moda, Inter, Rajdhani | SIL Open Font License 1.1 |

The full dependency tree and exact versions are pinned in `package-lock.json`.

## Authorship

Built as a single autonomous agent run for the **DeepSeek V4.1 Flash 1214 (Max)** benchmark
submission. The movement, bracelet and water subsystems were developed as focused sub-tasks and
integrated into the single scene graph documented in `docs/ARCHITECTURE.md`.

## Trademarks

Rolex, Submariner, Oyster, Oystersteel, Cerachrom, Chromalight, Triplock, Parachrom, Paraflex and
Oysterlock are trademarks of Rolex SA. This is an independent concept study, not affiliated with
or endorsed by Rolex SA. See `NOTICE.md`.
