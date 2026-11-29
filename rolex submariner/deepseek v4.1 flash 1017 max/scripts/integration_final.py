"""Final integration: caseback escape, production debug gating, QA URL hooks."""
from pathlib import Path

root = Path(r"C:\ARJUN\PROJECTS\watch")

# caseback further out of the movement sight-line
p = root / "src/three/watch/Caseback.tsx"
s = p.read_text(encoding="utf-8")
s = s.replace("g.position.set(open * 0.058, open * 0.02, -open * 0.022);", "g.position.set(open * 0.066, open * 0.024, -open * 0.016);")
p.write_text(s, encoding="utf-8")

# debug API only in development or with ?qa=1 (production UI has no controls)
p = root / "src/main.tsx"
s = p.read_text(encoding="utf-8")
s = s.replace(
    "installDebugApi();",
    """const __params = new URLSearchParams(window.location.search);
if (import.meta.env.DEV || __params.has("qa") || __params.has("debug")) {
  installDebugApi();
}""",
)
p.write_text(s, encoding="utf-8")

# QA harness points at the preview with the debug flag
for name in ("shot.py", "qa_final.py", "build_reference_manifest.py"):
    p = root / "scripts" / name
    if not p.exists():
        continue
    s = p.read_text(encoding="utf-8")
    s = s.replace('DEFAULT_URL = "http://localhost:5173/"', 'DEFAULT_URL = "http://localhost:4173/?qa=1"')
    s = s.replace('URL = "http://localhost:4173/"', 'URL = "http://localhost:4173/?qa=1"')
    s = s.replace('page.goto("http://localhost:5173/"', 'page.goto("http://localhost:4173/?qa=1"')
    s = s.replace('page.goto(URL', 'page.goto(URL')
    p.write_text(s, encoding="utf-8")

# also default the shot URL to the preview
p = root / "scripts/shot.py"
s = p.read_text(encoding="utf-8")
s = s.replace('ap.add_argument("--url", default="http://localhost:4173/?qa=1")', 'ap.add_argument("--url", default="http://localhost:4173/?qa=1")')
p.write_text(s, encoding="utf-8")
print("final integration patched")
