from pathlib import Path
from PIL import Image, ImageStat, ImageChops
from playwright.sync_api import sync_playwright
OUT=Path("qa/intermediate-frames/component-isolation"); OUT.mkdir(parents=True, exist_ok=True)
with sync_playwright() as pw:
    b = pw.chromium.launch(headless=True, args=["--use-angle=swiftshader","--enable-unsafe-swiftshader","--disable-gpu-sandbox"])
    pg = b.new_page(viewport={"width":1280,"height":720})
    pg.set_default_timeout(180000)
    pg.goto("http://localhost:4173/", wait_until="load", timeout=120000)
    pg.wait_for_function("() => window.__SUBMARINER__ && window.__SUBMARINER__.ready()", timeout=180000)
    pg.evaluate("() => window.__SUBMARINER__.freeze(true)")
    pg.evaluate("(p) => window.__SUBMARINER__.seek(p)", 0.06)
    pg.wait_for_timeout(1800)
    base = OUT/"wire2-base.png"; pg.screenshot(path=str(base), timeout=180000)
    base_im = Image.open(base).convert("RGB").crop((330,300,1050,700))
    tests = [("case",["case"]),("caseback",["caseback"]),("all-watch",["watchRoot"])]
    for name, ids in tests:
        for i in ids:
            pg.evaluate("(id) => window.__SUBMARINER__.setComponentVisible(id, false)", i)
        pg.wait_for_timeout(700)
        p = OUT/f"wire2-hide-{name}.png"; pg.screenshot(path=str(p), timeout=180000)
        im = Image.open(p).convert("RGB").crop((330,300,1050,700))
        diff = ImageStat.Stat(ImageChops.difference(base_im, im)).mean
        print(name, [round(x,2) for x in diff])
        for i in ids:
            pg.evaluate("(id) => window.__SUBMARINER__.setComponentVisible(id, true)", i)
        pg.wait_for_timeout(300)
    for nm in ["ground-shadow","backdrop","motes"]:
        pg.evaluate("(name) => window.__SUBMARINER__.setObjectVisibleByName(name, false)", nm)
        pg.wait_for_timeout(700)
        p = OUT/f"wire2-hide-{nm}.png"; pg.screenshot(path=str(p), timeout=180000)
        im = Image.open(p).convert("RGB").crop((330,300,1050,700))
        diff = ImageStat.Stat(ImageChops.difference(base_im, im)).mean
        print(nm, [round(x,2) for x in diff])
        pg.evaluate("(name) => window.__SUBMARINER__.setObjectVisibleByName(name, true)", nm)
        pg.wait_for_timeout(200)
    b.close()
