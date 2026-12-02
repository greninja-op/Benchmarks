import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export interface WatchMaterials {
  steel: T.Material;
  polish: T.Material;
  gold: T.Material;
  brushedGold: T.Material;
  ceramic: T.Material;
  dial: T.Material;
  lume: T.Material;
  crystal: T.Material;
  lens: T.Material;
  dark: T.Material;
  white: T.Material;
}

const PI = Math.PI;
const TAU = PI * 2;
const DATE_RADIUS = .738;
export const dateStep = TAU / 31;

function group(parent: T.Group, name: string, x = 0, y = 0, z = 0) {
  const result = new T.Group();
  result.name = name;
  result.position.set(x, y, z);
  parent.add(result);
  return result;
}

function mesh(parent: T.Group, shape: T.BufferGeometry, material: T.Material, x = 0, y = 0, z = 0) {
  const result = new T.Mesh(shape, material);
  parent.add(result);
  result.position.set(x, y, z);
  return result;
}

function lathe(profile: [number, number][], segments = 128) {
  const geometry = new T.LatheGeometry(profile.map(([r, z]) => new T.Vector2(r, z)), segments);
  geometry.rotateX(PI / 2);
  return geometry;
}

function ring(parent: T.Group, material: T.Material, profile: [number, number][], x = 0, y = 0, z = 0) {
  return mesh(parent, lathe(profile), material, x, y, z);
}

function poly(points: [number, number][]) {
  const shape = new T.Shape();
  points.forEach(([x, y], i) => i ? shape.lineTo(x, y) : shape.moveTo(x, y));
  shape.closePath();
  return shape;
}

function rounded(w: number, h: number, r: number, x = 0, y = 0) {
  const shape = new T.Shape();
  const l = x - w / 2, b = y - h / 2;
  shape.moveTo(l + r, b);
  shape.lineTo(l + w - r, b);
  shape.quadraticCurveTo(l + w, b, l + w, b + r);
  shape.lineTo(l + w, b + h - r);
  shape.quadraticCurveTo(l + w, b + h, l + w - r, b + h);
  shape.lineTo(l + r, b + h);
  shape.quadraticCurveTo(l, b + h, l, b + h - r);
  shape.lineTo(l, b + r);
  shape.quadraticCurveTo(l, b, l + r, b);
  return shape;
}

function smoothMachining(geometry: T.BufferGeometry) {
  const position = geometry.getAttribute('position');
  const normal = geometry.getAttribute('normal');
  const patches = new Map<string, number[]>();
  for (let i = 0; i < position.count; ++i) {
    const key = [position.getX(i), position.getY(i), position.getZ(i)].map(v => Math.round(v * 100000)).join(':');
    const existing = patches.get(key);
    if (existing) existing.push(i);
    else patches.set(key, [i]);
  }
  const reference = new T.Vector3(), candidate = new T.Vector3(), blended = new T.Vector3();
  for (const indices of patches.values()) {
    const directions = indices.map(index => new T.Vector3().fromBufferAttribute(normal, index));
    for (let i = 0; i < indices.length; ++i) {
      reference.copy(directions[i]);
      blended.copy(reference);
      for (let j = 0; j < indices.length; ++j) {
        if (i === j) continue;
        candidate.copy(directions[j]);
        const alignment = reference.dot(candidate);
        if (alignment > .55 && alignment < .99999) blended.addScaledVector(candidate, alignment);
      }
      blended.normalize();
      normal.setXYZ(indices[i], blended.x, blended.y, blended.z);
    }
  }
}

function extrude(parent: T.Group, geometry: T.Shape, mat: T.Material, depth: number, bevel: number, z = 0, x = 0, y = 0) {
  const g = new T.ExtrudeGeometry(geometry, {
    depth, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3, bevelEnabled: bevel > 0, curveSegments: 20
  });
  return mesh(parent, g, mat, x, y, z);
}

function box(parent: T.Group, mat: T.Material, w: number, h: number, d: number, r: number, x: number, y: number, z: number) {
  return mesh(parent, new RoundedBoxGeometry(w, h, d, 2, r), mat, x, y, z);
}

function disk(parent: T.Group, mat: T.Material, radius: number, z: number, x = 0, y = 0, edge = .012, depth = .03) {
  return ring(parent, mat, [
    [0, -depth / 2], [radius - edge, -depth / 2], [radius, -depth / 2 + edge],
    [radius, depth / 2 - edge], [radius - edge, depth / 2], [0, depth / 2]
  ], x, y, z);
}

