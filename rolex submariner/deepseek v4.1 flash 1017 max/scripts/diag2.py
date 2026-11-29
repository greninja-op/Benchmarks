from playwright.sync_api import sync_playwright
with sync_playwright() as pw:
    b = pw.chromium.launch(headless=True, args=["--use-angle=swiftshader","--enable-unsafe-swiftshader"])
    pg = b.new_page()
    bad=[]
    pg.on("response", lambda r: bad.append(f"{r.status} {r.url}") if r.status>=400 else None)
    pg.goto("http://localhost:5173/", wait_until="load", timeout=60000)
    pg.wait_for_timeout(3000)
    for x in bad[:10]: print(x)
    b.close()
