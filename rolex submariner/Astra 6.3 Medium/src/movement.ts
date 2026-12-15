import * as THREE from 'three'
import type { Materials } from './materials'

const tau = 2 * Math.PI

function group(parent: THREE.Group, name: string, x = 0, y = 0, z = 0) {
  const node = new THREE.Group()
  node.name = name
  node.position.set(x, y, z)
  parent.add(node)
  return node
}

function mount(parent: THREE.Group, geometry: THREE.BufferGeometry, finish: THREE.Material,
               x: number, y: number, z: number, name: string) {
  const mesh = new THREE.Mesh(geometry, finish)
  mesh.name = name
  mesh.position.set(x, y, z)
  parent.add(mesh)
  return mesh
}

function blank(radius: number, bore = 0) {
  const outline = new THREE.Shape()
  outline.absarc(0, 0, radius, 0, tau, false)
  if (bore) perforate(outline, 0, 0, bore)
  return outline
}

function perforate(outline: THREE.Shape, x: number, y: number, radius: number) {
  const hole = new THREE.Path()
  hole.absarc(x, y, radius, 0, tau, true)
  outline.holes.push(hole)
}

function machine(shape: THREE.Shape, thickness: number, bevel = .04) {
  return new THREE.ExtrudeGeometry(shape, {
    depth: thickness - 2 * bevel, bevelSize: bevel, bevelThickness: bevel,
    bevelSegments: 1, curveSegments: 24, bevelEnabled: bevel > 0,
  }).translate(0, 0, bevel - thickness / 2)
}

function teeth(radius: number, count: number, depth: number) {
  const outline = new THREE.Shape()
  outline.moveTo(radius - depth, 0)
  for (let i = 0; i < count; i++) {
    for (const fraction of [.2, .36, .71, .89]) {
      const a = tau * (i + fraction) / count
      const r = fraction < .3 || fraction > .8 ? radius - depth : radius
      outline.lineTo(r * Math.cos(a), r * Math.sin(a))
    }
  }
  outline.closePath()
  return outline
}

function sector(inner: number, outer: number, start: number, end: number) {
  const shape = new THREE.Shape()
  shape.absarc(0, 0, outer, start, end, false)
  shape.absarc(0, 0, inner, end, start, true)
  shape.closePath()
  return shape
}

