import * as THREE from 'three'
import {
  R_DIAL,
  DATE_APERTURE_W,
  DATE_APERTURE_H,
  DATE_APERTURE_X,
  R_BEZEL_INSERT_OUTER,
  R_BEZEL_INSERT_INNER,
} from './dimensions'

/**
 * Procedural canvas textures (dial print, sunray, date wheel, bezel graduations).
 * All artwork is generated at high resolution; no external image assets are used.
 * Dial typography is drawn once on canvas (3D geometry and printed text are separate
 * systems from HTML overlay typography, which is live DOM).
 */

const DIAL_FONT_SERIF = 'Georgia, "Times New Roman", serif'
const DIAL_FONT_CAPS = 'Inter, Helvetica, Arial, sans-serif'

/** Blue sunray dial texture: radial brushed lines + soft radial gradient. 1024px. */
export function createSunrayTexture(): THREE.CanvasTexture {
  const S = 1024
  const c = document.createElement('canvas')
  c.width = S
  c.height = S
  const g = c.getContext('2d')!
  const cx = S / 2
  // base vertical gradient (sunray dials are darker at 6/12, brighter between ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â classic look)
  const base = g.createLinearGradient(0, 0, 0, S)
  base.addColorStop(0, '#0d2f63')
  base.addColorStop(0.28, '#1d529f')
  base.addColorStop(0.5, '#10305f')
  base.addColorStop(0.72, '#1a4c96')
  base.addColorStop(1, '#0c2b58')
  g.fillStyle = base
  g.fillRect(0, 0, S, S)

  // radial fine strokes
  g.save()
  g.translate(cx, cx)
  const RAYS = 1400
  for (let i = 0; i < RAYS; i++) {
    const a = (i / RAYS) * Math.PI * 2
    const bright = 0.5 + 0.5 * Math.abs(Math.cos(a * 1 + Math.sin(a * 3) * 0.2))
    const alpha = 0.02 + 0.10 * bright * Math.random()
    const len = S * 0.75
    g.strokeStyle = `rgba(${bright > 0.5 ? '150, 200, 255' : '4, 18, 46'}, ${alpha.toFixed(3)})`
    g.lineWidth = 0.8 + Math.random() * 1.4
    g.beginPath()
    g.moveTo(Math.cos(a) * S * 0.02, Math.sin(a) * S * 0.02)
    g.lineTo(Math.cos(a) * len, Math.sin(a) * len)
    g.stroke()
  }
  g.restore()


  // subtle vignette toward edge
  const vig = g.createRadialGradient(cx, cx, S * 0.30, cx, cx, S * 0.52)
  vig.addColorStop(0, 'rgba(0,0,0,0)')
  vig.addColorStop(1, 'rgba(2, 10, 26, 0.55)')
  g.fillStyle = vig
  g.fillRect(0, 0, S, S)

  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 8
  return tex
}

export interface DialPrintOptions {
  /** print a small centre dot? no ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â hands cover it */
}

