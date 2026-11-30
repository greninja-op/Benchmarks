import os
import json
import pymupdf

pdf_path = r"C:\ARJUN\random\GEMINI FLASH 3.8\Submariner_Animation_Production_Brief.pdf"
base_ref_dir = r"C:\ARJUN\random\GEMINI FLASH 3.8\references"

dirs = [
    "pdf",
    "rendered-pages",
    "extracted-images",
    "storyboard",
    "keyframes",
    "environments",
    "mechanical-details",
]

for d in dirs:
    os.makedirs(os.path.join(base_ref_dir, d), exist_ok=True)

print("Opening PDF:", pdf_path)
doc = pymupdf.open(pdf_path)
page_count = len(doc)
print(f"Total pages: {page_count}")

pages_text = {}
manifest = {
    "title": "Submariner Animation Production Brief",
    "totalPages": page_count,
    "pages": []
}

for page_num in range(page_count):
    page = doc[page_num]
    text = page.get_text()
    pages_text[page_num + 1] = text
    
    # Save page text
    text_file_path = os.path.join(base_ref_dir, "rendered-pages", f"page_{page_num + 1:02d}.txt")
    with open(text_file_path, "w", encoding="utf-8") as f:
        f.write(text)
        
    # Render page to high-res image (300 DPI -> zoom = 300/72 = 4.1666, or 2.0 = 144 DPI)
    # Let's render at matrix 2.0 (approx 150 DPI) or 2.5 for crisp clarity without exploding file sizes
    mat = pymupdf.Matrix(2.0, 2.0)
    pix = page.get_pixmap(matrix=mat)
    img_path = os.path.join(base_ref_dir, "rendered-pages", f"page_{page_num + 1:02d}.png")
    pix.save(img_path)
    print(f"Rendered page {page_num + 1:02d} -> {img_path} ({pix.width}x{pix.height})")
    
    # Extract images from page
    img_list = page.get_images(full=True)
    extracted_imgs_for_page = []
    for img_idx, img_info in enumerate(img_list):
        xref = img_info[0]
        base_img = doc.extract_image(xref)
        img_bytes = base_img["image"]
        img_ext = base_img["ext"]
        img_name = f"page_{page_num + 1:02d}_img_{img_idx + 1:02d}_{xref}.{img_ext}"
        extracted_path = os.path.join(base_ref_dir, "extracted-images", img_name)
        with open(extracted_path, "wb") as f_img:
            f_img.write(img_bytes)
        extracted_imgs_for_page.append({
            "name": img_name,
            "path": extracted_path,
            "width": base_img.get("width"),
            "height": base_img.get("height"),
            "colorspace": base_img.get("colorspace"),
            "ext": img_ext
        })
        
    manifest["pages"].append({
        "pageNumber": page_num + 1,
        "text": text,
        "renderedPage": img_path,
        "imageCount": len(img_list),
        "extractedImages": extracted_imgs_for_page
    })

manifest_path = os.path.join(base_ref_dir, "reference-manifest.json")
with open(manifest_path, "w", encoding="utf-8") as f:
    json.dump(manifest, f, indent=2)

print("PDF extraction completed successfully. Manifest written to:", manifest_path)
