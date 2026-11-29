import json
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
    b = pw.chromium.launch(headless=True, args=["--use-angle=swiftshader","--enable-unsafe-swiftshader","--disable-gpu-sandbox"])
    pg = b.new_page(viewport={"width":1280,"height":720})
    pg.set_default_timeout(180000)
    pg.goto("http://localhost:4173/", wait_until="load", timeout=120000)
    pg.wait_for_function("() => window.__SUBMARINER__ && window.__SUBMARINER__.ready()", timeout=180000)
    print("entrance at ready:", pg.evaluate("() => window.__SUBMARINER__.state().entrance"))
    pg.wait_for_timeout(3000)
    print("entrance +3s:", pg.evaluate("() => window.__SUBMARINER__.state().entrance"))
    pg.evaluate("() => window.__SUBMARINER__.freeze(true)")
    pg.evaluate("(p) => window.__SUBMARINER__.seek(p)", 0.06)
    pg.wait_for_timeout(1500)
    m = pg.evaluate("() => window.__SUBMARINER__.transformManifest()")
    root = [x for x in m if x["id"]=="watchRoot"]
    print("watchRoot:", json.dumps(root)[:400])
    st = pg.evaluate("() => window.__SUBMARINER__.state()")
    print("state entrance:", st["entrance"], "camera pos:", st["camera"]["position"])
    pg.screenshot(path="qa/screenshots/desktop/hero-check.png", timeout=180000)
    b.close()
