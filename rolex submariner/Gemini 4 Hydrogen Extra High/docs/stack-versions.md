# Stack Verification & Dependency Rationale

Verified against npm registry and official documentation prior to installation (`2026-11-29`).

| Package | Selected Version | Role | Compatibility & Selection Rationale |
| --- | --- | --- | --- |
| `react` / `react-dom` | `^19.3.1` | UI & R3F host | Matches `@react-three/fiber@9.8.2` peer range `>=19 <19.4` and `@react-three/drei@10.7.9` (`^19`). |
| `three` | `0.187.0` | Core WebGL2 3D engine | Pinned to `0.187.0` (matches `@types/three@0.187.0` and satisfies `postprocessing@6.39.6` peer range `>= 0.168.0 < 0.188.0`). |
| `@react-three/fiber` | `^9.8.2` | Declarative Three.js scene graph | Stable R3F v9 for React 19; provides deterministic `useFrame` priority control and automatic disposal. |
| `@react-three/drei` | `^10.7.9` | `Environment`, `Lightformer`, `Html` helpers | Verified compatible with `three@0.187.0` and React 19; used for procedural HDR softbox studio IBL. |
| `postprocessing` + `@react-three/postprocessing` | `^6.39.6` / `^3.2.2` | Selective Chromalight Bloom & Tone Mapping | Controlled high-threshold `Bloom` (`luminanceThreshold > 1.0`) restricted exclusively to Chromalight emissive inserts. |
| `gsap` | `^3.15.1` | Normalized ScrollTrigger master timeline | Industry-standard `ScrollTrigger` scrubbing (`0.4-0.7s`), deterministic normalized `p = 0..1` driver, clean `gsap.context()` lifecycle. |
| `@fontsource/bodoni-moda` + `@fontsource/inter` | `^5.3.0` | Typography (SIL OFL 1.1) | Locally bundled luxury high-contrast serif (`Bodoni Moda`) and geometric sans (`Inter`) so fonts render offline and deterministically without CDN latency. |
| `vite` + `@vitejs/plugin-react` | `^8.4.0` / `^6.3.0` | Build & dev server | Fast ESM bundling, strict TS checks, manual chunk splitting (`three`, `postfx`, `motion`). |
| `typescript` | `^7.0.2` | Strict static typing | Configured with `"strict": true`, `"noUnusedLocals": true`, `"noUncheckedIndexedAccess": true`. |
| `vitest` | `^5.1.2` | Unit & timeline invariant tests | Verifies deterministic state curves, gearing ratios, crown lock before dive, zero residual explosion offsets, and reversibility. |
| `playwright` / `@playwright/test` | `^1.65.1` | Automated browser visual QA | Matches locally installed Chromium `1.65.1` (`chromium-1234`); renders and inspects WebGL2 checkpoints at 1920x1080, tablet, and 1080x1920 mobile. |

## Browser Support Baseline
- **Rendering baseline:** WebGL2 (supported by Chrome 56+, Edge 79+, Firefox 51+, Safari 15+). Graceful HTML fallback provided when WebGL2 is unavailable or context is lost.
- **WebGPU note:** Kept on WebGL2 baseline as directed by PDF page 15 ("WebGL2 baseline; optional WebGPU experimentation only after parity") for consistent transmission, custom `onBeforeCompile` water/sunray shaders, and headless Playwright capture compatibility.
