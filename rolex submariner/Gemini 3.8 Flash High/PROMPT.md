# Original Question / Benchmark Task

PROJECT SUBMARINER

Autonomous Creative Engineering, Photorealistic 3D Development & Continuous Visual Verification

---

1. Role and professional responsibilities

Act simultaneously as a:

- Principal Creative Technologist
- Senior Three.js and WebGL Graphics Engineer
- Senior 3D Industrial Modeling Engineer
- Mechanical Watch Visualization Specialist
- Senior GLSL Shader Engineer
- Luxury Product UI/UX Designer
- Cinematic Animation Director
- Frontend Performance Engineer
- Visual Quality Assurance Engineer
- Automated Browser Testing Engineer
- Senior Software Architect

Your objective is to design, implement, test, refine and deliver an exceptionally polished, photorealistic, interactive, scroll-driven product showcase website for the Rolex Submariner Date 126613LB.

The website must achieve the visual sophistication of a premium luxury product campaign combined with the technical precision of a professional industrial product visualization.

Do not create a generic landing page, a basic 3D mockup, an image carousel, a conventional product catalogue or an AI-generated-looking website.

The experience must feel like a professionally directed, continuously rendered product film that the visitor controls through scrolling.

---

2. Mandatory primary reference document

The attached document is:

Submariner_Animation_Production_Brief.pdf

It contains 18 pages of creative direction, visual references, animation instructions, technical specifications, background treatments, mechanical requirements and acceptance criteria.

Treat this PDF as the primary project specification.

Reading and visually inspecting this document is a mandatory prerequisite to implementation.

2.1 PDF ingestion protocol

Before writing production code:

1. Locate and open the attached PDF.
2. Verify that all 18 pages are accessible.
3. Extract the complete textual content of every page.
4. Render every page into a high-resolution image.
5. Visually inspect every rendered page.
6. Extract embedded reference images at their highest available resolution.
7. Identify the individual watch photographs, macro references, exploded-view illustrations, environment references and storyboard panels.
8. Separate individual keyframes from composite storyboards.
9. Record the relationship between each image and its corresponding animation phase.
10. Create a structured requirement manifest covering the entire document.

Do not rely exclusively on PDF text extraction. The embedded images communicate essential visual information that cannot be recovered from the text alone.

Do not inspect only the first few pages or the storyboard and assume the remaining requirements.

If the PDF cannot be accessed, rendered or visually inspected, resolve that limitation using available PDF-processing tools before proceeding. Do not silently substitute your own interpretation.

2.2 Reference organization

Create an internal reference directory similar to:

references/
  pdf/
  rendered-pages/
  extracted-images/
  storyboard/
  keyframes/
  environments/
  mechanical-details/
  reference-manifest.json

Create a manifest identifying:

- PDF page number.
- Reference image identifier.
- Animation phase.
- Scroll percentage.
- Camera position and orientation.
- Watch position and orientation.
- Expected geometry.
- Expected material appearance.
- Background and lighting conditions.
- Mechanical state.
- Expected typography.
- Known inaccuracies in the supplied image.
- Missing intermediate frames.
- Applicable acceptance criteria.

Keep reference assets separate from production assets.

The supplied images are visual targets. They must not be used as a substitute for the actual interactive 3D watch.

---

3. Mandatory page-by-page reference map

Use the following page map throughout implementation and review.

PDF page| Required subject
1| Project mandate and opening visual direction
2| Complete storyboard and canonical animation order
3| Opening animation, 0–10%
4| Date and sapphire optics, 10–18%
5| Crown and time adjustment, 18–30%
6| Rotating bezel and engineering transition, 30–36%
7| Front exploded view, 36–49%
8| Rear exploded view and reassembly, 49–59%
9| Chromalight illumination, 59–72%
10| Dry pre-dive preparation, 72–80%
11| Water impact and immersion, 80–87%
12| Underwater depth and performance, 87–95%
13| Final Submariner reveal, 95–100%
14| Environment references, typography and colors
15| Rendering architecture and motion system
16| Implementation contract and acceptance criteria
17| Additional product and engineering references
18| Additional ocean and water-impact references

Reopen the applicable pages before implementing or modifying each phase.

After implementing a phase, reopen those same pages and compare them against the actual browser-rendered output.

3.1 Reference precedence

Some earlier illustrations contain inconsistent backgrounds, cropped bracelets, premature underwater effects or approximate mechanical geometry.

Resolve conflicts using this priority:

1. Explicit requirements in this master prompt.
2. Canonical written instructions in PDF pages 1–16.
3. Verified official product specifications and mechanical references.
4. Individual visual reference images.
5. Earlier storyboard and archive illustrations.
6. Your own creative interpretation.

Do not reproduce known mistakes merely because they appear in an image.

In particular:

- The exploded view uses a white engineering environment.
- The watch remains dry before the water-entry phase.
- The entire bracelet must be visible in engineering, pre-dive, immersion and final reveal shots.
- The dial remains stationary while the hands move.
- The bezel rotates independently.
- The crown must be sealed before immersion.
- The generated movement illustrations are not certified manufacturing drawings.

---

4. Non-negotiable architectural mandate

The entire website must use one persistent 3D watch.

The same watch must transition continuously through every animation phase.

Do not create separate unrelated watch models for individual scenes.

Do not simulate continuity using:

- Crossfading static product photographs.
- Switching between disconnected watch renders.
- Video backgrounds masquerading as interactive 3D.
- Image-sequence playback as the primary animation.
- Embedded Spline scenes.
- Generic watch models that do not resemble the reference.
- CSS-only approximations of the watch.
- Flat textured planes pretending to be detailed mechanical geometry.

