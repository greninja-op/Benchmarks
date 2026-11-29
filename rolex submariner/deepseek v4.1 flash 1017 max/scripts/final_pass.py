"""Final composition pass: annotation slots avoid chapter copy; larger pre-dive
   and deeper underwater grade."""
from pathlib import Path
import re

root = Path(r"C:\ARJUN\PROJECTS\watch")

# ---- annotation slot layout (front labels left + bottom; rear labels inward) ----
p = root / "src/three/Annotations.tsx"
s = p.read_text(encoding="utf-8")
repl = {
    "    slot: [-268, -114],\n    compactSlot: [0, -214],": "    slot: [-392, -178],\n    compactSlot: [0, -214],",
    "    slot: [-268, -180],\n    compactSlot: [0, -180],": "    slot: [-392, -232],\n    compactSlot: [0, -180],",
    "    slot: [-268, -48],\n    compactPriority: 0,": "    slot: [-392, -124],\n    compactPriority: 0,",
    "    slot: [80, 300],\n    compactSlot: [0, 176],": "    slot: [-330, 268],\n    compactSlot: [0, 176],",
    "    slot: [-268, 18],\n    compactPriority: 0,": "    slot: [-392, -70],\n    compactPriority: 0,",
    "    slot: [80, -292],\n    compactPriority: 0,": "    slot: [-300, 320],\n    compactPriority: 0,",
    "    slot: [-150, 315],\n    compactSlot: [0, 142],": "    slot: [245, 312],\n    compactSlot: [0, 142],",
    "    slot: [-15, 355],\n    compactPriority: 0,": "    slot: [345, 352],\n    compactPriority: 0,",
    "    slot: [530, -40],\n    compactSlot: [0, -206],": "    slot: [420, -70],\n    compactSlot: [0, -206],",
    "    slot: [40, -250],\n    compactSlot: [0, -172],": "    slot: [-70, -262],\n    compactSlot: [0, -172],",
    "    slot: [170, 300],\n    compactSlot: [0, 190],": "    slot: [300, 250],\n    compactSlot: [0, 190],",
    "    slot: [-300, -300],\n    compactSlot: [0, 214],": "    slot: [-330, -280],\n    compactSlot: [0, 214],",
}
for old, new in repl.items():
    assert old in s, old
    s = s.replace(old, new)
p.write_text(s, encoding="utf-8")

# ---- pre-dive closer framing ----
p = root / "src/core/timeline.ts"
s = p.read_text(encoding="utf-8")
cam = {
    "  { p: 0.77, pos: [0.105, 0.023, 0.158], target: [0.0, 0.048, 0.0], fov: 34 },": "  { p: 0.77, pos: [0.093, 0.022, 0.142], target: [0.0, 0.048, 0.0], fov: 34 },",
    "  { p: 0.8, pos: [0.115, 0.021, 0.166], target: [0.0, 0.05, 0.0], fov: 34 },": "  { p: 0.8, pos: [0.102, 0.02, 0.148], target: [0.0, 0.05, 0.0], fov: 34 },",
    "  { p: 0.82, pos: [0.112, 0.017, 0.164], target: [0.0, 0.012, 0.0], fov: 34 },": "  { p: 0.82, pos: [0.1, 0.016, 0.145], target: [0.0, 0.012, 0.0], fov: 34 },",
    "  { p: 0.84, pos: [0.108, 0.013, 0.162], target: [0.0, -0.014, 0.0], fov: 34 },": "  { p: 0.84, pos: [0.096, 0.012, 0.143], target: [0.0, -0.014, 0.0], fov: 34 },",
    "  { p: 0.87, pos: [0.104, 0.01, 0.156], target: [0.0, -0.05, 0.0], fov: 34 },": "  { p: 0.87, pos: [0.092, 0.009, 0.138], target: [0.0, -0.05, 0.0], fov: 34 },",
}
for old, new in cam.items():
    assert old in s, old
    s = s.replace(old, new)

# deeper underwater grade
s = s.replace('    bgTop: "#0A67A2",\n    bgBottom: "#064371",', '    bgTop: "#075E96",\n    bgBottom: "#043A61",')
s = s.replace('    fogColor: "#07558A",\n    fogDensity: 0.3,', '    fogColor: "#054775",\n    fogDensity: 0.34,')
s = s.replace('    bgTop: "#07518A",\n    bgBottom: "#031B2C",', '    bgTop: "#054A7E",\n    bgBottom: "#031B2C",')
s = s.replace('    fogColor: "#053959",\n    fogDensity: 0.4,', '    fogColor: "#042F4C",\n    fogDensity: 0.44,')
p.write_text(s, encoding="utf-8")
print("final composition pass applied")
