"""Visual quality pass 2: crystal clarity, bezel reflection, hero/rear/water framing,
   lume date darkness."""
from pathlib import Path
import re

root = Path(r"C:\ARJUN\PROJECTS\watch")

# ---- materials: make sapphire nearly invisible, calm the ceramic reflections ----
p = root / "src/three/materials.ts"
s = p.read_text(encoding="utf-8")
s = s.replace(
    """    transmission: 0.92,
    thickness: 0.00022,
    ior: 1.76,
    envMapIntensity: 1.7,
    attenuationColor: "#e4f2ff",
    attenuationDistance: 0.09,
    clearcoat: 1,
    clearcoatRoughness: 0.01,""",
    """    transmission: 1,
    thickness: 0.00012,
    ior: 1.76,
    envMapIntensity: 0.5,
    attenuationColor: "#ffffff",
    attenuationDistance: 10,
    clearcoat: 0.18,
    clearcoatRoughness: 0.03,
    specularIntensity: 0.45,""",
)
s = s.replace(
    """    transmission: 1,
    thickness: 0.0012,
    ior: 1.76,
    envMapIntensity: 2.1,
    attenuationColor: "#e6f4ff",
    attenuationDistance: 0.06,
    clearcoat: 1,
    clearcoatRoughness: 0.008,""",
    """    transmission: 1,
    thickness: 0.0006,
    ior: 1.76,
    envMapIntensity: 1.05,
    attenuationColor: "#f4faff",
    attenuationDistance: 10,
    clearcoat: 0.55,
    clearcoatRoughness: 0.02,""",
)
p.write_text(s, encoding="utf-8")

# ---- bezel insert material: deeper, less mirror-washed ----
p = root / "src/three/watch/Bezel.tsx"
s = p.read_text(encoding="utf-8")
s = s.replace(
    """      metalness: 0.0,
      roughness: 0.12,
      clearcoat: 1,
      clearcoatRoughness: 0.03,
      envMapIntensity: 1.55,""",
    """      metalness: 0.0,
      roughness: 0.2,
      clearcoat: 0.62,
      clearcoatRoughness: 0.05,
      envMapIntensity: 0.85,""",
)
p.write_text(s, encoding="utf-8")

# ---- caseback: less blown out ----
p = root / "src/three/materials.ts"
s = p.read_text(encoding="utf-8")
s = s.replace(
    """      name: "caseback",
      color: "#c3c7cb",
      metalness: 1,
      roughness: 0.24,""",
    """      name: "caseback",
      color: "#b2b8be",
      metalness: 1,
      roughness: 0.32,""",
)
p.write_text(s, encoding="utf-8")

# ---- virtual date: darken heavily with lume ----
p = root / "src/three/watch/Dial.tsx"
s = p.read_text(encoding="utf-8")
s = s.replace(
    "      virtualDateMaterial.uniforms.uLight!.value = light;",
    "      virtualDateMaterial.uniforms.uLight!.value = light * (1 - frame.env.lume * 0.94);",
)
p.write_text(s, encoding="utf-8")

# ---- camera / watch choreography fine-tuning ----
p = root / "src/core/timeline.ts"
s = p.read_text(encoding="utf-8")

