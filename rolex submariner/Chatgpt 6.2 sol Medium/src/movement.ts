import * as T from 'three';

const tau = Math.PI * 2;
type Profile = T.Shape | T.Path;
type Point = { x: number; y: number };
type Finish = T.MeshPhysicalMaterial;
type Wheel = { object: T.Group; teeth: number; phase: number };

function circle(profile: Profile, x: number, y: number, r: number, reverse = false) {
  profile.absarc(x, y, r, 0, tau, reverse);
}
function cut(shape: T.Shape, x: number, y: number, r: number) {
  const hole = new T.Path();
  circle(hole, x, y, r, true);
  shape.holes.push(hole);
}
function roundOutline(points: Point[], radius: number, shape: Profile = new T.Shape()) {
  for (let i = 0; i < points.length; i++) {
    const a = points[(i + points.length - 1) % points.length];
    const b = points[i];
    const c = points[(i + 1) % points.length];
    const entry = new T.Vector2(b.x, b.y).lerp(new T.Vector2(a.x, a.y), radius);
    const leave = new T.Vector2(b.x, b.y).lerp(new T.Vector2(c.x, c.y), radius);
    if (i === 0) shape.moveTo(entry.x, entry.y);
    else shape.lineTo(entry.x, entry.y);
    shape.quadraticCurveTo(b.x, b.y, leave.x, leave.y);
  }
  shape.closePath();
  return shape;
}
function ringShape(outer: number, inner: number) {
  const profile = new T.Shape();
  circle(profile, 0, 0, outer);
  cut(profile, 0, 0, inner);
  return profile;
}
function prism(shape: T.Shape, depth: number, bevel = 0.004) {
  return new T.ExtrudeGeometry(shape, {
    depth, bevelEnabled: bevel > 0, bevelSegments: 2, bevelSize: bevel,
    bevelThickness: bevel * 0.62, curveSegments: 36, steps: 1,
  });
}
function attach<TGeometry extends T.BufferGeometry>(
  parent: T.Object3D, name: string, geometry: TGeometry, material: T.Material, x = 0, y = 0, z = 0,
) {
  const mesh = new T.Mesh(geometry, material);
  mesh.name = name;
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}
function cylinder(r: number, depth: number, segments = 40, rBase = r) {
  return new T.CylinderGeometry(r, rBase, depth, segments, 1).rotateX(Math.PI / 2);
}
function layer(parent: T.Object3D, name: string, z = 0) {
  const node = new T.Group();
  node.name = name;
  node.position.z = z;
  parent.add(node);
  return node;
}
function material(color: T.ColorRepresentation, roughness: number, anisotropy = 0, metalness = 1) {
  return new T.MeshPhysicalMaterial({ color, metalness, roughness, anisotropy });
}

function radialFinish(base: string, strength: number, perlage = false) {
  const side = 256;
  const bytes = new Uint8Array(side * side * 4);
  const color = new T.Color(base);
  for (let y = 0; y < side; y++) {
    for (let x = 0; x < side; x++) {
      const px = x + 0.5 - side / 2;
      const py = y + 0.5 - side / 2;
      const r = Math.hypot(px, py);
      const a = Math.atan2(py, px);
      const row = Math.round(py / 14);
      const cy = py - row * 14;
      const cx = px + (row % 2) * 8;
      const local = Math.hypot(cx - Math.round(cx / 16) * 16, cy);
      const tooling = perlage && local <= 8.8
        ? Math.cos(local * 2.9) * (1 - (local / 8.8) * 0.55) * 0.62 : 0;
      const grain = 1 + strength * (Math.sin(r * 3.3) * 0.33 + Math.sin(a * 128 + r * 0.4) * 0.18
        + Math.sin((px + py) * 32.12) * 0.16 + tooling);
      const index = (y * side + x) * 4;
      bytes[index] = Math.min(255, color.r * grain * 255);
      bytes[index + 1] = Math.min(255, color.g * grain * 255);
      bytes[index + 2] = Math.min(255, color.b * grain * 255);
      bytes[index + 3] = 255;
    }
  }
  const map = new T.DataTexture(bytes, side, side);
  map.wrapS = map.wrapT = T.ClampToEdgeWrapping;
  map.generateMipmaps = true;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.magFilter = T.LinearFilter;
  map.needsUpdate = true;
  return map;
}

function profileUV(g: T.ExtrudeGeometry, extent: number) {
  const uv = g.getAttribute('uv');
  const positions = g.getAttribute('position');
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, positions.getX(i) / (extent * 2) + 0.5, positions.getY(i) / (extent * 2) + 0.5);
  }
}