// Continuous scalloped tool flutes. The radii fade into turned highlight bands
// on the upper and lower chamfers so adjacent metal surfaces stay connected.
function grip(teeth: number, radii: [number, number, number][]) {
  const segments = teeth * 8;
  const positions: number[] = [], index: number[] = [];
  for (const [r, z, cut] of radii) {
    for (let i = 0; i < segments; i++) {
      const a = TAU * i / segments;
      const k = r - cut * Math.pow((1 + Math.cos(a * teeth)) / 2, 2.3);
      positions.push(Math.cos(a) * k, Math.sin(a) * k, z);
    }
  }
  for (let j = 0; j < radii.length - 1; j++) {
    for (let i = 0; i < segments; i++) {
      const a = j * segments + i, b = j * segments + (i + 1) % segments;
      const c = a + segments, d = b + segments;
      index.push(a, b, c, b, d, c);
    }
  }
  const result = new T.BufferGeometry();
  result.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  result.setIndex(index);
  result.computeVertexNormals();
  return result;
}

function canvas(size: number, draw: (ctx: CanvasRenderingContext2D, half: number) => void) {
  const surface = document.createElement('canvas');
  surface.width = surface.height = size;
  draw(surface.getContext('2d')!, size / 2);
  const map = new T.CanvasTexture(surface);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 8;
  return map;
}

function print(parent: T.Group, map: T.Texture, width: number, z: number) {
  return mesh(parent, new T.PlaneGeometry(width, width), new T.MeshStandardMaterial({
    map,
    alphaTest: .26, roughness: .39, metalness: .21,
    polygonOffset: true, polygonOffsetFactor: -1
  }), 0, 0, z);
}

function coronetPath(ctx: CanvasRenderingContext2D, x: number, y: number, scale: number, fill: string) {
  ctx.save(); ctx.translate(x, y); ctx.scale(scale, scale); ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(-13, -6); ctx.lineTo(-5, 7); ctx.quadraticCurveTo(0, 9, 5, 7);
  ctx.lineTo(13, -6); ctx.lineTo(5, 2); ctx.lineTo(6, -10);
  ctx.lineTo(1.5, 2); ctx.lineTo(0, -13); ctx.lineTo(-1.5, 2);
  ctx.lineTo(-6, -10); ctx.lineTo(-5, 2); ctx.closePath(); ctx.fill();
  for (const [dx, dy] of [[-13, -6], [-6, -10], [0, -13], [6, -10], [13, -6]]) {
    ctx.beginPath(); ctx.arc(dx, dy, 1.8, 0, TAU); ctx.fill();
  }
  ctx.strokeStyle = fill; ctx.lineWidth = 1.15;
  ctx.beginPath(); ctx.ellipse(0, 8.7, 4.8, 1.8, 0, 0, TAU); ctx.stroke();
  ctx.restore();
}

