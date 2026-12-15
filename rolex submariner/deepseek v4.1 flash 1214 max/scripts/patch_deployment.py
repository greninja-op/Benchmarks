"""Patch the benchmark Studio deployment data for the new submission.

Upserts the DeepSeek V4.1 Flash 1214 (Max) entry in benchmarks.json,
preview-index.json and catalog.json, and bumps the snapshot revision.

Usage:
  python scripts/patch_deployment.py --dir <data-dir> --revision SHA \
      --tree-sha SHA --preview-key KEY
"""
from __future__ import annotations

import argparse
import json
from pathlib import Path

ID = "rolex submariner/deepseek v4.1 flash 1214 max"
SLUG = "deepseek-v4-1-flash-1214-max"
MODEL = "DeepSeek V4.1 Flash 1214 (Max)"
ENCODED = "rolex%20submariner/deepseek%20v4.1%20flash%201214%20max"


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--dir", required=True)
    parser.add_argument("--revision", required=True)
    parser.add_argument("--tree-sha", required=True)
    parser.add_argument("--preview-key", required=True)
    args = parser.parse_args()
    root = Path(args.dir)
    revision = args.revision
    tree_sha = args.tree_sha
    preview_key = args.preview_key

    benchmarks_path = root / "benchmarks.json"
    benchmarks = json.loads(benchmarks_path.read_text(encoding="utf-8"))
    benchmarks["revision"] = revision
    entry = {
        "id": ID,
        "prompt": "rolex submariner",
        "model": MODEL,
        "provider": "deepseek",
        "source": f"https://github.com/greninja-op/Benchmarks/tree/{revision}/{ENCODED}",
        "screenshot": f"https://raw.githubusercontent.com/greninja-op/Benchmarks/{revision}/{ENCODED}/screenshots/hero.webp",
        "live": f"./rolex-submariner/{SLUG}/index.html",
        "staticPath": "dist/index.html",
        "hasBuild": True,
        "logo": "",
        "providerName": "",
        "inline": "",
        "full": f"./rolex-submariner/{SLUG}/index.html",
        "treeSha": tree_sha,
        "key": f"rolex-submariner-{SLUG}",
    }
    existing = [i for i, item in enumerate(benchmarks["entries"]) if item.get("id") == ID]
    if existing:
        benchmarks["entries"][existing[0]] = entry
    else:
        benchmarks["entries"].append(entry)
    benchmarks_path.write_text(json.dumps(benchmarks, indent=2) + "\n", encoding="utf-8")

    preview_path = root / "preview-index.json"
    preview = json.loads(preview_path.read_text(encoding="utf-8"))
    preview["revision"] = revision
    preview_entry = {
        "id": ID,
        "treeSha": tree_sha,
        "key": preview_key,
        "status": "ready",
        "path": f"rolex-submariner/{SLUG}/index.html",
        "screenshot": f"captures/{preview_key}.webp",
        "screenshotStatus": "available",
    }
    existing = [i for i, item in enumerate(preview["entries"]) if item.get("id") == ID]
    if existing:
        preview["entries"][existing[0]] = preview_entry
    else:
        preview["entries"].append(preview_entry)
    preview_path.write_text(json.dumps(preview, indent=2) + "\n", encoding="utf-8")

    catalog_path = root / "catalog.json"
    catalog = json.loads(catalog_path.read_text(encoding="utf-8"))
    for category in catalog:
        if category.get("slug") != "rolex-submariner":
            continue
        item = {
            "name": MODEL,
            "slug": SLUG,
            "url": f"/rolex-submariner/{SLUG}/",
            "status": "prebuilt-dist",
            "ok": True,
        }
        existing = [i for i, current in enumerate(category["items"]) if current.get("slug") == SLUG]
        if existing:
            category["items"][existing[0]] = item
        else:
            category["items"].append(item)
    catalog_path.write_text(json.dumps(catalog, indent=2) + "\n", encoding="utf-8")

    print(json.dumps({
        "revision": revision,
        "treeSha": tree_sha,
        "previewKey": preview_key,
        "benchmarks_entries": len(benchmarks["entries"]),
        "preview_entries": len(preview["entries"]),
        "catalog_items": sum(len(c["items"]) for c in catalog),
    }, indent=2))


if __name__ == "__main__":
    main()
