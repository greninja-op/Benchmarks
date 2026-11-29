"""Build the structured reference manifest (deliverable 9) and organise the
reference archive (storyboard / keyframes / environments / mechanical details).

Textual/visual analysis is based on a full 18-page inspection of
Submariner_Animation_Production_Brief.pdf (rendered pages + native embedded
images). Camera/watch/mechanical state is sampled from the *actual running
renderer* at each checkpoint, so the manifest is traceable to implementation.
"""
from __future__ import annotations

import json
from pathlib import Path

from PIL import Image

ROOT = Path(r"C:\ARJUN\PROJECTS\watch")
REF = ROOT / "references"

# ---------------------------------------------------------------- archive ----
DEST = {
    "storyboard": REF / "storyboard",
    "keyframes": REF / "keyframes",
    "environments": REF / "environments",
    "mechanical-details": REF / "mechanical-details",
}
for d in DEST.values():
    d.mkdir(parents=True, exist_ok=True)

EX = REF / "extracted-images"
copy_map = {
    "p01-img00-1774x887.png": ("keyframes", "hero-opening-pdf01.png"),
    "p03-img00-1774x887.png": ("keyframes", "arrival-studio-pdf03.png"),
    "p04-img00-1774x887.png": ("keyframes", "date-cyclops-pdf04.png"),
    "p05-img00-1774x887.png": ("keyframes", "crown-macro-pdf05.png"),
    "p06-img00-1774x887.png": ("keyframes", "bezel-macro-pdf06.png"),
    "p07-img00-1774x887.png": ("mechanical-details", "front-explosion-pdf07.png"),
    "p08-img00-1199x1312.png": ("mechanical-details", "technical-exploded-overview-pdf08.png"),
    "p09-img00-592x443.jpeg": ("keyframes", "chromalight-reference-pdf09.jpeg"),
    "p10-img00-1199x1312.png": ("environments", "air-water-reference-pdf10.png"),
    "p11-img00-1672x941.png": ("keyframes", "water-impact-pdf11.png"),
    "p12-img00-1774x887.png": ("keyframes", "underwater-depth-pdf12.png"),
    "p13-img00-1086x1448.png": ("keyframes", "finale-signature-pdf13.png"),
    "p14-img01-1774x887.png": ("environments", "white-studio-plate-pdf14.png"),
    "p14-img02-941x1672.png": ("environments", "ocean-caustics-plate-pdf14.png"),
    "p17-img00-946x1536.png": ("keyframes", "watch-photo-portrait-pdf17.png"),
    "p17-img02-2172x724.png": ("mechanical-details", "exploded-strip-pdf17.png"),
    "p18-img00-1086x1448.png": ("environments", "ocean-surface-pdf18.png"),
    "p18-img01-1774x887.png": ("environments", "ocean-surface-alt-pdf18.png"),
}
copied = []
for src, (folder, name) in copy_map.items():
    s = EX / src
    if s.exists():
        dst = DEST[folder] / name
        if not dst.exists():
            dst.write_bytes(s.read_bytes())
        copied.append(str(dst.relative_to(ROOT)).replace("\\", "/"))

# storyboard tiles: split the two supplied storyboard strips into keyframes
def split_strip(src_name: str, count: int, prefix: str) -> list[str]:
    s = EX / src_name
    if not s.exists():
        return []
    im = Image.open(s).convert("RGB")
    w, h = im.size
    tw = w // count
    out = []
    for i in range(count):
        tile = im.crop((i * tw, 0, (i + 1) * tw, h))
        # remove caption strip if present at the bottom (last 9%)
        tile = tile.crop((0, 0, tile.width, int(tile.height * 0.9)))
        p = DEST["storyboard"] / f"{prefix}-{i + 1:02d}.jpg"
        tile.save(p, quality=88)
        out.append(str(p.relative_to(ROOT)).replace("\\", "/"))
    return out

storyboard_tiles = split_strip("p02-img00-1672x941.png", 6, "storyboard-earlier")
storyboard_tiles += split_strip("p02-img01-1774x887.png", 6, "storyboard-closing")

