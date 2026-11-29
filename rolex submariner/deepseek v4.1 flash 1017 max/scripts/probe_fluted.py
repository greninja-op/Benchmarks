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
    pg.wait_for_timeout(1800)
    for name,(px,py) in {"fluted":(564,332),"fluted2":(575,345),"centre":(640,400)}.items():
        nx=px/1280*2-1; ny=-(py/720*2-1)
        hits=pg.evaluate("([x,y]) => window.__SUBMARINER__.raycast(x,y)", [nx,ny])
        print(name, json.dumps(hits[:3])[:500])
    b.close()
