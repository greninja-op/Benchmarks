# environments/ - environment + lighting targets

These are **targets**, not reusable background plates. The brief (PDF page 14) says:
*"Generate clean background-only plates from the renderer for white studio, dry navy studio,
black lume, split air/water and underwater depth. Existing white/black references contain
watches; they are lighting targets, not reusable clean plates. Use procedural HDR-style
softboxes, noise-based projected caustics, a water surface normal map and underwater
attenuation."*

| File | xref | PDF page(s) | What it is | Can it be used as a clean plate? |
|---|---|---|---|---|
| `plates/xref-033-ocean-caustics-clean.png` | 033 | p14 | Underwater caustics + light rays, portrait, **no watch** | Only watch-free supplied plate; still a lighting/mood target, generate your own procedural plate |
| `lighting-targets/xref-004-white-studio-hero-light-target.png` | 004 | p1, p14 | White studio hero with watch + ROLEX / SUBMARINER title lockup | **No** - contains watch + title |
| `lighting-targets/xref-023-black-lume-light-target.jpeg` | 023 | p9, p14 | Black/lume reveal, from closing board panel 03 (592x443, includes "03 Lume Reveal" heading) | **No** - contains watch + storyboard title |

No supplied image is a clean dry-navy, black-lume, split air/water or underwater-depth plate:
all five must be generated procedurally per PDF p14.

Palette anchors from the brief (PDF p3-p14): listed under `palette` in
`references/reference-manifest.json`. Other water-watch studies (xref-046/048/049/050) live in
`keyframes/alternate/` and may be used **only after water entry** (PDF p18).
