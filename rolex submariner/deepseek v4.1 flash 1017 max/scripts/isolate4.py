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
    ids = pg.evaluate("() => window.__SUBMARINER__.listComponents()")
    mov = [i for i in ids if i in ["movement","mainplate","calendar","barrel","gear-train","escapement","balance","bridges","rotor","spacer"]]
    for i in mov:
        pg.evaluate("(id) => window.__SUBMARINER__.setComponentVisible(id, false)", i)
    pg.wait_for_timeout(900)
    pg.screenshot(path=str(OUT / "iso4-hide-movement-children.png"), timeout=180000)
    print("captured movement children hidden")
    pg.evaluate("(id) => window.__SUBMARINER__.setComponentVisible(id, false)", "caseback")
    pg.wait_for_timeout(900)
    pg.screenshot(path=str(OUT / "iso4-hide-movement-children-caseback.png"), timeout=180000)
    print("captured caseback hidden too")
    b.close()