function arcShape(inner: number, outer: number, start: number, end: number) {
  const shape = new T.Shape();
  shape.moveTo(Math.cos(start) * outer, Math.sin(start) * outer);
  shape.absarc(0, 0, outer, start, end, false);
  shape.lineTo(Math.cos(end) * inner, Math.sin(end) * inner);
  shape.absarc(0, 0, inner, end, start, true);
  shape.closePath();
  return shape;
}

function gearShape(radius: number, teeth: number, spokes: number) {
  const shape = new T.Shape();
  const fractions = [-0.50, -0.32, -0.16, 0.16, 0.32, 0.50];
  const heights = [0.85, 0.86, 1, 1, 0.86, 0.85];
  for (let t = 0; t < teeth; t++) {
    for (let i = 0; i < fractions.length - 1; i++) {
      const angle = (t + fractions[i]) * tau / teeth;
      const r = radius * heights[i];
      const x = r * Math.cos(angle);
      const y = r * Math.sin(angle);
      if (t === 0 && i === 0) shape.moveTo(x, y);
      else shape.lineTo(x, y);
    }
  }
  shape.closePath();
  cut(shape, 0, 0, 0.11 * radius);
  for (let i = 0; i < spokes; i++) {
    const phase = (i * tau) / spokes;
    const hole = new T.Path();
    const from = phase + 0.23;
    const to = phase + tau / spokes - 0.23;
    hole.absarc(0, 0, radius * 0.66, to, from, true);
    hole.absarc(0, 0, radius * 0.30, from, to, false);
    hole.closePath();
    shape.holes.push(hole);
  }
  return shape;
}

function gear(parent: T.Group, name: string, x: number, y: number, z: number, radius: number,
  teeth: number, color: Finish, axle: Finish, spokes = 4, depth = 0.022, phase = 0): Wheel {
  const object = layer(parent, name, z);
  object.position.setX(x);
  object.position.setY(y);
  object.rotation.z = phase;
  attach(object, name + ' wheel', prism(gearShape(radius, teeth, spokes), depth, 0.0017), color);
  attach(object, 'Arbor', cylinder(radius * 0.13, depth + 0.027), axle, 0, 0, depth * 0.5);
  attach(object, 'Pinion shoulder', cylinder(radius * 0.21, 0.014), axle, 0, 0, depth * -0.08);
  return { object, teeth, phase };
}

