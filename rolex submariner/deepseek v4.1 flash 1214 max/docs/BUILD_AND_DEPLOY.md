# Build, test and deploy

## Requirements

- Node.js 22+ and npm (tested with Node 22.23 / npm 12)
- A local Chrome for the Playwright-based capture/QA scripts (set `CHROME_PATH` if needed)
- Windows, macOS or Linux

## Install

```bash
npm ci
```

`package-lock.json` is committed, so `npm ci` reproduces the exact dependency tree.

## Develop

```bash
npm run dev
```

Serves `http://127.0.0.1:5173/` with HMR. The app waits for the self-hosted fonts before mounting,
then plays the load intro once.

## Typecheck and test

```bash
npm run typecheck   # tsc --noEmit
npm test            # vitest run — 19 deterministic timeline/mechanics tests
```

## Production build

```bash
npm run build
```

Runs `tsc --noEmit && vite build` into `dist/`. The bundle is a single JS chunk (~1.5 MB,
444 kB gzip) plus CSS (~68 kB, 12 kB gzip) and the self-hosted font subsets.

### Relative-base build (for sub-path hosting)

The benchmark deployment serves each submission from a sub-directory, so the deployment copy is
built with a relative base:

```bash
npx vite build --base=./
```

This makes `index.html` reference `./assets/...`, `./fonts/...` and `./favicon.svg`, which works
at any path depth. The committed `dist/` in the benchmark submission is this relative-base build.

## Preview the production bundle

```bash
npm run preview   # http://127.0.0.1:4173/
```

## Evidence capture

With a server running (dev or preview):

```bash
npm run capture    # 47 keyframes -> qa/screenshots/{desktop,mobile,tablet,hero}
npm run qa         # 15 browser acceptance checks -> qa/reports/browser-test.json
npm run perf       # frame-time sampling -> qa/performance/performance-report.json
```

`capture.mjs` drives `window.__INSPECT__`, freezes the ambient clock at 4.2 s for byte-stable
frames, and writes `qa/keyframe-manifest.json` with the full state of every frame.

## Debug / authoring API

In development the page exposes `window.__INSPECT__`:

| Method | Purpose |
|--------|---------|
| `seek(p)` | Jump to master progress `p` (0–1) and return the state |
| `setPose(p)` | Lock a pose without scroll (reduced-motion / authoring) |
| `seekPhase(id, local)` | Jump to a named phase at a local 0–1 offset |
| `setClock(seconds)` | Freeze the ambient clock for deterministic captures |
| `getState()` | Full state: progress, phase, mechanics, camera, environment, water |
| `getStats()` | Renderer stats: draw calls, triangles, programs, FPS, canvas |
| `probePixels()` | Read the framebuffer and report luma/colour/GL health |
| `getAnchors()` | Projected annotation anchors |
| `setReducedMotion(on)` | Toggle the reading edition |
| `screenshotReady()` | Resolve after two frames |

In a production build the API is only installed when the URL contains `?inspect=1`, so normal
visitors never get the authoring surface. The in-page navigation (chapter dialog, edge rail,
reduced-motion chips) uses the public runtime helpers and works without the debug API.

The runtime clock is **not** part of this gating: `startRuntimeClock()` runs in `main.tsx` for
every page load. Verify the visitor path with `npm run verify:production` against the preview
server; it uses real wheel/touch input and asserts the intro plays and progress advances.

## Benchmark submission layout

The submission in `greninja-op/Benchmarks` follows the repository contract:

```
rolex submariner/deepseek v4.1 flash 1214 max/
├─ index.html, package.json, package-lock.json, tsconfig*, vite/vitest config
├─ src/  public/  tests/  scripts/  docs/
├─ dist/                     relative-base production build
├─ screenshots/hero.webp     1440×900 benchmark hero
├─ qa/                       keyframes, manifest, reports, performance, comparisons
├─ references/               WebP reference archive + provenance manifests
├─ README.md  LICENSE  NOTICE.md  .gitignore
```

`benchmark.json` at the repository root registers the submission with `path`, `key`
(`rolex-submariner`), `modelKey` (`deepseek-v4-1-flash-1214-max`), provider, configured model,
effort, screenshot and evidence.

## Deployment

The benchmark gallery is a static site. Each submission is served from
`/rolex-submariner/<model-slug>/` with a relative-base build, and the gallery reads
`benchmarks.json`, `evidence.json` and `preview-index.json`. To publish:

1. Push the submission to the repository (the source of truth).
2. Copy the relative-base `dist/` to the deployment's `rolex-submariner/<model-slug>/`.
3. Add the entry to `benchmarks.json` and `preview-index.json` (and `catalog.json`), bumping the
   `revision` to the new commit SHA.
4. Verify the page and the gallery entry over HTTP.