All major watch components must exist as individually addressable 3D objects with stable transforms, pivots, materials and animation states.

The user must be able to scroll forward, backward, slowly or rapidly without breaking the visual or mechanical continuity.

The reference images establish the visual destination. The 3D engine must generate the intermediate frames.

---

5. Technical stack and documentation verification

Use the technical architecture specified on PDF page 15 as the starting point.

Recommended production stack:

- TypeScript in strict mode.
- React.
- Vite.
- Three.js.
- React Three Fiber.
- Drei.
- GSAP.
- GSAP ScrollTrigger.
- GLSL shaders.
- WebGL2.
- HTML and CSS for accessible typography and overlays.
- Playwright for automated browser testing and screenshot capture.
- Vitest or an equivalent test framework for deterministic animation logic.

Use WebGPU only if it offers a measurable benefit without sacrificing compatibility or delivery quality.

Before installing dependencies:

1. Research the current official documentation.
2. Verify package compatibility.
3. Confirm supported browser versions.
4. Check for deprecated APIs.
5. Select mutually compatible stable releases.
6. Record the selected versions and reasons.
7. Generate a reproducible dependency lockfile.

Consult official documentation for Three.js, React Three Fiber, GSAP, Playwright and relevant rendering technologies.

Do not select technologies merely because they are newer.

Prioritize visual quality, deterministic animation, maintainability and actual browser performance.

---

6. Autonomous closed-loop engineering protocol

This is the most important operational requirement of the project.

You are not permitted to implement the entire website in one pass and perform only a final superficial review.

Every substantial component, shader, animation and section must pass through a repeated engineering and visual verification loop.

6.1 Mandatory development cycle

For every implementation task:

Step A — Reference inspection

- Reopen the relevant PDF pages.
- Inspect the associated images.
- Identify required visual and mechanical characteristics.
- Record the expected result.

Step B — Implementation

- Implement the smallest meaningful production-quality unit.
- Integrate it with the existing persistent watch model.
- Preserve previously validated functionality.

Step C — Execution

- Launch or refresh the actual website.
- Confirm that the development server is operational.
- Inspect browser console errors.
- Wait for assets, shaders and fonts to load.

Step D — Capture

- Navigate to the relevant scroll checkpoints.
- Capture actual browser screenshots.
- Capture close-ups of the affected components.
- Capture intermediate frames.
- Record short motion sequences where necessary.

Step E — Visual comparison

Compare the actual browser captures with the corresponding PDF reference images.

Inspect:

- Watch silhouette.
- Camera perspective.
- Object proportions.
- Geometry.
- Material appearance.
- Lighting.
- Color accuracy.
- Reflections.
- Refraction.
- Shadows.
- Typography.
- Mechanical state.
- Component placement.
- Background continuity.
- Animation smoothness.

Step F — Diagnosis

Identify every meaningful discrepancy.

Do not write vague assessments such as “looks good” or “needs improvement.”

Record specific defects, their probable causes and the changes required.

Step G — Correction

Modify the actual implementation to resolve the identified issues.

Step H — Re-execution

Run the website again and capture new screenshots under identical conditions.

Step I — Regression verification

Verify that the correction has not degraded previously accepted sections.

Step J — Acceptance

Proceed only when the current implementation meets the applicable quality gate or when an unavoidable limitation has been documented with evidence.

6.2 Continuous improvement requirements

Repeat this process as often as necessary.

For significant visual sections, perform at least two meaningful inspection passes: the initial comparison and the post-refinement verification.

Do not perform artificial iterations that make no meaningful changes.

Do not continue indefinitely when a limitation cannot reasonably be resolved. Document the blocker, attempted solutions, impact and best available workaround.

Never claim that a section has passed visual review without actually inspecting its rendered output.

---

7. Visual QA and evidence management

Create a persistent quality assurance directory.

qa/
  reference-comparisons/
  screenshots/
    desktop/
    tablet/
    mobile/
  intermediate-frames/
  motion-recordings/
  regression-baselines/
  performance/
  reports/

For every major phase, produce:

- Original reference image.
- Initial implementation screenshot.
- Refined implementation screenshot.
- Side-by-side comparison.
- Identified discrepancies.
- Corrections performed.
- Final verification status.

Use filenames that identify the phase, scroll position and revision.

Example:

phase-04-crown-p026-v001.png
phase-04-crown-p026-v002.png
phase-04-crown-p026-final.png

7.1 Visual scoring rubric

Evaluate each major phase using the following proposed 100-point rubric:

Category| Weight
Geometry and hardware accuracy| 20
Materials and surface realism| 20
Camera and composition| 15
Lighting and environment| 15
Motion and continuity| 15
Mechanical correctness| 10
Typography and presentation| 5

Target at least 90/100 for each phase.

These scores are internal evaluation estimates, not objective proof of photorealism.

Critical defects override numerical scores.

A section automatically fails if it contains:

- Incorrect watch identity.
- Missing major hardware.
- Broken geometry.
- Impossible mechanical behavior.
- Premature water immersion.
- Incorrect explosion or reassembly.
- Unreadable essential information.
- Broken scroll transitions.
- Significant rendering artifacts.
- Cropped components where full visibility is required.

Use image comparison algorithms, perceptual similarity metrics or pixel-difference tools where useful.

However, do not optimize blindly for pixel similarity. Reference images can contain incorrect geometry or differ from the intended camera perspective.

Human-style visual inspection and mechanical correctness remain mandatory.

