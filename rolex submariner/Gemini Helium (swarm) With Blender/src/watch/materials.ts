import * as THREE from 'three';
import { SAPPHIRE_IOR } from '../timeline/constants';

export interface WatchMaterialLibrary {
  steelBrushed: THREE.MeshPhysicalMaterial;
  steelBrushedCircular: THREE.MeshPhysicalMaterial;
  steelPolished: THREE.MeshPhysicalMaterial;
  rehautEngraved: THREE.MeshPhysicalMaterial;
  goldPolished: THREE.MeshPhysicalMaterial;
  goldBrushed: THREE.MeshPhysicalMaterial;
  cerachromBezel: THREE.MeshPhysicalMaterial;
  dialSunray: THREE.MeshPhysicalMaterial;
  dateDisc: THREE.MeshStandardMaterial;
  lume: THREE.MeshStandardMaterial;
  sapphireCrystal: THREE.MeshPhysicalMaterial;
  sapphireCyclops: THREE.MeshPhysicalMaterial;
  rubberSeal: THREE.MeshStandardMaterial;
  perlage: THREE.MeshPhysicalMaterial;
  bridgeRhodium: THREE.MeshPhysicalMaterial;
  brassGear: THREE.MeshStandardMaterial;
  parachromBlue: THREE.MeshPhysicalMaterial;
  rubyJewel: THREE.MeshPhysicalMaterial;
  redReverser: THREE.MeshStandardMaterial;
  escapeSteel: THREE.MeshStandardMaterial;
  matteDarkMetal: THREE.MeshStandardMaterial;
  dispose: () => void;
}

