"""QA capture (time-budgeted): full checkpoint coverage at 1600x900, cinematic
hero captures at 1920x1080, mobile/tablet, plates, performance, motion."""
from __future__ import annotations

import json
import shutil
import subprocess
import time
from pathlib import Path

from PIL import Image, ImageDraw
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
QA = ROOT / "qa"
URL = "http://localhost:4173/?qa=1"
FREEZE = 18.4

CHECKPOINTS = [
    ("p000-enter", 0.000, "phase-01-arrival"), ("p030-rise", 0.030, "phase-01-arrival"),
    ("p060-hero", 0.060, "phase-01-arrival"), ("p100-dial", 0.100, "phase-02-date"),
    ("p120-date-focus", 0.120, "phase-02-date"), ("p140-date-29", 0.140, "phase-02-date"),
    ("p160-date-30", 0.160, "phase-02-date"), ("p180-crown-approach", 0.180, "phase-03-crown"),
    ("p210-crown-unscrewed", 0.210, "phase-03-crown"), ("p230-crown-pulled", 0.230, "phase-03-crown"),
    ("p260-time-setting", 0.260, "phase-03-crown"), ("p280-reseal", 0.280, "phase-03-crown"),
    ("p300-normal", 0.300, "phase-03-crown"), ("p320-bezel-macro", 0.320, "phase-04-bezel"),
    ("p340-widen", 0.340, "phase-04-bezel"), ("p360-side-rest", 0.360, "phase-05-front-explosion"),
    ("p390-release", 0.390, "phase-05-front-explosion"), ("p420-layers", 0.420, "phase-05-front-explosion"),
    ("p460-explosion", 0.460, "phase-05-front-explosion"), ("p490-orbit", 0.490, "phase-06-rear-reassembly"),
    ("p520-rear", 0.520, "phase-06-rear-reassembly"), ("p550-reassembly", 0.550, "phase-06-rear-reassembly"),
    ("p580-seated", 0.580, "phase-06-rear-reassembly"), ("p590-side-rest", 0.590, "phase-07-chromalight"),
    ("p630-dim", 0.630, "phase-07-chromalight"), ("p670-lume", 0.670, "phase-07-chromalight"),
    ("p700-hold", 0.700, "phase-07-chromalight"), ("p720-rise", 0.720, "phase-08-pre-dive"),
    ("p750-wide", 0.750, "phase-08-pre-dive"), ("p770-water", 0.770, "phase-08-pre-dive"),
    ("p800-dry", 0.800, "phase-08-pre-dive"), ("p820-contact", 0.820, "phase-09-impact"),
    ("p840-partial", 0.840, "phase-09-impact"), ("p870-immersed", 0.870, "phase-09-impact"),
    ("p900-depth", 0.900, "phase-10-depth"), ("p930-calm", 0.930, "phase-10-depth"),
    ("p950-rotate", 0.950, "phase-10-depth"), ("p970-half", 0.970, "phase-11-finale"),
    ("p990-upright", 0.990, "phase-11-finale"), ("p100-final", 1.000, "phase-11-finale"),
]
TEN_PERCENT = [round(i / 10, 2) for i in range(11)]
MOBILE_POINTS = [0.06, 0.14, 0.26, 0.46, 0.67, 0.8, 0.87, 1.0]
TABLET_POINTS = [0.06, 0.26, 0.46, 0.67, 0.84, 1.0]
CINEMATIC = [0.06, 0.14, 0.26, 0.32, 0.46, 0.52, 0.67, 0.8, 0.84, 0.9, 1.0]

REFERENCE_BY_PHASE = {
    "phase-01-arrival": "references/extracted-images/p01-img00-1774x887.png",
    "phase-02-date": "references/extracted-images/p04-img00-1774x887.png",
    "phase-03-crown": "references/extracted-images/p05-img00-1774x887.png",
    "phase-04-bezel": "references/extracted-images/p06-img00-1774x887.png",
    "phase-05-front-explosion": "references/extracted-images/p07-img00-1774x887.png",
    "phase-06-rear-reassembly": "references/rendered-pages/page-08.png",
    "phase-07-chromalight": "references/extracted-images/p09-img00-592x443.jpeg",
    "phase-08-pre-dive": "references/rendered-pages/page-10.png",
    "phase-09-impact": "references/extracted-images/p11-img00-1672x941.png",
    "phase-10-depth": "references/extracted-images/p12-img00-1774x887.png",
    "phase-11-finale": "references/extracted-images/p13-img00-1086x1448.png",
}
DRY_COMPONENTS = ["watchRoot", "water-system", "motes", "ground-shadow"]


def launch(pw):
    return pw.chromium.launch(
        headless=True,
        args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--disable-gpu-sandbox", "--hide-scrollbars"],
    )


