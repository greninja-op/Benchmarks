"""Camera/watch choreography v3 — fix hero centring, side rests, explosion, water framing."""
from pathlib import Path
import re

p = Path(r"C:\ARJUN\PROJECTS\watch\src\core\timeline.ts")
s = p.read_text(encoding="utf-8")

cam = """const CAMERA_KEYS: readonly CameraKey[] = [
  // 01 — arrival: close three-quarter hero, crown centred low, bracelet runs out of frame
  { p: 0.0, pos: [0.012, 0.063, 0.072], target: [0.0, 0.0, 0.0], fov: 31 },
  { p: 0.03, pos: [0.012, 0.06, 0.074], target: [0.0, 0.001, 0.0], fov: 31 },
  { p: 0.06, pos: [0.011, 0.058, 0.076], target: [0.0, 0.002, 0.0], fov: 31 },
  { p: 0.085, pos: [0.008, 0.045, 0.09], target: [0.0, 0.001, 0.0], fov: 31 },
  { p: 0.1, pos: [0.005, 0.022, 0.104], target: [0.0, 0.0, 0.0], fov: 31 },
  // 02 — date optics: front-on dial, then a slow dolly to three o'clock
  { p: 0.12, pos: [0.004, 0.006, 0.098], target: [0.001, 0.0, 0.0], fov: 31 },
  { p: 0.135, pos: [0.015, 0.003, 0.072], target: [0.0105, 0.0, 0.001], fov: 29 },
  { p: 0.145, pos: [0.019, 0.0022, 0.06], target: [0.0112, 0.0, 0.0014], fov: 27 },
  { p: 0.165, pos: [0.0185, 0.0018, 0.058], target: [0.0112, 0.0, 0.0014], fov: 27 },
  { p: 0.18, pos: [0.03, 0.008, 0.085], target: [0.006, 0.0, 0.001], fov: 30 },
  // 03 — crown: orbit to the crown side, hands still visible, then macro
  { p: 0.21, pos: [0.058, 0.014, 0.055], target: [0.019, 0.0, 0.0], fov: 29 },
  { p: 0.23, pos: [0.066, 0.012, 0.046], target: [0.023, 0.0, 0.0], fov: 28 },
  { p: 0.26, pos: [0.052, 0.017, 0.064], target: [0.007, 0.0, 0.001], fov: 30 },
  { p: 0.28, pos: [0.051, 0.014, 0.06], target: [0.015, 0.0, 0.0], fov: 29 },
  { p: 0.3, pos: [0.038, 0.012, 0.076], target: [0.008, 0.0, 0.0], fov: 30 },
  // 04 — bezel: rise above the insert, then widen to the vertical side rest
  { p: 0.32, pos: [0.028, 0.062, 0.082], target: [0.0, 0.004, 0.002], fov: 29 },
  { p: 0.34, pos: [0.052, 0.04, 0.096], target: [0.0, 0.0, 0.0], fov: 31 },
  { p: 0.36, pos: [0.098, 0.03, 0.118], target: [0.004, -0.002, 0.0], fov: 32 },
  // 05 — front explosion: three-quarter side view so the axial layers read
  { p: 0.39, pos: [0.122, 0.036, 0.112], target: [0.0, -0.004, 0.002], fov: 32 },
  { p: 0.42, pos: [0.132, 0.044, 0.098], target: [0.0, -0.004, 0.008], fov: 33 },
  { p: 0.46, pos: [0.13, 0.05, 0.082], target: [0.0, -0.002, 0.014], fov: 34 },
  { p: 0.49, pos: [0.11, 0.046, 0.045], target: [0.0, 0.0, 0.01], fov: 34 },
  // 06 — rear: orbit around to the caseback side, then reassemble
  { p: 0.52, pos: [0.045, 0.036, -0.118], target: [0.0, -0.004, -0.028], fov: 33 },
  { p: 0.55, pos: [0.034, 0.038, -0.118], target: [0.0, -0.004, -0.016], fov: 32 },
  { p: 0.58, pos: [0.028, 0.036, -0.11], target: [0.0, -0.002, -0.006], fov: 32 },
  { p: 0.59, pos: [0.1, 0.03, 0.055], target: [0.0, -0.002, 0.0], fov: 33 },
  // 07 — chromalight: settle face-on, hold while the studio fades
  { p: 0.63, pos: [0.012, 0.008, 0.11], target: [0.0, 0.0, 0.0], fov: 31 },
  { p: 0.67, pos: [0.003, 0.004, 0.098], target: [0.0, 0.0, 0.0], fov: 31 },
  { p: 0.7, pos: [0.001, 0.003, 0.096], target: [0.0, 0.0, 0.0], fov: 31 },
  { p: 0.72, pos: [0.0, 0.004, 0.1], target: [0.0, 0.0, 0.0], fov: 31 },
  // 08 — dry pre-dive: pull back, raise the watch above the water plane
  { p: 0.75, pos: [0.09, 0.03, 0.165], target: [0.0, 0.035, 0.0], fov: 34 },
  { p: 0.77, pos: [0.135, 0.026, 0.2], target: [0.0, 0.048, 0.0], fov: 35 },
  { p: 0.8, pos: [0.15, 0.024, 0.215], target: [0.0, 0.05, 0.0], fov: 35 },
  // 09 — impact: side-on, waterline in view, full watch retained
  { p: 0.82, pos: [0.142, 0.02, 0.212], target: [0.0, 0.012, 0.0], fov: 35 },
  { p: 0.84, pos: [0.138, 0.016, 0.207], target: [0.0, -0.014, 0.0], fov: 35 },
  { p: 0.87, pos: [0.13, 0.013, 0.2], target: [0.0, -0.05, 0.0], fov: 35 },
  // 10 — depth: follow the watch below the surface, three-quarter
  { p: 0.9, pos: [0.085, -0.026, 0.16], target: [0.0, -0.086, 0.0], fov: 34 },
  { p: 0.93, pos: [0.068, -0.036, 0.15], target: [0.0, -0.096, 0.0], fov: 34 },
  { p: 0.95, pos: [0.06, -0.038, 0.145], target: [0.0, -0.1, 0.0], fov: 34 },
  // 11 — finale: upright, centred, entire bracelet visible
  { p: 0.97, pos: [0.035, -0.042, 0.165], target: [0.0, -0.098, 0.0], fov: 33 },
  { p: 0.99, pos: [0.004, -0.044, 0.17], target: [0.0, -0.092, 0.0], fov: 33 },
  { p: 1.0, pos: [0.0, -0.044, 0.17], target: [0.0, -0.092, 0.0], fov: 33 },
];"""

