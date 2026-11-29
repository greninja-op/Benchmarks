import sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
REF_KF = ROOT / "references" / "keyframes"
DESK = ROOT / "qa" / "screenshots" / "desktop"
OUT = ROOT / "qa" / "reference-comparisons"
OUT.mkdir(parents=True, exist_ok=True)

rev = sys.argv[1] if len(sys.argv) > 1 else "v001"

PAIRS = [
    ("phase-01-hero", REF_KF / "phase-01-hero-title-target.png", DESK / f"phase-01-hero-p006-{rev}.png", "Phase 01 — Arrival in the Studio (p=6%)"),
    ("phase-02-date", REF_KF / "phase-02-date-cyclops.png", DESK / f"phase-02-date28-p0125-{rev}.png", "Phase 02 — Date & Sapphire Optics (p=12.5%)"),
    ("phase-03-crown", REF_KF / "phase-03-crown-setting.png", DESK / f"phase-03-crown-p0255-{rev}.png", "Phase 03 — Crown & Time Setting (p=25.5%)"),
    ("phase-04-bezel", REF_KF / "phase-04-bezel-macro.png", DESK / f"phase-04-bezel-p0320-{rev}.png", "Phase 04 — Ceramic Bezel Macro (p=32%)"),
    ("phase-05-front-explosion", REF_KF / "phase-05-front-explosion.png", DESK / f"phase-05-explode-front-p0460-{rev}.png", "Phase 05 — Front Exploded View (p=46%)"),
    ("phase-06-rear-explosion", REF_KF / "phase-06-rear-anatomy-poster.png", DESK / f"phase-06-explode-rear-p0520-{rev}.png", "Phase 06 — Rear Architecture (p=52%)"),
    ("phase-07-chromalight", REF_KF / "phase-07-chromalight-crop.jpeg", DESK / f"phase-07-chromalight-p0680-{rev}.png", "Phase 07 — Chromalight Illumination (p=68%)"),
    ("phase-08-predive", REF_KF / "phase-08-pre-dive-angle-guide.png", DESK / f"phase-08-predive-dry-p0795-{rev}.png", "Phase 08 — Dry Pre-Dive Preparation (p=79.5%)"),
    ("phase-09-impact", REF_KF / "phase-09-water-impact.png", DESK / f"phase-09-impact-p0842-{rev}.png", "Phase 09 — Moment of Water Impact (p=84.2%)"),
    ("phase-10-depth", REF_KF / "phase-10-underwater-depth.png", DESK / f"phase-10-depth-p0915-{rev}.png", "Phase 10 — Underwater Depth 300m (p=91.5%)"),
    ("phase-11-finale", REF_KF / "phase-11-final-signature.png", DESK / f"phase-11-finale-p1000-{rev}.png", "Phase 11 — Final Submariner Reveal (p=100%)"),
]

TARGET_H = 540
TARGET_W = 960
HEADER_H = 44

def fit_panel(img: Image.Image, w: int, h: int) -> Image.Image:
    canvas = Image.new("RGB", (w, h), (16, 24, 32))
    copy = img.convert("RGB")
    copy.thumbnail((w, h), Image.Resampling.LANCZOS)
    ox = (w - copy.width) // 2
    oy = (h - copy.height) // 2
    canvas.paste(copy, (ox, oy))
    return canvas

made = 0
for name, ref_path, render_path, title in PAIRS:
    if not ref_path.exists() or not render_path.exists():
        print(f"Skipping {name}: missing {ref_path.exists()} / {render_path.exists()}")
        continue
    ref_im = fit_panel(Image.open(ref_path), TARGET_W, TARGET_H)
    ren_im = fit_panel(Image.open(render_path), TARGET_W, TARGET_H)
    sheet = Image.new("RGB", (TARGET_W * 2 + 12, TARGET_H + HEADER_H), (10, 20, 30))
    sheet.paste(ref_im, (0, HEADER_H))
    sheet.paste(ren_im, (TARGET_W + 12, HEADER_H))
    draw = ImageDraw.Draw(sheet)
    draw.text((16, 14), f"PDF REFERENCE  |  {title}", fill=(203, 166, 106))
    draw.text((TARGET_W + 28, 14), f"LIVE 3D RENDER ({rev})  |  {title}", fill=(244, 245, 242))
    out_file = OUT / f"compare-{name}-{rev}.png"
    sheet.save(out_file)
    made += 1

print(f"Generated {made} side-by-side comparison sheets for revision '{rev}'.")
