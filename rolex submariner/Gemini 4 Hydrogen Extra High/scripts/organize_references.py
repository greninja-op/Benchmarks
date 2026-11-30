import json
import os
import shutil
from PIL import Image


def crop_storyboards():
    os.makedirs("references/storyboard", exist_ok=True)
    os.makedirs("references/keyframes", exist_ok=True)
    os.makedirs("references/environments", exist_ok=True)
    os.makedirs("references/mechanical-details", exist_ok=True)

    # 1. Crop page-02_img-02 (3x2 clean grid, 1774x887)
    im2 = Image.open("references/extracted-images/page-02_img-02_xref-8_1774x887.png")
    w2, h2 = im2.size
    col_w = w2 // 3
    row_h = h2 // 2
    p2_labels = [
        "closing-01-explorer-white",
        "closing-02-reassembly",
        "closing-03-lume-reveal",
        "closing-04-water-entry",
        "closing-05-depth-performance",
        "closing-06-final-reveal",
    ]
    for idx, label in enumerate(p2_labels):
        r = idx // 3
        c = idx % 3
        box = (c * col_w, r * row_h, (c + 1) * col_w if c < 2 else w2, (r + 1) * row_h if r < 1 else h2)
        im2.crop(box).save(f"references/storyboard/{label}.png")

    # 2. Crop page-02_img-01 (4x3 grid inside 1672x941)
    im1 = Image.open("references/extracted-images/page-02_img-01_xref-7_1672x941.png")
    # Grid bounds visually calibrated for 1672x941
    xs = [16, 424, 834, 1244, 1656]
    ys = [138, 370, 602, 834]
    p1_labels = [
        "early-01-the-reveal",
        "early-02-signature-design",
        "early-03-the-date",
        "early-04-the-bezel",
        "early-05-the-crown",
        "early-06-legibility",
        "early-07-the-movement",
        "early-08-exploded-view",
        "early-09-reassembly",
        "early-10-the-dive",
        "early-11-underwater",
        "early-12-the-submariner",
    ]
    for idx, label in enumerate(p1_labels):
        r = idx // 4
        c = idx % 4
        im1.crop((xs[c], ys[r], xs[c + 1], ys[r + 1])).save(f"references/storyboard/{label}.png")

    # 3. Copy canonical keyframes, environments, mechanical details
    copy_map = [
        ("references/extracted-images/page-03_img-01_xref-11_1774x887.png", "references/keyframes/phase-01-arrival-hero.png"),
        ("references/extracted-images/page-04_img-01_xref-13_1774x887.png", "references/keyframes/phase-02-date-cyclops.png"),
        ("references/extracted-images/page-05_img-01_xref-15_1774x887.png", "references/keyframes/phase-03-crown-setting.png"),
        ("references/extracted-images/page-06_img-01_xref-17_1774x887.png", "references/keyframes/phase-04-bezel-rotation.png"),
        ("references/extracted-images/page-07_img-01_xref-19_1774x887.png", "references/keyframes/phase-05-front-exploded.png"),
        ("references/extracted-images/page-08_img-01_xref-21_1199x1312.png", "references/mechanical-details/phase-06-anatomy-poster.png"),
        ("references/extracted-images/page-09_img-01_xref-23_592x443.jpeg", "references/keyframes/phase-07-chromalight-lume.jpg"),
        ("references/extracted-images/page-10_img-01_xref-25_1199x1312.png", "references/keyframes/phase-08-pre-dive-orientation.png"),
        ("references/extracted-images/page-11_img-01_xref-27_1672x941.png", "references/keyframes/phase-09-water-impact.png"),
        ("references/extracted-images/page-12_img-01_xref-29_1774x887.png", "references/keyframes/phase-10-depth-performance.png"),
        ("references/extracted-images/page-13_img-01_xref-31_1086x1448.png", "references/keyframes/phase-11-final-signature.png"),
        ("references/extracted-images/page-14_img-03_xref-33_941x1672.png", "references/environments/env-ocean-caustics-target.png"),
        ("references/extracted-images/page-01_img-01_xref-4_1774x887.png", "references/environments/env-white-studio-target.png"),
        ("references/extracted-images/page-09_img-01_xref-23_592x443.jpeg", "references/environments/env-black-lume-target.jpg"),
        ("references/extracted-images/page-17_img-01_xref-41_946x1536.png", "references/mechanical-details/product-full-front.png"),
        ("references/extracted-images/page-17_img-03_xref-42_2172x724.png", "references/mechanical-details/exploded-white-full.png"),
        ("references/extracted-images/page-17_img-05_xref-44_1774x887.png", "references/mechanical-details/dial-hands-bezel-macro.png"),
        ("references/extracted-images/page-17_img-06_xref-45_1672x941.png", "references/mechanical-details/cyclops-date-macro.png"),
    ]
    for src, dst in copy_map:
        if os.path.exists(src):
            shutil.copy2(src, dst)

    # Also copy PDF into references/pdf/ for completeness (skip if unnecessary? spec mentions references/pdf/)
    # Keep a metadata pointer file rather than duplicating 85MB binary unless needed, wait let's check size
    manifest = build_manifest()
    with open("references/reference-manifest.json", "w", encoding="utf-8") as f:
        json.dump(manifest, f, indent=2, ensure_ascii=False)
    print("Storyboards cropped, references organized, reference-manifest.json written.")


