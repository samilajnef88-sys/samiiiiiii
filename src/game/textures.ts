import * as THREE from 'three';
import type { MapId } from '../types/game';

export interface MapMaterialSet {
  floor: THREE.MeshStandardMaterial;
  wall: THREE.MeshStandardMaterial;
  ceiling: THREE.MeshStandardMaterial;
  trim: THREE.MeshStandardMaterial;
  metal: THREE.MeshStandardMaterial;
  propPrimary: THREE.MeshStandardMaterial;
  propSecondary: THREE.MeshStandardMaterial;
  hazard: THREE.MeshStandardMaterial;
  emissiveTube: THREE.MeshStandardMaterial;
  emissiveExit: THREE.MeshStandardMaterial;
  contactShadow: THREE.MeshBasicMaterial;
  disposables: Array<THREE.Texture | THREE.Material>;
}

function makeSeededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function configureTexture(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  repeatX: number,
  repeatY: number,
  maxAniso: number,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = Math.min(8, maxAniso);
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.needsUpdate = true;
  return tex;
}

function createNoiseBumpCanvas(size: number, seed: number, contrast = 0.65, gridLines = 0): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const rand = makeSeededRand(seed);
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 160; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 8 + rand() * 36;
    const v = Math.floor(128 + (rand() - 0.5) * 110 * contrast);
    const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, `rgba(${v},${v},${v},0.35)`);
    grad.addColorStop(1, `rgba(${v},${v},${v},0)`);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  for (let i = 0; i < 2400; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const v = rand() > 0.5 ? 200 : 60;
    ctx.fillStyle = `rgba(${v},${v},${v},0.08)`;
    ctx.fillRect(x, y, 2, 2);
  }

  if (gridLines > 0) {
    const step = size / gridLines;
    ctx.strokeStyle = 'rgba(20,20,20,0.85)';
    ctx.lineWidth = Math.max(2, size / 128);
    for (let i = 0; i <= gridLines; i++) {
      const p = i * step;
      ctx.beginPath();
      ctx.moveTo(p, 0);
      ctx.lineTo(p, size);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, p);
      ctx.lineTo(size, p);
      ctx.stroke();
    }
  }
  return c;
}

