# Build, run & deploy

## Environment
- Node.js 20.19+ / 22.12+ (verified on Node 24.11.0, npm 11.6.1).
- No native build tooling required. Dependencies are pure JS/TS.
- Chromium (Playwright) is only needed for the QA capture scripts.

## Install & develop
```bash
npm ci                 # reproducible install from package-lock.json (or: npm install)
npm run dev            # Vite dev server, http://localhost:5173
```
The dev server deliberately binds to `localhost`; on machines where port 5173 is already used
on IPv4 by another app, use the literal `http://localhost:5173/` (IPv6 loopback).

## Production build
```bash
npm run build          # tsc -b (strict) + vite build
npm run preview        # static preview at http://localhost:4173
```
`dist/` is a fully static bundle (HTML, JS chunks, CSS, self-hosted WOFF2 fonts, favicon).
It has no server-side runtime requirements and makes no external network requests at runtime.

Static hosting: copy `dist/` to any static host/CDN (Netlify, Vercel, S3, nginx). Serve over
HTTPS; WebGL2 requires a secure context on some platforms. MIME types must be correct for
`.woff2` (`font/woff2`), `.js` (`text/javascript`), `.css` (`text/css`). No SPA rewrites are
needed (single page, no client router).

## Tests & typecheck
```bash
npm run test           # Vitest: timeline determinism, mechanical rules, water gating
npm run typecheck      # tsc -b --force
```

## QA capture harness
```bash
# 1. build + run the preview server
npm run build
npm run preview -- --port 4173

# 2. capture (separate terminal)
python -m pip install playwright pillow
python -m playwright install chromium
python scripts/qa_final.py
```
Outputs:
- `qa/screenshots/desktop/*.png` — every checkpoint at 1600×900 (safe preset)
- `qa/screenshots/cinematic/*.png` — selected hero frames at 1920×1080 (cinematic preset)
- `qa/screenshots/mobile/*.png` — 1080×1920 (540×960 @2× DPR)
- `qa/screenshots/tablet/*.png`
- `qa/intermediate-frames/*.png` — every 10% of the timeline
- `qa/reference-comparisons/` — side-by-side reference/render comparisons and clean environment plates
- `qa/keyframe-manifest.json` — per-frame progress, camera, watch pose, mechanical state, environment, performance
- `qa/performance/performance-report.json`
- `qa/motion-recordings/desktop-full-scroll.webm` / `.mp4`
- `qa/regression-baselines/v-final/`

Reference manifest:
```bash
python scripts/build_reference_manifest.py   # requires the preview server with ?qa=1
```
PDF ingestion (only needed if the source PDF is present):
```bash
python scripts/pdf_ingest.py
```

## QA seam / deterministic captures
The debug API (`window.__SUBMARINER__`) is installed **only** when `import.meta.env.DEV` is true
or the URL contains `?qa=1` / `?debug=1`. It offers `seek(p)`, `freeze(bool)`, `setTime(seconds)`,
`setQuality(...)`, `state()`, `captureMetadata()`, `transformManifest()`, raycast and visibility
helpers. Screenshot runs should freeze the clock first; otherwise the seconds hand and water
animation produce harmless visual differences between captures.

## Reduced motion
The app honours `prefers-reduced-motion: reduce`: the long pinned film is replaced with eleven
static chapter poses selected from a keyboard-accessible chapter list, and ambient time is paused.

## Deployment checklist
- [x] WebGL2 detection with a static fallback message / degraded experience.
- [x] No external runtime assets or trackers.
- [x] Fonts self-hosted and preloaded.
- [x] Strict TypeScript build passes.
- [x] Deterministic tests pass.
- [x] Production build verified in Chromium (software WebGL).
- [ ] Hardware mobile/desktop performance verification (see `docs/PERFORMANCE.md`).