function drawCoronet2D(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale: number,
  color: string,
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);
  ctx.fillStyle = color;
  ctx.strokeStyle = color;

  // Base oval rim
  ctx.beginPath();
  ctx.ellipse(0, 0.44, 0.32, 0.085, 0, 0, Math.PI * 2);
  ctx.fill();

  // 5 rays with pearled tips
  const rays = [
    { ang: -0.68, len: 0.92, dotR: 0.085 },
    { ang: -0.34, len: 1.05, dotR: 0.09 },
    { ang: 0.0, len: 1.15, dotR: 0.095 },
    { ang: 0.34, len: 1.05, dotR: 0.09 },
    { ang: 0.68, len: 0.92, dotR: 0.085 },
  ];
  for (const r of rays) {
    const bx = Math.sin(r.ang) * 0.24;
    const by = 0.38;
    const tx = Math.sin(r.ang) * (r.len * 0.68);
    const ty = 0.38 - Math.cos(r.ang) * r.len;
    ctx.beginPath();
    ctx.moveTo(bx - 0.055, by);
    ctx.lineTo(tx, ty + 0.05);
    ctx.lineTo(bx + 0.055, by);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.arc(tx, ty, r.dotR, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function createBrushedNormalAndRoughness(
  size: number,
  circular: boolean,
): { normalMap: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture } {
  const rCanvas = document.createElement('canvas');
  rCanvas.width = size;
  rCanvas.height = size;
  const rCtx = rCanvas.getContext('2d')!;

  const nCanvas = document.createElement('canvas');
  nCanvas.width = size;
  nCanvas.height = size;
  const nCtx = nCanvas.getContext('2d')!;

  rCtx.fillStyle = '#484848';
  rCtx.fillRect(0, 0, size, size);
  nCtx.fillStyle = 'rgb(128,128,255)';
  nCtx.fillRect(0, 0, size, size);

  let seed = 1337;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  if (circular) {
    const cx = size / 2;
    const cy = size / 2;
    for (let i = 0; i < 600; i++) {
      const r = (i / 600) * (size * 0.52);
      const lum = Math.floor(55 + rand() * 38);
      rCtx.strokeStyle = `rgb(${lum},${lum},${lum})`;
      rCtx.lineWidth = 1 + rand() * 1.4;
      rCtx.beginPath();
      rCtx.arc(cx, cy, r, 0, Math.PI * 2);
      rCtx.stroke();

      const ny = Math.floor(118 + (rand() - 0.5) * 24);
      nCtx.strokeStyle = `rgb(128,${ny},255)`;
      nCtx.lineWidth = 1;
      nCtx.beginPath();
      nCtx.arc(cx, cy, r, 0, Math.PI * 2);
      nCtx.stroke();
    }
  } else {
    for (let x = 0; x < size; x++) {
      const lum = Math.floor(52 + rand() * 38);
      rCtx.fillStyle = `rgb(${lum},${lum},${lum})`;
      rCtx.fillRect(x, 0, 1, size);
      const nx = Math.floor(128 + (rand() - 0.5) * 28);
      nCtx.fillStyle = `rgb(${nx},128,255)`;
      nCtx.fillRect(x, 0, 1, size);
    }
  }

  const roughnessMap = new THREE.CanvasTexture(rCanvas);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.anisotropy = 8;

  const normalMap = new THREE.CanvasTexture(nCanvas);
  normalMap.wrapS = normalMap.wrapT = THREE.RepeatWrapping;
  normalMap.anisotropy = 8;

  return { normalMap, roughnessMap };
}

function createDialTexture(size = 1024): {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const cx = size / 2;
  const cy = size / 2;
  const R = size * 0.49;

  // Base vibrant royal cobalt blue
  const baseGrad = ctx.createRadialGradient(cx, cy, 0, cx, cy, R);
  baseGrad.addColorStop(0.0, '#1058CA');
  baseGrad.addColorStop(0.65, '#093E9E');
  baseGrad.addColorStop(1.0, '#041D54');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, size, size);

  // Radial sunray anisotropic streaks
  ctx.save();
  ctx.translate(cx, cy);
  let seed = 4242;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < 720; i++) {
    const a = (i / 720) * Math.PI * 2;
    const bowtie = Math.pow(Math.cos(a * 2 - 0.65), 2);
    const bright = (0.04 + 0.14 * bowtie) * (0.4 + 0.8 * rand());
    ctx.strokeStyle =
      rand() > 0.45
        ? `rgba(110, 178, 255, ${bright.toFixed(3)})`
        : `rgba(2, 18, 56, ${(bright * 0.9).toFixed(3)})`;
    ctx.lineWidth = 1.6 + rand() * 1.4;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a) * R, Math.sin(a) * R);
    ctx.stroke();
  }
  ctx.restore();

  // Outer minute track: 60 crisp white radial ticks (omitted strictly at 3:00 date window & trimmed at SWISS MADE)
  ctx.save();
  ctx.translate(cx, cy);
  for (let m = 0; m < 60; m++) {
    // Skip ticks overlapping 3 o'clock date aperture (m = 14, 15, 16)
    if (m === 14 || m === 15 || m === 16) continue;
    const ang = ((m - 15) / 60) * Math.PI * 2;
    const isHour = m % 5 === 0;
    const rOut = R * 0.935;
    let rIn = isHour ? R * 0.875 : R * 0.885;
    if (m >= 28 && m <= 32) rIn = R * 0.905;
    ctx.strokeStyle = '#F2F4F7';
    ctx.lineWidth = isHour ? size * 0.005 : size * 0.003;
    ctx.beginPath();
    ctx.moveTo(Math.cos(ang) * rIn, Math.sin(ang) * rIn);
    ctx.lineTo(Math.cos(ang) * rOut, Math.sin(ang) * rOut);
    ctx.stroke();
  }
  ctx.restore();

  // Exact modern 126613LB WHITE dial printing
  ctx.fillStyle = '#F4F6F9';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Upper typography
  ctx.font = `600 ${Math.round(size * 0.047)}px Georgia, serif`;
  ctx.letterSpacing = `${Math.round(size * 0.006)}px`;
  ctx.fillText('ROLEX', cx, cy - R * 0.34);

  ctx.font = `500 ${Math.round(size * 0.022)}px Inter, sans-serif`;
  ctx.letterSpacing = `${Math.round(size * 0.0015)}px`;
  ctx.fillText('OYSTER PERPETUAL DATE', cx, cy - R * 0.255);

  // Lower typography (exact verified order!)
  ctx.font = `700 ${Math.round(size * 0.036)}px Inter, sans-serif`;
  ctx.letterSpacing = `${Math.round(size * 0.003)}px`;
  ctx.fillText('SUBMARINER', cx, cy + R * 0.27);

  ctx.font = `italic 500 ${Math.round(size * 0.026)}px Inter, sans-serif`;
  ctx.letterSpacing = '0px';
  ctx.fillText('1000ft = 300m', cx, cy + R * 0.345);

  ctx.font = `500 ${Math.round(size * 0.019)}px Inter, sans-serif`;
  ctx.letterSpacing = `${Math.round(size * 0.0012)}px`;
  ctx.fillText('SUPERLATIVE CHRONOMETER', cx, cy + R * 0.415);
  ctx.fillText('OFFICIALLY CERTIFIED', cx, cy + R * 0.468);

  // 6 o'clock SWISS [coronet] MADE (modern 126613LB!)
  ctx.font = `500 ${Math.round(size * 0.018)}px Inter, sans-serif`;
  ctx.letterSpacing = `${Math.round(size * 0.001)}px`;
  ctx.fillText('SWISS', cx - R * 0.145, cy + R * 0.87);
  drawCoronet2D(ctx, cx, cy + R * 0.867, size * 0.018, '#F4F6F9');
  ctx.fillText('MADE', cx + R * 0.142, cy + R * 0.87);

  // Subtle recessed chamfer bezel around 3 o'clock aperture (matches physical cutout)
  ctx.fillStyle = '#031230';
  ctx.fillRect(cx + R * 0.47, cy - R * 0.125, R * 0.26, R * 0.25);

  // Roughness map (glossy center sheen, subtle radial texture)
  const rc = document.createElement('canvas');
  rc.width = 512;
  rc.height = 512;
  const rctx = rc.getContext('2d')!;
  rctx.fillStyle = '#383838';
  rctx.fillRect(0, 0, 512, 512);
  rctx.save();
  rctx.translate(256, 256);
  for (let i = 0; i < 360; i++) {
    const a = (i / 360) * Math.PI * 2;
    const v = Math.floor(42 + 40 * Math.abs(Math.sin(a * 4)));
    rctx.strokeStyle = `rgb(${v},${v},${v})`;
    rctx.lineWidth = 2;
    rctx.beginPath();
    rctx.moveTo(0, 0);
    rctx.lineTo(Math.cos(a) * 256, Math.sin(a) * 256);
    rctx.stroke();
  }
  rctx.restore();

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;

  const roughnessMap = new THREE.CanvasTexture(rc);
  roughnessMap.anisotropy = 4;

  return { map, roughnessMap };
}