function bracelet(root: T.Group, mat: WatchMaterials) {
  const assembly = group(root, 'BraceletAssembly');
  const front = [
    [1.23, -.034, 1.33], [1.46, -.06, 1.31], [1.69, -.09, 1.28], [1.92, -.13, 1.24],
    [2.15, -.192, 1.19], [2.37, -.276, 1.15], [2.58, -.389, 1.11], [2.78, -.526, 1.08],
    [2.95, -.689, 1.05], [3.08, -.884, 1.02], [3.17, -1.10, 1.0], [3.20, -1.33, .99],
    [3.16, -1.55, .985], [3.07, -1.74, .98], [2.94, -1.90, .98], [2.77, -2.04, .98],
    [2.55, -2.14, .98], [2.32, -2.20, .98], [2.08, -2.24, .98], [1.84, -2.27, .98],
    [1.60, -2.29, .98], [1.36, -2.30, .98], [1.12, -2.31, .98]
  ];
  const pin = new T.CylinderGeometry(.025, .025, .013, 16).rotateZ(PI / 2);
  const pinSlot = new T.BoxGeometry(.009, .003, .029);
  for (const sign of [1, -1]) {
    const side = group(assembly, sign > 0 ? '12 o’clock links' : '6 o’clock links');
    front.forEach(([y, z, width], i) => {
      const previous = front[Math.max(i - 1, 0)], next = front[Math.min(i + 1, front.length - 1)];
      const pitch = sign * Math.atan2(next[1] - previous[1], next[0] - previous[0]);
      const link = group(side, i === 0 ? 'Solid end link' : 'Oyster link ' + i, 0, sign * y, z);
      link.rotation.x = pitch;
      const center = width * .42, outside = (width - center - .018) / 2;
      const length = i === 0 ? .273 : .214;
      box(link, mat.gold, center, length * 1.05, .182, .040, 0, 0, .012);
      for (const direction of [-1, 1]) {
        box(link, mat.steel, outside, length, .169, .036, direction * (width - outside) / 2, 0, 0);
        if (i > 0 && i < 13) {
          mesh(link, pin, mat.polish, direction * width / 2, .021, 0);
          mesh(link, pinSlot, mat.dark, direction * (width / 2 + .008), .021, 0);
        }
      }
    });
  }
  const clasp = group(assembly, 'Oysterlock folding clasp', 0, 0, -2.31);
  box(clasp, mat.steel, 1.01, 2.17, .16, .070, 0, 0, -.016);
  box(clasp, mat.brushedGold, .42, 1.91, .075, .036, 0, 0, -.098);
  box(clasp, mat.polish, .96, .32, .118, .035, 0, -.77, -.092);
  for (let j = 0; j < 8; j++) box(clasp, mat.dark, .32, .015, .01, .004, 0, -.55 + j * .139, .071);

  // Links keep their individual local frames for inspection. Their fixed
  // visible surfaces are batched per material, since the bracelet moves as one.
  assembly.updateWorldMatrix(true, true);
  const inverse = assembly.matrixWorld.clone().invert();
  const batch = new Map<T.Material, T.BufferGeometry[]>();
  const originals: T.Mesh<T.BufferGeometry, T.Material>[] = [];
  assembly.traverse(object => {
    if (!(object instanceof T.Mesh) || Array.isArray(object.material)) return;
    originals.push(object);
    const local = inverse.clone().multiply(object.matrixWorld);
    const copy = object.geometry.index ? object.geometry.toNonIndexed() : object.geometry.clone();
    copy.applyMatrix4(local);
    const surfaces = batch.get(object.material);
    if (surfaces) surfaces.push(copy);
    else batch.set(object.material, [copy]);
  });
  for (const item of originals) item.removeFromParent();
  for (const original of new Set(originals.map(item => item.geometry))) original.dispose();
  for (const [material, surfaces] of batch) {
    const combined = mergeGeometries(surfaces);
    if (!combined) throw new Error('Bracelet surface batch has incompatible geometry.');
    mesh(assembly, combined, material).name = 'Batched Oyster surfaces';
    for (const surface of surfaces) surface.dispose();
  }
  return assembly;
}

function buildCase(root: T.Group, mat: WatchMaterials) {
  const assembly = group(root, 'CaseAssembly');
  ring(assembly, mat.polish, [
    [1.055, -.285], [1.201, -.285], [1.253, -.254], [1.287, -.191], [1.297, -.137],
    [1.299, .062], [1.280, .116], [1.248, .157], [1.218, .172], [1.055, .172], [1.055, -.285]
  ]);
  ring(assembly, mat.steel, [
    [1.274, -.184], [1.297, -.144], [1.301, -.076], [1.300, .054], [1.283, .108]
  ]);
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
    const lug = new T.Shape();
    lug.moveTo(.60 * sx, .83 * sy);
    lug.quadraticCurveTo(.77 * sx, .62 * sy, 1.14 * sx, .52 * sy);
    lug.quadraticCurveTo(1.07 * sx, .92 * sy, .91 * sx, 1.24 * sy);
    lug.quadraticCurveTo(.855 * sx, 1.42 * sy, .781 * sx, 1.51 * sy);
    lug.lineTo(.648 * sx, 1.52 * sy);
    lug.quadraticCurveTo(.632 * sx, 1.44 * sy, .652 * sx, 1.197 * sy);
    lug.quadraticCurveTo(.668 * sx, .997 * sy, .60 * sx, .83 * sy);
    lug.closePath();
    const part = extrude(assembly, lug, mat.steel, .255, .045, -.186);
    part.name = 'Oyster sculpted lug';
    const p = part.geometry.getAttribute('position') as T.BufferAttribute;
    // The lug tips step subtly toward the wrist.
    for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) - .143 * Math.pow(Math.max(0, Math.abs(p.getY(i)) - .71), 1.12));
    part.geometry.computeVertexNormals();
    smoothMachining(part.geometry);
  }
  for (const sy of [-1, 1]) {
    const guard = new T.Shape();
    guard.moveTo(1.025, sy * .44);
    guard.quadraticCurveTo(1.22, sy * .50, 1.44, sy * .31);
    guard.quadraticCurveTo(1.49, sy * .256, 1.421, sy * .222);
    guard.quadraticCurveTo(1.24, sy * .25, 1.103, sy * .17);
    guard.lineTo(1.025, sy * .44);
    guard.closePath();
    const piece = extrude(assembly, guard, mat.polish, .183, .043, -.169);
    piece.name = 'Crown guard';
    smoothMachining(piece.geometry);
  }
  return assembly;
}

