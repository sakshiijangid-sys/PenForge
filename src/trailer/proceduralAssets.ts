import * as THREE from 'three';
import type { PerformanceProfile } from './performanceProfile';

function configureTexture(
  tex: THREE.CanvasTexture,
  maxAniso: number,
  useMipmaps: boolean,
  isColor = false,
): THREE.CanvasTexture {
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.anisotropy = maxAniso;
  tex.generateMipmaps = useMipmaps;
  tex.minFilter = useMipmaps ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  return tex;
}

export interface ProceduralTexturePack {
  walnutMap: THREE.CanvasTexture;
  walnutRoughness: THREE.CanvasTexture;
  walnutBump: THREE.CanvasTexture;
  leatherMap: THREE.CanvasTexture;
  leatherRoughness: THREE.CanvasTexture;
  leatherBump: THREE.CanvasTexture;
  metalRoughness: THREE.CanvasTexture;
  metalBump: THREE.CanvasTexture;
  paperRoughness: THREE.CanvasTexture;
  wallMap: THREE.CanvasTexture;
  sheetCanvas: HTMLCanvasElement;
  sheetMap: THREE.CanvasTexture;
  featherMap: THREE.CanvasTexture;
  featherAlpha: THREE.CanvasTexture;
  featherBump: THREE.CanvasTexture;
  contactShadowMap: THREE.CanvasTexture;
  appIconMap: THREE.CanvasTexture;
  dispose: () => void;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * High-resolution 2048px American black walnut tabletop with cathedral rings,
 * fine open wood pores, subtle satin-oil roughness variation, and beveled plank seams.
 */
function createWalnutTextures(maxAniso: number, size: number, useMipmaps: boolean) {
  const w = size;
  const h = size;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = w;
  colorCanvas.height = h;
  const cCtx = colorCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = w;
  roughCanvas.height = h;
  const rCtx = roughCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = w;
  bumpCanvas.height = h;
  const bCtx = bumpCanvas.getContext('2d')!;

  const rng = mulberry32(31415);

  cCtx.fillStyle = '#2A1B12';
  cCtx.fillRect(0, 0, w, h);
  rCtx.fillStyle = '#848484';
  rCtx.fillRect(0, 0, w, h);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, w, h);

  const plankCount = 5;
  const plankH = h / plankCount;

  for (let p = 0; p < plankCount; p++) {
    const py = p * plankH;
    const shift = (rng() - 0.5) * 16;
    const baseR = Math.round(46 + shift);
    const baseG = Math.round(30 + shift * 0.65);
    const baseB = Math.round(19 + shift * 0.42);
    cCtx.fillStyle = `rgb(${baseR},${baseG},${baseB})`;
    cCtx.fillRect(0, py, w, plankH);

    // Subtle lengthwise natural tonal gradient per board
    const bg = cCtx.createLinearGradient(0, py, w, py + plankH);
    bg.addColorStop(0, 'rgba(18, 11, 7, 0.14)');
    bg.addColorStop(0.5, 'rgba(105, 72, 46, 0.08)');
    bg.addColorStop(1, 'rgba(16, 10, 6, 0.16)');
    cCtx.fillStyle = bg;
    cCtx.fillRect(0, py, w, plankH);

    // Natural walnut cathedral arch grain lines
    const knotX = (0.18 + rng() * 0.64) * w;
    const knotY = py + (0.28 + rng() * 0.44) * plankH;
    const grainLines = 190;

    for (let i = 0; i < grainLines; i++) {
      const yBase = py + (i / grainLines) * plankH;
      const freq = 0.0028 + rng() * 0.0055;
      const phase = rng() * Math.PI * 2;
      const amp = 4 + rng() * 14;
      const dark = rng() > 0.32;
      const alpha = 0.05 + rng() * 0.18;

      cCtx.beginPath();
      rCtx.beginPath();
      bCtx.beginPath();

      for (let x = 0; x <= w; x += 18) {
        const dx = (x - knotX) / 260;
        const dy = (yBase - knotY) / 90;
        const knotWarp = Math.exp(-(dx * dx + dy * dy)) * Math.sign(yBase - knotY || 1) * 26;
        const yy =
          yBase +
          knotWarp +
          Math.sin(x * freq + phase) * amp +
          Math.sin(x * freq * 2.7 + phase * 1.4) * (amp * 0.25);

        if (x === 0) {
          cCtx.moveTo(x, yy);
          rCtx.moveTo(x, yy);
          bCtx.moveTo(x, yy);
        } else {
          cCtx.lineTo(x, yy);
          rCtx.lineTo(x, yy);
          bCtx.lineTo(x, yy);
        }
      }

      cCtx.strokeStyle = dark
        ? `rgba(14, 9, 5, ${alpha})`
        : `rgba(116, 80, 48, ${alpha * 0.82})`;
      cCtx.lineWidth = 0.8 + rng() * 2.6;
      cCtx.stroke();

      // Roughness follows wood rings: darker late-wood slightly glossier, early-wood softer
      rCtx.strokeStyle = dark ? `rgba(104,104,104,${alpha * 1.2})` : `rgba(162,162,162,${alpha})`;
      rCtx.lineWidth = 1.0 + rng() * 2.2;
      rCtx.stroke();

      bCtx.strokeStyle = dark ? `rgba(90,90,90,${alpha * 1.4})` : `rgba(170,170,170,${alpha})`;
      bCtx.lineWidth = 0.9 + rng() * 2.1;
      bCtx.stroke();
    }

    // Subtle board seam chamfer groove
    cCtx.fillStyle = 'rgba(7, 4, 2, 0.72)';
    cCtx.fillRect(0, py, w, 2.5);
    cCtx.fillStyle = 'rgba(130, 96, 62, 0.14)';
    cCtx.fillRect(0, py + 2.5, w, 1.5);
    bCtx.fillStyle = 'rgba(16, 16, 16, 0.9)';
    bCtx.fillRect(0, py, w, 3);
    rCtx.fillStyle = 'rgba(205, 205, 205, 0.8)';
    rCtx.fillRect(0, py, w, 3);
  }

