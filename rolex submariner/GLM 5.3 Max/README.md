# SUBMARINER — a journey into depth

A premium scroll-driven product experience for the **Submariner Date, reference 126613LB** (blue dial, yellow Rolesor). One persistent procedurally-modeled 3D watch, one camera rig, no scene swaps — every chapter state is a pure function of normalized scroll progress `p ∈ [0,1]`, so forward scroll, reverse scroll, random seeks and reloads all resolve to the exact same state.

> Independent concept study. Not affiliated with, endorsed by, or produced for Rolex SA. All geometry is procedural approximation; reference imagery in `references/` is AI-generated concept art, not validated CAD.

---

## Quick start

```bash
npm install
npm run dev        # http://localhost:5180
```

Production build:

```bash
npm run build      # type-checks, then bundles to dist/
npm run preview     # serves dist/ at :5181
```

Capture the reference-frame set (needs the dev server running):

```bash
npm run capture    # → captures/desktop | captures/mobile | captures/plates + manifest.json
```

Capture helpers (query params, used by `scripts/capture.mjs`):

- `?p=0.46` — pin the timeline at an exact progress (also exposed as `window.__SUBMARINER__.setProgress(p)`)
- `?hide=1` — hide the watch, labels and titles for clean background plates

Scroll length is 14 viewport heights (`#scroll-track`). GSAP ScrollTrigger scrubs progress with a 0.55 s catch-up; the fixed stage (WebGL canvas) and the DOM overlay never re-mount during the journey.

---

## The journey (canonical order)

| p | Chapter | What happens |
|---|---------|--------------|
| 0–10% | 01 Arrival | Watch rises from below frame into white studio; SUBMARINER fades in behind it |
| 10–18% | 02 Quick-set date | Orbit to the dial, dolly to 3 o'clock; date wheel indexes 28 → 29 → 30 behind the Cyclops |
| 18–30% | 03 Triplock crown | Unscrew, pull to setting position, turn — seconds halt, hands answer; push back and reseal |
| 30–36% | 04 Unidirectional bezel | Cerachrom insert clicks counter-clockwise in 1/60 increments, returns to zero |
| 36–49% | 05 The anatomy | Front explosion: crystal, bezel, hands, dial, date wheel, calendar, calibre in axial layers with anchored labels |
| 49–59% | 06 Rear architecture | Rear separation reveals caseback, gasket, rotor, bridges, train, balance, escapement; everything retracts and seats by 58% |
| 59–72% | 07 Chromalight | Face-on; studio fades to black; only luminous inserts emit blue |
| 72–80% | 08 Before the dive | Wide reveal of a calm water plane; dry watch held above the surface |
| 80–87% | 09 The moment | Impact — splash crown, outward ripple rings, short bubble trail |
| 87–95% | 10 Depth | Controlled descent, caustics on steel/gold/crystal, "300 m / 1,000 ft" |
| 95–100% | 11 Final signature | Upright front-on pose, widely tracked SUBMARINER, model identification |

---

## Architecture

```
src/
  experience/
    timeline.ts        ← single source of truth: keyframe tracks, camera splines,
                        chapter windows, evaluate(p) → state (pure, reversible)
    Experience.tsx     ← Canvas, camera rig, light rig, env portal, bloom, scene driver
    BackdropTitles.tsx ← in-scene SUBMARINER typography (hero + finale)
    Water.tsx          ← water shader plane, deterministic splash/ripples/bubbles
  watch/
    Watch.tsx          ← one watch root; applies state to ~30 named nodes per frame
    geometry.ts        ← parametric generators (lathe profiles, knurling, rounded boxes)
    materials.ts       ← PBR set + procedural caustics injection (onBeforeCompile)
    textures.ts        ← runtime canvas art: sunray dial, bezel print, date wheel, titles
    manifest.ts        ← pivots, axes, assembled transforms, exploded offsets
  ui/
    content.ts         ← chapter copy (shared by scroll + reduced-motion modes)
    Overlay.tsx        ← captions, HUD, depth block, finale block (styled per frame)
    StaticChapters.tsx ← reduced-motion fallback document
  hooks/motion.ts      ← ScrollTrigger wiring + prefers-reduced-motion
  state/progress.ts    ← the p store + ambient clock + debug hooks
```

### Timeline

`evaluate(p)` fills a singleton state: camera spline samples (Catmull-Rom through 36 keyed poses, centripetal), watch pose (quaternion slerp), environment colors/fog/exposure, mechanical values (crown unscrew/pull/spin, bezel clicks, date index, explosion windows), water/caustics/lume intensities and UI opacities. Every value is derived from `p` — nothing integrates over time except the ambient clock (ticking hands, balance/rotor motion), which the brief isolates deliberately. The scrubbed tween propagates progress on every tick while easing, so state never freezes mid-catch-up after scrolling stops.

### Watch

All parts are procedural three.js geometry in meters (case Ø 0.041, dial axis +Z, crown +X): lathe profiles for case/crystal/bezel, extruded rounded boxes for lugs/links/bridges, a knurl-displacement cylinder for crown and gears, a hole-punched `ShapeGeometry` dial over a rotating date wheel, Oyster bracelet links instanced along a wrist arc (54 steel outer + 27 gold center + clasp). Materials are PBR: brushed-steel anisotropy, polished yellow gold, clearcoated blue ceramic, dielectric sapphire (transmission, IOR 1.76) with a separate Cyclops lens, and a shared Chromalight-blue lume material whose emissive intensity is p-driven.

