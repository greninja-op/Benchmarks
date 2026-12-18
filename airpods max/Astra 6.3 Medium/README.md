# AirPods Max · Astra 6.3 Medium

[Open the standalone build after downloading](AirPods-Max-Astra-6.3-Medium.html) in a browser with WebGL 2. Scroll, use the chapter controls or select a finish. Sound is optional and synthesized locally.

![Sky Blue in the production build](screenshots/hero.webp)

## Development

Use Node 22.12+ and npm. From this directory run `npm ci`, then `npm run dev`. Run `npm run build` and `npm run preview` for the production version. Regenerate the self-contained HTML with `node qa/standalone.mjs` after building.

For browser tests run `npx playwright install chromium` then `npm run qa`. Set CHROMIUM for a custom browser executable, OUT to change the capture directory, or STEPS to a space-separated list of percentages.

## What's inside

- `src/model.js` constructs the two cup hierarchies, pivoting sockets, dual rails, weave maps, case and component layers in millimetre-scale coordinates. It also injects the alloy micrograin GLSL into the standard metal shader.
- `src/main.js` manages the studio environment, controls, Web Audio, camera target, responsive framing, scroll and hardware animation. The viewport renders on demand. The scene persists across the full sequence.
- `src/style.css` positions the title, annotations and controls. Reduced motion selects fixed chapter poses.
- [Browser report and limitations](qa/report.md) · [Run data](qa/run.json) · [First render](screenshots/first-hero.webp) · [First mobile render](screenshots/first-mobile.webp) · [Final mobile render](screenshots/mobile.webp)

## Selected production frames

![Digital Crown and noise control](screenshots/hero-p035.webp)
![Detached magnetic pads](screenshots/hero-p065.webp)
![Driver and logic board](screenshots/hero-p081.webp)
![Smart Case](screenshots/hero-p100.webp)

Independent design study. Apple and AirPods Max are trademarks of Apple Inc. The project includes an original coded model, procedural surfaces and synthesized audio. The five user images were consulted privately and are excluded. Three.js is MIT licensed. Inter uses the SIL Open Font License. The standalone file includes their license texts.
