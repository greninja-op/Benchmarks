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
    comps = pg.evaluate("() => window.__SUBMARINER__.listComponents()")
    print("components", comps)
    allhide = ["watchRoot","case","caseback","movement","dial","bezel","crystal","crown","bracelet","water-system"]
    for i in allhide:
        pg.evaluate("(id) => window.__SUBMARINER__.setComponentVisible(id, false)", i)
    pg.wait_for_timeout(900)
    pg.screenshot(path=str(OUT / "iso3-allhidden.png"), timeout=180000)
    print("all hidden captured")
    # bring watch root back but hide one candidate at a time
    pg.evaluate("() => window.__SUBMARINER__.setComponentVisible('watchRoot', true)")
    # hide everything except case-ish: hide dial, movement, bracelet, water, crystal
    for i in ["dial","movement","bracelet","water-system","crystal"]:
        pg.evaluate("(id) => window.__SUBMARINER__.setComponentVisible(id, false)", i)
    pg.wait_for_timeout(900)
    pg.screenshot(path=str(OUT / "iso3-no-dial-mov-bra-water-crystal.png"), timeout=180000)
    print("second captured")
    b.close()
