#!/usr/bin/env python3
"""PROJECT SUBMARINER - reproducible reference organiser.

What it does
------------
1. COPIES (never moves) the 25 unique images extracted from
   Submariner_Animation_Production_Brief.pdf into curated folders under references/:
     storyboard/  keyframes/  environments/  mechanical-details/
   references/extracted-images/ and references/rendered-pages/ are never modified.
2. Splits the four composite boards into clean panels:
     xref-007  revised 12-panel journey storyboard  (4 cols x 3 rows, AI board with
               slightly uneven rows, so every panel has its own measured crop box)
     xref-008  6-panel closing storyboard            (3 cols x 2 rows, edge-to-edge)
     xref-042  white engineering exploded panorama   (3 split bands at measured gaps
               + 5 detail crops)
     xref-021  technical overview poster             (left column, centre stack,
               right-hand cards: grouped and individual)
3. Writes references/_crop-map.json (every generated file with its source, crop box
   and SHA-256) and contact sheets / crop-overlay evidence under references/verification/.
4. Re-running is idempotent: generated files are overwritten, originals untouched.

Usage
-----
    python scripts/organize_references.py            # build / refresh everything
    python scripts/organize_references.py --check    # verify only (no writes)

Requires: Pillow (PIL) and numpy.  The source archives must already exist (extract_pdf.py /
extract_images.py at the repo root produce them).
"""
from __future__ import annotations

import argparse
import hashlib
import json
import re
import shutil
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
REF = ROOT / "references"
SRC = REF / "extracted-images"
RENDERED = REF / "rendered-pages"
MAP_FILE = SRC / "_extraction-map.json"

FONT_CANDIDATES = [
    Path(r"C:\Windows\Fonts\segoeui.ttf"),
    Path(r"C:\Windows\Fonts\arial.ttf"),
    Path("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"),
]


# --------------------------------------------------------------------------------------
# Source helpers
# --------------------------------------------------------------------------------------
def sha256(path: Path) -> str:
    h = hashlib.sha256()
    with open(path, "rb") as fh:
        for chunk in iter(lambda: fh.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


EXTRACTION = json.loads(MAP_FILE.read_text(encoding="utf-8"))
XREF = {int(k): v for k, v in EXTRACTION["unique"].items()}
ORIGINALS = {}  # xref -> {"file", "sha256", "width", "height"} measured at start


def snapshot_originals() -> dict:
    stats = {}
    for xref, meta in XREF.items():
        p = SRC / meta["file"]
        if not p.exists():
            raise SystemExit(f"missing extracted image: {p}")
        stats[xref] = {
            "file": meta["file"],
            "sha256": sha256(p),
            "bytes": p.stat().st_size,
            "width": meta["width"],
            "height": meta["height"],
        }
    return stats


def src(xref: int) -> Path:
    return SRC / XREF[xref]["file"]


# --------------------------------------------------------------------------------------
# Build bookkeeping
# --------------------------------------------------------------------------------------
MANIFEST: list[dict] = []
GENERATED: list[Path] = []


def _clean_parent(path: Path) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)


def record(output: Path, kind: str, xref=None, crop=None, note=""):
    entry = {
        "path": output.relative_to(ROOT).as_posix(),
        "kind": kind,
    }
    if xref is not None:
        entry.update(
            xref=xref,
            sourceFile=(SRC / XREF[xref]["file"]).relative_to(ROOT).as_posix(),
            sourceSize=[XREF[xref]["width"], XREF[xref]["height"]],
            sourceSha256=ORIGINALS[xref]["sha256"],
        )
    if crop is not None:
        entry["cropBox"] = list(crop)
        entry["size"] = [crop[2] - crop[0], crop[3] - crop[1]]
    if note:
        entry["note"] = note
    MANIFEST.append(entry)
    GENERATED.append(output)


def copy_ref(xref: int, rel_dest: str, note: str = "") -> Path:
    """Byte-for-byte copy of an extracted image (keeps its original extension)."""
    dst = REF / rel_dest
    _clean_parent(dst)
    shutil.copyfile(src(xref), dst)
    record(dst, "copy", xref=xref, note=note or "Unmodified byte-for-byte copy of the extracted image.")
    return dst


def crop_ref(xref: int, box, rel_dest: str, note: str = "", pad: int = 0) -> Path:
    """Crop an extracted image; box is (left, top, right, bottom), right/bottom exclusive.

    If pad > 0 the box is expanded by that many pixels and clamped to the image.
    Output is always lossless PNG.
    """
    left, top, right, bottom = box
    left, top, right, bottom = left - pad, top - pad, right + pad, bottom + pad
    w, h = XREF[xref]["width"], XREF[xref]["height"]
    left, top = max(0, left), max(0, top)
    right, bottom = min(w, right), min(h, bottom)
    im = Image.open(src(xref)).convert("RGB")
    out = im.crop((left, top, right, bottom))
    dst = REF / rel_dest
    _clean_parent(dst)
    out.save(dst, "PNG", optimize=True)
    record(dst, "crop", xref=xref, crop=(left, top, right, bottom), note=note)
    return dst


