# Acceptance report

## Evidence reviewed

All 18 PDF pages were opened, rendered, and inspected. The original captures, archive images and crop-to-phase mappings are indexed in the requirement manifest. Raw inputs were kept in the private review workspace. The two browser contact sheets compare the initial and revised passes. The individual browser captures, test manifests, and private side-by-side comparisons accompany this submission as a separate QA archive.

| Brief | Browser findings and corrections |
| --- | --- |
| pp. 3–4, arrival and date | Crown-forward horizontal hero. The first Cyclops capture was washed out by transmission and reflections. Reduced glass thickness and glare and separated the headline from the focal region. The revised 14% frame visibly reads 29 through the lens. |
| pp. 5–6, crown and bezel | Knurled crown releases and pulls along X. Tests confirm the hand-gearing and stop-seconds behavior. The bezel uses discrete increments. The crown macro was re-framed after the second pass showed it touching the right edge. |
| pp. 7–8, anatomy | One assembly separates along local Z, with different paths for the dial and movement. In component review, refined the movement with perlage, rounded fitted holes, locating details and rotor markings. The main timeline restores stored assembled positions. The 46% seek/reverse/seek check had a mean channel difference of zero in the successful desktop run. Mobile label positions were revised after the first device capture exposed overlapping labels. |
| pp. 9–10, Chromalight and dry pre-dive | The white-to-dark transition reveals only the modeled inserts. Reduced visible background caustics in darkness. The revised 79.8% shot shows a gap between the lowest link and the rendered water surface. |
| pp. 11–13, water entry to final | The wide impact frames keep both bracelet ends visible. At 84% the waterline intersects the watch. Underwater attenuation is based on world height. Captured and encoded a 24-frame forward/reverse water sequence, a separate depth-title frame, and the centered final pose. |

## Automated runs and limits

- TypeScript, Vite production build, and four deterministic timeline tests passed. The production preview returned a nonblank WebGL hero and did not expose the development controls.
- Desktop QA saved 51 checkpoints, 40 intermediate frames, four additional deciles, and six clean environment plates. Software Chromium timed out during a later cover step of that run. The production cover was captured independently.
- Phone emulation saved nine representative portrait frames. Landscape resizing had no horizontal overflow, and a touch gesture moved the native scroll position. Chromium stopped during the tablet capture in this pass. Tablet verification and the standalone reduced-motion and disabled-WebGL browser checks were incomplete.
- The successful desktop behavior run verified native Page Down and exact repeated deterministic seek. The midpoint reload did not restore to within the test threshold and remains unverified. Animated software WebGL at the desktop test viewport averaged about 4.6 fps; the test host used SwiftShader. This falls short of the 60/30 fps targets in that environment. Physical GPU and phone performance were not measured.
- The product proportions, movement, refraction and splash are approximations. The result is an interactive industrial visualization, with no claim of manufacturer CAD accuracy or a certified optical magnification ratio. The visual 90/100 target was not certified. See [fidelity boundaries](../../docs/provenance.md).