def new_page(browser, width, height, dsf=1.0):
    ctx = browser.new_context(viewport={"width": width, "height": height}, device_scale_factor=dsf)
    page = ctx.new_page()
    page.set_default_timeout(180_000)
    return ctx, page


def wait_ready(page):
    page.goto(URL, wait_until="load", timeout=180_000)
    page.wait_for_function("() => window.__SUBMARINER__ && window.__SUBMARINER__.ready()", timeout=240_000)
    page.evaluate("() => window.__SUBMARINER__.freeze(true)")
    page.evaluate("(t) => window.__SUBMARINER__.setTime(t)", FREEZE)


def capture(page, path, progress, settle=0.55):
    page.evaluate("(p) => window.__SUBMARINER__.seek(p)", progress)
    page.wait_for_timeout(int(settle * 1000))
    page.screenshot(path=str(path), timeout=240_000)
    return page.evaluate("() => window.__SUBMARINER__.captureMetadata()")


def composite(reference: Path, shot: Path, out: Path, label: str):
    if not reference.exists():
        return
    ref = Image.open(reference).convert("RGB")
    sh = Image.open(shot).convert("RGB")
    h = 500
    ref = ref.resize((int(ref.width * h / ref.height), h), Image.LANCZOS)
    sh = sh.resize((int(sh.width * h / sh.height), h), Image.LANCZOS)
    pad = 16
    canvas = Image.new("RGB", (ref.width + sh.width + pad * 3, h + 64), "#f5f7fa")
    canvas.paste(ref, (pad, 52))
    canvas.paste(sh, (pad * 2 + ref.width, 52))
    d = ImageDraw.Draw(canvas)
    d.text((pad, 16), f"{label} — reference (left)  |  browser render (right)", fill="#10283b")
    out.parent.mkdir(parents=True, exist_ok=True)
    canvas.save(out, quality=90)


