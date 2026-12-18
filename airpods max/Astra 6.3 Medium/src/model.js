import * as T from "three";

const { sin, cos, PI, pow, abs } = Math,
  tau = 2 * PI;
const v = (...a) => new T.Vector3(...a);
export function group(parent, x = 0, y = 0, z = 0) {
  const g = new T.Group();
  parent.add(g);
  g.position.set(x, y, z);
  return g;
}
function mesh(parent, geo, mat, x = 0, y = 0, z = 0) {
  const m = new T.Mesh(geo, mat);
  parent.add(m);
  m.position.set(x, y, z);
  return m;
}
function surface(n, m, fn, repeat = 1, rows = 1) {
  const a = [],
    uv = [],
    idx = [];
  for (let j = 0; j <= m; j++)
    for (let i = 0; i <= n; i++) {
      const u = i / n,
        w = j / m,
        k = a.length / 3;
      a.push(...fn(u, w, j));
      uv.push(u * repeat, w * rows);
      if (i * j) idx.push(k - n - 2, k - n - 1, k, k - n - 2, k, k - 1);
    }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(a, 3));
  g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  if (n === 144) {
    const normal = g.attributes.normal;
    for (let j = 0; j <= m; j++) {
      const k = j * (n + 1),
        avg = v()
          .fromBufferAttribute(normal, k)
          .add(v().fromBufferAttribute(normal, k + n))
          .normalize();
      normal.setXYZ(k, avg.x, avg.y, avg.z);
      normal.setXYZ(k + n, avg.x, avg.y, avg.z);
    }
  }
  return g;
}
function rings(p, mat, profile, ex = 0.78, reps = 1) {
  return mesh(
    p,
    surface(
      144,
      profile.length - 1,
      (u, w, j) => {
        const [a, b, z] = profile[j],
          x = cos(u * tau),
          y = sin(u * tau);
        return [
          a * x * pow(abs(x) + 1e-8, ex - 1),
          b * y * pow(abs(y) + 1e-8, ex - 1),
          z,
        ];
      },
      reps,
      reps > 1 ? 4 : 1,
    ),
    mat,
  );
}
function tube(p, mat, points, r, n = 48) {
  return mesh(
    p,
    new T.TubeGeometry(
      new T.CatmullRomCurve3(points.map((a) => v(...a))),
      n,
      r,
      24,
      false,
    ),
    mat,
  );
}
function cyl(p, mat, r, h, x, y, z, up = false) {
  const m = mesh(p, new T.CylinderGeometry(r, r, h, 64), mat, x, y, z);
  if (!up) m.rotation.x = PI / 2;
  return m;
}
function plate(p, mat, width, height, depth, r, x, y, z) {
  let a = width / 2 - r,
    b = height / 2 - r;
  const shape = new T.Shape();
  [
    [a, b],
    [-a, b],
    [-a, -b],
    [a, -b],
  ].forEach(([i, j], k) =>
    shape.absarc(i, j, r, (k * PI) / 2, ((k + 1) * PI) / 2),
  );
  const d = Math.min(depth * 0.23, r * 0.38);
  return mesh(
    p,
    new T.ExtrudeGeometry(shape, {
      depth: depth - 2 * d,
      bevelThickness: d,
      bevelSize: d,
      bevelSegments: 4,
      curveSegments: 12,
    }),
    mat,
    x,
    y,
    z - depth / 2 + d,
  );
}
function arrayMesh(p, geo, mat, positions) {
  let m = new T.InstancedMesh(geo, mat, positions.length);
  positions.forEach(([x, y, z, a = 0], i) =>
    m.setMatrixAt(i, new T.Matrix4().makeRotationY(a).setPosition(x, y, z)),
  );
  p.add(m);
}
function map(fn) {
  const c = document.createElement("canvas");
  c.width = c.height = 512;
  const ctx = c.getContext("2d"),
    img = ctx.createImageData(512, 512);
  for (let i = 0; i < 512 ** 2; i++) {
    const val = fn((i % 512) / 512, Math.floor(i / 512) / 512, i);
    img.data.set([val, val, val, 255], 4 * i);
  }
  ctx.putImageData(img, 0, 0);
  const t = new T.CanvasTexture(c);
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}
const mat = (color, metalness = 0, roughness = 0.55, opts = {}) =>
  new T.MeshStandardMaterial({
    color,
    roughness,
    metalness,
    side: T.DoubleSide,
    ...opts,
  });