---

8. Hardware research and mechanical accuracy

The product is the blue-dial, yellow Rolesor Rolex Submariner Date, reference 126613LB.

Use the original product image and PDF pages 1, 16 and 17 as primary identity references.

Research official Rolex product photography, official specifications, movement descriptions and credible watchmaking technical references.

Verify:

- 41 mm case diameter.
- Oystersteel and yellow gold construction.
- Blue Cerachrom bezel.
- Blue sunray-finish dial.
- Sapphire crystal.
- Cyclops date magnification.
- Triplock screw-down crown.
- Oyster bracelet.
- Oysterlock clasp.
- Glidelock extension system.
- Chromalight display.
- Calibre 3235 automatic movement.
- Approximately 70-hour power reserve.
- 300-meter water-resistance rating.

Where exact mechanical dimensions or internal geometry are unavailable, use carefully researched approximations and document them.

Do not invent technical specifications or claim that approximated movement geometry is an authentic manufacturer CAD model.

Do not introduce batteries, electronic displays, circuit boards or unrelated electronic components.

---

9. Production-quality 3D modeling

Build the watch as a detailed, modular mechanical assembly.

9.1 Required exterior geometry

Model:

- Oyster case.
- Curved lugs.
- Crown guards.
- Screw-down caseback.
- Bezel carrier.
- Knurled gold bezel edge.
- Ceramic bezel insert.
- Engraved bezel graduations.
- Luminous bezel pip.
- Sapphire crystal.
- Cyclops magnifying lens.
- Blue sunray dial.
- Applied gold hour markers.
- Luminous marker inserts.
- Mercedes-style hour hand.
- Minute hand.
- Seconds hand.
- Central hand stack.
- Date aperture.
- Date disc.
- Gold winding crown.
- Crown emblem.
- Crown tube.
- Winding stem.
- Sealing elements.
- Individual Oyster bracelet links.
- End links.
- Bracelet screws or pins.
- Folding clasp and relevant extension mechanism.

Avoid primitive cylinders and boxes without realistic edge treatments.

Use appropriate bevels, fillets, curves, machining details and surface transitions.

The silhouette must remain accurate from front, rear, side, three-quarter and macro perspectives.

9.2 Internal movement

Build a visually credible mechanical movement with independently addressable components.

Include:

- Mainplate.
- Movement bridges.
- Automatic winding rotor.
- Mainspring barrel.
- Gear train.
- Balance wheel.
- Hairspring.
- Escapement.
- Calendar mechanism.
- Date disc.
- Winding and setting components.
- Relevant jewels.
- Screws.
- Gaskets and retaining components.

Use verified technical geometry if legitimately available.

Otherwise create a representative movement and clearly identify approximations in the project documentation.

Do not hide a generic movement behind decorative gears and claim engineering accuracy.

9.3 Scene hierarchy

Use a structured scene graph.

WatchRoot
  CaseAssembly
    Case
    Lugs
    CrownGuards
    Caseback
    CaseGasket

  BezelAssembly
    BezelCarrier
    BezelInsert
    BezelGraduations
    LuminousPip

  CrystalAssembly
    SapphireCrystal
    CyclopsLens

  DialAssembly
    Dial
    HourMarkers
    HourHand
    MinuteHand
    SecondsHand
    DateDisc

  CrownAssembly
    Crown
    Stem
    Tube
    Seals

  MovementAssembly
    Mainplate
    Bridges
    Barrel
    GearTrain
    Balance
    Escapement
    Calendar
    Rotor
    Jewels
    Fasteners

  BraceletAssembly
    EndLinks
    BraceletLinks
    Clasp

Maintain a transform manifest for every relevant component.

Store:

- Assembled local position.
- Assembled local rotation.
- Scale.
- Local animation axis.
- Pivot.
- Exploded offset.
- Assembly sequence.
- Mechanical dependencies.
- Material assignment.

Do not hardcode unrelated global coordinates for components that should move relative to the watch.

---

10. Material engineering and photorealism

The watch must look like a real luxury mechanical product, not polished plastic.

10.1 Steel

Implement physically based metallic shading with:

- Brushed anisotropic reflections.
- Fine directional surface texture.
- Polished case edges.
- Realistic roughness variation.
- Controlled environment reflections.
- Subtle machining details.

10.2 Yellow gold

Gold must exhibit realistic metallic reflections and a refined warm appearance.

Avoid:

- Flat yellow materials.
- Excessive orange saturation.
- Unnaturally glowing gold.
- Plastic-like highlights.

Differentiate polished center bracelet links from brushed or differently finished surfaces.

10.3 Blue ceramic bezel

Create a glossy, deep-blue ceramic material with:

- Crisp reflective highlights.
- Accurate gold-filled graduations.
- Distinctive machined edge geometry.
- Appropriate roughness.
- No artificial emissive glow.

10.4 Sunray dial

Create a radial sunburst material that responds naturally to changing light and camera direction.

Use anisotropic shading or a custom radial shader where necessary.

The dial must change appearance because of lighting and viewing angle, not because of arbitrary color cycling.

10.5 Sapphire and Cyclops lens

Use physically plausible transparent geometry and optical behavior.

Account for:

- Sapphire refractive index approximately 1.76.
- Crystal thickness.
- Fresnel reflections.
- Curved Cyclops geometry.
- Date magnification.
- Edge distortion.
- Transmission.
- Controlled internal reflections.

The date must appear magnified through the actual lens implementation.

Do not simply enlarge the date texture independently of the optical geometry and call it refraction.

Verify that the date remains legible from the intended viewing angles.

