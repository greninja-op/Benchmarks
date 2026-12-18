import os
import sys
from PIL import Image, ImageDraw, ImageFont

ROOT = r"C:\Users\knava\Downloads\heliumrolex"
REF_KEY = os.path.join(ROOT, "references", "keyframes")
DESK_DIR = os.path.join(ROOT, "qa", "screenshots", "desktop")
OUT_DIR = os.path.join(ROOT, "qa", "reference-comparisons")
os.makedirs(OUT_DIR, exist_ok=True)

REV = sys.argv[1] if len(sys.argv) > 1 else "v001"

PAIRS = [
    ("phase-01-arrival", "phase-01-arrival-studio-p03.png", f"phase-01-arrival-p006-{REV}.png", "Phase 01 · Arrival (p=0.06)"),
    ("phase-02-date", "phase-02-date-cyclops-p04.png", f"phase-02-date-p012-{REV}.png", "Phase 02 · Date & Cyclops (p=0.12)"),
    ("phase-03-crown", "phase-03-crown-setting-p05.png", f"phase-03-crown-p023-{REV}.png", "Phase 03 · Crown Unscrewed (p=0.23)"),
    ("phase-04-bezel", "phase-04-bezel-macro-p06.png", f"phase-04-bezel-p032-{REV}.png", "Phase 04 · Bezel Macro (p=0.32)"),
    ("phase-05-explode", "phase-05-front-exploded-p07.png", f"phase-05-explode-p046-{REV}.png", "Phase 05 · Front Exploded (p=0.46)"),
    ("phase-06-rear", "phase-06-rear-schematic-p08.png", f"phase-06-rear-p052-{REV}.png", "Phase 06 · Rear Architecture (p=0.52)"),
    ("phase-07-lume", "phase-07-chromalight-crop-p09.jpeg", f"phase-07-lume-p067-{REV}.png", "Phase 07 · Chromalight Lume (p=0.67)"),
    ("phase-08-predive", "phase-08-predive-orientation-p10.png", f"phase-08-predive-p080-{REV}.png", "Phase 08 · Dry Pre-Dive (p=0.80)"),
    ("phase-09-impact", "phase-09-water-impact-p11.png", f"phase-09-impact-p084-{REV}.png", "Phase 09 · Water Impact (p=0.84)"),
    ("phase-10-depth", "phase-10-underwater-depth-p12.png", f"phase-10-depth-p090-{REV}.png", "Phase 10 · Depth & Rating (p=0.90)"),
    ("phase-11-finale", "phase-11-final-signature-p13.png", f"phase-11-finale-p100-{REV}.png", "Phase 11 · Final Signature (p=1.00)"),
]

def fit_box(img, w, h):
    img = img.convert("RGB")
    iw, ih = img.size
    scale = min(w / iw, h / ih)
    nw, nh = max(1, int(iw * scale)), max(1, int(ih * scale))
    resized = img.resize((nw, nh), Image.Resampling.LANCZOS)
    canvas = Image.new("RGB", (w, h), (22, 26, 32))
    canvas.paste(resized, ((w - nw) // 2, (h - nh) // 2))
    return canvas

def main():
    tw, th = 920, 518
    pad = 24
    header = 56
    W = tw * 2 + pad * 3
    H = th + header + pad * 2

    try:
        font = ImageFont.truetype("arial.ttf", 22)
        font_sm = ImageFont.truetype("arial.ttf", 16)
    except Exception:
        font = ImageFont.load_default()
        font_sm = font

    for slug, ref_name, ren_name, title in PAIRS:
        ref_path = os.path.join(REF_KEY, ref_name)
        ren_path = os.path.join(DESK_DIR, ren_name)
        if not (os.path.exists(ref_path) and os.path.exists(ren_path)):
            print(f"[SKIP] {slug}: missing {ref_name} or {ren_name}")
            continue
        sheet = Image.new("RGB", (W, H), (14, 18, 24))
        draw = ImageDraw.Draw(sheet)
        draw.text((pad, 16), f"{title}  [{REV}]", fill=(244, 245, 242), font=font)
        draw.text((pad, H - 22), "PDF REFERENCE TARGET", fill=(160, 175, 190), font=font_sm)
        draw.text((pad * 2 + tw, H - 22), "LIVE 3D WEBGL RENDER", fill=(203, 166, 106), font=font_sm)

        ref_img = fit_box(Image.open(ref_path), tw, th)
        ren_img = fit_box(Image.open(ren_path), tw, th)
        sheet.paste(ref_img, (pad, header))
        sheet.paste(ren_img, (pad * 2 + tw, header))

        out_path = os.path.join(OUT_DIR, f"compare-{slug}-{REV}.png")
        sheet.save(out_path)
        print(f"[CMP] {out_path}")

if __name__ == "__main__":
    main()
