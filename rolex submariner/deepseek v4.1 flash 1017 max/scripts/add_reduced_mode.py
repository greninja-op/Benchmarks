"""Integrate reduced-motion mode and reduced chapter navigation."""
from pathlib import Path

root = Path(r"C:\ARJUN\PROJECTS\watch")

# App: render ReducedNav
p = root / "src/App.tsx"
s = p.read_text(encoding="utf-8")
if "ReducedNav" not in s:
    s = s.replace(
        'import { DetailsPanel } from "./ui/DetailsPanel";',
        'import { DetailsPanel } from "./ui/DetailsPanel";\nimport { ReducedNav } from "./ui/ReducedNav";',
    )
    s = s.replace("      <Overlay />\n", "      <Overlay />\n      <ReducedNav />\n")
    p.write_text(s, encoding="utf-8")

# Scroll driver: reduced motion = static poses, no long scroll
p = root / "src/ui/useScrollDriver.ts"
s = p.read_text(encoding="utf-8")
old = """    const track = document.getElementById("scroll-track");
    const trigger = track
      ? ScrollTrigger.create({"""
new = """    const track = document.getElementById("scroll-track");
    const trigger = track && !reduce.matches
      ? ScrollTrigger.create({"""
assert old in s
s = s.replace(old, new)
old2 = """    const entrance = gsap.to(runtime, {
      entrance: 1,
      duration: 1.5,
      ease: "power2.out",
      delay: 0.5,
    });"""
new2 = """    if (reduce.matches) {
      // Reduced motion: stable chapter poses, no pinned scroll film.
      runtime.entrance = 1;
      runtime.pTarget = 0.06;
      runtime.p = 0.06;
      document.documentElement.classList.add("is-reduced");
    }
    const entrance = gsap.to(runtime, {
      entrance: 1,
      duration: reduce.matches ? 0.01 : 1.5,
      ease: "power2.out",
      delay: reduce.matches ? 0 : 0.5,
    });"""
assert old2 in s
s = s.replace(old2, new2)
p.write_text(s, encoding="utf-8")

# CSS: reduced navigation + hide the long scroll track
p = root / "src/styles/global.css"
s = p.read_text(encoding="utf-8")
if ".reduced-nav" not in s:
    s += """

/* --------------------------------------------------------------------------
   Reduced-motion chapter mode
   -------------------------------------------------------------------------- */
html.is-reduced .scroll-track {
  height: 100vh !important;
}
html.is-reduced .scroll-hint {
  display: none;
}
html.is-reduced .chapter {
  transition: opacity 0.2s linear !important;
}
html.is-reduced .grain {
  display: none;
}
.reduced-nav {
  position: fixed;
  left: 50%;
  bottom: 20px;
  transform: translateX(-50%);
  z-index: 6;
  width: min(1100px, calc(100vw - 32px));
  padding: 14px 18px 12px;
  background: rgba(247, 248, 250, 0.94);
  border: 1px solid rgba(16, 40, 59, 0.14);
  box-shadow: 0 10px 40px rgba(4, 16, 27, 0.12);
}
.reduced-nav-label {
  margin: 0 0 10px;
  font-family: var(--font-sans);
  font-size: 8.5px;
  letter-spacing: 0.24em;
  text-transform: uppercase;
  color: rgba(16, 40, 59, 0.5);
}
.reduced-nav-list {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 10px;
}
.reduced-nav-button {
  appearance: none;
  border: 0;
  background: transparent;
  font-family: var(--font-sans);
  font-size: 10px;
  letter-spacing: 0.06em;
  color: rgba(16, 40, 59, 0.66);
  padding: 5px 8px;
  cursor: pointer;
  border-bottom: 1px solid transparent;
}
.reduced-nav-button span {
  color: var(--gold);
  margin-right: 6px;
  font-size: 8px;
  letter-spacing: 0.1em;
}
.reduced-nav-button:hover,
.reduced-nav-button:focus-visible,
.reduced-nav-button.is-active {
  color: #10283b;
  border-bottom-color: var(--gold);
  outline: none;
}
@media (max-width: 720px) {
  .reduced-nav {
    bottom: 10px;
    max-height: 42vh;
    overflow-y: auto;
  }
  .reduced-nav-button {
    font-size: 9px;
  }
}
"""
    p.write_text(s, encoding="utf-8")
print("reduced motion integrated")