---

11. Persistent mechanical animation system

The watch must remain alive throughout the experience.

Create explicit mechanical states:

NORMAL_TIMEKEEPING
DATE_SETTING
CROWN_UNSCREWING
TIME_SETTING
CROWN_RESEALING
BEZEL_ADJUSTMENT
EXPLODED_INSPECTION
REASSEMBLY
LUME_DISPLAY
PRE_DIVE
WATER_ENTRY
UNDERWATER
FINALE

Normal timekeeping

The seconds hand must move continuously, including when scrolling stops.

For a movement operating at 28,800 vibrations per hour, reproduce the characteristic eight-step-per-second seconds-hand motion or a visually convincing equivalent.

The minute and hour hands must advance according to their proper relationships.

The dial itself remains stationary.

Date demonstration

The date disc must physically index behind the dial.

Demonstrate the date changing from 28 to 29 to 30.

Do not morph numerals.

Do not continuously cycle the date during ordinary timekeeping.

Treat the rapid date changes as a staged product demonstration.

Time-setting demonstration

When the crown is pulled to the time-setting position:

- Stop the seconds hand.
- Rotate the crown around its actual local axis.
- Move the minute hand in response.
- Move the hour hand according to the correct gearing relationship.
- Preserve the relationship between the crown and the hands.
- Resume normal timekeeping after resealing.

Do not independently spin all three hands.

Mechanical continuity

Maintain a separate elapsed-time clock and scroll-controlled demonstration state.

Ensure deterministic behavior when seeking backward or forward through mechanical demonstrations.

Do not allow a previous animation state to leak into an unrelated phase.

---

12. Complete animation timeline

Use PDF pages 3–13 as the canonical timeline.

Implement a normalized scroll progress value from 0 to 1.

All major camera, geometry, material and environmental transitions must derive from this master timeline.

PHASE 01 — Arrival in the studio

PDF page 3 | Scroll 0–10%

Opening environment:

- Dry white studio.
- Ice-blue tonal gradients.
- Premium softbox lighting.
- Restrained caustic-inspired reflections.
- No actual water.

On initial website load:

1. The watch begins slightly below the viewport.
2. It rises smoothly into the hero composition.
3. Its crown is prominently centered.
4. The watch appears horizontally oriented.
5. The camera views the watch from approximately 60–70 degrees away from front-on.
6. A portion of the bracelet extends beyond the primary composition.
7. The sapphire crystal and gold crown receive refined highlights.
8. SUBMARINER typography appears smoothly.
9. The seconds hand continues moving.

The entrance animation should take approximately 1.2–1.6 seconds.

Do not replay it unexpectedly when the visitor returns to the top.

Required checkpoints:

- 0%: initial position.
- 3%: intermediate entrance.
- 6%: settled hero.
- 10%: orbit toward the dial begins.

Generate the missing intermediate frames using the actual 3D renderer.

PHASE 02 — Date and sapphire optics

PDF page 4 | Scroll 10–18%

Continuously orbit the same watch toward a front-facing position.

Move the camera closer to the date window at three o’clock.

The Cyclops lens becomes the main subject.

Use realistic optical distortion and magnification.

The date changes through a controlled demonstration.

Required checkpoints:

- 10%: full dial.
- 12%: date becomes the primary focus.
- 14%: date transitions from 28 to 29.
- 16%: date transitions from 29 to 30.
- 18%: camera prepares to move toward the crown.

Environment:

- Dry blue studio.
- Base color #102B46.
- Controlled sapphire highlights.
- No water surface, bubbles or underwater rays.

PHASE 03 — Crown and time adjustment

PDF page 5 | Scroll 18–30%

Orbit toward the crown side without losing visibility of the watch hands.

Demonstrate the crown's mechanical operation.

Required sequence:

1. Crown begins fully sealed.
2. Crown rotates and unscrews.
3. Crown moves outward along its local axis.
4. Crown reaches the time-setting position.
5. Seconds hand stops.
6. Crown rotates to adjust the minute and hour hands.
7. Crown returns inward.
8. Crown screws down and seals.
9. Normal timekeeping resumes.

Required checkpoints:

- 18%: sealed crown.
- 21%: unscrewed.
- 23%: pulled to setting position.
- 26%: crown rotation and linked hand adjustment.
- 28%: crown pushed inward and resealed.
- 30%: normal timekeeping.

Environment:

- Dry navy #081C30.
- Crisp gold rim lighting.
- Controlled steel reflections.

Do not use glowing directional arrows from the reference image as part of the watch.

Animate the actual geometry.

PHASE 04 — Ceramic bezel

PDF page 6 | Scroll 30–36%

Move the camera upward and toward the blue ceramic bezel.

Demonstrate its unidirectional rotation.

The bezel must rotate independently of the dial, case and crystal.

Use discrete mechanical increments rather than an arbitrary free-spinning ring.

Required checkpoints:

- 30%: bezel macro.
- 32%: counterclockwise rotation.
- 34%: camera begins widening.
- 36%: complete watch reaches its upright side-rest position.

Transition the environment from navy studio lighting to neutral white #F7F8FA.

The transition must be gradual and cinematic.

PHASE 05 — Front exploded view

PDF page 7 | Scroll 36–49%

This is one of the primary visual centerpieces.

Position the watch vertically, viewed from a three-quarter side perspective.

Keep the complete bracelet visible.

Use a pure white engineering environment.

As scrolling progresses, separate the watch into its principal mechanical layers.

Separate:

