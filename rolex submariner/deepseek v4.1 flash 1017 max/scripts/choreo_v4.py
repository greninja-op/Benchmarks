"""Choreography v4: readable front explosion, centred rear, larger water phases,
front-on dial at 10%, calmer navy backdrop."""
from pathlib import Path
import re

root = Path(r"C:\ARJUN\PROJECTS\watch")
p = root / "src/core/timeline.ts"
s = p.read_text(encoding="utf-8")

cam_updates = {
    "  { p: 0.1, pos: [0.005, 0.022, 0.104], target: [0.0, 0.0, 0.0], fov: 31 },": "  { p: 0.1, pos: [0.004, 0.012, 0.1], target: [0.0, 0.0, 0.0], fov: 31 },",
    "  { p: 0.36, pos: [0.098, 0.03, 0.118], target: [0.004, -0.002, 0.0], fov: 32 },": "  { p: 0.36, pos: [0.1, 0.032, 0.114], target: [0.004, -0.002, 0.0], fov: 32 },",
    "  { p: 0.39, pos: [0.122, 0.036, 0.112], target: [0.0, -0.004, 0.002], fov: 32 },": "  { p: 0.39, pos: [0.135, 0.038, 0.092], target: [0.0, -0.004, 0.004], fov: 32 },",
    "  { p: 0.42, pos: [0.132, 0.044, 0.098], target: [0.0, -0.004, 0.008], fov: 33 },": "  { p: 0.42, pos: [0.168, 0.042, 0.062], target: [0.0, -0.004, 0.01], fov: 33 },",
    "  { p: 0.46, pos: [0.13, 0.05, 0.082], target: [0.0, -0.002, 0.014], fov: 34 },": "  { p: 0.46, pos: [0.185, 0.045, 0.035], target: [0.0, -0.002, 0.018], fov: 34 },",
    "  { p: 0.49, pos: [0.11, 0.046, 0.045], target: [0.0, 0.0, 0.01], fov: 34 },": "  { p: 0.49, pos: [0.15, 0.044, 0.0], target: [0.0, 0.0, 0.008], fov: 34 },",
    "  { p: 0.52, pos: [-0.048, 0.036, -0.112], target: [0.0, -0.004, -0.024], fov: 33 },": "  { p: 0.52, pos: [0.02, 0.036, -0.108], target: [0.0, -0.004, -0.026], fov: 33 },",
    "  { p: 0.55, pos: [-0.03, 0.038, -0.112], target: [0.0, -0.004, -0.014], fov: 32 },": "  { p: 0.55, pos: [0.016, 0.038, -0.106], target: [0.0, -0.004, -0.014], fov: 32 },",
    "  { p: 0.77, pos: [0.12, 0.024, 0.18], target: [0.0, 0.048, 0.0], fov: 34 },": "  { p: 0.77, pos: [0.105, 0.023, 0.158], target: [0.0, 0.048, 0.0], fov: 34 },",
    "  { p: 0.8, pos: [0.132, 0.022, 0.19], target: [0.0, 0.05, 0.0], fov: 34 },": "  { p: 0.8, pos: [0.115, 0.021, 0.166], target: [0.0, 0.05, 0.0], fov: 34 },",
    "  { p: 0.82, pos: [0.128, 0.018, 0.188], target: [0.0, 0.012, 0.0], fov: 34 },": "  { p: 0.82, pos: [0.112, 0.017, 0.164], target: [0.0, 0.012, 0.0], fov: 34 },",
    "  { p: 0.84, pos: [0.124, 0.014, 0.184], target: [0.0, -0.014, 0.0], fov: 34 },": "  { p: 0.84, pos: [0.108, 0.013, 0.162], target: [0.0, -0.014, 0.0], fov: 34 },",
    "  { p: 0.87, pos: [0.118, 0.011, 0.178], target: [0.0, -0.05, 0.0], fov: 34 },": "  { p: 0.87, pos: [0.104, 0.01, 0.156], target: [0.0, -0.05, 0.0], fov: 34 },",
    "  { p: 0.9, pos: [0.08, -0.028, 0.15], target: [0.0, -0.086, 0.0], fov: 34 },": "  { p: 0.9, pos: [0.062, -0.03, 0.126], target: [0.0, -0.086, 0.0], fov: 34 },",
    "  { p: 0.93, pos: [0.068, -0.036, 0.15], target: [0.0, -0.096, 0.0], fov: 34 },": "  { p: 0.93, pos: [0.054, -0.036, 0.13], target: [0.0, -0.096, 0.0], fov: 34 },",
    "  { p: 0.95, pos: [0.06, -0.038, 0.145], target: [0.0, -0.1, 0.0], fov: 34 },": "  { p: 0.95, pos: [0.05, -0.038, 0.128], target: [0.0, -0.1, 0.0], fov: 34 },",
    "  { p: 0.97, pos: [0.035, -0.042, 0.165], target: [0.0, -0.098, 0.0], fov: 33 },": "  { p: 0.97, pos: [0.03, -0.042, 0.148], target: [0.0, -0.098, 0.0], fov: 33 },",
    "  { p: 0.99, pos: [0.004, -0.044, 0.155], target: [0.0, -0.094, 0.0], fov: 33 },": "  { p: 0.99, pos: [0.004, -0.044, 0.14], target: [0.0, -0.094, 0.0], fov: 33 },",
    "  { p: 1.0, pos: [0.0, -0.044, 0.155], target: [0.0, -0.094, 0.0], fov: 33 },": "  { p: 1.0, pos: [0.0, -0.044, 0.14], target: [0.0, -0.094, 0.0], fov: 33 },",
}
for old, new in cam_updates.items():
    assert old in s, old
    s = s.replace(old, new)

