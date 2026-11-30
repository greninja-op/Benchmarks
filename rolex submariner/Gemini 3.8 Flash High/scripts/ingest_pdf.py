import os
import fitz # PyMuPDF
import json
from PIL import Image
import io

pdf_path = r"Submariner_Animation_Production_Brief.pdf"

dirs = [
    r"references\pdf",
    r"references\rendered-pages",
    r"references\extracted-images",
    r"references\storyboard",
    r"references\keyframes",
    r"references\environments",
    r"references\mechanical-details",
    r"qa\reference-comparisons",
    r"qa\screenshots\desktop",
    r"qa\screenshots\tablet",
    r"qa\screenshots\mobile",
    r"qa\intermediate-frames",
    r"qa\motion-recordings",
    r"qa\regression-baselines",
    r"qa\performance",
    r"qa\reports"
]

for d in dirs:
    os.makedirs(d, exist_ok=True)

doc = fitz.open(pdf_path)
print(f"Total pages: {len(doc)}")

pages_text = {}
image_manifest = []

# Copy PDF to references/pdf if not already there
import shutil
shutil.copyfile(pdf_path, os.path.join(r"references\pdf", os.path.basename(pdf_path)))

for i, page in enumerate(doc):
    page_num = i + 1
    text = page.get_text()
    pages_text[page_num] = text
    
    # Save text
    with open(rf"references\rendered-pages\page_{page_num:02d}.txt", "w", encoding="utf-8") as f:
        f.write(text)
        
    # Render page to high-res PNG (matrix 2.0x for crisp detail)
    zoom = 2.0
    mat = fitz.Matrix(zoom, zoom)
    pix = page.get_pixmap(matrix=mat, alpha=False)
    page_img_path = rf"references\rendered-pages\page_{page_num:02d}.png"
    pix.save(page_img_path)
    print(f"Rendered page {page_num} -> {page_img_path} ({pix.width}x{pix.height})")
    
    # Extract embedded images
    image_list = page.get_images(full=True)
    print(f"Page {page_num} has {len(image_list)} embedded images")
    for img_idx, img_info in enumerate(image_list):
        xref = img_info[0]
        base_img = doc.extract_image(xref)
        image_bytes = base_img["image"]
        image_ext = base_img["ext"]
        img_name = f"page_{page_num:02d}_img_{img_idx:02d}.{image_ext}"
        img_out_path = os.path.join(r"references\extracted-images", img_name)
        with open(img_out_path, "wb") as f_img:
            f_img.write(image_bytes)
        image_manifest.append({
            "page": page_num,
            "imageIndex": img_idx,
            "xref": xref,
            "filename": img_name,
            "width": base_img.get("width"),
            "height": base_img.get("height"),
            "format": image_ext
        })

with open(r"references\extracted-images-manifest.json", "w", encoding="utf-8") as f:
    json.dump(image_manifest, f, indent=2)

print("Ingestion complete!")