function buildBezel(root: T.Group, mat: WatchMaterials) {
  const bezel = group(root, 'BezelAssembly');
  mesh(bezel, grip(48, [
    [1.279, .093, 0], [1.315, .105, .020], [1.345, .137, .041],
    [1.349, .212, .049], [1.343, .243, .029], [1.313, .265, .008], [1.287, .268, 0]
  ]), mat.gold);
  ring(bezel, mat.gold, [
    [1.012, .19], [1.279, .19], [1.316, .24], [1.314, .26], [1.288, .281],
    [1.029, .322], [1.012, .314], [1.012, .19]
  ]);
  ring(bezel, mat.ceramic, [
    [1.043, .270], [1.283, .233], [1.309, .255], [1.308, .273], [1.291, .286],
    [1.048, .324], [1.029, .318], [1.043, .270]
  ]);
  const goldInk = new T.MeshStandardMaterial({ color: '#d8ab63', metalness: .84, roughness: .25 });
  const centerZ = (r: number) => .324 - (r - 1.048) * .155 + .0028;
  for (let i = 0; i < 60; i++) {
    if (i === 0 || i % 10 === 0 || (i > 15 && i % 5)) continue;
    const a = i * TAU / 60, r = 1.171;
    const tick = mesh(bezel, new T.PlaneGeometry(i % 5 ? .021 : .037, i % 5 ? .090 : .135), goldInk,
      Math.sin(a) * r, Math.cos(a) * r, centerZ(r));
    tick.rotation.order = 'ZYX';
    tick.rotation.x = -.154;
    tick.rotation.z = -a;
  }
  const words = canvas(1024, (ctx, h) => {
    ctx.fillStyle = '#e0b167';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = '500 70px Arial';
    for (const number of [10, 20, 30, 40, 50]) {
      const a = number * TAU / 60;
      ctx.save(); ctx.translate(h + 435 * Math.sin(a), h - 435 * Math.cos(a));
      ctx.rotate(a); ctx.fillText(String(number), 0, 0); ctx.restore();
    }
  });
  // Geometry follows the conical ceramic surface, including beneath print.
  const decal = new T.RingGeometry(1.038, 1.301, 256, 2);
  const pos = decal.getAttribute('position') as T.BufferAttribute;
  const uv = decal.getAttribute('uv') as T.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    pos.setZ(i, centerZ(Math.hypot(pos.getX(i), pos.getY(i))));
    uv.setXY(i, .5 + pos.getX(i) / 2.75, .5 + pos.getY(i) / 2.75);
  }
  const ink = new T.MeshStandardMaterial({ color: '#e5c699', map: words, metalness: .50,
    roughness: .28, alphaTest: .20 });
  mesh(bezel, decal, ink);
  extrude(bezel, poly([[-.083, 1.255], [.083, 1.255], [0, 1.076]]), mat.gold, .008, .005, centerZ(1.171));
  disk(bezel, mat.gold, .063, centerZ(1.174) + .021, 0, 1.174, .008, .032);
  disk(bezel, mat.lume, .048, centerZ(1.174) + .037, 0, 1.174, .009, .023);
  return bezel;
}

