import fitz
import os
import json
import shutil

PDF_PATH = r"C:\Users\knava\Downloads\heliumrolex\Submariner_Animation_Production_Brief.pdf"
REF_DIR = r"C:\Users\knava\Downloads\heliumrolex\references"

def main():
    subdirs = [
        "pdf",
        "rendered-pages",
        "extracted-images",
        "storyboard",
        "keyframes",
        "environments",
        "mechanical-details",
    ]
    for s in subdirs:
        os.makedirs(os.path.join(REF_DIR, s), exist_ok=True)

    dst_pdf = os.path.join(REF_DIR, "pdf", "Submariner_Animation_Production_Brief.pdf")
    if not os.path.exists(dst_pdf):
        try:
            os.link(PDF_PATH, dst_pdf)
        except Exception:
            shutil.copy2(PDF_PATH, dst_pdf)

    doc = fitz.open(PDF_PATH)
    print(f"Page count: {len(doc)}")
    print(f"Metadata: {doc.metadata}")

    inventory = {
        "pageCount": len(doc),
        "metadata": doc.metadata,
        "pages": [],
        "images": [],
    }

    seen_xrefs = {}
    full_text_parts = []

    for i, page in enumerate(doc):
        pnum = i + 1
        rect = page.rect
        text = page.get_text("text")
        full_text_parts.append(
            f"=== PAGE {pnum} ({rect.width:.1f} x {rect.height:.1f} pt) ===\n{text}"
        )
        with open(
            os.path.join(REF_DIR, "rendered-pages", f"page-{pnum:02d}.txt"),
            "w",
            encoding="utf-8",
        ) as f:
            f.write(text)

        scale = min(2.5, max(1.5, 1800.0 / max(rect.width, 1.0)))
        pix = page.get_pixmap(matrix=fitz.Matrix(scale, scale), alpha=False)
        out_img = os.path.join(REF_DIR, "rendered-pages", f"page-{pnum:02d}.png")
        pix.save(out_img)

        img_list = page.get_images(full=True)
        page_imgs = []
        for idx, img_info in enumerate(img_list):
            xref = img_info[0]
            bboxes = [
                [round(v, 2) for v in list(r)] for r in page.get_image_rects(xref)
            ]
            if xref in seen_xrefs:
                fname = seen_xrefs[xref]["filename"]
                if pnum not in seen_xrefs[xref]["pages"]:
                    seen_xrefs[xref]["pages"].append(pnum)
                page_imgs.append(
                    {
                        "xref": xref,
                        "filename": fname,
                        "bboxes": bboxes,
                        "reused": True,
                    }
                )
                continue
            base = doc.extract_image(xref)
            ext = base["ext"]
            w, h = base["width"], base["height"]
            fname = f"p{pnum:02d}_img{idx+1:02d}_xref{xref}_{w}x{h}.{ext}"
            out_path = os.path.join(REF_DIR, "extracted-images", fname)
            with open(out_path, "wb") as f:
                f.write(base["image"])
            rec = {
                "xref": xref,
                "filename": fname,
                "ext": ext,
                "width": w,
                "height": h,
                "bytes": len(base["image"]),
                "pages": [pnum],
                "bboxesOnFirstPage": bboxes,
            }
            seen_xrefs[xref] = rec
            inventory["images"].append(rec)
            page_imgs.append(
                {
                    "xref": xref,
                    "filename": fname,
                    "bboxes": bboxes,
                    "reused": False,
                }
            )

        inventory["pages"].append(
            {
                "page": pnum,
                "widthPt": round(rect.width, 2),
                "heightPt": round(rect.height, 2),
                "renderedFile": f"rendered-pages/page-{pnum:02d}.png",
                "renderedSize": [pix.width, pix.height],
                "textLength": len(text),
                "imageCount": len(img_list),
                "images": page_imgs,
            }
        )
        print(
            f"Page {pnum:02d}: {rect.width:.0f}x{rect.height:.0f}pt -> rendered {pix.width}x{pix.height}px, {len(text)} chars, {len(img_list)} imgs"
        )

    with open(os.path.join(REF_DIR, "full-text.txt"), "w", encoding="utf-8") as f:
        f.write("\n\n".join(full_text_parts))

    with open(os.path.join(REF_DIR, "pdf-inventory.json"), "w", encoding="utf-8") as f:
        json.dump(inventory, f, indent=2)

    print(f"Total unique extracted images: {len(inventory['images'])}")


if __name__ == "__main__":
    main()
