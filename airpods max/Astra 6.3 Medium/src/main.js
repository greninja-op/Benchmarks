import * as T from "three";
import "./style.css";
import { model, tint } from "./model";
const $ = (s) => document.querySelector(s),
  $$ = (s) => [...document.querySelectorAll(s)];
const canvas = $("canvas"),
  page = $("main"),
  copy = $("#copy"),
  leaders = $("#leaders"),
  labels = $("#labels");
const ctx = canvas.getContext("webgl2", { alpha: true, antialias: true });
if (!ctx) {
  $("aside").hidden = false;
  throw new Error("WebGL2 unavailable");
}
const renderer = new T.WebGLRenderer({
  canvas,
  context: ctx,
  alpha: true,
  antialias: true,
});
renderer.toneMapping = T.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.04;
const scene = new T.Scene(),
  cam = new T.PerspectiveCamera(23, 1, 1, 3000);
function studio() {
  const w = 512,
    h = 256,
    a = new Float32Array(w * h * 4);
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      let x = i / w,
        y = j / h;
      let light = 0.065 + 0.32 * y;
      for (const [u, v, s, t, b] of [
        [0.18, 0.61, 0.054, 0.21, 4],
        [0.73, 0.7, 0.16, 0.08, 3],
        [0.45, 0.42, 0.027, 0.2, 3.4],
        [0.9, 0.5, 0.02, 0.21, 2],
        [0.4, 0.9, 0.45, 0.05, 3],
      ]) {
        light += b * Math.exp(-(((x - u) / s) ** 6 + ((y - v) / t) ** 6));
      }
      a.set([light * 0.98, light, light * 1.04, 1], 4 * (j * w + i));
    }
  const tex = new T.DataTexture(a, w, h, T.RGBAFormat, T.FloatType);
  tex.mapping = T.EquirectangularReflectionMapping;
  tex.needsUpdate = true;
  const gen = new T.PMREMGenerator(renderer);
  scene.environment = gen.fromEquirectangular(tex).texture;
  gen.dispose();
  tex.dispose();
}
studio();
const key = new T.DirectionalLight(0xfffbf4, 1.62),
  rim = new T.DirectionalLight(0xdceaff, 2.6);
scene.add(key, rim);
const { root, cups, bag, flap } = model(scene),
  right = cups[1];
const names = ["Silver", "Space Gray", "Sky Blue", "Pink", "Green"],
  colors = ["#dededc", "#414248", "#6488a9", "#f69a93", "#a8c0aa"];
let chosen = 2,
  current = 2,
  manual = false,
  previous = -1,
  stage = 0,
  px = 0,
  py = 0,
  active = false;
const clamp = (x) => Math.min(Math.max(x, 0), 1),
  ease = (x) => x * x * (3 - 2 * x),
  lerp = T.MathUtils.lerp;
const stops = [0, 18.8, 35, 53, 65, 81, 100],
  limits = [0, 12, 26, 44, 58, 72, 88];
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const read = () =>
  (100 * scrollY) / (document.documentElement.scrollHeight - innerHeight);
let progress = read();
function go(i) {
  scrollTo({
    top:
      ((document.documentElement.scrollHeight - innerHeight) *
        stops[(i + 7) % 7]) /
      100,
    behavior: reduced.matches ? "instant" : "smooth",
  });
}
$("#home").onclick = () => go(0);
$$("nav button").forEach((b, i) => (b.onclick = () => go([0, 2, 5, 6][i])));
$$("#progress button").forEach(
  (b, i) => (b.onclick = () => go(stage + i * 2 - 1)),
);
$("#next").onclick = () => go(stage + 1);
names.forEach((name, i) => {
  const b = document.createElement("button");
  b.setAttribute("aria-label", name);
  b.title = name;
  b.style.setProperty("--dot", colors[i]);
  b.onclick = () => {
    chosen = i;
    manual = true;
    run();
  };
  $("#dots").append(b);
});
let audio,
  master,
  sounding = false;
