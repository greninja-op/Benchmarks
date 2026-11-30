from playwright.sync_api import sync_playwright
import time
import os

checkpoints = [
    (1, 0.05, "p005_hero"),
    (2, 0.14, "p014_date"),
    (3, 0.24, "p024_crown"),
    (4, 0.33, "p033_bezel"),
    (5, 0.44, "p044_exploded_front"),
    (6, 0.54, "p054_exploded_rear"),
    (7, 0.65, "p065_chromalight"),
    (8, 0.75, "p075_predive"),
    (9, 0.83, "p083_immersion"),
    (10, 0.90, "p090_underwater"),
    (11, 0.98, "p098_final"),
]

os.makedirs("qa/screenshots/desktop", exist_ok=True)

with sync_playwright() as p:
    browser = p.chromium.launch(
        headless=True,
        args=["--disable-features=CalculateNativeWinOcclusion", "--window-size=1920,1080"]
    )
    page = browser.new_page(viewport={"width": 1920, "height": 1080})
    print("Navigating to http://localhost:5173...")
    page.goto("http://localhost:5173", wait_until="domcontentloaded", timeout=15000)
    print("Waiting for __sub...")
    page.wait_for_function("() => typeof window.__sub === 'object' && window.__sub !== null && window.__sub.state().draws > 0", timeout=20000)
    page.evaluate("() => { window.__sub.freeze(true); window.__sub.setClock(10 * 3600 + 10 * 60 + 31); }")
    
    for phase_num, prog, name in checkpoints:
        page.evaluate(f"() => window.__sub.seek({prog})")
        time.sleep(0.5)
        path = f"qa/screenshots/desktop/{name}.png"
        page.screenshot(path=path)
        print(f"Captured Phase {phase_num} (p={prog}) -> {path}")
        
    browser.close()
    print("ALL 11 PHASES CAPTURED SUCCESSFULLY!")