function createFloorAlbedo(mapId: MapId, size = 512): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const rand = makeSeededRand(101 + mapId.length * 73);

  if (mapId === 'backrooms') {
    // Classic soggy mustard-beige Backrooms office carpet with subtle damp patches
    ctx.fillStyle = '#9c8b4e';
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 1800; i++) {
      const x = rand() * size;
      const y = rand() * size;
      ctx.fillStyle = rand() > 0.5 ? 'rgba(130,114,56,0.34)' : 'rgba(176,162,98,0.22)';
      ctx.fillRect(x, y, 4, 4);
    }
    for (let i = 0; i < 36; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const r = 20 + rand() * 58;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, 'rgba(62,54,22,0.32)');
      g.addColorStop(1, 'rgba(62,54,22,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    return c;
  }

  if (mapId === 'poolrooms') {
    // Shallow sunlit aqua ceramic pool tile floor
    ctx.fillStyle = '#6ec3cc';
    ctx.fillRect(0, 0, size, size);
    const tiles = 8;
    const ts = size / tiles;
    for (let y = 0; y < tiles; y++) {
      for (let x = 0; x < tiles; x++) {
        const s = Math.floor((rand() - 0.5) * 18);
        ctx.fillStyle = `rgb(${108 + s},${198 + s},${206 + s})`;
        ctx.fillRect(x * ts + 2, y * ts + 2, ts - 4, ts - 4);
      }
    }
    // Caustic light shimmer ribbons
    ctx.strokeStyle = 'rgba(235,255,255,0.28)';
    ctx.lineWidth = 5;
    for (let i = 0; i < 12; i++) {
      const y = rand() * size;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.bezierCurveTo(size * 0.33, y + (rand() - 0.5) * 60, size * 0.66, y + (rand() - 0.5) * 60, size, y);
      ctx.stroke();
    }
    return c;
  }

  if (mapId === 'cloudcore') {
    // Surreal Dreamcore lavender & ivory checkerboard marble
    const tiles = 4;
    const ts = size / tiles;
    for (let y = 0; y < tiles; y++) {
      for (let x = 0; x < tiles; x++) {
        const alt = (x + y) % 2 === 0;
        ctx.fillStyle = alt ? '#d6cde3' : '#584870';
        ctx.fillRect(x * ts, y * ts, ts, ts);
        ctx.strokeStyle = 'rgba(40,30,56,0.35)';
        ctx.lineWidth = 2;
        ctx.strokeRect(x * ts, y * ts, ts, ts);
      }
    }
    return c;
  }

  if (mapId === 'school') {
    const tiles = 4;
    const ts = size / tiles;
    for (let y = 0; y < tiles; y++) {
      for (let x = 0; x < tiles; x++) {
        const alt = (x + y) % 2 === 0;
        ctx.fillStyle = alt ? '#4e5248' : '#31352f';
        ctx.fillRect(x * ts, y * ts, ts, ts);
        ctx.strokeStyle = 'rgba(12,14,12,0.75)';
        ctx.lineWidth = 3;
        ctx.strokeRect(x * ts + 1, y * ts + 1, ts - 2, ts - 2);
      }
    }
  } else if (mapId === 'supermarket') {
    ctx.fillStyle = '#474c52';
    ctx.fillRect(0, 0, size, size);
    const tiles = 4;
    const ts = size / tiles;
    for (let y = 0; y < tiles; y++) {
      for (let x = 0; x < tiles; x++) {
        const shade = Math.floor((rand() - 0.5) * 14);
        ctx.fillStyle = `rgb(${70 + shade},${76 + shade},${82 + shade})`;
        ctx.fillRect(x * ts + 2, y * ts + 2, ts - 4, ts - 4);
      }
    }
    ctx.strokeStyle = 'rgba(20,24,28,0.8)';
    ctx.lineWidth = 2;
    for (let i = 0; i <= tiles; i++) {
      ctx.beginPath();
      ctx.moveTo(i * ts, 0);
      ctx.lineTo(i * ts, size);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i * ts);
      ctx.lineTo(size, i * ts);
      ctx.stroke();
    }
  } else if (mapId === 'parking') {
    ctx.fillStyle = '#2d2d2c';
    ctx.fillRect(0, 0, size, size);
    for (let i = 0; i < 40; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const r = 18 + rand() * 55;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, 'rgba(12,11,10,0.45)');
      g.addColorStop(1, 'rgba(12,11,10,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(195,152,58,0.52)';
    ctx.fillRect(size * 0.47, 0, size * 0.06, size);
  } else if (mapId === 'hospital') {
    const tiles = 6;
    const ts = size / tiles;
    for (let y = 0; y < tiles; y++) {
      for (let x = 0; x < tiles; x++) {
        const s = Math.floor((rand() - 0.5) * 16);
        ctx.fillStyle = `rgb(${68 + s},${84 + s},${84 + s})`;
        ctx.fillRect(x * ts + 2, y * ts + 2, ts - 4, ts - 4);
      }
    }
    ctx.strokeStyle = 'rgba(16,24,25,0.85)';
    ctx.lineWidth = 3;
    for (let i = 0; i <= tiles; i++) {
      ctx.beginPath();
      ctx.moveTo(i * ts, 0);
      ctx.lineTo(i * ts, size);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i * ts);
      ctx.lineTo(size, i * ts);
      ctx.stroke();
    }
  } else if (mapId === 'arcade') {
    // Classic dark 90s arcade carpet with neon magenta & cyan confetti flecks
    ctx.fillStyle = '#171128';
    ctx.fillRect(0, 0, size, size);
    const colors = ['#ff3ea5', '#00e5ff', '#a855f7', '#ffe066'];
    for (let i = 0; i < 650; i++) {
      const x = rand() * size;
      const y = rand() * size;
      ctx.fillStyle = colors[Math.floor(rand() * colors.length)];
      ctx.globalAlpha = 0.28 + rand() * 0.32;
      if (i % 5 === 0) {
        ctx.beginPath();
        ctx.arc(x, y, 2 + rand() * 3.5, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillRect(x, y, 3 + rand() * 8, 2 + rand() * 2);
      }
    }
    ctx.globalAlpha = 1;
    return c;
  } else if (mapId === 'subway') {
    // Gritty transit platform poured concrete with worn edge tiles
    ctx.fillStyle = '#3a3f44';
    ctx.fillRect(0, 0, size, size);
    const tiles = 4;
    const ts = size / tiles;
    for (let y = 0; y < tiles; y++) {
      for (let x = 0; x < tiles; x++) {
        const s = Math.floor((rand() - 0.5) * 16);
        ctx.fillStyle = `rgb(${56 + s},${61 + s},${66 + s})`;
        ctx.fillRect(x * ts + 2, y * ts + 2, ts - 4, ts - 4);
      }
    }
    ctx.fillStyle = 'rgba(218,165,32,0.58)';
    ctx.fillRect(0, size * 0.9, size, size * 0.1);
    for (let x = 0; x < size; x += 24) {
      ctx.fillStyle = 'rgba(20,20,20,0.35)';
      ctx.fillRect(x, size * 0.92, 10, size * 0.06);
    }
  } else if (mapId === 'library') {
    // Warm herringbone-feel oak parquet floorboards
    ctx.fillStyle = '#4c3624';
    ctx.fillRect(0, 0, size, size);
    const planks = 8;
    const ph = size / planks;
    for (let y = 0; y < planks; y++) {
      const s = Math.floor((rand() - 0.5) * 18);
      ctx.fillStyle = `rgb(${78 + s},${55 + Math.floor(s * 0.7)},${36 + Math.floor(s * 0.5)})`;
      ctx.fillRect(0, y * ph + 1, size, ph - 2);
      ctx.fillStyle = 'rgba(24,14,8,0.65)';
      ctx.fillRect(0, y * ph, size, 2);
      const seamX = Math.floor((y % 2 === 0 ? 0.35 : 0.72) * size + (rand() - 0.5) * 40);
      ctx.fillRect(seamX, y * ph, 2, ph);
    }
  } else if (mapId === 'bunker') {
    // Riveted industrial steel diamond-plate deck
    ctx.fillStyle = '#252c2b';
    ctx.fillRect(0, 0, size, size);
    ctx.strokeStyle = 'rgba(12,18,18,0.8)';
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, size - 4, size - 4);
    ctx.strokeRect(size / 2, 0, 2, size);
    ctx.strokeRect(0, size / 2, size, 2);
    ctx.fillStyle = 'rgba(120,145,140,0.22)';
    for (let y = 16; y < size; y += 32) {
      for (let x = 16; x < size; x += 32) {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate((x + y) % 64 === 0 ? Math.PI / 4 : -Math.PI / 4);
        ctx.fillRect(-6, -2, 12, 4);
        ctx.restore();
      }
    }
  } else {
    ctx.fillStyle = '#2b282b';
    ctx.fillRect(0, 0, size, size);
    const tiles = 2;
    const ts = size / tiles;
    ctx.strokeStyle = 'rgba(10,8,10,0.9)';
    ctx.lineWidth = 6;
    for (let y = 0; y < tiles; y++) {
      for (let x = 0; x < tiles; x++) {
        ctx.strokeRect(x * ts + 2, y * ts + 2, ts - 4, ts - 4);
      }
    }
  }

  for (let i = 0; i < 360; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const w = 4 + rand() * 24;
    const h = 2 + rand() * 12;
    ctx.fillStyle = rand() > 0.35 ? 'rgba(12,12,12,0.16)' : 'rgba(180,180,175,0.06)';
    ctx.fillRect(x, y, w, h);
  }
  return c;
}

