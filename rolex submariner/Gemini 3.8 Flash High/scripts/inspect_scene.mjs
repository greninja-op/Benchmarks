import { chromium } from '@playwright/test'

const browser = await chromium.launch({ headless: true, args: ['--disable-features=CalculateNativeWinOcclusion'] })
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } })
await page.goto('http://localhost:5173', { waitUntil: 'networkidle', timeout: 30000 })
await page.waitForFunction(() => typeof window.__sub === 'object' && window.__sub !== null && window.__sub.state().draws > 0)

await page.evaluate(() => {
  window.__sub.freeze(true)
  window.__sub.seek(0.06)
})
await page.waitForTimeout(500)

const info = await page.evaluate(() => {
  const st = window.__sub.state()
  const meshes = []
  window.__sub.watchRoot().traverse((o) => {
    if (o.isMesh) {
      o.geometry.computeBoundingBox()
      const bb = o.geometry.boundingBox
      meshes.push({
        name: o.name,
        parent: o.parent?.name,
        visible: o.visible,
        material: o.material?.name || o.material?.type,
        color: o.material?.color?.getHexString(),
        metalness: o.material?.metalness,
        roughness: o.material?.roughness,
        pos: [o.position.x, o.position.y, o.position.z],
        rot: [o.rotation.x, o.rotation.y, o.rotation.z],
        boxMin: bb ? [bb.min.x, bb.min.y, bb.min.z] : null,
        boxMax: bb ? [bb.max.x, bb.max.y, bb.max.z] : null,
      })
    }
  })
  return { st, meshes }
})

console.log('State:', JSON.stringify(info.st, null, 2))
console.log('Meshes count:', info.meshes.length)
for (const m of info.meshes) {
  console.log(`- ${m.name} (parent: ${m.parent}) vis=${m.visible} mat=${m.material} col=#${m.color} z=${m.pos[2]?.toFixed(4)}`)
}

await browser.close()
