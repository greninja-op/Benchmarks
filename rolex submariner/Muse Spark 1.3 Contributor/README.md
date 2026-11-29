# SUBMARINER 126613LB — A Journey Into Depth (independent concept)

One persistent 3D watch, one camera rig, scroll-driven cinematic engineering story.
Blue + yellow Rolesor Submariner Date, calibre 3235 representative movement, 41&nbsp;mm, 300&nbsp;m rating (cinematic representation).

## Run
```bash
cd submariner-site
npm install
npm run dev      # http://localhost:3087
npm run build    # dist/
npm run preview
```
Debug seek: open `?p=0.42` or call `window.__SUBMARINER__.seek(0.42)` in devtools.

## Architecture
- `src/three/timeline.ts` — single normalized master timeline p∈[0,1]; all camera/watch/mechanical/environment/water states derive from p (reversible, seekable). Separate elapsed clock for ambient motion.
- `src/three/WatchModel.tsx` — persistent `watchRoot` with named assemblies: case, bezelCarrier+insert+pip, crystal+cyclops (IOR 1.76), dial+markers+dateDisc, hands (Mercedes hour), crown+stem+tube, movement (mainplate/calendar/barrel/gears/balance/rotor/jewels), bracelet links + clasp. Explode offsets axial; crown spin/pull; date discrete index; bezel CCW clicks; lume emissive #56CFFF inserts only.
- `src/three/SceneRig.tsx` — single camera spline, 5 environment states (white/navy/engineering/lume/air-water), fog+exposure lerp, procedural water shader + ripple rings + deterministic splash, contact shadows, studio HDRI.
- `src/components/Overlays.tsx` — accessible HTML typography (Bodoni Moda + Inter), chapters per phase, progress bar, reduced-motion safe.
- Scroll: ~14 viewport heights of pinned-canvas narrative; camera eased, quaternion-style lookAt path; reverse scroll safe (no leaking states).

## Phases (brief pp.3–13)
0–10 arrival · 10–18 date 28→30 · 18–30 crown set/reseal · 30–36 bezel → white · 36–49 front explosion · 49–59 rear + reassembly · 59–72 Chromalight · 72–80 dry pre-dive (air gap) · 80–87 impact crossing · 87–95 depth 300m · 95–100 finale (ambient continues).

## Fidelity notes (honest)
- Geometry is a researched procedural approximation (case Ø 41&nbsp;mm modelled in metres, sunray canvas shader, ceramic canvas graduations). Not a Rolex CAD model.
- Movement is representative (rotor/barrel/gears/balance/escapement/jewels suggested); not a certified calibre 3235 clone.
- Sapphire uses physical transmission + curved Cyclops lens; date magnification suggested via lens geometry + legibility-tuned layout (true dioptric magnification is approximated).
- Water is a hybrid: shared world-space plane, animated normals shader, ripple rings, seeded splash/bubbles — deterministic in scroll p, reversible. Not a full fluid sim.
- Fonts are Bodoni Moda + Inter (not Rolex proprietary).

## QA
- `references/` — 18 rendered pages, 29 extracted images, 18 page texts, `reference-manifest.json`.
- `scripts/capture.mjs` — Playwright capture at every checkpoint in `src/three/timeline.ts` CHECKPOINTS (1920×1080 + 1080×1920), console errors, FPS probe.
- `qa/` — store captures, comparisons, reports. See `qa/reports/acceptance.md`.

## Provenance
Brief: `Submariner_Animation_Production_Brief.pdf` (18 pp, supplied). All reference images are art direction, not shipped assets. No Rolex affiliation. Product facts cross-checked against public Rolex Submariner Date 126613LB spec pattern (41&nbsp;mm, Rolesor, Cerachrom, 3235, 70&nbsp;h, 300&nbsp;m).
