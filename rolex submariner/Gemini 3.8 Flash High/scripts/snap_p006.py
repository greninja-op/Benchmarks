from playwright.sync_api import sync_playwright

with sync_playwright() as p:
    browser = p.chromium.launch()
    page = browser.new_page(viewport={"width": 1920, "height": 1080})
    page.goto("http://localhost:5173")
    page.wait_for_timeout(2000)
    page.evaluate("() => window.__sub.seek(0.06)")
    page.wait_for_timeout(800)
    page.screenshot(path="qa/screenshots/desktop/new_p006.png")
    browser.close()
    print("Saved qa/screenshots/desktop/new_p006.png")
