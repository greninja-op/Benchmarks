"""Package the project into the Benchmarks repository folder and push.

Destination (as requested):
    rolex submariner/deepseek v4.1 flash 1017 max/

All screenshots/reference images are converted to WebP so the repository stays
reasonable in size while keeping the complete keyframe/QA evidence.
"""
from __future__ import annotations

import json
import shutil
import subprocess
import sys
from pathlib import Path

from PIL import Image

ROOT = Path(r"C:\ARJUN\PROJECTS\watch")
WORK = Path(r"C:\ARJUN\PROJECTS\_push_bench")
REPO_URL = "https://github.com/greninja-op/Benchmarks.git"
FOLDER = Path("rolex submariner") / "deepseek v4.1 flash 1017 max"

SRC_DIRS = ["src", "public", "tests", "scripts", "docs"]
ROOT_FILES = [
    "README.md", "LICENSE", "NOTICE.md", ".gitignore", "package.json", "package-lock.json",
    "tsconfig.json", "tsconfig.app.json", "tsconfig.node.json", "vite.config.ts", "index.html",
]


def webp(src: Path, dst: Path, max_width: int = 1600, quality: int = 82) -> None:
    dst.parent.mkdir(parents=True, exist_ok=True)
    im = Image.open(src).convert("RGB")
    if im.width > max_width:
        im = im.resize((max_width, round(im.height * max_width / im.width)), Image.LANCZOS)
    im.save(dst, "WEBP", quality=quality, method=4)


def copy_tree(src: Path, dst: Path, ignore=()) -> None:
    if not src.exists():
        return
    shutil.copytree(src, dst, ignore=shutil.ignore_patterns(*ignore), dirs_exist_ok=True)


