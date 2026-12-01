# Submariner — Terra 6.1 High

Independent one-shot benchmark: an interactive, scroll-driven interpretation of the Rolex Submariner Date 126613LB, created in isolation from the supplied 18-page production brief. This is a conceptual reconstruction, not a Rolex product or a certified model.

## Run locally

Requires Node.js 20.19+ (or 22.12+), and a browser with WebGL 2.

```sh
npm ci
npm run dev
```

Open the URL printed by Vite. Build with `npm run build`; run the deterministic timeline checks with `npm test`. Serve `dist` over HTTP for production.

## Structure

- `src/watch.js`: the single procedural watch assembly and separately addressable parts.
- `src/timeline.js`: normalized phases and deterministic transition state.
- `src/main.js`: scene, camera, materials, motion, and development-only seek API.
- `src/water.js`: progress-driven approximate surface, splash and bubbles.
- `src/style.css` and `index.html`: responsive HTML presentation.
- `OFFICIAL-RESEARCH.md`: product and technology reference links.
- `qa/reports/acceptance.md`: known deficiencies and verification record.

In development only, use `window.__SUBMARINER_DEBUG__.seek(0.46)` to set a progress value, `freeze(0)` to freeze elapsed time, `state()` to inspect it, and `release()` / `play()` to resume. This is not a production interface.

## Limitations

The detailed reference manifest is not included in this public submission.


This is a preliminary procedural interpretation. It has not passed visual review against the reference pages. Movement geometry is illustrative and the sapphire magnification, dial/date-wheel alignment, case/bracelet geometry, camera compositions and water surface have not been visually verified. The water is an approximate shader with deterministic mesh/particle effects, not a fluid simulation or validated refraction. Some requested details and motion fidelity are missing or approximate; see the acceptance report. WebGL-disabled browsers receive the chapter descriptions, not a simulated 3D model. No frame-rate claim is made.

Three.js is distributed under the MIT license; its license is provided by its npm package. Vite and other dependencies retain their respective licenses. Reference images in the PDF are for visual comparison only and are not used as production product renders.
