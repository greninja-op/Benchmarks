# Submariner · A journey into depth

An independent, scroll-driven 3D product film for the Rolex Submariner Date 126613LB (yellow Rolesor, blue Cerachrom bezel, royal-blue sunray dial). One persistent procedural watch travels a single deterministic timeline: studio arrival, date optics, crown setting, bezel, front and rear exploded engineering views, Chromalight, dry pre-dive, water entry, 300 m depth, and the upright finale. Scrolling forwards or backwards is fully reversible.

![Actual production website capture showing the Submariner hero](screenshots/hero.png)

## Run

Requires Node.js 22 or later with npm.

```sh
npm ci
npm run dev        # http://localhost:5173
npm test           # deterministic mechanics (17 tests)
npm run build
npm run preview
```

Scroll in either direction to inspect transitional states. Keyboard Page Up / Page Down work natively. With reduced motion the experience switches to stable chapter poses. Without WebGL2 a static fallback (rendered poster plus the full specification list) is shown.

## Inspect and extend

| File | Responsibility |
| --- | --- |
| `src/three/timeline.ts` | Pure `f(p)` mechanics, camera/watch/environment keyframes (unit-tested) |
| `src/three/buildWatch.ts` | Parametric watch assembly in metres with named nodes (PDF p.16 contract) |
| `src/three/materials.ts` | Shared PBR library, caustic shader injection, lume control |
| `src/three/textures.ts` | Procedural canvas textures: dial print and sunray, bezel, date wheel, finishes |
| `src/three/Scene.tsx` | Softbox PMREM environment, backdrop/water shaders, splash, ripples, bubbles, per-frame timeline application |
| `src/App.tsx` | GSAP ScrollTrigger master timeline, chapter typography, projected annotations, depth and finale lockups, QA API |
| `scripts/capture.mjs` | Deterministic Playwright checkpoint sweep with JSON manifests |

The developer QA contract (`window.__INSPECT__`, `window.__SUBMARINER_DEBUG__`) is available from the development server for seeking, freezing the ambient clock, and inspecting transforms. See `SPEC.md` for design decisions, budgets, and known limitations.

## Known limitations

- Cyclops uses real transmissive geometry (IOR 1.76) over a true-scale date disc; three.js transmission does not reproduce the physical 2.5x magnification, so numerals are legible but smaller than the reference macro.
- The Calibre 3235 movement layout is representative, not manufacturer CAD.
- Water is a deterministic hybrid (shader surface plus foam, ripple, droplet, and bubble systems parametrised by scroll progress), not a fluid simulation.
- The bezel re-indexes by reassembly seating; it never rotates clockwise while installed.
