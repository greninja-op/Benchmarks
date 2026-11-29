from pathlib import Path

root = Path(r"C:\ARJUN\PROJECTS\watch")

t = root / "tests/timeline.test.ts"
s = t.read_text(encoding="utf-8")
s = s.replace("  createAssemblySample,\n", "")
s = s.replace(
    "const at = (p: number) => sampleAssembly(p, createAssemblySample());",
    "const at = (p: number) => sampleAssembly(p, { frontOpen: 0, rearOpen: 0, spread: 0 });",
)
t.write_text(s, encoding="utf-8")

p = root / "src/core/timeline.ts"
c = p.read_text(encoding="utf-8")
c = c.replace(
    '    lume: 0,\n    waterVisible: 0.35,\n    underwater: 0,\n    fogColor: "#D6E6F2",',
    '    lume: 0,\n    waterVisible: 0,\n    underwater: 0,\n    fogColor: "#D6E6F2",',
)
p.write_text(c, encoding="utf-8")
print("patched")
