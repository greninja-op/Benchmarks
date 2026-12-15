# Acceptance review · Astra 6.3 Medium

The implementation covers all 11 chapters. Visual approval remains partial. This was an iterative run. The original hero and initial sequence are preserved for first-render evaluation. Later screenshots illustrate the refinements. Provider usage, cache, generation time and billing counters were unavailable.

## Evidence

All 18 pages were extracted and visually reviewed, with 27 separated storyboard panels. The private archive holds the reference assets. The frame JSON files record live browser state and paths. Desktop and mobile each contain 87 verified frames including intermediate samples. Tablet and ultrawide each contain 11. Six background plates isolate lighting and water. The MP4 is a 12 fps montage of 121 browser samples, independent of playback performance.

The production build and seven Node tests passed. The production preview loaded its fonts, exposed no study API and reached the finale via Chapters without console errors. Playwright exercised keyboard, wheel, mobile touch, landscape resize, reload, reduced motion, context loss and a combined unavailable-WebGL and failed-font fallback. The desktop and mobile probes restored offset 7776 and 3888 respectively. Each recorded 19 reverse/random comparisons without a reported state mismatch. The fixed clock tests measure repeatable state, not frame pacing.

The concurrent software-rendered Chromium runs measured about 1.02 desktop and 2.75 mobile-emulation animation callbacks per second over 15 intervals. Hardware targets remain unverified. Development capture fixes DPR at up to 2. Production progressively reduces DPR under load. The minified JS chunk is about 554 kB before compression. Physical phones, Safari and Firefox remain untested.

## Review against the brief

Estimates in order are geometry /20, materials /20, camera /15, light /15, motion /15, mechanics /10 and type /5. These are subjective review notes. No phase is certified at 90.

|Page and subject|First observation, correction and residual limitation|Breakdown|Total|
|---|---|---|---|
|3 Arrival|Cropped crown and white steel. Widened the field, lowered tent intensity and tightened phone framing. Lugs still look angular.|16/15/14/12/13/9/4|83|
|4 Optics|Blank date from multisampled framebuffer. Changed the target, attenuated edge distortion and verified 28, 29, 30. Off-axis lens reflections remain approximate.|16/14/13/12/13/9/4|81|
|5 Crown|Clasp competed with stem. Adjusted yaw and crown relief. Rear band remains visible and some hand tips leave the macro crop.|16/15/11/12/13/8/4|79|
|6 Bezel|Overbright insert and printing. Reduced fill and adjusted graduation spacing. Gold infill uses a mapped surface.|16/15/13/12/13/9/4|82|
|7 Front|Pale components and crystal edge clipping near 40%. Darkened metal and advanced pullback. Glass silhouette remains faint on white.|16/13/13/11/13/8/4|78|
|8 Rear|Rotor detail was lost against white. Changed outlines and exposure. The bracelet masks part of the mechanism at some angles. Exact clearances unverified.|15/14/12/12/12/7/4|76|
|9 Lume|Daylight reflections persisted in the dark. Reduced environment fill. Luminous inserts remain isolated with limited optical bloom.|17/16/14/13/13/9/4|86|
|10 Air|Footer contrast fell over water. Changed text color and checked the dry gap at 80%. Air lighting remains simple.|16/15/14/12/13/9/4|83|
|11 Impact|Weak spray, excess watch brightness. Increased breakup and corrected the post-process waterline. The contact is a procedural approximation.|16/13/13/12/12/8/4|78|
|12 Depth|Washed metal and uniform shafts. Varied shafts and dimmed submerged reflections. Screen-space refraction has limited depth accuracy.|16/14/13/13/13/9/4|82|
|13 Finale|Title was hidden by canvas. Raised stacking order and reserved baseline space. Verified upright bracelet and live water.|16/15/14/13/13/9/4|84|

## Boundaries

The model uses visual estimates, a representative movement and staged layer paths. Operation of detached gears is suppressed. No collision solver or tolerance validation was run. The main crystal approximates transmission with transparent geometry. The Cyclops uses an IOR 1.76 screen sample during the close pass, with reflective geometry elsewhere. Water uses a displaced surface and post-process approximation with no fluid solver. The depth scene illustrates the product rating. Minor label and header proximity is visible on short windows. Browser checks do not establish photographic equivalence.
