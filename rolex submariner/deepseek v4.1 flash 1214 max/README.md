# PROJECT SUBMARINER — Rolex Submariner Date 126613LB

An independent, scroll-driven 3D product film for the **Rolex Submariner Date, reference 126613LB**
(Oystersteel and 18 ct yellow gold, blue Cerachrom bezel, royal-blue sunray dial). The watch,
movement, bracelet, water and studio are generated entirely in code with Three.js / React Three
Fiber — no external 3D embeds, no Spline, no downloaded models, no photographic product assets.

> Independent concept study. Not affiliated with, endorsed by, or produced by Rolex SA.
> “Rolex”, “Submariner”, “Oyster”, “Oystersteel”, “Cerachrom”, “Chromalight”, “Triplock”,
> “Parachrom”, “Paraflex” and “Oysterlock” are trademarks of Rolex SA, used here only to
> describe the reference being studied. See [NOTICE.md](NOTICE.md).

---

## What it is

A single-page cinematic experience in eleven chapters, driven by native scroll:

| # | Chapter | Scroll | What happens |
|---|---------|--------|--------------|
| 1 | Arrival | 0.00–0.10 | The watch rises into a white studio; hero composition settles at 6% |
| 2 | Date & optics | 0.10–0.18 | Macro push to the Cyclops; the date disc indexes 28 → 29 → 30 |
| 3 | Crown & setting | 0.18–0.30 | Triplock crown unscrews 1.4 mm, pulls 3.2 mm, turns, stops the seconds, reseals |
| 4 | Cerachrom bezel | 0.30–0.36 | Unidirectional 120-click bezel advances in discrete stages, then completes its turn |
| 5 | Front anatomy | 0.36–0.49 | Crystal, bezel, hands, dial and date lift apart with projected annotations |
| 6 | Rear architecture | 0.49–0.59 | Orbit to the movement: rotor, barrel, balance, bridges, then reassembly |
| 7 | Chromalight | 0.59–0.72 | Studio darkens; blue lume blooms on markers, hands and pip |
| 8 | Pre-dive | 0.72–0.80 | Studio returns; the watch hovers dry above a water plane |
| 9 | Impact | 0.80–0.87 | Ballistic drop, splash crown, droplets, foam, immersion |
| 10 | Depth | 0.87–0.95 | Underwater descent with caustics, bubbles and the 300 m / 1,000 ft stat |
| 11 | Finale | 0.95–1.00 | The watch rotates upright and settles into the signature end card |

A **Calm view** toggle replaces the film with a long-form, reduced-motion reading edition of all
eleven chapters, and the **Chapters** dialog jumps directly to any chapter.

## Stack

| Layer | Choice | Version |
|-------|--------|---------|
| Language | TypeScript (strict) | 5.9 |
| UI | React | 19.3 |
| Bundler | Vite | 7.3 |
| 3D | Three.js | 0.187 |
| Renderer | @react-three/fiber | 9.8 |
| Helpers | @react-three/drei (AdaptiveDpr only) | 10.7 |
| Scroll | GSAP + ScrollTrigger | 3.15 |
| Fonts | @fontsource Bodoni Moda / Inter / Rajdhani (self-hosted) | 5.x |
| Tests | Vitest | 3.2 |
| Browser QA | playwright-core (system Chrome) | 1.66 |

No CSS framework, no animation library beyond GSAP, no post-processing composer — the look is
built from PBR materials, a procedural environment probe, a full-screen backdrop shader and a
custom water shader.

## Run it

Requires Node.js 22+ and npm.

```bash
npm ci
npm run dev        # http://127.0.0.1:5173/
npm run build      # typecheck + production bundle into dist/
npm run preview    # serve the production bundle on :4173
npm test           # 19 deterministic timeline/mechanics unit tests
```

### Live deployment

- Benchmark gallery: <https://benchmark.greninja.dev/#/gallery/rolex%20submariner>
- This submission: <https://benchmark.greninja.dev/rolex-submariner/deepseek-v4-1-flash-1214-max/index.html>
- Source: <https://github.com/greninja-op/Benchmarks/tree/main/rolex%20submariner/deepseek%20v4.1%20flash%201214%20max>

The deployed build is the relative-base production bundle. The authoring API is not exposed to
visitors; it is only installed in development or with `?inspect=1`.

### Quality gates