def main() -> int:
    if WORK.exists():
        shutil.rmtree(WORK)
    print("cloning Benchmarks repo ...", flush=True)
    subprocess.run(["git", "clone", "--depth", "1", REPO_URL, str(WORK)], check=True, capture_output=True)
    target = WORK / FOLDER
    target.mkdir(parents=True, exist_ok=True)

    # ---- source ----
    for d in SRC_DIRS:
        copy_tree(ROOT / d, target / d)
    for f in ROOT_FILES:
        if (ROOT / f).exists():
            shutil.copy2(ROOT / f, target / f)
    copy_tree(ROOT / "dist", target / "dist")
    print("source copied", flush=True)

    # ---- references ----
    ref = target / "references"
    ref.mkdir(parents=True, exist_ok=True)
    for f in ["reference-manifest.json", "reference-manifest.md", "ingest-report.json"]:
        if (ROOT / "references" / f).exists():
            shutil.copy2(ROOT / "references" / f, ref / f)
    copy_tree(ROOT / "references" / "text", ref / "text")
    for page in sorted((ROOT / "references" / "rendered-pages").glob("page-*.png")):
        webp(page, ref / "rendered-pages" / (page.stem + ".webp"), max_width=1600, quality=80)
    selected = [
        "p01-img00-1774x887.png", "p04-img00-1774x887.png", "p05-img00-1774x887.png",
        "p06-img00-1774x887.png", "p07-img00-1774x887.png", "p08-img00-1199x1312.png",
        "p09-img00-592x443.jpeg", "p10-img00-1199x1312.png", "p11-img00-1672x941.png",
        "p12-img00-1774x887.png", "p13-img00-1086x1448.png", "p14-img01-1774x887.png",
        "p14-img02-941x1672.png", "p17-img00-946x1536.png", "p17-img02-2172x724.png",
        "p18-img00-1086x1448.png",
    ]
    for name in selected:
        src = ROOT / "references" / "extracted-images" / name
        if src.exists():
            webp(src, ref / "extracted-images" / (Path(name).stem + ".webp"), max_width=1600, quality=82)
    copy_tree(ROOT / "references" / "storyboard", ref / "storyboard", ignore=("crop-*",))
    print("references curated", flush=True)

    # ---- QA evidence ----
    qa_src = ROOT / "qa"
    qa_dst = target / "qa"
    qa_dst.mkdir(parents=True, exist_ok=True)
    for sub in ["desktop", "cinematic", "mobile", "tablet", "intermediate-frames"]:
        src = qa_src / "screenshots" / sub if sub not in ("intermediate-frames",) else qa_src / sub
        if not src.exists():
            continue
        pattern = "*v-final.png"
        for img in sorted(src.glob(pattern)):
            webp(img, qa_dst / ("screenshots" if sub != "intermediate-frames" else "") / sub / (img.stem + ".webp"),
                 max_width=1600, quality=82)
    for img in sorted((qa_src / "reference-comparisons").glob("*.png")):
        if not (img.name.startswith("compare-") or img.name.startswith("env-")):
            continue
        webp(img, qa_dst / "reference-comparisons" / (img.stem + ".webp"), max_width=1800, quality=82)
    for f in ["keyframe-manifest.json"]:
        if (qa_src / f).exists():
            shutil.copy2(qa_src / f, qa_dst / f)
    for f in ["performance-report.json"]:
        if (qa_src / "performance" / f).exists():
            (qa_dst / "performance").mkdir(parents=True, exist_ok=True)
            shutil.copy2(qa_src / "performance" / f, qa_dst / "performance" / f)
    for rec in (qa_src / "motion-recordings").glob("desktop-full-scroll.*"):
        (qa_dst / "motion-recordings").mkdir(parents=True, exist_ok=True)
        shutil.copy2(rec, qa_dst / "motion-recordings" / rec.name)
    copy_tree(qa_src / "reports", qa_dst / "reports", ignore=("*.png",))
    baseline = qa_src / "regression-baselines" / "v-final"
    if baseline.exists():
        for img in sorted(baseline.glob("*.png"))[:12]:
            webp(img, qa_dst / "regression-baselines" / (img.stem + ".webp"), max_width=1400, quality=80)
    print("qa curated", flush=True)

    # rewrite evidence paths from local PNG to committed WebP
    kf = qa_dst / "keyframe-manifest.json"
    if kf.exists():
        data = json.loads(kf.read_text(encoding="utf-8"))
        for entry in data.get("entries", []):
            if isinstance(entry.get("capture"), str):
                entry["capture"] = entry["capture"].replace(".png", ".webp")
        kf.write_text(json.dumps(data, indent=2), encoding="utf-8")
    rm = ref / "reference-manifest.json"
    if rm.exists():
        data = json.loads(rm.read_text(encoding="utf-8"))
        txt = json.dumps(data).replace(".png", ".webp").replace(".jpeg", ".webp")
        rm.write_text(json.dumps(json.loads(txt), indent=2), encoding="utf-8")

    # ---- root landing README for the nested folder ----
    (target / "README_PROJECT.md").write_text(
        "# PROJECT SUBMARINER — deepseek v4.1 flash 1017 max\n\n"
        "Interactive scroll-driven photorealistic 3D product film for the Rolex Submariner Date 126613LB.\n\n"
        "Start with `README.md`. Run `npm install && npm run dev`, or serve the prebuilt `dist/`.\n\n"
        "Evidence: `qa/keyframe-manifest.json`, `qa/screenshots/`, `qa/reference-comparisons/`, "
        "`qa/performance/performance-report.json`, `docs/QA_REPORT.md`, `docs/LIMITATIONS.md`.\n\n"
        "Independent concept — not affiliated with Rolex SA.\n",
        encoding="utf-8",
    )

    # ---- commit & push ----
    def run(args, check=True):
        return subprocess.run(args, cwd=WORK, check=check, capture_output=True, text=True)

    run(["git", "config", "user.name", "Arjun Sabu"])
    run(["git", "config", "user.email", "sabuarjun88@gmail.com"])
    run(["git", "add", "-A"])
    status = run(["git", "status", "--short"]).stdout
    print("staged files:", len(status.splitlines()), flush=True)
    run(["git", "commit", "-m",
         "Add PROJECT SUBMARINER — Submariner 126613LB interactive 3D film (deepseek v4.1 flash 1017 max)"],
        check=False)
    for attempt in range(2):
        push = run(["git", "push", "origin", "HEAD:main"], check=False)
        print(push.stdout[-2000:], push.stderr[-3000:], flush=True)
        if push.returncode == 0:
            print("PUSH OK", flush=True)
            return 0
        # remote moved; rebase and retry once
        run(["git", "pull", "--rebase", "origin", "main"], check=False)
    print("PUSH FAILED", file=sys.stderr)
    return 1


if __name__ == "__main__":
    raise SystemExit(main())