### Water & light play

The water plane is a custom shader (sum-of-sines displacement, analytic-adjacent normals, fresnel split, manual exp² fog). Impact effects are seeded and purely p-parameterized: 130 splash droplets on ballistic arcs, 5 expanding ripple rings, 80 bubbles rising with decaying density — all seek/reverse-safe. Underwater, a procedural caustic term is injected into the metal/ceramic/dial materials (`onBeforeCompile`) from one shared uniform state, and a gated bloom lifts only the lume and bright speculars.

### Accessibility

`prefers-reduced-motion` swaps the pinned scroll for a normal-flow document: each chapter is a static section with readable copy while the stage holds that chapter's pose. Everything else (fonts, contrast, labels) is unchanged. Keyboard/touch scrolling work natively; reload mid-page restores the correct progress from the scroll position.

---

## Reference-frame capture set

`npm run capture` renders every checkpoint on brief pages 3–13:

- **40 desktop frames** at 1920×1080 (one per checkpoint, including all sub-checkpoints like `14%: 28→29` and `82%: first contact`)
- **11 mobile adaptations** at 1080×1920 (one representative pose per chapter)
- **5 clean background plates** (white studio, dry navy, black lume, split air/water, underwater depth) via `?hide=1`
- **`captures/manifest.json`** — per frame: progress, camera pose, watch pose, lighting state, mechanical values, water/lume/UI values and sampled pixels (corners, center, half-plane luminance)
- **performance measurements** (rAF sampling at hero / explosion / depth)

Set filters for partial re-runs: `npm run capture -- --only=desktop|mobile|plates`, plus `--quick` for a one-frame smoke test. The script reloads nothing per frame (one long-lived WebGL context per viewport, with automatic context-loss retry) — rapid page reloads churn GPU contexts and can destabilize integrated GPUs.

## Verification

- `scripts/sweep.mjs` — pixel sweep across all chapters (environment targets, lume census, water split, date-window probe)
- `scripts/accept.mjs` — the brief's acceptance list on the real scroll path: p=0…1 mapping, **reverse-scroll state equality**, random seek, **reload mid-page restoration**, resize, keyboard (End/Home/PageDown) and touch scrolling — all passing
- `scripts/reducedprobe.mjs` — reduced-motion fallback: 11 static sections, each applying its chapter pose
- `scripts/checkpng.ps1` — offline PNG census for inspecting captured frames
- One bug this verification caught and fixed: the scrubbed progress must propagate from the tween's `onUpdate` (not from scroll events), or p freezes mid-catch-up after scrolling stops.

## Performance notes

Measured via the capture manifest (`captures/manifest.json`) on this machine's integrated GPU (AMD Radeon 610M, ANGLE/D3D11) at native 1920×1080, DPR 1:

- Hero / white studios: **23 fps**
- Full front explosion (heaviest frame): **25 fps** (adaptive DPR floor 0.75 engages under load)
- Underwater depth with caustics + bloom: **22 fps**
- Mobile context at 1080×1920: **6 fps** (integrated GPU, software-bound)

These are integrated-GPU figures, not a capable discrete desktop. `PerformanceMonitor` adapts render resolution dynamically (DPR 2 → 1 → 0.75) so weaker hardware trades sharpness for motion; on a discrete GPU the scene runs comfortably at high frame rates — the entire watch is ~96k triangles with no shadow maps, one transmission pass, and deterministic capped particles.

Headless software GL (SwiftShader) is ~2 fps and not representative; captures were taken with the real GPU.

## Provenance & fidelity

- **Zero external image assets.** All textures are drawn at runtime (dial print, bezel numerals, date wheel, backdrop titles) or computed in shaders (caustics, water). Fonts are self-hosted via @fontsource (Bodoni Moda + Inter).
- **Environment references** (brief p.14) are reproduced as clean renderer plates, not reused imagery.
- Geometry is an artist's procedural approximation, **not** verified CAD. The movement is illustrative: gear train, balance and rotor animate as a powered mechanism when separated — separated wheels do not imply real operation. Thread travel on the crown is illustrative.
- Water entry uses a refractive-look split (fresnel plane, fog, caustics) but does **not** perform true per-pixel refraction of the geometry under the surface (noted fidelity gap).
- The balance/bumper motion frequency is scaled for legibility, not the true 4 Hz of calibre 3235.
- Submariner, Oyster, Cerachrom, Chromalight and Rolex are marks of Rolex SA; this study claims no affiliation and no manufacturing accuracy. Confirm mechanical dimensions against authorized technical references before treating anything here as exact.

## Unresolved fidelity gaps

1. No true screen-space refraction under the waterline (fresnel/fog approximation instead).
2. Bezel click feel is a stepped rotation track, not a spring-loaded ratchet simulation.
3. Crown thread travel is a linear approximation (real triplock has a compound thread path).
4. Movement plates are stylized (no jewel counts, no exact bridge contours).
5. Caustics are a procedural pattern projected in world space, not photon-simulated.
