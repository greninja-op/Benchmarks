"""Baseline screenshot / diagnostics harness for the Submariner experience.

Usage:
  python scripts/shot.py --progress 0 0.06 0.12 --out qa/screenshots/desktop
"""
from __future__ import annotations

import argparse
import json
import sys
import time
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
DEFAULT_URL = "http://localhost:4173/?qa=1"


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--url", default=DEFAULT_URL)
    ap.add_argument("--progress", nargs="*", type=float, default=[0.0, 0.06, 0.14, 0.26, 0.32, 0.46, 0.52, 0.67, 0.77, 0.84, 0.9, 1.0])
    ap.add_argument("--out", default="qa/screenshots/desktop")
    ap.add_argument("--width", type=int, default=1920)
    ap.add_argument("--height", type=int, default=1080)
    ap.add_argument("--prefix", default="shot")
    ap.add_argument("--freeze-time", type=float, default=18.4)
    ap.add_argument("--settle", type=float, default=0.9)
    ap.add_argument("--mobile", action="store_true")
    ap.add_argument("--verbose", action="store_true")
    ap.add_argument("--quality", default="cinematic", choices=["cinematic", "balanced", "safe"])
    args = ap.parse_args()

    out_dir = ROOT / args.out
    out_dir.mkdir(parents=True, exist_ok=True)
    errors: list[str] = []
    logs: list[str] = []

    with sync_playwright() as pw:
        browser = pw.chromium.launch(
            headless=True,
            args=[
                "--use-angle=swiftshader",
                "--enable-unsafe-swiftshader",
                "--disable-gpu-sandbox",
                "--hide-scrollbars",
            ],
        )
        context = browser.new_context(
            viewport={"width": args.width, "height": args.height},
            device_scale_factor=1,
        )
        page = context.new_page()
        page.set_default_timeout(180_000)
        page.on("console", lambda m: (logs.append(f"{m.type}: {m.text}"), errors.append(m.text) if m.type == "error" else None))
        page.on("pageerror", lambda e: errors.append(f"pageerror: {e}"))
        page.goto(args.url, wait_until="load", timeout=60000)

        # wait for the renderer + fonts
        page.wait_for_function("() => window.__SUBMARINER__ && window.__SUBMARINER__.ready()", timeout=120000)
        page.evaluate("(q) => { window.__SUBMARINER__.setQuality(q); window.__SUBMARINER__.freeze(true); }", args.quality)
        page.wait_for_timeout(600)

        meta = []
        for p in args.progress:
            page.evaluate("(p) => window.__SUBMARINER__.seek(p)", p)
            page.wait_for_timeout(int(args.settle * 1000))
            state = page.evaluate("() => window.__SUBMARINER__.state()")
            name = f"{args.prefix}-p{int(round(p * 1000)):04d}.png"
            page.screenshot(path=str(out_dir / name), timeout=180000)
            meta.append({"p": p, "file": str((out_dir / name).relative_to(ROOT)), "state": state})
            print(f"captured p={p:.3f} -> {name}  fps={state['performance']['fps'] if state else '?'}")

        info = page.evaluate("() => window.__SUBMARINER__.rendererInfo()")
        page.evaluate("() => window.__SUBMARINER__.captureMetadata()")
        manifest = {"url": args.url, "viewport": [args.width, args.height], "captures": meta, "renderer": info, "errors": errors}
        (out_dir / f"{args.prefix}-manifest.json").write_text(json.dumps(manifest, indent=2), encoding="utf-8")
        if args.verbose:
            for m in logs[-60:]:
                print("LOG:", m)
        if errors:
            print("CONSOLE ERRORS:", file=sys.stderr)
            for e in errors[:30]:
                print("  " + e, file=sys.stderr)
        browser.close()
    print(f"done: {len(meta)} shots -> {out_dir}")
    return 0 if not errors else 2


if __name__ == "__main__":
    raise SystemExit(main())

