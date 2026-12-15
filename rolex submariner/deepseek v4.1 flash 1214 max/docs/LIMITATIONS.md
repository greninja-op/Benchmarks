# Fidelity limits and known gaps

This is an independent, code-only study. It is deliberately honest about what it is **not**.

## What this is not

- **Not a manufacturing CAD model.** No official drawings, CAD or scanned geometry were used.
  Proportions are derived from the supplied brief, published specifications and visual reference.
- **Not a photographic match.** It is a real-time stylisation. A photograph of the reference
  watch and a render of this scene differ in micro-detail, lens behaviour and material response.
- **Not affiliated with Rolex SA.** Trademarks are used descriptively only (see NOTICE.md).

## Geometry

| Area | Status | Gap |
|------|--------|-----|
| Case / Oyster case | Good silhouette, lathed profile, chamfers, rehaut | Shoulders and lug-to-case blending are simplified; a real Oyster case has more organic compound curvature |
| Lugs | Sculpted extruded horns with bevels | Read as slightly slab-like in extreme close-up; real lugs taper more continuously |
| Crown guards | Rounded extruded wings | Proportionally broader than the reference in the hero; the most visible geometry compromise |
| Bezel | 60-tooth fluted gold carrier, ceramic insert, gold graduations, pip | Tooth count and scallop depth are stylised; the ceramic insert edge is cleaner than a real stamped part |
| Bracelet | 18 rows of lofted crowned links, gold centre links, Oysterlock | Link articulation is a fixed arc, not a true multi-axis hinge; the clasp is a simplified layered slab |
| Movement | 31 addressable parts, 46 meshes, ~318k triangles, real toothed wheels | **Representative, not a calibre 3235.** Gear tooth counts, bridge shapes and jewel placement are illustrative; the gear train is schematic and does not mesh kinematically |
| Dial | 2048² procedural sunray, applied gold markers, lume inserts | Typography is independent artwork, not the exact Rolex typeface; marker proportions are close but not measured |
| Crystal | Transparent optical overlay + render-target Cyclops | No physical transmission, thickness or absorption; the Cyclops is a screen-facing magnified plate with barrel distortion, not a full curved-refraction solve |
| Date disc | 31 printed cells on a rigid rotating disc | The real instantaneous-jump mechanism is represented as a smooth two-step index |

## Materials and lighting

- PBR values are art-directed, not measured. There are no scanned textures or measured BRDFs.
- The environment is a procedural equirectangular probe, not an HDRI capture. Reflections are
  plausible but not photographically accurate.
- The crystal's anti-reflective behaviour is approximated with a low-opacity overlay; real
  sapphire AR coatings produce subtler, more directional reflections.
- Underwater tint/caustics are a screen-space-ish world-space approximation, not a volumetric
  water simulation.

## Water and effects

- The surface is an analytic-noise shader, not a fluid simulation. Waves, foam and splash shapes
  are art-directed and deterministic.
- Droplets, crown horns and foam are instanced stylisations. In extreme close-up the splash reads
  as a high-end real-time effect rather than a filmed high-speed plate.
- Bubbles and particulates are billboard/instanced sprites with a fresnel shader.

## Performance

- Measured on headless Chromium with an NVIDIA RTX 4060 Laptop GPU. Frame cadence in headless
  mode is compositor-capped, so the numbers in `qa/performance/` are **relative cost**, not a
  guarantee of 60 fps on every device.
- No mobile hardware was tested. The mobile layout and portrait camera were verified in emulation
  at 390×844 and 834×1112.
- The production bundle is a single ~1.5 MB JS chunk (444 kB gzip). It is not code-split; a
  slower network will see a longer first load.

## Interaction

- Native scroll drives the film; there is no custom scroll-jacking beyond the GSAP pin.
- The reduced-motion reading view is the accessible path; it is not a separate design, it is the
  same copy in a long-form layout.
- The chapter dialog and edge rail are the only navigation affordances.

## Honest scorecard

Scored 1–5 against the ten-category rubric used for this benchmark (see `qa/reports/`):

| Category | Score | Note |
|----------|-------|------|
| Lighting | 4 | Strong studio/ocean lighting, procedural but convincing |
| Materials / PBR | 4 | Convincing metal/ceramic/lume; crystal and dial type are approximations |
| Composition | 4 | Editorial layout and camera language are deliberate and consistent |
| Atmosphere / post | 4 | Backdrop shader, caustics, vignette and grain carry the mood |
| Geometry / scale | 3 | Watch reads correctly; crown guards, lugs and clasp are stylised |
| Physics / feel | 4 | Deterministic mechanics and splash read well; not a simulation |
| UI / HUD | 4 | Bespoke luxury editorial system; annotations and rail are polished |
| Audio | 1 | No audio (out of scope for this brief) |
| Performance | 3 | 58–137 draw calls, 364k–748k triangles; single large chunk |
| Polish | 4 | Consistent finish; a few macro-level geometry compromises remain |

**Overall: a strong stylised product film, not a photoreal replica.** The gap to a photographic
match is concentrated in the crown-guard/lug geometry, the crystal optics and the movement's
manufacturing accuracy.
