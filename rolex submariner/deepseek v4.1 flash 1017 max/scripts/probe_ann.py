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
    pg.wait_for_timeout(2000)
    info = pg.evaluate("""() => {
      const els = Array.from(document.querySelectorAll('.annotation, .annotation-layer, [class*=annotation], svg'));
      return els.slice(0,20).map(e => ({
        tag: e.tagName, cls: e.getAttribute('class'), opacity: getComputedStyle(e).opacity,
        display: getComputedStyle(e).display, visibility: getComputedStyle(e).visibility,
        rect: (()=>{const r=e.getBoundingClientRect(); return [r.x|0,r.y|0,r.width|0,r.height|0];})(),
        html: (e.outerHTML||'').slice(0,140)
      }));
    }""")
    print(json.dumps(info, indent=1)[:4000])
    b.close()