watch = """const WATCH_KEYS: readonly WatchKey[] = [
  // 01 — arrival: crown down-centred, dial laid back beneath the lens
  { p: 0.0, pos: [0.0, 0.0, 0.0], rx: -66, ry: 2, rz: -92 },
  { p: 0.03, pos: [0.0, 0.0, 0.0], rx: -66, ry: 2, rz: -92 },
  { p: 0.06, pos: [0.0, 0.0, 0.0], rx: -64, ry: 2, rz: -92 },
  { p: 0.085, pos: [0.0, 0.0, 0.0], rx: -40, ry: 1, rz: -62 },
  // 02 — date optics: square to the lens
  { p: 0.115, pos: [0.0, 0.0, 0.0], rx: 0, ry: 0, rz: 0 },
  { p: 0.18, pos: [0.0, 0.0, 0.0], rx: -3, ry: 6, rz: 0 },
  // 03 — crown: present the crown flank but keep the dial readable
  { p: 0.21, pos: [0.0, 0.0, 0.0], rx: -4, ry: 26, rz: 0 },
  { p: 0.23, pos: [0.0, 0.0, 0.0], rx: -4, ry: 32, rz: 0 },
  { p: 0.26, pos: [0.0, 0.0, 0.0], rx: -3, ry: 18, rz: 0 },
  { p: 0.28, pos: [0.0, 0.0, 0.0], rx: -3, ry: 24, rz: 0 },
  { p: 0.3, pos: [0.0, 0.0, 0.0], rx: 0, ry: 8, rz: 0 },
  // 04 — bezel: present the insert to the macro lens, then a three-quarter side rest
  { p: 0.32, pos: [0.0, 0.0, 0.0], rx: -10, ry: 2, rz: 0 },
  { p: 0.34, pos: [0.0, 0.0, 0.0], rx: -3, ry: -4, rz: 0 },
  { p: 0.36, pos: [0.004, 0.0, 0.0], rx: 0, ry: -12, rz: 0 },
  // 05 — front explosion: rotate slowly toward the camera as the layers release
  { p: 0.39, pos: [0.003, 0.0, 0.0], rx: 0, ry: 0, rz: 0 },
  { p: 0.42, pos: [0.001, 0.0, 0.0], rx: 0, ry: 15, rz: 0 },
  { p: 0.46, pos: [0.0, 0.0, 0.0], rx: 0, ry: 32, rz: 0 },
  { p: 0.49, pos: [0.0, 0.0, 0.0], rx: 0, ry: 20, rz: 0 },
  // 06 — rear explosion / reassembly
  { p: 0.52, pos: [0.0, 0.0, 0.0], rx: 0, ry: 0, rz: 0 },
  { p: 0.55, pos: [0.0, 0.0, 0.0], rx: 0, ry: 0, rz: 0 },
  { p: 0.58, pos: [0.0, 0.0, 0.0], rx: 0, ry: 0, rz: 0 },
  { p: 0.59, pos: [0.0, 0.0, 0.0], rx: 0, ry: -15, rz: 0 },
  // 07 — chromalight: face-on hold
  { p: 0.63, pos: [0.0, 0.0, 0.0], rx: -2, ry: -6, rz: 0 },
  { p: 0.67, pos: [0.0, 0.0, 0.0], rx: 0, ry: 0, rz: 0 },
  { p: 0.7, pos: [0.0, 0.0, 0.0], rx: 0, ry: 0, rz: 0 },
  { p: 0.72, pos: [0.0, 0.0, 0.0], rx: 0, ry: 0, rz: 0 },
  // 08 — dry pre-dive: raised, three-quarter side, complete bracelet in air
  { p: 0.75, pos: [0.0, 0.032, 0.0], rx: -10, ry: 26, rz: 0 },
  { p: 0.77, pos: [0.0, 0.048, 0.0], rx: -12, ry: 32, rz: 0 },
  { p: 0.8, pos: [0.0, 0.05, 0.0], rx: -12, ry: 32, rz: 0 },
  // 09 — impact: perpendicular descent through the surface
  { p: 0.82, pos: [0.0, 0.016, 0.0], rx: -8, ry: 26, rz: 0 },
  { p: 0.84, pos: [0.0, -0.014, 0.0], rx: -6, ry: 22, rz: 0 },
  { p: 0.87, pos: [0.0, -0.058, 0.0], rx: -4, ry: 18, rz: 0 },
  // 10 — depth: three-quarter underwater
  { p: 0.9, pos: [0.0, -0.086, 0.0], rx: -4, ry: 22, rz: 0 },
  { p: 0.93, pos: [0.0, -0.096, 0.0], rx: -2, ry: 14, rz: 0 },
  { p: 0.95, pos: [0.0, -0.1, 0.0], rx: 0, ry: 10, rz: 0 },
  // 11 — finale: upright front-on
  { p: 0.97, pos: [0.0, -0.1, 0.0], rx: 0, ry: 5, rz: 0 },
  { p: 0.99, pos: [0.0, -0.1, 0.0], rx: 0, ry: 1, rz: 0 },
  { p: 1.0, pos: [0.0, -0.1, 0.0], rx: 0, ry: 0, rz: 0 },
];"""
s = re.sub(r"const CAMERA_KEYS: readonly CameraKey\[\] = \[.*?\n\];", cam, s, flags=re.S)
s = re.sub(r"const WATCH_KEYS: readonly WatchKey\[\] = \[.*?\n\];", watch, s, flags=re.S)
p.write_text(s, encoding="utf-8")

# caseback lateral escape a little tighter
cb = Path(r"C:\ARJUN\PROJECTS\watch\src\three\watch\Caseback.tsx")
t = cb.read_text(encoding="utf-8")
t = t.replace("g.position.set(open * 0.043, open * 0.013, -open * 0.034);", "g.position.set(open * 0.05, open * 0.016, -open * 0.027);")
cb.write_text(t, encoding="utf-8")
print("choreography v3 applied")