function createWallAlbedo(mapId: MapId, size = 512): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const rand = makeSeededRand(509 + mapId.length * 41);

  if (mapId === 'backrooms') {
    // Iconic mono-yellow vertical striped wallpaper with damp chevron motif
    ctx.fillStyle = '#c8b45c';
    ctx.fillRect(0, 0, size, size);
    for (let x = 0; x < size; x += 44) {
      ctx.fillStyle = 'rgba(162,140,52,0.38)';
      ctx.fillRect(x, 0, 16, size);
      ctx.fillStyle = 'rgba(222,205,126,0.22)';
      ctx.fillRect(x + 18, 0, 6, size);
    }
    // Subtle diamond pattern across wallpaper
    ctx.strokeStyle = 'rgba(125,108,36,0.24)';
    ctx.lineWidth = 3;
    for (let y = 0; y < size; y += 64) {
      for (let x = 0; x < size; x += 64) {
        ctx.beginPath();
        ctx.moveTo(x + 32, y + 6);
        ctx.lineTo(x + 56, y + 32);
        ctx.lineTo(x + 32, y + 58);
        ctx.lineTo(x + 8, y + 32);
        ctx.closePath();
        ctx.stroke();
      }
    }
    // Baseboard shadow gradient
    const g = ctx.createLinearGradient(0, 0, 0, size);
    g.addColorStop(0, 'rgba(30,26,8,0.28)');
    g.addColorStop(0.15, 'rgba(0,0,0,0)');
    g.addColorStop(0.84, 'rgba(0,0,0,0)');
    g.addColorStop(1, 'rgba(42,35,10,0.52)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    return c;
  }

  if (mapId === 'poolrooms') {
    // Crisp white ceramic poolroom tiles with pale aqua grout
    ctx.fillStyle = '#dcebed';
    ctx.fillRect(0, 0, size, size);
    const tiles = 8;
    const ts = size / tiles;
    ctx.strokeStyle = 'rgba(98,162,172,0.55)';
    ctx.lineWidth = 3;
    for (let y = 0; y < tiles; y++) {
      for (let x = 0; x < tiles; x++) {
        const s = Math.floor((rand() - 0.5) * 10);
        ctx.fillStyle = `rgb(${216 + s},${234 + s},${236 + s})`;
        ctx.fillRect(x * ts + 2, y * ts + 2, ts - 4, ts - 4);
        ctx.strokeRect(x * ts, y * ts, ts, ts);
      }
    }
    // Subtle waterline stain along bottom edge
    const g = ctx.createLinearGradient(0, size * 0.72, 0, size);
    g.addColorStop(0, 'rgba(72,158,168,0)');
    g.addColorStop(1, 'rgba(48,136,148,0.48)');
    ctx.fillStyle = g;
    ctx.fillRect(0, size * 0.72, size, size * 0.28);
    return c;
  }

  if (mapId === 'cloudcore') {
    // Dreamy soft sunset-lavender gradient plastered wall with pastel paneling
    const g = ctx.createLinearGradient(0, 0, 0, size);
    g.addColorStop(0, '#8578ab');
    g.addColorStop(0.55, '#c4a6cc');
    g.addColorStop(1, '#5d4a70');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    ctx.strokeStyle = 'rgba(255,244,252,0.28)';
    ctx.lineWidth = 5;
    for (let x = 32; x < size; x += 128) {
      ctx.strokeRect(x, 48, 96, size - 96);
    }
    return c;
  }

  if (mapId === 'school') {
    ctx.fillStyle = '#6c6e62';
    ctx.fillRect(0, 0, size, size * 0.56);
    ctx.fillStyle = '#36443a';
    ctx.fillRect(0, size * 0.56, size, size * 0.44);
    ctx.fillStyle = '#232722';
    ctx.fillRect(0, size * 0.54, size, size * 0.035);
    ctx.strokeStyle = 'rgba(18,22,19,0.4)';
    ctx.lineWidth = 3;
    for (let x = 0; x < size; x += 64) {
      ctx.beginPath();
      ctx.moveTo(x, size * 0.56);
      ctx.lineTo(x, size);
      ctx.stroke();
    }
  } else if (mapId === 'supermarket') {
    ctx.fillStyle = '#535b64';
    ctx.fillRect(0, 0, size, size);
    for (let x = 0; x < size; x += 48) {
      ctx.fillStyle = x % 96 === 0 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.08)';
      ctx.fillRect(x, 0, 24, size);
    }
    ctx.fillStyle = '#30546e';
    ctx.fillRect(0, size * 0.34, size, size * 0.07);
    ctx.fillStyle = '#733030';
    ctx.fillRect(0, size * 0.41, size, size * 0.02);
  } else if (mapId === 'parking') {
    ctx.fillStyle = '#474540';
    ctx.fillRect(0, 0, size, size);
    ctx.strokeStyle = 'rgba(18,16,14,0.45)';
    ctx.lineWidth = 3;
    for (let y = 64; y < size; y += 128) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(size, y);
      ctx.stroke();
    }
    const bandY = size * 0.68;
    const bandH = size * 0.14;
    ctx.fillStyle = '#a88432';
    ctx.fillRect(0, bandY, size, bandH);
    ctx.fillStyle = '#1d1b18';
    for (let x = -size; x < size * 2; x += 64) {
      ctx.beginPath();
      ctx.moveTo(x, bandY + bandH);
      ctx.lineTo(x + 28, bandY + bandH);
      ctx.lineTo(x + 60, bandY);
      ctx.lineTo(x + 32, bandY);
      ctx.closePath();
      ctx.fill();
    }
  } else if (mapId === 'hospital') {
    ctx.fillStyle = '#6c7a78';
    ctx.fillRect(0, 0, size, size * 0.5);
    ctx.fillStyle = '#3c5a59';
    ctx.fillRect(0, size * 0.5, size, size * 0.5);
    ctx.strokeStyle = 'rgba(16,28,28,0.55)';
    ctx.lineWidth = 2;
    for (let x = 0; x <= size; x += 42) {
      ctx.beginPath();
      ctx.moveTo(x, size * 0.5);
      ctx.lineTo(x, size);
      ctx.stroke();
    }
    for (let y = size * 0.5; y <= size; y += 42) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(size, y);
      ctx.stroke();
    }
    ctx.fillStyle = '#263434';
    ctx.fillRect(0, size * 0.485, size, size * 0.03);
  } else if (mapId === 'arcade') {
    // Deep violet retro paneled walls with neon horizontal stripe trim
    ctx.fillStyle = '#221738';
    ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = '#332054';
    ctx.fillRect(0, size * 0.56, size, size * 0.44);
    ctx.fillStyle = '#ff3ea5';
    ctx.fillRect(0, size * 0.53, size, size * 0.025);
    ctx.fillStyle = '#00e5ff';
    ctx.fillRect(0, size * 0.565, size, size * 0.015);
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 3;
    for (let x = 0; x < size; x += 64) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, size);
      ctx.stroke();
    }
  } else if (mapId === 'subway') {
    // Grimy white/mint glazed subway brick tile with dark band
    ctx.fillStyle = '#c4ccc6';
    ctx.fillRect(0, 0, size, size);
    const rowH = 32;
    const colW = 64;
    ctx.strokeStyle = 'rgba(30,36,34,0.5)';
    ctx.lineWidth = 2;
    for (let y = 0; y < size; y += rowH) {
      const offset = (y / rowH) % 2 === 0 ? 0 : colW / 2;
      for (let x = -colW; x < size + colW; x += colW) {
        const s = Math.floor((rand() - 0.5) * 20);
        ctx.fillStyle = `rgb(${180 + s},${190 + s},${184 + s})`;
        ctx.fillRect(x + offset + 1, y + 1, colW - 2, rowH - 2);
      }
    }
    ctx.fillStyle = '#2b5e4e';
    ctx.fillRect(0, size * 0.36, size, size * 0.09);
  } else if (mapId === 'library') {
    // Warm cream plaster upper + dark walnut wainscoted wood paneling
    ctx.fillStyle = '#756652';
    ctx.fillRect(0, 0, size, size * 0.5);
    ctx.fillStyle = '#3b281a';
    ctx.fillRect(0, size * 0.5, size, size * 0.5);
    ctx.strokeStyle = 'rgba(18,12,6,0.65)';
    ctx.lineWidth = 4;
    for (let x = 16; x < size; x += 96) {
      ctx.strokeRect(x, size * 0.54, 68, size * 0.4);
    }
    ctx.fillStyle = '#26180f';
    ctx.fillRect(0, size * 0.48, size, size * 0.035);
  } else if (mapId === 'bunker') {
    // Brutalist concrete bunker bulkhead with stencil stripe
    ctx.fillStyle = '#384240';
    ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = '#262e2c';
    ctx.fillRect(0, size * 0.65, size, size * 0.35);
    ctx.fillStyle = '#3ed6a5';
    ctx.fillRect(0, size * 0.635, size, size * 0.018);
    ctx.strokeStyle = 'rgba(12,16,16,0.65)';
    ctx.lineWidth = 4;
    for (let x = 0; x <= size; x += 128) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, size);
      ctx.stroke();
    }
  } else {
    ctx.fillStyle = '#3e393d';
    ctx.fillRect(0, 0, size, size);
    ctx.strokeStyle = 'rgba(16,13,16,0.55)';
    ctx.lineWidth = 4;
    for (let x = 0; x <= size; x += 128) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, size);
      ctx.stroke();
    }
    for (let y = 0; y <= size; y += 128) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(size, y);
      ctx.stroke();
    }
  }

  const aoGrad = ctx.createLinearGradient(0, 0, 0, size);
  aoGrad.addColorStop(0, 'rgba(0,0,0,0.42)');
  aoGrad.addColorStop(0.18, 'rgba(0,0,0,0.0)');
  aoGrad.addColorStop(0.76, 'rgba(0,0,0,0.0)');
  aoGrad.addColorStop(1, 'rgba(0,0,0,0.58)');
  ctx.fillStyle = aoGrad;
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 48; i++) {
    const x = rand() * size;
    const h = 40 + rand() * 200;
    const w = 4 + rand() * 14;
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, 'rgba(10,12,10,0.28)');
    g.addColorStop(1, 'rgba(10,12,10,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x, rand() * (size * 0.4), w, h);
  }
  return c;
}

