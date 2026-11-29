"""Repair double-encoded UTF-8 in source files and patch a couple of shared issues."""
from pathlib import Path

ROOT = Path(r"C:\ARJUN\PROJECTS\watch")

# 1) geometry setIndex type fix
p = ROOT / "src/three/watch/geometry.ts"
s = p.read_text(encoding="utf-8")
s = s.replace(
    "geometry.setIndex(new (geometry.index.constructor as typeof Uint32Array)(flipped));",
    "geometry.setIndex(Array.from(flipped));",
)
p.write_text(s, encoding="utf-8")

# 2) repair double-encoded mojibake (UTF-8 read as cp1252 then re-encoded)
fixes = {
    "\u00e2\u20ac\u201d": "\u2014",
    "\u00e2\u20ac\u201c": "\u2013",
    "\u00e2\u20ac\u2122": "\u2019",
    "\u00e2\u20ac\u02dc": "\u2018",
    "\u00e2\u20ac\u0153": "\u201c",
    "\u00e2\u20ac\u009d": "\u201d",
    "\u00c2\u00b7": "\u00b7",
    "\u00c3\u2014": "\u00d7",
    "\u00e2\u20ac\u00a2": "\u2022",
    "\u00c3\u00a2\u00e2\u201a\u00ac\u201d": "\u2014",
    "\u00c3\u00a2\u00e2\u201a\u00ac\u02dc": "\u2019",
    "\u00c3\u00a2\u00e2\u201a\u00ac\u0153": "\u201c",
    "\u00c3\u00a2\u00e2\u201a\u00ac\u009d": "\u201d",
    "\u00c3\u201a\u00c2\u00b7": "\u00b7",
}
changed = []
for f in list((ROOT / "src").rglob("*.ts")) + list((ROOT / "src").rglob("*.tsx")) + list((ROOT / "src").rglob("*.css")):
    t = f.read_text(encoding="utf-8", errors="replace")
    o = t
    for bad, good in fixes.items():
        t = t.replace(bad, good)
    if t != o:
        f.write_text(t, encoding="utf-8")
        changed.append(str(f.relative_to(ROOT)))
print("mojibake fixed in:", changed)

# 3) screenshot harness default URL
sp = ROOT / "scripts/shot.py"
st = sp.read_text(encoding="utf-8")
st = st.replace('DEFAULT_URL = "http://127.0.0.1:5173/"', 'DEFAULT_URL = "http://localhost:5173/"')
sp.write_text(st, encoding="utf-8")
print("shot.py default url patched")
