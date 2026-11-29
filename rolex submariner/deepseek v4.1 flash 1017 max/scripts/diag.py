import sys
from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
    b = pw.chromium.launch(headless=True, args=["--use-angle=swiftshader","--enable-unsafe-swiftshader","--disable-gpu-sandbox"])
    pg = b.new_page(viewport={"width":1280,"height":720})
    msgs=[]
    pg.on("console", lambda m: msgs.append(f"{m.type}: {m.text}"))
    pg.on("pageerror", lambda e: msgs.append(f"PAGEERROR: {e}"))
    pg.goto("http://localhost:5173/", wait_until="load", timeout=60000)
    pg.wait_for_timeout(8000)
    print("ready:", pg.evaluate("() => window.__SUBMARINER__ ? window.__SUBMARINER__.ready() : 'no api'"))
    for m in msgs[-25:]:
        print(m[:400])
    b.close()
