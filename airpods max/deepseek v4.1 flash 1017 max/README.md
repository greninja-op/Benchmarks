# AirPods Max — A Real-Time Product Showcase

A photorealistic, scroll-driven showcase for **Apple AirPods Max**, built from scratch with **Three.js, WebGL2 and GLSL-grade procedural PBR materials**. No Spline scenes, no imported 3D models, no external textures, no HDRIs, no photos of the product — every vertex, knit thread and studio highlight is generated in code at runtime.

![AirPods Max hero](screenshots/desktop-01-hero.png)

## Run it

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # production bundle in dist/
npm run preview  # serve the production build
```

Requires a modern WebGL2 browser (Chrome, Edge, Safari 16+, Firefox). The site is a single page; scroll to move through the seven acts.

## The experience

One persistent 3D AirPods Max model is choreographed through seven scroll acts. A deterministic keyframe engine maps the smoothed scroll position to the camera, the model, the hardware state, the colorway and the studio lighting, so scrubbing backwards plays everything in reverse. A custom studio HDRI is generated from code (softboxes, gradient dome, black bounce flags) and run through `PMREMGenerator`; animated area/key/rim lights and a rotating environment make highlights glide across the anodized aluminum as you scroll.

| Act | Scroll | What happens |
| --- | --- | --- |
| 1 · Hero | 0–12% | Front three-quarter studio entrance, editorial display type, canvas reveal. |
| 2 · Finishes | 12–26% | PBR materials morph through all five finishes (Silver, Space Gray, Sky Blue, Pink, Green); clickable swatches select the finish. |
| 3 · Controls | 26–44% | Macro push into the right cup: rotating knurled Digital Crown, flush Noise Control button, projected leader lines locked to 3D anchors. |
| 4 · Materials | 44–58% | Macro glide over the knit-mesh canopy and the memory-foam acoustic-knit cushions. |
| 5 · Magnetic | 58–72% | Both ear cushions unseat, float aside to reveal the perforated acoustic housing + magnet pads, then snap back with an overshoot. |
| 6 · Engineering | 72–88% | Stylized horizontal exploded view: anodized shell, H1 logic board/batteries/flex, 40 mm dual-neodymium driver, perforated acoustic baffle, cushion — with technical callouts. |
| 7 · Smart Case | 88–100% | Light-studio finale: the Smart Case rises, the headphones seat inside, the magnetic flap folds shut, specs + CTA. |

## Technical highlights

- **Everything procedural** — The ear cups are custom domed superellipse surfaces with rounded rims and dark inner bowls; cushions are swept squircle tori with knit UVs; the headband is a stable-frame swept ribbon; the knurled Digital Crown is radius-modulated geometry; the Smart Case is a parametric two-lobe soft shell with an articulated magnetic flap.
- **Procedural PBR texture library** (`src/three/textures/procedural.js`) — canvas-2D generators for diamond knit canopy/cushion weave, embossed L/R acoustic mesh, bead-blasted anodized aluminum micro-grain, brushed stainless steel, perforated grille with alpha holes, microfiber / suede grain and a soft contact-shadow decal. Height fields are converted to tangent-space normal maps; all textile/grille maps are seamless and cached. Generation takes ~1.4 s on a laptop CPU, behind the loader.
- **Physically-based studio** — `PMREMGenerator` environment assembled in code (large warm key softbox, thin specular strip, cool/warm rim strips, black reflection flags, gradient dome), animated `RectAreaLight`s and directional key/rim/fill lights, ACES filmic tone mapping, satin anodized metal, sheened knit fabrics, clearcoat microfiber, contact + soft directional shadows.
- **Five-finish morphing** — every adjustable surface (aluminum, crown, canopy, cushions, acoustic mesh, Smart Case, lining, trim) is driven by one interpolation of five physically plausible palettes; textured materials are tinted, not swapped.
- **3D-projected leader lines** — anchors (crown, button, exploded layers) are projected with `Vector3.project(camera)` every frame into an SVG overlay with elbow leaders, glass callout cards and scroll-windowed visibility.
- **Scroll engine** — Lenis smooth scrolling, deterministic keyframe interpolation (eased camera paths, anchored macro cameras, portrait-specific framing), mouse parallax, adaptive pixel ratio, quality fallbacks, `prefers-reduced-motion` handling.
- **Dependencies** — `three`, `lenis`, self-hosted Inter variable font, `vite`. No 3D embeds, no image or HDRI assets.

## Project map

```
index.html
src/main.js                    boot, UI wiring, debug hooks
src/three/App.js               renderer, scroll loop, adaptive quality
src/three/environment.js       procedural studio HDRI + lights + shadows
src/three/materials.js         5-finish PBR material system
src/three/geometry.js          parametric geometry toolkit (sweeps, domes, knurl)
src/three/choreography.js      seven-act keyframe engine
src/three/leaderlines.js       projected SVG callouts
src/three/textures/procedural.js   procedural canvas texture library
src/three/model/               airpodsMax, earCup, headband, internals, smartCase
src/ui/overlay.js              editorial overlay, loader, swatches, rail
src/styles/                    typography/UI, leader-line styles, base shell
```

Debug/capture hooks: append `?p=0.35` to force a scroll progress, or use `window.__AIRPODS_MAX__` (`goTo(p)`, `colorway(i)`, `model`, `anchors`).

## Screenshots

| | |
| --- | --- |
| ![Finishes](screenshots/desktop-02-finishes.png) | ![Controls](screenshots/desktop-03-controls.png) |
| ![Materials](screenshots/desktop-04-materials.png) | ![Magnetic cushions](screenshots/desktop-05-magnetic.png) |
| ![Engineering](screenshots/desktop-06-engineering.png) | ![Smart Case](screenshots/desktop-07-smart-case.png) |

<p align="center">
  <img src="screenshots/mobile-01-hero.png" width="300" alt="Mobile hero" />
  <img src="screenshots/mobile-02-smart-case.png" width="300" alt="Mobile finale" />
</p>

## Notes

- Product dimensions follow Apple's published AirPods Max figures (187.3 × 168.6 × 83.4 mm, 384.8 g, 40 mm driver, Digital Crown + Noise Control button on the right cup, magnetic knit-mesh cushions, color-matched Smart Case).
- This is an independent concept tribute and design exercise. It is not affiliated with, endorsed by, or sponsored by Apple Inc. Apple, AirPods and AirPods Max are trademarks of Apple Inc.