cam_updates = {
    # hero: lower, more frontal so the bracelet loop is hidden behind the case
    "  { p: 0.0, pos: [0.012, 0.063, 0.072], target: [0.0, 0.0, 0.0], fov: 31 },": "  { p: 0.0, pos: [0.012, 0.048, 0.086], target: [0.0, 0.004, 0.0], fov: 31 },",
    "  { p: 0.03, pos: [0.012, 0.06, 0.074], target: [0.0, 0.001, 0.0], fov: 31 },": "  { p: 0.03, pos: [0.012, 0.047, 0.086], target: [0.0, 0.004, 0.0], fov: 31 },",
    "  { p: 0.06, pos: [0.011, 0.058, 0.076], target: [0.0, 0.002, 0.0], fov: 31 },": "  { p: 0.06, pos: [0.011, 0.046, 0.086], target: [0.0, 0.004, 0.0], fov: 31 },",
    # rear: orbit to the left so the caseback swings clear of the movement
    "  { p: 0.52, pos: [0.045, 0.036, -0.118], target: [0.0, -0.004, -0.028], fov: 33 },": "  { p: 0.52, pos: [-0.048, 0.036, -0.112], target: [0.0, -0.004, -0.024], fov: 33 },",
    "  { p: 0.55, pos: [0.034, 0.038, -0.118], target: [0.0, -0.004, -0.016], fov: 32 },": "  { p: 0.55, pos: [-0.03, 0.038, -0.112], target: [0.0, -0.004, -0.014], fov: 32 },",
    # pre-dive / impact: bring the watch larger in frame
    "  { p: 0.75, pos: [0.09, 0.03, 0.165], target: [0.0, 0.035, 0.0], fov: 34 },": "  { p: 0.75, pos: [0.085, 0.028, 0.15], target: [0.0, 0.035, 0.0], fov: 34 },",
    "  { p: 0.77, pos: [0.135, 0.026, 0.2], target: [0.0, 0.048, 0.0], fov: 35 },": "  { p: 0.77, pos: [0.12, 0.024, 0.18], target: [0.0, 0.048, 0.0], fov: 34 },",
    "  { p: 0.8, pos: [0.15, 0.024, 0.215], target: [0.0, 0.05, 0.0], fov: 35 },": "  { p: 0.8, pos: [0.132, 0.022, 0.19], target: [0.0, 0.05, 0.0], fov: 34 },",
    "  { p: 0.82, pos: [0.142, 0.02, 0.212], target: [0.0, 0.012, 0.0], fov: 35 },": "  { p: 0.82, pos: [0.128, 0.018, 0.188], target: [0.0, 0.012, 0.0], fov: 34 },",
    "  { p: 0.84, pos: [0.138, 0.016, 0.207], target: [0.0, -0.014, 0.0], fov: 35 },": "  { p: 0.84, pos: [0.124, 0.014, 0.184], target: [0.0, -0.014, 0.0], fov: 34 },",
    "  { p: 0.87, pos: [0.13, 0.013, 0.2], target: [0.0, -0.05, 0.0], fov: 35 },": "  { p: 0.87, pos: [0.118, 0.011, 0.178], target: [0.0, -0.05, 0.0], fov: 34 },",
    # depth: closer
    "  { p: 0.9, pos: [0.085, -0.026, 0.16], target: [0.0, -0.086, 0.0], fov: 34 },": "  { p: 0.9, pos: [0.08, -0.028, 0.15], target: [0.0, -0.086, 0.0], fov: 34 },",
    "  { p: 1.0, pos: [0.0, -0.044, 0.17], target: [0.0, -0.092, 0.0], fov: 33 },": "  { p: 1.0, pos: [0.0, -0.044, 0.155], target: [0.0, -0.094, 0.0], fov: 33 },",
    "  { p: 0.99, pos: [0.004, -0.044, 0.17], target: [0.0, -0.092, 0.0], fov: 33 },": "  { p: 0.99, pos: [0.004, -0.044, 0.155], target: [0.0, -0.094, 0.0], fov: 33 },",
}
for old, new in cam_updates.items():
    assert old in s, old
    s = s.replace(old, new)

watch_updates = {
    "  { p: 0.0, pos: [0.0, 0.0, 0.0], rx: -66, ry: 2, rz: -92 },": "  { p: 0.0, pos: [0.0, 0.0, 0.0], rx: -46, ry: 2, rz: -92 },",
    "  { p: 0.03, pos: [0.0, 0.0, 0.0], rx: -66, ry: 2, rz: -92 },": "  { p: 0.03, pos: [0.0, 0.0, 0.0], rx: -46, ry: 2, rz: -92 },",
    "  { p: 0.06, pos: [0.0, 0.0, 0.0], rx: -64, ry: 2, rz: -92 },": "  { p: 0.06, pos: [0.0, 0.0, 0.0], rx: -45, ry: 2, rz: -92 },",
    "  { p: 0.085, pos: [0.0, 0.0, 0.0], rx: -40, ry: 1, rz: -62 },": "  { p: 0.085, pos: [0.0, 0.0, 0.0], rx: -32, ry: 1, rz: -60 },",
    "  { p: 0.75, pos: [0.0, 0.032, 0.0], rx: -10, ry: 26, rz: 0 },": "  { p: 0.75, pos: [0.0, 0.032, 0.0], rx: -10, ry: 38, rz: 0 },",
    "  { p: 0.77, pos: [0.0, 0.048, 0.0], rx: -12, ry: 32, rz: 0 },": "  { p: 0.77, pos: [0.0, 0.048, 0.0], rx: -12, ry: 44, rz: 0 },",
    "  { p: 0.8, pos: [0.0, 0.05, 0.0], rx: -12, ry: 32, rz: 0 },": "  { p: 0.8, pos: [0.0, 0.05, 0.0], rx: -12, ry: 44, rz: 0 },",
    "  { p: 0.82, pos: [0.0, 0.016, 0.0], rx: -8, ry: 26, rz: 0 },": "  { p: 0.82, pos: [0.0, 0.016, 0.0], rx: -8, ry: 36, rz: 0 },",
}
for old, new in watch_updates.items():
    assert old in s, old
    s = s.replace(old, new)
p.write_text(s, encoding="utf-8")

# ---- caseback: move further out of the movement sight line ----
p = root / "src/three/watch/Caseback.tsx"
s = p.read_text(encoding="utf-8")
s = s.replace("g.position.set(open * 0.05, open * 0.016, -open * 0.027);", "g.position.set(open * 0.058, open * 0.02, -open * 0.022);")
p.write_text(s, encoding="utf-8")
print("quality pass 2 applied")
