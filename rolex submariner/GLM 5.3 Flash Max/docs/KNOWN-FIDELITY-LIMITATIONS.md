# Known Fidelity Limitations

Honest record of every gap between the implemented experience and a physically exact
product film (brief sections 24–25: never conceal approximations).

## Geometry

1. **No certified CAD.** All geometry is procedural (lathe profiles, extrusions, knurl
   displacement, gear generators). Proportions follow public photography of the
   41 mm Oyster case; internal movement layout is a *representative* calibre-style
   architecture (mainplate, bridges, barrel, gear train, balance + hairspring,
   escapement, calendar, automatic rotor) — not a Cal. 3235 manufacturing drawing.
2. **Movement simplifications.** Gear teeth use stylised trapezoid profiles; the
   hairspring is a decorative spiral; bridges/screws/jewels are arranged for legibility.
   No keyless-works detail, no real wheel meshing.
3. **Bracelet.** Link rows follow three parametric drape curves (spread / drape / hang)
   blended per phase — a staged simulation, not cloth physics. End links are
   simplified; the clasp is a representative Oysterlock plate.
4. **Crown macro framing.** Reference page 5 is an extreme macro of the crown face with
   the emblem; because the crown is small relative to the cased watch, the implemented
   Phase 03 uses a wider three-quarter framing (readable mechanics over extreme macro).
5. **Cyclops magnification ≈ 2.2×** (nominal Rolex ≈ 2.5×). The refraction is computed
   from the lens footprint/sag; the physical sapphire volume is not ray-traced.

## Materials

6. **Sapphire/cyclops render as tuned opacity glass** rather than true transmission
   refraction. The transmission pass produced blown-white results on the target
   driver; the opacity-glass route preserves dial legibility and edge Fresnel.
7. **Cerachrom insert saturation.** Under the bright studio/navy key light the deep
   blue ceramic washes toward grey-blue at top-down angles; a subtle emissive blue tint
   compensates. Macro views read less saturated than official photography.
8. **Brushed anisotropy disabled.** `MeshPhysicalMaterial.anisotropy` washed the brushed
   steel/gold to near-white under the large softbox env on the target driver; the
   brushed look is carried by roughness maps and env contrast instead.
9. **Dial print.** Typography, minute track and date surround are canvas-drawn with
   generic letterforms — deliberately not Rolex's proprietary typefaces.

## Simulation

10. **Water is a deterministic hybrid** (animated normal surface, seeded ballistic
    droplets, scripted splash crown, ripple rings, bubble field) — not fluid simulation.
    Reverse scrolling is exact; real fluid behaviour is out of scope for 60 fps.
11. **Splash crown** is a restrained lathe-based crest; no spray advection.
12. **300 m rating is cinematic**, not a pressure-test demonstration (per brief p. 12).

## Visual QA status (see qa/reference-comparisons)

13. Phase 03 crown macro and Phase 04 bezel macro are the weakest matches vs their PDF
    references (framing compromise; ceramic saturation under studio light). All other
    phases read as designed; the final full sweep (39 desktop checkpoints + 9 mobile)
    completed with **zero console errors**.
14. Headless-shell rAF throttling on Windows forces QA captures to run in headed
    Chromium (documented in README).
15. `SceneContent` FPS readings in early captures (fps=1) are first-compilation stalls;
    steady-state is 24–56 fps in the final sweep (see performance report).