function buildDial(root: T.Group, mat: WatchMaterials) {
  const dial = group(root, 'DialAssembly');
  const plate = new T.Shape();
  plate.absarc(0, 0, 1.031, 0, TAU);
  plate.holes.push(rounded(.285, .149, .013, DATE_RADIUS) as T.Path);
  const dialFace = extrude(dial, plate, mat.dial, .018, .003, .153);
  const dialPositions = dialFace.geometry.getAttribute('position');
  const dialUvs = dialFace.geometry.getAttribute('uv');
  for (let i = 0; i < dialPositions.count; i++) {
    // Center the radial grain around the hand stack rather than in each tiled UV.
    dialUvs.setXY(i, .5 + dialPositions.getX(i) / 2.068, .5 + dialPositions.getY(i) / 2.068);
  }
  ring(dial, mat.polish, [
    [1.021, .161], [1.063, .165], [1.007, .267], [.99, .266],
    [1.021, .177], [1.021, .161]
  ]);
  const printing = canvas(1536, (ctx, h) => {
    ctx.translate(h, h);
    ctx.fillStyle = '#f3eae0'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    coronetPath(ctx, 0, -439, 1.63, '#f3eae0');
    ctx.font = '700 56px Georgia'; ctx.fillText('ROLEX', 0, -383);
    ctx.font = '500 25px Arial'; ctx.fillText('OYSTER PERPETUAL DATE', 0, -333);
    ctx.font = '600 32px Arial'; ctx.fillText('SUBMARINER', 0, 326);
    ctx.font = '500 23px Arial';
    ctx.fillText('1000 ft = 300 m', 0, 359);
    ctx.fillText('SUPERLATIVE CHRONOMETER', 0, 390);
    ctx.fillText('OFFICIALLY CERTIFIED', 0, 421);
    ctx.font = '500 18px Arial'; ctx.fillText('SWISS      MADE', 0, 711);
    for (let i = 0; i < 60; i++) {
      const a = TAU * i / 60;
      ctx.save(); ctx.rotate(a);
      ctx.fillRect(i % 5 ? -1.8 : -2.4, -730, i % 5 ? 3.6 : 4.8, i % 5 ? 19 : 31);
      ctx.restore();
    }
  });
  print(dial, printing, 2.041, .175);
  for (let i = 0; i < 12; i++) {
    if (i === 3) continue;
    const a = i * TAU / 12, rad = .823;
    const x = Math.sin(a) * rad, y = Math.cos(a) * rad;
    if (i === 0) {
      extrude(dial, poly([[-.125, .918], [.125, .918], [0, .709]]), mat.gold, .027, .010, .175);
      extrude(dial, poly([[-.091, .893], [.091, .893], [0, .75]]), mat.lume, .016, .005, .206);
    } else if (i % 3 === 0) {
      const holder = group(dial, 'Applied hour index', x, y, .176);
      holder.rotation.z = -a;
      extrude(holder, rounded(.103, .205, .014), mat.gold, .033, .009);
      extrude(holder, rounded(.072, .171, .009), mat.lume, .011, .006, .038);
    } else {
      disk(dial, mat.gold, .074, .191, x, y, .009, .038);
      disk(dial, mat.lume, .058, .214, x, y, .008, .021);
    }
  }
  // The dial is a solid plate with a cutout. No text is applied over the date aperture.
  return dial;
}

function buildDate(root: T.Group, mat: WatchMaterials) {
  const date = group(root, 'DateDisc');
  ring(date, mat.white, [[.645, .105], [.876, .105], [.887, .112], [.887, .138],
    [.875, .144], [.645, .144], [.632, .136], [.632, .109], [.645, .105]]);
  const numerals = canvas(2048, (ctx, h) => {
    ctx.fillStyle = '#17191c';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = '650 129px Arial';
    const radius = h * DATE_RADIUS / .915;
    for (let n = 1; n <= 31; n++) {
      const a = (n - 28) * dateStep;
      ctx.save();
      ctx.translate(h + Math.cos(a) * radius, h - Math.sin(a) * radius);
      ctx.rotate(-a);
      ctx.fillText(String(n), 0, 8);
      ctx.restore();
    }
  });
  print(date, numerals, 1.83, .145);
  const aperture = new T.Object3D();
  aperture.name = 'Date aperture at 3 o’clock';
  aperture.position.set(DATE_RADIUS, 0, .37);
  root.add(aperture);
  return { date, aperture };
}

