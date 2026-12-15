# QA report

All evidence below was produced by the scripts in `scripts/` against this source tree. Nothing is
hand-written or estimated; the numbers come from `qa/keyframe-manifest.json`,
`qa/reports/browser-test.json` and `qa/performance/performance-report.json`.

## Gate summary

| Gate | Result | Evidence |
|------|--------|----------|
| TypeScript strict typecheck | **Pass** | `npm run typecheck` |
| Unit tests (timeline + mechanics) | **19 / 19 pass** | `npm test` |
| Production build | **Pass** | `npm run build` → `dist/` |
| Deterministic keyframe capture | **47 / 47 frames** | `qa/screenshots/`, `qa/keyframe-manifest.json` |
| Browser acceptance checks | **15 / 15 pass** | `qa/reports/browser-test.json` |
| Production visitor checks (no debug API, real wheel + touch) | **18 / 18 pass** | `qa/reports/production/production-verification.json` |
| Console / page errors | **0** | `qa/reports/browser-test.json` |
| Failed same-origin requests | **0** | `qa/reports/browser-test.json` |
| WebGL health | **WebGL 2.0, no GL error, context not lost** | `probePixels()` |
| Draw-call budget | **58–137 calls** across all poses | `qa/keyframe-manifest.json` |
| Triangle budget | **364k–748k** across all poses | `qa/keyframe-manifest.json` |
| Mobile horizontal overflow | **0 px** at 390×844 | `qa/reports/browser-test.json` |
| Reduced-motion reading view | **Pass** (film unmounted, reading edition rendered) | `qa/reports/browser-test.json` |

## Deployment verification

The submission is published to the benchmark repository and served by the Studio deployment:

| Check | Result | Evidence |
|-------|--------|----------|
| Repository submission | **Pushed** to `main` | `rolex submariner/deepseek v4.1 flash 1214 max` |
| Gallery listing | **Listed** (12 submissions, 6 providers) | `qa/reports/deployment-gallery.webp` |
| Run detail page | **Renders** with the live preview | `qa/reports/deployment-run.webp` |
| Deployed page | **HTTP 200**, canvas renders, no console errors | `qa/reports/deployment-hero.webp` |
| Production debug API | **Not exposed** (`window.__INSPECT__` undefined) | verified in headless Chrome |
| Chapter navigation in production | **Works** without the debug API | dialog opens, row jumps to chromalight |
| `?inspect=1` opt-in | **Installs** the authoring API | verified in headless Chrome |

### Production regression found after first deploy — fixed

The first published bundle was **frozen at 00%** for normal visitors: the hero was blank, the
watch never entered, and wheel/touch scrolling appeared dead on both desktop and mobile. Root
cause: `startRuntimeClock()` — the single requestAnimationFrame loop that drives the load intro,
scroll scrub and time-based choreography — was only called inside `installInspectApi()`. When
the debug API was correctly gated behind dev / `?inspect=1`, the production build stopped
starting the clock. The dev server and the inspect-driven capture script never noticed, because
they always installed the API. The first deployment check only asserted that the page, canvas
and chapter links existed, not that they animated.

Fix: `src/main.tsx` now calls `startRuntimeClock()` unconditionally before the gated install;
`installInspectApi()` only exposes the authoring surface. Rebuilt `dist/` and added
`scripts/verify-production.mjs`, which exercises the visitor path with no debug API.

| Production visitor check (no debug API) | Result |
|------------------------------------------|--------|
| Debug API not exposed | Pass — `window.__INSPECT__` undefined |
| Load intro plays and settles at hero 06% | Pass |
| Hero copy + WebGL canvas present after intro | Pass — hero opacity 1.0, title 1412×132, canvas 1440×900 |
| Mouse wheel scrolls the page | Pass — scrollY 0 → 5,760 |
| Wheel drives the film timeline | Pass — 09% → 52% |
| Chapter readout follows scroll | Pass — “06 / 11 · Rear architecture” at 52% |
| Deep scroll reaches later chapter | Pass — 100% finale |
| Chapters dialog opens | Pass |
| Chapter jump works without debug API | Pass — chromalight at 68%, scrollY 7,767 |
| Scrolling back up rewinds timeline | Pass — back to 06%, scrollY 0 |
| Mobile load intro settles at 06% | Pass — 390×844 touch context |
| Mobile real touch swipe scrolls | Pass — scrollY 0 → 421, 06% → 10% |
| Continued swipes advance chapters | Pass — scrollY 3,987, 40%, “05 / 11 · Front anatomy” |
| Swipe back rewinds | Pass — back to 06%, scrollY 0 |
| `?inspect=1` opt-in | Pass |
| Console / page errors | 0 |

**18 / 18 production visitor checks pass** — `qa/reports/production/production-verification.json`,
with screenshots `qa/reports/production/desktop-hero-1440x900.png`,
`desktop-scrolled.png`, `desktop-chromalight.png`, `mobile-hero-390x844.png` and
`mobile-scrolled.png`.

### Rear exploded framing at 1440×900 — fixed

Once the film ran in production again, the live 1440×900 scrolled frame exposed a layout
collision that the 1920×1080 captures had not shown: in the rear-exploded chapter the right-hand
annotation column (“12 Bridges & gear train”, “07 Oyster caseback”, “09 Perpetual rotor”) printed
across the caseback. `cameraAt()` now applies a rear-only adjustment for desktop aspects below
16:9 (e.g. 1440×900, 1280×800): the framing pulls back 9% and pans left 0.038 m only while the
rear stack is open, so the bracelet top clears the header, the clasp stays above the footer and
the caseback clears the labels. 16:9 (1920×1080) and portrait are untouched.