def main() -> int:
    for sub in ["screenshots/desktop", "screenshots/tablet", "screenshots/mobile", "screenshots/cinematic",
                "intermediate-frames", "reference-comparisons", "regression-baselines", "performance",
                "motion-recordings", "reports"]:
        (QA / sub).mkdir(parents=True, exist_ok=True)
    errors: list[str] = []
    entries: list[dict] = []
    perf: list[dict] = []
    t0 = time.time()

    with sync_playwright() as pw:
        # 1600x900 full checkpoint coverage, safe preset for throughput
        browser = launch(pw)
        ctx, page = new_page(browser, 1600, 900)
        page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
        page.on("pageerror", lambda e: errors.append(f"pageerror: {e}"))
        wait_ready(page)
        page.evaluate("() => window.__SUBMARINER__.setQuality('safe')")
        print("desktop ready", flush=True)
        for cid, p, phase in CHECKPOINTS:
            out = QA / "screenshots" / "desktop" / f"{phase}-{cid}-v-final.png"
            meta = capture(page, out, p)
            entries.append({"capture": str(out.relative_to(ROOT)).replace("\\", "/"), **(meta or {})})
            print("desktop", cid, flush=True)
        for p in TEN_PERCENT:
            capture(page, QA / "intermediate-frames" / f"p{int(p * 100):03d}-v-final.png", p)
        print("10% frames done", flush=True)

        # clean environment plates
        for p, name in [(0.0, "env-A-white-studio"), (0.10, "env-B-dry-navy"), (0.36, "env-C-engineering-white"),
                        (0.67, "env-D-chromalight"), (0.80, "env-E-air-water"), (0.90, "env-E-underwater"),
                        (1.0, "env-E-deep-ocean")]:
            page.evaluate("(p) => window.__SUBMARINER__.seek(p)", p)
            page.wait_for_timeout(450)
            for c in DRY_COMPONENTS:
                page.evaluate("(id) => window.__SUBMARINER__.setComponentVisible(id, false)", c)
            page.wait_for_timeout(350)
            page.screenshot(path=str(QA / "reference-comparisons" / f"{name}-plate.png"), timeout=240_000)
            for c in DRY_COMPONENTS:
                page.evaluate("(id) => window.__SUBMARINER__.setComponentVisible(id, true)", c)
        print("plates done", flush=True)

        # performance samples (software rasteriser)
        for p, name in [(0.06, "arrival"), (0.145, "date"), (0.26, "crown"), (0.46, "front-explosion"),
                        (0.52, "rear"), (0.67, "chromalight"), (0.80, "pre-dive"), (0.84, "impact"),
                        (0.9, "depth"), (1.0, "finale")]:
            page.evaluate("(p) => window.__SUBMARINER__.seek(p)", p)
            page.wait_for_timeout(1600)
            st = page.evaluate("() => window.__SUBMARINER__.state()")
            info = page.evaluate("() => window.__SUBMARINER__.rendererInfo()")
            perf.append({"phase": name, "progress": p, "fps": st["performance"]["fps"],
                         "drawCalls": st["performance"]["drawCalls"],
                         "triangles": st["performance"]["triangles"],
                         "programs": st["performance"]["programs"],
                         "render": info.get("render") if info else None})
            print("perf", name, perf[-1]["fps"], flush=True)
        browser.close()

        # 1920x1080 cinematic hero frames (slower, selected)
        browser = launch(pw)
        ctx, page = new_page(browser, 1920, 1080)
        wait_ready(page)
        page.evaluate("() => window.__SUBMARINER__.setQuality('cinematic')")
        for p in CINEMATIC:
            out = QA / "screenshots" / "cinematic" / f"cinematic-p{int(p * 1000):04d}-v-final.png"
            capture(page, out, p, settle=0.7)
            print("cinematic", p, flush=True)
        browser.close()

        # mobile
        browser = launch(pw)
        ctx, page = new_page(browser, 540, 960, dsf=2.0)
        wait_ready(page)
        page.evaluate("() => window.__SUBMARINER__.setQuality('balanced')")
        for p in MOBILE_POINTS:
            out = QA / "screenshots" / "mobile" / f"mobile-p{int(p * 1000):04d}-v-final.png"
            capture(page, out, p, settle=0.7)
            print("mobile", p, flush=True)
        browser.close()

        # tablet
        browser = launch(pw)
        ctx, page = new_page(browser, 1024, 768)
        wait_ready(page)
        page.evaluate("() => window.__SUBMARINER__.setQuality('safe')")
        for p in TABLET_POINTS:
            out = QA / "screenshots" / "tablet" / f"tablet-p{int(p * 1000):04d}-v-final.png"
            capture(page, out, p, settle=0.7)
            print("tablet", p, flush=True)
        browser.close()

        # motion recording
        browser = launch(pw)
        video_dir = QA / "motion-recordings" / "_raw"
        video_dir.mkdir(parents=True, exist_ok=True)
        ctx = browser.new_context(viewport={"width": 1280, "height": 720}, record_video_dir=str(video_dir),
                                  record_video_size={"width": 1280, "height": 720})
        page = ctx.new_page()
        page.set_default_timeout(240_000)
        wait_ready(page)
        page.evaluate("() => window.__SUBMARINER__.freeze(false)")
        page.evaluate("""() => new Promise((resolve) => {
            const start = performance.now(); const duration = 22000;
            const max = document.documentElement.scrollHeight - window.innerHeight;
            function step(now) { const t = Math.min(1, (now - start) / duration);
                window.scrollTo(0, max * t);
                if (t < 1) requestAnimationFrame(step); else resolve(true); }
            requestAnimationFrame(step); })""")
        page.wait_for_timeout(400)
        video_path = page.video.path() if page.video else None
        ctx.close()
        browser.close()
        if video_path:
            target = QA / "motion-recordings" / "desktop-full-scroll.webm"
            shutil.copyfile(video_path, target)
            ffmpeg = shutil.which("ffmpeg")
            if ffmpeg:
                subprocess.run([ffmpeg, "-y", "-i", str(target), "-c:v", "libx264", "-pix_fmt", "yuv420p",
                                "-crf", "24", str(QA / "motion-recordings" / "desktop-full-scroll.mp4")],
                               check=False, capture_output=True)
            print("motion saved", flush=True)

    # comparisons + baselines + manifests
    for cid, p, phase in CHECKPOINTS:
        if p not in (0.06, 0.14, 0.26, 0.32, 0.46, 0.52, 0.67, 0.8, 0.84, 0.9, 1.0):
            continue
        shot = QA / "screenshots" / "desktop" / f"{phase}-{cid}-v-final.png"
        ref_rel = REFERENCE_BY_PHASE.get(phase)
        if shot.exists() and ref_rel:
            composite(ROOT / ref_rel, shot, QA / "reference-comparisons" / f"compare-{phase}-{cid}.png",
                      f"{phase} · {cid}")

    baseline = QA / "regression-baselines" / "v-final"
    if baseline.exists():
        shutil.rmtree(baseline)
    shutil.copytree(QA / "screenshots" / "desktop", baseline)

    (QA / "keyframe-manifest.json").write_text(json.dumps({
        "url": URL, "capturedAt": time.strftime("%Y-%m-%dT%H:%M:%S%z"),
        "renderer": "Chromium headless + SwiftShader (software WebGL2)",
        "frozenClockSeconds": FREEZE, "entries": entries, "consoleErrors": errors[:50],
    }, indent=2), encoding="utf-8")
    (QA / "performance" / "performance-report.json").write_text(json.dumps({
        "source": "headless Chromium, SwiftShader software rasteriser (single-threaded CPU rendering)",
        "note": "Hardware-GPU figures will be materially higher; treat these as conservative lower bounds.",
        "samples": perf,
    }, indent=2), encoding="utf-8")
    print(f"done in {time.time() - t0:.0f}s — {len(entries)} keyframes, errors={len(errors)}", flush=True)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
