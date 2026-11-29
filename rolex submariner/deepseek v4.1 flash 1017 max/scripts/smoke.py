from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
    b = pw.chromium.launch(headless=True, args=["--use-angle=swiftshader","--enable-unsafe-swiftshader","--disable-gpu-sandbox"])
    pg = b.new_page(viewport={"width":1280,"height":720})
    pg.set_default_timeout(180000)
    pg.goto("http://localhost:4173/?qa=1", wait_until="load", timeout=120000)
    pg.wait_for_function("() => window.__SUBMARINER__ && window.__SUBMARINER__.ready()", timeout=180000)
    print("qa api ready:", pg.evaluate("() => window.__SUBMARINER__.ready()"))
    pg.evaluate("() => window.__SUBMARINER__.seek(0.67)")
    pg.wait_for_timeout(1200)
    st=pg.evaluate("() => window.__SUBMARINER__.state()")
    print("phase", st["phase"], "fps", st["performance"]["fps"])
    b.close()