const steel = mat(0xbbc0c7, 1, 0.06),
  dark = mat(0x151820, 0.48, 0.4),
  black = mat(0x07080b),
  gold = mat(0xc9924e, 0.84, 0.24);
const knit = map((x, y) => {
  const a = tau * 8 * (x + y),
    b = tau * 8 * (x - y);
  return (
    158 +
    42 * (cos(a) + cos(b)) +
    12 * sin(2 * a + b) +
    9 * cos(3 * b) +
    12 * sin(4 * a - 2 * b)
  );
});
const hole = map(
  (x, y) => 128 + 110 * (cos(tau * 10 * (x + y)) + cos(tau * 10 * (x - y))),
);
const grain = map((x, y, i) => 255 * (0.5 + 0.5 * sin(75834 * sin(i * 27.1))));
const metal = mat(0xffffff, 0.92, 0.28, { bumpMap: grain, bumpScale: 0.006 });
// Stable object-space microstructure across the cup and control surfaces.
metal.onBeforeCompile = (shader) => {
  shader.vertexShader =
    "varying vec3 vAlloy;\n" +
    shader.vertexShader.replace(
      "#include <begin_vertex>",
      "#include <begin_vertex>\n vAlloy=position;",
    );
  shader.fragmentShader =
    "varying vec3 vAlloy;\n" +
    shader.fragmentShader.replace(
      "#include <roughnessmap_fragment>",
      `#include <roughnessmap_fragment>
 vec3 cell = fract(floor(vAlloy*14.0)*vec3(.1031,.11369,.13787));
 cell += dot(cell,cell.yzx+19.19);
 float fleck = fract((cell.x+cell.y)*cell.z)-.5;
 roughnessFactor += fleck*.045;
 diffuseColor.rgb *= 1.0 + fleck*.049;`,
    );
};
const band = mat(0xffffff, 0, 0.54),
  fabric = mat(0xffffff, 0, 0.82, {
    map: knit,
    bumpMap: knit,
    bumpScale: 0.32,
  });
