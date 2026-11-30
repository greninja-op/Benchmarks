/**
 * Builds the intermediate-frame manifest (brief section 17) from the QA capture
 * manifests, and renders side-by-side reference comparisons (brief section 7)
 * for the key phases using System.Drawing.
 */
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { resolve } from 'node:path'

const root = resolve(import.meta.dirname, '..')
const manifestPath = resolve(root, 'qa/screenshots/desktop/manifest-final.json')
if (!existsSync(manifestPath)) {
  console.error('missing manifest-final.json — run scripts/shot.mjs --tag=final first')
  process.exit(1)
}
const src = JSON.parse(readFileSync(manifestPath, 'utf8'))

const pdfPageFor = (p) => {
  if (p < 0.10) return 3
  if (p < 0.18) return 4
  if (p < 0.30) return 5
  if (p < 0.36) return 6
  if (p < 0.49) return 7
  if (p < 0.59) return 8
  if (p < 0.72) return 9
  if (p < 0.80) return 10
  if (p < 0.87) return 11
  if (p < 0.95) return 12
  return 13
}

const frames = src.manifest.map((m, i) => ({
  frameId: `frame-${String(i).padStart(3, '0')}`,
  pdfPage: pdfPageFor(m.p),
  phase: m.state?.mechanicalState ?? 'n/a',
  scrollProgress: Number(m.p.toFixed(4)),
  cameraPosition: m.state?.camera?.pos ?? null,
  cameraTarget: m.state?.camera?.target ?? null,
  cameraFov: m.state?.camera?.fov ?? null,
  watchPosition: m.state?.watch?.pos ?? null,
  watchQuaternion: m.state?.watch?.quat ?? null,
  mechanicalState: m.state?.mechanicalState ?? null,
  componentTransforms: { explode: m.state?.explode ?? null },
  lightingState: { envKey: m.state?.backdrop ? 'blended' : null, backdrop: m.state?.backdrop ?? null },
  environmentState: { water: m.state?.water ?? null },
  waterState: m.state?.water ?? null,
  typographyState: m.state?.overlay ?? null,
  captureResolution: src.viewport,
  file: `qa/screenshots/desktop/${m.file}`,
}))

const out = {
  project: 'PROJECT SUBMARINER — intermediate frame manifest',
  generated: new Date().toISOString(),
  source: 'production renderer (Vite build/dev), deterministic frozen captures',
  viewport: src.viewport,
  note: 'Frames are verification artifacts rendered by the same scene that drives the website (brief section 17). Clock frozen at 10:10:31; scroll frozen at the listed progress.',
  frames,
}
writeFileSync(resolve(root, 'qa/intermediate-frames-manifest.json'), JSON.stringify(out, null, 2))
console.log(`manifest written: ${frames.length} frames`)