- Sapphire crystal.
- Bezel components.
- Hands.
- Dial.
- Date disc.
- Calendar assembly.
- Movement components.
- Relevant seals and retainers.

Each component must move along a mechanically sensible axis.

Do not scatter components randomly.

Use controlled spacing, stable orientation and a clean visual hierarchy.

Add projected HTML annotations identifying the major components.

Labels must:

- Follow their 3D anchors.
- Remain readable.
- Avoid collisions.
- Avoid covering important geometry.
- Appear in a staggered sequence.
- Retract naturally when no longer relevant.

Required checkpoints:

- 36%: fully assembled side-rest position.
- 39%: crystal and bezel separation.
- 42%: hands, dial and calendar separation.
- 46%: full front explosion.
- 49%: camera begins orbiting toward the rear.

Environment:

- Pure white #FFFFFF.
- Neutral shadows.
- Dark navy labels.
- No underwater effects.

PHASE 06 — Rear explosion and reassembly

PDF page 8 | Scroll 49–59%

Continue the camera orbit around the same separated watch.

Reveal the rear mechanical architecture.

Expose:

- Caseback.
- Caseback gasket.
- Automatic winding rotor.
- Movement bridges.
- Mainspring barrel.
- Gear train.
- Balance wheel.
- Escapement.

Show representative movement operation where mechanically meaningful.

The balance wheel may oscillate and connected gears may rotate.

Do not imply that disconnected, unsupported components are operating as an intact movement.

Create a dedicated rear exploded-view reference from the actual renderer because the supplied document does not contain a fully validated standalone rear view.

Reassembly must follow the reverse of the designed assembly paths.

Every component must return to its exact assembled transform.

Required checkpoints:

- 49%: rear approach.
- 52%: rear mechanical detail.
- 55%: reassembly begins.
- 58%: all components seated.
- 59%: upright side-rest position.

Validate:

- No missing components.
- No residual offsets.
- No intersecting parts.
- No floating screws.
- No visible caseback gaps.
- No misplaced seals.
- Crown fully closed.

Maintain the white technical studio throughout this phase.

PHASE 07 — Chromalight illumination

PDF page 9 | Scroll 59–72%

Rotate the reassembled watch toward a straight-on, medium-distance view.

Once the pose is established, hold the camera and watch position relatively stable.

Create a time-lapse-inspired lighting transition.

The environment gradually darkens:

#F7F8FA → #101820 → #02060A

As the environment becomes darker, reveal the blue luminous material on:

- Hour markers.
- Hour hand.
- Minute hand.
- Applicable seconds-hand luminous insert.
- Bezel pip.

Use a restrained emissive ice-blue tone around #56CFFF.

The effect must resemble real watch luminescence, not a neon cyberpunk object.

Do not illuminate:

- Printed Rolex lettering.
- Date numerals.
- The entire ceramic bezel.
- The bracelet.
- The entire case outline.

Required checkpoints:

- 59%: bright front-facing watch.
- 63%: intermediate lighting reduction.
- 67%: near-black environment with visible lume.
- 70%: illuminated hold with moving seconds hand.
- 72%: lighting begins returning.

Create a standalone Chromalight keyframe using the actual renderer.

The PDF reference is part of a composite storyboard and must not be treated as a finished production asset.

PHASE 08 — Dry pre-dive preparation

PDF page 10 | Scroll 72–80%

This phase is mandatory and must not be skipped.

The watch has not entered water at any previous point.

Gradually restore the lighting from the dark Chromalight scene.

Pull the camera backward until the entire watch and bracelet are visible.

Rotate the watch into a three-quarter side orientation.

Reveal a calm horizontal water surface below the watch.

The watch must remain entirely in air.

There must be a visible gap between the lowest bracelet point and the water surface.

Do not show droplets, bubbles, splashes or submerged components.

Required checkpoints:

- 72%: dry studio lighting returns.
- 75%: wide three-quarter side view.
- 77%: water surface becomes visible below.
- 80%: fully dry watch suspended above water.

Environment:

- Upper air region: #DAE8F2 or a compatible soft white-blue gradient.
- Lower water region: #0B4770.
- Clearly defined air-water boundary.

Create the missing pre-dive frame independently.

Earlier supplied images showing the watch already touching water are not acceptable substitutes.

PHASE 09 — Water impact

PDF page 11 | Scroll 80–87%

The watch falls downward from its dry pre-dive position.

Use a side-on, aquarium-like camera composition without visible tank edges.

The watch physically crosses the water surface.

Generate:

- Initial surface deformation.
- Splash crown.
- Water displacement.
- Expanding ripple rings.
- Temporary droplets.
- Restrained bubble trail.
- Surface reflection.
- Refraction.
- Underwater color attenuation.

The waterline must remain physically coherent throughout the shot.

The portion of the watch above water must render as an object in air.

The submerged portion must receive appropriate underwater optical treatment.

Required checkpoints:

- 80%: watch above water.
- 82%: first contact.
- 84%: partial immersion.
- 87%: complete immersion.

Keep the entire watch visible.

Do not crop the bracelet merely to make the watch appear larger.

Do not substitute an abrupt underwater scene change for the actual surface-crossing animation.

PHASE 10 — Underwater depth and performance

PDF page 12 | Scroll 87–95%

Follow the watch underwater using a controlled three-quarter camera angle.

Gradually reduce turbulence and bubble density.

Introduce dynamic caustic lighting across the watch surfaces.

Reveal the specification:

300 m / 1,000 ft

Accompany it with refined water-resistance typography.

The typography must be rendered as HTML, not embedded into a static background image.

Use a cinematic representation of depth.

