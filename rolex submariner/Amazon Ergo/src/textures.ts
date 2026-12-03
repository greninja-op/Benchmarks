import * as THREE from 'three';

function canvas(size: number) {
  const element = document.createElement('canvas');
  element.width = size;
  element.height = size;
  return { element, ctx: element.getContext('2d')! };
}

function texture(element: HTMLCanvasElement, srgb = true) {
  const map = new THREE.CanvasTexture(element);
  map.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  map.anisotropy = 8;
  return map;
}

export function createDialTexture() {
  const size = 2048;
  const { element, ctx } = canvas(size);
  const c = size / 2;
  const radius = size * 0.47;
  const gradient = ctx.createRadialGradient(c - 220, c - 280, 30, c, c, radius);
  gradient.addColorStop(0, '#176b96');
  gradient.addColorStop(0.35, '#0b4c78');
  gradient.addColorStop(0.75, '#073657');
  gradient.addColorStop(1, '#031f3a');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, size, size);

  ctx.save();
  ctx.translate(c, c);
  for (let i = 0; i < 1440; i++) {
    const angle = (i / 1440) * Math.PI * 2;
    ctx.strokeStyle = i % 3 === 0 ? 'rgba(151,211,235,0.105)' : 'rgba(0,12,32,0.075)';
    ctx.lineWidth = i % 3 === 0 ? 1.15 : 0.65;
    ctx.beginPath();
    ctx.moveTo(Math.cos(angle) * 115, Math.sin(angle) * 115);
    ctx.lineTo(Math.cos(angle) * radius, Math.sin(angle) * radius);
    ctx.stroke();
  }
  ctx.restore();

  ctx.strokeStyle = 'rgba(224,238,241,0.9)';
  ctx.lineWidth = 3;
  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * Math.PI * 2;
    const major = i % 5 === 0;
    const r1 = radius * (major ? 0.84 : 0.865);
    const r2 = radius * 0.895;
    ctx.lineWidth = major ? 5 : 2;
    ctx.beginPath();
    ctx.moveTo(c + Math.sin(a) * r1, c - Math.cos(a) * r1);
    ctx.lineTo(c + Math.sin(a) * r2, c - Math.cos(a) * r2);
    ctx.stroke();
  }

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#edf1ed';
  ctx.font = '54px Georgia';
  for (let i = 0; i < 5; i++) {
    const x = c + (i - 2) * 24;
    const y = c - radius * 0.57 - Math.abs(i - 2) * 9;
    ctx.beginPath();
    ctx.arc(x, y, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(x - 3, y, 6, 24);
  }
  ctx.font = '600 92px Georgia';
  ctx.letterSpacing = '12px';
  ctx.fillText('ROLEX', c, c - radius * 0.43);
  ctx.font = '26px Arial';
  ctx.fillText('OYSTER PERPETUAL', c, c - radius * 0.32);
  ctx.font = '23px Arial';
  ctx.fillText('DATE', c, c - radius * 0.255);

  ctx.font = '500 47px Arial';
  ctx.fillText('SUBMARINER', c, c + radius * 0.37);
  ctx.font = '24px Arial';
  ctx.fillText('300m = 1000ft', c, c + radius * 0.455);
  ctx.font = '18px Arial';
  ctx.fillText('SUPERLATIVE CHRONOMETER', c, c + radius * 0.665);
  ctx.fillText('OFFICIALLY CERTIFIED', c, c + radius * 0.705);
  ctx.font = '15px Arial';
  ctx.fillText('SWISS MADE', c, c + radius * 0.815);

  const apertureX = c + radius * 0.68;
  ctx.strokeStyle = '#bda46c';
  ctx.lineWidth = 7;
  ctx.strokeRect(apertureX - 87, c - 65, 178, 130);
  return texture(element);
}

export function createBezelTexture() {
  const size = 2048;
  const { element, ctx } = canvas(size);
  const c = size / 2;
  const outer = size * 0.47;
  const inner = size * 0.335;
  ctx.clearRect(0, 0, size, size);
  ctx.translate(c, c);
  ctx.fillStyle = '#d7bd78';
  ctx.strokeStyle = '#d7bd78';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * Math.PI * 2;
    const major = i % 5 === 0;
    const r1 = outer - (major ? 98 : 63);
    const r2 = outer - 30;
    ctx.lineWidth = major ? 8 : 4;
    ctx.beginPath();
    ctx.moveTo(Math.sin(a) * r1, -Math.cos(a) * r1);
    ctx.lineTo(Math.sin(a) * r2, -Math.cos(a) * r2);
    ctx.stroke();
  }

  for (let value = 10; value <= 50; value += 10) {
    const a = (value / 60) * Math.PI * 2;
    const r = (outer + inner) / 2 + 8;
    ctx.save();
    ctx.translate(Math.sin(a) * r, -Math.cos(a) * r);
    ctx.rotate(a);
    ctx.font = '600 96px Arial';
    ctx.fillText(String(value), 0, 0);
    ctx.restore();
  }

  ctx.beginPath();
  ctx.moveTo(0, -inner + 12);
  ctx.lineTo(-63, -outer + 64);
  ctx.lineTo(63, -outer + 64);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#dffaff';
  ctx.beginPath();
  ctx.arc(0, -outer + 104, 27, 0, Math.PI * 2);
  ctx.fill();
  return texture(element);
}

export function createBrushedTexture() {
  const { element, ctx } = canvas(512);
  ctx.fillStyle = '#9a9a96';
  ctx.fillRect(0, 0, 512, 512);
  let seed = 126613;
  const random = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 6500; i++) {
    const shade = Math.floor(90 + random() * 100);
    ctx.strokeStyle = `rgba(${shade},${shade},${shade},${0.08 + random() * 0.2})`;
    ctx.lineWidth = 0.3 + random() * 1.2;
    const y = random() * 512;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y + (random() - 0.5) * 4);
    ctx.stroke();
  }
  const map = texture(element, false);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(2, 6);
  return map;
}

export function createNumberTexture(value: number) {
  const element = document.createElement('canvas');
  element.width = 256;
  element.height = 160;
  const ctx = element.getContext('2d')!;
  ctx.fillStyle = '#e9e7df';
  ctx.fillRect(0, 0, 256, 160);
  ctx.fillStyle = '#111820';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '600 104px Arial';
  ctx.fillText(String(value), 128, 84);
  return texture(element);
}

export function createRadialGlowTexture() {
  const { element, ctx } = canvas(128);
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(150,230,255,1)');
  g.addColorStop(0.15, 'rgba(86,207,255,.75)');
  g.addColorStop(0.45, 'rgba(86,207,255,.14)');
  g.addColorStop(1, 'rgba(86,207,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return texture(element);
}