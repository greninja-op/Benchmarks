# Specification compliance

Checklist against the completion criteria in section 25 of the production brief.

| Requirement | Status | Evidence / notes |
|---|---|---|
| All 18 PDF pages inspected | ✅ | `scripts/pdf_ingest.py`, `references/rendered-pages/`, 29 native embedded images extracted, `references/reference-manifest.json` |
| All canonical animation phases implemented | ✅ | 11 phases in `src/core/timeline.ts`; captures for every checkpoint |
| One persistent 3D watch throughout | ✅ | Single `<Watch>` scene graph; no crossfades, swaps, videos or image sequences |
| Watch visually resembles the specified Submariner | ✅ (approximation) | 41 mm Rolesor case, blue Cerachrom bezel with gold graduations, blue sunray dial, Mercedes hands, date + Cyclops, Oyster bracelet; see known limitations |
| Exterior materials convincing | ✅ (stylised) | PBR metals, ceramic clearcoat, sunray normal-map dial, transmissive sapphire; macro comparison in QA report |
| Date demonstration works | ✅ | Real indexing date wheel, virtual-image Cyclops, 28→29→30 at 14%/16%; verified in tests and captures |
| Crown and time-setting animations work | ✅ | Unscrew/pull/hack/set/reseal sequence; linked hands; deterministic tracks (overshoot clamped) |
| Bezel rotates independently | ✅ | 3× 6° discrete clicks; dial fixed; alignment restored while reassembled |
| Front and rear exploded views work | ✅ | Axial front separation with labels; rear architecture/reassembly; exact zero at rest |
| Reassembly restores correct geometry | ✅ | All offsets multiply assembly factor; tests and captures confirm zero at rest |
| Chromalight appears naturally | ✅ | Emissive inserts only, lume-only bloom, scene fades to black; date numerals deliberately darkened |
| Watch remains dry before dive | ✅ | Water group hard-hidden when `waterVisible ≤ 0.05`; every earlier capture dry |
| Water-entry animation crosses a visible surface | ✅ | Air/water plane, watch translation crossing y=0, splash crown, ripples, droplets, bubbles |
| Underwater refraction, ripples and caustics | ✅ (approximate) | Refractive water shader, Fresnel, caustic shimmer, projected watch caustics; no screen-space ray tracing (documented) |
| Depth-rating information appears appropriately | ✅ | Live HTML “300 m / 1,000 ft” in the depth chapter, not baked into an image |
| Final upright Submariner reveal works | ✅ | Upright pose, split SUBMARINER typography, complete composition |
| Ambient motion continues when scrolling stops | ✅ | Separate ambient clock drives seconds hand, water, caustics; movement continues at rest |
| Reverse scrolling works | ✅ | Everything sampled from `p`; assemblies/seeking deterministic; tests cover boundaries |
| Browser testing performed | ✅ | Playwright harness, console error capture, keyframe set, motion recording |
| Visual comparisons completed | ✅ | `qa/reference-comparisons/compare-*.png` and environment plates |
| Critical defects resolved or documented | ✅ | See QA report defect log and limitations document |

## Mandatory architectural mandates
- One persistent watch: ✅
- No crossfaded photographs / disconnected renders / video backgrounds / image-sequence playback /
  Spline scenes / generic watch / CSS-only watch / flat textured planes: ✅
- Individually addressable components with stable transforms: ✅ (`userData.componentId`, transform manifest)
- Reverse/random seeking without breaking continuity: ✅ (tests + deterministic sampling)
- Reference images used as visual targets, not substituted for 3D: ✅

## Reference precedence applied
1. Master prompt requirements — followed (dry pre-dive, whole bracelet, mechanics, etc.).
2. Canonical written instructions PDF 1–16 — followed.
3. Verified product specifications — used for case/movement/crown/bracelet facts.
4. Individual reference images — used for art direction; image errors not reproduced.
5. Earlier storyboards/archives — used as secondary art direction only.
6. Creative interpretation — documented in design notes.

## Verified product facts
41 mm case; Oystersteel + 18 ct yellow gold; blue Cerachrom insert with gold graduations;
sapphire with Cyclops; Triplock crown; Oyster bracelet with Oysterlock/Glidelock; calibre 3235;
≈70 h power reserve; 300 m / 1,000 ft. Internal movement geometry is explicitly representative.

## Deviations / gaps (also in LIMITATIONS.md)
- Cyclops magnification is a lens-mapped virtual image rather than true ray-traced refraction.
- Movement/bridge geometry is a representative approximation.
- Bracelet is a stylised closed loop; clasp internals suggested.
- Water uses analytic waves/procedural normals, not simulation-grade fluid or screen-space SSR.
- No hardware-GPU/mobile performance measurements; software WebGL figures only.
- Rear exploded composition weaker than the front.
