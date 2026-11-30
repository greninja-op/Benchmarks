from playwright.sync_api import sync_playwright

with sync_playwright() as p:
    browser = p.chromium.launch(
        headless=True,
        args=["--disable-web-security", "--no-sandbox"]
    )
    page = browser.new_page(viewport={"width": 1920, "height": 1080})
    page.goto("http://localhost:5173")
    page.wait_for_timeout(2500)
    page.evaluate("() => { if (window.__sub) { window.__sub.freeze(true); window.__sub.seek(0.06); } }")
    page.wait_for_timeout(500)
    page.screenshot(path="qa/screenshots/desktop/test_snap.png", animations="disabled", timeout=10000)
    print("SUCCESS: screenshot captured!")
    browser.close()
