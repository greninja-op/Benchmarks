"""Ingest the Submariner production brief PDF.

- Reports page count / sizes
- Extracts per-page text to references/text/
- Renders each page at high resolution to references/rendered-pages/
- Extracts embedded images at native resolution to references/extracted-images/
- Emits references/ingest-report.json
"""
import json
import os
import sys
from pathlib import Path

import fitz  # PyMuPDF

ROOT = Path(r"C:\ARJUN\PROJECTS\watch")
PDF = ROOT / "references" / "pdf" / "Submariner_Animation_Production_Brief.pdf"
OUT_TEXT = ROOT / "references" / "text"
OUT_PAGES = ROOT / "references" / "rendered-pages"
OUT_IMAGES = ROOT / "references" / "extracted-images"

for d in (OUT_TEXT, OUT_PAGES, OUT_IMAGES):
    d.mkdir(parents=True, exist_ok=True)

doc = fitz.open(PDF)
report = {
    "source": str(PDF),
    "pageCount": doc.page_count,
    "metadata": doc.metadata,
    "pages": [],
}

all_text = []
for i, page in enumerate(doc):
    pno = i + 1
    text = page.get_text("text")
    all_text.append(f"\n\n===== PAGE {pno} =====\n{text}")
    (OUT_TEXT / f"page-{pno:02d}.txt").write_text(text, encoding="utf-8")

    rect = page.rect
    # Render at ~2.2x for legible inspection (target roughly 2000px wide)
    zoom = min(3.0, max(1.6, 2000.0 / max(rect.width, 1)))
    mat = fitz.Matrix(zoom, zoom)
    pix = page.get_pixmap(matrix=mat, alpha=False)
    page_png = OUT_PAGES / f"page-{pno:02d}.png"
    pix.save(page_png)

    images = []
    img_list = page.get_images(full=True)
    for img_index, img in enumerate(img_list):
        xref = img[0]
        try:
            info = doc.extract_image(xref)
        except Exception as e:  # noqa: BLE001
            images.append({"xref": xref, "error": str(e)})
            continue
        ext = info.get("ext", "bin")
        w, h = info.get("width", 0), info.get("height", 0)
        # only extract reasonably large embedded images
        if w * h < 200 * 200:
            continue
        name = f"p{pno:02d}-img{img_index:02d}-{w}x{h}.{ext}"
        out = OUT_IMAGES / name
        with open(out, "wb") as fh:
            fh.write(info["image"])
        images.append({
            "file": str(out.relative_to(ROOT)),
            "xref": xref,
            "width": w,
            "height": h,
            "bytes": len(info["image"]),
            "colorspace": info.get("colorspace"),
            "bpc": info.get("bpc"),
        })

    report["pages"].append({
        "page": pno,
        "widthPt": rect.width,
        "heightPt": rect.height,
        "textChars": len(text),
        "renderedPng": str(page_png.relative_to(ROOT)),
        "renderZoom": zoom,
        "embeddedImages": images,
    })
    print(f"page {pno}: {rect.width:.0f}x{rect.height:.0f}pt text={len(text)}c imgs={len(images)} -> {page_png.name}")

(OUT_TEXT / "all-pages.txt").write_text("".join(all_text), encoding="utf-8")
(ROOT / "references" / "ingest-report.json").write_text(json.dumps(report, indent=2), encoding="utf-8")
print(f"DONE pages={doc.page_count} totalEmbeddedImages={sum(len(p['embeddedImages']) for p in report['pages'])}")
