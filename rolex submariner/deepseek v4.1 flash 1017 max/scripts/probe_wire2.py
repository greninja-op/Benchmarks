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
    # wire line approx: from (1000,350) to (330,660) in 1280x720
    import math
    for t in [0.1,0.25,0.4,0.55,0.7,0.85]:
        px = 1000 + (330-1000)*t; py = 350 + (660-350)*t
        nx = px/1280*2-1; ny = -(py/720*2-1)
        hits = pg.evaluate("[x,y]) => []" if False else "([x,y]) => window.__SUBMARINER__.raycast(x,y)", [nx,ny])
        print(round(t,2), int(px),int(py), json.dumps([{k:h.get(k) for k in ("materialName","distance","parentComponentId","componentId")} for h in hits[:4]])[:400])
    b.close()