// Representative train and cuts, in mm. The illustrated layers each share the case axis.
export function movement(root: THREE.Group, m: Materials) {
  const calendar = group(root, 'calendar')
  const plate = group(root, 'mainplate')
  const train = group(root, 'gearTrain')
  const bridges = group(root, 'bridges')
  const rotor = group(root, 'rotor')
  const gasket = group(root, 'caseGasket')
  const back = group(root, 'caseback')
  const ruby = new THREE.MeshStandardMaterial({color: 0xba063c, metalness: .33, roughness: .17})
  const jewel = new THREE.SphereGeometry(.35, 14, 8).scale(1, 1, .47)
  const sink = machine(blank(.58, .3), .15, .025)
  const cap = machine(blank(.48), .18)
  const slot = new THREE.BoxGeometry(.84, .1, .025)
  function bearing(parent: THREE.Group, x: number, y: number, z: number) {
    mount(parent, sink, m.gold, x, y, z, 'jewel sink')
    mount(parent, jewel, ruby, x, y, z, 'ruby')
  }
  function screw(parent: THREE.Group, x: number, y: number, z: number, side = Math.sign(z)) {
    mount(parent, cap, m.steel, x, y, z, 'screw')
    mount(parent, slot, m.dark, x, y, z + side * .09, 'slot').rotation.z = x * 7 + y
  }
  function wheel(parent: THREE.Group, name: string, x: number, y: number, z: number,
                 radius: number, count: number, material: THREE.Material = m.gold) {
    const gear = group(parent, name, x, y, z)
    const rim = teeth(radius, count, .21)
    const spokes = 5
    for (let i = 0; i < spokes; i++) {
      const a = tau * i / spokes
      rim.holes.push(sector(.56, radius - .47, a + .14, a + tau / spokes - .14))
    }
    mount(gear, machine(rim, .24, .014), material, 0, 0, 0, 'wheel')
    mount(gear, machine(blank(.29), .46), m.steel, 0, 0, 0, 'arbor')
    return gear
  }

  const base = blank(14.15, .82)
  for (const [x, y, r] of [[-5, 6, 4.4], [6, -5, 4.1], [6, 6, 2.5], [-6, -6, 2.6], [-2, -9, 1.4]]) {
    perforate(base, x, y, r)
  }
  mount(plate, machine(base, .78), m.brushed, 0, 0, .86, 'milled mainplate')
  mount(plate, machine(blank(15.76, 14.24), 1.12), m.steel, 0, 0, .86, 'movement spacer')
  mount(plate, machine(blank(14.64, 14.34), .11), m.dark, 0, 0, .26, 'spacer channel')
  mount(calendar, machine(blank(13.98, 9.3), .36), m.brushed, 0, 0, 1.55, 'calendar race')
  mount(calendar, machine(sector(5.3, 10, .5, 4.6), .44), m.silver, 0, 0, 1.97, 'date bridge')
  wheel(calendar, 'hour wheel', 0, 0, 1.86, 3.1, 48)
  wheel(calendar, 'date driver', 4.96, 0, 1.86, 2.05, 32)
  wheel(calendar, 'quickset', 8.62, 0, 1.86, 1.78, 28, m.steel)
  mount(calendar, machine(sector(6, 6.8, -1.7, -.08), .23), m.steel, 0, 0, 2.25, 'setting lever')
  mount(calendar, machine(blank(10.25, 9.87), .14), m.gold, 0, 0, 1.31, 'calendar guide')
  for (let i = 0; i < 10; i++) {
    const angle = tau * (i + .5) / 10
    const x = Math.cos(angle), y = Math.sin(angle)
    screw(calendar, 12 * x, 12 * y, 1.81)
    if (i % 2) bearing(plate, 12.5 * x, 12.5 * y, .41)
    else screw(calendar, 12 * x, 12 * y, 1.37, -1)
  }

  const barrel = group(train, 'barrel', -5, 6, -.36)
  mount(barrel, machine(blank(5.16), 1.22), m.brushed, 0, 0, 0, 'spring drum')
  mount(barrel, machine(teeth(5.48, 80, .28), .23, .018), m.gold, 0, 0, .58, 'driving rim')
  mount(barrel, machine(blank(4.93, 4.61), .13), m.steel, 0, 0, -.66, 'barrel lip')
  screw(barrel, 0, 0, -.99)
  wheel(train, 'center wheel', 0, 0, .22, 2.51, 38)
  wheel(train, 'third wheel', -2, -4.18, .22, 2.32, 35)
  wheel(train, 'fourth wheel', -5.55, -6.43, .22, 2.07, 31)
  const escape = group(train, 'escapement')
  wheel(escape, 'escape wheel', -2.95, -8.93, .22, 1.74, 20, m.steel)
  mount(escape, machine(sector(1.94, 2.37, -.76, .75), .27), m.steel, -2.95, -8.93, .21, 'pallet fork')
  const balance = group(train, 'balance', 6, -5, -.43)
  mount(balance, machine(blank(4.95, 4.55), .45), m.gold, 0, 0, 0, 'balance rim')
  const spoke = new THREE.BoxGeometry(9.2, .33, .2)
  for (const angle of [.33, .33 + Math.PI / 2]) {
    mount(balance, spoke, m.gold, 0, 0, .11, 'balance spoke').rotation.z = angle
  }
  const spring = Array.from({length: 321}, (_, i) => {
    const r = .35 + i * .011
    return new THREE.Vector3(r * Math.cos(i * .19), r * Math.sin(i * .19), -.28)
  })
  mount(balance, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(spring), 320, .054, 5),
    m.blue, 0, 0, 0, 'hairspring')
  bearing(balance, 0, 0, -.31)

  mount(bridges, machine(sector(3.8, 13.73, .23, 2.99), .54), m.brushed, 0, 0, -1.52, 'barrel bridge')
  mount(bridges, machine(sector(2.5, 12.92, 3.04, 4.65), .54), m.silver, 0, 0, -1.52, 'train bridge')
  const traverse = new THREE.Shape()
  traverse.moveTo(-6, -.84)
  traverse.quadraticCurveTo(0, -1.4, 6, -.84)
  traverse.lineTo(6, .84)
  traverse.quadraticCurveTo(0, 1.35, -6, .84)
  traverse.closePath()
  mount(bridges, machine(traverse, .45), m.brushed, 6, -5, -1.52, 'traversing balance bridge')
  for (const [x, y] of [[-5, 6], [6, -5], [-2, -4.18], [-5.55, -6.43], [-2.95, -8.93]]) {
    bearing(bridges, x, y, -1.81)
  }
  for (const [x, y] of [[-11, 3], [11, 4], [0, 12], [1, -5], [11, -5], [-9, -6]]) {
    screw(bridges, x, y, -1.85)
  }
  wheel(bridges, 'reverser A', 3.2, 6, -2.04, 2.16, 32, ruby)
  wheel(bridges, 'reverser B', 7.33, 6, -2.04, 2.16, 32, ruby)

  const mass = sector(1.45, 13.96, Math.PI, tau)
  for (let i = 0; i < 3; i++) {
    const a = Math.PI + i * Math.PI / 3
    mass.holes.push(sector(3.64, 9.43, a + .1, a + .94))
  }
  mount(rotor, machine(mass, .63, .09), m.brushed, 0, 0, -2.97, 'openwork oscillating weight')
  mount(rotor, machine(sector(10.24, 13.79, 3.18, 6.25), .34), m.steel, 0, 0, -3.45, 'weight rim')
  mount(rotor, machine(sector(10.48, 10.68, 3.2, 6.22), .08, .015), m.gold, 0, 0, -3.65, 'weight inlay')
  mount(rotor, machine(sector(13.15, 13.46, 3.2, 6.22), .08, .015), m.dark, 0, 0, -3.65, 'relief groove')
  mount(rotor, machine(blank(2.96, 1.04), .98), m.steel, 0, 0, -3.08, 'ball race')
  mount(rotor, machine(blank(2.4, 2), .2), m.gold, 0, 0, -3.62, 'retainer')
  screw(rotor, 0, 0, -3.65)
  mount(rotor, machine(blank(1.12), .92), m.dark, 0, 0, -3.1, 'rotor hub')
  mount(gasket, new THREE.TorusGeometry(16.38, .31, 10, 128), m.rubber, 0, 0, -4.04, 'O-ring')
  mount(back, machine(blank(17.75, 16.78), .6, .09), m.steel, 0, 0, -4.29, 'outer seal land')
  mount(back, machine(teeth(17.3, 152, .29), .94, .018), m.steel, 0, 0, -4.89, 'fluted edge')
  mount(back, machine(blank(16.62), .48, .16), m.steel, 0, 0, -5.55, 'polished bevel')
  mount(back, machine(blank(15.68), .38, .11), m.brushed, 0, 0, -5.88, 'caseback face')
  return {plate, calendar, train, bridges, rotor, back, gasket}
}
