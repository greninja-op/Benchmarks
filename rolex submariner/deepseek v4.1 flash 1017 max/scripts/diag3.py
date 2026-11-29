from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
    b = pw.chromium.launch(headless=True, args=["--use-angle=swiftshader","--enable-unsafe-swiftshader"])
    pg = b.new_page(viewport={"width":1280,"height":720})
    errs=[]
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.goto("http://localhost:5173/", wait_until="load", timeout=60000)
    pg.wait_for_timeout(12000)
    print("api ready:", pg.evaluate("() => window.__SUBMARINER__?.ready()"))
    print("state:", pg.evaluate("() => { const s = window.__SUBMARINER__?.state(); return s ? {p:s.p, ready:s.ready, phase:s.phase, fps:s.performance.fps} : null; }"))
    print("scroll track height:", pg.evaluate("() => document.getElementById('scroll-track')?.style.height"))
    print("body scrollHeight:", pg.evaluate("() => document.documentElement.scrollHeight"))
    print("fonts:", pg.evaluate("() => document.fonts.status"))
    print("canvas:", pg.evaluate("() => { const c = document.querySelector('canvas'); return c ? [c.width, c.height] : null }"))
    print("pageerrors:", errs[:5])
    b.close()