  // Dense microscopic open walnut pores (scaled by texture size for fast mobile startup)
  const poreCount = w <= 512 ? 2400 : 5200;
  for (let i = 0; i < poreCount; i++) {
    const x = rng() * w;
    const y = rng() * h;
    const len = 3 + rng() * 18;
    const a = 0.06 + rng() * 0.14;
    cCtx.fillStyle = `rgba(9, 5, 3, ${a})`;
    cCtx.fillRect(x, y, len, 1.2);
    bCtx.fillStyle = `rgba(48, 48, 48, ${a})`;
    bCtx.fillRect(x, y, len, 1.2);
  }

  // Natural matte oil falloff toward far table edges
  const vig = cCtx.createRadialGradient(w * 0.5, h * 0.52, w * 0.14, w * 0.5, h * 0.5, w * 0.68);
  vig.addColorStop(0, 'rgba(220, 186, 140, 0.06)');
  vig.addColorStop(0.62, 'rgba(0, 0, 0, 0)');
  vig.addColorStop(1, 'rgba(5, 3, 2, 0.42)');
  cCtx.fillStyle = vig;
  cCtx.fillRect(0, 0, w, h);

  const walnutMap = configureTexture(new THREE.CanvasTexture(colorCanvas), maxAniso, useMipmaps, true);
  const walnutRoughness = configureTexture(new THREE.CanvasTexture(roughCanvas), maxAniso, useMipmaps, false);
  const walnutBump = configureTexture(new THREE.CanvasTexture(bumpCanvas), maxAniso, useMipmaps, false);

  return { walnutMap, walnutRoughness, walnutBump };
}

/**
 * Full-grain dark espresso saddle leather desk blotter with subtle stitched border.
 */
