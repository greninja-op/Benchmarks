"""Component isolation captures for visual diagnosis."""
import json
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "qa" / "intermediate-frames" / "component-isolation"
OUT.mkdir(parents=True, exist_ok=True)

with sync_playwright() as pw:
    browser = pw.chromium.launch(headless=True, args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--disable-gpu-sandbox"])
    page = browser.new_page(viewport={"width": 1600, "height": 900})
    page.set_default_timeout(180_000)
    page.goto("http://localhost:5173/", wait_until="load", timeout=120000)
    page.wait_for_function("() => window.__SUBMARINER__ && window.__SUBMARINER__.ready()", timeout=180000)
    page.evaluate("() => window.__SUBMARINER__.freeze(true)")
    page.evaluate("(p) => window.__SUBMARINER__.seek(p)", 0.32)
    page.wait_for_timeout(2500)
    comps = page.evaluate("() => window.__SUBMARINER__.listComponents()")
    print("components:", comps)
    page.screenshot(path=str(OUT / "iso-00-all.png"), timeout=180000)
    for comp in ["bracelet", "movement", "crown", "bezel", "dial", "crystal", "case", "caseback", "hands"]:
        page.evaluate("(id) => window.__SUBMARINER__.setComponentVisible(id, false)", comp)
        page.wait_for_timeout(900)
        page.screenshot(path=str(OUT / f"iso-hide-{comp}.png"), timeout=180000)
        print("captured hide", comp)
        page.evaluate("(id) => window.__SUBMARINER__.setComponentVisible(id, true)", comp)
        page.wait_for_timeout(400)
    browser.close()
print("done")
