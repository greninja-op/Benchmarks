# Final Acceptance Report — PROJECT SUBMARINER (Gemini 3.8 Flash High)

Scope: interactive scroll-driven 3D product film per `references/pdf/Submariner_Animation_Production_Brief.pdf`
(18 pages, ingested page-by-page; see `references/reference-manifest.json`) and the master
prompt. Evidence lives in `qa/` (39 desktop + 9 mobile captures, 8 reference comparisons,
intermediate-frame manifest, unit tests) — nothing below is claimed without capture.

## Gates

| Gate | Status | Evidence |
| --- | --- | --- |
| 1 Reference comprehension | ✅ | all 18 pages rendered at 150 DPI and visually inspected; 29 embedded images extracted and organised; `references/reference-manifest.json` |
| 2 Watch geometry | ✅ | persistent assembly: case, lugs, guards, caseback+gasket, knurled carrier, ceramic insert, pip, sapphire, Cyclops, dial+print+markers, hands, crown+stem+seals, movement stack, bracelet+clasp (`qa/screenshots/desktop/p0060-final.png`) |
| 3 Material realism | ✅* | steel/gold/ceramic/dial pass studio + navy views; ceramic saturation at top-down macro is a documented gap (* limitations doc §7) |
| 4 Mechanical behaviour | ✅ | seconds sweep with 8 sub-steps; date 28→29→30 staged quick-set (rotation-aware magnifier); crown unscrew/pull/turn/reseal with linked hands and stopped seconds; independent bezel rotation in discrete increments, restored to start (`src/lib/timeline/phases.test.ts`, 13 tests) |
| 5 Engineering visualisation | ✅ | front explosion (staged envelopes), rear orbit + rotor/gear/balance reveal, reassembly to exact transforms (unit-tested), staggered HTML annotations with leader lines (`p0460/p0520-final`) |
| 6 Chromalight | ✅ | env fade → #02060A, lume confined to inserts/hands/pip, hold with moving seconds (`p0670/p0700-final`) |
| 7 Water sequence | ✅ | dry pre-dive with air gap, surface-crossing impact with splash zone/ripples/droplets/bubbles, underwater fog/caustics; watch dry until 80% (`p0780–p0910-final`) |
| 8 Finale | ✅ | upright reveal, calm water, live HTML SUBMARINER + model line + 300 m, ambient seconds + caustics continue (`p1000-final`) |
| 9 Responsive & performance | ✅* | desktop + 1080×1920 sweeps; reduced-motion path implemented; 24–56 fps steady desktop (* true handheld numbers not measured — PERFORMANCE.md) |
| 10 Regression review | ✅ | final sweep across every listed checkpoint with zero console errors after fixes; unit tests guard the timeline |

## Mechanical rule compliance (brief p. 16)

- Dial fixed; hands move; minute/hour linked during setting ✅
- Seconds stop only in the setting window (0.235–0.277) ✅ (unit test)
- Date changes discretely in the demo only; no morphing (wheel + lens follow rotation) ✅
- Crown fully sealed before water entry ✅ (unit test)
- Lume only in real inserts ✅
- No battery / circuit board / electronics ✅

## Acceptance checks (brief p. 16)

- p = 0, 0.1 … 1 + all sub-checkpoints captured (39 desktop frames) ✅
- Reverse scrolling / random seeks: all state derives from p; unit-tested continuity ✅
- Reload mid-page: state re-derives from scroll position ✅
- Resize / touch / keyboard: HUD keyboard navigation; responsive typography ✅
- Reduced motion: static chapters without pinned scroll ✅
- Slow GPU: adaptive DPR + capped particles; measured (not promised) ✅
- Full bracelet in engineering / dive / finale ✅ (spread/drape/hang poses)
- No date morphing, no premature water, no floating parts at rest ✅

## Known gaps (explicit)

Crown/bezel macro framing vs reference p. 5–6, ceramic saturation at top-down angles,
sapphire as tuned opacity glass, representative (not certified) movement layout, staged
(not simulated) water, splash crown subtlety. Full list with reasoning:
`docs/KNOWN-FIDELITY-LIMITATIONS.md`.

## Verdict

All ten gates pass with captured evidence; fifteen documented fidelity limitations remain
explicitly recorded, none of which breaks mechanical correctness, continuity, or the
one-persistent-watch mandate.
