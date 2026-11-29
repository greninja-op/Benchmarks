"""Fix title encoding and mount the annotations layer inside the watch root."""
from pathlib import Path

root = Path(r"C:\ARJUN\PROJECTS\watch")

p = root / "index.html"
s = p.read_text(encoding="utf-8")
s = s.replace(
    "SUBMARINER \u00e2\u20ac\u201d A Journey Into Depth \u00c2\u00b7 126613LB",
    "SUBMARINER \u2014 A Journey Into Depth \u00b7 126613LB",
)
p.write_text(s, encoding="utf-8")

w = root / "src/three/Watch.tsx"
t = w.read_text(encoding="utf-8")
if 'from "./Annotations"' not in t:
    t = t.replace(
        'import { Bracelet } from "./watch/Bracelet";',
        'import { Bracelet } from "./watch/Bracelet";\nimport { Annotations } from "./Annotations";',
    )
    t = t.replace("      <Bracelet materials={materials} />", "      <Bracelet materials={materials} />\n      <Annotations />")
    w.write_text(t, encoding="utf-8")

c = root / "src/three/SceneCanvas.tsx"
u = c.read_text(encoding="utf-8")
u = u.replace('import { Annotations } from "./Annotations";\n', "")
u = u.replace("          <Annotations />\n", "")
c.write_text(u, encoding="utf-8")
print("title + annotation mounting fixed")
