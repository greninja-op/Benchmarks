from playwright.sync_api import sync_playwright
import json

def test_app():
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        page = browser.new_page(viewport={"width": 1920, "height": 1080})
        
        errors = []
        page.on("pageerror", lambda err: errors.append(str(err)))
        page.on("console", lambda msg: print(f"BROWSER CONSOLE [{msg.type}]: {msg.text}"))
        
        print("Navigating to http://localhost:5173...")
        page.goto("http://localhost:5173")
        page.wait_for_timeout(2500)
        
        # Check if window.__sub is installed
        sub_exists = page.evaluate("() => typeof window.__sub !== 'undefined'")
        print("window.__sub installed:", sub_exists)
        
        if sub_exists:
            state = page.evaluate("() => window.__sub.state()")
            print("State at p=0:", json.dumps(state, indent=2))
            
            # Seek to p=0.06 (hero settled)
            page.evaluate("() => window.__sub.seek(0.06)")
            page.wait_for_timeout(500)
            page.screenshot(path="qa/screenshots/desktop/test_p006.png")
            print("Saved screenshot to qa/screenshots/desktop/test_p006.png")
            
            # Seek to p=0.46 (exploded view)
            page.evaluate("() => window.__sub.seek(0.46)")
            page.wait_for_timeout(500)
            page.screenshot(path="qa/screenshots/desktop/test_p046.png")
            print("Saved screenshot to qa/screenshots/desktop/test_p046.png")
            
            # Seek to p=0.70 (Chromalight lume)
            page.evaluate("() => window.__sub.seek(0.70)")
            page.wait_for_timeout(500)
            page.screenshot(path="qa/screenshots/desktop/test_p070.png")
            print("Saved screenshot to qa/screenshots/desktop/test_p070.png")
            
            # Seek to p=0.80 (Dry pre-dive)
            page.evaluate("() => window.__sub.seek(0.80)")
            page.wait_for_timeout(500)
            page.screenshot(path="qa/screenshots/desktop/test_p080.png")
            print("Saved screenshot to qa/screenshots/desktop/test_p080.png")
            
            # Seek to p=0.84 (Water impact splash)
            page.evaluate("() => window.__sub.seek(0.84)")
            page.wait_for_timeout(500)
            page.screenshot(path="qa/screenshots/desktop/test_p084.png")
            print("Saved screenshot to qa/screenshots/desktop/test_p084.png")
            
            # Seek to p=1.00 (Final signature)
            page.evaluate("() => window.__sub.seek(1.00)")
            page.wait_for_timeout(500)
            page.screenshot(path="qa/screenshots/desktop/test_p100.png")
            print("Saved screenshot to qa/screenshots/desktop/test_p100.png")
            
        print("Page errors:", errors)
        browser.close()

if __name__ == "__main__":
    test_app()
