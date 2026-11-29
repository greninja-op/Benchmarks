from pathlib import Path
from playwright.sync_api import sync_playwright
from PIL import Image
OUT = Path("qa/intermediate-frames/component-isolation"); OUT.mkdir(parents=True, exist_ok=True)
groups = [
    ("mainplate-spacer", ["mainplate","spacer"]),
    ("calendar", ["calendar"]),
    ("barrel-geartrain", ["barrel","gear-train"]),
    ("escapement-balance", ["escapement","balance"]),
    ("bridges-rotor", ["bridges","rotor"]),
]
with sync_playwright() as pw:
    b = pw.chromium.launch(headless=True, args=["--use-angle=swiftshader","--enable-unsafe-swiftshader","--disable-gpu-sandbox"])
    pg = b.new_page(viewport={"width":1280,"height":720})
    pg.set_default_timeout(180000)
    pg.goto("http://localhost:5173/", wait_until="load", timeout=120000)
    pg.wait_for_function("() => window.__SUBMARINER__ && window.__SUBMARINER__.ready()", timeout=180000)
    pg.evaluate("() => window.__SUBMARINER__.freeze(true)")
    pg.evaluate("(p) => window.__SUBMARINER__.seek(p)", 0.32)
    pg.wait_for_timeout(2500)
    paths=[]
    for name, ids in groups:
        for i in ids:
            pg.evaluate("(id) => window.__SUBMARINER__.setComponentVisible(id, false)", i)
        pg.wait_for_timeout(800)
        p = OUT / f"iso5-hide-{name}.png"
        pg.screenshot(path=str(p), timeout=180000)
        paths.append((name,p))
        for i in ids:
            pg.evaluate("(id) => window.__SUBMARINER__.setComponentVisible(id, true)", i)
        pg.wait_for_timeout(400)
    b.close()
imgs = [(n, Image.open(p).crop((240,40,1060,700))) for n,p in paths]
w = max(i.width for _,i in imgs); h = max(i.height for _,i in imgs)
grid = Image.new("RGB", (w*2, h*3), "white")
from PIL import ImageDraw
d = ImageDraw.Draw(grid)
for idx,(n,im) in enumerate(imgs):
    grid.paste(im, ((idx%2)*w, (idx//2)*h))
    d.text(((idx%2)*w+10, (idx//2)*h+10), n, fill="red")
grid.save(OUT/"iso5-montage.png")
print("montage saved", grid.size)
