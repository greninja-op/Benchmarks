import json
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
    b = pw.chromium.launch(headless=True, args=["--use-angle=swiftshader","--enable-unsafe-swiftshader","--disable-gpu-sandbox"])
    pg = b.new_page(viewport={"width":1280,"height":720})
    pg.set_default_timeout(180000)
    pg.goto("http://localhost:4173/", wait_until="load", timeout=120000)
    pg.wait_for_function("() => window.__SUBMARINER__ && window.__SUBMARINER__.ready()", timeout=180000)
    pg.evaluate("() => window.__SUBMARINER__.freeze(true)")
    for p in [0.46, 0.52]:
        pg.evaluate("(p) => window.__SUBMARINER__.seek(p)", p)
        pg.wait_for_timeout(1500)
        st = pg.evaluate("() => window.__SUBMARINER__.state()")
        m = pg.evaluate("() => window.__SUBMARINER__.transformManifest()")
        root = [x for x in m if x["id"]=="watchRoot"][0]
        print(p, "camera", [round(v,3) for v in st["camera"]["position"]], "target", [round(v,3) for v in st["camera"]["target"]], "watchRot", [round(v,1) for v in st["watch"]["rotation"]])
        print("   rootMatrix", [round(v,3) for v in root["matrixWorld"][:12]])
    b.close()
