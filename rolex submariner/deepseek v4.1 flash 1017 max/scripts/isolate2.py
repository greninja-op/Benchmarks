from pathlib import Path
from playwright.sync_api import sync_playwright
OUT = Path("qa/intermediate-frames/component-isolation"); OUT.mkdir(parents=True, exist_ok=True)
with sync_playwright() as pw:
    b = pw.chromium.launch(headless=True, args=["--use-angle=swiftshader","--enable-unsafe-swiftshader","--disable-gpu-sandbox"])
    pg = b.new_page(viewport={"width":1280,"height":720})
    pg.set_default_timeout(180000)
    pg.goto("http://localhost:5173/", wait_until="load", timeout=120000)
    pg.wait_for_function("() => window.__SUBMARINER__ && window.__SUBMARINER__.ready()", timeout=180000)
    pg.evaluate("() => window.__SUBMARINER__.freeze(true)")
    pg.evaluate("(p) => window.__SUBMARINER__.seek(p)", 0.32)
    pg.wait_for_timeout(2500)
    for ids in (["water-system","water-surface","ripples","splash","bubbles"], ["caseback"], ["bracelet","bracelet-links","bracelet-endlinks","bracelet-links-06","bracelet-endlinks-06","clasp"]):
        for i in ids:
            pg.evaluate("(id) => window.__SUBMARINER__.setComponentVisible(id, false)", i)
        pg.wait_for_timeout(900)
        name = "hide-" + "-".join([x for x in ids[:1]]) + ".png"
        pg.screenshot(path=str(OUT / ("iso2-" + name)), timeout=180000)
        print("captured", name)
    b.close()