def build_manifest():
    return {
        "project": "Rolex Submariner Date 126613LB — Scroll-Driven 3D Product Film",
        "primarySpec": "Submariner_Animation_Production_Brief.pdf",
        "pageCount": 18,
        "watchSpec": {
            "reference": "126613LB",
            "caseDiameterMeters": 0.041,
            "caseThicknessMeters": 0.0125,
            "lugToLugMeters": 0.048,
            "lugWidthMeters": 0.021,
            "materials": ["904L Oystersteel", "18ct Yellow Gold (Rolesor)", "Blue Cerachrom Ceramic", "Sapphire Crystal (IOR ~1.76)", "Chromalight (#56CFFF)"],
            "calibre": "Calibre 3235 (representative mechanical visualization, 28,800 vph / 4 Hz, ~70 h power reserve)",
            "waterResistance": "300 m / 1,000 ft"
        },
        "pages": [
            {
                "pdfPage": 1,
                "imageId": "page-01_img-01_xref-4_1774x887.png",
                "phase": "MANDATE_HERO_TARGET",
                "scrollPercentage": [0.0, 1.0],
                "camera": {"description": "Low 3/4 side-front hero angle looking slightly down (~22 deg elevation), crown centered facing camera, 60-70 deg from face-on"},
                "watchPose": {"orientation": "Horizontal, 12 o'clock away/back, 6 o'clock toward foreground/left, crown facing camera (+Z)"},
                "expectedGeometry": "41mm Oyster case, sculpted crown guards, fluted yellow gold Triplock crown with 5-prong emblem & 3 dots, brushed/chamfered lugs, Oyster bracelet extending off frame edges",
                "expectedMaterials": "Brushed steel top lugs, mirror steel flanks, warm 18ct gold bezel teeth & crown & center bracelet links, deep glossy blue ceramic bezel, sunray blue dial, refractive sapphire + Cyclops",
                "backgroundAndLighting": "Dry white studio #F5F7FA to ice blue #C4DCEB, softbox overhead reflections, faint caustic-like floor projection, NO liquid",
                "mechanicalState": "NORMAL_TIMEKEEPING",
                "expectedTypography": "Centered campaign heading SUBMARINER (widely tracked refined high-contrast serif, 0.14-0.24em tracking), dark text #10283B",
                "knownInaccuracies": ["Bezel triangle rotated near 10 o'clock in AI hero image; canonical bezel starts aligned at 12 o'clock"],
                "missingIntermediateFrames": ["0% below-viewport initial frame", "3% halfway entrance"],
                "acceptanceCriteria": ["Single persistent 3D watch", "Dry white studio, no water", "1.2-1.6s smooth load-driven rise", "No replay on return to top"]
            },
            {
                "pdfPage": 2,
                "imageId": "page-02_img-01_xref-7_1672x941.png, page-02_img-02_xref-8_1774x887.png",
                "phase": "MASTER_STORYBOARD",
                "scrollPercentage": [0.0, 1.0],
                "camera": {"description": "12-panel early storyboard + 6-panel closing storyboard"},
                "watchPose": {"orientation": "Canonical sequence across 11 phases"},
                "expectedGeometry": "Full persistent Submariner Date 126613LB",
                "expectedMaterials": "Rolesor steel/gold, blue Cerachrom, sunray dial, Chromalight",
                "backgroundAndLighting": "White studio -> blue -> navy -> engineering white -> lume black -> air/water split -> deep ocean",
                "mechanicalState": "ALL_STATES",
                "expectedTypography": "Editorial storyboard flow; live HTML overlays in production",
                "knownInaccuracies": ["Early panel 01-05 have underwater-like caustic backgrounds; panel 08 dark exploded view is superseded by closing panel 01 white exploded view; panel 03 lume accidentally lights ROLEX text"],
                "missingIntermediateFrames": ["All continuous transitions between storyboard keyframes"],
                "acceptanceCriteria": ["Written brief overrides conflicting storyboard water, camera, or mechanical details"]
            },
            {
                "pdfPage": 3,
                "imageId": "page-03_img-01_xref-11_1774x887.png",
                "phase": "PHASE_01_ARRIVAL",
                "scrollPercentage": [0.0, 0.10],
                "camera": {"description": "Centered on crown, face tilted 60-70 deg from front-on, partial bracelet extending beyond edges"},
                "watchPose": {"orientation": "Horizontal, rises smoothly from below viewport over 1.2-1.6s ease-out on load"},
                "expectedGeometry": "Crown centered with 3-dot emblem, crown guards, lugs, bezel knurling, sapphire, Cyclops, dial, partial Oyster bracelet",
                "expectedMaterials": "Crisp gold rim highlights on crown and bezel flutes, brushed steel lugs, sunray dial",
                "backgroundAndLighting": "Dry white #F5F7FA to ice blue #C4DCEB, softboxes, faint projected caustic-like floor light only, NO liquid",
                "mechanicalState": "NORMAL_TIMEKEEPING",
                "expectedTypography": "SUBMARINER fades in behind watch, then holds",
                "knownInaccuracies": ["Bezel rotated off 12 in concept image; align bezel to 12"],
                "missingIntermediateFrames": ["0% below viewport", "3% halfway rise", "8% pre-orbit transition"],
                "acceptanceCriteria": ["Checkpoints 0%, 3%, 6%, 10%", "8-bps seconds hand ticking continuously", "Does not replay load rise when scrolling back to top"]
            },
            {
                "pdfPage": 4,
                "imageId": "page-04_img-01_xref-13_1774x887.png",
                "phase": "PHASE_02_DATE_OPTICS",
                "scrollPercentage": [0.10, 0.18],
                "camera": {"description": "Orbits smoothly to front-on full dial at 10%, then dollies tightly toward 3 o'clock date window / Cyclops lens"},
                "watchPose": {"orientation": "Dial facing camera"},
                "expectedGeometry": "Sapphire crystal, convex rounded-rectangular Cyclops lens at 3 o'clock, sunray dial, hands, engraved rehaut, date window, physical date disc behind dial",
                "expectedMaterials": "Sapphire IOR ~1.76 with real transmission & Cyclops magnification/edge distortion; radial sunray blue dial",
                "backgroundAndLighting": "Dry blue studio #102B46, controlled sapphire highlights, NO bubbles or underwater rays",
                "mechanicalState": "DATE_SETTING",
                "expectedTypography": "Minimal caption on Cyclops 2.5x magnification and calendar disc",
                "knownInaccuracies": ["Do not enlarge date text via flat texture scaling; magnify through real Cyclops refraction/optical geometry"],
                "missingIntermediateFrames": ["10% full dial", "12% date centered", "14% 28->29 indexing", "16% 29->30 indexing"],
                "acceptanceCriteria": ["Checkpoints 10%, 12%, 14%, 16%, 18%", "Physical date disc indexing behind dial (28->29->30)", "No numeral morphing"]
            },
            {
                "pdfPage": 5,
                "imageId": "page-05_img-01_xref-15_1774x887.png",
                "phase": "PHASE_03_CROWN_SETTING",
                "scrollPercentage": [0.18, 0.30],
                "camera": {"description": "Orbits to crown side (right side) while keeping dial & hands visible in upper-left/left of frame"},
                "watchPose": {"orientation": "Three-quarter crown macro"},
                "expectedGeometry": "Gold Triplock crown, threaded steel crown tube, sealing O-rings, stem, crown guards, bezel edge, visible hands on dial",
                "expectedMaterials": "Hard warm rim lighting on fluted gold crown, polished/brushed steel crown guards and threaded tube",
                "backgroundAndLighting": "Dry navy #081C30, NO glowing directional arrow from reference image",
                "mechanicalState": "CROWN_UNSCREWING -> TIME_SETTING -> CROWN_RESEALING -> NORMAL_TIMEKEEPING",
                "expectedTypography": "Restrained annotation describing Triplock waterproof system & time setting",
                "knownInaccuracies": ["Reference shows glowing blue arrow overlay — MUST NOT be added; animate actual 3D crown geometry"],
                "missingIntermediateFrames": ["18% sealed", "21% unscrewed", "23% pulled out", "26% turning crown & moving hands", "28% resealed"],
                "acceptanceCriteria": ["Checkpoints 18%, 21%, 23%, 26%, 28%, 30%", "Seconds hand halts only during TIME_SETTING", "Minute & hour hands move linked to crown rotation", "Normal timekeeping resumes at 30%"]
            },
            {
                "pdfPage": 6,
                "imageId": "page-06_img-01_xref-17_1774x887.png",
                "phase": "PHASE_04_BEZEL_TRANSITION",
                "scrollPercentage": [0.30, 0.36],
                "camera": {"description": "Moves upward to 12 o'clock ceramic bezel macro at 30%, then orbits & widens to vertical side-rest slightly right of center at 36%"},
                "watchPose": {"orientation": "Macro 12 o'clock -> vertical upright 3/4 side-rest pose with complete bracelet visible"},
                "expectedGeometry": "Bezel carrier, 120-tooth gold knurling, blue Cerachrom insert, gold-filled graduations, luminous pip, rehaut, full watch + bracelet by 36%",
                "expectedMaterials": "Glossy ceramic bezel, metallic gold engraved numerals, dry studio navy transitioning continuously to neutral white #F7F8FA",
                "backgroundAndLighting": "Navy #081C30 continuously brightening to neutral white #F7F8FA (no abrupt swap)",
                "mechanicalState": "BEZEL_ADJUSTMENT",
                "expectedTypography": "Bezel unidirectional 120-click precision note",
                "knownInaccuracies": ["Indicator returns smoothly via permissible rotation or clean reset before engineering phase"],
                "missingIntermediateFrames": ["30% bezel macro", "32% incremental CCW clicks", "34% orbit and widen", "36% vertical side rest"],
                "acceptanceCriteria": ["Checkpoints 30%, 32%, 34%, 36%", "Bezel rotates counterclockwise in discrete increments independently of dial/case/crystal", "Full bracelet visible at 36%"]
            },
            {
                "pdfPage": 7,
                "imageId": "page-07_img-01_xref-19_1774x887.png",
                "phase": "PHASE_05_FRONT_EXPLODED",
                "scrollPercentage": [0.36, 0.49],
                "camera": {"description": "Upright three-quarter side perspective keeping entire bracelet and exploded stack in frame"},
                "watchPose": {"orientation": "Vertical upright, dial facing left/front-left, case & bracelet on right"},
                "expectedGeometry": "Axial separation of crystal+cyclops, crystal gasket, bezel carrier+insert+pip, hands stack, dial+markers, dial retaining ring, date disc, calendar mechanism, gear train/escapement/balance, barrel/bridges, rotor, mainplate, spacer, middle case, caseback gasket, caseback, tube/seals/stem/crown, full Oyster bracelet+clasp",
                "expectedMaterials": "White studio lighting, crisp metallic edges, rhodium-plated movement bridges with Côtes de Genève / perlage texture, ruby jewels, gold gears & rotor accent, matte black gaskets",
                "backgroundAndLighting": "Pure white #FFFFFF, soft neutral studio shadows, dark navy #10283B labels, NO water or caustics",
                "mechanicalState": "EXPLODED_INSPECTION",
                "expectedTypography": "Projected 3D anchor HTML labels with fine grey leader lines, staggered non-overlapping appearance",
                "knownInaccuracies": ["Page 7 concept still has slight blue floor tint; Page 17 dark exploded view is superseded; maintain pure white #FFFFFF"],
                "missingIntermediateFrames": ["36% assembled", "39% crystal/bezel release", "42% hands/dial/calendar", "46% full front separation"],
                "acceptanceCriteria": ["Checkpoints 36%, 39%, 42%, 46%, 49%", "Complete bracelet visible", "Logical axial separation, zero random scatter", "Readable non-overlapping projected HTML labels"]
            },
            {
                "pdfPage": 8,
                "imageId": "page-08_img-01_xref-21_1199x1312.png",
                "phase": "PHASE_06_REAR_AND_REASSEMBLY",
                "scrollPercentage": [0.49, 0.59],
                "camera": {"description": "Orbits around rear of separated watch (49-54%), then follows full reverse reassembly back to vertical side rest at 59%"},
                "watchPose": {"orientation": "Rear 3/4 exploded -> returns to vertical side rest"},
                "expectedGeometry": "Caseback, caseback gasket, perpetual rotor, movement bridges, barrel, gear train, balance wheel & hairspring, escapement, retaining fasteners",
                "expectedMaterials": "White technical studio, brushed/perlage steel plates, gold gear wheels, synthetic ruby jewels, black rubber gaskets",
                "backgroundAndLighting": "Pure white technical studio #FFFFFF/#F7F8FA, NO water, fine grey leader lines",
                "mechanicalState": "EXPLODED_INSPECTION -> REASSEMBLY -> NORMAL_TIMEKEEPING",
                "expectedTypography": "Rear architecture technical callouts (Calibre 3235, 70h power reserve, Parachrom hairspring / Chronergy escapement)",
                "knownInaccuracies": ["Supplied poster is schematic, not a CAD manufacturing drawing; agent creates dedicated rear exploded keyframe from real 3D renderer"],
                "missingIntermediateFrames": ["49% rear approach", "52% rear detail", "55% reverse separation", "58% all parts seated"],
                "acceptanceCriteria": ["Checkpoints 49%, 52%, 55%, 58%, 59%", "Reverse exact assembly paths", "Zero residual offsets, gaps, or floating screws at 58-59%", "Crown sealed"]
            },
            {
                "pdfPage": 9,
                "imageId": "page-09_img-01_xref-23_592x443.jpeg",
                "phase": "PHASE_07_CHROMALIGHT",
                "scrollPercentage": [0.59, 0.72],
                "camera": {"description": "Turns from vertical side rest to straight-on medium framing, holds stationary while lighting dims and returns"},
                "watchPose": {"orientation": "Straight-on vertical face-on pose"},
                "expectedGeometry": "Fully reassembled watch",
                "expectedMaterials": "Environment dims #F7F8FA -> #101820 -> #02060A; ONLY luminous inserts (hour markers, hour hand, minute hand, seconds dot, bezel pip) emit ice blue #56CFFF with restrained bloom",
                "backgroundAndLighting": "Gradual white-to-black studio transition, then rises toward pre-dive",
                "mechanicalState": "LUME_DISPLAY",
                "expectedTypography": "Subtle Chromalight display caption",
                "knownInaccuracies": ["Cropped storyboard ref glows on ROLEX text; spec forbids glowing lettering, date numerals, whole bezel, case, or bracelet"],
                "missingIntermediateFrames": ["59% bright front", "63% halfway dim", "67% black lume", "70% hold with ticking seconds"],
                "acceptanceCriteria": ["Checkpoints 59%, 63%, 67%, 70%, 72%", "Standalone full-res renderer keyframe", "Lume strictly confined to inserts", "Seconds hand keeps ticking"]
            },
            {
                "pdfPage": 10,
                "imageId": "page-10_img-01_xref-25_1199x1312.png",
                "phase": "PHASE_08_PRE_DIVE",
                "scrollPercentage": [0.72, 0.80],
                "camera": {"description": "Pulls back wide so complete closed bracelet fits in frame; horizontal waterline sits near 55-65% of viewport"},
                "watchPose": {"orientation": "Three-quarter upright side pose suspended strictly in dry air with visible air gap above calm water plane"},
                "expectedGeometry": "Complete watch + full closed Oyster bracelet & clasp",
                "expectedMaterials": "Dry studio lighting returning, crown strictly sealed",
                "backgroundAndLighting": "Upper air #DAE8F2 soft white-blue gradient; lower water #0B4770; crisp flat horizontal air-water boundary; ZERO splashes/bubbles/droplets",
                "mechanicalState": "PRE_DIVE",
                "expectedTypography": "Pre-dive preparation caption",
                "knownInaccuracies": ["Reference image crops bracelet and shows water background behind watch; MUST create new wide dry pre-dive frame with visible air gap"],
                "missingIntermediateFrames": ["72% bright dry studio", "75% wide side view", "77% water plane revealed", "80% watch poised above surface"],
                "acceptanceCriteria": ["Checkpoints 72%, 75%, 77%, 80%", "Entire bracelet visible", "Visible gap between lowest bracelet point and water", "No premature water/droplets/bubbles"]
            },
            {
                "pdfPage": 11,
                "imageId": "page-11_img-01_xref-27_1672x941.png",
                "phase": "PHASE_09_WATER_IMPACT",
                "scrollPercentage": [0.80, 0.87],
                "camera": {"description": "Side-on aquarium-like camera composition without tank edges, wide enough to keep complete watch and bracelet in frame"},
                "watchPose": {"orientation": "Three-quarter dive orientation dropping downward across air/water surface"},
                "expectedGeometry": "Full watch + bracelet + procedural displaced water surface + splash crown + deterministic ripple rings + droplets + bubble trail",
                "expectedMaterials": "Distinct air vs underwater lighting; water IOR ~1.333; underwater portions receive color absorption and refraction; above-water portion stays dry/in-air",
                "backgroundAndLighting": "Split air (#DAE8F2 -> ocean blue surface) and underwater (#07518A) optical regions; no tank edges",
                "mechanicalState": "WATER_ENTRY",
                "expectedTypography": "Minimal impact narrative label",
                "knownInaccuracies": ["Reference image crops bottom bracelet; render wider framing keeping full bracelet visible"],
                "missingIntermediateFrames": ["80% above water", "82% first contact", "84% partial immersion", "87% complete immersion"],
                "acceptanceCriteria": ["Checkpoints 80%, 82%, 84%, 87%", "Physically coherent waterline split across watch", "Fully reversible deterministic splash/ripples/particles"]
            },
            {
                "pdfPage": 12,
                "imageId": "page-12_img-01_xref-29_1774x887.png",
                "phase": "PHASE_10_UNDERWATER_DEPTH",
                "scrollPercentage": [0.87, 0.95],
                "camera": {"description": "Follows watch descending in controlled 3/4 orientation, keeping entire watch & dial legible"},
                "watchPose": {"orientation": "Three-quarter underwater descent, beginning frontal rotation at 95%"},
                "expectedGeometry": "Complete watch + bracelet + volumetric light rays + dissipating bubble trail",
                "expectedMaterials": "Dynamic projected caustics across steel, gold, and crystal; distance fog; ocean blue #07518A -> deep navy #031B2C",
                "backgroundAndLighting": "Volumetric-style underwater shafts and caustic patterns; restrained bubble density",
                "mechanicalState": "UNDERWATER",
                "expectedTypography": "Live HTML: '300 m / 1,000 ft' and 'WATER RESISTANCE' plus restrained feature specs (Oyster Case, Triplock Crown, Dive-Ready)",
                "knownInaccuracies": ["Cinematic representation of depth rating only, not literal 300m pressure test"],
                "missingIntermediateFrames": ["87% underwater turbulence", "90% depth text fade in", "93% calm caustics", "95% begin frontal rotation"],
                "acceptanceCriteria": ["Checkpoints 87%, 90%, 93%, 95%", "Live HTML typography with WCAG AA contrast", "Readable dial & moving caustics"]
            },
            {
                "pdfPage": 13,
                "imageId": "page-13_img-01_xref-31_1086x1448.png",
                "phase": "PHASE_11_FINAL_SIGNATURE",
                "scrollPercentage": [0.95, 1.00],
                "camera": {"description": "Smooth upright frontal framing centering complete watch & full Oyster bracelet"},
                "watchPose": {"orientation": "Perfectly upright front-on pose"},
                "expectedGeometry": "Complete watch + full vertical bracelet + subtle seabed/caustic light plane below",
                "expectedMaterials": "Deep ocean #031B2C with soft blue highlights and slow moving caustics; zero distracting bubbles at 100%",
                "backgroundAndLighting": "Calm deep ocean #031B2C, soft overhead rays, subtle moving caustics",
                "mechanicalState": "FINALE",
                "expectedTypography": "Widely tracked refined serif SUBMARINER (warm ivory #F4F5F2) with subtle reference 126613LB and 300 m / 1,000 ft line",
                "knownInaccuracies": ["Reference shows watch centered above text or beside text; keep watch uncropped and title legible without obscuring dial"],
                "missingIntermediateFrames": ["95% 3/4 underwater", "97% halfway to front", "99% upright + title", "100% settled ambient motion"],
                "acceptanceCriteria": ["Checkpoints 95%, 97%, 99%, 100%", "Ambient seconds hand + calm caustics + gentle water shimmer continue indefinitely after scroll stops"]
            },
            {
                "pdfPage": 14,
                "imageId": "page-14_img-03_xref-33_941x1672.png, page-01_img-01_xref-4_1774x887.png, page-09_img-01_xref-23_592x443.jpeg",
                "phase": "ENVIRONMENTS_AND_TYPOGRAPHY",
                "scrollPercentage": [0.0, 1.0],
                "camera": {"description": "Clean background plates for Environments A-E"},
                "watchPose": {"orientation": "None (clean background-only plates)"},
                "expectedGeometry": "Procedural sky/studio/water environments",
                "expectedMaterials": "Procedural HDR softboxes, noise-based projected caustics, water normal map, depth fog",
                "backgroundAndLighting": "5 environment states interpolated smoothly",
                "mechanicalState": "N/A",
                "expectedTypography": "High-contrast serif (Bodoni Moda) + restrained sans (Inter), tracking 0.14-0.24em, #10283B dark, #F4F5F2 ivory, #CBA66A gold accent only",
                "knownInaccuracies": ["Existing white/black target photos contain watches; agent renders clean background-only plates"],
                "missingIntermediateFrames": ["Clean plates for white studio, dry navy studio, pure white engineering, black lume, air/water split, deep underwater"],
                "acceptanceCriteria": ["Continuous parameter interpolation", "WCAG AA contrast"]
            },
            {
                "pdfPage": 15,
                "imageId": "none (technical specification)",
                "phase": "RENDER_ARCHITECTURE",
                "scrollPercentage": [0.0, 1.0],
                "camera": {"description": "Continuous spline paths, quaternion slerp, single canvas pinned across 12-16 vh"},
                "watchPose": {"orientation": "Single persistent watchRoot in meters (case 0.041)"},
                "expectedGeometry": "Parametric mesh generators + named nodes + instanced links/fasteners",
                "expectedMaterials": "PBR metalness/roughness, anisotropic steel, gold, blue ceramic, sunray GLSL, dielectric sapphire IOR 1.76",
                "backgroundAndLighting": "WebGL2 baseline, adaptive DPR, capped particles, controlled bloom only for lume",
                "mechanicalState": "Deterministic state derived from normalized p=0..1 + separate elapsed-time clock",
                "expectedTypography": "Reduced motion static chapter poses fallback",
                "knownInaccuracies": [],
                "missingIntermediateFrames": [],
                "acceptanceCriteria": ["60fps desktop target, 30fps mobile target", "GSAP ScrollTrigger scrub ~0.4-0.7s", "Reversible seeking"]
            },
            {
                "pdfPage": 16,
                "imageId": "none (implementation contract)",
                "phase": "ACCEPTANCE_CONTRACT",
                "scrollPercentage": [0.0, 1.0],
                "camera": {"description": "Full checkpoint capture at 1920x1080 and 1080x1920"},
                "watchPose": {"orientation": "All required nodes present with transform manifest"},
                "expectedGeometry": "watchRoot, case, caseback, caseGasket, crystal, cyclops, bezelCarrier, bezelInsert, pip, dial, hourHand, minuteHand, secondsHand, dateDisc, crown, stem, tube, seals, mainplate, calendar, barrel, gearTrain, balance, escapement, bridges, rotor, braceletLinks, clasp",
                "expectedMaterials": "No material discontinuities",
                "backgroundAndLighting": "No premature water",
                "mechanicalState": "Strict mechanical rules enforced",
                "expectedTypography": "No unreadable labels",
                "knownInaccuracies": [],
                "missingIntermediateFrames": ["All p=0.0, 0.1, ..., 1.0 plus sub-checkpoints and midpoints"],
                "acceptanceCriteria": ["Browser tests across checkpoints, reverse scroll, resize, keyboard, reduced-motion, slow GPU"]
            },
            {
                "pdfPage": 17,
                "imageId": "page-17_img-01..06",
                "phase": "PRODUCT_AND_ENGINEERING_ARCHIVE",
                "scrollPercentage": [0.0, 1.0],
                "camera": {"description": "Front full watch photo, white full exploded diagram, macro dial/bezel/cyclops refs"},
                "watchPose": {"orientation": "Front canonical identity reference"},
                "expectedGeometry": "Exact proportions for lugs, bezel teeth, dial indices, Mercedes hands, Cyclops, exploded stack",
                "expectedMaterials": "Canonical material target for sunray blue dial, Rolesor, Cerachrom",
                "backgroundAndLighting": "Dark exploded view superseded by white engineering direction",
                "mechanicalState": "N/A",
                "expectedTypography": "Dial print layout reference",
                "knownInaccuracies": ["Dark exploded view superseded by white studio direction"],
                "missingIntermediateFrames": [],
                "acceptanceCriteria": ["Primary hardware identity reference"]
            },
            {
                "pdfPage": 18,
                "imageId": "page-18_img-01..06",
                "phase": "OCEAN_IMPACT_ARCHIVE",
                "scrollPercentage": [0.80, 1.00],
                "camera": {"description": "Early ocean impact, immersion, underwater caustics and 9-panel storyboard"},
                "watchPose": {"orientation": "Underwater 3/4 and upright dive references"},
                "expectedGeometry": "Splash, bubbles, caustics, water plane",
                "expectedMaterials": "Underwater optical attenuation & caustic highlights",
                "backgroundAndLighting": "Use underwater studies ONLY after water entry (p >= 0.80)",
                "mechanicalState": "WATER_ENTRY -> UNDERWATER -> FINALE",
                "expectedTypography": "Early storyboard reference only",
                "knownInaccuracies": ["Some images show watch cropped or premature caustics in early phases"],
                "missingIntermediateFrames": [],
                "acceptanceCriteria": ["Water effects strictly gated to p >= 0.77 water plane / p >= 0.80 entry"]
            }
        ]
    }


if __name__ == "__main__":
    crop_storyboards()
