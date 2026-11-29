from pathlib import Path

root = Path(r"C:\ARJUN\PROJECTS\watch")

# Crown head must sit on the case at +X and translate from there.
p = root / "src/three/watch/Crown.tsx"
s = p.read_text(encoding="utf-8")
s = s.replace(
    "    g.position.x = mech.crownPull * SPEC.crown.travelMax;",
    "    g.position.x = SPEC.crown.x + mech.crownPull * SPEC.crown.travelMax;",
)
s = s.replace(
    '      <group ref={moving} name="crownHead" position={[x, 0, 0]}>',
    '      <group ref={moving} name="crownHead" position={[x, 0, 0]}>',
)
p.write_text(s, encoding="utf-8")

# Date magnifier: slightly calmer whites
p = root / "src/three/watch/Dial.tsx"
s = p.read_text(encoding="utf-8")
s = s.replace(
    "      virtualDateMaterial.uniforms.uLight!.value = light * (1 - frame.env.lume * 0.94);",
    "      virtualDateMaterial.uniforms.uLight!.value = Math.min(0.92, light) * (1 - frame.env.lume * 0.94);",
)
p.write_text(s, encoding="utf-8")
print("crown position + date exposure fixed")