function createBezelTexture(size = 1024): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const cx = size / 2;
  const cy = size / 2;
  const rOuter = size * 0.49;
  const rInner = size * 0.39;
  const rMid = (rOuter + rInner) * 0.5;
  const bandW = rOuter - rInner;

  // Deep glossy royal-sapphire Cerachrom ceramic
  const grad = ctx.createRadialGradient(cx, cy, rInner, cx, cy, rOuter);
  grad.addColorStop(0.0, '#07225E');
  grad.addColorStop(0.5, '#0B368A');
  grad.addColorStop(1.0, '#072564');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const gold = '#D6B15F';
  ctx.save();
  ctx.translate(cx, cy);

  // 12 o'clock inverted triangle (filled gold border around pip recess)
  ctx.fillStyle = gold;
  ctx.beginPath();
  ctx.moveTo(-bandW * 0.62, -rOuter + bandW * 0.14);
  ctx.lineTo(bandW * 0.62, -rOuter + bandW * 0.14);
  ctx.lineTo(0, -rInner - bandW * 0.1);
  ctx.closePath();
  ctx.fill();

  // Inner blue well around center pip seat
  ctx.fillStyle = '#09307A';
  ctx.beginPath();
  ctx.arc(0, -rMid, bandW * 0.24, 0, Math.PI * 2);
  ctx.fill();

  // STRICT 0-15 minute hashes: EXACTLY 4 hashes between 0-5, 4 between 5-10, 4 between 10-15!
  // Zero hashes after 15!
  for (let m = 1; m <= 59; m++) {
    const ang = (m / 60) * Math.PI * 2 - Math.PI / 2;
    const isBaton = m === 5 || m === 15 || m === 25 || m === 35 || m === 45 || m === 55;
    const isNumeral = m % 10 === 0;
    const isHash = m <= 14 && !isBaton && !isNumeral;

    if (isHash) {
      ctx.save();
      ctx.rotate(ang + Math.PI / 2);
      ctx.fillStyle = gold;
      ctx.fillRect(-bandW * 0.042, -rOuter + bandW * 0.2, bandW * 0.084, bandW * 0.58);
      ctx.restore();
    } else if (isBaton) {
      ctx.save();
      ctx.rotate(ang + Math.PI / 2);
      ctx.fillStyle = gold;
      ctx.fillRect(-bandW * 0.1, -rOuter + bandW * 0.16, bandW * 0.2, bandW * 0.68);
      ctx.restore();
    } else if (isNumeral) {
      // Tangentially oriented numerals reading upright from outside (30 upside down at 6!)
      ctx.save();
      ctx.rotate(ang + Math.PI / 2);
      ctx.fillStyle = gold;
      ctx.font = `700 ${Math.round(bandW * 0.72)}px Inter, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(m), 0, -rMid + bandW * 0.03);
      ctx.restore();
    }
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function createDateDiscTexture(size = 1024): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const cx = size / 2;
  const cy = size / 2;
  const rText = size * 0.39;

  // Matte crisp cool-ivory white disc
  ctx.fillStyle = '#F2F3F0';
  ctx.fillRect(0, 0, size, size);

  // Subtle concentric ring shading
  ctx.strokeStyle = 'rgba(0,0,0,0.05)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.45, 0, Math.PI * 2);
  ctx.stroke();

  // 31 numerals arranged around disc.
  // Align numeral "28" cleanly at 3 o'clock (angle = 0 rad, i.e., +X axis!)
  // Higher numerals (29, 30) sit CCW above 28 so negative Z rotation brings them into 3:00!
  ctx.fillStyle = '#111418';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `600 ${Math.round(size * 0.056)}px Inter, sans-serif`;

  for (let day = 1; day <= 31; day++) {
    const stepFrom28 = day - 28;
    // Negative screen-Y angle = CCW on watch face (+Y is up in Three.js, flipped in canvas Y-down)
    // With Three.js flipY=true, canvas right (+X) is 3 o'clock, canvas up (-Y) is 12 o'clock (+Y).
    const ang = -stepFrom28 * ((Math.PI * 2) / 31);
    const x = cx + Math.cos(ang) * rText;
    const y = cy + Math.sin(ang) * rText;
    ctx.save();
    ctx.translate(x, y);
    // Keep numeral reading upright horizontally at 3 o'clock!
    ctx.rotate(ang);
    ctx.fillText(String(day), 0, 0);
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function createRehautTexture(): THREE.CanvasTexture {
  const w = 2048;
  const h = 128;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#AEB5BE';
  ctx.fillRect(0, 0, w, h);

  // Subtle horizontal brushing
  for (let y = 0; y < h; y += 2) {
    ctx.fillStyle = y % 4 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.05)';
    ctx.fillRect(0, y, w, 1);
  }

  // Exact repeating ROLEX with coronet at 12 (u=0) and fictional serial "00CONCPT" at 6 (u=0.5)
  ctx.fillStyle = '#E5E9EE';
  ctx.font = '600 44px Inter, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const unit = w / 60;
  drawCoronet2D(ctx, 0.5 * unit, h * 0.5, 22, '#E5E9EE');

  const letters = ['R', 'O', 'L', 'E', 'X'];
  // Right arc 1..25 (minutes 1..25)
  for (let m = 1; m <= 25; m++) {
    const ch = letters[(m - 1) % 5];
    ctx.fillText(ch, m * unit, h * 0.52);
  }
  // 6 o'clock fictional placeholder serial (NEVER copy a real watch serial!)
  const serial = '00CONCPT';
  for (let i = 0; i < serial.length; i++) {
    ctx.fillText(serial[i], (26.5 + i * 1.0) * unit, h * 0.52);
  }
  // Left arc 35..59
  for (let m = 35; m <= 59; m++) {
    const ch = letters[(m - 35) % 5];
    ctx.fillText(ch, m * unit, h * 0.52);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  return tex;
}

function createPerlageTexture(size = 512): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#C9CDD2';
  ctx.fillRect(0, 0, size, size);

  const step = 30;
  for (let row = -1; row <= size / step + 1; row++) {
    for (let col = -1; col <= size / step + 1; col++) {
      const x = col * step + (row % 2 === 0 ? 0 : step * 0.5);
      const y = row * (step * 0.85);
      const g = ctx.createRadialGradient(x, y, 2, x, y, step * 0.55);
      g.addColorStop(0.0, 'rgba(245,248,252,0.55)');
      g.addColorStop(0.55, 'rgba(140,146,154,0.35)');
      g.addColorStop(1.0, 'rgba(220,224,230,0.0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, step * 0.55, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function createBridgeTexture(size = 512): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#D6DAE0';
  ctx.fillRect(0, 0, size, size);

  // Subtle fine rhodium sunray brushing (NOT Geneva stripes!)
  ctx.save();
  ctx.translate(size * 0.5, size * 0.5);
  for (let i = 0; i < 360; i++) {
    const a = (i / 360) * Math.PI * 2;
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(255,255,255,0.12)' : 'rgba(100,108,118,0.08)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a) * size * 0.72, Math.sin(a) * size * 0.72);
    ctx.stroke();
  }
  ctx.restore();

  // Verified gold-filled engravings + fictional serial 00DEMO35
  ctx.fillStyle = '#C9A24E';
  ctx.textAlign = 'center';
  ctx.font = '700 28px Georgia, serif';
  ctx.fillText('ROLEX', size * 0.5, size * 0.24);
  ctx.font = '600 20px Inter, sans-serif';
  ctx.fillText('3235', size * 0.5, size * 0.76);
  ctx.font = '500 13px Inter, sans-serif';
  ctx.fillText('THIRTY-ONE 31 JEWELS', size * 0.5, size * 0.83);
  ctx.fillText('GENEVA · SWISS · 00DEMO35', size * 0.5, size * 0.88);
  ctx.strokeStyle = '#C9A24E';
  ctx.lineWidth = 2;
  ctx.strokeRect(size * 0.42, size * 0.715, size * 0.16, size * 0.08);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createWatchMaterials(): WatchMaterialLibrary {
  const disposables: Array<{ dispose: () => void }> = [];

  const linearBrush = createBrushedNormalAndRoughness(256, false);
  const circBrush = createBrushedNormalAndRoughness(256, true);
  const dialTex = createDialTexture(1024);
  const bezelTex = createBezelTexture(1024);
  const dateTex = createDateDiscTexture(1024);
  const rehautTex = createRehautTexture();
  const perlageTex = createPerlageTexture(512);
  const bridgeTex = createBridgeTexture(512);

  disposables.push(
    linearBrush.normalMap,
    linearBrush.roughnessMap,
    circBrush.normalMap,
    circBrush.roughnessMap,
    dialTex.map,
    dialTex.roughnessMap,
    bezelTex,
    dateTex,
    rehautTex,
    perlageTex,
    bridgeTex,
  );

  const steelBrushed = new THREE.MeshPhysicalMaterial({
    name: 'mat_steel_brushed',
    color: new THREE.Color('#DCE0E5'),
    metalness: 1.0,
    roughness: 0.28,
    roughnessMap: linearBrush.roughnessMap,
    normalMap: linearBrush.normalMap,
    normalScale: new THREE.Vector2(0.18, 0.18),
    envMapIntensity: 1.05,
  });

  const steelBrushedCircular = new THREE.MeshPhysicalMaterial({
    name: 'mat_steel_circular',
    color: new THREE.Color('#D8DCE1'),
    metalness: 1.0,
    roughness: 0.29,
    roughnessMap: circBrush.roughnessMap,
    normalMap: circBrush.normalMap,
    normalScale: new THREE.Vector2(0.16, 0.16),
    envMapIntensity: 1.0,
  });

  const steelPolished = new THREE.MeshPhysicalMaterial({
    name: 'mat_steel_polished',
    color: new THREE.Color('#E6EAEE'),
    metalness: 1.0,
    roughness: 0.055,
    envMapIntensity: 1.15,
  });

  const rehautEngraved = new THREE.MeshPhysicalMaterial({
    name: 'mat_rehaut',
    map: rehautTex,
    metalness: 0.92,
    roughness: 0.18,
    side: THREE.DoubleSide,
  });

  const goldPolished = new THREE.MeshPhysicalMaterial({
    name: 'mat_gold_polished',
    color: new THREE.Color('#E6C472'),
    metalness: 1.0,
    roughness: 0.065,
    envMapIntensity: 1.2,
  });

  const goldBrushed = new THREE.MeshPhysicalMaterial({
    name: 'mat_gold_brushed',
    color: new THREE.Color('#CFA956'),
    metalness: 0.98,
    roughness: 0.34,
  });

  const cerachromBezel = new THREE.MeshPhysicalMaterial({
    name: 'mat_cerachrom',
    map: bezelTex,
    metalness: 0.12,
    roughness: 0.06,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    ior: 2.0,
    envMapIntensity: 1.15,
  });

  const dialSunray = new THREE.MeshPhysicalMaterial({
    name: 'mat_dial_sunray',
    map: dialTex.map,
    roughnessMap: dialTex.roughnessMap,
    metalness: 0.72,
    roughness: 0.24,
    clearcoat: 0.45,
    clearcoatRoughness: 0.12,
    envMapIntensity: 1.25,
  });

  const dateDisc = new THREE.MeshStandardMaterial({
    name: 'mat_date_disc',
    map: dateTex,
    metalness: 0.0,
    roughness: 0.72,
  });

  // Strictly confined Chromalight lume material (toneMapped: false for selective Bloom ONLY!)
  const lume = new THREE.MeshStandardMaterial({
    name: 'mat_lume',
    color: new THREE.Color('#F0EFE8'),
    emissive: new THREE.Color('#56CFFF'),
    emissiveIntensity: 0.0,
    metalness: 0.0,
    roughness: 0.85,
    toneMapped: false,
  });

  // Flat sapphire crystal — dielectric glass with physical clarity (no murky opacity!)
  const sapphireCrystal = new THREE.MeshPhysicalMaterial({
    name: 'mat_sapphire',
    color: new THREE.Color('#F5FAFF'),
    metalness: 0.0,
    roughness: 0.015,
    transmission: 0.0,
    transparent: true,
    opacity: 0.16,
    ior: SAPPHIRE_IOR,
    reflectivity: 0.9,
    clearcoat: 1.0,
    clearcoatRoughness: 0.01,
    depthWrite: false,
    envMapIntensity: 1.4,
  });

  // Separate rounded-stadium Cyclops lens — clean subtle dielectric reflection, ZERO cyan cube!
  const sapphireCyclops = new THREE.MeshPhysicalMaterial({
    name: 'mat_cyclops',
    color: new THREE.Color('#EEF6FF'),
    metalness: 0.0,
    roughness: 0.015,
    transparent: true,
    opacity: 0.24,
    ior: SAPPHIRE_IOR,
    clearcoat: 1.0,
    clearcoatRoughness: 0.01,
    depthWrite: false,
    envMapIntensity: 1.65,
  });

  const rubberSeal = new THREE.MeshStandardMaterial({
    name: 'mat_seal_rubber',
    color: new THREE.Color('#14171A'),
    metalness: 0.0,
    roughness: 0.68,
  });

  const perlage = new THREE.MeshPhysicalMaterial({
    name: 'mat_perlage',
    map: perlageTex,
    metalness: 0.95,
    roughness: 0.26,
  });

  const bridgeRhodium = new THREE.MeshPhysicalMaterial({
    name: 'mat_bridge_rhodium',
    map: bridgeTex,
    metalness: 0.96,
    roughness: 0.22,
  });

  const brassGear = new THREE.MeshStandardMaterial({
    name: 'mat_brass_gear',
    color: new THREE.Color('#D4AF5A'),
    metalness: 0.96,
    roughness: 0.18,
  });

  const parachromBlue = new THREE.MeshPhysicalMaterial({
    name: 'mat_parachrom_blue',
    color: new THREE.Color('#1D63D8'),
    metalness: 0.92,
    roughness: 0.16,
  });

  const rubyJewel = new THREE.MeshPhysicalMaterial({
    name: 'mat_ruby',
    color: new THREE.Color('#CC1868'),
    metalness: 0.0,
    roughness: 0.06,
    clearcoat: 1.0,
  });

  const redReverser = new THREE.MeshStandardMaterial({
    name: 'mat_red_reverser',
    color: new THREE.Color('#C42432'),
    metalness: 0.85,
    roughness: 0.25,
  });

  const escapeSteel = new THREE.MeshStandardMaterial({
    name: 'mat_escape_steel',
    color: new THREE.Color('#CFD4DA'),
    metalness: 0.98,
    roughness: 0.14,
  });

  const matteDarkMetal = new THREE.MeshStandardMaterial({
    name: 'mat_matte_dark_metal',
    color: new THREE.Color('#424852'),
    metalness: 0.85,
    roughness: 0.56,
  });

  const allMats = [
    steelBrushed,
    steelBrushedCircular,
    steelPolished,
    rehautEngraved,
    goldPolished,
    goldBrushed,
    cerachromBezel,
    dialSunray,
    dateDisc,
    lume,
    sapphireCrystal,
    sapphireCyclops,
    rubberSeal,
    perlage,
    bridgeRhodium,
    brassGear,
    parachromBlue,
    rubyJewel,
    redReverser,
    escapeSteel,
    matteDarkMetal,
  ];
  disposables.push(...allMats);

  return {
    steelBrushed,
    steelBrushedCircular,
    steelPolished,
    rehautEngraved,
    goldPolished,
    goldBrushed,
    cerachromBezel,
    dialSunray,
    dateDisc,
    lume,
    sapphireCrystal,
    sapphireCyclops,
    rubberSeal,
    perlage,
    bridgeRhodium,
    brassGear,
    parachromBlue,
    rubyJewel,
    redReverser,
    escapeSteel,
    matteDarkMetal,
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}
