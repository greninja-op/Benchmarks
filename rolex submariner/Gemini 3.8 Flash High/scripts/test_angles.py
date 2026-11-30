from playwright.sync_api import sync_playwright

with sync_playwright() as p:
    browser = p.chromium.launch()
    page = browser.new_page(viewport={"width": 1920, "height": 1080})
    page.goto("http://localhost:5173")
    page.wait_for_timeout(2000)
    page.evaluate("() => window.__sub.freeze(true)")
    
    # Let's test a sequence of Euler angles at p=0.06
    # We can inject them directly into samplePose or ROT_KEYS via page.evaluate
    rotations = [
        ("rot1", -0.85, 0, Math_pi := 1.570796),
        ("rot2", 0.85, 0, Math_pi),
        ("rot3", 0, -0.85, Math_pi),
        ("rot4", 0, 0.85, Math_pi),
        ("rot5", -0.55, -0.3, Math_pi),
        ("rot6", -0.65, 0.1, -1.570796),
    ]
    
    for name, rx, ry, rz in rotations:
        page.evaluate(f"""() => {{
            const w = window.__sub?.state();
            // In phases.ts, let's see if we can set watchQuat directly on w.root
            // Or let's test via setWatchRot
            window.__sub.setWatchRot({rx * 180 / 3.14159}, {ry * 180 / 3.14159}, {rz * 180 / 3.14159});
        }}""")
        page.wait_for_timeout(200)
        # We need useFrame to not overwrite it immediately, or we update ROT_KEYS