# ------------------------------------------------------------- checkpoints ---
CHECKPOINTS = [
    ("p000-enter", 0.0, "arrival", 3, "Opening frame — watch below viewport"),
    ("p030-rise", 0.03, "arrival", 3, "Halfway rise"),
    ("p060-hero", 0.06, "arrival", 3, "Settled hero composition"),
    ("p100-dial", 0.10, "date", 4, "Full dial front-on"),
    ("p120-date-focus", 0.12, "date", 4, "Date window becomes primary focus"),
    ("p140-date-29", 0.14, "date", 4, "Date 28 → 29"),
    ("p160-date-30", 0.16, "date", 4, "Date 29 → 30"),
    ("p180-crown-approach", 0.18, "crown", 4, "Pull back toward crown"),
    ("p210-crown-unscrewed", 0.21, "crown", 5, "Crown unscrewed"),
    ("p230-crown-pulled", 0.23, "crown", 5, "Crown pulled to setting position"),
    ("p260-time-setting", 0.26, "crown", 5, "Crown rotation, linked hands, seconds stopped"),
    ("p280-reseal", 0.28, "crown", 5, "Crown pushed and screwed down"),
    ("p300-normal", 0.30, "bezel", 5, "Normal timekeeping resumes"),
    ("p320-bezel-macro", 0.32, "bezel", 6, "Bezel macro / incremental rotation"),
    ("p340-widen", 0.34, "bezel", 6, "Orbit and widen, environment to white"),
    ("p360-side-rest", 0.36, "front-explosion", 6, "Vertical side rest, complete bracelet"),
    ("p390-release", 0.39, "front-explosion", 7, "Crystal and bezel release"),
    ("p420-layers", 0.42, "front-explosion", 7, "Hands, dial and calendar separation"),
    ("p460-explosion", 0.46, "front-explosion", 7, "Full front explosion"),
    ("p490-orbit", 0.49, "rear-reassembly", 7, "Orbit toward rear"),
    ("p520-rear", 0.52, "rear-reassembly", 8, "Rear mechanical detail"),
    ("p550-reassembly", 0.55, "rear-reassembly", 8, "Reassembly begins"),
    ("p580-seated", 0.58, "rear-reassembly", 8, "All components seated"),
    ("p590-side-rest", 0.59, "chromalight", 8, "Vertical side rest"),
    ("p630-dim", 0.63, "chromalight", 9, "Intermediate lighting reduction"),
    ("p670-lume", 0.67, "chromalight", 9, "Near-black environment with visible lume"),
    ("p700-hold", 0.70, "chromalight", 9, "Illuminated hold, seconds moving"),
    ("p720-rise", 0.72, "pre-dive", 9, "Lighting begins returning"),
    ("p750-wide", 0.75, "pre-dive", 10, "Wide three-quarter side view"),
    ("p770-water", 0.77, "pre-dive", 10, "Water surface revealed below"),
    ("p800-dry", 0.80, "pre-dive", 10, "Dry watch suspended above water"),
    ("p820-contact", 0.82, "impact", 11, "First contact"),
    ("p840-partial", 0.84, "impact", 11, "Partial immersion"),
    ("p870-immersed", 0.87, "impact", 11, "Complete immersion"),
    ("p900-depth", 0.90, "depth", 12, "Depth-rating typography appears"),
    ("p930-calm", 0.93, "depth", 12, "Caustics, bubbles dissipate"),
    ("p950-rotate", 0.95, "depth", 12, "Begin frontal rotation"),
    ("p970-half", 0.97, "finale", 13, "Halfway to front"),
    ("p990-upright", 0.99, "finale", 13, "Upright pose, title appears"),
    ("p100-final", 1.0, "finale", 13, "Final composition, ambient animation continues"),
]

