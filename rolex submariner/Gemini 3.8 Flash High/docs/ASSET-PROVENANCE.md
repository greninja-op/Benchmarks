# Asset Provenance & Licensing

## Original work (this repository)

- **All 3D geometry** — procedural TypeScript builders (`src/lib/watch/*`): case, lugs,
  crown guards, caseback, gaskets, knurled bezel carrier, ceramic insert, sapphire,
  Cyclops, sunray dial, applied markers, Mercedes-style hour hand, sword minute hand,
  seconds hand, date disc, Triplock-style crown + stem + seals, representative movement
  (plate, bridges, barrel, gear train, balance, hairspring, escapement, rotor, calendar,
  jewels, screws), three-link bracelet with pins and clasp.
- **All textures** — generated at runtime on `<canvas>` (sunray dial, dial print, date
  wheel, bezel insert art, movement plate, crown face). No bitmap assets shipped.
- **All shaders** — backdrop gradient/split dome, water surface, caustic shafts, shared
  underwater injection chunk, cyclops magnifier sampling.
- **Typography system** — Google Fonts **Bodoni Moda** (OFL) for campaign headings and
  **Inter** (OFL) for UI/labels, loaded via `fonts.googleapis.com` with system fallbacks.
  Neither is claimed to be a proprietary Rolex typeface.
- **Crown glyph** — a generic five-point crown silhouette drawn in code (dial print,
  crown face) and as inline SVG in the finale overlay. Not the Rolex trademark device.

## Third-party runtime dependencies (MIT unless noted)

| Package | Version | License | Role |
| --- | --- | --- | --- |
| three | 0.187.0 | MIT | WebGL renderer |
| @react-three/fiber | 9.8.2 | MIT | React renderer for three |
| @react-three/drei | 10.7.9 | MIT | helpers (installed; minimal usage) |
| react / react-dom | 19.1.0 | MIT | UI shell |
| gsap | 3.15.1 | GSAP Standard "no charge" license | ScrollTrigger scrub |
| vite | 8.4.0 | MIT | build tool |
| vitest | 4.1.12 | MIT | unit tests |
| @playwright/test | 1.65.1 | Apache-2.0 | QA browser automation |
| typescript | 5.9.3 | Apache-2.0 | type system |

GSAP licensing: the standard "no charge" license permits use in this project's website.
Verify before commercial redistribution of the bundled bundle.

## Reference material (not shipped into the app)

- `Submariner_Animation_Production_Brief.pdf` (user-supplied, 18 pages) — the creative
  brief. Its embedded concept illustrations are used **only** as art direction inside
  `references/` and in QA comparisons; none of its pixels are rendered by the website.
- Product facts (41 mm, yellow Rolesor, 300 m, ~70 h reserve, 28,800 vph) are verified
  public specifications used as modelling constraints.

## Trademark notice

ROLEX, OYSTER, SUBMARINER, CERACHROM, CHROMALIGHT, TRILOCK and the crown device are
trademarks of Rolex SA. This independent concept study is unaffiliated; names appear
nominatively to describe the study subject, per the brief's own framing
("independent concept / not affiliated").