$("#sound").onclick = () => {
  if (!audio) {
    audio = new AudioContext();
    master = audio.createGain();
    master.gain.value = 0;
    master.connect(audio.destination);
    [110, 164.81, 220.2, 277.18, 329.63, 493.88].forEach((f, i) => {
      const o = audio.createOscillator(),
        g = audio.createGain(),
        wave = audio.createOscillator(),
        mod = audio.createGain(),
        pan = audio.createStereoPanner();
      o.frequency.value = f;
      wave.frequency.value = 0.043 + i * 0.022;
      mod.gain.value = 0.55 / (i + 1);
      g.gain.value = 0.69 / (i + 1);
      pan.pan.value = Math.sin(i * 4) * 0.76;
      wave.connect(mod).connect(g.gain);
      o.connect(g).connect(pan).connect(master);
      wave.start();
      o.start();
    });
  }
  audio.resume();
  sounding = !sounding;
  master.gain.setTargetAtTime(sounding ? 0.088 : 0, audio.currentTime, 0.2);
  $("#sound").setAttribute("aria-pressed", sounding);
  $("#sound b").textContent = sounding ? "Sound on" : "Sound off";
};
function size() {
  cam.aspect = innerWidth / innerHeight;
  cam.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.65, 2100 / innerWidth));
  renderer.setSize(innerWidth, innerHeight, false);
  run();
}
function tag(obj, title, body, x, y, opacity) {
  const p = obj.getWorldPosition(new T.Vector3()).project(cam);
  const X = ((1 + p.x) * innerWidth) / 2,
    Y = ((1 - p.y) * innerHeight) / 2;
  const el = document.createElement("div");
  el.className = "tag";
  el.style.cssText =
    "top:" +
    y +
    "%;left:" +
    x +
    "%;transform:translate(-50%,-50%);opacity:" +
    opacity +
    ";width:" +
    (body ? "min(270px,42vw)" : "max-content");
  el.innerHTML = title + (body ? "<span>" + body + "</span>" : "");
  labels.append(el);
  leaders.insertAdjacentHTML(
    "beforeend",
    '<g opacity="' +
      opacity +
      '"><path d="M' +
      X +
      " " +
      Y +
      " L" +
      (innerWidth * x) / 100 +
      " " +
      (innerHeight * y) / 100 +
      '"/><circle cx="' +
      X +
      '" cy="' +
      Y +
      '" r="4.3"/></g>',
  );
}
function display(p, dt) {
  const mobile = cam.aspect < 0.8;
  const s = (a, b) => ease(clamp((p - a) / (b - a)));
  const blend = (...keys) =>
    keys.reduce((v, [a, b, t]) => lerp(v, t, s(a, b)), 0);
  stage = limits.findLastIndex((n) => n <= p);
  if (previous >= 0 && Math.abs(p - previous) > 0.005 && p >= 12 && p < 26)
    manual = false;
  previous = p;
  if (!manual)
    chosen =
      p < 12 || p >= 26
        ? 2
        : blend(
            [12, 13, 0],
            [14, 16, 1],
            [17, 18.8, 2],
            [19.5, 21.5, 3],
            [22, 24, 4],
            [24.5, 26, 2],
          );
  current = lerp(
    current,
    chosen,
    reduced.matches || Math.abs(chosen - current) < 0.003
      ? 1
      : 1 - Math.exp(-dt * 13),
  );
  tint(current);
  $("#finishes strong").textContent = names[Math.round(current)];
  $$("#dots button").forEach((b, i) => {
    const on = i === Math.round(current);
    b.classList.toggle("on", on);
    b.setAttribute("aria-pressed", on);
  });
  const hero = 1 - s(3, 11),
    control = s(26, 33) - s(40, 45),
    canopy = s(41, 46) - s(47, 52),
    inside = s(47, 52) - s(55, 60);
  const open = s(55, 61) - s(69, 74),
    detach = s(60, 64) - 0.8 * s(67, 69.8) - 0.2 * s(69.8, 70.25),
    technical = s(70, 76) - s(85, 90),
    explode = s(74, 79) - s(83, 87.6),
    end = s(86, 92);
  const bagUp = s(90, 96),
    close = s(96, 99.8);
  const rot = blend(
    [-1, 0, -0.58],
    [2, 12, 0.11],
    [12, 26, -0.84],
    [26, 34, -1.09],
    [36, 41, -0.89],
    [41, 46, -0.26],
    [47, 53, 0.87],
    [54, 61, 0],
    [70, 76, -0.13],
    [84, 90, 0],
  );
  root.rotation.set(
    0.12 - 0.29 * hero + 0.39 * control - 0.6 * canopy - 0.12 * end + py * hero,
    rot + px * hero,
    -0.155 * hero + 0.08 * control + 0.12 * inside,
    "ZYX",
  );
  for (const c of cups) {
    const side = c.s,
      exp = side === 1 ? explode : 0;
    c.hinge.rotation.z = -side * (0.47 - 0.24 * open - 0.47 * technical);
    c.swivel.rotation.y =
      side * (Math.PI / 2 + 1.495 * open - 1.57 * end) +
      technical * (side === 1 ? -3.23 : 0);
    c.center.position.x = 0;
    c.pad.position.z = -3.3 - 40 * Math.sqrt(Math.max(0, detach)) - 176 * exp;
    c.pad.position.x = -side * detach * 98;
    c.grille.position.z = -127 * exp;
    c.driver.position.z = 5 - 89 * exp;
    c.board.position.z = 11 - 50 * exp;
    c.driver.visible = c.board.visible = exp > 0.001;
  }
  page.style.setProperty(
    "--macro",
    Math.max(control, inside, canopy, technical, detach),
  );
  page.style.setProperty("--veil", inside);
  right.dial.rotation.y = s(29, 41) * 9;
  // Extend each polished arm inside its soft sleeve.
  for (const sleeve of root.children.filter((o) => o.name === "sleeve")) {
    sleeve.position.y = 5 * (s(6, 14) - s(22, 28));
    sleeve.scale.y = 1 - sleeve.position.y / 43.36;
  }
  bag.visible = bagUp > 0;
  bag.position.y = -340 * (1 - bagUp);
  flap.rotation.x = -1.565 * (1 - close);
  flap.children[1].rotation.x = -1.565 * (1 - close);
  const bend = flap.children[1].rotation.x;
  flap.children[1].position.set(
    0,
    -19 * Math.cos(bend),
    54 - 19 * Math.sin(bend),
  );
  scene.environmentRotation.y = 0.4 + Math.sin(0.12 * p) * 0.77;
  key.position.set(-4 + 6 * Math.sin(0.13 * p), 6, 4);
  rim.position.set(5, 3, -3 + Math.sin(0.15 * p) * 2);
  root.updateMatrixWorld(true);
  const pos = (obj) => obj.getWorldPosition(new T.Vector3()),
    target = new T.Vector3();
  const fit = (h, w) => Math.max(h, w / cam.aspect);
  const frames = [
    [0, [0, 17, 0], fit(292, 219)],
    [3, [0, 17, 0], fit(292, 219)],
    [12, [0, 0, 0], fit(253, 224)],
    [25, [0, 0, 0], fit(257, 228)],
    [33, pos(right.hinge), fit(85, 104)],
    [40, pos(right.dial), fit(69, 96)],
    [46, [0, 79, 0], fit(78, 142)],
    [47, [0, 79, 0], fit(78, 142)],
    [52, pos(right.pad), fit(135, 153)],
    [55, pos(right.pad), fit(128, 149)],
    [60, [0, 0, 0], fit(244, 310)],
    [64, [0, -12, 0], fit(301, 445)],
    [68, [0, -12, 0], fit(301, 445)],
    [71, [0, 0, 0], fit(253, 275)],
    [76, pos(right.center).lerp(pos(right.pad), 0.5), fit(181, 270)],
    [84, pos(right.center).lerp(pos(right.pad), 0.5), fit(181, 270)],
    [90, [0, 0, 0], fit(263, 272)],
    [100, [0, 0, 0], fit(270, 263)],
  ];
  const k = Math.max(
      1,
      frames.findIndex((a) => p <= a[0]),
    ),
    f = frames[k - 1],
    g = frames[k],
    t = s(f[0], g[0]);
  const vec = (a) => (Array.isArray(a) ? new T.Vector3(...a) : a);
  target.copy(vec(f[1])).lerp(vec(g[1]), t);
  target.y -= 24 * (s(89, 94) - s(94, 97));
  let height = lerp(f[2], g[2], t);
  const words = Math.max(canopy, inside, s(91, 97));
  if (mobile) {
    target.y += height * (words * 0.073 + 0.027 * technical - 0.016 * hero);
  } else target.x -= height * cam.aspect * 0.192 * words;
  cam.position.copy(target);
  cam.position.z += height / (2 * Math.tan((cam.fov * Math.PI) / 360));
  cam.updateMatrixWorld();
  $("h1").style.opacity = hero;
  $("#shadow").style.opacity = 1 - Math.max(control, canopy, inside, technical);
  $("#next").style.display = p < 5 ? "flex" : "none";
  $("output").innerHTML = "0" + (stage + 1) + " <span>/ 07</span>";
  $$("nav button").forEach((el, i) =>
    el.classList.toggle("active", i === [0, 1, 1, 1, 2, 2, 3][stage]),
  );
  copy.style.opacity = words;
  copy.style.visibility = words > 0.01 ? "visible" : "hidden";
  const [a, b, c] =
    p < 49
      ? [
          "Knit canopy",
          "Light by design.",
          "A breathable mesh canopy distributes weight across the head.",
        ]
      : p < 70
        ? [
            "Memory foam",
            "Woven for comfort.",
            "Acoustically engineered mesh wraps each cushion in a soft, immersive seal.",
          ]
        : [
            "Smart Case",
            "Rest easy.",
            "Up to 20 hours of listening. The Smart Case puts AirPods Max into an ultra-low-power state.",
          ];
  if ($("small").textContent !== a) {
    $("small").textContent = a;
    $("h2").textContent = b;
    $("p").textContent = c;
    $("a").style.display = p > 70 ? "inline-block" : "none";
  }
  labels.replaceChildren();
  leaders.replaceChildren();
  const alpha = s(31, 34) - s(39, 41);
  if (alpha > 0) {
    tag(
      right.dial,
      "Digital Crown",
      "Turn for volume. Press to play or pause, twice to skip, three times to go back. Hold for Siri.",
      mobile ? 74 : 84,
      mobile ? 23 : 32,
      alpha,
    );
    tag(
      right.button,
      "Noise control",
      "Press to switch between Active Noise Cancellation and Transparency mode.",
      mobile ? 26 : 15,
      mobile ? 74 : 59,
      alpha,
    );
  }
  const ex = s(76, 79) - s(83, 85);
  if (ex > 0)
    [
      [right.shell, "Aluminum"],
      [right.board, "H1 chip"],
      [right.driver, "40 mm driver"],
      [right.grille, "Acoustic baffle"],
      [right.pad, "Knit cushion"],
    ].forEach(([o, n], i) => tag(o, n, "", 15 + i * 17.5, i % 2 ? 81 : 19, ex));
  renderer.render(scene, cam);
}
let prevTime = 0;
let frameMs = 16,
  quality = 1;
