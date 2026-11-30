import json

manifest = {
    "title": "Rolex Submariner Date 126613LB - Production Reference Specification Manifest",
    "version": "1.0.0",
    "modelReference": "Rolex Submariner Date 126613LB (Yellow Rolesor: Oystersteel and 18ct Yellow Gold, Royal Blue dial, Blue Cerachrom bezel)",
    "phases": [
        {
            "pdfPage": 3,
            "phase": "PHASE 01 — Arrival in the studio",
            "scrollPercentageRange": "0% - 10%",
            "keyCheckpoints": [
                {"progress": 0.00, "description": "Watch starts below viewport, entrance begins (agent created)"},
                {"progress": 0.03, "description": "Halfway rise, easing into frame"},
                {"progress": 0.06, "description": "Settled hero composition, horizontal watch, crown centered"},
                {"progress": 0.10, "description": "Orbit begins toward dial"}
            ],
            "cameraPose": {
                "position": [0.0, 0.02, 0.18],
                "target": [0.0, 0.0, 0.0],
                "fov": 30.0,
                "notes": "Face tilted 60-70 degrees from front-on, crown centered, partial bracelet visible"
            },
            "watchPose": {
                "position": [0.0, 0.0, 0.0],
                "rotation": [0.35, -0.65, 0.2],
                "notes": "Horizontal orientation, crown centered, seconds ticking"
            },
            "expectedGeometry": "Full Oyster case 41mm, yellow gold knurled bezel edge, blue Cerachrom insert, Oyster bracelet with polished gold center links, Triplock crown, sapphire crystal",
            "expectedMaterials": "Brushed Oystersteel, polished 18ct yellow gold, deep blue Cerachrom ceramic, royal blue sunray dial, antireflective sapphire",
            "backgroundAndLighting": "Dry white studio (#F5F7FA) to ice blue (#C4DCEB) gradient; softboxes, faint caustic-inspired projected light; no liquid",
            "mechanicalState": "NORMAL_TIMEKEEPING (continuous 8 ticks/sec seconds hand motion)",
            "expectedTypography": "SUBMARINER fades in behind/beside watch in refined Bodoni Moda serif, ivory/dark navy, tracking 0.14-0.24em",
            "knownInaccuraciesInSuppliedImage": "Generated concept image shows approximate bracelet link proportions; CAD geometry must adhere to genuine Oyster bracelet structure",
            "missingIntermediateFrames": ["0% below frame", "3% rising intermediate", "6% settled hero"],
            "acceptanceCriteria": "Load entrance 1.2-1.6s ease-out; does not replay on re-scroll to top; persistent 3D model; seconds hand ticking"
        },
        {
            "pdfPage": 4,
            "phase": "PHASE 02 — Date and sapphire optics",
            "scrollPercentageRange": "10% - 18%",
            "keyCheckpoints": [
                {"progress": 0.10, "description": "Full dial, straight-on view"},
                {"progress": 0.12, "description": "Dolly toward 3 o'clock, Cyclops lens enters center focus"},
                {"progress": 0.14, "description": "Date indices from 28 to 29 (staged quick-set jump)"},
                {"progress": 0.16, "description": "Date indices from 29 to 30"},
                {"progress": 0.18, "description": "Pull back toward crown"}
            ],
            "cameraPose": {
                "position": [0.02, 0.0, 0.08],
                "target": [0.015, 0.0, 0.0],
                "fov": 24.0,
                "notes": "Macro framing on Cyclops lens and date window at 3 o'clock"
            },
            "watchPose": {
                "position": [0.0, 0.0, 0.0],
                "rotation": [0.0, 0.0, 0.0],
                "notes": "Straight-on face presentation"
            },
            "expectedGeometry": "Flat sapphire crystal, raised Cyclops lens with realistic convex curvature, date window aperture with white date disc underneath",
            "expectedMaterials": "Sapphire IOR ~1.76, physical refraction, subtle edge dispersion, crisp numerals on crisp white date disc",
            "backgroundAndLighting": "Dry blue studio #102B46; localized specular highlights on crystal bevel and gold indices; no bubbles or rays",
            "mechanicalState": "DATE_SETTING (discrete indexing jump of date disc behind dial aperture; do not morph numerals)",
            "expectedTypography": "Date numerals 28 -> 29 -> 30; clean technical annotations if present",
            "knownInaccuraciesInSuppliedImage": "Reference graphic uses 2D magnification trick; 3D model must demonstrate true refractive magnification through curved Cyclops lens",
            "missingIntermediateFrames": ["12% date entry", "14% jump 28->29", "16% jump 29->30"],
            "acceptanceCriteria": "Date disc physically rotates behind dial; Cyclops physically magnifies without double refraction glitches"
        },
        {
            "pdfPage": 5,
            "phase": "PHASE 03 — Crown and time adjustment",
            "scrollPercentageRange": "18% - 30%",
            "keyCheckpoints": [
                {"progress": 0.18, "description": "Sealed crown, camera orbits to crown side (hands still visible)"},
                {"progress": 0.21, "description": "Crown rotates counter-clockwise and pops out to position 1 (unscrewed)"},
                {"progress": 0.23, "description": "Crown pulled outward to time-setting position (position 2)"},
                {"progress": 0.26, "description": "Crown rotates, seconds hand halted (hack), hour and minute hands turn in sync (12:1 gear ratio)"},
                {"progress": 0.28, "description": "Crown pushed back inward and screwed down to seal"},
                {"progress": 0.30, "description": "Crown fully resealed, normal timekeeping resumes"}
            ],
            "cameraPose": {
                "position": [0.08, 0.01, 0.09],
                "target": [0.02, 0.0, 0.0],
                "fov": 26.0,
                "notes": "Crown side angle, retaining clear visibility of dial hands"
            },
            "watchPose": {
                "position": [0.0, 0.0, 0.0],
                "rotation": [0.1, 0.75, -0.05],
                "notes": "Angled to showcase crown tube, O-ring gasket, crown guards, and hand rotation"
            },
            "expectedGeometry": "Triplock winding crown with Rolex coronet and three dots, threaded crown tube, visible O-ring gasket, crown guards",
            "expectedMaterials": "Polished 18ct yellow gold crown, brushed steel crown guards, black rubber seal O-ring",
            "backgroundAndLighting": "Dry navy studio #081C30; crisp rim light on gold crown knurling, soft steel anisotropic reflections",
            "mechanicalState": "CROWN_UNSCREWING -> TIME_SETTING -> CROWN_RESEALING -> NORMAL_TIMEKEEPING",
            "expectedTypography": "Technical callouts: 'TRIPLOCK SCREW-DOWN CROWN', 'STOP-SECONDS FOR PRECISE TIME SETTING'",
            "knownInaccuraciesInSuppliedImage": "Reference image has glowing overlay arrows; animate real physical geometry instead of glowing 2D vectors",
            "missingIntermediateFrames": ["21% unscrewed stem", "23% pulled position", "26% hand rotation in progress", "28% reseal thread"],
            "acceptanceCriteria": "Seconds halts during position 2; minute and hour hands move in precise 12:1 ratio; crown moves along local stem axis"
        },
        {
            "pdfPage": 6,
            "phase": "PHASE 04 — Ceramic bezel and transition to engineering",
            "scrollPercentageRange": "30% - 36%",
            "keyCheckpoints": [
                {"progress": 0.30, "description": "Bezel macro close-up, fluted knurling and Cerachrom insert"},
                {"progress": 0.32, "description": "Bezel rotates counter-clockwise in discrete 120-click increments"},
                {"progress": 0.34, "description": "Orbit begins, camera widens"},
                {"progress": 0.36, "description": "Complete watch reaches vertical side-rest position, full bracelet in frame"}
            ],
            "cameraPose": {
                "position": [0.0, 0.06, 0.12],
                "target": [0.0, 0.02, 0.0],
                "fov": 25.0,
                "notes": "Upward oblique looking at top bezel knurling, then dollying out to full vertical silhouette"
            },
            "watchPose": {
                "position": [0.02, 0.0, 0.0],
                "rotation": [0.0, 1.45, 0.0],
                "notes": "Transitions to vertical side-rest position"
            },
            "expectedGeometry": "Unidirectional 60-minute rotatable bezel, Cerachrom insert with platinum/gold PVD coated 60-min graduations, luminous capsule at 12 o'clock",
            "expectedMaterials": "Glossy royal blue Cerachrom ceramic, yellow gold fluted knurling, gold engraved numerals",
            "backgroundAndLighting": "Continuous crossfade from dry navy studio to neutral white engineering #F7F8FA; no abrupt swaps",
            "mechanicalState": "BEZEL_ADJUSTMENT (counter-clockwise discrete clicks; dial, crystal, case remain stationary)",
            "expectedTypography": "CERACHROM BEZEL, 60-MINUTE GRADUATIONS",
            "knownInaccuraciesInSuppliedImage": "Free-spin vs click ratchet; must rotate in discrete clicks",
            "missingIntermediateFrames": ["32% click increments", "34% orbit pullout", "36% upright side rest"],
            "acceptanceCriteria": "Only bezel rotates; dial/crystal stationary; full bracelet completely visible at 36%; smooth environment crossfade"
        },
        {
            "pdfPage": 7,
            "phase": "PHASE 05 — Front exploded view",
            "scrollPercentageRange": "36% - 49%",
            "keyCheckpoints": [
                {"progress": 0.36, "description": "Vertical side rest, fully assembled"},
                {"progress": 0.39, "description": "Crystal, Cyclops, and bezel carrier separate along +Z forward normal"},
                {"progress": 0.42, "description": "Seconds, minute, hour hands, and dial separate"},
                {"progress": 0.46, "description": "Full front explosion: calendar wheel, mainplate, movement front exposed"},
                {"progress": 0.49, "description": "Camera begins orbit toward rear"}
            ],
            "cameraPose": {
                "position": [0.10, 0.02, 0.16],
                "target": [0.0, 0.0, 0.0],
                "fov": 28.0,
                "notes": "Three-quarter side perspective maintaining full bracelet visibility"
            },
            "watchPose": {
                "position": [0.0, 0.0, 0.0],
                "rotation": [0.1, 0.65, 0.0],
                "notes": "Upright, components separating cleanly along normal axial travel"
            },
            "expectedGeometry": "Individually addressable layers: sapphire crystal, cyclops, bezel carrier, Cerachrom ring, gaskets, hands stack, dial, date disc, calendar mechanism, mainplate",
            "expectedMaterials": "Engineered metallic finishes, perlage on mainplate, polished gold hands, crisp dial printing",
            "backgroundAndLighting": "Pure white engineering studio #FFFFFF, neutral crisp contact shadows, dark navy annotation text",
            "mechanicalState": "EXPLODED_INSPECTION",
            "expectedTypography": "Interactive 3D HTML callouts anchored to components: Sapphire Crystal, Cerachrom Bezel, Dial & Hands, Calibre 3235",
            "knownInaccuraciesInSuppliedImage": "Some archive concepts show dark background; canonical brief mandates pure white engineering studio",
            "missingIntermediateFrames": ["39% crystal separation", "42% hands & dial lift", "46% peak separation"],
            "acceptanceCriteria": "Full bracelet visible; clean axial separation; 3D anchor points track correctly with zero overlap; pure white studio"
        },
        {
            "pdfPage": 8,
            "phase": "PHASE 06 — Rear architecture and reassembly",
            "scrollPercentageRange": "49% - 59%",
            "keyCheckpoints": [
                {"progress": 0.49, "description": "Camera orbits around separated assembly toward caseback"},
                {"progress": 0.52, "description": "Rear mechanical detail exposed: screw-down caseback, O-ring gasket, Perpetual rotor, bridges, balance wheel, hairspring, escapement, barrel"},
                {"progress": 0.55, "description": "Reassembly begins: reverse axial travel"},
                {"progress": 0.58, "description": "All components perfectly seated into case, seals compressed"},
                {"progress": 0.59, "description": "Fully reassembled upright side-rest position; zero gaps"}
            ],
            "cameraPose": {
                "position": [-0.10, 0.02, -0.16],
                "target": [0.0, 0.0, 0.0],
                "fov": 28.0,
                "notes": "Orbit to rear 3/4 perspective, then smoothly swinging back"
            },
            "watchPose": {
                "position": [0.0, 0.0, 0.0],
                "rotation": [0.1, -2.4, 0.0],
                "notes": "Rear view showing fluted caseback edge and movement architecture"
            },
            "expectedGeometry": "Screw-down fluted caseback, rubber gasket, bidirectional Perpetual rotor with cutouts, balance wheel with Paraflex shock absorbers, bridge engravings",
            "expectedMaterials": "Brushed Oystersteel caseback, rhodium-plated movement bridges with Côtes de Genève, brass gear train, synthetic ruby jewels (purple/red corundum)",
            "backgroundAndLighting": "Pure white engineering studio #FFFFFF, technical leader lines, subtle ambient occlusion",
            "mechanicalState": "REASSEMBLY (balance wheel oscillates; components retract along exact reverse paths to exact assembled transforms)",
            "expectedTypography": "CALIBRE 3235, PERPETUAL ROTOR, PARACHROM HAIRSPRING, 70-HOUR POWER RESERVE",
            "knownInaccuraciesInSuppliedImage": "Supplied PDF has no standalone rear render; agent creates dedicated rear exploded model & keyframe",
            "missingIntermediateFrames": ["49% rear approach", "52% movement architecture", "55% reassembly halfway", "58% seated lock"],
            "acceptanceCriteria": "100% component return to exact assembled transform; zero residual offset; no intersecting meshes; crown sealed"
        },
        {
            "pdfPage": 9,
            "phase": "PHASE 07 — Chromalight illumination",
            "scrollPercentageRange": "59% - 72%",
            "keyCheckpoints": [
                {"progress": 0.59, "description": "Reassembled watch turns to straight-on front-facing pose"},
                {"progress": 0.63, "description": "Studio lighting gradually fades: White #F7F8FA -> Charcoal #101820"},
                {"progress": 0.67, "description": "Near-black environment #02060A; Chromalight lume emits vibrant ice blue #56CFFF"},
                {"progress": 0.70, "description": "Full lume hold; seconds hand continues moving in the dark"},
                {"progress": 0.72, "description": "Lighting begins to rise gently toward pre-dive air"}
            ],
            "cameraPose": {
                "position": [0.0, 0.0, 0.14],
                "target": [0.0, 0.0, 0.0],
                "fov": 26.0,
                "notes": "Face-on, medium framing, stable camera and watch during darkening"
            },
            "watchPose": {
                "position": [0.0, 0.0, 0.0],
                "rotation": [0.0, 0.0, 0.0],
                "notes": "Stable straight-on presentation"
            },
            "expectedGeometry": "Luminous inserts: triangular 12h marker, baton 6h & 9h markers, circular hour markers, Mercedes hour hand, sword minute hand, lollipop seconds hand pip, bezel zero triangle pip",
            "expectedMaterials": "Photoluminescent Chromalight emission (#56CFFF, glow intensity 2.5), restrained bloom; daytime appearance is crisp white inlay",
            "backgroundAndLighting": "Time-lapse lighting fade from #F7F8FA -> #101820 -> #02060A; no glowing dial text, date numerals, or case outline",
            "mechanicalState": "LUME_DISPLAY (seconds hand ticks in dark)",
            "expectedTypography": "CHROMALIGHT DISPLAY, LONG-LASTING BLUE LUMINESCENCE",
            "knownInaccuraciesInSuppliedImage": "Storyboard reference is a small composite tile; render dedicated standalone high-res keyframe",
            "missingIntermediateFrames": ["63% halfway dim", "67% peak dark lume", "70% lume hold"],
            "acceptanceCriteria": "Only actual lume inserts glow; no glow on dial text, bezel track or date; seconds hand moves; smooth lighting ramp"
        },
        {
            "pdfPage": 10,
            "phase": "PHASE 08 — Dry pre-dive preparation",
            "scrollPercentageRange": "72% - 80%",
            "keyCheckpoints": [
                {"progress": 0.72, "description": "Bright dry studio lighting returns"},
                {"progress": 0.75, "description": "Camera pulls back to wide three-quarter view showing entire watch and closed bracelet"},
                {"progress": 0.77, "description": "Horizontal calm water plane revealed below the watch"},
                {"progress": 0.80, "description": "Dry watch suspended cleanly above water surface with clear air gap"}
            ],
            "cameraPose": {
                "position": [0.12, 0.03, 0.22],
                "target": [0.0, -0.01, 0.0],
                "fov": 32.0,
                "notes": "Wide composition fitting entire case, lugs, and closed Oyster bracelet"
            },
            "watchPose": {
                "position": [0.0, 0.04, 0.0],
                "rotation": [0.2, 0.6, -0.1],
                "notes": "Suspended completely in air above water line"
            },
            "expectedGeometry": "Complete watch and closed bracelet fully visible; horizontal water plane beneath at y ~ 0.0",
            "expectedMaterials": "Completely dry metal and sapphire; water plane with calm procedural micro-waves and Fresnel reflections",
            "backgroundAndLighting": "Split environment: Upper air #DAE8F2 gradient, lower water #0B4770; distinct horizon waterline; no droplets, splash, or premature contact",
            "mechanicalState": "PRE_DIVE (sealed crown verified, dry surfaces)",
            "expectedTypography": "300 METERS / 1,000 FEET PREPARATION",
            "knownInaccuraciesInSuppliedImage": "Earlier concept pictures showed watch touching water prematurely; canonical brief demands visible air gap and dry watch",
            "missingIntermediateFrames": ["75% wide pullback", "77% water horizon appearance", "80% suspended dry watch"],
            "acceptanceCriteria": "Zero water contact; clear air gap between lowest bracelet link and water plane; entire bracelet in frame; crown sealed"
        },
        {
            "pdfPage": 11,
            "phase": "PHASE 09 — Water impact and immersion",
            "scrollPercentageRange": "80% - 87%",
            "keyCheckpoints": [
                {"progress": 0.80, "description": "Watch poised above surface"},
                {"progress": 0.82, "description": "First contact with water surface, initial surface depression"},
                {"progress": 0.84, "description": "Partial immersion: splash crown, expanding concentric ripples, transient air droplets, displacement"},
                {"progress": 0.87, "description": "Complete immersion: watch fully penetrates surface, bubble trail follows"}
            ],
            "cameraPose": {
                "position": [0.0, 0.0, 0.24],
                "target": [0.0, -0.03, 0.0],
                "fov": 30.0,
                "notes": "Aquarium side-on perspective without tank walls; visible air/water boundary"
            },
            "watchPose": {
                "position": [0.0, -0.06, 0.0],
                "rotation": [0.35, 0.45, 0.0],
                "notes": "Plunging downward across waterline"
            },
            "expectedGeometry": "Watch assembly, dynamic water surface mesh with displacement, 3D splash crown geometry, ripple rings, bubble trail particles",
            "expectedMaterials": "Water IOR 1.333, reflection/refraction, subsurface color absorption, aeration bubbles",
            "backgroundAndLighting": "Split air/water lighting; physical waterline across viewport; above-water portion in air, submerged portion refracted",
            "mechanicalState": "WATER_ENTRY (continuous ticking, sealed crown)",
            "expectedTypography": "THE DIVE",
            "knownInaccuraciesInSuppliedImage": "Reference crops bracelet; agent renders wider shot keeping complete bracelet in frame",
            "missingIntermediateFrames": ["82% touch contact", "84% halfway splash & ripples", "87% full immersion"],
            "acceptanceCriteria": "True surface-crossing animation; deterministic ripple/splash simulation that reverses cleanly upon scrolling up; complete bracelet visible"
        },
        {
            "pdfPage": 12,
            "phase": "PHASE 10 — Underwater depth and performance",
            "scrollPercentageRange": "87% - 95%",
            "keyCheckpoints": [
                {"progress": 0.87, "description": "Underwater descent, transient turbulence settling"},
                {"progress": 0.90, "description": "Depth rating typography fades in: '300 m / 1,000 ft'"},
                {"progress": 0.93, "description": "Water calms; moving animated caustics illuminate steel and gold surfaces"},
                {"progress": 0.95, "description": "Watch begins frontal rotation"}
            ],
            "cameraPose": {
                "position": [0.05, -0.04, 0.20],
                "target": [0.0, -0.05, 0.0],
                "fov": 28.0,
                "notes": "Controlled underwater 3/4 angle following watch descent"
            },
            "watchPose": {
                "position": [0.0, -0.05, 0.0],
                "rotation": [0.2, 0.3, -0.05],
                "notes": "Gently descending in ocean depth"
            },
            "expectedGeometry": "Full watch assembly illuminated by caustic projections; subtle suspended deep-sea particles",
            "expectedMaterials": "Underwater metallic reflections, volumetric fog absorption, dynamic caustic shader projecting onto case, crystal, and bezel",
            "backgroundAndLighting": "Ocean blue #07518A transitioning to deep ocean abyss #031B2C; volumetric lighting rays, distance fog",
            "mechanicalState": "UNDERWATER",
            "expectedTypography": "HTML overlays: '300 m / 1,000 ft', 'WATER RESISTANCE — CALIBRE 3235 — TRIPLOCK SYSTEM'",
            "knownInaccuraciesInSuppliedImage": "Must not imply 300m physical tank test; text correctly framed as certified depth rating",
            "missingIntermediateFrames": ["90% depth rating entry", "93% caustic focus", "95% front rotation onset"],
            "acceptanceCriteria": "Dynamic moving caustics; HTML typography (not baked in texture); no excessive particles; stable framerate"
        },
        {
            "pdfPage": 13,
            "phase": "PHASE 11 — The final signature",
            "scrollPercentageRange": "95% - 100%",
            "keyCheckpoints": [
                {"progress": 0.95, "description": "Three-quarter underwater pose"},
                {"progress": 0.97, "description": "Smooth rotation halfway to front"},
                {"progress": 0.99, "description": "Upright pose achieved; SUBMARINER title begins revealing"},
                {"progress": 1.00, "description": "Final centered composition: full bracelet visible, calm caustics continue, seconds hand moves continuously"}
            ],
            "cameraPose": {
                "position": [0.0, 0.0, 0.18],
                "target": [0.0, 0.0, 0.0],
                "fov": 27.0,
                "notes": "Perfect front-on view, centered complete watch and bracelet"
            },
            "watchPose": {
                "position": [0.0, 0.0, 0.0],
                "rotation": [0.0, 0.0, 0.0],
                "notes": "Upright, heroic, perfectly balanced"
            },
            "expectedGeometry": "Full Rolex Submariner Date 126613LB assembly, complete Oyster bracelet centered",
            "expectedMaterials": "Gleaming yellow Rolesor (gold & Oystersteel), deep royal blue sunray dial, lustrous blue Cerachrom bezel, gentle caustics",
            "backgroundAndLighting": "Deep ocean abyss #031B2C with soft luminous blue accenting; warm ivory typography #F4F5F2; zero distracting bubbles",
            "mechanicalState": "FINALE (alive: continuous ticking, subtle caustic flow, breathing ambient lighting)",
            "expectedTypography": "Monumental 'SUBMARINER' serif title (Bodoni Moda), subtitle 'OYSTER PERPETUAL DATE — 41 mm — ROLESOR', 'SUPERLATIVE CHRONOMETER OFFICIALLY CERTIFIED'",
            "knownInaccuraciesInSuppliedImage": "Static final shot; must remain alive with ambient motion and continuous seconds hand after scrolling stops",
            "missingIntermediateFrames": ["97% halfway turn", "99% upright reveal", "100% finished hero hold"],
            "acceptanceCriteria": "Does not freeze upon reaching 100%; full bracelet completely framed; typography crisp and accessible; reverse scrolling flawless"
        }
    ],
    "artDirection": {
        "colorPalette": {
            "studioWhite": "#F7F8FA",
            "iceBlue": "#C4DCEB",
            "dryNavy": "#081C30",
            "engineeringWhite": "#FFFFFF",
            "charcoal": "#101820",
            "lumeBlack": "#02060A",
            "chromalightBlue": "#56CFFF",
            "oceanBlue": "#07518A",
            "oceanDepths": "#031B2C",
            "darkTypography": "#10283B",
            "ivoryTypography": "#F4F5F2",
            "goldAccent": "#CBA66A"
        },
        "typography": {
            "campaignSerif": "Bodoni Moda / Playfair Display / luxury high-contrast serif",
            "uiSans": "Inter / system-ui",
            "heroTracking": "0.14em - 0.24em"
        }
    },
    "technicalArchitecture": {
        "framework": "React + Vite + TypeScript (strict mode)",
        "3dEngine": "Three.js + React Three Fiber + Drei",
        "animationEngine": "GSAP + GSAP ScrollTrigger (normalized progress 0..1)",
        "shaders": "Custom GLSL for radial sunburst dial, caustic projection, water surface normals & Fresnel, Chromalight emission",
        "testing": "Playwright automated browser testing & frame capture",
        "caseDiameter": 0.041
    }
}

with open(r"references/reference-manifest.json", "w", encoding="utf-8") as f:
    json.dump(manifest, f, indent=2)

print("Comprehensive reference-manifest.json generated successfully!")