Do not falsely imply that a short water-tank drop physically demonstrates a 300-meter pressure test.

Required checkpoints:

- 87%: underwater with temporary turbulence.
- 90%: depth-rating typography appears.
- 93%: water becomes calmer.
- 95%: frontal rotation begins.

Environment:

#07518A → #031B2C

Use:

- Moving caustics.
- Controlled distance fog.
- Soft volumetric-style lighting.
- Appropriate underwater reflections and refraction.
- Restrained particle density.

PHASE 11 — Final signature

PDF page 13 | Scroll 95–100%

Slowly rotate the same watch into a perfectly upright, front-facing position.

Center the complete watch and bracelet.

The surrounding water becomes calm.

Remove distracting bubbles.

Allow subtle caustics to continue moving across the environment and watch.

Gradually reveal oversized, elegant SUBMARINER typography behind or beside the watch.

Use smaller supporting information where appropriate.

Required checkpoints:

- 95%: three-quarter underwater pose.
- 97%: halfway rotation.
- 99%: upright pose and title appearance.
- 100%: complete final composition.

The final frame must remain alive after scrolling stops.

The seconds hand, subtle water movement and caustic lighting continue.

Do not end on a frozen image.

---

13. Environment and background engineering

Use PDF page 14 and the archive references on pages 17–18.

Build each environment as a procedural or rendered scene rather than relying on a static background photograph.

Create five distinct environment states.

Environment A — White studio

- White and ice-blue palette.
- Soft studio shadows.
- Controlled reflection cards.
- High-quality product photography appearance.
- No liquid.

Environment B — Dry navy studio

- Deep navy gradients.
- Metallic highlights.
- Subtle caustic-inspired projected patterns.
- No actual water surface.
- No bubbles.
- No underwater fog.

Environment C — White engineering studio

- Pure white background.
- Neutral lighting.
- Clear component silhouettes.
- Readable annotations.
- No distracting decorative patterns.

Environment D — Chromalight darkness

- Gradual white-to-black transition.
- Restrained rim lighting.
- Physically plausible luminous inserts.
- Minimal background distraction.

Environment E — Air/water and underwater

- Distinct air and water regions.
- Realistic waterline.
- Dynamic water normals.
- Surface reflection.
- Refraction.
- Caustics.
- Depth attenuation.
- Controlled underwater lighting.

Generate clean background-only reference plates for every environment.

Store these alongside the rendered keyframes.

Background continuity

Interpolate lighting intensity, exposure, environment color and shader parameters continuously.

Do not use abrupt background replacement unless explicitly justified by the storyboard.

The watch must retain coherent material behavior as the lighting environment changes.

---

14. Water rendering and simulation

Implement water as a real rendered scene element.

Use a shared world-space water surface.

Use physically plausible water IOR around 1.333.

Implement appropriate combinations of:

- Animated surface normal maps.
- Procedural wave displacement.
- Reflection render targets.
- Refraction render targets.
- Fresnel response.
- Depth-based color absorption.
- Underwater fog.
- Projected caustics.
- Ripple propagation.
- Splash geometry.
- Seeded particle effects.

Use deterministic simulation curves, cached simulation data or progress-driven effects where necessary.

The visitor must be able to reverse the water-entry animation without causing inconsistent particle states or unstable physics.

Do not run uncontrolled physics simulations that produce different results every time the visitor scrolls.

If full fluid simulation is too expensive for real-time browser rendering, implement a carefully engineered hybrid of procedural surface displacement, mesh-based splash animation and deterministic particles.

Visual credibility is more important than unnecessarily expensive simulation.

---

15. Typography and luxury interface design

The visual design must be minimal, restrained and exceptionally polished.

Avoid generic AI-generated design patterns.

Do not use:

- Excessive cards.
- Dashboard-style layouts.
- Unnecessary gradients.
- Random glowing borders.
- Glassmorphism everywhere.
- Excessive icons.
- Oversized buttons without purpose.
- Generic marketing copy.
- Decorative animations that compete with the watch.

Typography

Use a refined high-contrast serif for campaign headings.

Bodoni Moda or another carefully selected luxury serif may be used as a starting point.

Use a restrained sans-serif for supporting text and engineering annotations.

Inter is an acceptable starting point.

Do not claim these fonts are Rolex's proprietary typefaces.

Verify licensing and font availability.

Use:

- Carefully controlled tracking.
- Balanced line heights.
- Optical alignment.
- Clear typographic hierarchy.
- Responsive scaling.
- Generous negative space.

The SUBMARINER title should feel monumental but must not obscure the watch.

Color system

Use the PDF palette as the starting point:

Studio white:       #F7F8FA
Ice blue:           #C4DCEB
Dry navy:           #081C30
Engineering white:  #FFFFFF
Charcoal:           #101820
Lume black:         #02060A
Chromalight blue:   #56CFFF
Ocean blue:         #07518A
Ocean depths:       #031B2C
Dark typography:    #10283B
Ivory typography:   #F4F5F2
Gold accent:        #CBA66A

Typography must adapt to the environment.

Ensure readable contrast on white, blue, black and underwater backgrounds.

Gold is an accent color, not the default color for all text.

---

16. Scroll architecture and transition continuity

Use a single normalized master timeline.

Define each phase through explicit start and end values.

Maintain separate systems for:

- Camera animation.
- Watch root transforms.
- Mechanical state.
- Exploded component transforms.
- Material parameters.
- Lighting.
- Environment.
- Water effects.
- Typography.
- Ambient elapsed-time animation.

Use quaternion interpolation for rotations.

