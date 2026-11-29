from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
    b = pw.chromium.launch(headless=True, args=["--use-angle=swiftshader","--enable-unsafe-swiftshader","--disable-gpu-sandbox"])
    pg = b.new_page(viewport={"width":1280,"height":720})
    pg.set_default_timeout(180000)
    pg.goto("http://localhost:5173/", wait_until="load", timeout=120000)
    pg.wait_for_function("() => window.__SUBMARINER__ && window.__SUBMARINER__.ready()", timeout=180000)
    pg.wait_for_timeout(3000)
    print("manifest len:", pg.evaluate("() => window.__SUBMARINER__.transformManifest().length"))
    print("components:", pg.evaluate("() => window.__SUBMARINER__.listComponents()"))
    print("state p:", pg.evaluate("() => window.__SUBMARINER__.state()?.p"))
    print("renderer:", pg.evaluate("() => window.__SUBMARINER__.rendererInfo()?.render"))
    b.close()
