import * as THREE from 'three'
import { useEffect, useRef } from 'react'
import { registry } from '../lib/scene/registry'

/**
 * Exploded-view HTML annotations: labels follow projected 3D anchors, appear
 * staggered with their component's explosion envelope, and retract afterwards.
 * Updated per frame via direct DOM writes (no React re-render).
 */
interface LabelDef {
  id: string
  text: string
  node: () => THREE.Object3D | null
  env: () => number // envelope 0..1 (appearance driver)
  side: 'left' | 'right'
  dy: number // vertical offset factor for label placement
}

let labels: LabelDef[] = []

function makeLabels(w: NonNullable<typeof registry.watch>): LabelDef[] {
  const n = w
  const obj = (name: string, parent: THREE.Object3D): THREE.Object3D | null => {
    let found: THREE.Object3D | null = null
    parent.traverse((o) => {
      if (o.name === name) found = o
    })
    return found
  }
  const root = n.root
  return [
    { id: 'crystal', text: 'Sapphire crystal · Cyclops', node: () => obj('crystalAssembly', root), env: () => registry.lastSample?.explode.crystal ?? 0, side: 'left', dy: -0.25 },
    { id: 'bezel', text: 'Cerachrom bezel insert', node: () => obj('bezelInsertDisc', root), env: () => registry.lastSample?.explode.bezel ?? 0, side: 'left', dy: -0.6 },
    { id: 'carrier', text: 'Knurled gold carrier', node: () => obj('bezelCarrierRing', root), env: () => registry.lastSample?.explode.bezel ?? 0, side: 'left', dy: -0.95 },
    { id: 'hands', text: 'Hands set · Chromalight', node: () => obj('secondsHand', root), env: () => registry.lastSample?.explode.hands ?? 0, side: 'right', dy: -0.85 },
    { id: 'dial', text: 'Sunray dial', node: () => obj('dial', root), env: () => registry.lastSample?.explode.dial ?? 0, side: 'right', dy: -0.45 },
    { id: 'date', text: 'Date disc · Calendar', node: () => obj('dateDisc', root), env: () => registry.lastSample?.explode.date ?? 0, side: 'right', dy: 0.05 },
    { id: 'movement', text: 'Calibre movement', node: () => obj('mainplate', root), env: () => registry.lastSample?.explode.dial ?? 0, side: 'right', dy: 0.55 },
    { id: 'rotor', text: 'Automatic winding rotor', node: () => obj('rotorPlate', root), env: () => registry.lastSample?.explode.rotor ?? 0, side: 'right', dy: 0.9 },
    { id: 'caseback', text: 'Screw-down caseback · Gasket', node: () => obj('casebackPlate', root), env: () => registry.lastSample?.explode.caseback ?? 0, side: 'left', dy: 0.55 },
    { id: 'crown', text: 'Triplock crown · Stem', node: () => obj('crown', root), env: () => registry.lastSample?.explode.crown ?? 0, side: 'right', dy: 1.2 },
  ]
}

export function Annotations(): React.JSX.Element {
  const layerRef = useRef<HTMLDivElement>(null)
  const initializedRef = useRef(false)

  useEffect(() => {
    let raf = 0
    const items = new Map<string, { el: HTMLDivElement; line: HTMLDivElement }>()
    const tick = (): void => {
      raf = requestAnimationFrame(tick)
      const layer = layerRef.current
      const w = registry.watch
      const cam = registry.camera
      const sample = registry.lastSample
      if (!layer || !w || !cam || !sample) return
      if (!initializedRef.current) {
        labels = makeLabels(w)
        initializedRef.current = true
      }
      const show = registry.annotationsVisible && sample.explode.crystal > 0.15
      layer.style.opacity = show ? '1' : '0'
      if (!show) return

      const v = new THREE.Vector3()
      const stagIndex: Record<string, number> = {
        crystal: 0, bezel: 1, carrier: 2, hands: 3, dial: 4, date: 5, movement: 6, rotor: 7, caseback: 8, crown: 9,
      }
      for (const def of labels) {
        let item = items.get(def.id)
        if (!item) {
          const el = document.createElement('div')
          el.className = `anno anno-${def.side}`
          el.innerHTML = `<span class="anno-dot"></span><span class="anno-text">${def.text}</span>`
          const line = document.createElement('div')
          line.className = 'anno-line'
          layer.appendChild(el)
          layer.appendChild(line)
          item = { el, line }
          items.set(def.id, item)
        }
        const node = def.node()
        if (!node) continue
        const env = def.env()
        const idx = stagIndex[def.id] ?? 0
        const stagger = Math.min(1, Math.max(0, env * labels.length - idx * 0.55))
        const opacity = Math.min(1, stagger * 1.6)
        node.getWorldPosition(v)
        v.project(cam)
        const sx = (v.x * 0.5 + 0.5) * window.innerWidth
        const sy = (-v.y * 0.5 + 0.5) * window.innerHeight
        const lx = def.side === 'left' ? sx - 150 : sx + 70
        const ly = sy + def.dy * 46
        item.el.style.transform = `translate(${lx.toFixed(1)}px, ${ly.toFixed(1)}px)`
        item.el.style.opacity = String(opacity)
        // leader line from label toward anchor
        const lineW = def.side === 'left' ? 150 - 10 : 70 - 10
        item.line.style.transform = `translate(${(def.side === 'left' ? sx - 12 : sx + 8).toFixed(1)}px, ${sy.toFixed(1)}px)`
        item.line.style.width = `${Math.max(0, lineW)}px`
        item.line.style.setProperty('--anno-angle', `${(Math.atan2(ly - sy, lx - sx) * 180) / Math.PI}deg`)
        item.line.style.opacity = String(opacity * 0.6)
      }
    }
    raf = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(raf)
      for (const it of items.values()) {
        it.el.remove()
        it.line.remove()
      }
      items.clear()
      initializedRef.current = false
    }
  }, [])

  return <div ref={layerRef} className="anno-layer" aria-hidden="true" />
}