function createLeatherTextures(maxAniso: number, width: number, useMipmaps: boolean) {
  const w = width;
  const h = Math.round(width * 0.625);
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  const b = document.createElement('canvas');
  b.width = w;
  b.height = h;
  const bCtx = b.getContext('2d')!;

  const r = document.createElement('canvas');
  r.width = w;
  r.height = h;
  const rCtx = r.getContext('2d')!;

  const rng = mulberry32(7104);
  ctx.fillStyle = '#1D1713';
  ctx.fillRect(0, 0, w, h);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, w, h);
  rCtx.fillStyle = '#C8C8C8';
  rCtx.fillRect(0, 0, w, h);

  // Pebble grain cells scaled by resolution
  const pebbleCount = w <= 512 ? 4200 : 12000;
  for (let i = 0; i < pebbleCount; i++) {
    const x = rng() * w;
    const y = rng() * h;
    const rad = 1.1 + rng() * 2.1;
    const light = rng() > 0.5;
    ctx.fillStyle = light ? 'rgba(54, 42, 33, 0.16)' : 'rgba(10, 8, 6, 0.22)';
    ctx.beginPath();
    ctx.arc(x, y, rad, 0, Math.PI * 2);
    ctx.fill();

    bCtx.fillStyle = light ? 'rgba(165, 165, 165, 0.2)' : 'rgba(72, 72, 72, 0.2)';
    bCtx.beginPath();
    bCtx.arc(x, y, rad, 0, Math.PI * 2);
    bCtx.fill();

    // Raised pebble tops catch slight hand-buffed sheen; creases stay matte
    rCtx.fillStyle = light ? 'rgba(155, 155, 155, 0.22)' : 'rgba(232, 232, 232, 0.24)';
    rCtx.beginPath();
    rCtx.arc(x, y, rad, 0, Math.PI * 2);
    rCtx.fill();
  }

  // Subtle blind debossed groove border + warm antique saddle stitches
  const pad = 22;
  ctx.strokeStyle = 'rgba(8, 6, 5, 0.72)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(pad, pad, w - pad * 2, h - pad * 2, 16);
  ctx.stroke();

  rCtx.strokeStyle = 'rgba(245, 245, 245, 0.85)';
  rCtx.lineWidth = 4;
  rCtx.beginPath();
  rCtx.roundRect(pad, pad, w - pad * 2, h - pad * 2, 16);
  rCtx.stroke();

  ctx.save();
  ctx.strokeStyle = 'rgba(176, 146, 108, 0.45)';
  ctx.lineWidth = 1.8;
  ctx.setLineDash([7, 7]);
  ctx.beginPath();
  ctx.roundRect(pad + 6, pad + 6, w - (pad + 6) * 2, h - (pad + 6) * 2, 12);
  ctx.stroke();
  ctx.restore();

  const leatherMap = configureTexture(new THREE.CanvasTexture(c), maxAniso, useMipmaps, true);
  const leatherRoughness = configureTexture(new THREE.CanvasTexture(r), maxAniso, useMipmaps, false);
  const leatherBump = configureTexture(new THREE.CanvasTexture(b), maxAniso, useMipmaps, false);

  return { leatherMap, leatherRoughness, leatherBump };
}

/**
 * Fine anisotropic brushed-metal roughness & micro-bump maps (linear space)
 * so anodized obsidian frames and bronze chamfers scatter light realistically.
 */
function createBrushedMetalTextures(maxAniso: number, size: number, useMipmaps: boolean) {
  const rCanvas = document.createElement('canvas');
  rCanvas.width = size;
  rCanvas.height = size;
  const rCtx = rCanvas.getContext('2d')!;

  const bCanvas = document.createElement('canvas');
  bCanvas.width = size;
  bCanvas.height = size;
  const bCtx = bCanvas.getContext('2d')!;

  const rng = mulberry32(8842);
  rCtx.fillStyle = '#909090';
  rCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  const brushCount = size <= 256 ? 1200 : 3200;
  for (let i = 0; i < brushCount; i++) {
    const y = rng() * size;
    const x = rng() * size;
    const len = 45 + rng() * 190;
    const vR = Math.round(108 + rng() * 88);
    const vB = Math.round(92 + rng() * 72);
    const a = 0.08 + rng() * 0.16;

    rCtx.fillStyle = `rgba(${vR},${vR},${vR},${a})`;
    rCtx.fillRect(x, y, len, 1);
    if (x + len > size) {
      rCtx.fillRect(x - size, y, len, 1);
    }

    bCtx.fillStyle = `rgba(${vB},${vB},${vB},${a * 1.15})`;
    bCtx.fillRect(x, y, len, 1);
    if (x + len > size) {
      bCtx.fillRect(x - size, y, len, 1);
    }
  }

  const metalRoughness = configureTexture(new THREE.CanvasTexture(rCanvas), maxAniso, useMipmaps, false);
  metalRoughness.wrapS = THREE.RepeatWrapping;
  metalRoughness.wrapT = THREE.RepeatWrapping;
  metalRoughness.repeat.set(2, 2);

  const metalBump = configureTexture(new THREE.CanvasTexture(bCanvas), maxAniso, useMipmaps, false);
  metalBump.wrapS = THREE.RepeatWrapping;
  metalBump.wrapT = THREE.RepeatWrapping;
  metalBump.repeat.set(2, 2);

  return { metalRoughness, metalBump };
}

/**
 * Cotton rag paper micro-fiber roughness map (linear space) to break up grazing flatness.
 */