/** Full dial print texture: minute track, Rolex text, Submariner text, date surround. */
export function createDialPrintTexture(): THREE.CanvasTexture {
  const S = 2048
  const c = document.createElement('canvas')
  c.width = S
  c.height = S
  const g = c.getContext('2d')!
  const cx = S / 2
  const R = S / 2 // maps to R_DIAL meters

  const px = (m: number) => (m / R_DIAL) * R

  // transparent background ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â texture overlays sunray via alpha blending on same mesh material
  g.clearRect(0, 0, S, S)

  // minute track: fine printed minute marks + outer rail
  g.strokeStyle = '#dfe6ee'
  g.fillStyle = '#dfe6ee'
  const trackR = px(0.01275)
  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * Math.PI * 2 - Math.PI / 2
    const isFive = i % 5 === 0
    const len = isFive ? px(0.00055) : px(0.00032)
    g.lineWidth = isFive ? px(0.00016) : px(0.00009)
    g.beginPath()
    g.moveTo(cx + Math.cos(a) * trackR, cx + Math.sin(a) * trackR)
    g.lineTo(cx + Math.cos(a) * (trackR + len), cx + Math.sin(a) * (trackR + len))
    g.stroke()
  }
  // outer rail ring
  g.lineWidth = px(0.00022)
  g.beginPath()
  g.arc(cx, cx, trackR + px(0.00075), 0, Math.PI * 2)
  g.stroke()

  // ROLEX crown (5-point crown glyph) above centre
  g.fillStyle = '#e8dfc8'
  drawCrown(g, cx, cx - px(0.0072), px(0.0016))

  // ROLEX text
  g.fillStyle = '#eef1e9'
  g.font = `600 ${px(0.00185).toFixed(1)}px ${DIAL_FONT_CAPS}`
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  const tracking = (text: string, x: number, y: number, size: number, extra: number, fill: string) => {
    g.fillStyle = fill
    g.font = `600 ${size.toFixed(1)}px ${DIAL_FONT_CAPS}`
    const widths = [...text].map((ch) => g.measureText(ch).width)
    const total = widths.reduce((a, b) => a + b, 0) + extra * (text.length - 1)
    let cur = x - total / 2
    for (let i = 0; i < text.length; i++) {
      g.fillText(text[i], cur + widths[i] / 2, y)
      cur += widths[i] + extra
    }
  }
  tracking('ROLEX', cx, cx - px(0.00505), px(0.00162), px(0.00052), '#f0f3ee')

  // PERPETUAL DATE
  tracking('PERPETUAL DATE', cx, cx - px(0.00375), px(0.00082), px(0.00018), '#dfe5df')

  // SUBMARINER block
  tracking('SUBMARINER', cx - px(0.0031), cx + px(0.0037), px(0.00115), px(0.0003), '#e9edf1')
  g.font = `italic 500 ${px(0.00072).toFixed(1)}px ${DIAL_FONT_CAPS}`
  g.fillStyle = '#cfd6dd'
  g.fillText('1000ft = 300m', cx - px(0.0031), cx + px(0.0045))
  tracking('SUPERLATIVE CHRONOMETER', cx - px(0.0031), cx + px(0.00535), px(0.0006), px(0.00012), '#d3dae0')
  tracking('OFFICIALLY CERTIFIED', cx - px(0.0031), cx + px(0.00595), px(0.0006), px(0.00012), '#d3dae0')
  g.font = `500 ${px(0.00052).toFixed(1)}px ${DIAL_FONT_CAPS}`
  g.fillStyle = '#9aa7b4'
  g.fillText('SWISS  MADE', cx - px(0.0031), cx + px(0.0066))

  // date window surround (thin white aperture frame; aperture itself cut by geometry)
  g.strokeStyle = '#e8ecef'
  g.lineWidth = px(0.00016)
  const ax = cx + px(DATE_APERTURE_X)
  const ay = cx
  const aw = px(DATE_APERTURE_W)
  const ah = px(DATE_APERTURE_H)
  g.strokeRect(ax - aw / 2 - px(0.00018), ay - ah / 2 - px(0.00018), aw + px(0.00036), ah + px(0.00036))

  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 8
  return tex
}

/** Rolex-like 5 point crown glyph (generic trident crown silhouette, not the trademark). */
function drawCrown(g: CanvasRenderingContext2D, x: number, y: number, r: number) {
  g.save()
  g.translate(x, y)
  // points
  for (let i = -2; i <= 2; i++) {
    const spread = r * 0.78 * Math.abs(i) * 0.9
    const h = r * (i === 0 ? 1.25 : 1.0)
    g.beginPath()
    g.moveTo(i * spread - r * 0.09, 0)
    g.lineTo(i * spread, -h)
    g.lineTo(i * spread + r * 0.09, 0)
    g.closePath()
    g.fill()
  }
  // base ellipse
  g.beginPath()
  g.ellipse(0, r * 0.22, r * 1.05, r * 0.34, 0, 0, Math.PI * 2)
  g.fill()
  g.restore()
}

/** Date wheel: 1..31 numerals around a disc; index 28 sits under the aperture at rotation 0. */
export function createDateWheelTexture(preRotateDeg = 0): THREE.CanvasTexture {
  const S = 1024
  const c = document.createElement('canvas')
  c.width = S
  c.height = S
  const g = c.getContext('2d')!
  g.fillStyle = '#f5f4ee'
  g.fillRect(0, 0, S, S)
  g.fillStyle = '#101418'
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.font = `600 ${Math.round(S * 0.115)}px ${DIAL_FONT_SERIF}`
  const R = S / 2
  const radius = R * 0.82
  g.save()
  g.translate(R, R)
  g.rotate((preRotateDeg * Math.PI) / 180)
  for (let d = 1; d <= 31; d++) {
    // day 28 at canvas top (angle -90 deg) before pre-rotation
    const a = -Math.PI / 2 + ((28 - d) / 31) * Math.PI * 2
    const x = Math.cos(a) * radius
    const y = Math.sin(a) * radius
    g.save()
    g.translate(x, y)
    g.rotate(-Math.PI / 2) // all numerals share one orientation: upright when at the 3 o'clock window
    g.fillText(String(d), 0, 0)
    g.restore()
  }
  g.restore()
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 8
  return tex
}

