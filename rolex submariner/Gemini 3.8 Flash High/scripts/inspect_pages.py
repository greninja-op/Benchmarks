import json
import os

with open(r"references/reference-manifest.json", encoding="utf-8") as f:
    m = json.load(f)

for p in m["pages"]:
    pnum = p["pageNumber"]
    txt = p["text"].strip()
    first_lines = "\n".join(txt.splitlines()[:10])
    img_count = p["imageCount"]
    imgs = [img["name"] for img in p["extractedImages"]]
    print(f"==================== PAGE {pnum} (Images: {img_count}) ====================")
    print(first_lines)
    print(f"Extracted images: {imgs[:5]} (total {len(imgs)})")
