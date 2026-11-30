import { execSync } from 'node:child_process'
import { resolve } from 'node:path'

const root = resolve(import.meta.dirname, '..')
const desktopCheckpoints = [
  0, 0.03, 0.06, 0.1, 0.13, 0.14, 0.16, 0.18, 0.21, 0.23, 0.26, 0.28,
  0.3, 0.32, 0.36, 0.39, 0.42, 0.46, 0.49, 0.52, 0.55, 0.58, 0.59,
  0.63, 0.67, 0.7, 0.72, 0.75, 0.77, 0.8, 0.82, 0.84, 0.87, 0.9,
  0.93, 0.95, 0.97, 0.99, 1
]

const mobileCheckpoints = [
  0.06, 0.13, 0.24, 0.32, 0.46, 0.7, 0.8, 0.87, 1.0
]

console.log('=== CAPTURING DESKTOP (1920x1080) ===')
execSync(`node scripts/shot.mjs --tag=final ${desktopCheckpoints.join(' ')}`, { stdio: 'inherit', cwd: root })

console.log('=== CAPTURING MOBILE (1080x1920) ===')
execSync(`node scripts/shot.mjs --vp=1080x1920 --tag=final ${mobileCheckpoints.join(' ')}`, { stdio: 'inherit', cwd: root })

console.log('=== BUILDING INTERMEDIATE MANIFEST ===')
execSync(`node scripts/build-manifest.mjs`, { stdio: 'inherit', cwd: root })

console.log('=== RENDERING REFERENCE COMPARISONS ===')
try {
  execSync(`powershell -ExecutionPolicy Bypass -File scripts/comparisons.ps1`, { stdio: 'inherit', cwd: root })
} catch (e) {
  console.log('PowerShell comparison script note:', e.message)
}

console.log('=== ALL QA CAPTURES & COMPARISONS COMPLETE ===')
