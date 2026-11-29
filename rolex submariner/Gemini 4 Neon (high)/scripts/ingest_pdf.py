import json
import os
import shutil
from pathlib import Path
import fitz  # PyMuPDF

ROOT = Path(__file__).resolve().parent.parent
PDF_PATH = ROOT / "Submariner_Animation_Production_Brief.pdf"
REF_DIR = ROOT / "references"

SUBDIRS = [
    REF_DIR / "pdf",
    REF_DIR / "rendered-pages",
    REF_DIR / "extracted-images",
    REF_DIR / "storyboard",
    REF_DIR / "keyframes",
    REF_DIR / "environments",
    REF_DIR / "mechanical-details",
    ROOT / "qa" / "reference-comparisons",
    ROOT / "qa" / "screenshots" / "desktop",
    ROOT / "qa" / "screenshots" / "tablet",
    ROOT / "qa" / "screenshots" / "mobile",
    ROOT / "qa" / "intermediate-frames",
    ROOT / "qa" / "motion-recordings",
    ROOT / "qa" / "regression-baselines",
    ROOT / "qa" / "performance",
    ROOT / "qa" / "reports",
]

for d in SUBDIRS:
    d.mkdir(parents=True, exist_ok=True)

pdf_copy = REF_DIR / "pdf" / PDF_PATH.name
if not pdf_copy.exists():
    shutil.copy2(PDF_PATH, pdf_copy)

doc = fitz.open(str(PDF_PATH))
print(f"Opened PDF with {len(doc)} pages.")

pages_data = []
seen_xrefs = {}
extracted_images = []

for page_idx in range(len(doc)):
    page_num = page_idx + 1
    page = doc[page_idx]

    # Render page at 180 DPI (good high-res for visual inspection without huge memory)
    mat = fitz.Matrix(2.0, 2.0)
    pix = page.get_pixmap(matrix=mat, alpha=False)
    page_img_name = f"page-{page_num:02d}.png"
    page_img_path = REF_DIR / "rendered-pages" / page_img_name
    pix.save(str(page_img_path))

    # Extract full text
    text = page.get_text("text")

    # Extract embedded images
    img_list = page.get_images(full=True)
    page_images = []
    for img_idx, img_info in enumerate(img_list):
        xref = img_info[0]
        if xref in seen_xrefs:
            img_rec = dict(seen_xrefs[xref])
            img_rec["reused_on_page"] = page_num
            page_images.append(img_rec)
            continue

        base_img = doc.extract_image(xref)
        img_bytes = base_img["image"]
        ext = base_img["ext"]
        w = base_img["width"]
        h = base_img["height"]
        fname = f"p{page_num:02d}-img{img_idx+1:02d}-xref{xref}.{ext}"
        out_path = REF_DIR / "extracted-images" / fname
        with open(out_path, "wb") as f:
            f.write(img_bytes)

        rec = {
            "id": f"p{page_num:02d}_img{img_idx+1:02d}",
            "xref": xref,
            "page": page_num,
            "filename": fname,
            "path": f"references/extracted-images/{fname}",
            "width": w,
            "height": h,
            "ext": ext,
            "bytes": len(img_bytes),
        }
        seen_xrefs[xref] = rec
        extracted_images.append(rec)
        page_images.append(rec)

    pages_data.append({
        "page": page_num,
        "renderedPage": f"references/rendered-pages/{page_img_name}",
        "width_pt": page.rect.width,
        "height_pt": page.rect.height,
        "text": text,
        "images": page_images,
    })

with open(REF_DIR / "extracted-text.json", "w", encoding="utf-8") as f:
    json.dump({"pageCount": len(doc), "pages": pages_data, "uniqueImages": extracted_images}, f, indent=2)

md_lines = [f"# Submariner Animation Production Brief — Extracted Text ({len(doc)} Pages)\n"]
for p in pages_data:
    md_lines.append(f"\n---\n## Page {p['page']} (`{p['renderedPage']}`)\n")
    md_lines.append(f"**Embedded images:** {len(p['images'])} -> " + ", ".join(f"{im['filename']} ({im['width']}x{im['height']})" for im in p['images']) + "\n")
    md_lines.append("\n" + p["text"].strip() + "\n")

with open(REF_DIR / "extracted-text.md", "w", encoding="utf-8") as f:
    f.write("\n".join(md_lines))

print(f"Done! Rendered {len(doc)} pages and extracted {len(extracted_images)} unique images.")
