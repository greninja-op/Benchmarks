# Product and visual provenance

Independent visualization for an animation benchmark. The product names and marks identify the subject. Rolex has no role in this study.

## Product decisions

The [official model specification and photographs](https://www.rolex.com/watches/submariner/m126613lb-0002) and [technical brochure](https://assets.rolex.com/api/brochure/en-us/submariner/m126613lb-0002.pdf) establish a 41 mm Yellow Rolesor case, Oystersteel and 18 ct yellow gold, royal-blue sunray dial, blue Cerachrom insert with gold-coated graduations, a unidirectional 60-minute bezel and a Triplock screw-down crown. The Oyster bracelet uses three-piece links, an Oysterlock safety clasp and Glidelock adjustment. The hands and hour markers use blue Chromalight. The automatic calibre 3235 has stop-seconds, an instantaneous date, approximately 70 hours of reserve and a mechanical oscillator. The water-resistance rating is 300 m / 1,000 ft. The water sequence illustrates this published rating. No pressure testing took place.

The [movement and dial technical sheet](https://content.rolex.com/dam/new-watches-2020/media/brochures/new-submariner/Brochure_Submariner_th.pdf#page=6) informed the 4 Hz oscillator and eight beats per second. The [Cyclops technical note](https://newsroom-content.rolex.com/-/media/project/rolex/newsroom/rolex/rolex-newsroom-int/brochures/en/02_rolex_cyclops_lens_english_2021.pdf#page=2) describes a separate sapphire lens bonded to the crystal.

## Interpretation

The 41 mm diameter anchors the model in millimetres. Link profiles, pivots, case thickness, internal clearances, crown travel, tooth counts, optical curvature and dial lettering are visual estimates. The exploded sequence explains component families. The bridges, train, barrel, escapement, winding and calendar layouts are representative reconstructions. The movement lacks manufacturing tolerances, validated meshing and a calibrated power train. The date and setting demonstrations compress time. The water sequence uses procedural animation.

## References and rights

The supplied 18-page Submariner_Animation_Production_Brief.pdf establishes camera direction and sequence. The extraction index records each embedded image by PDF object number. The split panels come from boards 7, 8 and 51. Treat these as internal art direction. The authorship and redistribution rights of the individual reference images are unspecified. The site draws the geometry independently and does not depend on that archive at runtime. Official sources above are linked for inspection.

## Build choices

Three.js r180 and matching types use the [WebGL2 renderer](https://threejs.org/docs/pages/WebGLRenderer). A direct TypeScript scene loop keeps the optical framebuffer copy, ocean pass and exact QA seeking on the same clock. After reviewing [R3F v9](https://r3f.docs.pmnd.rs/tutorials/v9-migration-guide) and [ScrollTrigger](https://gsap.com/docs/v3/Plugins/ScrollTrigger/), the implementation uses native scroll, quaternion interpolation and HTML for this single fixed canvas. The page has 15 viewport heights of travel. The implementation uses percentages internally and exports 0–1 progress.

TypeScript 5.9.3 runs strict checks. [Vite 7.3.1](https://vite.dev/config/build-options) provides relative static output. Target modern evergreen browsers with WebGL2. Only Chromium 141 was exercised here. [Playwright 1.56.1](https://playwright.dev/docs/api/class-browsertype) drove a temporary Chromium shell after the system launcher failed. Bodoni Moda and Inter are packaged locally by Fontsource under the SIL Open Font License. See the two OFL files. Geometry, canvas dial printing, shaders, studio reflections and oscillator audio are generated in code. No external product imagery is loaded by the website.