function buildHands(root: T.Group, mat: WatchMaterials) {
  const hands = group(root, 'Central hand stack');
  const hour = group(hands, 'Mercedes hour hand', 0, 0, .215);
  const minute = group(hands, 'Sword minute hand', 0, 0, .239);
  const second = group(hands, 'Seconds hand', 0, 0, .263);
  const hourShape = poly([[-.029, -.125], [.029, -.125], [.049, .4], [.079, .492], [0, .636], [-.079, .492], [-.049, .4]]);
  extrude(hour, hourShape, mat.gold, .018, .006);
  disk(hour, mat.gold, .105, .014, 0, .431, .006, .027);
  extrude(hour, rounded(.046, .264, .007), mat.lume, .008, .004, .023, 0, .217);
  disk(hour, mat.lume, .080, .029, 0, .431, .007, .012);
  for (let i = 0; i < 3; i++) {
    const a = i * TAU / 3 + PI;
    const bar = box(hour, mat.gold, .010, .089, .011, .004, Math.sin(a) * .038, .431 + Math.cos(a) * .038, .040);
    bar.rotation.z = -a;
  }
  extrude(minute, poly([[-.028, -.17], [.028, -.17], [.051, .784], [0, .938], [-.051, .784]]), mat.gold, .014, .004);
  extrude(minute, poly([[-.026, .129], [.026, .129], [.030, .766], [0, .842], [-.030, .766]]), mat.lume, .008, .004, .017);
  extrude(second, poly([[-.010, -.307], [.010, -.307], [.008, .805], [0, .965], [-.008, .805]]), mat.gold, .01, .002);
  disk(second, mat.gold, .043, .013, 0, .637, .006, .017);
  disk(second, mat.lume, .031, .024, 0, .637, .006, .011);
  disk(second, mat.gold, .031, .01, 0, -.259, .005, .014);
  disk(hands, mat.gold, .067, .274, 0, 0, .009, .040);
  disk(hands, mat.polish, .022, .296, 0, 0, .007, .014);
  return { hands, hour, minute, second };
}

function sapphireLens() {
  const shape: [number, number][] = [[.0003, .003], [.86, .003], [1, .012], [1.005, .025],
    [.97, .046], [.87, .064], [.72, .082], [.53, .096], [.31, .105], [.0003, .111]];
  const coordinates: number[] = [], indices: number[] = [], steps = 64;
  shape.forEach(([r, z]) => {
    for (let i = 0; i < steps; i++) {
      const a = TAU * i / steps, x = Math.cos(a), y = Math.sin(a);
      coordinates.push(.213 * r * Math.sign(x) * Math.pow(Math.abs(x), .68),
        .142 * r * Math.sign(y) * Math.pow(Math.abs(y), .68), z);
    }
  });
  for (let row = 0; row < shape.length - 1; row++) for (let i = 0; i < steps; i++) {
    const a = row * steps + i, b = row * steps + (i + 1) % steps, c = a + steps, d = b + steps;
    indices.push(a, b, c, b, d, c);
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(coordinates, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function buildCrystal(root: T.Group, mat: WatchMaterials) {
  const crystal = group(root, 'CrystalAssembly');
  const disk = ring(crystal, mat.crystal, [
    [0, .285], [.993, .285], [1.016, .294], [1.025, .31], [1.024, .328],
    [1.011, .345], [.997, .352], [0, .352]
  ]);
  disk.name = 'Sapphire Crystal';
  disk.renderOrder = 2;
  const lens = mesh(crystal, sapphireLens(), mat.lens, DATE_RADIUS, 0, .345);
  lens.name = 'Convex Cyclops refractor';
  lens.renderOrder = 3;
  return crystal;
}

const xAxis = new T.Vector3(1, 0, 0);
function axialX(component: T.Mesh) {
  component.quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), xAxis);
  return component;
}

function crownMark(crown: T.Group, mat: WatchMaterials) {
  const emboss = group(crown, 'Raised coronet', .169, 0, 0);
  // Work on the face in its own XY plane, then map its normal onto the winding axis.
  emboss.quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), xAxis);
  const points = [[-.082, .025], [-.041, .065], [0, .089], [.041, .065], [.082, .025]];
  for (const [x, y] of points) {
    const from = new T.Vector3(x * .35, -.047, .002);
    const to = new T.Vector3(x, y, .002);
    const rod = mesh(emboss, new T.CylinderGeometry(.005, .004, from.distanceTo(to), 8), mat.brushedGold);
    rod.position.copy(from).lerp(to, .5);
    rod.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), to.clone().sub(from).normalize());
    mesh(emboss, new T.SphereGeometry(.0085, 12, 8), mat.brushedGold, x, y, .007);
  }
  const base = mesh(emboss, new T.TorusGeometry(.029, .004, 6, 36), mat.brushedGold, 0, -.054, .004);
  base.scale.y = .40;
  for (const x of [-.025, 0, .025]) mesh(emboss, new T.SphereGeometry(.005, 10, 6), mat.brushedGold, x, -.087, .006);
}

