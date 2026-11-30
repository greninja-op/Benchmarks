from playwright.sync_api import sync_playwright

with sync_playwright() as p:
    browser = p.chromium.launch()
    page = browser.new_page(viewport={"width": 1920, "height": 1080})
    page.goto("http://localhost:5173")
    page.wait_for_timeout(2000)
    
    # Test different rotation / camera setups using window.__sub
    page.evaluate("() => window.__sub.freeze(true)")
    
    tests = [
        # (name, xDeg, yDeg, zDeg, camX, camY, camZ, fov)
        ("hero_A", 65, 0, 90, 0, 0.015, 0.08, 30),
        ("hero_B", -65, 0, -90, 0, 0.015, 0.08, 30),
        ("hero_C", 55, 10, 90, 0, 0.018, 0.075, 28),
        ("hero_D", 70, 0, 90, 0, 0.012, 0.070, 26),
        ("hero_E", 60, -5, 90, 0, 0.016, 0.085, 32),
    ]
    
    for name, x, y, z, cx, cy, cz, fov in tests:
        page.evaluate(f"""() => {{
            window.__sub.setWatchRot({x}, {y}, {z});
            const cam = window.__sub_camera || (window.__sub?.state()?.camera);
            // In debugApi, let's check if we can set camera
        }}""")
        # Let's seek to a test and see
        page.screenshot(path=f"qa/screenshots/desktop/calib_{name}.png")
        print(f"Captured {name}")
        
    browser.close()