function createPaperRoughnessTexture(maxAniso: number, size: number, useMipmaps: boolean): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const rng = mulberry32(9917);

  ctx.fillStyle = '#DCDCDC';
  ctx.fillRect(0, 0, size, size);

  const fiberCount = size <= 256 ? 1800 : 4200;
  for (let i = 0; i < fiberCount; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const v = Math.round(196 + rng() * 52);
    ctx.fillStyle = `rgba(${v},${v},${v},0.22)`;
    ctx.fillRect(x, y, 2 + rng() * 5, 1.5);
  }
  const tex = configureTexture(new THREE.CanvasTexture(c), maxAniso, useMipmaps, false);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/**
 * Matte dark limewash plaster backdrop wall texture so the background feels like a
 * real architectural design studio instead of an empty black void.
 */
function createStudioWallTexture(maxAniso: number, width: number): THREE.CanvasTexture {
  const w = width;
  const h = Math.round(width * 0.5);
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  const rng = mulberry32(5521);

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, '#100E0C');
  grad.addColorStop(0.55, '#191511');
  grad.addColorStop(1, '#120F0C');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Subtle limewash brush mottling
  const mottles = w <= 512 ? 220 : 480;
  for (let i = 0; i < mottles; i++) {
    const x = rng() * w;
    const y = rng() * h;
    const rx = 40 + rng() * 140;
    const ry = 25 + rng() * 85;
    const g = ctx.createRadialGradient(x, y, 2, x, y, rx);
    const warm = rng() > 0.45;
    g.addColorStop(0, warm ? 'rgba(62, 50, 38, 0.045)' : 'rgba(8, 7, 6, 0.06)');
    g.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, (rng() - 0.5) * 0.6, 0, Math.PI * 2);
    ctx.fill();
  }

  // Soft natural warm window light cast faintly across left-center plaster wall
  const sunCast = ctx.createRadialGradient(w * 0.62, h * 0.36, 20, w * 0.62, h * 0.36, w * 0.44);
  sunCast.addColorStop(0, 'rgba(204, 174, 134, 0.09)');
  sunCast.addColorStop(0.55, 'rgba(130, 102, 70, 0.03)');
  sunCast.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = sunCast;
  ctx.fillRect(0, 0, w, h);

  // Wall gradient never needs mipmaps
  return configureTexture(new THREE.CanvasTexture(c), maxAniso, false, true);
}

// Exact normalized coordinates matching /assets/aistudio/image_b4f807d2.png (700x700 floral A-Z sheet)
export const SHEET_GLYPH_GRID: Array<{ char: string; cx: number; cy: number; size: number }> = [
  // Row 1: A B C D E F
  { char: 'A', cx: 0.105, cy: 0.25, size: 0.155 },
  { char: 'B', cx: 0.268, cy: 0.25, size: 0.155 },
  { char: 'C', cx: 0.432, cy: 0.25, size: 0.155 },
  { char: 'D', cx: 0.596, cy: 0.25, size: 0.155 },
  { char: 'E', cx: 0.755, cy: 0.25, size: 0.155 },
  { char: 'F', cx: 0.905, cy: 0.25, size: 0.155 },
  // Row 2: G H I J K L M
  { char: 'G', cx: 0.105, cy: 0.422, size: 0.155 },
  { char: 'H', cx: 0.258, cy: 0.422, size: 0.155 },
  { char: 'I', cx: 0.368, cy: 0.422, size: 0.145 },
  { char: 'J', cx: 0.462, cy: 0.422, size: 0.145 },
  { char: 'K', cx: 0.588, cy: 0.422, size: 0.155 },
  { char: 'L', cx: 0.735, cy: 0.422, size: 0.155 },
  { char: 'M', cx: 0.892, cy: 0.422, size: 0.155 },
  // Row 3: N O P Q R S T
  { char: 'N', cx: 0.098, cy: 0.59, size: 0.155 },
  { char: 'O', cx: 0.232, cy: 0.59, size: 0.155 },
  { char: 'P', cx: 0.378, cy: 0.59, size: 0.155 },
  { char: 'Q', cx: 0.514, cy: 0.59, size: 0.155 },
  { char: 'R', cx: 0.654, cy: 0.59, size: 0.155 },
  { char: 'S', cx: 0.785, cy: 0.59, size: 0.155 },
  { char: 'T', cx: 0.905, cy: 0.59, size: 0.155 },
  // Row 4: U V W X Y Z
  { char: 'U', cx: 0.102, cy: 0.755, size: 0.155 },
  { char: 'V', cx: 0.265, cy: 0.755, size: 0.155 },
  { char: 'W', cx: 0.442, cy: 0.755, size: 0.16 },
  { char: 'X', cx: 0.618, cy: 0.755, size: 0.155 },
  { char: 'Y', cx: 0.782, cy: 0.755, size: 0.155 },
  { char: 'Z', cx: 0.915, cy: 0.755, size: 0.155 },
];

