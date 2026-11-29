from pathlib import Path
from PIL import Image, ImageChops, ImageStat
from playwright.sync_api import sync_playwright
OUT=Path("qa/intermediate-frames/component-isolation"); OUT.mkdir(parents=True, exist_ok=True)
CAND = {
 "bracelet": ["bracelet","bracelet-links","bracelet-endlinks","clasp","bracelet-links-06","bracelet-endlinks-06"],
 "movement": ["movement","mainplate","calendar","barrel","gear-train","escapement","balance","bridges","rotor","spacer"],
 "crown": ["crown"], "crystal": ["crystal","cyclops"], "dial": ["dial","datering-x"],
 "bezel": ["bezel","pip"], "water": ["water-system","water-surface","ripples","splash","bubbles"],
 "motes": ["motes"],
}
with sync_playwright() as pw:
    b = pw.chromium.launch(headless=True, args=["--use-angle=swiftshader","--enable-unsafe-swiftshader","--disable-gpu-sandbox"])
    pg = b.new_page(viewport={"width":1280,"height":720})
    pg.set_default_timeout(180000)
    pg.goto("http://localhost:4173/", wait_until="load", timeout=120000)
    pg.wait_for_function("() => window.__SUBMARINER__ && window.__SUBMARINER__.ready()", timeout=180000)
    pg.evaluate("() => window.__SUBMARINER__.freeze(true)")
    pg.evaluate("(p) => window.__SUBMARINER__.seek(p)", 0.06)
    pg.wait_for_timeout(2000)
    base = OUT/"wirebase.png"; pg.screenshot(path=str(base), timeout=180000)
    base_im = Image.open(base).convert("RGB").crop((300,250,1100,700))
    for name, ids in CAND.items():
        for i in ids:
            pg.evaluate("(id) => window.__SUBMARINER__.setComponentVisible(id, false)", i)
        pg.wait_for_timeout(800)
        p = OUT/f"wire-hide-{name}.png"; pg.screenshot(path=str(p), timeout=180000)
        im = Image.open(p).convert("RGB").crop((300,250,1100,700))
        diff = ImageStat.Stat(ImageChops.difference(base_im, im)).mean
        print(name, "meanDiff", [round(x,3) for x in diff])
        for i in ids:
            pg.evaluate("(id) => window.__SUBMARINER__.setComponentVisible(id, true)", i)
        pg.wait_for_timeout(300)
    b.close()