```bash
npm run typecheck  # tsc --noEmit
npm test           # vitest run
npm run capture    # 58 deterministic keyframes -> qa/screenshots, qa/intermediate-frames + qa/keyframe-manifest.json
npm run qa         # 15 browser acceptance checks -> qa/reports/browser-test.json
npm run perf       # frame-time sampling -> qa/performance/performance-report.json
npm run verify:production  # 18 checks WITHOUT the debug API, real wheel + touch (preview on :4173)
```

`capture`, `qa` and `perf` expect a running server (dev or preview) and a local Chrome; set
`CHROME_PATH` if Chrome is not at the default Windows path.

`verify:production` is the visitor-path gate: it opens the production bundle with no
`?inspect=1`, waits for the load intro, scrolls with real mouse-wheel and real touch events,
opens the chapter dialog and checks that progress rewinds. Run it against `npm run preview`
(default `http://127.0.0.1:4173/`) or pass `--url` to test a deployed page.

## How it is built

```
src/
  main.tsx                 font loading, inspect API install, mount
  App.tsx                  scroll length, GSAP pin, reduced-motion branch, WebGL fallback
  inspect.ts               window.__INSPECT__ deterministic QA/authoring API
  timeline/
    phases.ts              11 phases, copy, themes, checkpoints, presence curves
    choreography.ts        camera keys, root rotation, environment/lighting tables
    mechanics.ts           pure p -> mechanical state (date, crown, bezel, lume, clock)
    runtime.ts             smoothed scroll progress, intro, ambient clock
    projection.ts          world -> screen anchors for annotations
  scene/
    Scene.tsx              R3F canvas, light rig, PMREM env presets, Cyclops render target
    backdrop.ts            full-screen procedural studio/ocean backdrop shader
    sceneApi.ts            shared renderer handles
  watch/
    exterior.ts            case, lugs, crown guards, caseback, bezel, crown, crystal, date
    dial.ts                dial, applied markers, hands, lume
    movement.ts            representative calibre 3235-style movement (31 parts)
    bracelet.ts            Oyster bracelet, end links, Oysterlock clasp
    waterfx.ts             water surface, splash, droplets, foam, bubbles, particulates
    materials.ts           PBR materials + onBeforeCompile water/dial shaders
    textures.ts            procedural canvas textures and PMREM environment probes
    geometry.ts            lathe/extrude/merge helpers
    buildWatch.ts          assembly graph, explosion offsets, per-frame update
  ui/
    Overlay.tsx            header, chapter panels, depth stat, finale, reduced reading view
    Annotations.tsx        projected callout labels and leader lines
    ui.css                 the entire editorial design system
```

The full design rationale, the mechanical model and the fidelity limits are documented in
[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) and [docs/LIMITATIONS.md](docs/LIMITATIONS.md).

## Evidence

Everything in `qa/` was produced by the scripts in `scripts/` against this source:

- `qa/screenshots/desktop` — 28 WebP keyframes at 1920×1080
- `qa/screenshots/mobile` — 12 WebP keyframes at 390×844
- `qa/screenshots/tablet` — 6 WebP keyframes at 834×1112
- `qa/screenshots/hero` — the 1440×900 benchmark hero capture
- `qa/keyframe-manifest.json` — per-frame progress, phase, mechanical state, camera, lighting,
  environment, water state and renderer statistics
- `qa/reports/browser-test.json` — 15/15 browser acceptance checks
- `qa/performance/performance-report.json` — measured frame cadence and draw-call budgets
- `qa/reference-comparisons/` — PDF reference plate beside the rendered frame, per chapter
- `references/` — the supplied 18-page brief, its extracted text, rendered pages, extracted
  images, storyboards and mechanical-detail crops (WebP), with provenance manifests

## Known limitations

This is a high-fidelity **stylised** study, not a manufacturing-accurate CAD replica or a
photographic match. The movement is representative rather than a licensed calibre 3235; the
crystal is an optical approximation with a render-target Cyclops rather than full refraction;
dial typography is independent artwork; and the water is a real-time stylisation. The honest
scorecard and the specific gaps are in [docs/LIMITATIONS.md](docs/LIMITATIONS.md) and
[docs/QA_REPORT.md](docs/QA_REPORT.md).

## Licence

Source code: MIT (see [LICENSE](LICENSE)). Fonts: SIL Open Font License via `@fontsource`.
GSAP is used under its standard no-charge licence. The supplied PDF brief and its derived
reference images remain the property of their owner and are included only as design provenance.