const net = mat(0xffffff, 0, 0.7, {
  map: hole,
  alphaMap: hole,
  alphaTest: 0.25,
  bumpMap: hole,
  bumpScale: 0.23,
});
const leather = mat(0xffffff, 0, 0.66, { bumpMap: grain, bumpScale: 0.034 });
const lining = mat(0xffffff, 0, 0.8, {
  map: knit,
  bumpMap: knit,
  bumpScale: 0.15,
});
const palette = [
  ["eceef0", "e4e2df", "e6e5e2", "f5f4f1", "cececb", "a4a5a7"],
  ["54545a", "202023", "36363c", "39393b", "393a40", "1f2024"],
  ["7297b8", "284967", "4a7093", "355b7b", "2e506d", "193b59"],
  ["fca39a", "bc4844", "ef8e86", "e87468", "ac413b", "9e4140"],
  ["bccebf", "80998a", "a4bca5", "adbfac", "7c9885", "59705f"],
].map((row) => row.map((x) => new T.Color("#" + x)));
export function tint(f) {
  const i = Math.floor(f),
    j = Math.ceil(f);
  [metal, band, fabric, net, leather, lining].forEach((m, k) =>
    m.color.copy(palette[i][k]).lerp(palette[j][k], f - i),
  );
}
function electronics(p) {
  const board = mat(0x202c2a, 0.32);
  plate(p, board, 34, 26, 2, 5, 0, 9, 0);
  plate(p, black, 15, 15, 2, 1, 0, 10, -2);
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const ctx = c.getContext("2d");
  ctx.fillStyle = "#141517";
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = "#ddd";
  ctx.font = "bold 52px Arial";
  ctx.fillText("H1", 30, 82);
  mesh(
    p,
    new T.PlaneGeometry(14, 14),
    mat(0xffffff, 0, 0.6, { map: new T.CanvasTexture(c) }),
    0,
    10,
    -3.1,
  ).rotation.y = PI;
  for (const s of [-1, 1]) {
    plate(p, dark, 15, 23, 5, 2, s * 10, -17, 0);
    tube(
      p,
      black,
      [
        [s * 12, -24, 0],
        [s * 24, -28, 0],
        [s * 29, 2, 0],
        [s * 20, 26, 0],
        [s * 6, 32, 0],
        [s * 5, 20, 0],
      ],
      1.4,
    );
    tube(
      p,
      gold,
      [
        [s * 14, -18, 3],
        [s * 22, -14, 3],
        [s * 22, 10, 2],
        [s * 10, 14, 1],
      ],
      0.42,
    );
    for (let i = 0; i < 9; i++)
      plate(p, gold, 3, 0.58, 0.45, 0.2, s * 12, 2 + i * 1.8, -1.3);
    cyl(p, steel, 2, 4, s * 19, 26, 0);
    cyl(p, black, 1.35, 5, s * 19, 26, 0);
  }
}
function speaker(p) {
  cyl(p, dark, 20, 3, 0, 0, 0);
  for (const s of [-1, 1]) {
    cyl(p, black, 18, 1, 0, 0, s * 1.9);
    for (let i = 0; i < 5; i++)
      mesh(
        p,
        new T.TorusGeometry(9 + i * 2, i === 4 ? 1.1 : 0.48, 12, 80),
        i % 2 ? gold : steel,
        0,
        0,
        s * 2.5,
      );
    cyl(p, dark, 9, 3, 0, 0, s * 3);
  }
}
function baffle(p) {
  rings(p, mat(0x434852, 0.25), [
    [0.1, 0.1, 1],
    [38, 47, 1],
    [39, 48, 0],
    [38, 47, -1],
    [31, 40, -1],
    [29, 38, -2],
    [26, 35, -4],
    [22, 31, -4],
    [21, 30, -3],
    [0.01, 0.01, -3],
  ]);
  rings(p, dark, [
    [31, 40, 1.1],
    [30, 39, 1.8],
    [27, 36, 2.3],
    [23, 32, 4],
    [22, 31, 4],
    [21, 30, 2],
  ]);
  for (let s of [-1, 1])
    for (let j of [-1, 1]) cyl(p, black, 2.7, 5, s * 26, 25 * j, 2);
  const holes = [],
    bolts = [];
  for (let j = -3; j <= 3; j++)
    for (let i = -3; i <= 3; i++) {
      let x = (i + (j % 2) * 0.5) * 6.4,
        y = j * 6.7;
      if ((x / 18) ** 2 + (y / 26) ** 2 <= 1) holes.push([x, y, -3.25]);
    }
  arrayMesh(p, new T.CircleGeometry(2.46, 24), black, holes);
  arrayMesh(p, new T.TorusGeometry(2.49, 0.22, 8, 24), dark, holes);
  for (let i = 0; i < 8; i++) {
    let a = ((i + 0.5) * tau) / 8;
    bolts.push([34 * cos(a), 44 * sin(a), -1.32]);
  }
  arrayMesh(p, new T.CircleGeometry(1.5, 24), steel, bolts);
  arrayMesh(
    p,
    new T.CircleGeometry(0.75, 8),
    black,
    bolts.map(([x, y, z]) => [x, y, z - 0.03]),
  );
  for (let s of [-1, 1]) {
    plate(p, black, 3, 10, 1.4, 1.4, s * 33, 0, -1);
    cyl(p, gold, 1, 1, s * 8, 42, -1.4);
  }
}
function cushion(p, s) {
  rings(p, band, [
    [0.1, 0.1, 0],
    [37, 46, 0],
    [38, 47, -1],
    [37, 46, -2],
    [0.1, 0.1, -2],
  ]);
  rings(
    p,
    lining,
    [
      [36, 45, 0.1],
      [35, 44, 0.65],
      [32, 41, 0.65],
      [31, 40, 0.2],
      [27, 36, 0.2],
      [25, 34, 1.8],
      [22, 31, 2],
      [21, 30, 1],
      [0.1, 0.1, 1],
    ],
    0.78,
    16,
  );
  const profile = [];
  for (let j = 0; j <= 40; j++) {
    const t = (j * tau) / 40;
    profile.push([30 + 10 * cos(t), 39.5 + 10 * cos(t), -11 + 10.7 * sin(t)]);
  }
  rings(p, fabric, profile, 0.8, 19);
  const screen = mesh(p, new T.PlaneGeometry(50, 69), lining, 0, 0, -3);
  screen.geometry.attributes.uv.array.forEach((_, i, a) => (a[i] *= 5));
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  let ctx = c.getContext("2d");
  ctx.fillStyle = "#fff";
  ctx.font = "140px Arial";
  ctx.textAlign = "center";
  ctx.fillText(s > 0 ? "R" : "L", 128, 180);
  mesh(
    p,
    new T.PlaneGeometry(38, 38),
    mat(0xbac4cb, 0, 0.88, {
      map: new T.CanvasTexture(c),
      transparent: true,
      opacity: 0.49,
    }),
    0,
    0,
    -3.2,
  ).rotation.y = PI;
}
function controls(p) {
  const crown = group(p, 17, 47.9, 8);
  crown.rotation.z = -0.34;
  cyl(crown, black, 5.65, 0.9, 0, 0, 0, true);
  const dial = group(crown, 0, 0.8);
  cyl(dial, metal, 5.1, 2.9, 0, 0.5, 0, true);
  cyl(dial, metal, 4.88, 0.34, 0, 2, 0, true);
  arrayMesh(
    dial,
    new T.CylinderGeometry(0.133, 0.155, 2.42, 8),
    metal,
    Array.from({ length: 96 }, (_, i) => [
      5.1 * sin((tau * i) / 96),
      0.51,
      5.1 * cos((tau * i) / 96),
    ]),
  );
  const button = group(p, -18, 47.5, 8);
  button.rotation.z = 0.36;
  plate(button, dark, 12, 4, 1.1, 2, 0, 0, 0).rotation.x = -PI / 2;
  plate(button, metal, 11.5, 3.6, 1.6, 1.75, 0, 0.5, 0).rotation.x = -PI / 2;
  return { dial, button };
}
function cup(root, s) {
  const hinge = group(root, s * 78, 1);
  const swivel = group(hinge),
    center = group(swivel, 0, -49, -8);
  const shell = group(center);
  const inset = group(shell, 0, 0, 2);
  rings(inset, dark, [
    [0.1, 0.1, 0],
    [34, 43, 0],
    [36, 45, -0.6],
    [35, 44, -1],
    [31, 40, -1.4],
    [28, 37, -0.8],
    [0.1, 0.1, -0.8],
  ]);
  for (let k = 0; k < 8; k++) {
    const a = ((k + 0.5) * tau) / 8;
    cyl(inset, steel, 1.55, 1, 32 * cos(a), 41 * sin(a), -1.48);
    cyl(inset, black, 0.79, 1.15, 32 * cos(a), 41 * sin(a), -1.48);
  }
  tube(
    inset,
    gold,
    [
      [-21, 29, -1],
      [-26, 24, -1],
      [-25, 0, -1],
      [-21, -26, -1],
      [0, -32, -1],
    ],
    0.4,
  );

  rings(shell, metal, [
    [0.01, 0.01, 3],
    [33, 42, 3],
    [37, 46, 2],
    [38.5, 47.5, 0],
    [39, 48, -0.2],
    [40, 49, 0.4],
    [40.7, 49.7, 2],
    [41, 50, 5],
    [40.7, 49.7, 8],
    [40, 49, 10],
    [38.7, 47.7, 12.5],
    [36, 45, 15],
    [32, 41, 17],
    [25, 34, 18.6],
    [16, 24, 19.5],
    [8, 12, 19.9],
    [0.01, 0.01, 20],
  ]);
  for (let d of [-1, 1]) {
    const port = group(shell, d * 40.94, 0, 5);
    port.rotation.y = (d * PI) / 2;
    for (let j of [-1, 1])
      plate(port, dark, 1.45, 6, 0.64, 0.68, 0, j * 7.5, 0.04);
  }
  const bottom = group(shell, 0, -50, 6);
  bottom.rotation.x = PI / 2;
  plate(bottom, black, 10, 2.3, 0.5, 1, 0, 0, 0);
  cyl(bottom, dark, 0.76, 0.6, 8, 0, 0);
  const board = group(center),
    driver = group(center),
    grille = group(center),
    pad = group(center);
  electronics(board);
  speaker(driver);
  baffle(grille);
  cushion(pad, s);
  return {
    s,
    hinge,
    swivel,
    center,
    board,
    driver,
    grille,
    pad,
    shell,
    ...(s > 0 ? controls(shell) : {}),
  };
}
function arch(p) {
  function point(u, d) {
    let t = (u - 0.5) * 2.38,
      span = 20 * pow(Math.max(0, sin(u * PI)), 0.55);
    const r = 79 - (1 - d * d) * span * 0.44;
    return [r * sin(t), 14 + r * cos(t), span * d];
  }
  mesh(
    p,
    surface(160, 48, (u, w) => point(u, 2 * w - 1), 15, 4),
    net,
  );
  for (const s of [-1, 1]) {
    tube(
      p,
      band,
      Array.from({ length: 81 }, (_, i) => point(i / 80, s)),
      3.25,
      120,
    );
    const arc = group(p);
    arc.scale.x = s;
    const sleeve = group(p);
    sleeve.scale.x = s;
    sleeve.name = "sleeve";
    tube(
      sleeve,
      band,
      [
        [72.8, 43.36, 0],
        [76.4, 33, 0],
        [78, 22, 0],
        [78, 12, 0],
      ],
      4.9,
    );
    mesh(sleeve, new T.SphereGeometry(4.88, 40, 28), band, 72.8, 43.36, 0);
    cyl(sleeve, steel, 5, 2.4, 78, 11, 0, true);
    cyl(arc, steel, 2.76, 16, 78, 7, 0, true);
    mesh(arc, new T.SphereGeometry(3.4, 32, 24), steel, 78, 1, 0);
  }
}
function smartCase(root) {
  const bag = group(root);
  for (let s of [-1, 1]) {
    let pocket = group(bag, s * 46, -50, 0);
    pocket.rotation.z = -s * 0.47;
    const sleeve = rings(pocket, leather, [
      [0.1, 0.1, -34],
      [38, 47, -34],
      [43, 53, -29],
      [44, 54, -19],
      [44, 54, 6],
      [43, 53, 12],
      [40, 50, 16],
      [34, 44, 19],
      [24, 34, 21],
      [0.1, 0.1, 22],
    ]);
    const clampEdge = (x) => Math.max(0, (x - 26) / 18);
    const xyz = sleeve.geometry.attributes.position;
    for (let i = 0; i < xyz.count; i++) {
      let x = xyz.getX(i),
        y = xyz.getY(i),
        z = xyz.getZ(i);
      const edge = Math.exp(-(((y - 17) / 11) ** 2));
      xyz.setX(i, x * (1 + 0.09 * edge * clampEdge(s * x)));
      if (y < -39 && z > 0) xyz.setZ(i, z - 0.6 * (-39 - y));
    }
    sleeve.geometry.computeVertexNormals();
  }
  plate(bag, leather, 88, 59, 4, 14, 0, -41, -27);
  const flap = group(bag, 0, 0, -30);
  plate(flap, leather, 92, 54, 3, 1, 0, 0, 27).rotation.x = PI / 2;
  plate(flap, leather, 92, 42, 3, 12, 0, -19, 54);
  return { bag, flap };
}
export function model(scene) {
  const root = group(scene);
  arch(root);
  return { root, cups: [cup(root, -1), cup(root, 1)], ...smartCase(root) };
}