watch_updates = {
    "  { p: 0.085, pos: [0.0, 0.0, 0.0], rx: -32, ry: 1, rz: -60 },": "  { p: 0.095, pos: [0.0, 0.0, 0.0], rx: -8, ry: 0, rz: -14 },",
    "  { p: 0.46, pos: [0.0, 0.0, 0.0], rx: 0, ry: 32, rz: 0 },": "  { p: 0.46, pos: [0.0, 0.0, 0.0], rx: 0, ry: 20, rz: 0 },",
}
for old, new in watch_updates.items():
    assert old in s, old
    s = s.replace(old, new)

# calmer navy backdrop caustics (do not read as water)
s = s.replace(
    """    keyColor: "#FFEFD8",
    keyIntensity: 1.45,
    fillColor: "#3D6F9E",
    fillIntensity: 0.6,
    rimColor: "#FFD79B",
    rimIntensity: 1.8,
    ambientColor: "#123452",
    ambientIntensity: 0.55,
    envIntensity: 0.78,
    exposure: 1.02,
    bloom: 0,
    vignette: 0.3,
    lume: 0,
    waterVisible: 0,
    underwater: 0,
    fogColor: "#0C2237",
    fogDensity: 0,
    causticWatch: 0,
    groundShadow: 0,
    motes: 0,
    splash: 0,
    theme: "dark",
  },""",
    """    keyColor: "#FFEFD8",
    keyIntensity: 1.45,
    fillColor: "#3D6F9E",
    fillIntensity: 0.6,
    rimColor: "#FFD79B",
    rimIntensity: 1.8,
    ambientColor: "#123452",
    ambientIntensity: 0.55,
    envIntensity: 0.78,
    exposure: 1.02,
    bloom: 0,
    vignette: 0.3,
    lume: 0,
    waterVisible: 0,
    underwater: 0,
    fogColor: "#0C2237",
    fogDensity: 0,
    causticWatch: 0,
    groundShadow: 0,
    motes: 0,
    splash: 0,
    theme: "dark",
  },""",
)
s = s.replace("    wallCaustic: 0.2,\n    wallShafts: 0,\n    keyColor: \"#FFEFD8\",", "    wallCaustic: 0.06,\n    wallShafts: 0,\n    keyColor: \"#FFEFD8\",", 1)
s = s.replace("    wallCaustic: 0.24,\n    wallShafts: 0,\n    keyColor: \"#FFF1DD\",", "    wallCaustic: 0.1,\n    wallShafts: 0,\n    keyColor: \"#FFF1DD\",", 1)
s = s.replace("    wallCaustic: 0.2,\n    wallShafts: 0,\n    keyColor: \"#FFF1DD\",", "    wallCaustic: 0.1,\n    wallShafts: 0,\n    keyColor: \"#FFF1DD\",", 1)
p.write_text(s, encoding="utf-8")
print("choreography v4 applied")
