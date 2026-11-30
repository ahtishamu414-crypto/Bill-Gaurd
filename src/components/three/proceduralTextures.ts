import * as THREE from 'three';

/**
 * Generates a realistic monocrystalline photovoltaic solar panel texture
 * with silicon wafer cells, chamfered corners, and silver busbars.
 */
export function createSolarPanelTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  // Deep silicon navy-emerald base
  ctx.fillStyle = '#061a2b';
  ctx.fillRect(0, 0, 512, 512);

  const cols = 6;
  const rows = 10;
  const pad = 10;
  const cellW = (512 - pad * 2) / cols;
  const cellH = (512 - pad * 2) / rows;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = pad + c * cellW + 2;
      const y = pad + r * cellH + 2;
      const w = cellW - 4;
      const h = cellH - 4;

      const grad = ctx.createLinearGradient(x, y, x + w, y + h);
      grad.addColorStop(0, '#0a2e46');
      grad.addColorStop(0.5, '#072236');
      grad.addColorStop(1, '#093844');
      ctx.fillStyle = grad;
      ctx.fillRect(x, y, w, h);

      // Fine silver busbars
      ctx.fillStyle = 'rgba(148, 163, 184, 0.38)';
      ctx.fillRect(x + w * 0.3, y, 1.2, h);
      ctx.fillRect(x + w * 0.7, y, 1.2, h);

      // Cell corner diamond cut
      ctx.fillStyle = '#030b14';
      ctx.beginPath();
      ctx.arc(x, y, 3, 0, Math.PI * 2);
      ctx.arc(x + w, y, 3, 0, Math.PI * 2);
      ctx.arc(x, y + h, 3, 0, Math.PI * 2);
      ctx.arc(x + w, y + h, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/**
 * Generates a subtle architectural concrete / stucco texture with panel seams.
 */
export function createArchitecturalConcreteTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#253143';
  ctx.fillRect(0, 0, 512, 512);

  // Subtle grain
  for (let i = 0; i < 6500; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const alpha = Math.random() * 0.06;
    ctx.fillStyle = Math.random() > 0.5 ? `rgba(255,255,255,${alpha})` : `rgba(0,0,0,${alpha})`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Architectural reveal seams
  ctx.strokeStyle = 'rgba(10, 15, 28, 0.45)';
  ctx.lineWidth = 2;
  for (let y = 128; y < 512; y += 128) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Generates a warm timber/slate louver cladding texture.
 */
export function createWoodLouverTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#3b2b22';
  ctx.fillRect(0, 0, 256, 256);

  for (let x = 0; x < 256; x += 16) {
    ctx.fillStyle = x % 32 === 0 ? '#5c4030' : '#4a3326';
    ctx.fillRect(x + 2, 0, 11, 256);
    ctx.fillStyle = '#1d1410';
    ctx.fillRect(x, 0, 2, 256);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Generates an organic realistic lawn/grass texture.
 */
export function createGrassTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#14291d';
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 14000; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const g = 38 + Math.floor(Math.random() * 34);
    const r = 16 + Math.floor(Math.random() * 18);
    const b = 22 + Math.floor(Math.random() * 14);
    ctx.fillStyle = `rgb(${r},${g},${b})`;
    ctx.fillRect(x, y, 2, 3);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Generates a realistic interlocking paving-stone driveway texture.
 */
export function createPavingStoneTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#262d38';
  ctx.fillRect(0, 0, 512, 512);

  const w = 64;
  const h = 32;
  for (let row = 0; row < 512 / h; row++) {
    const offset = row % 2 === 0 ? 0 : w / 2;
    for (let col = -1; col < 512 / w + 1; col++) {
      const x = col * w + offset;
      const y = row * h;
      const shade = 38 + Math.floor(Math.random() * 16);
      ctx.fillStyle = `rgb(${shade}, ${shade + 4}, ${shade + 10})`;
      ctx.fillRect(x + 2, y + 2, w - 4, h - 4);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
