# Asset Provenance, Licensing & Technical Fidelity Notes

## 1. 3D Geometry & Materials
- All 3D watch exterior geometry (Oyster case, beveled lugs, crown guards, 120-tooth bezel, Cerachrom insert, sapphire crystal, convex Cyclops lens, sunray dial, applied indices, Mercedes/sword/lollipop hands, Triplock crown, threaded tube, Oyster bracelet links, Oysterlock clasp) and representative Calibre 3235 movement components are **100% procedurally generated in TypeScript via Three.js** (`src/three/geometry/*`).
- No third-party stock 3D watch models, static photo sequences, or embedded Spline scenes are used.

## 2. Procedural Textures & Shaders
- Dial typography/minute track, Cerachrom bezel numerals, 31-day calendar ring, rehaut engraving, brushed Oystersteel grain, Côtes de Genève / perlage movement patterns, and caustic/water normal textures are synthesized client-side via deterministic Canvas2D & GLSL procedural shaders (`src/three/textures/proceduralTextures.ts`, `src/three/environment/`).
- No external commercial HDRI packs or raster photo backdrops are bundled.

## 3. Typography Licensing
- **Bodoni Moda** (`@fontsource/bodoni-moda`): SIL Open Font License 1.1. Used for refined high-contrast luxury campaign headings. Not claimed to be Rolex's proprietary typeface.
- **Inter** (`@fontsource/inter`): SIL Open Font License 1.1. Used for restrained UI metadata, technical specifications, and engineering annotations.

## 4. Reference Images (`references/`)
- Extracted solely from `Submariner_Animation_Production_Brief.pdf` as art-direction and visual QA targets.
- Never rendered directly as product replacements in the live 3D website.

## 5. Calibre 3235 Mechanical Approximations
- Official verified baseline specifications for Rolex Submariner Date 126613LB: 41 mm Oystersteel & 18 ct yellow gold (Rolesor) case, ~12.5 mm thickness, 21 mm lug width, ~48 mm lug-to-lug, unidirectional 60-minute blue Cerachrom bezel, Triplock crown, sapphire crystal with Cyclops lens, 300 m / 1,000 ft water resistance, Calibre 3235 (~70 h power reserve, 28,800 vph / 4 Hz).
- **Explicit approximation disclosure:** Because Rolex manufacturing CAD drawings are proprietary, the internal Calibre 3235 movement geometry (mainplate, barrel, gear train, balance wheel, hairspring, escapement, calendar jumper, bridges, and rotor) is a **representative mechanical visualization** engineered for visual accuracy during the exploded-view sequence, not a certified manufacturer CAD assembly.
- No electronic components, batteries, or circuit boards are represented anywhere in the watch.
