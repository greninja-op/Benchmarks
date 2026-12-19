# Rolex Submariner Date 126613LB — Gemini Helium (swarm) With Blender

> **Independent Concept Notice:** This project is an independent interactive horological visualization concept and is **not** affiliated with, endorsed by, or sponsored by Rolex SA. All shipped assets are original procedural 3D geometry and procedural textures; zero official/reference photographs from `refs/` are bundled. Internal **Calibre 3235** movement geometry is explicitly an **approximation** (Rolex does not publish manufacturer CAD).

**Live Interactive Preview:** https://benchmark.greninja.dev/rolex-submariner/gemini-helium-swarm-blender/

## Build Summary
- **Agent / Pipeline:** **Gemini Helium (swarm) With Blender** (Blender 5.3 Cycles OptiX lookdev & CAD → validated GLB → Three.js / React Three Fiber WebGL2 film)
- **Scene Contract:** Single persistent `watchRoot`, **28/28 required scene nodes** (`49` total glTF nodes), **275,986 unique triangles**, **`32.53 MB` GLB** (`34,106,000` B, `gltf-transform validate rc=0`, `0` non-manifold edges, `0` inverted volumes)
- **Verified Counts & Dimensions:** `0.041 m` nominal case OD (`47.600 mm` lug-to-lug, `12.500 mm` thickness), **60** outer scalloped bezel flutes / **120** CCW ratchet clicks, **144** Bergeon #5 caseback flutes, **24** Triplock crown flutes + `small–LARGE–small` dots, `0–15` exact hashes
- **Runtime Stack:** `Three.js 0.187.0`, `@react-three/fiber 9.8.2`, `@react-three/drei 10.7.9`, `@react-three/postprocessing 3.2.2`, `React 19.3.1`, `GSAP 3.15.1`, `Vite 8.4.4` (subpath-safe `base: './'`), self-hosted OFL fonts (`Bodoni Moda` / `Inter`)
- **Mechanical & QA Verification (RTX 4060):**
  - Desktop `1920×1080`: **`60.01 FPS`** (`0` console/page errors, `0` shader warnings, `0` clipping across `52/52` checks)
  - Mobile `1080×1920`: **`59.99 FPS`** (`0` clipping across `44/44` checks)
  - Scroll reversibility: **`11/11` exact lossless PNG** (`SSIM = 1.000000`, `max_abs_diff = 0`)
  - Mechanics: `8 bps` (`28,800 vph`) sweep, hacking seconds `0.0 rad` delta at `p=0.26`, `12:1` minute/hour gearing, discrete date `28 → 29 → 30`, CCW-only bezel, sealed crown pre-dive/water, `0.0 m` reassembly gap
  - Pass-4 silhouette progression (Tier-2 Cycles vs reference): `0.69809 → 0.72409 → 0.75522 → IoU 0.76649`
  - Custom GLSL **2.44× optical Cyclops shader** sampling live GLB `dateDisc`/`dial` textures (Tier-2 Cycles sapphire `IOR 1.76` measures `2.503×` paraxial magnification)

See [FINAL_ACCEPTANCE_REPORT.md](./FINAL_ACCEPTANCE_REPORT.md) for full measured metrics and honest disclosure of remaining minor flags and approximations.

## Included Files
- `dist/` — Subpath-safe production WebGL2 build (`index.html`, `assets/`, `models/submariner_126613lb.glb`, `models/watch_manifest.json`)
- `src/` + build configs — React/Three.js application source (`base: './'`, `import.meta.env.BASE_URL` asset loading)
- `screenshots/` — Desktop & mobile WebGL2 captures plus original procedural Blender 5.3 Cycles OptiX renders (`cycles-*.png`)
- `FINAL_ACCEPTANCE_REPORT.md` — Honest acceptance report and disclosures
