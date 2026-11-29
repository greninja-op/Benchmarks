from pathlib import Path

p = Path(r"C:\ARJUN\PROJECTS\watch\scripts\package_and_push.py")
s = p.read_text(encoding="utf-8")
s = s.replace(
    '        for img in sorted(src.glob("*.png")):',
    '        pattern = "*v-final.png"\n        for img in sorted(src.glob(pattern)):',
)
s = s.replace(
    '    for img in sorted((qa_src / "reference-comparisons").glob("*.png")):\n        webp(img, qa_dst / "reference-comparisons" / (img.stem + ".webp"), max_width=1800, quality=82)',
    '    for img in sorted((qa_src / "reference-comparisons").glob("*.png")):\n        if not (img.name.startswith("compare-") or img.name.startswith("env-")):\n            continue\n        webp(img, qa_dst / "reference-comparisons" / (img.stem + ".webp"), max_width=1800, quality=82)',
)
s = s.replace(
    "    # ---- root landing README for the nested folder ----",
    '''    # rewrite evidence paths from local PNG to committed WebP
    kf = qa_dst / "keyframe-manifest.json"
    if kf.exists():
        data = json.loads(kf.read_text(encoding="utf-8"))
        for entry in data.get("entries", []):
            if isinstance(entry.get("capture"), str):
                entry["capture"] = entry["capture"].replace(".png", ".webp")
        kf.write_text(json.dumps(data, indent=2), encoding="utf-8")
    rm = ref / "reference-manifest.json"
    if rm.exists():
        data = json.loads(rm.read_text(encoding="utf-8"))
        txt = json.dumps(data).replace(".png", ".webp").replace(".jpeg", ".webp")
        rm.write_text(json.dumps(json.loads(txt), indent=2), encoding="utf-8")

    # ---- root landing README for the nested folder ----''',
)
p.write_text(s, encoding="utf-8")
print("package script patched")
