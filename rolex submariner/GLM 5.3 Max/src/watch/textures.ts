import { useEffect, useState } from 'react'
import * as THREE from 'three'

/**
 * Procedural canvas textures: sunray dial print, Cerachrom bezel face,
 * date wheel, and the in-scene SUBMARINER backdrop titles.
 * No external image assets — everything is drawn at runtime.
 */

export function useFontsReady(): boolean {
  const [ready, setReady] = useState(false)
  useEffect(() => {
    let alive = true
    document.fonts.ready.then(() => {
      if (alive) setReady(true)
    })
    return () => {
      alive = false
    }
  }, [])
  return ready
}

function canvas2d(size: number, height?: number): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } {
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = height ?? size
  const ctx = canvas.getContext('2d')!
  return { canvas, ctx }
}

function toTexture(canvas: HTMLCanvasElement, srgb = true): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas)
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  tex.needsUpdate = true
  return tex
}

/** Draws text with manual letterspacing (tracking) — canvas letterSpacing
 *  is not universal, so we place glyphs individually. */
function drawTracked(
  ctx: CanvasRenderingContext2D,
  text: string,
  cx: number,
  y: number,
  tracking: number,
  font: string,
  fill: string,
): void {
  ctx.font = font
  ctx.fillStyle = fill
  ctx.textBaseline = 'middle'
  ctx.textAlign = 'left'
  const widths = [...text].map((ch) => ctx.measureText(ch).width)
  const total = widths.reduce((a, b) => a + b, 0) + tracking * (text.length - 1)
  let x = cx - total / 2
  for (let i = 0; i < text.length; i++) {
    ctx.fillText(text[i], x, y)
    x += widths[i] + tracking
  }
}

function drawCoronet(ctx: CanvasRenderingContext2D, cx: number, cy: number, w: number, color: string): void {
  // five-spike crown mark, drawn as an open path
  const h = w * 0.62
  ctx.save()
  ctx.translate(cx, cy)
  ctx.scale(w / 20, w / 20)
  ctx.beginPath()
  ctx.moveTo(-10, 4)
  ctx.lineTo(-10, -3)
  ctx.lineTo(-6, 1)
  ctx.lineTo(-3.4, -7)
  ctx.lineTo(-1, 0.5)
  ctx.lineTo(1, -7.5)
  ctx.lineTo(3, 0.5)
  ctx.lineTo(6.4, -7)
  ctx.lineTo(10, -3)
  ctx.lineTo(10, 4)
  ctx.closePath()
  ctx.fillStyle = color
  ctx.fill()
  // base bar
  ctx.fillRect(-11, 6.4, 22, 2.6)
  ctx.restore()
}

/* ------------------------------------------------------------- dial map */

export const DIAL_R = 0.0172
const DATE_WIN = { cx: 0.0125, cy: 0, w: 0.0036, h: 0.0026 }

