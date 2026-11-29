# Asset provenance & licensing

## Application source
All application source code in `src/`, `scripts/` and `tests/` was written for this project.
Source licence: **MIT** (see `LICENSE`).

## 3D geometry and textures
- No third-party 3D models, CAD files, glTF/GLB assets or HDRI environment maps are used.
- Every mesh is generated procedurally at runtime by the parametric generators in
  `src/three/watch/geometry.ts` and the individual assembly components.
- Every texture is generated at runtime on an HTML canvas (`src/three/textures.ts`,
  `src/three/watch/dialTextures.ts`, `Bezel.tsx`, `Caseback.tsx`, water texture module) and
  uploaded as a `CanvasTexture`. There are no bitmap or HDR texture files.
- The procedural detail textures (perlage, Côtes de Genève, brushed metal normals, sunray dial)
  are artistic inventions, not scans of a specific watch.

## Fonts
Self-hosted WOFF2 files in `public/fonts/`:

| Font | Role | Licence | Source |
|------|------|---------|--------|
| **Bodoni Moda** (variable, incl. italic) | campaign headings / display | SIL Open Font License 1.1 | Google Fonts / `google/fonts` repository |
| **Inter** (variable) | UI, annotations, dial printing | SIL Open Font License 1.1 | Google Fonts / `google/fonts` repository |

Licence texts are stored alongside the font files (`public/fonts/OFL-BodoniModa.txt`,
`public/fonts/OFL-Inter.txt`). Neither font is claimed to be a Rolex typeface; the production
brief explicitly suggests these families as starting points.

## Reference material from the production brief
The supplied `Submariner_Animation_Production_Brief.pdf` is a client-supplied concept document.
Its text, rendered pages and extracted images are kept in `references/` **for internal design
reference and QA comparison only** and are not shipped with the website. The 85 MB PDF itself is
excluded from the repository; the derived manifest and extracted reference images are included
as documentation. Reference images are AI-generated concepts and are not treated as proof of
engineering accuracy.

## Product identity / trademarks
Rolex, Oyster, Oyster Perpetual, Submariner, Cerachrom, Chromalight, Oystersteel, Glidelock,
Triplock and the Rolex crown device are trademarks of Rolex SA. This is an independent concept
study produced for design/engineering demonstration. It is **not affiliated with, endorsed by, or
connected to Rolex SA**, and it is not an official Rolex website. The names are used solely to
identify the product analysed.

No official Rolex photography, marketing copy, logo files or proprietary typefaces are included.
The crown device in the UI, the dial coronet and the clasp coronet are hand-built approximations
from primitives/curves.

## Dependencies
Open-source npm packages; see `package-lock.json` for the exact resolved tree and each package's
own licence. Principal packages: three (MIT), @react-three/fiber (MIT), @react-three/drei (MIT),
gsap (GreenSock standard licence), react (MIT), zustand (MIT), vite (MIT), typescript (Apache-2.0),
vitest (MIT).
