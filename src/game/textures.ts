import * as THREE from 'three';
import type { BallSkin, KitSkin } from './types';

function configureColorTexture(
  canvas: HTMLCanvasElement,
  anisotropy: number,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

function configureDataTexture(
  canvas: HTMLCanvasElement,
  anisotropy: number,
  repeatX = 1,
  repeatY = 1,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(
    size / 2,
    size / 2,
    size * 0.06,
    size / 2,
    size / 2,
    size * 0.48,
  );
  grad.addColorStop(0, 'rgba(18, 24, 34, 0.52)');
  grad.addColorStop(0.5, 'rgba(18, 24, 34, 0.24)');
  grad.addColorStop(1, 'rgba(18, 24, 34, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createFlagstoneTextures(anisotropy: number): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const size = 512;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cctx = colorCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bctx = bumpCanvas.getContext('2d')!;

  // Mortar base
  cctx.fillStyle = '#a49f96';
  cctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#454545';
  bctx.fillRect(0, 0, size, size);

  const rows = 4;
  const cols = 4;
  const tileH = size / rows;
  const tileW = size / cols;

  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (tileW * 0.5);
    for (let c = -1; c <= cols; c++) {
      const x = c * tileW + offset;
      const y = r * tileH;
      const shade = 194 + ((r * 7 + (c + 2) * 13) % 24) - 12;
      const warm = ((r * 3 + c * 5) % 8) - 4;
      cctx.fillStyle = `rgb(${shade + warm + 4}, ${shade + warm}, ${shade - 6})`;
      cctx.fillRect(x + 4, y + 4, tileW - 8, tileH - 8);

      bctx.fillStyle = '#d4d4d4';
      bctx.fillRect(x + 4, y + 4, tileW - 8, tileH - 8);

      // Subtle bevel highlight
      cctx.strokeStyle = 'rgba(255,255,255,0.22)';
      cctx.lineWidth = 2;
      cctx.strokeRect(x + 5, y + 5, tileW - 10, tileH - 10);
    }
  }

  // Subtle surface speckle
  for (let i = 0; i < 650; i++) {
    const sx = (i * 97) % size;
    const sy = (i * 53) % size;
    cctx.fillStyle = i % 2 === 0 ? 'rgba(90,85,78,0.12)' : 'rgba(255,252,245,0.14)';
    cctx.fillRect(sx, sy, 2, 2);
  }

  return {
    map: configureColorTexture(colorCanvas, anisotropy, 6, 6),
    bumpMap: configureDataTexture(bumpCanvas, anisotropy, 6, 6),
  };
}

export function createBrickTextures(
  anisotropy: number,
  baseHex: string,
): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const size = 256;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cctx = colorCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bctx = bumpCanvas.getContext('2d')!;

  cctx.fillStyle = '#b9afa4';
  cctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#404040';
  bctx.fillRect(0, 0, size, size);

  const baseColor = new THREE.Color(baseHex);
  const rows = 8;
  const cols = 4;
  const bh = size / rows;
  const bw = size / cols;

  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (bw * 0.5);
    for (let c = -1; c <= cols; c++) {
      const x = c * bw + offset;
      const y = r * bh;
      const delta = (((r * 11 + (c + 3) * 19) % 20) - 10) / 255;
      const col = baseColor.clone().offsetHSL(0, 0, delta);
      cctx.fillStyle = `#${col.getHexString()}`;
      cctx.fillRect(x + 2, y + 2, bw - 4, bh - 4);

      bctx.fillStyle = '#cccccc';
      bctx.fillRect(x + 2, y + 2, bw - 4, bh - 4);
    }
  }

  return {
    map: configureColorTexture(colorCanvas, anisotropy, 2, 3),
    bumpMap: configureDataTexture(bumpCanvas, anisotropy, 2, 3),
  };
}

export function createJerseyTexture(kit: KitSkin, anisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = kit.primary;
  ctx.fillRect(0, 0, size, size);

  if (kit.id === 'albiceleste') {
    const stripes = 8;
    const stripeW = size / stripes;
    for (let i = 0; i < stripes; i++) {
      ctx.fillStyle = i % 2 === 0 ? kit.primary : kit.secondary;
      ctx.fillRect(i * stripeW, 0, stripeW, size);
    }
  } else {
    // Subtle woven texture + clean side piping + chest band accent
    ctx.fillStyle = kit.secondary;
    ctx.globalAlpha = 0.9;
    ctx.fillRect(0, size * 0.22, size, 8);
    ctx.globalAlpha = 0.14;
    for (let y = 0; y < size; y += 8) {
      ctx.fillRect(0, y, size, 2);
    }
    ctx.globalAlpha = 1;
  }

  // Subtle fabric weave
  ctx.fillStyle = 'rgba(0,0,0,0.06)';
  for (let x = 0; x < size; x += 6) {
    ctx.fillRect(x, 0, 1, size);
  }

  return configureColorTexture(canvas, anisotropy, 1, 1);
}

