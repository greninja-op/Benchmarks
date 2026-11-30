import json
import os

with open(r"references/reference-manifest.json", encoding="utf-8") as f:
    m = json.load(f)

with open(r"references/all_pages_text.md", "w", encoding="utf-8") as out:
    for p in m["pages"]:
        out.write(f"\n\n# ==================== PAGE {p['pageNumber']} ====================\n\n")
        out.write(p["text"])

print("Dumped all pages text to references/all_pages_text.md")