export function makeDialTexture(): { texture: THREE.CanvasTexture; window: typeof DATE_WIN } {
  const S = 1024
  const { canvas, ctx } = canvas2d(S)
  const c = S / 2
  const px = (r: number) => (r / DIAL_R) * (S / 2 - 6)

  // sunray base
  const grad = ctx.createRadialGradient(c, c, px(0.002), c, c, px(DIAL_R))
  grad.addColorStop(0, '#38709f')
  grad.addColorStop(0.45, '#2a5c8c')
  grad.addColorStop(1, '#16385c')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, S, S)

  // radial sunbrush strokes
  ctx.save()
  ctx.translate(c, c)
  for (let i = 0; i < 180; i++) {
    const a = (i / 180) * Math.PI * 2
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(255,255,255,0.045)' : 'rgba(0,10,25,0.07)'
    ctx.lineWidth = i % 2 === 0 ? 2.2 : 2.6
    ctx.beginPath()
    ctx.moveTo(Math.cos(a) * 18, Math.sin(a) * 18)
    ctx.lineTo(Math.cos(a) * px(DIAL_R), Math.sin(a) * px(DIAL_R))
    ctx.stroke()
  }
  ctx.restore()

  // soft sheen across the upper-left quadrant
  const sheen = ctx.createLinearGradient(0, 0, S, S)
  sheen.addColorStop(0, 'rgba(255,255,255,0.10)')
  sheen.addColorStop(0.5, 'rgba(255,255,255,0.0)')
  sheen.addColorStop(1, 'rgba(0,8,20,0.10)')
  ctx.fillStyle = sheen
  ctx.beginPath()
  ctx.arc(c, c, px(DIAL_R), 0, Math.PI * 2)
  ctx.fill()

  // minute track
  ctx.save()
  ctx.translate(c, c)
  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * Math.PI * 2
    const isFive = i % 5 === 0
    const r0 = px(0.0152)
    const r1 = px(0.0163)
    ctx.strokeStyle = 'rgba(238,244,250,0.92)'
    ctx.lineWidth = isFive ? 4 : 2
    ctx.beginPath()
    ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r1)
    ctx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1)
    ctx.stroke()
  }
  ctx.restore()

  const white = '#eef2f7'

  // coronet + model name
  drawCoronet(ctx, c, c - px(0.0118), 30, '#efdfae')
  drawTracked(ctx, 'SUBMARINER', c, c - px(0.0062), 13, '700 40px "Bodoni Moda", serif', white)

  // certification block
  drawTracked(ctx, 'SUPERLATIVE CHRONOMETER', c, c + px(0.0076), 3.5, '500 19px Inter, sans-serif', 'rgba(238,242,247,0.88)')
  drawTracked(ctx, 'OFFICIALLY CERTIFIED', c, c + px(0.0099), 3.5, '500 19px Inter, sans-serif', 'rgba(238,242,247,0.88)')
  drawTracked(ctx, '1000 ft = 300 m', c, c + px(0.0128), 3.5, '600 20px Inter, sans-serif', white)

  // date-window frame (window itself is a geometric hole)
  const wx = c + (DATE_WIN.cx / DIAL_R) * (S / 2 - 6)
  const wy = c - (DATE_WIN.cy / DIAL_R) * (S / 2 - 6)
  const ww = (DATE_WIN.w / DIAL_R) * (S / 2 - 6)
  const wh = (DATE_WIN.h / DIAL_R) * (S / 2 - 6)
  ctx.strokeStyle = white
  ctx.lineWidth = 3
  ctx.strokeRect(wx - ww / 2 - 4, wy - wh / 2 - 4, ww + 8, wh + 8)

  return { texture: toTexture(canvas), window: DATE_WIN }
}

/* ------------------------------------------------------------ bezel map */

export const BEZEL_INNER = 0.0155
export const BEZEL_OUTER = 0.021