export function createSoccerBallTextures(
  skin: BallSkin,
  anisotropy: number,
): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const w = 512;
  const h = 256;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = w;
  colorCanvas.height = h;
  const ctx = colorCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = w;
  bumpCanvas.height = h;
  const bctx = bumpCanvas.getContext('2d')!;

  ctx.fillStyle = skin.baseColor;
  ctx.fillRect(0, 0, w, h);

  bctx.fillStyle = '#d8d8d8';
  bctx.fillRect(0, 0, w, h);

  const drawPolygon = (
    targetCtx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    radius: number,
    sides: number,
    rot = 0,
  ) => {
    targetCtx.beginPath();
    for (let i = 0; i < sides; i++) {
      const a = rot + (i / sides) * Math.PI * 2;
      const px = cx + Math.cos(a) * radius;
      const py = cy + Math.sin(a) * radius;
      if (i === 0) targetCtx.moveTo(px, py);
      else targetCtx.lineTo(px, py);
    }
    targetCtx.closePath();
  };

  if (skin.pattern === 'classic' || skin.pattern === 'gold') {
    // Classic pentagon spots across equirectangular UV
    const centers = [
      [0.125, 0.5],
      [0.375, 0.5],
      [0.625, 0.5],
      [0.875, 0.5],
      [0.25, 0.24],
      [0.75, 0.24],
      [0.0, 0.24],
      [1.0, 0.24],
      [0.25, 0.76],
      [0.75, 0.76],
      [0.0, 0.76],
      [1.0, 0.76],
    ];

    // Seam grid lines
    ctx.strokeStyle = 'rgba(40,45,55,0.42)';
    ctx.lineWidth = 3;
    bctx.strokeStyle = '#404040';
    bctx.lineWidth = 5;

    for (const [nx, ny] of centers) {
      const cx = nx * w;
      const cy = ny * h;
      // Connecting spokes
      for (let k = 0; k < 5; k++) {
        const a = -Math.PI / 2 + (k / 5) * Math.PI * 2;
        const x1 = cx + Math.cos(a) * 26;
        const y1 = cy + Math.sin(a) * 24;
        const x2 = cx + Math.cos(a) * 64;
        const y2 = cy + Math.sin(a) * 58;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();

        bctx.beginPath();
        bctx.moveTo(x1, y1);
        bctx.lineTo(x2, y2);
        bctx.stroke();
      }

      drawPolygon(ctx, cx, cy, 28, 5, -Math.PI / 2);
      ctx.fillStyle = skin.accentColor;
      ctx.fill();
      ctx.stroke();

      drawPolygon(bctx, cx, cy, 28, 5, -Math.PI / 2);
      bctx.stroke();
    }

    // Polar caps
    ctx.fillStyle = skin.accentColor;
    ctx.fillRect(0, 0, w, 16);
    ctx.fillRect(0, h - 16, w, 16);
  } else {
    // Geometric pro match ball (blue/volt triangles & swooshes)
    const panels = 6;
    const step = w / panels;
    for (let i = 0; i < panels; i++) {
      const cx = i * step + step * 0.5;
      ctx.fillStyle = skin.accentColor;
      ctx.beginPath();
      ctx.moveTo(cx, h * 0.16);
      ctx.lineTo(cx + step * 0.38, h * 0.5);
      ctx.lineTo(cx, h * 0.84);
      ctx.lineTo(cx - step * 0.12, h * 0.5);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = skin.pattern === 'geometric' ? '#f59e0b' : '#ffffff';
      ctx.lineWidth = 3;
      ctx.stroke();

      bctx.strokeStyle = '#484848';
      bctx.lineWidth = 4;
      bctx.beginPath();
      bctx.moveTo(cx, h * 0.16);
      bctx.lineTo(cx + step * 0.38, h * 0.5);
      bctx.lineTo(cx, h * 0.84);
      bctx.closePath();
      bctx.stroke();
    }
  }

  return {
    map: configureColorTexture(colorCanvas, anisotropy, 1, 1),
    bumpMap: configureDataTexture(bumpCanvas, anisotropy, 1, 1),
  };
}