function createCeilingAlbedo(mapId: MapId, size = 256): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const rand = makeSeededRand(997 + mapId.length * 19);

  if (mapId === 'backrooms') {
    ctx.fillStyle = '#a89a64';
    ctx.fillRect(0, 0, size, size);
    const step = 64;
    ctx.strokeStyle = '#6c6238';
    ctx.lineWidth = 4;
    for (let y = 0; y < size; y += step) {
      for (let x = 0; x < size; x += step) {
        ctx.strokeRect(x, y, step, step);
      }
    }
    return c;
  }

  if (mapId === 'poolrooms') {
    ctx.fillStyle = '#cfe6ea';
    ctx.fillRect(0, 0, size, size);
    const step = 64;
    ctx.strokeStyle = '#8dbcc5';
    ctx.lineWidth = 3;
    for (let y = 0; y < size; y += step) {
      for (let x = 0; x < size; x += step) {
        ctx.strokeRect(x, y, step, step);
      }
    }
    return c;
  }

  if (mapId === 'cloudcore') {
    const g = ctx.createLinearGradient(0, 0, size, size);
    g.addColorStop(0, '#5a4d7d');
    g.addColorStop(1, '#8c6999');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    return c;
  }

  if (mapId === 'parking' || mapId === 'maze' || mapId === 'subway' || mapId === 'bunker') {
    ctx.fillStyle = mapId === 'bunker' ? '#1e2625' : '#242322';
    ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    for (let y = 0; y < size; y += 64) {
      ctx.fillRect(0, y, size, 12);
    }
  } else if (mapId === 'arcade') {
    ctx.fillStyle = '#140e24';
    ctx.fillRect(0, 0, size, size);
    ctx.strokeStyle = 'rgba(255,62,165,0.22)';
    ctx.lineWidth = 2;
    for (let y = 0; y < size; y += 64) {
      ctx.strokeRect(0, y, size, 64);
    }
  } else if (mapId === 'library') {
    ctx.fillStyle = '#38291d';
    ctx.fillRect(0, 0, size, size);
    ctx.strokeStyle = '#24180f';
    ctx.lineWidth = 6;
    for (let y = 0; y < size; y += 64) {
      for (let x = 0; x < size; x += 64) {
        ctx.strokeRect(x, y, 64, 64);
      }
    }
  } else {
    ctx.fillStyle = '#404446';
    ctx.fillRect(0, 0, size, size);
    const step = 64;
    ctx.strokeStyle = '#1b1d1e';
    ctx.lineWidth = 4;
    for (let y = 0; y < size; y += step) {
      for (let x = 0; x < size; x += step) {
        if (rand() > 0.72) {
          ctx.fillStyle = 'rgba(30,26,18,0.32)';
          ctx.fillRect(x + 4, y + 4, step - 8, step - 8);
        }
        ctx.strokeRect(x, y, step, step);
      }
    }
  }
  return c;
}

