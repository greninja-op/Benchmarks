# references/ - reference archive for PROJECT SUBMARINER

Source: `Submariner_Animation_Production_Brief.pdf` (18 pages, 85,169,420 bytes, producer
"ReportLab PDF Library - (opensource)"), an **independent concept** production brief for the
Rolex Submariner Date ref. 126613LB (not affiliated with or endorsed by Rolex SA).

Built by `scripts/organize_references.py`. Originals are kept untouched in
`extracted-images/` (25 unique images, `_extraction-map.json`), `rendered-pages/` (18 pages at
150 dpi, 1755x1240) and `pdf/full-text.txt`.

```
references/
  storyboard/
    revised/       xref-007 12-panel journey board -> 12 clean panel crops + source + contact sheet
    closing/       xref-008 6-panel closing board  -> 6 clean panel crops + source + contact sheet
    earlier/       xref-051 earlier 9-panel sheet (SUPERSEDED, archive only)
  keyframes/
    p01-opening-hero-target.png
    p03-phase-01-arrival.png ... p13-phase-11-final-signature.png   (one plate per phase, PDF p3-13)
    alternate/     xref-041, 046, 048, 049, 050 archive / alternate studies (water ones only after entry)
  mechanical-details/
    engineering/   xref-042 white engineering panorama -> 3 split bands + 5 details
                   xref-021 technical overview poster -> 7 panels + 8 cards
    macro/         xref-044 dial macro, xref-045 date/Cyclops macro (water caustics)
    archive-superseded/  xref-043 dark navy exploded front (SUPERSEDED by white engineering)
  environments/
    plates/        xref-033 clean ocean-caustics plate (no watch)
    lighting-targets/  xref-004 white studio (watch+title), xref-023 black/lume (watch+heading)
    README.md      what is/isn't a clean plate (PDF p14)
  verification/    crop overlays + page contact sheet (evidence)
  _crop-map.json   every generated crop: source xref, sha256, pixel box, output size
  reference-manifest.json   canonical structured manifest (mirrored at docs/reference-manifest.json)
```

## Authoritative reading order
1. `pdf/full-text.txt` (all 18 pages) - the PDF overrides any conflicting storyboard/visual detail (p2).
2. `reference-manifest.json` -> phases (camera, watch orientation, geometry, materials, lighting,
   mechanical state, typography, checkpoints, known inaccuracies, missing intermediate frames,
   acceptance criteria) and pages (image placement map).
3. `docs/spec-research.md` - verified vs illustrative product facts and source URLs.

## Key caveats
- Every supplied picture is a **generated concept, not validated CAD or official product photography**
  (PDF p3-13; p16; p18). Do not claim exact fidelity from them.
- The storyboards are illustrative and conflict with the brief in places (blue water swirls around
  "Reassembly", water-like background on the pre-dive reference, cropped bracelets, invented movement
  layouts); where they conflict, the PDF text wins. See `knownInaccuracies` per phase in the manifest.
- Clean environment plates for white studio, dry navy, black lume, split air/water and depth do not
  exist in the supplied assets - they must be generated from the renderer (PDF p14).
- Use the water references (xref-046/048/049/050 and all dive imagery) only after water entry (p18).
- ROLEX, SUBMARINER, OYSTER, CERACHROM, CHROMALIGHT, TRIPLOCK, OYSTERLOCK, GLIDELOCK, ROLESOR and
  the crown logo are trademarks of Rolex SA. This is an independent concept, not affiliated with
  or endorsed by Rolex SA.
