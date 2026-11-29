# Known limitations & unresolved fidelity gaps

This project is honest about what it is and what it is not. The following limitations are known,
were present in the final review, and are documented rather than hidden.

## Visual fidelity

1. **Cyclops magnification is an optical approximation.** The lens is real transmissive geometry,
   but the 2.5× magnification is produced by a lens-mapping virtual-image shader plane that samples
   the rotating date-wheel texture. True paraxial ray-traced magnification through the lens volume is
   not implemented (real-time rasterisation). Angles far from straight-on can reveal a slightly
   "flat" magnified date compared with a photographic macro.
2. **Movement is representative.** Calibre-3235 architecture, tooth counts, bridge shapes and
   finishing are plausible and internally consistent but not measured from a real movement or CAD
   data. It reads as a credible automatic movement at rear-explosion framing, not as a service
   diagram.
3. **Bracelet geometry is stylised.** The closed bracelet loop, link row pitch, taper and clasp
   detailing are reconstructed from photography and proportion research; the clasp internals
   (Glidelock mechanism) are suggested rather than mechanically modelled.
4. **Case/lug curvature** is lofted from researched profiles rather than measured CAD, and the lug
   tip-to-case blending is a visual approximation.
5. **Rear exploded composition.** The rear chapter is the weakest composition: the caseback is a
   large foreground element and the movement layers, while detailed, compete with it. This is a
   known staging compromise rather than a geometry defect.
6. **Front exploded labels** are tuned to the final camera but very narrow viewports may still show
   a leader touching the bezel; label copy is decorative, with the same information in accessible
   chapter text.
7. **Celebration of the bracelet material finish.** The gold centre-link faces use a brushed gold
   variant with polished chamfers for readable reflections in the authored studio environment; a
   strictly mirror-polished centre face reads black in the dark gaps between softboxes.
8. **Water shading** uses analytic waves, procedural normals, Fresnel sky reflection and authored
   depth tones — not screen-space ray-traced reflection/refraction, volumetric scattering or
   simulation-grade fluid. The impact surface can read smoother in a static screenshot than in a
   high-speed photograph; motion is intended to carry it.
9. **Underwater depth backdrop** reads somewhat cloud-like in certain frames; it approximates
   caustic light through a surface rather than a physically simulated ocean column.
10. **Date/bezel typography** is redrawn, not licensed artwork from the manufacturer.

## Technical

1. **Performance has not been measured on hardware GPUs or physical mobile devices.** All
   committed performance figures come from headless Chromium with the SwiftShader software
   rasteriser and are conservative lower bounds. A capable desktop GPU should be substantially
   faster, but this is an expectation, not a verified measurement. Quality presets exist to degrade
   gracefully.
2. **Adaptive quality is boot-time only** (device class/core count + QA override); there is no
   continuous runtime auto-scaler.
3. **WebGL2 only;** the fallback is a static semantic product description, not a reduced interactive
   experience.
4. **Reduced-motion mode** provides eleven static chapter poses and readable copy but does not
   offer a full alternative "chapter-by-chapter cinematic" with partial motion.
5. **Asset loading** is procedural and near-instant; there is no streaming/LOD system for the
   movement or bracelet (they are always resident).
6. **Keyboard model.** Global arrow/Page/Home/End chapter jumps work; scroll-position simulation
   for assistive technology relies on the normal document scroll rather than a custom screen-reader
   route. The static product-details dialog and skip link provide an accessible path to the content.
7. **No localization** — English copy only.
8. **The QA screenshot set** was captured with software WebGL; it validates composition, state and
   continuity but cannot validate real-world frame pacing.

## Reference conflicts deliberately resolved

- The supplied concept images show the watch already touching water before the pre-dive phase and
  cropped bracelets in the impact frames; the production film follows the written brief instead
  (dry watch until impact, complete bracelet visible).
- The supplied exploded composites are physically impossible (dial facing camera while layers
  spread laterally); production uses true axial separation of the same persistent watch.
- The glowing directional arrow in the crown reference was not reproduced; the actual crown
  geometry animates.
- Generated reference images contain inconsistent hatching/text and approximate movement layout;
  written specifications and mechanical correctness take precedence.