Verified with `?inspect=1` captures at 1440×900, 1280×800 and 1920×1080; the existing 1920×1080
keyframe set remains valid.

## Unit tests

`tests/mechanics.test.ts` — 19 tests covering:

- phase coverage, contiguity, checkpoint ordering and non-overlapping copy hand-off
- the mechanical state machine at every canonical checkpoint
- date disc: 28 → 29 → 30, rigid 31-day rotation, holds 30
- crown: sealed at rest, 1.4 mm unscrew, 4.6 mm total travel, seconds stop only while out,
  +30 min set and held
- bezel: monotonic angle, 120 clicks/revolution, full turn completion
- clock: 8 beats/s stepping, minute/hour consistency, 10:10:30 base
- lume ramp/hold/fade, explosion seating at 36% and 59%, dry/immersed water states

## Browser acceptance

`scripts/qa.mjs` drives the real page in Chrome:

| Check | Result |
|-------|--------|
| Intro starts below the hero | Pass — first sample p = 0.0065 |
| Settles at the hero pose | Pass — p = 0.0600, intro done |
| Native scroll advances progress | Pass — p = 0.364 after a 45% scroll |
| Same seek → same pose | Pass — p = 0.4600, 129 calls / 722,137 tris both times |
| Chapter dialog opens with 11 rows | Pass — 12 interactive rows |
| Chapter row jumps to its phase | Pass — chromalight at p = 0.684 |
| WebGL2 context active | Pass — WebGL 2.0, ANGLE / RTX 4060 |
| Draw calls within budget | Pass — 98 calls at the lume pose |
| Frame live, not blank/NaN | Pass — mean luma 5.71, sd 15.46, 1,448 colours, GL error 0 |
| Reduced view replaces the film | Pass — reading edition, 4,201 px tall |
| Motion mode restores the film | Pass — p = 0.0600 |
| Mobile no horizontal overflow | Pass — 0 px at 390×844 |
| No console errors | Pass |
| No page errors | Pass |
| No failed same-origin requests | Pass |

## Render budget by pose (desktop 1920×1080)

| Pose | Progress | Draw calls | Triangles |
|------|----------|-----------|-----------|
| Hero | 0.06 | 83 | 404,633 |
| Date focus | 0.12 | 72 | 385,237 |
| Crown unscrewed | 0.21 | 80 | 403,465 |
| Bezel macro | 0.32 | 82 | 404,631 |
| Front exploded | 0.46 | 129 | 722,137 |
| Rear exploded | 0.52 | 137 | 747,913 |
| Chromalight | 0.67 | 98 | 404,733 |
| Pre-dive dry | 0.80 | 83 | 446,103 |
| Impact | 0.84 | 90 | 471,275 |
| Underwater | 0.90 | 84 | 409,991 |
| Finale | 1.00 | 84 | 404,703 |

Mobile and tablet poses are lower or equal (e.g. mobile date 58 calls / 364,695 tris) because the
portrait camera and annotation budget are reduced.

## Performance (headless Chromium, RTX 4060 Laptop, 1920×1080)

| Pose | Mean FPS | p95 FPS | Draw calls | Triangles |
|------|----------|---------|-----------|-----------|
| Hero | 165.0 | 161.3 | 83 | 404,633 |
| Crown | 165.0 | 161.3 | 80 | 403,465 |
| Front explosion | 165.0 | 161.3 | 129 | 722,137 |
| Rear explosion | 165.0 | 161.3 | 137 | 747,913 |
| Chromalight | 164.8 | 161.3 | 98 | 404,733 |
| Impact | 151.9 | 161.3 | 90 | 471,275 |
| Underwater | 159.7 | 161.3 | 84 | 409,991 |

Headless Chromium runs uncapped against a 165 Hz compositor, so these are **relative cost**
measurements, not device guarantees. The impact pose is the most expensive because of the splash
system. See `qa/performance/performance-report.json` for the raw samples.

## Visual review

The 47 captured frames were reviewed against the supplied PDF plates. The strongest chapters are
the hero, the date/Cyclops macro, the front and rear exploded views, the Chromalight chapter and
the underwater finale. The weakest are the crown chapter (crown guards read broad) and the impact
splash (stylised rather than filmed). The full honest scorecard is in
[docs/LIMITATIONS.md](../docs/LIMITATIONS.md).

### Iteration history (what changed because of QA)

1. **Hero** — camera pulled back and the title re-layered so the watch and wordmark do not collide.
2. **Date** — the Cyclops initially rendered black; the render target was retargeted to the date
   plane, the date sector UVs were fixed and an ivory backing added. The date is now legible
   (28 → 29 → 30).
3. **Exploded views** — the first pass had crossing layers and a too-small watch; the camera was
   moved side-on, the layer stagger retuned and the rear orbit added.
4. **Lume** — emissive strength, halo tint and date dimming were tuned until the blue lume reads
   crisply against the dark case.
5. **Pre-dive** — the third meta row was clipped by the horizon; the panel was moved up and the
   water reveal retimed so 80% is unambiguously dry.
6. **Impact** — the splash was initially an opaque white sheet; droplet/crown/foam alpha and size
   were cut and the surface transparency raised so the dial stays readable.
7. **Reduced motion** — the reading view was added after the film-only build; it is now the
   accessible path and is covered by the browser QA.
8. **Chapters dialog** — rows were unclickable because the overlay had `pointer-events: none`;
   the dialog now restores pointer events and the jump is verified.

## Reproduce

```bash
npm ci
npm run dev            # in one terminal
npm run typecheck && npm test
npm run capture && npm run qa && npm run perf
```
