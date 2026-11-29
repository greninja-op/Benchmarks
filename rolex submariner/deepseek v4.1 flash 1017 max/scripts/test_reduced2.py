from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
    b = pw.chromium.launch(headless=True, args=["--use-angle=swiftshader","--enable-unsafe-swiftshader","--disable-gpu-sandbox"])
    ctx = b.new_context(viewport={"width":1024,"height":768}, reduced_motion="reduce")
    pg = ctx.new_page()
    errs=[]
    pg.on("pageerror", lambda e: errs.append(str(e)))
    msgs=[]
    pg.on("console", lambda m: msgs.append(f"{m.type}: {m.text}"))
    pg.set_default_timeout(90000)
    pg.goto("http://localhost:4173/?qa=1", wait_until="load", timeout=90000)
    pg.wait_for_timeout(12000)
    print("api:", pg.evaluate("() => !!window.__SUBMARINER__"))
    print("ready:", pg.evaluate("() => window.__SUBMARINER__?.ready()"))
    print("errors:", errs[:3])
    print("logs tail:", msgs[-8:])
    print("reduced class:", pg.evaluate("() => document.documentElement.className"))
    print("track:", pg.evaluate("() => document.getElementById('scroll-track')?.style.height"))
    print("reduced nav count:", pg.evaluate("() => document.querySelectorAll('.reduced-nav-button').length"))
    print("loader hidden:", pg.evaluate("() => document.querySelector('.loader-veil')?.className"))
    b.close()