function createHazardStripeCanvas(size = 256): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#b99136';
  ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = '#171614';
  for (let x = -size; x < size * 2; x += 48) {
    ctx.beginPath();
    ctx.moveTo(x, size);
    ctx.lineTo(x + 24, size);
    ctx.lineTo(x + size + 24, 0);
    ctx.lineTo(x + size, 0);
    ctx.closePath();
    ctx.fill();
  }
  return c;
}

function createContactShadowCanvas(size = 128): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, size * 0.08, size / 2, size / 2, size * 0.5);
  grad.addColorStop(0, 'rgba(0,0,0,0.72)');
  grad.addColorStop(0.55, 'rgba(0,0,0,0.32)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return c;
}

export function createMapMaterials(mapId: MapId, renderer: THREE.WebGLRenderer): MapMaterialSet {
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const disposables: Array<THREE.Texture | THREE.Material> = [];

  const floorMap = configureTexture(createFloorAlbedo(mapId, 512), true, 1, 1, maxAniso);
  const floorBump = configureTexture(
    createNoiseBumpCanvas(256, 17, 0.7, mapId === 'parking' || mapId === 'backrooms' ? 0 : 4),
    false,
    1,
    1,
    maxAniso,
  );
  const wallMap = configureTexture(createWallAlbedo(mapId, 512), true, 1, 1, maxAniso);
  const wallBump = configureTexture(createNoiseBumpCanvas(256, 43, 0.85, 0), false, 1, 1, maxAniso);
  const ceilMap = configureTexture(createCeilingAlbedo(mapId, 256), true, 1, 1, maxAniso);
  const hazardMap = configureTexture(createHazardStripeCanvas(256), true, 2, 1, maxAniso);
  const shadowTex = new THREE.CanvasTexture(createContactShadowCanvas(128));
  shadowTex.needsUpdate = true;

  const floor = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: floorMap,
    bumpMap: floorBump,
    bumpScale: mapId === 'backrooms' ? 0.06 : 0.035,
    roughness: mapId === 'poolrooms' || mapId === 'cloudcore' ? 0.24 : mapId === 'hospital' || mapId === 'supermarket' ? 0.52 : 0.82,
    metalness: mapId === 'poolrooms' ? 0.14 : 0.06,
  });

  const wall = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: wallMap,
    bumpMap: wallBump,
    bumpScale: 0.045,
    roughness: mapId === 'poolrooms' ? 0.34 : mapId === 'supermarket' ? 0.55 : 0.84,
    metalness: mapId === 'supermarket' ? 0.25 : 0.04,
  });

  const ceiling = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: ceilMap,
    roughness: 0.9,
    metalness: 0.04,
  });

  const trim = new THREE.MeshStandardMaterial({
    color:
      mapId === 'backrooms'
        ? 0x5c5024
        : mapId === 'poolrooms'
          ? 0x8cc2c8
          : mapId === 'cloudcore'
            ? 0x453759
            : mapId === 'arcade'
              ? 0x2f1847
              : mapId === 'subway'
                ? 0x293230
                : mapId === 'library'
                  ? 0x2d1e12
                  : mapId === 'bunker'
                    ? 0x1e2b29
                    : mapId === 'hospital'
                      ? 0x2a3536
                      : mapId === 'school'
                        ? 0x282b24
                        : 0x24262b,
    roughness: mapId === 'poolrooms' ? 0.3 : 0.55,
    metalness: mapId === 'poolrooms' ? 0.1 : 0.35,
  });

  const metal = new THREE.MeshStandardMaterial({
    color: mapId === 'cloudcore' ? 0xe0d2eb : mapId === 'library' ? 0x9c7f4d : 0x6c757d,
    roughness: 0.32,
    metalness: 0.82,
  });

  const propPrimaryColor =
    mapId === 'backrooms'
      ? 0xbda853
      : mapId === 'poolrooms'
        ? 0xd6eef0
        : mapId === 'cloudcore'
          ? 0xc4b0d9
          : mapId === 'arcade'
            ? 0x281c45
            : mapId === 'subway'
              ? 0x4e585a
              : mapId === 'library'
                ? 0x4b321e
                : mapId === 'bunker'
                  ? 0x2a3534
                  : mapId === 'school'
                    ? 0x4b5c58
                    : mapId === 'supermarket'
                      ? 0x5c646d
                      : mapId === 'parking'
                        ? 0x4f4c46
                        : mapId === 'hospital'
                          ? 0x6b7c7b
                          : 0x3f3a3e;

  const propSecondaryColor =
    mapId === 'backrooms'
      ? 0x6b5f2a
      : mapId === 'poolrooms'
        ? 0x4aa3ad
        : mapId === 'cloudcore'
          ? 0xd98eb5
          : mapId === 'arcade'
            ? 0xff3ea5
            : mapId === 'subway'
              ? 0xc79222
              : mapId === 'library'
                ? 0x875637
                : mapId === 'bunker'
                  ? 0x36e0ad
                  : mapId === 'school'
                    ? 0x634b35
                    : mapId === 'supermarket'
                      ? 0x7c3b36
                      : mapId === 'parking'
                        ? 0x2f2f31
                        : mapId === 'hospital'
                          ? 0x425154
                          : 0x262426;

  const propPrimary = new THREE.MeshStandardMaterial({
    color: propPrimaryColor,
    bumpMap: wallBump,
    bumpScale: 0.02,
    roughness: mapId === 'poolrooms' ? 0.3 : 0.58,
    metalness: mapId === 'school' || mapId === 'supermarket' || mapId === 'bunker' ? 0.45 : 0.12,
  });

  const propSecondary = new THREE.MeshStandardMaterial({
    color: propSecondaryColor,
    roughness: 0.72,
    metalness: 0.14,
  });

  const hazard = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: hazardMap,
    roughness: 0.62,
    metalness: 0.12,
  });

  const tubeColor =
    mapId === 'backrooms'
      ? 0xfff1a6
      : mapId === 'poolrooms'
        ? 0xf0ffff
        : mapId === 'cloudcore'
          ? 0xffd1ea
          : mapId === 'arcade'
            ? 0xff80e5
            : mapId === 'subway'
              ? 0xd8f5ea
              : mapId === 'library'
                ? 0xffd48f
                : mapId === 'bunker'
                  ? 0x8effdc
                  : mapId === 'parking'
                    ? 0xffcf87
                    : mapId === 'hospital'
                      ? 0xc9fffa
                      : mapId === 'maze'
                        ? 0xffcbb0
                        : 0xe6f2dc;

  const emissiveTube = new THREE.MeshStandardMaterial({
    color: tubeColor,
    emissive: tubeColor,
    emissiveIntensity: mapId === 'backrooms' || mapId === 'poolrooms' || mapId === 'arcade' ? 2.2 : 1.9,
    roughness: 0.25,
    metalness: 0.0,
  });

  const emissiveExit = new THREE.MeshStandardMaterial({
    color: 0xff3b3b,
    emissive: 0xd92632,
    emissiveIntensity: 2.1,
    roughness: 0.3,
    metalness: 0.1,
  });

  const contactShadow = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    depthWrite: false,
    opacity: mapId === 'poolrooms' ? 0.35 : 0.58,
  });

  disposables.push(
    floorMap,
    floorBump,
    wallMap,
    wallBump,
    ceilMap,
    hazardMap,
    shadowTex,
    floor,
    wall,
    ceiling,
    trim,
    metal,
    propPrimary,
    propSecondary,
    hazard,
    emissiveTube,
    emissiveExit,
    contactShadow,
  );

  return {
    floor,
    wall,
    ceiling,
    trim,
    metal,
    propPrimary,
    propSecondary,
    hazard,
    emissiveTube,
    emissiveExit,
    contactShadow,
    disposables,
  };
}