export function getSheetGlyphNormalizedRect(char: string): { cx: number; cy: number; size: number } {
  const found = SHEET_GLYPH_GRID.find((g) => g.char === char) ?? SHEET_GLYPH_GRID[0];
  return { cx: found.cx, cy: found.cy, size: found.size };
}

function createHandwrittenSheetCanvas(onLoaded?: () => void): HTMLCanvasElement {
  const w = 960;
  const h = 1280;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const rng = mulberry32(4207);

  const paintBase = () => {
    // Warm matte cotton rag linen parchment base (soft & readable, zero blinding white)
    const bg = ctx.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, '#EBE0CE');
    bg.addColorStop(0.55, '#E2D4BC');
    bg.addColorStop(1, '#D5C3A5');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Subtle woven cotton fibers + tiny organic paper pulp flecks
    ctx.save();
    ctx.strokeStyle = 'rgba(116, 92, 62, 0.045)';
    ctx.lineWidth = 1;
    for (let y = 0; y < h; y += 5) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
    for (let x = 0; x < w; x += 6) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let i = 0; i < 550; i++) {
      ctx.fillStyle = `rgba(92, 68, 42, ${0.04 + rng() * 0.08})`;
      ctx.fillRect(rng() * w, rng() * h, 1.5 + rng() * 2.4, 1.2);
    }
    ctx.restore();

    // Clean architectural specimen border
    ctx.strokeStyle = 'rgba(102, 76, 48, 0.24)';
    ctx.lineWidth = 1.8;
    ctx.strokeRect(42, 42, w - 84, h - 84);

    ctx.fillStyle = '#382A1D';
    ctx.font = 'italic 44px "Cormorant Garamond", Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('PenForge — Floral Specimen Sheet', w / 2, 128);

    ctx.fillStyle = 'rgba(78, 58, 38, 0.72)';
    ctx.font = '500 16px "DM Sans", sans-serif';
    ctx.fillText('UPPERCASE A – Z  ·  INK SCAN STUDY', w / 2, 168);

    ctx.fillStyle = 'rgba(78, 58, 38, 0.62)';
    ctx.font = 'italic 26px "Cormorant Garamond", Georgia, serif';
    ctx.textAlign = 'right';
    ctx.fillText('cotton rag linen · espresso ink', w - 68, h - 78);
  };

  paintBase();

  // Load and composite the exact attached floral A–Z artwork onto warm matte linen paper
  const floralImg = new Image();
  floralImg.crossOrigin = 'anonymous';
  floralImg.onload = () => {
    paintBase();
    const sheetSize = 860;
    const dx = (w - sheetSize) / 2;
    const dy = 212;
    ctx.save();
    // Multiply keeps the crisp black botanical linework while turning white paper into natural linen
    ctx.globalCompositeOperation = 'multiply';
    ctx.drawImage(floralImg, dx, dy, sheetSize, sheetSize);
    ctx.restore();
    onLoaded?.();
  };
  floralImg.src = '/assets/aistudio/image_b4f807d2.png';

  return canvas;
}

/**
 * High-resolution 768×1600 photorealistic natural goose/swan quill feather vane
 * featuring asymmetric trailing/leading edges, dense layered barbules, natural V-splits,
 * wispy downy base plumes, taupe-brown mottled tip shading, and matching bump map.
 */