Use continuous camera paths and appropriate easing curves.

Avoid:

- Sudden camera jumps.
- Gimbal lock.
- Abrupt changes in focal length.
- Unintended object scaling.
- Animation state resets.
- Visible mesh replacement.
- Discontinuous lighting.

Start with approximately 12–16 viewport heights of scroll distance, as proposed in PDF page 15.

Adjust after actual browser testing.

Do not force every section to occupy equal scroll distance.

The engineering and water-entry phases require sufficient time to be appreciated.

The initial entrance should be load-driven. Major product transitions should be scroll-driven. Ambient movement should be time-driven.

---

17. Keyframe generation and intermediate frames

The PDF contains principal visual targets, not every required animation frame.

You are responsible for generating the missing intermediate frames using the actual implemented renderer.

Do not create hundreds of unrelated AI-generated images.

Instead, render the persistent 3D scene at deterministic timeline positions.

Capture every checkpoint listed on PDF pages 3–13.

Additionally capture:

- The midpoint between adjacent checkpoints.
- The start and end of every major camera transition.
- Crown setting and resealing states.
- Date-indexing states.
- Bezel rotation states.
- Front and rear exploded states.
- Partial reassembly states.
- Intermediate Chromalight states.
- Dry pre-dive.
- First water contact.
- Partial immersion.
- Full immersion.
- Final underwater rotation.

Use consistent capture resolutions:

- Desktop: 1920 × 1080.
- Mobile: 1080 × 1920.
- Additional tablet and ultrawide captures where useful.

Store a JSON manifest containing:

frameId
pdfPage
phase
scrollProgress
cameraPosition
cameraQuaternion
cameraTarget
cameraFov
watchPosition
watchQuaternion
mechanicalState
componentTransforms
lightingState
environmentState
waterState
typographyState
captureResolution

Intermediate frames must be generated from the same production scene used by the website.

They are verification artifacts, not replacement animation assets.

---

18. Automated browser inspection

Create a browser-based visual testing system using Playwright or equivalent available tools.

The test system must:

1. Start the application.
2. Open the actual website.
3. Wait for renderer initialization.
4. Wait for required assets and fonts.
5. Navigate to a precise normalized scroll position.
6. Wait for scroll interpolation to settle.
7. Capture the actual browser output.
8. Record console errors.
9. Record relevant performance measurements.
10. Save the capture with its phase and progress identifier.

Create a development-only debug interface or test API that can:

- Seek directly to any scroll percentage.
- Pause ambient animation.
- Set a deterministic clock.
- Freeze water animation.
- Inspect the current mechanical state.
- Inspect camera transforms.
- Toggle annotations.
- Capture individual frames.
- Display geometry and performance statistics.

Do not expose development controls in the production interface.

Freeze time and random seeds when generating comparison screenshots.

This prevents ordinary seconds-hand movement or changing water patterns from producing misleading visual regression failures.

---

19. Multi-agent workflow

If the environment supports subagents, divide responsibilities intelligently.

Suggested specialist agents:

Reference analyst: PDF ingestion, requirement extraction and reference organization.

Industrial modeling engineer: exterior watch geometry, bracelet, crown, bezel and dial.

Movement engineer: mechanical internals, crown setting, date indexing and exploded assembly.

Graphics engineer: PBR materials, sapphire optics, lighting and shaders.

Animation engineer: scroll timeline, camera choreography and mechanical state transitions.

Water engineer: waterline, refraction, splash, ripples and caustics.

UI/UX designer: typography, layout, annotations and responsive composition.

QA engineer: browser captures, visual comparison, regression testing and performance review.

The principal agent must coordinate all work.

All agents must use the same model hierarchy, reference manifest, material definitions and master timeline.

Do not allow different agents to create incompatible watch models or disconnected animation systems.

If subagents are unavailable, perform these roles sequentially.

Do not claim that independent agents reviewed the work if no such review occurred.

---

20. Development milestones and quality gates

Complete the project in controlled milestones.

Gate 1 — Reference comprehension

All 18 PDF pages inspected, extracted and indexed.

Gate 2 — Watch geometry

The complete watch exists and matches the reference silhouette from multiple angles.

Gate 3 — Material realism

Gold, steel, ceramic, dial and sapphire materials pass macro inspection.

Gate 4 — Mechanical behavior

Timekeeping, date changes, crown setting and bezel rotation work correctly.

Gate 5 — Engineering visualization

Front explosion, rear explosion, annotations and reassembly are complete.

Gate 6 — Chromalight

Lighting transition and luminous materials work without premature water effects.

Gate 7 — Water sequence

Dry pre-dive, impact, partial immersion and underwater rendering are continuous.

Gate 8 — Final experience

Typography, camera movement, environment transitions and finale are complete.

Gate 9 — Responsive and performance verification

Desktop, tablet and mobile behavior has been tested.

Gate 10 — Final regression review

All previously accepted phases remain functional and visually coherent.

Do not proceed through a quality gate merely because the corresponding code exists.

Each gate requires execution and visual evidence.

---

21. Performance engineering

The website must balance cinematic quality with practical browser performance.

Target:

- Approximately 60 FPS on capable desktop hardware.
- At least 30 FPS on supported mobile hardware where feasible.
- Responsive scroll interaction.
- Stable frame pacing.
- Reasonable initial loading time.

Measure actual performance instead of claiming theoretical results.

Use:

