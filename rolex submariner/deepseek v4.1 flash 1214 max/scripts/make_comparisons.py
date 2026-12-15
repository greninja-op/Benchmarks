"""Compose side-by-side reference-vs-render comparison plates.

For each chapter, the supplied PDF reference plate is placed beside the final
captured frame, labelled, and written to qa/reference-comparisons/ as WebP.

Usage: python scripts/make_comparisons.py
"""
from __future__ import annotations

import json
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
REF = ROOT / "references" / "keyframes"
SHOTS = ROOT / "qa" / "screenshots" / "desktop"
OUT = ROOT / "qa" / "reference-comparisons"
OUT.mkdir(parents=True, exist_ok=True)

PAIRS = [
    ("01-arrival", "p03-phase-01-arrival.png", "phase-01-arrival-p0060-hero.webp", "Chapter 1 · Arrival"),
    ("02-date-optics", "p04-phase-02-date-optics.png", "phase-02-date-p0140-date-29.webp", "Chapter 2 · Date & optics"),
    ("03-crown", "p05-phase-03-crown-time-setting.png", "phase-03-crown-p0260-time-setting.webp", "Chapter 3 · Crown & setting"),
    ("04-bezel", "p06-phase-04-bezel-engineering-transition.png", "phase-04-bezel-p0320-bezel-macro.webp", "Chapter 4 · Cerachrom bezel"),
    ("05-front-explosion", "p07-phase-05-anatomy-front-explosion.png", "phase-05-front-explosion-p0460-explosion.webp", "Chapter 5 · Front anatomy"),
    ("06-rear-architecture", "p08-phase-06-rear-architecture-reassembly.png", "phase-06-rear-reassembly-p0520-rear.webp", "Chapter 6 · Rear architecture"),
    ("07-chromalight", "p09-phase-07-chromalight-light-to-darkness.jpeg", "phase-07-chromalight-p0670-lume.webp", "Chapter 7 · Chromalight"),
    ("08-pre-dive", "p10-phase-08-before-the-dive-dry-air.png", "phase-08-pre-dive-p0800-dry.webp", "Chapter 8 · Pre-dive"),
    ("09-impact", "p11-phase-09-moment-of-impact.png", "phase-09-impact-p0840-partial.webp", "Chapter 9 · Impact"),
    ("10-depth", "p12-phase-10-depth-performance.png", "phase-10-depth-p0900-depth.webp", "Chapter 10 · Depth"),
    ("11-finale", "p13-phase-11-final-signature.png", "phase-11-finale-p1000-final.webp", "Chapter 11 · Finale"),
]

PANEL_H = 760
GAP = 18
HEADER = 64
BG = (18, 22, 28)
INK = (232, 230, 224)
MUTED = (150, 156, 164)
GOLD = (198, 160, 92)


def font(size: int, bold: bool = False) -> ImageFont.FreeTypeFont:
    candidates = [
        "C:/Windows/Fonts/georgia.ttf" if not bold else "C:/Windows/Fonts/georgiab.ttf",
        "C:/Windows/Fonts/times.ttf",
        "C:/Windows/Fonts/segoeui.ttf",
    ]
    for candidate in candidates:
        try:
            return ImageFont.truetype(candidate, size)
        except OSError:
            continue
    return ImageFont.load_default()


def fit(image: Image.Image, height: int) -> Image.Image:
    ratio = height / image.height
    return image.resize((max(1, round(image.width * ratio)), height), Image.LANCZOS)


def main() -> None:
    manifest = []
    for slug, ref_name, shot_name, title in PAIRS:
        ref_path = REF / ref_name
        shot_path = SHOTS / shot_name
        if not ref_path.exists() or not shot_path.exists():
            print(f"skip {slug}: missing {ref_path.name if not ref_path.exists() else shot_path.name}")
            continue
        ref = fit(Image.open(ref_path).convert("RGB"), PANEL_H)
        shot = fit(Image.open(shot_path).convert("RGB"), PANEL_H)
        width = ref.width + shot.width + GAP * 3
        height = PANEL_H + HEADER + GAP * 2
        canvas = Image.new("RGB", (width, height), BG)
        draw = ImageDraw.Draw(canvas)
        draw.text((GAP, 16), title, font=font(26, bold=True), fill=INK)
        draw.text((GAP, 44), "supplied brief plate", font=font(15), fill=MUTED)
        draw.text((GAP * 2 + ref.width, 44), "rendered frame", font=font(15), fill=GOLD)
        canvas.paste(ref, (GAP, HEADER + GAP))
        canvas.paste(shot, (GAP * 2 + ref.width, HEADER + GAP))
        out = OUT / f"compare-{slug}.webp"
        canvas.save(out, "WEBP", quality=84, method=6)
        manifest.append({"slug": slug, "title": title, "reference": ref_name, "render": shot_name, "file": out.name, "width": width, "height": height})
        print(f"wrote {out.name} ({width}x{height})")

    (OUT / "comparisons.json").write_text(json.dumps({"plates": manifest}, indent=2) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
