from playwright.sync_api import sync_playwright
import json

with sync_playwright() as p:
    browser = p.chromium.launch()
    page = browser.new_page(viewport={"width": 1920, "height": 1080})
    page.goto("http://localhost:5173")
    page.wait_for_timeout(2000)
    
    info = page.evaluate("""() => {
        const w = window.__sub?.state();
        const tree = [];
        // Traverse scene from window.__sub if available or registry
        return {
            state: w,
        };
    }""")
    print("Debug state:", json.dumps(info, indent=2))
    
    nodes_info = page.evaluate("""() => {
        // Let's inspect nodes in window.__sub
        const res = [];
        if (window.__sub?.nodeWorld) {
            for (const name of ['case', 'bezelAssembly', 'bezelCarrier', 'bezelInsert', 'crystal', 'cyclops', 'dial', 'lensBackdrop', 'movementAssembly']) {
                res.push({ name, world: window.__sub.nodeWorld(name) });
            }
        }
        return res;
    }""")
    print("Nodes:", json.dumps(nodes_info, indent=2))
    browser.close()
