from pathlib import Path

p = Path(r"C:\ARJUN\PROJECTS\watch\src\three\watch\Dial.tsx")
s = p.read_text(encoding="utf-8")
s = s.replace("import {\n  CircleGeometry,", "import {\n  CircleGeometry,\n  Color,")
s = s.replace('uTint: { value: new import("three").Color("#ffffff") },', 'uTint: { value: new Color("#ffffff") },')
p.write_text(s, encoding="utf-8")
print("Color import fixed:", "Color," in s, "new Color" in s)
