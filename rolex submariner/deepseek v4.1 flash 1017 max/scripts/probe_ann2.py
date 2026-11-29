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
    pg.wait_for_timeout(1500)
    info = pg.evaluate("""() => {
      return Array.from(document.querySelectorAll('.ann-line')).map(p => {
        const cs = getComputedStyle(p);
        const ann = p.closest('.ann');
        const label = p.closest('.ann')?.querySelector('.ann-label');
        return { dash: cs.strokeDashoffset, stroke: cs.stroke, annClass: ann?.className, labelOpacity: label?getComputedStyle(label).opacity:null, labelDisplay: label?getComputedStyle(label).display:null };
      });
    }""")
    print(json.dumps(info, indent=1)[:3000])
    b.close()