/** Bezel insert print: engraved numerals + graduations, baked opaque on ceramic blue. */
export function createBezelInsertTexture(): THREE.CanvasTexture {
  const S = 2048
  const c = document.createElement('canvas')
  c.width = S
  c.height = S
  const g = c.getContext('2d')!
  const cx = S / 2
  const rOut = (R_BEZEL_INSERT_OUTER / R_BEZEL_INSERT_OUTER) * (S / 2)
  const rIn = (R_BEZEL_INSERT_INNER / R_BEZEL_INSERT_OUTER) * (S / 2)
  const gold = '#d9b25f'
  const bright = '#f0d38a'

  // opaque ceramic base with a soft radial sheen (deep royal blue)
  const base = g.createRadialGradient(cx, cx - S * 0.12, S * 0.1, cx, cx, cx)
  base.addColorStop(0, '#2a6ae0')
  base.addColorStop(0.55, '#1c4fd0')
  base.addColorStop(1, '#12378f')
  g.fillStyle = base
  g.fillRect(0, 0, S, S)

  const midR = (rIn + rOut) / 2

  const angleFor = (minuteMark: number) => -Math.PI / 2 + (minuteMark / 60) * Math.PI * 2

  // pip: gold triangle with lume dome at top (0)
  g.save()
  g.translate(cx, cx)
  g.beginPath()
  g.moveTo(0, -rOut + (rOut - rIn) * 0.12)
  g.lineTo(midR - (midR - rIn) * 0.06, -rIn - (midR - rIn) * 0.1)
  g.lineTo(-midR + (midR - rIn) * 0.06, -rIn - (midR - rIn) * 0.1)
  g.closePath()
  g.fillStyle = bright
  g.fill()
  g.restore()

  // numerals 10..50 upright-in-bezel (readable from the crown side)
  const numerals = [10, 20, 30, 40, 50]
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  for (const n of numerals) {
    const a = angleFor(n)
    g.save()
    g.translate(cx + Math.cos(a) * midR, cx + Math.sin(a) * midR)
    g.rotate(a)
    g.font = `600 ${Math.round(S * 0.042)}px ${DIAL_FONT_CAPS} `
    g.fillStyle = bright
    const label = String(n).padStart(2, '0')
    g.fillText(label, 0, 0)
    g.restore()
  }

  // tick graduations every minute; longer/fatter each 5
  for (let i = 0; i < 60; i++) {
    if (i === 0) continue
    const a = angleFor(i)
    const is5 = i % 5 === 0
    const len = is5 ? (rOut - rIn) * 0.30 : (rOut - rIn) * 0.17
    const w = is5 ? (rOut - rIn) * 0.055 : (rOut - rIn) * 0.028
    g.save()
    g.translate(cx, cx)
    g.rotate(a)
    g.fillStyle = gold
    const y0 = -midR - len / 2
    const y1 = -midR + len / 2
    g.beginPath()
    g.moveTo(-w / 2, y0)
    g.lineTo(w / 2, y0)
    g.lineTo(w * 0.18, y1)
    g.lineTo(-w * 0.18, y1)
    g.closePath()
    g.fill()
    g.restore()
  }

  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 8
  return tex
}

/** Movement mainplate texture: CÃƒÆ’Ã‚Â´tes de GenÃƒÆ’Ã‚Â¨ve stripes + jewel dots + machining. */
export function createMovementPlateTexture(): THREE.CanvasTexture {
  const S = 1024
  const c = document.createElement('canvas')
  c.width = S
  c.height = S
  const g = c.getContext('2d')!
  const cx = S / 2
  g.fillStyle = '#aeb4bd'
  g.fillRect(0, 0, S, S)
  // Geneva stripes
  const stripeW = S / 14
  for (let i = 0; i < 14; i++) {
    const grad = g.createLinearGradient(i * stripeW, 0, (i + 1) * stripeW, 0)
    grad.addColorStop(0, '#9aa1ab')
    grad.addColorStop(0.5, '#c3c9d1')
    grad.addColorStop(1, '#9aa1ab')
    g.fillStyle = grad
    g.fillRect(i * stripeW, 0, stripeW, S)
  }
  // circular brush pattern overlay
  g.save()
  g.translate(cx, cx)
  g.globalAlpha = 0.18
  for (let i = 0; i < 220; i++) {
    const a = Math.random() * Math.PI * 2
    const r = Math.random() * cx
    g.strokeStyle = Math.random() > 0.5 ? '#ffffff' : '#6c737c'
    g.lineWidth = 1.5
    g.beginPath()
    g.arc(0, 0, r, a, a + 0.35)
    g.stroke()
  }
  g.restore()
  // perforations (dark dots ring)
  g.fillStyle = '#565b62'
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2
    g.beginPath()
    g.arc(cx + Math.cos(a) * S * 0.36, cx + Math.sin(a) * S * 0.36, S * 0.012, 0, Math.PI * 2)
    g.fill()
  }
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 8
  return tex
}