function loop(now) {
  if (active && now - prevTime < 250 && now - prevTime > 0) {
    frameMs = 0.94 * frameMs + 0.06 * (now - prevTime);
    if (frameMs > 32 && quality === 1 && renderer.getPixelRatio() > 1.15) {
      quality = 0.78;
      renderer.setPixelRatio(Math.max(1, renderer.getPixelRatio() * quality));
    }
  }

  const dt = Math.min(0.32, (now - prevTime) / 1000);
  prevTime = now;
  let dest = read();
  if (reduced.matches)
    dest = stops[limits.findLastIndex((n) => n <= Math.max(0, dest))];
  progress =
    Math.abs(dest - progress) < 0.012 || reduced.matches
      ? dest
      : lerp(progress, dest, 1 - Math.exp(-dt * 12));
  display(Math.min(100, Math.max(0, progress)), dt);
  active = dest !== progress || current !== chosen;
  page.dataset.ready = active ? "moving" : "still";
  if (active) requestAnimationFrame(loop);
}
function run() {
  if (!active) {
    prevTime = performance.now() - 16;
    active = true;
    requestAnimationFrame(loop);
  }
}
reduced.addEventListener("change", run);
addEventListener("scroll", run);
addEventListener("resize", size);
addEventListener("pointermove", (e) => {
  if (progress < 10 && !reduced.matches && e.pointerType === "mouse") {
    px = (e.clientX / innerWidth - 0.5) * 0.16;
    py = (e.clientY / innerHeight - 0.5) * 0.1;
    run();
  }
});
size();