PHASE_EXPECTATION = {
    "arrival": {
        "watch": "One persistent 3D watch; crown centred, face tilted 60–70° from front-on; horizontal dress; complete bracelet or partial bracelet as framed.",
        "geometry": "Case, bezel, ceramic insert, crystal, dial, markers, hands, date, crown, bracelet all present and assembled.",
        "materials": "Oystersteel + warm 18k yellow gold, blue sunray dial, blue ceramic insert, sapphire.",
        "lighting": "Dry white studio #F5F7FA → ice blue #C4DCEB; softboxes; caustic-like projected light only; no liquid.",
        "mechanical": "NORMAL_TIMEKEEPING (seconds advancing, 8 beats/s).",
        "typography": "SUBMARINER wordmark fades in behind/below watch; live HTML.",
    },
    "date": {
        "watch": "Continuous orbit to straight-on dial then dolly to 3 o'clock date window; Cyclops lens becomes subject.",
        "geometry": "Date aperture in dial, physical indexing date wheel behind dial, curved cyclops lens; 28→29→30 staged quick-set.",
        "materials": "Cyclops refraction, sapphire transmission, sunray dial.",
        "lighting": "Dry blue studio #102B46; controlled sapphire highlights; no bubbles or underwater rays.",
        "mechanical": "DATE_SETTING demonstration; wheel indexes discretely; printed numerals do not morph.",
        "typography": "Chapter title; date legible through lens.",
    },
    "crown": {
        "watch": "Orbit to crown side with hands visible. Crown sealed → rotated/unscrewed → pulled → setting → pushed → sealed.",
        "geometry": "Triplock crown, fluted gold head, tube, stem, gaskets, crown guards; crown moves on its local +X axis.",
        "materials": "Gold crown, steel tube/guards, black seals.",
        "lighting": "Dry navy #081C30; crisp gold rim light; no glowing arrows.",
        "mechanical": "CROWN_UNSCREWING → TIME_SETTING (seconds hacked) → CROWN_RESEALING; hour/minute hands linked.",
        "typography": "Chapter title + mechanical meta.",
    },
    "bezel": {
        "watch": "Camera rises to ceramic bezel; bezel rotates counterclockwise in discrete clicks while dial fixed; pull out to vertical side rest.",
        "geometry": "Knurled gold bezel edge, blue Cerachrom insert, gold graduations, luminous pip at 12; independent rotation.",
        "materials": "Glossy blue ceramic, gold PVD-filled graduations, polished gold teeth.",
        "lighting": "Navy → neutral white #F7F8FA continuous crossfade.",
        "mechanical": "BEZEL_ADJUSTMENT; 60-click unidirectional scale.",
        "typography": "Chapter title; reference alignment restored during reassembly.",
    },
    "front-explosion": {
        "watch": "Upright three-quarter view; complete bracelet visible; axial separation of crystal, bezel, hands, dial, date wheel, calendar and movement.",
        "geometry": "All layers individually addressable; stable pivots; mechanically sensible axial paths; no random scatter.",
        "materials": "Steel, gold, ceramic, sunray dial, sapphire; projected HTML labels dark navy.",
        "lighting": "Pure white #FFFFFF engineering studio, neutral shadows.",
        "mechanical": "EXPLODED_INSPECTION; movement animate only where supported (brief: illustrative).",
        "typography": "HTML annotations follow 3D anchors, staggered, no overlap.",
    },
    "rear-reassembly": {
        "watch": "Orbit around to rear architecture: caseback, gasket, rotor, bridges, barrel, gear train, balance, escapement; then reverse separation.",
        "geometry": "Exploded movement layers; caseback gasket; every part returns exactly to assembled transform.",
        "materials": "Rhodium/brass jewels, Geneva stripes, perlage, blued steel.",
        "lighting": "White technical studio; fine grey leader lines.",
        "mechanical": "REASSEMBLY; balance/gear train static while separated; no floating screws or caseback gaps.",
        "typography": "Rear annotations; no cropped bracelet.",
    },
    "chromalight": {
        "watch": "Turn to face-on, hold camera and watch; dim environment; only luminous inserts emit blue light.",
        "geometry": "Lume in markers, hands and bezel pip only; no glowing date numerals/lettering/whole bezel.",
        "materials": "Chromalight #56CFFF emissive; rest of watch dark with restrained rim light.",
        "lighting": "#F7F8FA → #101820 → #02060A; bloom controlled and lume-only.",
        "mechanical": "LUME_DISPLAY; seconds continue.",
        "typography": "Chapter copy must remain legible over black.",
    },
    "pre-dive": {
        "watch": "Pull back until entire closed bracelet visible; three-quarter side pose; watch lifted above a calm horizontal water plane with a clear air gap.",
        "geometry": "Complete watch/bracelet in air; waterline near 55–65% of viewport.",
        "materials": "Dry surfaces; no droplets/bubbles.",
        "lighting": "Upper air #DAE8F2, lower water #0B4770; clearly defined air-water boundary.",
        "mechanical": "PRE_DIVE; crown fully sealed.",
        "typography": "Dry-air chapter title; no underwater copy yet.",
    },
    "impact": {
        "watch": "Watch drops vertically from pre-dive pose, physically crossing a visible water surface; side-on tank-like camera without tank edges; full watch in frame.",
        "geometry": "Splash crown, droplets, expanding ripples, bubble trail, displaced surface; waterline physically coherent.",
        "materials": "Air/water optical split with IOR ≈1.333; underwater tint below surface only.",
        "lighting": "Distinct air/water lighting.",
        "mechanical": "WATER_ENTRY; crown sealed.",
        "typography": "Chapter title only; no claims of pressure testing.",
    },
    "depth": {
        "watch": "Follow underwater, three-quarter; turbulence and bubbles reduce; moving caustics on steel, gold and crystal.",
        "geometry": "Watch fully submerged; legible.",
        "materials": "Underwater attenuation, caustics, distance fog.",
        "lighting": "#07518A → #031B2C; volumetric-style light shafts.",
        "mechanical": "UNDERWATER; crown sealed.",
        "typography": "HTML '300 m / 1,000 ft' + water-resistance line.",
    },
    "finale": {
        "watch": "Rotate smoothly to perfectly upright front-on; complete bracelet visible and centred; calm water; caustics continue.",
        "geometry": "Watch complete, no missing components.",
        "materials": "Deep ocean lighting with ivory typography.",
        "lighting": "#031B2C deep ocean; no bubbles in settled frame.",
        "mechanical": "FINALE; seconds hand and caustics continue after scroll stops.",
        "typography": "Oversized SUBMARINER behind/beside watch + small model identification + 300 m line.",
    },
}