function createRealisticFeatherTextures(maxAniso: number, width: number, useMipmaps: boolean) {
  const w = width;
  const h = Math.round(width * 2);
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = w;
  colorCanvas.height = h;
  const cCtx = colorCanvas.getContext('2d')!;

  const alphaCanvas = document.createElement('canvas');
  alphaCanvas.width = w;
  alphaCanvas.height = h;
  const aCtx = alphaCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = w;
  bumpCanvas.height = h;
  const bCtx = bumpCanvas.getContext('2d')!;

  cCtx.clearRect(0, 0, w, h);
  aCtx.fillStyle = '#000000';
  aCtx.fillRect(0, 0, w, h);
  bCtx.fillStyle = '#404040';
  bCtx.fillRect(0, 0, w, h);

  const cx = w * 0.47; // Slight natural offset so trailing vane is wider than leading vane
  const rng = mulberry32(2026);

  // Define authentic natural feather notch/split zones
  const leftSplits = [
    { pos: 0.24, width: 0.016, depth: 0.42 },
    { pos: 0.46, width: 0.013, depth: 0.34 },
    { pos: 0.69, width: 0.018, depth: 0.5 },
  ];
  const rightSplits = [
    { pos: 0.19, width: 0.014, depth: 0.36 },
    { pos: 0.38, width: 0.017, depth: 0.48 },
    { pos: 0.58, width: 0.014, depth: 0.32 },
    { pos: 0.77, width: 0.015, depth: 0.38 },
  ];

  const getSplitGap = (t: number, splits: typeof leftSplits) => {
    for (const s of splits) {
      const dist = Math.abs(t - s.pos);
      if (dist < s.width) {
        return Math.cos((dist / s.width) * (Math.PI / 2)) * s.depth;
      }
    }
    return 0;
  };

  // Layer 1: Dense downy fluffy plumulaceous barbs near bottom base of feather (t > 0.78)
  for (let y = h * 0.72; y < h - 85; y += 2.6) {
    const t = y / h;
    const baseEnv = Math.sin(((t - 0.72) / 0.28) * Math.PI);
    const span = (120 + baseEnv * 115) * (0.75 + rng() * 0.35);
    [-1, 1].forEach((dir) => {
      const ctrlX = cx + dir * span * 0.55;
      const ctrlY = y + (rng() - 0.5) * 44;
      const endX = cx + dir * span;
      const endY = y + 26 + (rng() - 0.5) * 34;

      const shade = 228 + Math.round((rng() - 0.5) * 20);
      cCtx.strokeStyle = `rgba(${shade}, ${shade - 8}, ${shade - 22}, ${0.42 + rng() * 0.35})`;
      cCtx.lineWidth = 1.6 + rng() * 2.2;
      cCtx.beginPath();
      cCtx.moveTo(cx, y);
      cCtx.quadraticCurveTo(ctrlX, ctrlY, endX, endY);
      cCtx.stroke();

      aCtx.strokeStyle = `rgba(255,255,255,${0.55 + rng() * 0.35})`;
      aCtx.lineWidth = 1.8 + rng() * 1.8;
      aCtx.beginPath();
      aCtx.moveTo(cx, y);
      aCtx.quadraticCurveTo(ctrlX, ctrlY, endX, endY);
      aCtx.stroke();
    });
  }

  // Layer 2: Primary interlocking pennaceous feather barbs (hundreds of individual strands)
  for (let y = 34; y < h - 190; y += 2.2) {
    const t = y / h; // 0 = feather tip, 1 = bottom near barrel
    const mainCurve = Math.sin(Math.pow(Math.max(0, Math.min(1, t / 0.89)), 0.74) * Math.PI);
    const microRipple = (rng() - 0.5) * 14;

    // Asymmetric silhouette: narrower stiff leading edge (left), broader graceful trailing edge (right)
    const leftGap = getSplitGap(t, leftSplits);
    const rightGap = getSplitGap(t, rightSplits);

    const leftSpan = Math.max(8, mainCurve * (w * 0.31) * (1 - leftGap) + microRipple * 0.4);
    const rightSpan = Math.max(10, mainCurve * (w * 0.43) * (1 - rightGap) + microRipple * 0.5);

    // Sculptural matte obsidian-charcoal palette matching the exact PenForge app icon quill
    const tipFade = Math.max(0, 1 - t * 1.9);
    const sheenWave = Math.exp(-Math.pow((t - 0.38) / 0.22, 2)) * 18;
    const jitter = (rng() - 0.5) * 14;

    const r = Math.max(18, Math.min(84, Math.round(44 - tipFade * 14 + sheenWave + jitter)));
    const g = Math.max(16, Math.min(78, Math.round(40 - tipFade * 12 + sheenWave * 0.9 + jitter * 0.9)));
    const b = Math.max(14, Math.min(72, Math.round(36 - tipFade * 10 + sheenWave * 0.8 + jitter * 0.8)));

    const droop = 22 + (1 - t) * 48; // Tip barbs angle steeply upward, lower barbs flare outward
    const alphaStr = 0.9 + rng() * 0.1;
    const lw = 2.0 + rng() * 1.5;

    // Left (leading) vane barb
    const lCtrlX = cx - leftSpan * 0.54;
    const lCtrlY = y - droop * 0.35;
    const lEndX = cx - leftSpan;
    const lEndY = y - droop + (rng() - 0.5) * 6;

    // Slight dark edge contour on leading barb tips for tactile depth
    const edgeGradL = cCtx.createLinearGradient(cx, y, lEndX, lEndY);
    edgeGradL.addColorStop(0, `rgba(${Math.min(250, r + 14)},${Math.min(244, g + 12)},${Math.min(232, b + 8)},${alphaStr})`);
    edgeGradL.addColorStop(0.75, `rgba(${r},${g},${b},${alphaStr})`);
    edgeGradL.addColorStop(1, `rgba(${Math.max(30, r - 38)},${Math.max(24, g - 34)},${Math.max(18, b - 28)},${alphaStr * 0.92})`);

    cCtx.strokeStyle = edgeGradL;
    cCtx.lineWidth = lw;
    cCtx.beginPath();
    cCtx.moveTo(cx - 2, y + 6);
    cCtx.quadraticCurveTo(lCtrlX, lCtrlY, lEndX, lEndY);
    cCtx.stroke();

    aCtx.strokeStyle = '#ffffff';
    aCtx.lineWidth = lw + 0.3;
    aCtx.beginPath();
    aCtx.moveTo(cx - 2, y + 6);
    aCtx.quadraticCurveTo(lCtrlX, lCtrlY, lEndX, lEndY);
    aCtx.stroke();

    // Right (trailing) vane barb
    const rCtrlX = cx + rightSpan * 0.52;
    const rCtrlY = y - droop * 0.3;
    const rEndX = cx + rightSpan;
    const rEndY = y - droop * 0.92 + (rng() - 0.5) * 8;

    const edgeGradR = cCtx.createLinearGradient(cx, y, rEndX, rEndY);
    edgeGradR.addColorStop(0, `rgba(${Math.min(250, r + 12)},${Math.min(244, g + 10)},${Math.min(232, b + 8)},${alphaStr})`);
    edgeGradR.addColorStop(0.72, `rgba(${r},${g},${b},${alphaStr})`);
    edgeGradR.addColorStop(1, `rgba(${Math.max(28, r - 42)},${Math.max(22, g - 38)},${Math.max(16, b - 32)},${alphaStr * 0.88})`);

    cCtx.strokeStyle = edgeGradR;
    cCtx.lineWidth = lw;
    cCtx.beginPath();
    cCtx.moveTo(cx + 2, y + 6);
    cCtx.quadraticCurveTo(rCtrlX, rCtrlY, rEndX, rEndY);
    cCtx.stroke();

    aCtx.strokeStyle = '#ffffff';
    aCtx.lineWidth = lw + 0.3;
    aCtx.beginPath();
    aCtx.moveTo(cx + 2, y + 6);
    aCtx.quadraticCurveTo(rCtrlX, rCtrlY, rEndX, rEndY);
    aCtx.stroke();

    // Matching micro-ridge bump height so side key light catches real feather texture
    const bumpVal = 115 + Math.round((rng() - 0.5) * 70);
    bCtx.strokeStyle = `rgb(${bumpVal},${bumpVal},${bumpVal})`;
    bCtx.lineWidth = lw * 0.85;
    bCtx.beginPath();
    bCtx.moveTo(cx - 2, y + 6);
    bCtx.quadraticCurveTo(lCtrlX, lCtrlY, lEndX, lEndY);
    bCtx.moveTo(cx + 2, y + 6);
    bCtx.quadraticCurveTo(rCtrlX, rCtrlY, rEndX, rEndY);
    bCtx.stroke();
  }

  // Layer 3: Sculpted matte charcoal central rachis matching the exact app icon quill
  const shaftGrad = cCtx.createLinearGradient(0, 26, 0, h);
  shaftGrad.addColorStop(0, '#141210');
  shaftGrad.addColorStop(0.35, '#2E2A25');
  shaftGrad.addColorStop(0.75, '#4A433B');
  shaftGrad.addColorStop(1, '#1E1A16');
  cCtx.strokeStyle = shaftGrad;
  cCtx.lineWidth = 10;
  cCtx.lineCap = 'round';
  cCtx.beginPath();
  cCtx.moveTo(cx, 28);
  cCtx.lineTo(cx, h - 10);
  cCtx.stroke();

  aCtx.strokeStyle = '#ffffff';
  aCtx.lineWidth = 12;
  aCtx.beginPath();
  aCtx.moveTo(cx, 28);
  aCtx.lineTo(cx, h - 10);
  aCtx.stroke();

  const featherMap = configureTexture(new THREE.CanvasTexture(colorCanvas), maxAniso, useMipmaps, true);
  const featherAlpha = configureTexture(new THREE.CanvasTexture(alphaCanvas), maxAniso, useMipmaps, false);
  const featherBump = configureTexture(new THREE.CanvasTexture(bumpCanvas), maxAniso, useMipmaps, false);

  return { featherMap, featherAlpha, featherBump };
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(size / 2, size / 2, 12, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(0, 0, 0, 0.82)');
  g.addColorStop(0.5, 'rgba(0, 0, 0, 0.34)');
  g.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.generateMipmaps = false;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  return tex;
}

function createAppIconTexture(
  maxAniso: number,
  size: number,
  useMipmaps: boolean,
  onLoaded?: () => void,
): THREE.CanvasTexture {
  const s = size;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;

  // Matte obsidian espresso base fallback while the exact icon PNG loads
  ctx.fillStyle = '#181512';
  ctx.fillRect(0, 0, s, s);
  ctx.fillStyle = '#E8D8BE';
  ctx.beginPath();
  ctx.roundRect(78, 78, s - 156, s - 156, 62);
  ctx.fill();

  const tex = configureTexture(new THREE.CanvasTexture(c), maxAniso, useMipmaps, true);

  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    // Crop tightly inside the rounded black squircle frame of the attached PNG
    // so the outer pixelated beige border and corner star are cleanly excluded.
    const sx = img.naturalWidth * 0.132;
    const sy = img.naturalHeight * 0.108;
    const sw = img.naturalWidth * 0.735;
    const sh = img.naturalHeight * 0.785;
    ctx.clearRect(0, 0, s, s);
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, s, s);
    tex.needsUpdate = true;
    onLoaded?.();
  };
  img.src = '/assets/aistudio/step_1_media_0_28744bb3.png';

  return tex;
}

