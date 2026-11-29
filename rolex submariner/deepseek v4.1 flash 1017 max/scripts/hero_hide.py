from pathlib import Path
from PIL import Image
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
    for hide in ["crown","hands","dial","bezel"]:
        pg.evaluate("(id) => window.__SUBMARINER__.setComponentVisible(id, false)", hide)
        pg.wait_for_timeout(600)
        pg.screenshot(path=str(OUT/f"hero-hide-{hide}.png"), timeout=180000)
        pg.evaluate("(id) => window.__SUBMARINER__.setComponentVisible(id, true)", hide)
        pg.wait_for_timeout(300)
    b.close()
# montage of center crops
names=["hero-hide-crown","hero-hide-hands","hero-hide-dial","hero-hide-bezel"]
from PIL import ImageDraw
crops=[]
for n in names:
    im=Image.open(OUT/f"{n}.png").convert("RGB").crop((330,120,1000,660)); im.thumbnail((700,420), Image.LANCZOS); crops.append((n,im))
w,h=700,420
grid=Image.new("RGB",(w*2,h*2),"black"); d=ImageDraw.Draw(grid)
for i,(n,im) in enumerate(crops):
    x=(i%2)*w; y=(i//2)*h; grid.paste(im,(x,y)); d.text((x+8,y+6), n, fill="yellow")
grid.save(OUT/"hero-hide-montage.png"); print("ok")