export function makeBezelTexture(): THREE.CanvasTexture {
  const S = 1024
  const { canvas, ctx } = canvas2d(S)
  const c = S / 2
  const scale = (S / 2) / BEZEL_OUTER // px per meter
  const rIn = BEZEL_INNER * scale
  const rOut = (S / 2) - 2

  ctx.clearRect(0, 0, S, S)

  // ceramic disc with sunray
  ctx.save()
  ctx.beginPath()
  ctx.arc(c, c, rOut, 0, Math.PI * 2)
  ctx.clip()
  const grad = ctx.createRadialGradient(c, c, rIn * 0.4, c, c, rOut)
  grad.addColorStop(0, '#1c6dc4')
  grad.addColorStop(0.55, '#11559c')
  grad.addColorStop(1, '#09335f')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, S, S)
  ctx.translate(c, c)
  for (let i = 0; i < 90; i++) {
    const a = (i / 90) * Math.PI * 2
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.08)'
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.moveTo(Math.cos(a) * rIn, Math.sin(a) * rIn)
    ctx.lineTo(Math.cos(a) * rOut, Math.sin(a) * rOut)
    ctx.stroke()
  }
  ctx.restore()

  const white = '#e8edf3'
  const rMid = (rIn + rOut) / 2 + 4

  // 60 minute marks
  for (let m = 0; m < 60; m++) {
    if (m % 5 === 0) continue
    const a = (m / 60) * Math.PI * 2 - Math.PI / 2
    ctx.save()
    ctx.translate(c + Math.cos(a) * rMid, c + Math.sin(a) * rMid)
    ctx.rotate(a + Math.PI / 2)
    ctx.fillStyle = white
    ctx.fillRect(-1.6, -9, 3.2, 18)
    ctx.restore()
  }

  // five-minute graduations
  for (let m = 5; m <= 55; m += 5) {
    const label = m === 60 ? 0 : m
    const a = (m / 60) * Math.PI * 2 - Math.PI / 2
    if (label === 0) continue
    ctx.save()
    ctx.translate(c + Math.cos(a) * rMid, c + Math.sin(a) * rMid)
    ctx.rotate(a + Math.PI / 2)
    drawTracked(ctx, String(label), 0, 1, 0, '700 52px Inter, sans-serif', white)
    ctx.restore()
  }

  // inverted triangle at 12 (the lume pip sits as geometry inside it)
  ctx.save()
  ctx.translate(c, c - rMid + 2)
  ctx.beginPath()
  ctx.moveTo(-30, -16)
  ctx.lineTo(30, -16)
  ctx.lineTo(0, 26)
  ctx.closePath()
  ctx.fillStyle = white
  ctx.fill()
  ctx.restore()

  return toTexture(canvas)
}

/* -------------------------------------------------------- date wheel map */

export const DATE_DISC_R = 0.0155
export const DATE_STEP = (2 * Math.PI) / 31

/** Numbers 1..31 around the wheel; value 28 sits at 3 o'clock when the disc
 *  rotation is 0. Advancing the date rotates the disc by −DATE_STEP per day
 *  (short indexing motion animated by the timeline). */
export function makeDateDiscTexture(): THREE.CanvasTexture {
  const S = 1024
  const { canvas, ctx } = canvas2d(S)
  const c = S / 2
  const rNum = 0.0138 / DATE_DISC_R * (S / 2)

  ctx.fillStyle = '#f2f3ef'
  ctx.fillRect(0, 0, S, S)

  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.font = '700 92px Inter, sans-serif'
  ctx.fillStyle = '#141a24'

  for (let v = 1; v <= 31; v++) {
    const alpha = (v - 28) * DATE_STEP // math angle (CCW from +X)
    const x = c + rNum * Math.cos(alpha)
    const y = c - rNum * Math.sin(alpha)
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(-alpha) // canvas y is flipped: pre-tilt so it lands upright
    ctx.fillText(String(v), 0, 0)
    ctx.restore()
  }

  return toTexture(canvas)
}

/* --------------------------------------------------------- backdrop title */

export function makeTitleTexture(
  text: string,
  color: string,
  weight = 900,
  trackingEm = 0.18,
): THREE.CanvasTexture {
  const W = 2048
  const H = 320
  const { canvas, ctx } = canvas2d(W, H)
  ctx.clearRect(0, 0, W, H)
  const font = `${weight} 190px "Bodoni Moda", Didot, serif`
  ctx.font = font
  ctx.fillStyle = color
  ctx.textBaseline = 'middle'
  ctx.textAlign = 'left'
  const tracking = 190 * trackingEm
  const widths = [...text].map((ch) => ctx.measureText(ch).width)
  const total = widths.reduce((a, b) => a + b, 0) + tracking * (text.length - 1)
  let x = (W - total) / 2
  for (let i = 0; i < text.length; i++) {
    ctx.fillText(text[i], x, H / 2)
    x += widths[i] + tracking
  }
  const tex = toTexture(canvas)
  return tex
}
