# Technical Stack, Compatibility Verification & Asset Provenance

## 1. Verified Production Stack

All packages were checked against npm peer dependencies prior to installation to guarantee strict TypeScript compilation and zero runtime version conflicts (recorded in `package-lock.json`):

| Package | Version | Role & Compatibility Rationale |
| --- | --- | --- |
| `react` / `react-dom` | `19.3.1` | Core UI & R3F 9 host (R3F `9.8.2` requires `react >=19 <19.4`). |
| `three` | `~0.183.0` (`0.183.2`) | WebGL2 PBR renderer. Pinned to `0.183.x` because `postprocessing@6.39.0` peer-requires `three >=0.168.0 <0.184.0`. |
| `@react-three/fiber` | `9.8.2` | Declarative Three.js React 19 renderer. |
| `@react-three/drei` | `10.7.9` | Procedural HDRI `<Environment>` and `<Lightformer>` studio softboxes. |
| `@react-three/postprocessing` | `3.2.2` | Selective post-processing pipeline (`<Bloom>` strictly thresholded at `2.05` for Chromalight lume only). |
| `gsap` | `3.15.1` | `ScrollTrigger` normalized timeline scrubbing (`scrub: 0.5`) across 15 viewport heights. |
| `vite` | `^7.3.1` (`7.3.8`) | Fast ESM dev server & Rollup production bundler compatible with `@vitejs/plugin-react@5.1.4`. |
| `typescript` | `5.9.3` | Strict mode (`strict: true`, `noUnusedLocals`, `noUnusedParameters`). |
| `vitest` | `^4.0.18` (`4.1.12`) | Deterministic unit testing for mechanical gearing, date indexing, reassembly zero-offset, and water gating. |
| `@playwright/test` | `1.65.1` | Automated Chromium WebGL2 screenshot capture, responsive testing, reduced-motion, and FPS telemetry. |

---

## 2. Asset Provenance & Licensing

- **3D Watch Geometry (`src/watch/WatchGeometry.ts`)**: 100% original procedural TypeScript/Three.js geometry authored for this project. No external proprietary CAD files or copyrighted third-party meshes were used.
- **Textures (`src/watch/proceduralTextures.ts`)**: 100% procedurally generated in-browser via HTML5 Canvas (`CanvasTexture`). Zero raster reference images from the PDF are used as production textures or background swaps.
- **Shaders (`src/scene/EnvironmentRig.tsx`, `src/scene/WaterSystem.tsx`)**: 100% original GLSL shaders for studio/ocean backdrop gradients, multi-scale webbed caustics, volumetric god-rays, world-space water surface waves/ripples, and feathered splash veil.
- **Typography**:
  - **Bodoni Moda** (Google Fonts — SIL Open Font License 1.1) for luxury serif campaign headings.
  - **Inter** (Google Fonts — SIL Open Font License 1.1) for technical annotations and UI copy.
  - Neither typeface is claimed to be a proprietary Rolex font.
- **Reference Materials (`references/`)**: Extracted strictly from the supplied `Submariner_Animation_Production_Brief.pdf` (18 pages) and kept completely isolated from production `src/` and `dist/` bundles.

---

## 3. Known Fidelity Limitations & Engineering Approximations

1. **Calibre 3235 Movement Geometry**: Official Rolex manufacturing CAD drawings are proprietary. The internal movement (`mainplate`, `calendar`, `barrel`, `gearTrain`, `escapement`, `balance`, `bridges`, `rotor`) is a carefully researched, independently addressable horological approximation representing the Calibre 3235 layout (Perpetual skeletonized rotor, 70h barrel, blue Parachrom hairspring, 31-jewel bridges) and is explicitly documented as representative rather than certified manufacturing CAD.
2. **Cyclops Optical Magnification**: Implemented via Three.js `MeshPhysicalMaterial` screen-space transmission (`ior: 1.76`, `thickness: 0.0032`) on a curved plano-convex lens geometry over the physical 31-day `dateDisc` behind the cut dial aperture. Screen-space single-pass refraction achieves realistic magnification and glass bevel distortion at 60+ FPS without ray-traced multi-bounce caustics.
3. **Hybrid Procedural Water & Splash**: To guarantee 100% deterministic reverse scrubbing and random timeline seeking (Section 14), water impact uses a procedural GLSL world-space surface with expanding concentric ripples, an organic feathered liquid splash collar, and deterministic seeded `InstancedMesh` droplets/bubbles rather than a non-deterministic real-time Navier-Stokes particle solver.
4. **Performance Measurements**: Live FPS (`74 FPS`) and memory metrics (`136 geometries`, `35 textures`) were captured in headless Chromium ANGLE WebGL2 at `1920x1080`. Mobile (`1080x1920`) and Tablet (`1024x1366`) layouts were verified via Playwright viewport emulation; real physical mobile hardware GPU benchmarks were not run on external devices.