def crop_logical_band(xref, x_range, y_range, rel_dest, note="", pad=24, bg_thresh=246):
    """Crop a slice of the panorama and auto-trim it to content (+padding) on the white bg.

    x_range = (x0, x1), y_range = (y0, y1) in source pixels.
    """
    im = Image.open(src(xref)).convert("RGB")
    bx0, bx1 = x_range
    by0, by1 = y_range
    band = im.crop((bx0, by0, bx1, by1))
    # content = pixel whose minimum channel is below bg_thresh
    import numpy as np

    arr = np.asarray(band)
    mask = arr.min(axis=2) < bg_thresh
    ys, xs = np.where(mask)
    if len(xs) == 0:
        raise SystemExit(f"empty band {rel_dest}")
    tx0 = max(0, int(xs.min()) - pad)
    tx1 = min(band.width, int(xs.max()) + 1 + pad)
    ty0 = max(0, int(ys.min()) - pad)
    ty1 = min(band.height, int(ys.max()) + 1 + pad)
    out = band.crop((tx0, ty0, tx1, ty1))
    dst = REF / rel_dest
    _clean_parent(dst)
    out.save(dst, "PNG", optimize=True)
    abs_box = (bx0 + tx0, by0 + ty0, bx0 + tx1, by0 + ty1)
    record(dst, "crop", xref=xref, crop=abs_box, note=note)
    return dst


# --------------------------------------------------------------------------------------
# Contact sheets & evidence
# --------------------------------------------------------------------------------------
def font(size: int):
    for f in FONT_CANDIDATES:
        if f.exists():
            try:
                return ImageFont.truetype(str(f), size)
            except Exception:
                pass
    return ImageFont.load_default()


