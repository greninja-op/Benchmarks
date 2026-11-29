import json
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
    b = pw.chromium.launch(headless=True, args=["--use-angle=swiftshader","--enable-unsafe-swiftshader","--disable-gpu-sandbox"])
    pg = b.new_page(viewport={"width":1280,"height":720})
    pg.set_default_timeout(180000)
    pg.goto("http://localhost:4173/", wait_until="load", timeout=120000)
    pg.wait_for_function("() => window.__SUBMARINER__ && window.__SUBMARINER__.ready()", timeout=180000)
    pg.evaluate("() => window.__SUBMARINER__.freeze(true)")
    pg.evaluate("(p) => window.__SUBMARINER__.seek(p)", 0.06)
    pg.wait_for_timeout(2500)
    pg.screenshot(path="qa/screenshots/desktop/hero-probe.png", timeout=180000)
    pts = [(700,382),(650,400),(600,420),(550,440),(500,465),(460,485)]
    for px,py in pts:
        nx=px/1280*2-1; ny=-(py/720*2-1)
        hits=pg.evaluate("([x,y]) => window.__SUBMARINER__.raycast(x,y)", [nx,ny])
        filt=[h for h in hits if h["componentId"] not in ("dial-face","dial","hour-markers","bezel","crystal") and (h.get("parentComponentId") not in ("dial","bezel","crystal"))]
        print(px,py, json.dumps(filt[:3])[:280])
    b.close()
