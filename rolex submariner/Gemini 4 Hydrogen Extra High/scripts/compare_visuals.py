import json
import os
from PIL import Image, ImageDraw, ImageFont


COMPARISONS = [
    ("phase-01-hero", "references/keyframes/phase-01-arrival-hero.png", "qa/screenshots/desktop/phase-01-arrival-p006.png", "Phase 01 · Arrival (6%) vs PDF Page 3"),
    ("phase-02-date", "references/keyframes/phase-02-date-cyclops.png", "qa/screenshots/desktop/phase-02-date-p014.png", "Phase 02 · Date Optics (14%) vs PDF Page 4"),
    ("phase-03-crown", "references/keyframes/phase-03-crown-setting.png", "qa/screenshots/desktop/phase-03-crown-p026.png", "Phase 03 · Crown Setting (26%) vs PDF Page 5"),
    ("phase-04-bezel", "references/keyframes/phase-04-bezel-rotation.png", "qa/screenshots/desktop/phase-04-bezel-p032.png", "Phase 04 · Bezel (32%) vs PDF Page 6"),
    ("phase-05-explode", "references/keyframes/phase-05-front-exploded.png", "qa/screenshots/desktop/phase-05-explode-p046.png", "Phase 05 · Front Exploded (46%) vs PDF Page 7"),
    ("phase-06-rear", "references/mechanical-details/phase-06-anatomy-poster.png", "qa/screenshots/desktop/phase-06-rear-p052.png", "Phase 06 · Rear Architecture (52%) vs PDF Page 8"),
    ("phase-07-lume", "references/keyframes/phase-07-chromalight-lume.jpg", "qa/screenshots/desktop/phase-07-lume-p067.png", "Phase 07 · Chromalight (67%) vs PDF Page 9"),
    ("phase-08-predive", "references/keyframes/phase-08-pre-dive-orientation.png", "qa/screenshots/desktop/phase-08-predive-p080.png", "Phase 08 · Dry Pre-Dive (80%) vs PDF Page 10"),
    ("phase-09-impact", "references/keyframes/phase-09-water-impact.png", "qa/screenshots/desktop/phase-09-impact-p084.png", "Phase 09 · Water Impact (84%) vs PDF Page 11"),
    ("phase-10-depth", "references/keyframes/phase-10-depth-performance.png", "qa/screenshots/desktop/phase-10-depth-p090.png", "Phase 10 · Depth Rating (90%) vs PDF Page 12"),
    ("phase-11-finale", "references/keyframes/phase-11-final-signature.png", "qa/screenshots/desktop/phase-11-finale-p100.png", "Phase 11 · Final Signature (100%) vs PDF Page 13"),
]


def fit_contain(img: Image.Image, target_w: int, target_h: int, bg=(16, 24, 32)) -> Image.Image:
    canvas = Image.new("RGB", (target_w, target_h), bg)
    ratio = min(target_w / img.width, target_h / img.height)
    nw = max(1, int(img.width * ratio))
    nh = max(1, int(img.height * ratio))
    resized = img.resize((nw, nh), Image.Resampling.LANCZOS)
    canvas.paste(resized, ((target_w - nw) // 2, (target_h - nh) // 2))
    return canvas


def main():
    os.makedirs("qa/reference-comparisons", exist_ok=True)
    panel_w, panel_h = 880, 495
    header_h = 48
    pad = 20

    summary = []
    for cid, ref_path, ren_path, title in COMPARISONS:
        if not os.path.exists(ref_path) or not os.path.exists(ren_path):
            print(f"Skipping {cid}: missing {ref_path} or {ren_path}")
            continue
        ref_img = Image.open(ref_path).convert("RGB")
        ren_img = Image.open(ren_path).convert("RGB")

        left = fit_contain(ref_img, panel_w, panel_h)
        right = fit_contain(ren_img, panel_w, panel_h)

        board = Image.new("RGB", (panel_w * 2 + pad * 3, panel_h + header_h + pad * 2), (244, 246, 249))
        draw = ImageDraw.Draw(board)
        draw.text((pad, 14), f"{title}   |   LEFT: PDF Reference Target   |   RIGHT: Live WebGL2 Render", fill=(16, 40, 59))
        board.paste(left, (pad, header_h))
        board.paste(right, (pad * 2 + panel_w, header_h))

        out_file = f"qa/reference-comparisons/{cid}-comparison.png"
        board.save(out_file)
        summary.append({
            "id": cid,
            "title": title,
            "reference": ref_path,
            "render": ren_path,
            "comparisonImage": out_file,
        })

    # Also stitch a 3x4 motion contact sheet for water entry
    dive_frames = [f"qa/motion-recordings/dive-seq-{i:02d}.png" for i in range(12)]
    existing_dive = [p for p in dive_frames if os.path.exists(p)]
    if existing_dive:
        cols, rows = 4, 3
        cw, ch = 480, 270
        sheet = Image.new("RGB", (cols * cw, rows * ch), (10, 22, 34))
        for idx, p in enumerate(existing_dive):
            r = idx // cols
            c = idx % cols
            im = Image.open(p).convert("RGB").resize((cw, ch), Image.Resampling.LANCZOS)
            sheet.paste(im, (c * cw, r * ch))
        sheet.save("qa/motion-recordings/dive-contact-sheet.png")

    with open("qa/reports/comparisons-index.json", "w", encoding="utf-8") as f:
        json.dump(summary, f, indent=2)
    print(f"Generated {len(summary)} side-by-side comparison plates.")


if __name__ == "__main__":
    main()