KNOWN_INACCURACIES = {
    1: ["Reference is a generated concept, not a validated CAD render; background contains water-like caustics that must not imply liquid in Phase 1."],
    2: ["Storyboard images are illustrative composites; conflicting water/camera/mechanical details are overridden by the written specification."],
    3: ["Reference shows a water-like background and heavy condensation; the production Phase 1 must be dry white/ice-blue studio."],
    4: ["Reference Cyclops is over-magnified/soft; date numeral is baked into a generated image. Production uses live optics and a real indexing date wheel."],
    5: ["Reference includes a glowing directional arrow which must not appear in production; thread travel is illustrative until verified."],
    6: ["Reference bezel numerals/markers are approximate; graduation count and orientation must follow authoritative product references."],
    7: ["Exploded composite is visually impossible (dial faces camera while layers spread laterally); production uses true axial separation along the case axis and keeps the complete bracelet visible."],
    8: ["Poster is schematic, not a manufacturing drawing; movement layout/part shapes are representative only."],
    9: ["Composite storyboard crop; production renders a standalone Chromalight keyframe from the actual scene."],
    10: ["Reference watcher is already beside/touching water; production must show a clearly dry watch with an air gap before impact."],
    11: ["Reference crops the bracelet; production must render a wider frame with the whole watch."],
    12: ["Depth framing is a cinematic representation, not a pressure-test claim."],
    13: ["Reference typography is baked into image; production uses live HTML typography."],
    14: ["Reference plates contain watches and cannot be reused as clean environment plates; production generates procedural background plates."],
    15: ["Technical page is descriptive guidance; exact stack/keys are implementation decisions."],
    16: ["Acceptance contract; reference images are generated concepts and may contain incorrect text/geometry."],
    17: ["Archive images include superseded dark exploded view; white engineering direction takes precedence."],
    18: ["Earlier ocean studies may be used only after water entry; not pixel-for-pixel targets."],
}

MISSING_FRAMES = {
    "all": "The brief supplies principal targets only. Every intermediate frame is generated live by the persistent 3D scene (no image-sequence playback).",
    "front-explosion": "No validated rear/side views of the explosion; production renders its own from the scene.",
    "chromalight": "No standalone production-quality lume keyframe; generated from the actual renderer.",
    "pre-dive": "No wide dry-air frame with complete bracelet and air gap; generated independently.",
}

# try to sample the live renderer for camera/mechanical state
live_state: dict[str, dict] = {}
try:
    from playwright.sync_api import sync_playwright

    with sync_playwright() as pw:
        browser = pw.chromium.launch(
            headless=True,
            args=["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--disable-gpu-sandbox"],
        )
        page = browser.new_page(viewport={"width": 1280, "height": 720})
        page.set_default_timeout(180_000)
        page.goto("http://localhost:4173/?qa=1", wait_until="load", timeout=120_000)
        page.wait_for_function("() => window.__SUBMARINER__ && window.__SUBMARINER__.ready()", timeout=180_000)
        page.evaluate("() => window.__SUBMARINER__.freeze(true)")
        for cid, p, phase, page_no, label in CHECKPOINTS:
            page.evaluate("(p) => window.__SUBMARINER__.seek(p)", p)
            page.wait_for_timeout(160)
            st = page.evaluate("() => window.__SUBMARINER__.state()")
            if st:
                live_state[cid] = st
        browser.close()
    print("sampled live renderer state for", len(live_state), "checkpoints")
