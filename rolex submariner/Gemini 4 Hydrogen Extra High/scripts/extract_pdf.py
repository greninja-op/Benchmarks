import json
import os
import pymupdf

def main():
    os.makedirs("references/pdf", exist_ok=True)
    os.makedirs("references/rendered-pages", exist_ok=True)
    os.makedirs("references/extracted-images", exist_ok=True)
    os.makedirs("references/storyboard", exist_ok=True)
    os.makedirs("references/keyframes", exist_ok=True)
    os.makedirs("references/environments", exist_ok=True)
    os.makedirs("references/mechanical-details", exist_ok=True)

    doc = pymupdf.open("Submariner_Animation_Production_Brief.pdf")
    pages_data = []
    img_records = []

    for i, page in enumerate(doc):
        pnum = i + 1
        text = page.get_text("text")
        pages_data.append({"page": pnum, "text": text})

        # Render high-res page at 220 DPI
        pix = page.get_pixmap(dpi=220)
        pix.save(f"references/rendered-pages/page-{pnum:02d}.png")

        # Extract embedded images at native resolution
        imgs = page.get_images(full=True)
        for idx, img in enumerate(imgs):
            xref = img[0]
            smask = img[1]
            base = doc.extract_image(xref)
            ext = base["ext"]
            w, h = base["width"], base["height"]
            fname = f"page-{pnum:02d}_img-{idx+1:02d}_xref-{xref}_{w}x{h}.{ext}"
            out_path = os.path.join("references/extracted-images", fname)
            with open(out_path, "wb") as f:
                f.write(base["image"])

            rgba_name = None
            if smask:
                pix_base = pymupdf.Pixmap(doc, xref)
                pix_mask = pymupdf.Pixmap(doc, smask)
                if pix_base.n - pix_base.alpha != 3:
                    pix_base = pymupdf.Pixmap(pymupdf.csRGB, pix_base)
                pix_rgba = pymupdf.Pixmap(pix_base, pix_mask)
                rgba_name = f"page-{pnum:02d}_img-{idx+1:02d}_xref-{xref}_{w}x{h}_rgba.png"
                pix_rgba.save(os.path.join("references/extracted-images", rgba_name))

            img_records.append({
                "page": pnum,
                "index": idx + 1,
                "xref": xref,
                "smask": smask,
                "width": w,
                "height": h,
                "ext": ext,
                "file": fname,
                "rgba_file": rgba_name,
            })

    with open("references/pdf/extracted-text.json", "w", encoding="utf-8") as f:
        json.dump(pages_data, f, indent=2, ensure_ascii=False)

    with open("references/pdf/extracted-text.txt", "w", encoding="utf-8") as f:
        for p in pages_data:
            f.write(f"================ PAGE {p['page']:02d} ================\n")
            f.write(p["text"].strip() + "\n\n")

    with open("references/pdf/extracted-images-index.json", "w", encoding="utf-8") as f:
        json.dump(img_records, f, indent=2)

    print(f"Done: {len(pages_data)} pages rendered, {len(img_records)} images extracted.")

if __name__ == "__main__":
    main()
