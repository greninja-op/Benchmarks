# Final deliverables index

Mapping of the production brief's required deliverables to this repository.

| # | Deliverable | Where |
|---|-------------|-------|
| 1 | Complete working website source code | `src/`, `public/`, configs at repository root |
| 2 | Reproducible dependency configuration | `package.json`, `package-lock.json`, `docs/ARCHITECTURE.md` § stack |
| 3 | Production build | `npm run build` → `dist/` (reproducible static bundle) |
| 4 | Development and launch instructions | `README.md`, `docs/BUILD_AND_DEPLOY.md` |
| 5 | Organised 3D geometry and materials | `src/three/watch/**`, `src/three/materials.ts`, `docs/ARCHITECTURE.md` |
| 6 | Custom shaders | `src/three/shaderUniforms.ts` (waterline/caustics), `Backdrop.tsx`, `WaterSystem.tsx` + `src/three/env/water/*`, `Post.tsx`, `dialTextures.ts` |
| 7 | Scroll timeline implementation | `src/core/timeline.ts`, `src/ui/useScrollDriver.ts` |
| 8 | Mechanical state implementation | `src/core/mechanics.ts`, `src/three/watch/Movement.tsx`, `tests/mechanics.test.ts` |
| 9 | Reference manifest | `references/reference-manifest.json` + `.md`, `references/ingest-report.json` |
| 10 | Complete rendered keyframe collection | `qa/screenshots/**` (curated WebP in the repository), `qa/keyframe-manifest.json` |
| 11 | Intermediate-frame collection | `qa/intermediate-frames/**` (every 10%) |
| 12 | Clean environment reference plates | `qa/reference-comparisons/env-*-plate.webp` |
| 13 | Side-by-side visual comparison reports | `qa/reference-comparisons/compare-*.webp` |
| 14 | Motion recordings | `qa/motion-recordings/desktop-full-scroll.webm` (+ `.mp4`) |
| 15 | Browser testing scripts | `scripts/qa_final.py`, `scripts/shot.py`, `scripts/build_reference_manifest.py` |
| 16 | Performance measurements | `qa/performance/performance-report.json`, `docs/PERFORMANCE.md` |
| 17 | Asset provenance and licensing information | `docs/ASSET_PROVENANCE.md`, `NOTICE.md`, `LICENSE`, font OFL texts |
| 18 | Known fidelity limitations | `docs/LIMITATIONS.md` |
| 19 | Final acceptance report | `docs/QA_REPORT.md`, `docs/SPEC_COMPLIANCE.md` |
| — | Documentation for run/inspect/modify/extend | `README.md`, `docs/` |

## Scene/node contract
`docs/ARCHITECTURE.md` and the component `userData.componentId` tags implement the required
model nodes: `watchRoot, case, caseback, caseGasket, crystal, cyclops, bezelCarrier,
bezelInsert, pip, dial, hourHand, minuteHand, secondsHand, dateDisc, crown, stem, tube, seals,
mainplate, calendar, barrel, gearTrain, balance, escapement, bridges, rotor, braceletLinks,
clasp`. The QA transform manifest reports world transforms for every tagged node.

## Frames and determinism
Every screenshot is rendered from the same persistent scene; none is an image-sequence frame.
QA captures freeze the ambient clock and seek exact normalized timeline positions, so they are
reproducible. The manifest embeds camera pose, watch pose, mechanical state, environment,
water, typography and performance for each frame.

## Reference precedence used throughout
1. Master prompt requirements
2. Canonical text PDF pages 1–16
3. Verified official specs/mechanical references
4. Individual reference images
5. Earlier storyboard/archive illustrations
6. Creative interpretation

Conflicts (premature water, impossible exploded composites, cropped bracelets, glowing arrow)
are resolved in favour of the written specification; see `docs/QA_REPORT.md`.
