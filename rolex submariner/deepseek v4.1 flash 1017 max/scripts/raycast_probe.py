import json
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
    b = pw.chromium.launch(headless=True, args=["--use-angle=swiftshader","--enable-unsafe-swiftshader","--disable-gpu-sandbox"])
    pg = b.new_page(viewport={"width":1600,"height":900})
    pg.set_default_timeout(180000)
    pg.goto("http://localhost:5173/", wait_until="load", timeout=120000)
    pg.wait_for_function("() => window.__SUBMARINER__ && window.__SUBMARINER__.ready()", timeout=180000)
    pg.evaluate("() => window.__SUBMARINER__.freeze(true)")
    pg.evaluate("(p) => window.__SUBMARINER__.seek(p)", 0.32)
    pg.wait_for_timeout(2500)
    # scan a vertical strip of points where the black wire runs (screen coords in px / 1600x900)
    for (px,py) in [(500,300),(600,360),(700,380),(800,400),(900,430),(1000,450),(950,470),(700,440)]:
        nx = px/1600*2-1; ny = -(py/900*2-1)
        hits = pg.evaluate("([x,y]) => window.__SUBMARINER__.raycast(x,y)", [nx,ny])
        print(px,py, json.dumps(hits)[:300])
    b.close()