export function createProceduralAssets(
  renderer: THREE.WebGLRenderer,
  profile: PerformanceProfile,
  onAssetLoaded?: () => void,
): ProceduralTexturePack {
  const maxAniso = Math.min(renderer.capabilities.getMaxAnisotropy(), profile.anisotropyCap);
  const texSize = profile.maxTextureSize; // 512 on mobile/low, 1024 on desktop
  const smallSize = texSize <= 512 ? 256 : 512;
  const useMipmaps = profile.useStaticMipmaps;

  const { walnutMap, walnutRoughness, walnutBump } = createWalnutTextures(maxAniso, texSize, useMipmaps);
  const { leatherMap, leatherRoughness, leatherBump } = createLeatherTextures(maxAniso, texSize, useMipmaps);
  const { metalRoughness, metalBump } = createBrushedMetalTextures(maxAniso, smallSize, useMipmaps);
  const paperRoughness = createPaperRoughnessTexture(maxAniso, smallSize, useMipmaps);
  const wallMap = createStudioWallTexture(maxAniso, texSize);
  let sheetMap!: THREE.CanvasTexture;
  const sheetCanvas = createHandwrittenSheetCanvas(() => {
    if (sheetMap) sheetMap.needsUpdate = true;
    onAssetLoaded?.();
  });
  sheetMap = configureTexture(new THREE.CanvasTexture(sheetCanvas), maxAniso, useMipmaps, true);

  const { featherMap, featherAlpha, featherBump } = createRealisticFeatherTextures(
    maxAniso,
    texSize <= 512 ? 384 : 512,
    useMipmaps,
  );
  const contactShadowMap = createContactShadowTexture();
  const appIconMap = createAppIconTexture(maxAniso, smallSize, useMipmaps, onAssetLoaded);

  return {
    walnutMap,
    walnutRoughness,
    walnutBump,
    leatherMap,
    leatherRoughness,
    leatherBump,
    metalRoughness,
    metalBump,
    paperRoughness,
    wallMap,
    sheetCanvas,
    sheetMap,
    featherMap,
    featherAlpha,
    featherBump,
    contactShadowMap,
    appIconMap,
    dispose: () => {
      walnutMap.dispose();
      walnutRoughness.dispose();
      walnutBump.dispose();
      leatherMap.dispose();
      leatherRoughness.dispose();
      leatherBump.dispose();
      metalRoughness.dispose();
      metalBump.dispose();
      paperRoughness.dispose();
      wallMap.dispose();
      sheetMap.dispose();
      featherMap.dispose();
      featherAlpha.dispose();
      featherBump.dispose();
      contactShadowMap.dispose();
      appIconMap.dispose();
    },
  };
}