export function buildMovement() {
  const root = new T.Group();
  root.name = 'MovementAssembly';
  const calendar = layer(root, 'Calendar', 0.039);
  const mainplate = layer(root, 'Mainplate', -0.045);
  const gears = layer(root, 'GearTrain', -0.113);
  const barrel = layer(root, 'MainspringBarrel', -0.115);
  const escapement = layer(root, 'Escapement', -0.123);
  const balance = layer(root, 'Balance', -0.151);
  const bridges = layer(root, 'Bridges', -0.175);
  const jewels = layer(root, 'Jewels', -0.185);
  const fasteners = layer(root, 'Fasteners', -0.186);
  const rotor = layer(root, 'Rotor', -0.234);

  const rhodium = material('#a5abb2', 0.30, 0.42);
  const satin = material('#dce0e4', 0.30, 0.52);
  satin.map = radialFinish('#f3f5f4', 0.18);
  const perlage = satin.clone();
  perlage.map = radialFinish('#e3e8ed', 0.26, true);
  const polished = material('#d1d6df', 0.16, 0.15);
  const screwSteel = material('#81939e', 0.22);
  const darkSteel = material('#4e6073', 0.29, 0.18);
  const black = material('#101821', 0.39, 0, 0.30);
  const brass = material('#e4b867', 0.26, 0.24);
  const bronze = material('#bc934f', 0.30, 0.33);
  const springBlue = material('#486ea7', 0.24, 0.28);
  const ruby = new T.MeshPhysicalMaterial({
    color: '#801f46', metalness: 0.24, clearcoat: 1, clearcoatRoughness: 0.12, roughness: 0.15,
  });
  const pinkRuby = ruby.clone();
  pinkRuby.color.set('#912b4c');
  const rubyTrain = material('#733447', 0.24, 0.1, 0.75);

  // The movement outlines are independent, representative geometry. The
  // positional relationships of the train are constructed for this film.
  const plate = new T.Shape();
  circle(plate, 0, 0, 0.991);
  for (const [x, y, r] of [[0, 0, 0.105], [-0.45, 0.36, 0.23], [0.48, 0.45, 0.145],
    [-0.36, -0.46, 0.15], [0.48, -0.38, 0.21], [0.06, 0.653, 0.102], [0.84, 0.02, 0.073],
    [-0.72, -0.36, 0.072], [0.47, -0.73, 0.073], [-0.82, 0.19, 0.067], [-0.52, -0.04, 0.102], [0.27, -0.19, 0.107],
    [0.35, 0.19, 0.066], [0.17, 0.42, 0.083], [-0.13, -0.67, 0.092]]) cut(plate, x, y, r);
  const plateGeo = prism(plate, 0.048, 0.008);
  profileUV(plateGeo, 1.0);
  attach(mainplate, 'Perforated rhodium base plate', plateGeo, perlage);
  attach(mainplate, 'Seating flange', prism(ringShape(1.026, 0.954), 0.018), polished, 0, 0, -0.006);
  attach(mainplate, 'Central motion-works seat', prism(ringShape(0.17, 0.095), 0.012), darkSteel, 0, 0, 0.048);
  const locatingBoss = prism(ringShape(0.052, 0.022), 0.014, 0.006);
  const plateRecesses = [[0.84, 0.02, 0.073], [-0.72, -0.36, 0.072], [0.47, -0.73, 0.073], [-0.82, 0.19, 0.067],
    [-0.52, -0.04, 0.102], [0.27, -0.19, 0.107], [0.17, 0.42, 0.083]];
  for (const [x, y, radius] of plateRecesses) {
    const edge = new T.TorusGeometry(radius * 1.015, 0.005, 6, 24);
    attach(mainplate, 'Bore chamfer', edge, polished, x, y, 0.053);
    attach(mainplate, 'Bore chamfer', edge, rhodium, x, y, -0.004);
    attach(mainplate, 'Bridge locating boss', locatingBoss, rhodium, x * 0.91, y * 0.91, -0.014);
  }

  const calendarPlate = new T.Shape();
  circle(calendarPlate, 0, 0, 0.923);
  cut(calendarPlate, 0, 0, 0.462);
  for (let i = 0; i < 8; i++) {
    const a = ((i + 0.25) * tau) / 8;
    cut(calendarPlate, Math.cos(a) * 0.71, Math.sin(a) * 0.71, i % 2 === 0 ? 0.080 : 0.057);
  }
  const calendarGeo = prism(calendarPlate, 0.024, 0.006);
  profileUV(calendarGeo, 0.94);
  attach(calendar, 'Open calendar support', calendarGeo, satin);
  attach(calendar, 'Calendar roller track', prism(ringShape(0.932, 0.854), 0.009), rhodium, 0, 0, 0.027);
  gear(calendar, 'Date driving wheel', 0.30, 0.12, -0.021, 0.136, 25, bronze, polished, 3);
  gear(calendar, 'Calendar indexing star', 0.63, -0.25, -0.028, 0.133, 12, brass, polished, 0);
  gear(calendar, 'Date setting transfer wheel', 0.44, -0.38, -0.023, 0.103, 20, bronze, rhodium, 3);
  const calendarLever = roundOutline([
    { x: 0.25, y: 0.37 }, { x: 0.40, y: 0.36 }, { x: 0.61, y: 0.28 },
    { x: 0.73, y: 0.075 }, { x: 0.65, y: 0.064 }, { x: 0.48, y: 0.22 },
    { x: 0.31, y: 0.25 },
  ], 0.22) as T.Shape;
  attach(calendar, 'Calendar detent spring', prism(calendarLever, 0.012, 0.002), springBlue, 0, 0, 0.025);

  // Train. A common module gives compatible pitch diameters in this schematic.
  // The end wheel is separately mounted on the escapement bridge.
  const train = [
    gear(gears, 'Centre wheel', -0.14, 0.11, -0.019, 0.210, 48, brass, polished, 4, 0.021, 0.07),
    gear(gears, 'Third wheel', 0.174, 0.18, -0.019, 0.144, 32, bronze, polished, 3, 0.021, 0.018),
    gear(gears, 'Fourth wheel', 0.381, -0.018, -0.020, 0.172, 40, brass, polished, 4, 0.020, 0.04),
    gear(gears, 'Reversing wheel', 0.05, -0.405, -0.020, 0.154, 36, bronze, rhodium, 4, 0.020, 0.08),
    gear(gears, 'Reduction wheel', -0.219, -0.420, -0.020, 0.140, 32, rubyTrain, rhodium, 5, 0.018, 0.02),
  ];
  const escapeWheel = gear(escapement, 'Openwork escape wheel', 0.487, -0.242, -0.012, 0.118, 15,
    darkSteel, polished, 4, 0.016, 0.06);
  const pallet = layer(escapement, 'Pallet fork', -0.031);
  pallet.position.set(0.550, -0.393, -0.031);
  const forkShape = roundOutline([
    { x: -0.02, y: -0.075 }, { x: -0.064, y: 0.041 }, { x: -0.067, y: 0.104 },
    { x: -0.028, y: 0.11 }, { x: -0.009, y: 0.045 }, { x: 0.043, y: 0.076 },
    { x: 0.072, y: 0.060 }, { x: 0.042, y: 0.014 }, { x: 0.019, y: -0.074 },
  ], 0.11) as T.Shape;
  attach(pallet, 'Open fork', prism(forkShape, 0.013, 0.002), polished);
  for (const [x, y] of [[-0.048, 0.089], [0.053, 0.054]]) {
    attach(pallet, 'Pallet stone', new T.BoxGeometry(0.027, 0.035, 0.015), ruby, x, y, 0.003);
  }

  const drum = layer(barrel, 'Low-profile barrel');
  drum.position.set(-0.460, 0.415, 0);
  const barrelCap = prism(gearShape(0.276, 76, 0), 0.073, 0.002);
  profileUV(barrelCap, 0.34);
  attach(drum, 'Toothed mainspring drum', barrelCap, brass, 0, 0, -0.042);
  const barrelLid = material('#b89b63', 0.34, 0.18);
  barrelLid.map = radialFinish('#e5d0a1', 0.20);
  const lidGeo = prism(ringShape(0.222, 0.02), 0.005, 0.004);
  profileUV(lidGeo, 0.22);
  attach(drum, 'Circular-brushed barrel lid', lidGeo, barrelLid, 0, 0, -0.048);
  attach(drum, 'Barrel arbor', cylinder(0.030, 0.100), polished, 0, 0, -0.012);
  attach(drum, 'Barrel lid lip', new T.TorusGeometry(0.216, 0.003, 6, 80), rhodium, 0, 0, -0.050);

  const oscillator = layer(balance, 'Free-sprung oscillator');
  oscillator.position.set(0.566, -0.572, 0);
  const balanceRim = 0.212;
  attach(oscillator, 'Balance rim', prism(ringShape(balanceRim, 0.172), 0.028, 0.004), brass, 0, 0, -0.020);
  const footGeo = new T.BoxGeometry(0.019, 0.347, 0.021);
  for (let i = 0; i < 2; ++i) {
    const spoke = attach(oscillator, 'Balance spoke', footGeo, bronze, 0, 0, -0.004);
    spoke.rotation.z = (i + 0.25) * Math.PI / 2;
  }
  const weights = new T.InstancedMesh(cylinder(0.015, 0.024, 12), polished, 4);
  weights.name = 'Balance timing weights';
  const matrix = new T.Matrix4();
  for (let i = 0; i < 4; i++) {
    const a = (i + 0.35) * Math.PI / 2;
    weights.setMatrixAt(i, matrix.makeTranslation(0.196 * Math.cos(a), 0.196 * Math.sin(a), -0.027));
  }
  oscillator.add(weights);
  attach(oscillator, 'Balance collet', cylinder(0.034, 0.042), polished, 0, 0, -0.003);
  const spiral = Array.from({ length: 150 }, (_, index) => {
    const t = index / 149;
    const a = t * tau * 7.2;
    const r = 0.026 + t * 0.123;
    return new T.Vector3(Math.cos(a) * r, Math.sin(a) * r, -0.034);
  });
  attach(oscillator, 'Blue hairspring', new T.TubeGeometry(new T.CatmullRomCurve3(spiral), 220, 0.0026, 4), springBlue);

  const bridgeRegions = [
    {
      name: 'Barrel bridge',
      points: [[-0.91, 0.12], [-0.76, 0.55], [-0.46, 0.79], [-0.12, 0.79], [0.12, 0.58],
        [0.06, 0.37], [-0.13, 0.30], [-0.32, 0.22], [-0.39, 0.08], [-0.68, 0.02], [-0.83, -0.01]],
      holes: [[-0.45, 0.42, 0.055], [-0.72, 0.42, 0.030], [-0.30, 0.61, 0.027], [-0.65, 0.13, 0.028], [-0.095, 0.62, 0.033]],
    },
    {
      name: 'Train bridge',
      points: [[-0.14, 0.40], [0.18, 0.68], [0.59, 0.61], [0.72, 0.43], [0.56, 0.22], [0.48, 0.12],
        [0.51, -0.05], [0.34, -0.15], [0.15, -0.05], [0.05, 0.07], [-0.11, 0.06], [-0.23, 0.21]],
      holes: [[-0.14, 0.11, 0.045], [0.174, 0.18, 0.045], [0.381, -0.018, 0.047], [0.29, 0.43, 0.115],
        [0.54, 0.48, 0.035], [-0.035, 0.33, 0.032]],
    },
    {
      name: 'Automatic bridge',
      points: [[-0.91, -0.16], [-0.57, -0.14], [-0.32, -0.26], [-0.29, -0.43], [-0.049, -0.53],
        [-0.08, -0.79], [-0.35, -0.89], [-0.65, -0.71], [-0.84, -0.50], [-0.93, -0.31]],
      holes: [[-0.72, -0.35, 0.036], [-0.40, -0.66, 0.032], [-0.435, -0.44, 0.10], [-0.23, -0.71, 0.036]],
    },
    {
      name: 'Flying balance bridge',
      points: [[0.07, -0.66], [0.14, -0.81], [0.42, -0.81], [0.70, -0.73], [0.77, -0.58],
        [0.65, -0.523], [0.53, -0.568], [0.32, -0.644], [0.19, -0.591]],
      holes: [[0.165, -0.72, 0.035], [0.555, -0.64, 0.038], [0.699, -0.63, 0.035]],
    },
  ];
  for (const region of bridgeRegions) {
    const bridgeShape = roundOutline(region.points.map(([x, y]) => ({ x, y })), 0.29) as T.Shape;
    for (const [x, y, radius] of region.holes) cut(bridgeShape, x, y, radius);
    const g = prism(bridgeShape, 0.037, 0.008);
    profileUV(g, 1.12);
    attach(bridges, region.name, g, satin);
  }

  const jewelLocations = [
    [-0.14, 0.11], [0.174, 0.18], [0.381, -0.018], [0.487, -0.242],
    [0.555, -0.64], [0.05, -0.405], [-0.219, -0.420], [-0.435, -0.44],
  ];
  const colletGeo = prism(ringShape(0.046, 0.033), 0.015, 0.002);
  const jewelGeo = cylinder(0.029, 0.017, 22, 0.035);
  for (const [index, [x, y]] of jewelLocations.entries()) {
    attach(jewels, 'Jewel seat ' + (index + 1), colletGeo, index === 4 ? brass : rhodium, x, y, -0.009);
    attach(jewels, 'Ruby pivot bearing ' + (index + 1), jewelGeo, index % 2 ? pinkRuby : ruby, x, y, -0.008);
    attach(jewels, 'Pivot bore', cylinder(0.007, 0.015, 12), black, x, y, -0.014);
  }
  const boltSites = [[-0.72, 0.42], [-0.30, 0.61], [-0.65, 0.13], [-0.095, 0.62],
    [0.54, 0.48], [-0.035, 0.33], [-0.72, -0.35], [-0.40, -0.66], [-0.23, -0.71],
    [0.165, -0.72], [0.699, -0.63]];
  const headGeo = cylinder(0.031, 0.017, 30, 0.037);
  const neckGeo = cylinder(0.016, 0.054, 20);
  const slotGeo = new T.BoxGeometry(0.048, 0.006, 0.004);
  for (const [i, [x, y]] of boltSites.entries()) {
    attach(fasteners, 'Bridge screw head', headGeo, screwSteel, x, y, -0.007);
    attach(fasteners, 'Bridge screw shank', neckGeo, darkSteel, x, y, 0.015);
    const slot = attach(fasteners, 'Screwdriver slot', slotGeo, black, x, y, -0.0165);
    slot.rotation.z = i * 0.83;
  }

  const weight = layer(rotor, 'Perpetual winding weight');
  const rotorGeo = prism(arcShape(0.61, 0.965, 0.10, Math.PI - 0.10), 0.038, 0.010);
  profileUV(rotorGeo, 1.01);
  attach(weight, 'Oscillating brushed semicircular mass', rotorGeo, satin, 0, 0, -0.016);
  attach(weight, 'Polished external mass shoulder', prism(arcShape(0.897, 0.968, 0.12, Math.PI - 0.12),
    0.025, 0.004), polished, 0, 0, -0.028);
  const rotorWeb = new T.Shape();
  rotorWeb.moveTo(-0.845, 0.402);
  rotorWeb.quadraticCurveTo(-0.38, 0.49, -0.22, 0.17);
  rotorWeb.quadraticCurveTo(-0.15, -0.217, 0.0, -0.231);
  rotorWeb.quadraticCurveTo(0.16, -0.208, 0.24, 0.177);
  rotorWeb.quadraticCurveTo(0.40, 0.48, 0.847, 0.40);
  rotorWeb.lineTo(0.702, 0.60);
  rotorWeb.quadraticCurveTo(0.35, 0.61, 0.202, 0.32);
  rotorWeb.quadraticCurveTo(0.005, 0.42, -0.195, 0.32);
  rotorWeb.quadraticCurveTo(-0.36, 0.60, -0.71, 0.594);
  rotorWeb.closePath();
  cut(rotorWeb, 0, 0.008, 0.127);
  const webGeo = prism(rotorWeb, 0.027, 0.005);
  profileUV(webGeo, 0.975);
  attach(weight, 'Rotor web', webGeo, rhodium, 0, 0, -0.011);

  if (typeof document !== 'undefined') {
    // The fine lettering uses a transparent decal on the machined rear face.
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 512;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.font = '700 17px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const label = 'PERPETUAL ROTOR';
      for (let i = 0; i < label.length; i++) {
        const a = (i - (label.length - 1) / 2) * 0.066 - Math.PI / 2;
        ctx.save();
        ctx.translate(256 + 186 * Math.cos(a), 256 + 186 * Math.sin(a));
        ctx.rotate(a + Math.PI / 2);
        ctx.fillStyle = 'rgba(24,33,38,.70)';
        ctx.fillText(label[i], 0, 0);
        ctx.restore();
      }
      const decal = new T.CanvasTexture(canvas);
      decal.colorSpace = T.SRGBColorSpace;
      const text = attach(weight, 'Rotating weight engraving', new T.PlaneGeometry(2.20, 2.20),
        new T.MeshBasicMaterial({ map: decal, transparent: true, depthWrite: false }), 0, 0, -0.024);
      text.rotation.y = Math.PI;
    }
  }
  attach(rotor, 'Central ball bearing race', prism(ringShape(0.165, 0.095), 0.033, 0.004), darkSteel, 0, 0, -0.021);
  const bearings = new T.InstancedMesh(new T.SphereGeometry(0.017, 10, 7), polished, 12);
  bearings.name = 'Rotor ball bearings';
  for (let i = 0; i < 12; i++) {
    const angle = tau * i / 12;
    bearings.setMatrixAt(i, matrix.makeTranslation(Math.cos(angle) * 0.12, Math.sin(angle) * 0.12, -0.023));
  }
  rotor.add(bearings);
  attach(rotor, 'Rotor locking hub', cylinder(0.091, 0.037, 32), polished, 0, 0, -0.008);
  attach(rotor, 'Rotor axle', cylinder(0.049, 0.052), screwSteel, 0, 0, -0.008);
  const rotorLetter = attach(rotor, 'Rotor axle slot', new T.BoxGeometry(0.07, 0.012, 0.003), black, 0, 0, -0.038);
  rotorLetter.rotation.z = 0.42;

  function tick(seconds: number, active: boolean) {
    if (!active) {
      oscillator.rotation.z = 0;
      pallet.rotation.z = 0;
      weight.rotation.z = Math.PI * 0.43;
      for (const wheel of [...train, escapeWheel]) wheel.object.rotation.z = wheel.phase;
      return;
    }
    const centre = seconds * 0.17;
    for (const [i, wheel] of train.entries()) {
      wheel.object.rotation.z = wheel.phase + (i % 2 === 0 ? 1 : -1) * centre * train[0].teeth / wheel.teeth;
    }
    oscillator.rotation.z = Math.sin(seconds * tau * 4) * 1.07;
    pallet.rotation.z = Math.sin(seconds * tau * 4 + Math.PI / 2) * 0.22;
    escapeWheel.object.rotation.z = escapeWheel.phase - Math.floor(seconds * 8) * (tau / 120);
    weight.rotation.z = Math.PI * 0.43 + Math.sin(seconds * 0.8) * 0.18;
  }
  tick(0, false);
  return { root, calendar, mainplate, bridges, rotor, gears, balance, escapement, barrel, jewels, fasteners, tick };
}
