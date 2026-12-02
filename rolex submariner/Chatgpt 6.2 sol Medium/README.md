# Submariner · A study in depth

An independent, scroll-driven visualization of the Rolex Submariner Date 126613LB. One procedural watch travels from a dry studio through its front and rear assembly paths, Chromalight, and across a world-space water surface.

![Actual production website capture showing the Submariner hero](screenshots/hero.webp)

## Run

Requires Node.js 22.12 or later with npm.

```sh
npm ci
npm run dev
npm test
npm run build
npm run preview
```

Use the chapter menu to jump to a sequence. Scroll in either direction to inspect transitional states. With reduced motion, select stable views in the menu and read the chapter descriptions below the viewport.

## Inspect and extend

| File | Responsibility |
| --- | --- |
| `src/watch.ts` | Parametric exterior, hands, sapphire, calendar disc, and Oyster bracelet |
| `src/movement.ts` | Representative mechanical movement, calendar works, train, bridges, balance, and rotor |
| `src/timeline.ts` | Chapter timing, camera keyframes, mechanical state, and world-space drop |
| `src/main.ts` | Persistent scene graph, reversible transforms, and projected labels |
| `src/materials.ts`, `src/studio.ts` | PMREM softboxes, metal and ceramic, sunray surface, optical materials, studio shader |
| `src/water.ts` | Wave normals, surface optics, impacts, particles, and world-height submersion |
| `references/reference-manifest.json` | The 18-page brief mapped to requirements and frame checkpoints |
| `scripts/qa.mjs` | Browser capture, intermediate frames, plate rendering, and regression probes |

Run the capture script from the project directory. With the original extracted reference images available locally, pass their parent directory through `--references`.

```sh
node scripts/qa.mjs --mode final
node scripts/qa.mjs --mode production
node scripts/qa.mjs --mode motion
```

The production bundle lives in `dist/`. The developer timeline API is available only from the development server. See [provenance and stack](docs/provenance.md) and the [acceptance report](qa/reports/acceptance.md).
