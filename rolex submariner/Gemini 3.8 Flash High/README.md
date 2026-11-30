# PROJECT SUBMARINER — Gemini 3.8 Flash High

An autonomous, scroll-driven, photorealistic 3D product film concept for a dive watch in
yellow Rolesor (blue dial, reference-style 126613LB identity). One persistent WebGL watch
travels through eleven cinematic phases — studio arrival, Cyclops/date optics, crown and
time-setting, ceramic bezel, front and rear exploded anatomy with live annotations,
Chromalight lume, dry pre-dive, water impact, depth, and the final underwater signature.

> Independent concept study. Not affiliated with or endorsed by Rolex SA. All artwork,
> geometry, textures and typography in this repository are original procedural work.

## Quick start

```bash
pnpm install        # or npm install
pnpm dev            # http://localhost:5173  (port is pinned in vite.config.ts)
pnpm build          # typecheck + production bundle in dist/
pnpm preview        # serve the production build
pnpm test           # Vitest: deterministic timeline/mechanics unit tests
node scripts/shot.mjs --tag=qa 0 0.13 0.46 0.84 1.0
                    # Playwright QA captures (headed Chromium; deterministic freeze)
```

Requirements: Node ≥ 22.12, a WebGL2-capable browser. Playwright Chromium is required for
the QA scripts (`npx playwright install chromium`). QA captures use **headed** Chromium on
purpose: headless-shell throttles requestAnimationFrame to ~2 fps on Windows, which breaks
deterministic rendering.

## Controls

- **Scroll** — drives the entire master timeline (normalised p = 0..1 across 14 viewport
  heights). Reverse scrolling, fast scrolling and random seeks are all reversible; every
  mechanical state is a pure function of p.
- **Chapter HUD** (bottom left) — keyboard-accessible jump buttons to each phase.
- **Ambient time** — the seconds hand keeps sweeping (8 semi-steps/second, 28,800 vph
  style) even when scrolling stops; it pauses only during the demonstrated time-setting
  window and the date quick-set is a staged demo, not continuous cycling.
- **Reduced motion** — honours `prefers-reduced-motion`: no pinned scroll theatre, static
  chapter poses, readable typography.

## Debug / test API (development only)

`window.__sub` (installed by `src/debug/debugApi.ts`, not linked from the UI):

```js
__sub.seek(0.46)          // freeze scroll and jump to a precise normalized progress
__sub.freeze(true)        // freeze ambient clock + intro for deterministic captures
__sub.setClock(36631)     // deterministic hand angles
__sub.state()             // p, mechanicalState, fps, draws, tris, camera/watch transforms,
                          // explode envelopes, water state, overlay opacities, backdrop uniforms
__sub.capture()           // request a same-frame canvas capture; result in __sub.lastCapture()
__sub.setWatchRot(x,y,z) / setVisible(name,bool) / setWheelRotation(deg)
__sub.matInfo('goldPolished') / nodeMatInfo('bezelInsertDisc') / nodeWorld('bezelAssembly')
__sub.dumpTexture('bezelInsertDisc')  // data URL of a live canvas texture
__sub.setLume(v) / setBezel(deg) / setCrown(out,angleDeg) / setDate(day)
```

## Architecture

```
src/
  lib/watch/        procedural watch: dimensions, materials (+ shader injection),
                    textures (canvas), case/bezel/crystal/dial/hands/crown/
                    movement/bracelet builders, assembly + explode/mechanical API
  lib/scene/        environments (A–E states, PMREM softbox studio, split backdrop),
                    water system (deterministic surface/splash/ripples/bubbles/
                    caustics), WatchScene (R3F frame loop), registry
  lib/timeline/     phases.ts — the master normalized timeline (pure function of p)
  lib/animation/    ambient mechanical clock (8 sub-steps/second sweep)
  lib/scroll/       GSAP ScrollTrigger → normalized progress store
  ui/               HTML overlays (hero title, depth rating, finale) + projected
                    exploded-view annotations with leader lines
  debug/            window.__sub QA API
scripts/            shot.mjs (Playwright QA), probe/calibration tools,
                    build-manifest.mjs (keyframe manifest), comparisons.ps1
qa/                 screenshots (desktop/mobile), reference comparisons,
                    intermediate-frames-manifest.json, reports
references/         PDF ingest: rendered pages, extracted images, manifest
```

Key engineering decisions:

- **One persistent watch root.** Every phase moves the same scene graph; exploded states
  are offsets applied to cached assembled transforms and fully reassemble (verified by
  unit test).
- **Deterministic everything.** The timeline, bracelet drape, splash, ripples, droplets
  and bubbles are pure functions of (p, frozen clock) — reverse scrolling is safe.
- **Shader injection pipeline.** All opaque watch materials receive one shared GLSL
  injection (world-space waterline split, depth attenuation, moving caustics), so the
  submerged part of the watch is treated optically while the part above the waterline
  stays in "air" look.
- **Date optics.** The Cyclops is a separate curved lens; magnification is computed from
  the lens footprint/sag (centre ≈ 2.2×, continuous to 1× at the rim) and follows the date
  disc's rotation — not independent texture scaling.

See `docs/` for acceptance report, known fidelity limitations, asset provenance and the
performance measurements. `references/reference-manifest.json` maps every PDF page and
extracted image to its animation phase.


## Benchmark Run Telemetry & Token Usage

| Metric | Value |
| :--- | :--- |
| **Model** | Gemini 3.8 Flash High (gemini-3.8-flash-high) |
| **Provider / Effort** | Gemini API / High |
| **Total Input Tokens** | 565,509 |
| **Total Output Tokens** | 100,655 |
| **Cache Read Tokens** | 6,750,125 |
| **Cache Write Tokens** | 0 |
| **Total Tokens Processed** | 7,416,289 |
| **Total Tool Invocations** | 74 |
| **Start Timestamp** | 2026-11-29T18:13:00.000Z |
| **Completion Timestamp** | 2026-11-30T04:29:02.000Z |
| **Wall-Clock Time** | 10h 16m 02s (includes overnight run and quota reset window) |
| **Prompt / Question Reference** | PROMPT.md (60,496 characters verbatim) |
| **Detailed JSON Telemetry** | TELEMETRY.json / BENCHMARK-RUN.json |

### Component Token Breakdown
- **Orchestrator**: 525,453 input tokens, 77,550 output tokens, 6,733,370 cache read tokens, 73 tool calls.
- **Subagent (DeepCoder)**: 40,056 input tokens, 23,105 output tokens, 16,755 cache read tokens, 1 tool call.