function buildCrown(root: T.Group, mat: WatchMaterials) {
  const staticTube = group(root, 'Crown tube', 1.290, 0, -.075);
  axialX(ring(staticTube, mat.polish, [[.058, -.11], [.111, -.11], [.129, -.088], [.130, .036],
    [.107, .078], [.066, .078], [.058, -.11]]));
  const seals = group(root, 'Sealing elements', 1.32, 0, -.075);
  for (const x of [-.039, .022, .064]) {
    axialX(mesh(seals, new T.TorusGeometry(.090, .013, 10, 48), mat.dark, x, 0, 0));
  }
  const stem = group(root, 'Winding stem', 1.243, 0, -.075);
  axialX(ring(stem, mat.polish, [[0, -.24], [.044, -.24], [.056, -.22], [.055, .216],
    [.037, .243], [0, .243]]));
  const g = new T.CatmullRomCurve3(Array.from({ length: 106 }, (_, i) => {
    const a = i / 105 * TAU * 6.5;
    return new T.Vector3(-.079 + i / 105 * .227, .0605 * Math.cos(a), .0605 * Math.sin(a));
  }));
  mesh(stem, new T.TubeGeometry(g, 108, .0043, 5, false), mat.polish);
  const crown = group(root, 'Triplock winding crown', 1.394, 0, -.075);
  axialX(mesh(crown, grip(30, [[.132, -.066, 0], [.176, -.053, .011], [.204, -.032, .028],
    [.208, .047, .033], [.203, .112, .026], [.191, .133, .008], [.171, .144, 0]]), mat.gold));
  axialX(ring(crown, mat.gold, [[0, -.061], [.159, -.061], [.186, -.034], [.191, .116],
    [.181, .139], [.168, .157], [.147, .167], [0, .168]]));
  const turnedBand = axialX(ring(crown, mat.brushedGold, [[.149, .16], [.156, .165], [.16, .162]]));
  turnedBand.name = 'Rolled crown face rim';
  crownMark(crown, mat);
  return { crown, stem, seals };
}

function buildCaseback(root: T.Group, mat: WatchMaterials) {
  const caseback = group(root, 'Screw-down Oyster caseback');
  ring(caseback, mat.polish, [[0, -.398], [.884, -.398], [1.025, -.377], [1.118, -.349],
    [1.147, -.321], [1.156, -.286], [1.13, -.265], [.98, -.259], [.92, -.302], [0, -.302]]);
  mesh(caseback, grip(69, [[1.101, -.362, .003], [1.156, -.344, .012],
    [1.166, -.319, .018], [1.159, -.284, .009], [1.128, -.269, 0]]), mat.polish);
  disk(caseback, mat.steel, .925, -.397, 0, 0, .011, .021);
  const gasket = mesh(caseback, new T.TorusGeometry(.991, .027, 12, 128), mat.dark, 0, 0, -.273);
  gasket.name = 'Caseback compression gasket';
  return caseback;
}

export function buildWatch(materials: WatchMaterials) {
  const root = new T.Group();
  root.name = 'WatchRoot';
  buildCase(root, materials);
  const braceletAssembly = bracelet(root, materials);
  const bezel = buildBezel(root, materials);
  const { date, aperture: dateAperture } = buildDate(root, materials);
  const dial = buildDial(root, materials);
  const { hands, hour, minute, second } = buildHands(root, materials);
  const crystal = buildCrystal(root, materials);
  const { crown, stem, seals } = buildCrown(root, materials);
  const caseback = buildCaseback(root, materials);
  return { root, caseback, bezel, crystal, dial, hands, hour, minute, second, date, crown, dateAperture, stem, seals, braceletAssembly };
}