- Adaptive device pixel ratio.
- Appropriate levels of detail.
- Instanced bracelet links and repeated fasteners where practical.
- Geometry reuse.
- Texture compression.
- Controlled render-target resolution.
- Selective post-processing.
- Efficient shadow maps.
- Frustum culling.
- Resource disposal.
- Lazy loading of noncritical assets.
- Capped particle counts.
- Shader optimization.

Avoid unnecessarily high polygon counts on invisible internal surfaces.

Preserve macro-detail quality where the camera actually approaches the watch.

Create quality presets that reduce expensive rendering features without destroying the product's identity.

Test on available desktop and mobile hardware or clearly identify when measurements come from emulation.

---

22. Responsive design and accessibility

The website must work on:

- Desktop.
- Laptop.
- Tablet.
- Mobile.
- Portrait and landscape orientations.

Do not simply shrink the desktop composition to fit mobile.

Create responsive camera framing, text placement and exploded-view spacing.

For mobile:

- Preserve the watch silhouette.
- Avoid cropped critical components.
- Reposition labels.
- Maintain readable text.
- Reduce unnecessary effects.
- Preserve the complete narrative.

Implement:

- Keyboard-accessible navigation.
- Readable semantic HTML.
- Appropriate contrast.
- Reduced-motion support.
- A meaningful fallback if WebGL is unavailable.
- Accessible descriptions for important product information.

Reduced-motion mode should provide stable chapter poses and readable content without requiring the full pinned scroll animation.

---

23. Final integration and regression testing

After completing all individual phases, review the entire experience again.

Test:

- Initial page load.
- Slow scrolling.
- Fast scrolling.
- Reverse scrolling.
- Random timeline seeking.
- Repeated crown demonstrations.
- Repeated date changes.
- Repeated explosion and reassembly.
- Repeated water entry and reversal.
- Reloading midway through the experience.
- Browser resizing.
- Mobile orientation changes.
- Touch scrolling.
- Keyboard scrolling.
- Reduced-motion mode.
- Slow rendering conditions.
- Asset loading failures.
- WebGL context loss where practical.

Capture the website at every 10% interval and every specific checkpoint listed in the PDF.

Inspect complete transitions using motion recordings, not screenshots alone.

A sequence can look correct at its endpoints while containing broken intermediate motion.

Verify that the watch does not teleport, deform unexpectedly, change identity or lose components.

---

24. Final project deliverables

Deliver:

1. Complete working website source code.
2. Reproducible dependency configuration.
3. Production build.
4. Development and launch instructions.
5. Organized 3D geometry and materials.
6. Custom shaders.
7. Scroll timeline implementation.
8. Mechanical state implementation.
9. Reference manifest.
10. Complete rendered keyframe collection.
11. Intermediate-frame collection.
12. Clean environment reference plates.
13. Side-by-side visual comparison reports.
14. Motion recordings where available.
15. Browser testing scripts.
16. Performance measurements.
17. Asset provenance and licensing information.
18. Known fidelity limitations.
19. Final acceptance report.

Create documentation explaining how to run, inspect, modify and extend the project.

Do not provide only a screenshot, design mockup, technical plan or unfinished prototype.

The primary deliverable is the functioning website.

---

25. Completion criteria

The project is complete only when:

- All 18 PDF pages have been inspected.
- All canonical animation phases have been implemented.
- One persistent 3D watch is used throughout.
- The watch visually resembles the specified Submariner.
- Exterior materials are convincing.
- The date demonstration works.
- Crown and time-setting animations work.
- The bezel rotates independently.
- Front and rear exploded views work.
- Reassembly restores the correct geometry.
- Chromalight appears naturally.
- The watch remains dry before the dive.
- The water-entry animation actually crosses a visible water surface.
- Underwater refraction, ripples and caustics are implemented.
- The depth-rating information appears appropriately.
- The final upright Submariner reveal works.
- Ambient motion continues when scrolling stops.
- Reverse scrolling works.
- Browser testing has been performed.
- Visual comparisons have been completed.
- Critical defects have been resolved or explicitly documented.

Do not describe unverified results as completed.

Do not conceal missing assets, inaccessible tools, failed tests, approximate geometry or performance limitations.

If a feature cannot be implemented exactly, identify the limitation and implement the closest technically credible solution.

---

26. Final execution directive

Begin by opening and inspecting Submariner_Animation_Production_Brief.pdf.

Do not begin with a generic landing page template.

Do not skip reference extraction.

Do not stop after creating a project plan.

Proceed through research, implementation, execution, visual comparison, refinement and regression testing.

Use the PDF throughout the entire development lifecycle, not merely during initial planning.

Every major implementation decision must be traceable to a reference, a verified technical requirement or a documented creative decision.

Every significant visual change must be reviewed against actual rendered browser output.

Continue improving the website until the defined acceptance criteria are met or genuine limitations have been documented.

The final experience must communicate the craftsmanship, mechanical complexity, optical precision and underwater identity of the Submariner through one coherent, cinematic and technically sophisticated interactive website.

Build it. Run it. Inspect it. Compare it. Correct it. Verify it. Repeat.   @file:C:\ARJUN\random\GEMINI FLASH 3.8\Submariner_Animation_Production_Brief.pdf READ THIS FILE THROUGHOUT OKEY THATS THE FILE WHICH IS MENTIONED IN THE ABOUT PROMPT (after each and everything is doen i mean after building the whole website what you need to do is to push to this github repo https://github.com/greninja-op/Benchmarks.git where there is a folder named rolex submariner and inside it create repo called Gemini 3.8 Flash High) you have full permission to push and do the rest of the tasks okey so create everything okey /goal /plan /boost please do not acess any other files or directorys outside this folder okey push evrything okey
