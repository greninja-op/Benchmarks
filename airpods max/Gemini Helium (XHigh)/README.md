# AirPods Max — Gemini Helium (XHigh)

Interactive, scroll-driven 3D product showcase for **Apple AirPods Max** built entirely in code with zero external 3D embeds or Spline dependencies.

## Model & Run Details
- **Model:** Gemini Helium (XHigh)
- **Provider:** Google / Gemini
- **Effort:** `xhigh`
- **Category:** `airpods-max` (`airpods max/Gemini Helium (XHigh)`)
- **Runtime Stack:** React 19, TypeScript 5.7, Vite 6.4 (`base: './'`), Three.js 0.172 (WebGL2), GSAP 3.12, Lenis 1.1
- **Build Command:** `npm ci && npm run build` (static output: `dist/index.html`)
- **Live Hosting:** `https://benchmark.greninja.dev/airpods-max/gemini-helium-xhigh/`

## Architecture
- `src/scene/geometry.ts` — Parametric lofted superellipse ear cup shells, plush toroidal ear cushions, side-vented rear acoustic basket, perforated breathable knit-mesh headband canopy, 48-tooth radial-knurled Digital Crown, recessed oval Noise Control button, internal structural chassis, curved C-shaped PCB, and smooth lofted Smart Case with articulated magnetic top flap.
- `src/scene/textures.ts` — Cached procedural `CanvasTexture` PBR maps for bead-blasted anodized aluminum, 3D diamond-knit ear cushion textile, perforated canopy weave, inner acoustic mesh with woven `L` / `R` markings, honeycomb perforated speaker baffle, leather-grain Smart Case finish, internal `H1` PCB traces, and radial woven 40 mm driver cone.
- `src/scene/studioEnv.ts` — Offscreen `PMREMGenerator` studio HDRI with softbox strips, bounce cards, negative-fill flags, `ACESFilmicToneMapping`, and dynamic scroll-driven specular sweep lighting.
- `src/scene/airpodsMax.ts` — Single persistent hierarchical 3D rig with live two-tone PBR finish morphing across Silver, Space Gray, Sky Blue, Pink, and Green.
- `src/scene/choreography.ts` — 7-stage scroll timeline: Hero entrance, colorway morph, Digital Crown & Noise Control macro, canopy & cushion weave macro, outward magnetic cushion detach & snap-back, 6-layer horizontal exploded view, and Smart Case drop-in & magnetic flap close.
- `src/scene/SceneController.ts` — Imperative WebGL2 renderer with damped scroll smoothing, mouse parallax, and same-frame `Vector3.project(camera)` SVG leader-line updates.
- `src/components/*` — Minimal editorial header, floating finish selector with Auto scroll-sync mode, projected SVG callout layer, and 7-stage sections with technical specifications.

## Verification Screenshots
Browser-verified at desktop (`1440x900`) and mobile (`390x844`) viewports with zero console or WebGL errors:
- `screenshots/hero.webp` — Hero entrance (Silver)
- `screenshots/controls.webp` — Macro Digital Crown & Noise Control with projected SVG callouts
- `screenshots/cushion.webp` — Diamond-knit cushion and upright woven `R` acoustic mesh
- `screenshots/exploded.webp` — 6-layer horizontal exploded view with cutaway anodized shell and 6 callouts
- `screenshots/smart-case.webp` — Closed Smart Case finale with specifications
- `screenshots/mobile.webp` — Mobile `390x844` hero layout

> Note: User-supplied reference photographs used during design are excluded from the repository. All 3D geometry and textures are generated procedurally in code.
> Usage note: Harness does not expose provider token counts or billing totals; only wall-clock build duration (`elapsedMs`) is recorded.
