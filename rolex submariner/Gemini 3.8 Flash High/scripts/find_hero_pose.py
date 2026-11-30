from playwright.sync_api import sync_playwright

with sync_playwright() as p:
    browser = p.chromium.launch()
    page = browser.new_page(viewport={"width": 1920, "height": 1080})
    page.goto("http://localhost:5173")
    page.wait_for_timeout(2000)
    page.evaluate("() => window.__sub.freeze(true)")
    
    # Try different Euler rotations at p=0.06
    poses = [
        # Dial faces camera (+Z), crown at 3 o'clock (+X).
        # To make watch horizontal with crown at bottom center:
        ("rot_p50_0_m90", 50, 0, -90),
        ("rot_m50_0_m90", -50, 0, -90),
        ("rot_0_p50_m90", 0, 50, -90),
        ("rot_0_m50_m90", 0, -50, -90),
        ("rot_p50_0_p90", 50, 0, 90),
        ("rot_m50_0_p90", -50, 0, 90),
        # Camera side view: watch upright (rot = 0), camera at side
        ("upright_cam_crown", 0, 0, 0),
    ]
    
    for name, rx, ry, rz in poses:
        page.evaluate(f"() => window.__sub.setWatchRot({rx}, {ry}, {rz})")
        page.wait_for_timeout(300)
        page.screenshot(path=f"qa/screenshots/desktop/test_{name}.png")
        print(f"Captured test_{name}.png")
        
    browser.close()