def contact_sheet(items, out_rel: str, cols: int, cell_w: int, cell_h: int, title: str,
                  bg=(11, 24, 38), fg=(232, 238, 244), accent=(203, 166, 106),
                  thumbs_cover=False):
    """items = [(label, Path)]; thumbnail-fit inside cell, label underneath."""
    rows = (len(items) + cols - 1) // cols
    pad, gap, lab_h, head_h = 18, 14, 34, 62
    W = pad * 2 + cols * cell_w + (cols - 1) * gap
    H = head_h + pad + rows * (cell_h + lab_h) + (rows - 1) * gap + pad
    sheet = Image.new("RGB", (W, H), bg)
    d = ImageDraw.Draw(sheet)
    d.text((pad, 16), title, font=font(26), fill=accent)
    f_lab = font(15)
    for i, (label, path) in enumerate(items):
        r, c = divmod(i, cols)
        x = pad + c * (cell_w + gap)
        y = head_h + pad + r * (cell_h + lab_h + gap)
        im = Image.open(path).convert("RGB")
        tw, th = im.size
        scale = min(cell_w / tw, cell_h / th)
        nw, nh = max(1, int(round(tw * scale))), max(1, int(round(th * scale)))
        th_im = im.resize((nw, nh), Image.LANCZOS)
        # subtle frame + center
        d.rectangle([x - 1, y - 1, x + cell_w, y + cell_h], outline=(38, 66, 94))
        sheet.paste(th_im, (x + (cell_w - nw) // 2, y + (cell_h - nh) // 2))
        d.text((x + 2, y + cell_h + 8), label, font=f_lab, fill=fg)
    dst = REF / out_rel
    _clean_parent(dst)
    sheet.save(dst, "PNG", optimize=True)
    record(dst, "contact-sheet", note=title)
    return dst


def overlay_boxes(xref: int, boxes, out_rel: str, title: str, colors=None):
    """Draw crop boxes on a faded copy of the source board as a QA screenshot."""
    im = Image.open(src(xref)).convert("RGB")
    sheet = im.copy()
    d = ImageDraw.Draw(sheet)
    f = font(17)
    colors = colors or [(255, 106, 77), (255, 196, 61), (90, 220, 140), (115, 190, 255)]
    for i, (label, box) in enumerate(boxes):
        col = colors[i % len(colors)]
        d.rectangle(box, outline=col, width=3)
        ty = max(2, box[1] - 22)
        tw = d.textlength(label, font=f)
        d.rectangle([box[0], ty, box[0] + tw + 8, ty + 21], fill=(8, 16, 26))
        d.text((box[0] + 4, ty + 1), label, font=f, fill=col)
    dst = REF / out_rel
    _clean_parent(dst)
    sheet.save(dst, "PNG", optimize=True)
    record(dst, "crop-overlay", xref=xref, note=title)
    return dst


# --------------------------------------------------------------------------------------
# Panel definitions
# --------------------------------------------------------------------------------------
# xref-007  revised 12-panel journey storyboard (1672 x 941). Crop boxes are INSIDE the
# thin gold/rules border of each panel and exclude captions, badges and the scroll rail.
# (left, top, right, bottom) with right/bottom exclusive.
XREF007_PANELS = [
    ("panel-01-reveal", "01 - The Reveal", (22, 148, 433, 311), "phase-01-arrival"),
    ("panel-02-signature-design", "02 - Signature Design", (443, 148, 834, 311), "phase-01-arrival / phase-02-date-optics"),
    ("panel-03-the-date", "03 - The Date", (845, 148, 1232, 311), "phase-02-date-optics"),
    ("panel-04-the-bezel", "04 - The Bezel", (1237, 148, 1654, 311), "phase-04-bezel-engineering-transition"),
    ("panel-05-the-crown", "05 - The Crown", (22, 389, 430, 535), "phase-03-crown-time-setting"),
    ("panel-06-legibility", "06 - Legibility", (442, 389, 831, 535), "phase-07-chromalight-light-to-darkness"),
    ("panel-07-the-movement", "07 - The Movement", (837, 389, 1164, 535), "phase-06-rear-architecture-reassembly"),
    ("panel-08-exploded-view", "08 - Exploded View", (1186, 389, 1654, 535), "phase-05-anatomy-front-explosion"),
    ("panel-09-reassembly", "09 - Reassembly", (22, 611, 425, 760), "phase-06-rear-architecture-reassembly"),
    ("panel-10-the-dive", "10 - The Dive", (437, 611, 829, 760), "phase-09-moment-of-impact"),
    ("panel-11-underwater", "11 - Underwater", (840, 611, 1226, 760), "phase-10-depth-performance"),
    ("panel-12-the-submariner", "12 - The Submariner", (1238, 611, 1653, 760), "phase-11-final-signature"),
]

# xref-008  6-panel closing storyboard (1774 x 887). Edge-to-edge 3 x 2 grid with thin
# gutters at x~591-595 and x~1181-1186 and a dark divider at y~439-444.
XREF008_PANELS = [
    ("panel-01-explorer-view-white", "01 - Explorer View (White)", (2, 1, 590, 439), "phase-05-anatomy-front-explosion / phase-06-rear-architecture-reassembly"),
    ("panel-02-reassembly", "02 - Reassembly", (597, 1, 1180, 439), "phase-06-rear-architecture-reassembly"),
    ("panel-03-lume-reveal", "03 - Lume Reveal", (1187, 1, 1773, 439), "phase-07-chromalight-light-to-darkness"),
    ("panel-04-water-entry", "04 - Water Entry", (2, 445, 590, 887), "phase-08-before-the-dive-dry-air (pose only) / phase-09-moment-of-impact"),
    ("panel-05-depth-and-performance", "05 - Depth & Performance", (597, 445, 1180, 887), "phase-10-depth-performance"),
    ("panel-06-final-reveal", "06 - Final Reveal", (1187, 445, 1773, 887), "phase-11-final-signature"),
]


def build_storyboards():
    # ---------------- revised 12-panel board (xref-007) ----------------
    copy_ref(7, "storyboard/revised/xref-007-revised-journey-storyboard-12-panel-source.png",
             "Full revised 12-panel journey board (composite, untouched).")
    items = []
    boxes = []
    for slug, label, box, phase in XREF007_PANELS:
        p = crop_ref(7, box, f"storyboard/revised/{slug}.png",
                     f"Clean panel crop of xref-007 - {label} - assigned to {phase}")
        items.append((label, p))
        boxes.append((label.split(" - ")[0], box))
    contact_sheet(items, "storyboard/revised/_contact-sheet.png", cols=4,
                  cell_w=380, cell_h=200,
                  title="REVISED JOURNEY STORYBOARD (xref-007) - 12 clean panel crops")
    overlay_boxes(7, boxes, "verification/crop-overlay-xref-007-revised-12-panel.png",
                  "xref-007 crop boxes (inset from panel rules, captions excluded)")

    # ---------------- closing 6-panel board (xref-008) ----------------
    copy_ref(8, "storyboard/closing/xref-008-closing-storyboard-6-panel-source.png",
             "Full closing storyboard (composite, untouched).")
    items = []
    boxes = []
    for slug, label, box, phase in XREF008_PANELS:
        p = crop_ref(8, box, f"storyboard/closing/{slug}.png",
                     f"Clean panel crop of xref-008 - {label} - assigned to {phase}")
        items.append((label, p))
        boxes.append((label.split(" - ")[0], box))
    contact_sheet(items, "storyboard/closing/_contact-sheet.png", cols=3,
                  cell_w=420, cell_h=300,
                  title="CLOSING STORYBOARD (xref-008) - 6 clean panel crops (3 x 2)")
    overlay_boxes(8, boxes, "verification/crop-overlay-xref-008-closing-6-panel.png",
                  "xref-008 crop boxes (clean 3 x 2 split, titles inside panels retained)")

    # ---------------- earlier 9-panel sheet (xref-051) : archive only ----------------
    copy_ref(51, "storyboard/earlier/xref-051-earlier-9-panel-keyframes-sheet-SUPERSEDED.png",
             "Earlier 9-panel 'keyframes' sheet. SUPERSEDED by the revised journey + closing boards; archive use only.")


def build_keyframes():
    # hero target on the cover / white-studio lighting target
    copy_ref(4, "keyframes/p01-opening-hero-target.png",
             "Cover hero / white studio target (PDF page 1). Same bytes as environments/lighting-targets copy.")
    copy_ref(4, "environments/lighting-targets/xref-004-white-studio-hero-light-target.png",
             "PDF page 14 white-studio lighting target. CONTAINS watch + title; not a clean background plate.")
    # phase reference plates (PDF pages 3-13)
    phase_plates = [
        (11, "keyframes/p03-phase-01-arrival.png", "PDF p3 | phase-01-arrival | 0-10% | xref-011"),
        (13, "keyframes/p04-phase-02-date-optics.png", "PDF p4 | phase-02-date-optics | 10-18% | xref-013"),
        (15, "keyframes/p05-phase-03-crown-time-setting.png", "PDF p5 | phase-03-crown-time-setting | 18-30% | xref-015"),
        (17, "keyframes/p06-phase-04-bezel-engineering-transition.png", "PDF p6 | phase-04-bezel-engineering-transition | 30-36% | xref-017"),
        (19, "keyframes/p07-phase-05-anatomy-front-explosion.png", "PDF p7 | phase-05-anatomy-front-explosion | 36-49% | xref-019"),
        (21, "keyframes/p08-phase-06-rear-architecture-reassembly.png", "PDF p8 | phase-06-rear-architecture-reassembly | 49-59% | xref-021 technical poster"),
        (23, "keyframes/p09-phase-07-chromalight-light-to-darkness.jpeg", "PDF p9 | phase-07-chromalight-light-to-darkness | 59-72% | xref-023 (slightly larger copy in environments/lighting-targets)"),
        (25, "keyframes/p10-phase-08-before-the-dive-dry-air.png", "PDF p10 | phase-08-before-the-dive-dry-air | 72-80% | xref-025"),
        (27, "keyframes/p11-phase-09-moment-of-impact.png", "PDF p11 | phase-09-moment-of-impact | 80-87% | xref-027"),
        (29, "keyframes/p12-phase-10-depth-performance.png", "PDF p12 | phase-10-depth-performance | 87-95% | xref-029"),
        (31, "keyframes/p13-phase-11-final-signature.png", "PDF p13 | phase-11-final-signature | 95-100% | xref-031"),
    ]
    for xref, dest, note in phase_plates:
        copy_ref(xref, dest, note)
    # lume lighting target (same bytes as keyframes/p09 jpeg)
    copy_ref(23, "environments/lighting-targets/xref-023-black-lume-light-target.jpeg",
             "PDF p14 black/lume lighting target (also PDF p9 phase plate). Cropped from closing board panel 03; contains storyboard title + watch. Not a clean plate.")
    # clean caustics plate (no watch)
    copy_ref(33, "environments/plates/xref-033-ocean-caustics-clean.png",
             "PDF p14 ocean-caustics reference plate. Only watch-free supplied environment plate; still a lighting/mood target, not a texture to paste.")
    # archive / alternate keyframes
    copy_ref(41, "keyframes/alternate/xref-041-full-watch-ice-blue-portrait.png",
             "PDF p17 'Original watch photo' (generated concept) - full watch + complete bracelet, ice-blue background.")
    copy_ref(46, "keyframes/alternate/xref-046-underwater-loop-splash-portrait.png",
             "PDF p17 dive study - watch with bracelet looped, surface splash + bubbles. Use only after water entry.")
    copy_ref(48, "keyframes/alternate/xref-048-face-on-floating-water-caustics-portrait.png",
             "PDF p18 earlier ocean study - face-on full watch on bright caustic water; water contact. Use only after water entry.")
    copy_ref(49, "keyframes/alternate/xref-049-face-on-water-ripples-caustics-portrait.png",
             "PDF p18 earlier ocean study - face-on full watch on caustic/rippling water. Use only after water entry.")
    copy_ref(50, "keyframes/alternate/xref-050-shallow-underwater-wide.png",
             "PDF p18 earlier ocean/impact study - shallow underwater wide with surface at top; bracelet touches/exits frame. Use only after water entry.")
    # build keyframe contact sheet
    items = [
        ("p01 hero target (xref-004)", REF / "keyframes/p01-opening-hero-target.png"),
        ("p03 / phase-01 arrival (xref-011)", REF / "keyframes/p03-phase-01-arrival.png"),
        ("p04 / phase-02 date-optics (xref-013)", REF / "keyframes/p04-phase-02-date-optics.png"),
        ("p05 / phase-03 crown (xref-015)", REF / "keyframes/p05-phase-03-crown-time-setting.png"),
        ("p06 / phase-04 bezel (xref-017)", REF / "keyframes/p06-phase-04-bezel-engineering-transition.png"),
        ("p07 / phase-05 front explosion (xref-019)", REF / "keyframes/p07-phase-05-anatomy-front-explosion.png"),
        ("p08 / phase-06 rear architecture poster (xref-021)", REF / "keyframes/p08-phase-06-rear-architecture-reassembly.png"),
        ("p09 / phase-07 chromalight (xref-023)", REF / "keyframes/p09-phase-07-chromalight-light-to-darkness.jpeg"),
        ("p10 / phase-08 dry pre-dive (xref-025)", REF / "keyframes/p10-phase-08-before-the-dive-dry-air.png"),
        ("p11 / phase-09 impact (xref-027)", REF / "keyframes/p11-phase-09-moment-of-impact.png"),
        ("p12 / phase-10 depth (xref-029)", REF / "keyframes/p12-phase-10-depth-performance.png"),
        ("p13 / phase-11 final signature (xref-031)", REF / "keyframes/p13-phase-11-final-signature.png"),
    ]
    contact_sheet(items, "keyframes/_contact-sheet-phase-plates.png", cols=4,
                  cell_w=380, cell_h=300,
                  title="PHASE REFERENCE PLATES - PDF pages 1 & 3-13 (keyed by PDF page + phase)")
    # NOTE: the combined archive/alternate contact sheet is built in build_alt_contact_sheet()
    # after build_mechanical() has copied the macro references.


def build_alt_contact_sheet():
    alt = [
        ("xref-041 p17 full watch / ice blue", REF / "keyframes/alternate/xref-041-full-watch-ice-blue-portrait.png"),
        ("xref-046 p17 underwater loop / splash", REF / "keyframes/alternate/xref-046-underwater-loop-splash-portrait.png"),
        ("xref-048 p18 face-on floating / caustics", REF / "keyframes/alternate/xref-048-face-on-floating-water-caustics-portrait.png"),
        ("xref-049 p18 face-on ripples / caustics", REF / "keyframes/alternate/xref-049-face-on-water-ripples-caustics-portrait.png"),
        ("xref-050 p18 shallow underwater wide", REF / "keyframes/alternate/xref-050-shallow-underwater-wide.png"),
        ("xref-044 p17 dial macro / ice blue", REF / "mechanical-details/macro/xref-044-dial-macro-ice-blue.png"),
        ("xref-045 p17 date+cyclops macro / water caustics", REF / "mechanical-details/macro/xref-045-date-cyclops-macro-water-caustics.png"),
    ]
    contact_sheet(alt, "keyframes/alternate/_contact-sheet-alternate-studies.png", cols=4,
                  cell_w=300, cell_h=320,
                  title="ARCHIVE / ALTERNATE STUDIES (PDF pages 17-18) - only after water entry unless noted")


def build_mechanical():
    # ---------------- white engineering panorama (xref-042) ----------------
    eng = "mechanical-details/engineering"
    copy_ref(42, f"{eng}/xref-042-white-engineering-panorama-source.png",
             "PDF p17 white engineering exploded panorama (composite, untouched).")
    # 1) clean 3-band split at measured empty valleys: x~466-471 (bezel|dial), x~1462-1487
    #    (movement|case), right end 2172. Auto-trim each band to content + 24 px.
    crop_logical_band(42, (0, 729), (0, 724), f"{eng}/panorama-panel-01-optics-dial.png",
                      "Clean split band 1: crystal + gasket rings + blue ceramic bezel insert/carrier + hands + dial + retaining ring. Cut in the empty valley x=464-469 before date disc.", pad=24)
    crop_logical_band(42, (728, 1488), (0, 724), f"{eng}/panorama-panel-02-calendar-movement.png",
                      "Clean split band 2: date disc, calendar mechanism, gear train, balance, barrel, mainplate, bridges and Perpetual rotor. Cut in the empty valleys x~725-730 and x~1462-1487.", pad=24)
    crop_logical_band(42, (1432, 2172), (0, 724), f"{eng}/panorama-panel-03-case-bracelet-caseback-crown.png",
                      "Split band 3: case middle with end-links/bracelet stubs, complete caseback gasket C-ring, caseback, stem, seals, tube and crown. Starts at x=1432 (56 px overlap with band 2) so the gasket C-ring is not clipped; a narrow rim of the movement bridge from band 2 is visible at the left edge as context. Runs to right edge; end-links touch top/bottom edges by design.", pad=24)
    # 2) detail crops (overlapping views, padded)
    crop_logical_band(42, (0, 500), (0, 724), f"{eng}/panorama-detail-01-crystal-bezel.png",
                      "Detail: sapphire crystal, gasket rings, Cerachrom insert and gold-toothed carrier.", pad=22)
    crop_logical_band(42, (468, 870), (0, 724), f"{eng}/panorama-detail-02-dial-hands-date-disc.png",
                      "Detail: applied markers/dial, hands, retaining ring, date disc numbered 1-31.", pad=22)
    crop_logical_band(42, (960, 1240), (0, 724), f"{eng}/panorama-detail-03-escapement-gear-train.png",
                      "Detail: balance wheel, gold gear train, barrel and mainplate.", pad=22)
    crop_logical_band(42, (1190, 1500), (0, 724), f"{eng}/panorama-detail-04-rotor-and-bridges.png",
                      "Detail: Perpetual rotor with gold coronet, bridges and jewelled mainplate.", pad=22)
    crop_logical_band(42, (1770, 2172), (0, 724), f"{eng}/panorama-detail-05-caseback-crown-seals.png",
                      "Detail: caseback, caseback gasket ring, stem, seals, tube and fluted crown.", pad=22)
    overlay_boxes(42, [("1 optics/dial", (0, 0, 729, 724)), ("2 calendar/movement", (728, 0, 1488, 724)),
                       ("3 case/sealing/crown (overlap 1432-1488)", (1432, 0, 2172, 724))],
                  "verification/crop-overlay-xref-042-panorama-bands.png",
                  "xref-042 panorama split: band 1 clean at x=728; band 2 ends x=1488 with gasket-tip context; band 3 starts x=1432 (56 px overlap) so the gasket C-ring stays intact")

    # ---------------- technical overview poster (xref-021) ----------------
    copy_ref(21, f"{eng}/xref-021-technical-overview-poster-source.png",
             "PDF p8 / p17 technical overview poster, full 1199x1312 (composite, untouched).")
    panel_defs = [
        ("poster-panel-01-assembled-watch.png", (24, 22, 300, 572),
         "Poster left column top: complete assembled watch (front-on) + 'Complete Watch (Assembled)' caption."),
        ("poster-panel-02-oyster-bracelet-full-length.png", (84, 570, 236, 1040),
         "Poster left column middle: Oyster bracelet shown full length + caption."),
        ("poster-panel-03-technical-overview-calibre-3235.png", (6, 1042, 298, 1298),
         "Poster left column bottom: Technical Overview (Caliber 3235) fact card."),
        ("poster-panel-04-exploded-stack-labelled.png", (296, 16, 804, 1298),
         "Poster centre: labelled vertical exploded stack (22 callouts) from sapphire crystal to caseback."),
        ("poster-panel-05-cards-exterior-dial-calendar.png", (802, 16, 1192, 501),
         "Poster right column cards 1-3: Exterior & Crystal, Dial & Hands, Calendar System."),
        ("poster-panel-06-cards-timekeeping-geartrain.png", (802, 500, 1192, 802),
         "Poster right column cards 4-5: Timekeeping (Escapement), Gear Train & Winding."),
        ("poster-panel-07-cards-movement-plates-case-bracelet.png", (802, 802, 1192, 1284),
         "Poster right column cards 6-8: Movement Plates (Cal. 3235), Case & Sealing, Bracelet (Oyster)."),
    ]
    for slug, box, note in panel_defs:
        crop_ref(21, box, f"{eng}/{slug}", "Clean poster split: " + note)
    cards = [
        ("poster-card-01-exterior-and-crystal.png", (804, 16, 1190, 184), "Card 1 - Exterior & Crystal (sapphire crystal, Ceramic Bezel Insert, Rotating Bezel, Crystal Gasket)."),
        ("poster-card-02-dial-and-hands.png", (804, 184, 1190, 342), "Card 2 - Dial & Hands (Dial blue sunburst; Hour Hand Mercedes; Minute Hand Baton; Seconds Hand Lollipop)."),
        ("poster-card-03-calendar-system.png", (804, 342, 1190, 501), "Card 3 - Calendar System (Date Disc 1-31; Date Mechanism Quickset; Date Bridge)."),
        ("poster-card-04-timekeeping-escapement.png", (804, 501, 1190, 652), "Card 4 - Timekeeping (Escapement): Balance Wheel & Hairspring, Pallet Fork, Escape Wheel, Balance Bridge."),
        ("poster-card-05-gear-train-and-winding.png", (804, 652, 1190, 803), "Card 5 - Gear Train & Winding: Mainspring Barrel, Gear Train, Automatic Rotor, Reversing Gears."),
        ("poster-card-06-movement-plates-cal-3235.png", (804, 803, 1190, 954), "Card 6 - Movement Plates (Cal. 3235): Main Plate, Automatic Module Plate, Calendar Plate, Bridge (with jewels)."),
        ("poster-card-07-case-and-sealing.png", (804, 954, 1190, 1122), "Card 7 - Case & Sealing: Case Middle, Caseback, Caseback Gasket, Crown (poster labels this 'Twinklock' - see spec research: it should be Triplock)."),
        ("poster-card-08-bracelet-oyster.png", (804, 1122, 1190, 1284), "Card 8 - Bracelet (Oyster): Oyster Bracelet full length, End Link, Clasp (folding Oysterlock), Link (steel & gold)."),
    ]
    for slug, box, note in cards:
        crop_ref(21, box, f"{eng}/{slug}", note)
    # contact sheet: clean split panels of the poster
    poster_items = []
    for slug, box, note in panel_defs:
        poster_items.append((slug.replace("poster-", "").replace(".png", ""), REF / eng / slug))
    contact_sheet(poster_items, f"{eng}/_contact-sheet-poster-panels.png", cols=4,
                  cell_w=330, cell_h=380,
                  title="TECHNICAL OVERVIEW POSTER (xref-021) - clean split panels")
    # contact sheet: all 12 panorama crops
    pano_items = [
        ("full source (xref-042)", REF / eng / "xref-042-white-engineering-panorama-source.png"),
        ("band 01 optics/dial", REF / eng / "panorama-panel-01-optics-dial.png"),
        ("band 02 calendar/movement", REF / eng / "panorama-panel-02-calendar-movement.png"),
        ("band 03 case/sealing/crown", REF / eng / "panorama-panel-03-case-bracelet-caseback-crown.png"),
        ("detail 01 crystal/bezel", REF / eng / "panorama-detail-01-crystal-bezel.png"),
        ("detail 02 dial/hands/date disc", REF / eng / "panorama-detail-02-dial-hands-date-disc.png"),
        ("detail 03 escapement/gear train", REF / eng / "panorama-detail-03-escapement-gear-train.png"),
        ("detail 04 rotor/bridges", REF / eng / "panorama-detail-04-rotor-and-bridges.png"),
        ("detail 05 caseback/crown/seals", REF / eng / "panorama-detail-05-caseback-crown-seals.png"),
    ]
    contact_sheet(pano_items, f"{eng}/_contact-sheet-panorama-panels.png", cols=3,
                  cell_w=470, cell_h=250,
                  title="WHITE ENGINEERING PANORAMA (xref-042) - split bands + detail crops")
    # cards contact sheet
    card_items = [(slug.replace("poster-card-", "card ").replace(".png", ""), REF / eng / slug) for slug, _, _ in cards]
    contact_sheet(card_items, f"{eng}/_contact-sheet-poster-cards.png", cols=4,
                  cell_w=300, cell_h=190,
                  title="POSTER DETAIL CARDS (xref-021) - 8 individual cards")
    overlay_boxes(21, [(f"P{i+1}", b) for i, (_, b, _) in enumerate(panel_defs)] +
                  [(f"C{i+1}", b) for i, (_, b, _) in enumerate(cards)],
                  "verification/crop-overlay-xref-021-poster-panels.png",
                  "xref-021 poster split: left column panels 1-3, centre stack panel 4, 8 right-hand cards")

    # ---------------- superseded + macro references ----------------
    copy_ref(43, "mechanical-details/archive-superseded/xref-043-dark-navy-exploded-front-SUPERSEDED.png",
             "PDF p17 dark navy exploded-front concept. SUPERSEDED by the white engineering direction; archive use only.")
    copy_ref(44, "mechanical-details/macro/xref-044-dial-macro-ice-blue.png",
             "PDF p17 macro study: front-on dial + Cyclops + date 28 on ice blue. Dial print is the cleanest in the supplied set.")
    copy_ref(45, "mechanical-details/macro/xref-045-date-cyclops-macro-water-caustics.png",
             "PDF p17 macro study: date/Cyclops + dial macro with water caustics. Use only after water entry / as optics-macro mood.")


def build_environment_readme():
    text = """# environments/ - environment + lighting targets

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
"""
    p = REF / "environments" / "README.md"
    _clean_parent(p)
    p.write_text(text, encoding="utf-8")


def build_readme():
    text = """# references/ - reference archive for PROJECT SUBMARINER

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
"""
    p = REF / "README.md"
    p.write_text(text, encoding="utf-8")


def build_verification_sheets():
    # all 18 rendered pages contact sheet
    items = [(f"PDF page {i:02d}", RENDERED / f"page-{i:02d}.png") for i in range(1, 19)]
    contact_sheet(items, "verification/pages-contact-sheet-18-pages.png", cols=3,
                  cell_w=520, cell_h=368,
                  title="ALL 18 PDF PAGES - rendered at 150 dpi (1755 x 1240) from the source PDF")
    # all 25 extracted images contact sheet (by xref)
    thumbs = []
    for xref in sorted(XREF):
        p = src(xref)
        w, h = XREF[xref]["width"], XREF[xref]["height"]
        thumbs.append((f"xref-{xref:03d}  {w}x{h}  {XREF[xref]['ext']}", p))
    contact_sheet(thumbs, "verification/extracted-images-contact-sheet-25-unique.png", cols=5,
                  cell_w=280, cell_h=190,
                  title="25 UNIQUE EMBEDDED IMAGES extracted from the PDF (originals in extracted-images/)")


def build_page_texts():
    """Split references/pdf/full-text.txt into per-page extracts under references/pdf/pages/."""
    full = (REF / "pdf" / "full-text.txt").read_text(encoding="utf-8")
    parts = re.split(r"\n===== PAGE (\d+) =====\n", full)
    outdir = REF / "pdf" / "pages"
    outdir.mkdir(parents=True, exist_ok=True)
    count = 0
    for i in range(1, len(parts), 2):
        num = int(parts[i])
        body = parts[i + 1].strip("\n") + "\n"
        (outdir / f"page-{num:02d}.txt").write_text(body, encoding="utf-8")
        count += 1
    if count != 18:
        raise SystemExit(f"expected 18 page text sections, got {count}")
    print(f"wrote {count} per-page text extracts to references/pdf/pages/")


def write_crop_map():
    data = {
        "project": "PROJECT SUBMARINER - Submariner Date 126613LB scroll experience",
        "description": "Index of files produced by scripts/organize_references.py. Originals in references/extracted-images/ were not modified.",
        "sourcePdf": "Submariner_Animation_Production_Brief.pdf",
        "originals": {str(k): v for k, v in sorted(ORIGINALS.items())},
        "generatedCount": len(MANIFEST),
        "generated": MANIFEST,
    }
    p = REF / "_crop-map.json"
    p.write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")


def check():
    ok = True
    orig = snapshot_originals()
    print(f"originals: {len(orig)} extracted images present")
    cm = json.loads((REF / "_crop-map.json").read_text(encoding="utf-8"))
    missing = 0
    stale = 0
    for e in cm["generated"]:
        p = ROOT / e["path"]
        if not p.exists():
            missing += 1
            print("MISSING", e["path"])
            continue
        if e.get("kind") == "copy":
            if sha256(p) != e["sourceSha256"]:
                stale += 1
                print("COPY MISMATCH", e["path"])
        if e.get("kind") in ("crop", "contact-sheet", "crop-overlay"):
            if p.stat().st_size == 0:
                stale += 1
                print("EMPTY", e["path"])
    for xref, v in orig.items():
        if sha256(SRC / v["file"]) != v["sha256"]:
            ok = False
            print("ORIGINAL CHANGED", v["file"])
    print(f"generated files in crop map: {len(cm['generated'])} | missing={missing} stale={stale}")
    if missing or stale:
        ok = False
    print("CHECK", "OK" if ok else "FAILED")
    return 0 if ok else 1


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--check", action="store_true", help="verify outputs against references/_crop-map.json")
    args = ap.parse_args()
    if args.check:
        sys.exit(check())
    global ORIGINALS
    ORIGINALS = snapshot_originals()
    before = {xref: (SRC / m["file"]).stat().st_mtime_ns for xref, m in XREF.items()}

    # remove only the generated subfolders this script owns (safe, all inside references/)
    for sub in ["storyboard/revised", "storyboard/closing", "storyboard/earlier", "keyframes/alternate",
                "mechanical-details/engineering", "mechanical-details/macro",
                "mechanical-details/archive-superseded", "environments/plates",
                "environments/lighting-targets", "verification"]:
        d = REF / sub
        if d.is_dir():
            for child in d.iterdir():
                if child.is_file():
                    child.unlink()

    build_storyboards()
    build_keyframes()
    build_mechanical()
    build_alt_contact_sheet()
    build_verification_sheets()
    build_environment_readme()
    build_readme()
    build_page_texts()
    write_crop_map()

    # originals must be byte-identical
    after = snapshot_originals()
    for xref in XREF:
        assert before[xref] == (SRC / XREF[xref]["file"]).stat().st_mtime_ns, f"original touched: {xref}"
        assert after[xref]["sha256"] == ORIGINALS[xref]["sha256"], f"original changed: {xref}"
    print(f"OK - {len(MANIFEST)} generated files indexed in references/_crop-map.json; 25 originals untouched.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
