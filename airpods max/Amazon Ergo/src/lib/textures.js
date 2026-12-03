import * as THREE from 'three';

function seededRandom(seed = 42) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function canvasTexture(canvas, srgb = false) {
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 8;
  if (srgb) texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function createFabric(letter) {
  const size = 512;
  const colorCanvas = document.createElement('canvas');
  const bumpCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const colorContext = colorCanvas.getContext('2d');
  const bumpContext = bumpCanvas.getContext('2d');
  const colorImage = colorContext.createImageData(size, size);
  const bumpImage = bumpContext.createImageData(size, size);
  const random = seededRandom(letter ? letter.charCodeAt(0) : 19);

  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const index = (y * size + x) * 4;
      const cell = 12;
      const diagonalA = Math.abs(((x + y) % cell) - cell / 2) / (cell / 2);
      const diagonalB = Math.abs(((x - y + size * cell) % cell) - cell / 2) / (cell / 2);
      const threadA = Math.pow(1 - diagonalA, 2.2);
      const threadB = Math.pow(1 - diagonalB, 2.2);
      const overUnder = ((Math.floor((x + y) / cell) & 1) === 0 ? threadA : threadB);
      const fineRib = 0.5 + 0.5 * Math.sin((x - y) * Math.PI * 0.7);
      const grain = (random() - 0.5) * 13;
      const inner = letter !== undefined;
      const base = inner ? 83 : 225;
      const weave = inner ? 19 : 25;
      const value = Math.max(
        0,
        Math.min(255, base + overUnder * weave + fineRib * 4 + grain),
      );
      const bump = Math.max(0, Math.min(255, 88 + overUnder * 130 + grain * 2));

      colorImage.data[index] = inner ? value * 0.94 : value;
      colorImage.data[index + 1] = inner ? value * 0.96 : value;
      colorImage.data[index + 2] = inner ? value : value * 0.975;
      colorImage.data[index + 3] = 255;
      bumpImage.data[index] = bump;
      bumpImage.data[index + 1] = bump;
      bumpImage.data[index + 2] = bump;
      bumpImage.data[index + 3] = 255;
    }
  }

  colorContext.putImageData(colorImage, 0, 0);
  bumpContext.putImageData(bumpImage, 0, 0);

  if (letter) {
    colorContext.save();
    colorContext.translate(size / 2, size / 2);
    colorContext.font = '500 156px Arial, sans-serif';
    colorContext.textAlign = 'center';
    colorContext.textBaseline = 'middle';
    colorContext.fillStyle = 'rgba(24, 25, 26, 0.48)';
    colorContext.fillText(letter, 0, 4);
    colorContext.restore();

    bumpContext.save();
    bumpContext.translate(size / 2, size / 2);
    bumpContext.font = '500 156px Arial, sans-serif';
    bumpContext.textAlign = 'center';
    bumpContext.textBaseline = 'middle';
    bumpContext.fillStyle = 'rgba(35, 35, 35, 0.35)';
    bumpContext.fillText(letter, 0, 4);
    bumpContext.restore();
  }

  const map = canvasTexture(colorCanvas, true);
  const bump = canvasTexture(bumpCanvas);
  map.repeat.set(letter ? 1 : 1.6, letter ? 1 : 1.6);
  bump.repeat.copy(map.repeat);
  return { map, bump };
}

function createAluminumGrain() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext('2d');
  const image = context.createImageData(size, size);
  const random = seededRandom(91);

  for (let i = 0; i < image.data.length; i += 4) {
    const value = 112 + random() * 34;
    image.data[i] = value;
    image.data[i + 1] = value;
    image.data[i + 2] = value;
    image.data[i + 3] = 255;
  }
  context.putImageData(image, 0, 0);
  const texture = canvasTexture(canvas);
  texture.repeat.set(5, 5);
  return texture;
}

function createPerforation() {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext('2d');
  context.fillStyle = '#56595a';
  context.fillRect(0, 0, size, size);

  for (let row = 0; row < 30; row += 1) {
    for (let column = 0; column < 30; column += 1) {
      const x = column * 18 + (row % 2) * 9 + 8;
      const y = row * 18 + 8;
      const gradient = context.createRadialGradient(x - 1, y - 1, 0, x, y, 5.4);
      gradient.addColorStop(0, '#090a0b');
      gradient.addColorStop(0.68, '#111315');
      gradient.addColorStop(1, '#777a7b');
      context.fillStyle = gradient;
      context.beginPath();
      context.arc(x, y, 5.2, 0, Math.PI * 2);
      context.fill();
    }
  }

  return canvasTexture(canvas, true);
}

function createCaseGrain() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext('2d');
  const image = context.createImageData(size, size);
  const random = seededRandom(117);

  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const index = (y * size + x) * 4;
      const pore = Math.sin(x * 1.8) * Math.sin(y * 1.6) * 4;
      const value = 225 + pore + (random() - 0.5) * 20;
      image.data[index] = value;
      image.data[index + 1] = value;
      image.data[index + 2] = value;
      image.data[index + 3] = 255;
    }
  }
  context.putImageData(image, 0, 0);
  const texture = canvasTexture(canvas, true);
  texture.repeat.set(3, 3);
  return texture;
}

export function createTextureLibrary() {
  const fabric = createFabric();
  const leftMesh = createFabric('L');
  const rightMesh = createFabric('R');
  return {
    fabric,
    leftMesh,
    rightMesh,
    aluminumGrain: createAluminumGrain(),
    perforation: createPerforation(),
    caseGrain: createCaseGrain(),
  };
}