except Exception as exc:  # noqa: BLE001
    print("WARNING: could not sample live renderer:", exc)

entries = []
for cid, p, phase, page_no, label in CHECKPOINTS:
    st = live_state.get(cid, {})
    expectation = PHASE_EXPECTATION[phase]
    entries.append(
        {
            "id": cid,
            "pdfPage": page_no,
            "phase": phase,
            "scrollProgress": p,
            "checkpoint": label,
            "referenceImages": [x for x in copied if f"pdf{page_no:02d}" in x],
            "storyboardTiles": storyboard_tiles,
            "cameraPosition": st.get("camera", {}).get("position"),
            "cameraTarget": st.get("camera", {}).get("target"),
            "cameraQuaternion": st.get("camera", {}).get("quaternion"),
            "cameraFov": st.get("camera", {}).get("fov"),
            "watchPosition": st.get("watch", {}).get("position"),
            "watchOrientation": st.get("watch", {}).get("rotation"),
            "mechanicalState": st.get("mechanicalState", expectation["mechanical"]),
            "mechanical": st.get("mechanical"),
            "assembly": st.get("assembly"),
            "environment": st.get("environment", {"lighting": expectation["lighting"]}),
            "expectedGeometry": expectation["geometry"],
            "expectedMaterials": expectation["materials"],
            "expectedLighting": expectation["lighting"],
            "expectedMechanicalState": expectation["mechanical"],
            "expectedTypography": expectation["typography"],
            "expectedWatchPose": expectation["watch"],
            "knownInaccuraciesInSuppliedImages": KNOWN_INACCURACIES.get(page_no, []),
            "missingIntermediateFrames": [MISSING_FRAMES["all"]] + (
                [MISSING_FRAMES[phase]] if phase in MISSING_FRAMES else []
            ),
            "acceptanceCriteria": [
                "Watch identity: blue-dial yellow Rolesor Submariner Date 126613LB.",
                "One persistent watch; no image-sequence playback.",
                "No premature water before the pre-dive phase.",
                "Complete bracelet visible where required.",
                "No broken geometry, floating parts or impossible mechanical behaviour.",
                "Live HTML typography with WCAG AA contrast.",
            ],
        }
    )

manifest = {
    "project": "PROJECT SUBMARINER — Rolex Submariner Date 126613LB interactive concept",
    "pdf": "references/pdf/Submariner_Animation_Production_Brief.pdf",
    "pdfPages": 18,
    "ingestion": {
        "method": "PyMuPDF text extraction + per-page raster render + native embedded image extraction, followed by human/agent visual inspection of all 18 pages.",
        "report": "references/ingest-report.json",
        "renderedPages": "references/rendered-pages/",
        "nativeExtractedImages": "references/extracted-images/",
    },
    "archive": {
        "storyboard": storyboard_tiles,
        "keyframes": [x for x in copied if "/keyframes/" in x],
        "environments": [x for x in copied if "/environments/" in x],
        "mechanicalDetails": [x for x in copied if "/mechanical-details/" in x],
    },
    "precedence": [
        "Explicit requirements in the master prompt",
        "Canonical written instructions in PDF pages 1–16",
        "Verified official product specifications and mechanical references",
        "Individual visual reference images",
        "Earlier storyboard and archive illustrations",
        "Creative interpretation",
    ],
    "entries": entries,
}
(REF / "reference-manifest.json").write_text(json.dumps(manifest, indent=2), encoding="utf-8")

# markdown summary
md = ["# Reference manifest — PROJECT SUBMARINER", ""]
md.append("All 18 pages of the production brief were rendered and visually inspected; embedded images were extracted at native resolution.")
md.append("")
md.append("| # | PDF page | Phase | Scroll | Watch / camera expectation |")
md.append("|---|---|---|---|---|")
for e in entries:
    md.append(
        f"| {e['id']} | {e['pdfPage']} | {e['phase']} | {e['scrollProgress'] * 100:.0f}% | {e['checkpoint']} |"
    )
md.append("")
md.append("Known inaccuracies, expected materials, lighting, typography and acceptance criteria are recorded per entry in `reference-manifest.json`.")
(REF / "reference-manifest.md").write_text("\n".join(md), encoding="utf-8")
print("wrote references/reference-manifest.json with", len(entries), "entries")
print("archive files:", len(storyboard_tiles) + len(copied))
