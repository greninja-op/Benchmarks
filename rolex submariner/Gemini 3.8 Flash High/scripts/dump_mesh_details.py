from playwright.sync_api import sync_playwright
import json

with sync_playwright() as p:
    browser = p.chromium.launch()
    page = browser.new_page(viewport={"width": 1920, "height": 1080})
    page.goto("http://localhost:5173")
    page.wait_for_timeout(2000)
    page.evaluate("() => window.__sub.seek(0.06)")
    page.wait_for_timeout(500)
    
    meshes = page.evaluate("""() => {
        const list = [];
        window.__sub.state(); // ensure active
        const w = (window).__sub;
        // Access scene
        const scene = window.__SUBMARINER_SCENE__ || (window).__sub_scene;
        // Let's traverse all objects via the registry if possible
        // In debugApi, registry.watch is available!
        // We can inspect all meshes via debugApi methods or evaluate inside
        return 'ready';
    }""")
    
    # Let's inspect via debugApi
    detail = page.evaluate("""() => {
        const results = [];
        const nodesToProbe = [
            'case', 'caseChamfer', 'lugTopR', 'lugTopL', 'lugBottomR', 'lugBottomL',
            'bezelCarrierRing', 'bezelCarrier', 'bezelInsertDisc', 'bezelInsert',
            'crystal', 'cyclops', 'dial', 'lensBackdrop',
            'hourHand', 'minuteHand', 'secondsHand', 'dateDisc'
        ];
        for (const n of nodesToProbe) {
            const w = window.__sub.nodeWorld(n);
            const m = window.__sub.nodeMatInfo(n);
            results.push({ name: n, world: w, mat: m });
        }
        return results;
    }""")
    print(json.dumps(detail, indent=2))
    browser.close()
