# Browser verification · 18 December 2026

## Scope

The five supplied views cover the front, crown, exploded order, detached cushions and closed case. The ten filenames in the written prompt were not ten separate attachments. [Apple technical specifications](https://support.apple.com/en-us/111858) establish the original H1 model, five finishes, 187.3 × 168.6 × 83.4 mm envelope, controls and listening time. [Apple's launch description](https://www.apple.com/newsroom/2020/12/apple-introduces-airpods-max-the-magic-of-airpods-in-a-stunning-over-ear-design/) describes the 40 mm driver and dual neodymium ring magnet motor.

## Checks

Built with Vite and opened in headless Chromium using SwiftShader. Tested 1440 × 900 and 390 × 844 viewports. The mobile viewport is emulated. The standalone file also opened at 800 × 900 from local disk. Playwright exited successfully with no reported page or console errors. Checked Pink selection, audio toggle state, reduced-motion navigation, home and Audio chapter. The test does not measure speaker output.

| State | Desktop | Mobile |
|---|---|---|
| 0% | [View](../screenshots/hero.webp) | [View](../screenshots/mobile.webp) |
| 14% | [View](../screenshots/hero-p014.webp) | [View](../screenshots/mobile-p014.webp) |
| 18% | [View](../screenshots/hero-p018.webp) | [View](../screenshots/mobile-p018.webp) |
| 22% | [View](../screenshots/hero-p022.webp) | [View](../screenshots/mobile-p022.webp) |
| 35% | [View](../screenshots/hero-p035.webp) | [View](../screenshots/mobile-p035.webp) |
| 46% | [View](../screenshots/hero-p046.webp) | [View](../screenshots/mobile-p046.webp) |
| 53% | [View](../screenshots/hero-p053.webp) | [View](../screenshots/mobile-p053.webp) |
| 65% | [View](../screenshots/hero-p065.webp) | [View](../screenshots/mobile-p065.webp) |
| 81% | [View](../screenshots/hero-p081.webp) | [View](../screenshots/mobile-p081.webp) |
| 95% | [View](../screenshots/hero-p095.webp) | [View](../screenshots/mobile-p095.webp) |
| 100% | [View](../screenshots/hero-p100.webp) | [View](../screenshots/mobile-p100.webp) |

Reproduction uses STEPS="0 14 18 22 35 46 53 65 81 95 100 65 0" with npm run qa. The last two captures overwrite the same checkpoints on the reverse pass. Published WebP copies use quality 90, first captures use 91.

## Observations and revisions

The first frame was more frontal than intended. The first detachment pulled the housings off the headband and stacked the pads. The first macro leader lines crossed the controls and mobile text ran over the band. Corrected the initial yaw, separated pad translation from the pivots, aligned callouts, changed the mobile text backdrop and refined the alloy shader. Reviewed the two viewport series again after the changes. The first hero pair remains available separately.

## Performance and limits

A DOM observer sampled page-ready state writes during each seek. For 22% to 35%, four writes spanned 5,056 ms on desktop and 1,932 ms on mobile. These are software-renderer observations, not hardware frame rates. GPU and physical phone performance are unverified. Vite warned about a 528 kB minified JS chunk, about 139 kB gzipped. The renderer caps pixel ratio, lowers high pixel ratios under load and idles on settled frames.

The assembly is a visual interpretation. The electronics, magnet stack, vent recesses, clasp clearances and material response are approximations. The case uses overlapping contoured surfaces and a two-part flap with no cloth or collision solver. The hovering shadow is an animated screen-space approximation. The technical labels follow projected layer origins and control pivots. Fast reversals can skip intermediate poses on slow devices. Photographic equivalence and 60 fps have not been established.
