import * as THREE from 'three';
import { getSheetGlyphNormalizedRect } from './proceduralAssets';
import { ATTACHED_ASSETS } from './scenes';

const PHONE_W = 540;
const PHONE_H = 1144;
const TAB_W = 1080;
const TAB_H = 720;

const OBSIDIAN = '#0D0C0A';
const ESPRESSO = '#171410';
const CARD_BG = '#1F1B15';
const PARCHMENT = '#EFE2CC';
const WOOD = '#E8D8BE';
const BRONZE = '#CBB28A';

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - clamp01(t), 3);
}

function easeInOutCubic(t: number): number {
  const x = clamp01(t);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

function easeInOutQuart(t: number): number {
  const x = clamp01(t);
  return x < 0.5 ? 8 * x * x * x * x : 1 - Math.pow(-2 * x + 2, 4) / 2;
}

function drawFourPointSparkle(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  alpha: number,
  color = '#F5DFB0',
): void {
  if (alpha <= 0.02 || r <= 0.4) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, -r);
  ctx.quadraticCurveTo(r * 0.2, -r * 0.2, r, 0);
  ctx.quadraticCurveTo(r * 0.2, r * 0.2, 0, r);
  ctx.quadraticCurveTo(-r * 0.2, r * 0.2, -r, 0);
  ctx.quadraticCurveTo(-r * 0.2, -r * 0.2, 0, -r);
  ctx.fill();
  ctx.restore();
}

function drawImageCover(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement | undefined,
  x: number,
  y: number,
  w: number,
  h: number,
  scrollOffset = 0,
  cropTopRatio = 0.04,
): boolean {
  if (!img || !img.complete || img.naturalWidth === 0) return false;
  const srcRatio = img.naturalWidth / img.naturalHeight;
  const dstRatio = w / h;
  let sx = 0;
  let sy = img.naturalHeight * cropTopRatio;
  let sw = img.naturalWidth;
  let sh = img.naturalHeight * (1 - cropTopRatio - 0.06);

  if (srcRatio > dstRatio) {
    sw = sh * dstRatio;
    sx = (img.naturalWidth - sw) / 2;
  } else {
    const visibleH = sw / dstRatio;
    const maxShift = Math.max(0, sh - visibleH);
    sy += maxShift * clamp01(scrollOffset);
    sh = Math.min(sh, visibleH);
  }
  ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
  return true;
}

function drawRoundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function drawAppBackgroundPattern(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  ctx.fillStyle = OBSIDIAN;
  ctx.fillRect(0, 0, w, h);
  const g = ctx.createRadialGradient(w * 0.2, h * 0.14, 10, w * 0.5, h * 0.5, Math.max(w, h) * 0.85);
  g.addColorStop(0, 'rgba(203, 178, 138, 0.09)');
  g.addColorStop(0.5, 'rgba(40, 32, 24, 0.08)');
  g.addColorStop(1, 'rgba(8, 7, 5, 0.65)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);

  // Delicate flowing wave ribbons echoing real PenForge dark wallpaper
  ctx.save();
  ctx.strokeStyle = 'rgba(203, 178, 138, 0.08)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    const y0 = h * (0.1 + i * 0.25);
    ctx.moveTo(-20, y0);
    ctx.bezierCurveTo(w * 0.35, y0 - 70, w * 0.65, y0 + 80, w + 20, y0 - 20);
    ctx.stroke();
  }
  ctx.restore();
}

function drawOledEdgeVignette(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  const edge = ctx.createRadialGradient(
    w * 0.5,
    h * 0.48,
    Math.min(w, h) * 0.28,
    w * 0.5,
    h * 0.5,
    Math.max(w, h) * 0.72,
  );
  edge.addColorStop(0, 'rgba(0, 0, 0, 0)');
  edge.addColorStop(1, 'rgba(3, 2, 2, 0.42)');
  ctx.fillStyle = edge;
  ctx.fillRect(0, 0, w, h);
}

function drawPhoneStatusBar(ctx: CanvasRenderingContext2D, alpha: number): void {
  if (alpha <= 0.02) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = 'rgba(239, 226, 204, 0.76)';
  ctx.font = '600 17px "DM Sans", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('9:41', 36, 30);

  // Minimalist signal bars
  for (let i = 0; i < 4; i++) {
    const bh = 5 + i * 3;
    ctx.fillRect(PHONE_W - 102 + i * 6, 36 - bh, 3.8, bh);
  }
  // Minimalist battery outline + fill
  ctx.strokeStyle = 'rgba(239, 226, 204, 0.68)';
  ctx.lineWidth = 1.6;
  drawRoundRect(ctx, PHONE_W - 66, 23, 28, 13, 3.5);
  ctx.stroke();
  ctx.fillRect(PHONE_W - 63, 26, 18, 7);
  ctx.fillRect(PHONE_W - 36, 27, 2.5, 5);
  ctx.restore();
}

function drawPhoneGestureBar(ctx: CanvasRenderingContext2D, alpha: number): void {
  if (alpha <= 0.02) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = 'rgba(239, 226, 204, 0.34)';
  drawRoundRect(ctx, (PHONE_W - 144) / 2, PHONE_H - 18, 144, 5, 2.5);
  ctx.fill();
  ctx.restore();
}

function drawBottomNavPill(ctx: CanvasRenderingContext2D, activeTab: 'fonts' | 'draw' | 'sheet' | 'proof'): void {
  const pw = 360;
  const ph = 70;
  const px = (PHONE_W - pw) / 2;
  const py = PHONE_H - 96;
  ctx.save();
  drawRoundRect(ctx, px, py, pw, ph, 35);
  ctx.fillStyle = 'rgba(23, 20, 16, 0.96)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(203, 178, 138, 0.35)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  const items: Array<{ id: typeof activeTab; label: string; x: number; w: number }> = [
    { id: 'fonts', label: 'Fonts', x: px + 14, w: 96 },
    { id: 'draw', label: 'Draw', x: px + 114, w: 72 },
    { id: 'sheet', label: 'Sheet', x: px + 190, w: 76 },
    { id: 'proof', label: 'Proof', x: px + 268, w: 80 },
  ];

  items.forEach((item) => {
    const active = item.id === activeTab;
    if (active) {
      drawRoundRect(ctx, item.x, py + 9, item.w, ph - 18, 26);
      ctx.fillStyle = PARCHMENT;
      ctx.fill();
    }
    ctx.fillStyle = active ? OBSIDIAN : 'rgba(239, 226, 204, 0.68)';
    ctx.font = '600 18px "DM Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(item.label, item.x + item.w / 2, py + ph / 2);
  });
  ctx.restore();
}

export class PenForgeScreenRenderer {
  public phoneCanvas: HTMLCanvasElement;
  public tabletCanvas: HTMLCanvasElement;
  public phoneTexture: THREE.CanvasTexture;
  public tabletTexture: THREE.CanvasTexture;

  private pCtx: CanvasRenderingContext2D;
  private tCtx: CanvasRenderingContext2D;
  private images = new Map<string, HTMLImageElement>();
  private sheetCanvas: HTMLCanvasElement;
  private wordmarkCanvas: HTMLCanvasElement;
  private wordmarkCtx: CanvasRenderingContext2D;
  private wordmarkReady = false;
  private inkwellSprite: HTMLCanvasElement | null = null;
  private dipQuillSprite: HTMLCanvasElement | null = null;
  private writeQuillSprite: HTMLCanvasElement | null = null;
  private lastT = -1;
  private lastUploadMs = 0;
  private minUpdateMs: number;
  private onAssetReady?: () => void;
  private needsRedraw = true;

  constructor(
    sheetCanvas: HTMLCanvasElement,
    maxAniso: number,
    minUpdateMs = 16,
    onAssetReady?: () => void,
  ) {
    this.sheetCanvas = sheetCanvas;
    this.minUpdateMs = minUpdateMs;
    this.onAssetReady = onAssetReady;

    this.phoneCanvas = document.createElement('canvas');
    this.phoneCanvas.width = PHONE_W;
    this.phoneCanvas.height = PHONE_H;
    this.pCtx = this.phoneCanvas.getContext('2d')!;

    this.tabletCanvas = document.createElement('canvas');
    this.tabletCanvas.width = TAB_W;
    this.tabletCanvas.height = TAB_H;
    this.tCtx = this.tabletCanvas.getContext('2d')!;

    // Offscreen scratch buffer for feathered wet-ink splash wordmark reveal
    this.wordmarkCanvas = document.createElement('canvas');
    this.wordmarkCanvas.width = PHONE_W;
    this.wordmarkCanvas.height = 220;
    this.wordmarkCtx = this.wordmarkCanvas.getContext('2d')!;

    // Dynamic 2D screen textures skip mipmap regeneration on every upload (major mobile GPU win)
    this.phoneTexture = new THREE.CanvasTexture(this.phoneCanvas);
    this.phoneTexture.colorSpace = THREE.SRGBColorSpace;
    this.phoneTexture.anisotropy = maxAniso;
    this.phoneTexture.generateMipmaps = false;
    this.phoneTexture.minFilter = THREE.LinearFilter;
    this.phoneTexture.magFilter = THREE.LinearFilter;

    this.tabletTexture = new THREE.CanvasTexture(this.tabletCanvas);
    this.tabletTexture.colorSpace = THREE.SRGBColorSpace;
    this.tabletTexture.anisotropy = maxAniso;
    this.tabletTexture.generateMipmaps = false;
    this.tabletTexture.minFilter = THREE.LinearFilter;
    this.tabletTexture.magFilter = THREE.LinearFilter;

    this.preloadAssets();

    if (typeof document !== 'undefined' && document.fonts) {
      document.fonts.ready.then(() => {
        this.wordmarkReady = false;
        this.needsRedraw = true;
        this.onAssetReady?.();
      });
    }
  }

  private preloadAssets(): void {
    const entries: Array<[string, string]> = [
      ['brushPaint', ATTACHED_ASSETS.brushPaint],
      ['brushPens', ATTACHED_ASSETS.brushPens],
      ['brushChains', ATTACHED_ASSETS.brushChains],
      ['brushLines', ATTACHED_ASSETS.brushLines],
      ['brushFx', ATTACHED_ASSETS.brushFx],
      ['proofStickers', ATTACHED_ASSETS.proofStickers],
      ['chatStyles', ATTACHED_ASSETS.chatStyles],
      ['kaomojiPacks', ATTACHED_ASSETS.kaomojiPacks],
      ['letterUpload', ATTACHED_ASSETS.letterUpload],
      ['floralSheet', ATTACHED_ASSETS.floralSheet],
      ['splashDip', ATTACHED_ASSETS.splashDip],
      ['splashWrite', ATTACHED_ASSETS.splashWrite],
      ['appIcon', ATTACHED_ASSETS.appIcon],
    ];
    entries.forEach(([key, src]) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.decoding = 'async';
      img.onload = () => {
        if (key === 'splashDip') {
          this.buildDipSprites(img);
        } else if (key === 'splashWrite') {
          this.buildWriteSprite(img);
        }
        this.needsRedraw = true;
        this.onAssetReady?.();
      };
      img.src = src;
      this.images.set(key, img);
    });
  }

  private buildFeatheredSprite(
    img: HTMLImageElement,
    sxRatio: number,
    syRatio: number,
    swRatio: number,
    shRatio: number,
    outW: number,
    outH: number,
    maskCenterX = 0.5,
    maskCenterY = 0.5,
    maskRx = 0.5,
    maskRy = 0.5,
  ): HTMLCanvasElement {
    const c = document.createElement('canvas');
    c.width = outW;
    c.height = outH;
    const ctx = c.getContext('2d')!;

    const sx = img.naturalWidth * sxRatio;
    const sy = img.naturalHeight * syRatio;
    const sw = img.naturalWidth * swRatio;
    const sh = img.naturalHeight * shRatio;
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, outW, outH);

    // Soft elliptical radial alpha mask so edges dissolve seamlessly into #1D1711 espresso bg
    ctx.save();
    ctx.globalCompositeOperation = 'destination-in';
    ctx.translate(outW * maskCenterX, outH * maskCenterY);
    ctx.scale(outW * maskRx, outH * maskRy);
    const g = ctx.createRadialGradient(0, 0, 0.52, 0, 0, 1.0);
    g.addColorStop(0, 'rgba(0,0,0,1)');
    g.addColorStop(0.75, 'rgba(0,0,0,0.88)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, 1.0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return c;
  }

  private buildDipSprites(img: HTMLImageElement): void {
    // Inkwell resting lower-left in Screenshot_20261228_104244_PenForge_7c88e61d.jpg
    this.inkwellSprite = this.buildFeatheredSprite(
      img,
      0.085,
      0.618,
      0.295,
      0.16,
      260,
      320,
      0.5,
      0.52,
      0.48,
      0.48,
    );
    // Feather quill poised above inkwell in the same screenshot
    this.dipQuillSprite = this.buildFeatheredSprite(
      img,
      0.195,
      0.382,
      0.315,
      0.252,
      280,
      460,
      0.5,
      0.5,
      0.48,
      0.5,
    );
  }

  private buildWriteSprite(img: HTMLImageElement): void {
    // Brightly lit writing feather quill from Screenshot_20261228_104315_PenForge_74625748.jpg
    // Nib tip sits cleanly at the lower-left edge of this crop (~0.07, 0.92)
    this.writeQuillSprite = this.buildFeatheredSprite(
      img,
      0.655,
      0.242,
      0.345,
      0.218,
      320,
      450,
      0.52,
      0.48,
      0.52,
      0.52,
    );
  }

  public update(t: number, nowMs = performance.now()): void {
    // Skip redundant 2D->GPU canvas uploads when timeline hasn't meaningfully moved or throttled on mobile
    if (!this.needsRedraw) {
      if (Math.abs(t - this.lastT) < 0.0012) return;
      if (nowMs - this.lastUploadMs < this.minUpdateMs) return;
    }
    this.lastT = t;
    this.lastUploadMs = nowMs;
    this.needsRedraw = false;

    // Route exact screen animation state for both devices across the 72s 8-scene timeline
    if (t < 8) {
      this.renderPhoneDormant(t);
      this.renderTabletIdle(t);
    } else if (t < 17) {
      this.renderPhoneSplash(t - 8);
      this.renderTabletIdle(t);
    } else if (t < 25.5) {
      this.renderPhoneLibrary(t - 17);
      this.renderTabletBrushLibrary(0);
    } else if (t < 36.5) {
      this.renderPhoneBrushStudio(t - 25.5);
      this.renderTabletBrushLibrary(t - 25.5);
    } else if (t < 45.5) {
      this.renderPhoneLetterUpload(t - 36.5);
      this.renderTabletBrushLibrary(t - 25.5);
    } else if (t < 54.5) {
      this.renderPhoneChatStyles(t - 45.5);
      this.renderTabletNotebookProof(t - 45.5);
    } else if (t < 63.5) {
      this.renderPhoneIconsAndKaomoji(t - 54.5);
      this.renderTabletStickerMaker(t - 54.5);
    } else {
      this.renderPhoneExportClosing(t - 63.5);
      this.renderTabletExportClosing(t - 63.5);
    }

    drawOledEdgeVignette(this.pCtx, PHONE_W, PHONE_H);
    drawOledEdgeVignette(this.tCtx, TAB_W, TAB_H);

    this.phoneTexture.needsUpdate = true;
    this.tabletTexture.needsUpdate = true;
  }

  // ── SCENE 1: Quiet Waking Obsidian Display ───────────────────────────────────
  private renderPhoneDormant(t: number): void {
    const ctx = this.pCtx;
    drawAppBackgroundPattern(ctx, PHONE_W, PHONE_H);
    const wake = easeInOutCubic((t - 3.4) / 4.4);
    const preSplash = easeInOutCubic((t - 6.8) / 1.2);

    // Warm diagonal tungsten glint sweeping gently across dormant OLED glass
    const sweepX = -180 + (t / 8) * (PHONE_W + 380);
    const glint = ctx.createLinearGradient(sweepX - 120, 0, sweepX + 120, PHONE_H * 0.45);
    glint.addColorStop(0, 'rgba(239, 226, 204, 0)');
    glint.addColorStop(0.5, 'rgba(239, 226, 204, 0.13)');
    glint.addColorStop(1, 'rgba(239, 226, 204, 0)');
    ctx.fillStyle = glint;
    ctx.fillRect(0, 0, PHONE_W, PHONE_H);

    // Subtle awakening inkwell ambient aura pulsing softly into Scene 2 droplet
    ctx.save();
    ctx.globalAlpha = wake * 0.85;
    const rg = ctx.createRadialGradient(
      PHONE_W / 2,
      PHONE_H * 0.47,
      2,
      PHONE_W / 2,
      PHONE_H * 0.47,
      140 + preSplash * 60,
    );
    rg.addColorStop(0, `rgba(224, 198, 158, ${0.26 + preSplash * 0.22})`);
    rg.addColorStop(0.45, 'rgba(203, 178, 138, 0.12)');
    rg.addColorStop(1, 'rgba(203, 178, 138, 0)');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.arc(PHONE_W / 2, PHONE_H * 0.47, 200, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Subtle waking OLED status bar & home pill hint
    drawPhoneStatusBar(ctx, wake * 0.42);
    drawPhoneGestureBar(ctx, wake * 0.35);
  }

  private renderTabletIdle(t: number): void {
    const ctx = this.tCtx;
    drawAppBackgroundPattern(ctx, TAB_W, TAB_H);
    const g = ctx.createRadialGradient(TAB_W / 2, TAB_H / 2, 10, TAB_W / 2, TAB_H / 2, 420);
    g.addColorStop(0, `rgba(203, 178, 138, ${0.06 + Math.sin(t * 0.8) * 0.02})`);
    g.addColorStop(1, 'rgba(13, 12, 10, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, TAB_W, TAB_H);
  }

  // ── SCENE 2: PenForge Feathered Wet-Ink Splash -> Seamless Header Morph (9s) ─
  private renderWordmarkBuffer(revealP: number, showFull: boolean): void {
    if (showFull && this.wordmarkReady) return;
    const wCtx = this.wordmarkCtx;
    const bw = this.wordmarkCanvas.width;
    const bh = this.wordmarkCanvas.height;
    wCtx.clearRect(0, 0, bw, bh);

    // Draw crisp centered wordmark + graceful curled swash flourish
    wCtx.save();
    wCtx.fillStyle = PARCHMENT;
    wCtx.font = '400 108px "Lavishly Yours", "Cormorant Garamond", cursive';
    wCtx.textAlign = 'center';
    wCtx.textBaseline = 'middle';
    wCtx.shadowColor = 'rgba(203, 178, 138, 0.28)';
    wCtx.shadowBlur = 14;
    wCtx.fillText('PenForge', bw / 2, 94);
    wCtx.restore();

    // Delicate calligraphic swash underline beneath the wordmark
    wCtx.save();
    wCtx.strokeStyle = BRONZE;
    wCtx.lineWidth = 2.6;
    wCtx.lineCap = 'round';
    wCtx.beginPath();
    wCtx.moveTo(bw / 2 - 166, 138);
    wCtx.bezierCurveTo(bw / 2 - 60, 166, bw / 2 + 95, 118, bw / 2 + 168, 150);
    wCtx.bezierCurveTo(bw / 2 + 188, 160, bw / 2 + 178, 180, bw / 2 + 150, 176);
    wCtx.stroke();
    wCtx.restore();

    // Apply soft wet-ink horizontal feather mask instead of a harsh razor rectangle clip
    if (!showFull) {
      wCtx.save();
      wCtx.globalCompositeOperation = 'destination-in';
      const featherW = 78;
      const edgeX = 68 + revealP * (bw - 110 + featherW);
      const maskGrad = wCtx.createLinearGradient(edgeX - featherW, 0, edgeX, 0);
      maskGrad.addColorStop(0, 'rgba(0, 0, 0, 1)');
      maskGrad.addColorStop(0.55, 'rgba(0, 0, 0, 0.85)');
      maskGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      wCtx.fillStyle = maskGrad;
      wCtx.fillRect(0, 0, bw, bh);
      wCtx.restore();
      this.wordmarkReady = false;
    } else {
      this.wordmarkReady = true;
    }
  }

  private renderPhoneSplash(lt: number): void {
    const ctx = this.pCtx;

    // Exact warm deep espresso matte background from both user PenForge splash screenshots
    const bgGrad = ctx.createRadialGradient(
      PHONE_W * 0.25,
      PHONE_H * 0.72,
      20,
      PHONE_W * 0.5,
      PHONE_H * 0.45,
      PHONE_H * 0.85,
    );
    bgGrad.addColorStop(0, '#221B13');
    bgGrad.addColorStop(0.42, '#1B150E');
    bgGrad.addColorStop(1, '#14100A');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, PHONE_W, PHONE_H);

    // Subtle drifting warm dust bokeh motes matching both screenshots
    const motes = [
      { x: 0.14, y: 0.16, r: 2.6, a: 0.34 },
      { x: 0.42, y: 0.22, r: 3.2, a: 0.26 },
      { x: 0.81, y: 0.19, r: 2.2, a: 0.3 },
      { x: 0.24, y: 0.36, r: 3.8, a: 0.22 },
      { x: 0.58, y: 0.33, r: 2.4, a: 0.28 },
      { x: 0.88, y: 0.49, r: 3.0, a: 0.24 },
      { x: 0.64, y: 0.71, r: 3.6, a: 0.32 },
      { x: 0.32, y: 0.84, r: 2.2, a: 0.22 },
      { x: 0.76, y: 0.88, r: 2.8, a: 0.2 },
    ];
    motes.forEach((m, i) => {
      const mx = m.x * PHONE_W + Math.sin(lt * 0.7 + i * 1.9) * 8;
      const my = m.y * PHONE_H + Math.cos(lt * 0.55 + i * 1.3) * 10 - lt * 2.5;
      ctx.save();
      ctx.globalAlpha = m.a * (0.75 + 0.25 * Math.sin(lt * 1.4 + i));
      ctx.fillStyle = '#B8A080';
      ctx.beginPath();
      ctx.arc(mx, my, m.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    });

    // Morph timing: lt = 6.2 -> 8.3 glides smoothly into Home header (34, 90)
    const morph = easeInOutQuart((lt - 6.2) / 2.0);
    const fadeOutInkwell = 1 - clamp01((lt - 6.0) / 1.4);

    // Home screen rises delicately underneath as the shared-element wordmark docks
    if (morph > 0.02) {
      ctx.save();
      ctx.globalAlpha = easeOutCubic(morph);
      ctx.translate(0, (1 - easeOutCubic(morph)) * 26);
      this.drawHomeBodyContent(ctx, 0, false);
      ctx.restore();
    }

    // 1. REAL CUT-GLASS INKWELL anchored lower-left (exact position from both screenshots)
    if (fadeOutInkwell > 0.01) {
      const inkX = 48;
      const inkY = PHONE_H * 0.618;
      const inkW = 166;
      const inkH = 204;

      // Soft radial bronze halo right behind inkwell
      ctx.save();
      ctx.globalAlpha = fadeOutInkwell * 0.34;
      const ig = ctx.createRadialGradient(inkX + inkW * 0.5, inkY + inkH * 0.55, 10, inkX + inkW * 0.5, inkY + inkH * 0.55, 150);
      ig.addColorStop(0, 'rgba(182, 146, 98, 0.52)');
      ig.addColorStop(1, 'rgba(29, 23, 17, 0)');
      ctx.fillStyle = ig;
      ctx.beginPath();
      ctx.arc(inkX + inkW * 0.5, inkY + inkH * 0.55, 150, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      if (this.inkwellSprite) {
        ctx.save();
        ctx.globalAlpha = fadeOutInkwell;
        ctx.drawImage(this.inkwellSprite, inkX, inkY, inkW, inkH);
        ctx.restore();
      }
    }

    // 2. PHASE A (0 -> 1.65s): EXACT DIPPING FEATHER QUILL above inkwell (Screenshot 1: 10:42)
    if (lt < 1.85 && this.dipQuillSprite) {
      const dipIn = easeInOutCubic(clamp01(lt / 0.55));
      const liftOut = easeInOutCubic(clamp01((lt - 0.85) / 0.75));
      const dipY = Math.sin(clamp01((lt - 0.3) / 0.55) * Math.PI) * 24;
      const fadeA = (1 - clamp01((lt - 1.35) / 0.5)) * easeOutCubic(Math.min(1, lt / 0.35));

      ctx.save();
      ctx.globalAlpha = fadeA;
      const qx = 96 + liftOut * 48;
      const qy = 432 + dipY - liftOut * 65 - (1 - dipIn) * 10;
      const qw = 182;
      const qh = 298;
      ctx.translate(qx + qw * 0.25, qy + qh * 0.92);
      ctx.rotate(liftOut * 0.14);
      ctx.drawImage(this.dipQuillSprite, -qw * 0.25, -qh * 0.92, qw, qh);
      ctx.restore();

      // Tiny cream crescent glint beside feather just like Screenshot 1
      if (lt < 1.3) {
        ctx.save();
        ctx.globalAlpha = fadeA * 0.72;
        ctx.strokeStyle = '#EFE2CC';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(124, 456, 7, 0.75 * Math.PI, 1.85 * Math.PI);
        ctx.stroke();
        ctx.restore();
      }
    }

    // 3. PHASE B (1.45 -> 6.2s): "PenForge" cursive reveal + EXACT writing feather quill (Screenshot 2: 10:43)
    const writeP = easeInOutCubic((lt - 1.45) / 3.4);
    if (writeP > 0.005) {
      this.renderWordmarkBuffer(writeP, writeP >= 0.999);

      const startX = PHONE_W / 2;
      const startY = PHONE_H * 0.43;
      const targetX = 119;
      const targetY = 90;
      const drawScale = 1 + (58 / 108 - 1) * morph;
      const arcLift = Math.sin(morph * Math.PI) * -18;
      const drawX = startX + (targetX - startX) * morph;
      const drawY = startY + (targetY - startY) * morph + arcLift;

      const wordAlpha = 1 - clamp01((morph - 0.86) / 0.14);
      if (wordAlpha > 0.01) {
        ctx.save();
        ctx.globalAlpha = wordAlpha;
        ctx.translate(drawX, drawY);
        ctx.scale(drawScale, drawScale);
        ctx.drawImage(this.wordmarkCanvas, -PHONE_W / 2, -94);
        ctx.restore();
      }
      if (morph > 0.82) {
        ctx.save();
        ctx.globalAlpha = clamp01((morph - 0.82) / 0.18);
        ctx.fillStyle = PARCHMENT;
        ctx.font = '400 58px "Lavishly Yours", "Cormorant Garamond", cursive';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText('PenForge', 34, 90);
        ctx.restore();
      }

      // Sweep the real photographed cream feather quill across the cursive writing frontier
      if (lt >= 1.35 && lt <= 6.1) {
        const np = clamp01((lt - 1.45) / 3.4);
        const exitP = easeInOutCubic(clamp01((lt - 4.95) / 1.05));
        const enterP = easeOutCubic(clamp01((lt - 1.35) / 0.35));
        const tipX = 78 + np * 388 + exitP * 120;
        const tipY = startY + Math.sin(np * Math.PI * 3.0) * 14 - exitP * 38;
        const quillAlpha = enterP * (1 - exitP);

        // Soft warm circular glow directly beneath the writing nib tip (exact Screenshot 2 touch!)
        ctx.save();
        ctx.globalAlpha = quillAlpha * 0.56;
        const tg = ctx.createRadialGradient(tipX, tipY + 6, 4, tipX, tipY + 6, 56);
        tg.addColorStop(0, 'rgba(246, 232, 204, 0.72)');
        tg.addColorStop(0.45, 'rgba(182, 148, 102, 0.24)');
        tg.addColorStop(1, 'rgba(29, 23, 17, 0)');
        ctx.fillStyle = tg;
        ctx.beginPath();
        ctx.arc(tipX, tipY + 6, 56, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        if (this.writeQuillSprite) {
          const qw = 205;
          const qh = 288;
          ctx.save();
          ctx.globalAlpha = quillAlpha;
          ctx.translate(tipX, tipY);
          ctx.rotate(Math.sin(lt * 2.4) * 0.03);
          // Nib tip anchor sits cleanly at lower-left of the feather crop (~0.07, 0.92)
          ctx.drawImage(this.writeQuillSprite, -qw * 0.07, -qh * 0.92, qw, qh);
          ctx.restore();
        }
      }
    }

    drawPhoneStatusBar(ctx, 0.38 + morph * 0.62);
    drawPhoneGestureBar(ctx, 0.38 + morph * 0.62);
  }

  private drawHomeBodyContent(ctx: CanvasRenderingContext2D, scrollY: number, showHeaderLogo: boolean): void {
    if (showHeaderLogo) {
      ctx.fillStyle = PARCHMENT;
      ctx.font = '400 58px "Lavishly Yours", "Cormorant Garamond", cursive';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText('PenForge', 34, 90);

      ctx.fillStyle = 'rgba(232, 216, 190, 0.85)';
      ctx.font = '400 28px "Sacramento", "Cormorant Garamond", cursive';
      ctx.fillText('Turn your handwriting into real fonts.', 34, 136);
    }

    // Two primary flagship buttons matching real PenForge video
    drawRoundRect(ctx, 30, 168, 232, 58, 29);
    ctx.fillStyle = PARCHMENT;
    ctx.fill();
    ctx.fillStyle = OBSIDIAN;
    ctx.font = '600 20px "DM Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('+  New Font File', 146, 197);

    drawRoundRect(ctx, 278, 168, 232, 58, 29);
    ctx.fillStyle = '#231E18';
    ctx.fill();
    ctx.strokeStyle = 'rgba(203, 178, 138, 0.48)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.fillStyle = PARCHMENT;
    ctx.fillText('Scan Sheet', 394, 197);

    // Section header
    ctx.fillStyle = 'rgba(203, 178, 138, 0.85)';
    ctx.font = '500 15px "DM Sans", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('SAVED FONT FILES (4)', 34, 266);

    // Clip scroll area for living font cards
    ctx.save();
    ctx.beginPath();
    ctx.rect(20, 286, PHONE_W - 40, PHONE_H - 400);
    ctx.clip();

    const cards = [
      {
        name: 'Signature Atelier',
        meta: '68 / 79 letters · Fountain Nib',
        dark: false,
        sample: 'Aa Bb Gg',
        accent: '#18120C',
        brush: 'solid',
      },
      {
        name: 'Midnight Neon',
        meta: '54 / 79 letters · Dual Neon Glow',
        dark: true,
        sample: 'Aa Bb Rr',
        accent: '#EFE2CC',
        brush: 'neon',
      },
      {
        name: 'Diamond Dust',
        meta: '42 / 79 letters · Glitter Deco',
        dark: true,
        sample: 'Ss Mm Kk',
        accent: '#F5DCB0',
        brush: 'glitter',
      },
      {
        name: 'Botanical Wash',
        meta: '79 / 79 letters · Watercolor Bleed',
        dark: false,
        sample: 'Ww Ll Ee',
        accent: '#5E412A',
        brush: 'wash',
      },
    ];

    cards.forEach((card, i) => {
      const cy = 294 + i * 196 - scrollY;
      drawRoundRect(ctx, 28, cy, PHONE_W - 56, 176, 22);
      ctx.fillStyle = CARD_BG;
      ctx.fill();
      ctx.strokeStyle = i === 1 ? 'rgba(203, 178, 138, 0.55)' : 'rgba(203, 178, 138, 0.24)';
      ctx.lineWidth = i === 1 ? 2 : 1.2;
      ctx.stroke();

      ctx.fillStyle = PARCHMENT;
      ctx.font = '600 22px "DM Sans", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(card.name, 48, cy + 34);

      ctx.fillStyle = 'rgba(232, 216, 190, 0.65)';
      ctx.font = '400 14px "DM Sans", sans-serif';
      ctx.fillText(card.meta, 48, cy + 59);

      // Living glyph preview strip — automatically flips to dark obsidian for neon/glitter inks!
      drawRoundRect(ctx, 44, cy + 78, PHONE_W - 88, 82, 16);
      ctx.fillStyle = card.dark ? '#0B0A08' : PARCHMENT;
      ctx.fill();
      ctx.strokeStyle = card.dark ? 'rgba(203, 178, 138, 0.35)' : 'rgba(130, 102, 68, 0.22)';
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = 'italic 500 44px "Cormorant Garamond", Georgia, serif';
      if (card.brush === 'neon') {
        ctx.shadowColor = '#F3D7A4';
        ctx.shadowBlur = 18;
      } else if (card.brush === 'glitter') {
        drawFourPointSparkle(ctx, 138, cy + 106, 9, 0.9);
        drawFourPointSparkle(ctx, 270, cy + 98, 7, 0.85);
        drawFourPointSparkle(ctx, 398, cy + 128, 10, 0.95);
      } else if (card.brush === 'wash') {
        ctx.shadowColor = 'rgba(116, 82, 50, 0.38)';
        ctx.shadowBlur = 8;
      }
      ctx.fillStyle = card.accent;
      ctx.fillText(card.sample, PHONE_W / 2, cy + 120);
      ctx.restore();
    });

    ctx.restore();
    drawBottomNavPill(ctx, 'fonts');
  }

  // ── SCENE 3: Library of Living Fonts + Tap to Open (8.5s) ────────────────────
  private renderPhoneLibrary(lt: number): void {
    const ctx = this.pCtx;
    drawAppBackgroundPattern(ctx, PHONE_W, PHONE_H);

    // Gentle scroll showing Neon & Glitter cards auto-flipping to dark strips
    const scrollY = easeInOutCubic(lt / 4.8) * 145;
    this.drawHomeBodyContent(ctx, scrollY, true);
    drawPhoneStatusBar(ctx, 1.0);
    drawPhoneGestureBar(ctx, 1.0);

    // Animated tap ripple on "Midnight Neon" card (around lt = 5.8s)
    if (lt >= 5.5 && lt < 7.0) {
      const rp = clamp01((lt - 5.5) / 0.85);
      ctx.save();
      ctx.strokeStyle = `rgba(239, 226, 204, ${(1 - rp) * 0.95})`;
      ctx.fillStyle = `rgba(203, 178, 138, ${(1 - rp) * 0.25})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(PHONE_W / 2, 420, 14 + rp * 82, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Smooth open transition into editor screen
    if (lt >= 6.8) {
      const openP = easeOutCubic((lt - 6.8) / 1.2);
      ctx.save();
      ctx.globalAlpha = openP;
      ctx.translate(0, (1 - openP) * 60);
      this.renderPhoneBrushStudio(0.1);
      ctx.restore();
    }
  }

  // ── SCENE 4: Smooth Brush Studio (11s) ───────────────────────────────────────
  private renderPhoneBrushStudio(lt: number): void {
    const ctx = this.pCtx;
    drawAppBackgroundPattern(ctx, PHONE_W, PHONE_H);

    const brushes = [
      'Fountain Nib',
      'Watercolor Bleed',
      'Wave Ribbon',
      '3D Ribbon',
      'Heart Chain',
      'Butterflies',
      'Moons & Stars',
      'Diamond Dust',
    ];
    const fills: Array<'Solid' | 'Gradient' | 'Texture'> = ['Solid', 'Gradient', 'Texture'];

    const isEraserMacro = lt >= 8.2;
    const brushIdx = Math.min(brushes.length - 1, Math.floor((lt / 8.2) * brushes.length));
    const fillIdx = Math.floor((lt / 2.75) % 3);
    const activeBrush = isEraserMacro ? 'Layered Eraser' : brushes[brushIdx];
    const activeFill = fills[fillIdx];

    // Editor Header (faithful to real PenForge screen recording!)
    ctx.fillStyle = 'rgba(203, 178, 138, 0.8)';
    ctx.font = '500 14px "DM Sans", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`MIXTURE · ${activeBrush.toUpperCase()}`, 76, 56);

    ctx.fillStyle = PARCHMENT;
    ctx.font = '600 32px "DM Sans", sans-serif';
    ctx.fillText(isEraserMacro ? "Letter 'D' · Erase" : "Letter 'D'", 76, 94);

    // Back arrow & undo/redo icons
    ctx.strokeStyle = PARCHMENT;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(46, 76);
    ctx.lineTo(30, 76);
    ctx.lineTo(40, 66);
    ctx.moveTo(30, 76);
    ctx.lineTo(40, 86);
    ctx.stroke();

    // Parchment drawing canvas card with CAP / X / BASE / DESC guides
    const cx = 24;
    const cy = 128;
    const cw = PHONE_W - 48;
    const ch = 492;
    drawRoundRect(ctx, cx, cy, cw, ch, 26);
    ctx.fillStyle = PARCHMENT;
    ctx.fill();
    ctx.strokeStyle = 'rgba(203, 178, 138, 0.45)';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // CAP / X / BASE / DESC horizontal guide lines
    const guides = [
      { label: 'CAP', y: cy + 88, dashed: true },
      { label: 'X', y: cy + 198, dashed: true },
      { label: 'BASE', y: cy + 362, dashed: false },
      { label: 'DESC', y: cy + 440, dashed: true },
    ];
    guides.forEach((g) => {
      ctx.save();
      ctx.strokeStyle = g.dashed ? 'rgba(110, 84, 54, 0.28)' : 'rgba(110, 84, 54, 0.46)';
      ctx.lineWidth = 1.4;
      if (g.dashed) ctx.setLineDash([7, 7]);
      ctx.beginPath();
      ctx.moveTo(cx + 22, g.y);
      ctx.lineTo(cx + cw - 22, g.y);
      ctx.stroke();
      ctx.fillStyle = 'rgba(92, 70, 46, 0.56)';
      ctx.font = '500 13px "JetBrains Mono", monospace';
      ctx.textAlign = 'left';
      ctx.fillText(g.label, cx + 22, g.y - 8);
      ctx.restore();
    });

    // Subtle faint background reference letter
    ctx.fillStyle = 'rgba(92, 70, 46, 0.14)';
    ctx.font = '500 280px "Cormorant Garamond", Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('D', cx + cw / 2, cy + 258);

    // Animated pressure-tapered stroke progression
    const strokeLocal = isEraserMacro ? 1 : (lt % 1.02) / 1.02;
    const drawP = isEraserMacro ? 1 : easeOutCubic(Math.min(1, strokeLocal * 1.35));

    ctx.save();
    ctx.beginPath();
    ctx.rect(cx + 8, cy + 8, cw - 16, ch - 16);
    ctx.clip();

    // Sample points for a graceful sweeping calligraphic 'D' ribbon
    const pts: Array<{ x: number; y: number }> = [];
    const steps = 42;
    for (let i = 0; i <= Math.floor(steps * drawP); i++) {
      const u = i / steps;
      const sx = cx + 104 + Math.sin(u * Math.PI) * 245 + Math.cos(u * Math.PI * 2) * 32;
      const sy = cy + 122 + u * 238 - Math.sin(u * Math.PI) * 58;
      pts.push({ x: sx, y: sy });
    }

    if (brushIdx === 0 || isEraserMacro) {
      // Fountain Nib
      ctx.strokeStyle = fillIdx === 1 ? '#6A4424' : '#18120C';
      ctx.lineWidth = 18;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      pts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
      ctx.stroke();
    } else if (brushIdx === 1) {
      // Watercolor Bleed
      pts.forEach((p, idx) => {
        ctx.fillStyle = idx % 2 === 0 ? 'rgba(96, 62, 34, 0.24)' : 'rgba(138, 92, 50, 0.16)';
        ctx.beginPath();
        ctx.arc(p.x, p.y, 18 + Math.sin(idx) * 8, 0, Math.PI * 2);
        ctx.fill();
      });
    } else if (brushIdx === 2) {
      // Wave Ribbon
      [-10, 0, 10].forEach((offset, li) => {
        ctx.strokeStyle = li === 1 ? '#18120C' : '#8C6C3E';
        ctx.lineWidth = 4;
        ctx.beginPath();
        pts.forEach((p, idx) => {
          const wy = p.y + offset + Math.sin(idx * 0.6) * 5;
          if (idx === 0) ctx.moveTo(p.x, wy);
          else ctx.lineTo(p.x, wy);
        });
        ctx.stroke();
      });
    } else if (brushIdx === 3) {
      // 3D Ribbon
      ctx.strokeStyle = 'rgba(20, 14, 10, 0.24)';
      ctx.lineWidth = 28;
      ctx.lineCap = 'round';
      ctx.beginPath();
      pts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x + 8, p.y + 8) : ctx.lineTo(p.x + 8, p.y + 8)));
      ctx.stroke();
      ctx.strokeStyle = '#CBB28A';
      ctx.lineWidth = 22;
      ctx.beginPath();
      pts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
      ctx.stroke();
      ctx.strokeStyle = '#19140F';
      ctx.lineWidth = 6;
      ctx.stroke();
    } else if (brushIdx === 4) {
      // Heart Chain
      pts.forEach((p, idx) => {
        if (idx % 3 !== 0) return;
        ctx.fillStyle = idx % 6 === 0 ? '#7E352B' : '#1E1611';
        ctx.font = '24px Georgia, serif';
        ctx.fillText('♥', p.x, p.y);
      });
    } else if (brushIdx === 5) {
      // Butterflies
      pts.forEach((p, idx) => {
        if (idx % 4 !== 0) return;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.fillStyle = '#5F4329';
        ctx.beginPath();
        ctx.ellipse(-8, -4, 10, 6, -0.5, 0, Math.PI * 2);
        ctx.ellipse(8, -4, 10, 6, 0.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });
    } else if (brushIdx === 6) {
      // Moons & Stars
      pts.forEach((p, idx) => {
        if (idx % 4 !== 0) return;
        ctx.fillStyle = '#1D1712';
        ctx.font = '24px Georgia, serif';
        ctx.fillText(idx % 8 === 0 ? '☾' : '✦', p.x, p.y);
      });
    } else {
      // Diamond Dust on subtle dark swatch strip
      drawRoundRect(ctx, cx + 16, cy + 128, cw - 32, 240, 18);
      ctx.fillStyle = '#0D0B09';
      ctx.fill();
      pts.forEach((p, idx) => {
        drawFourPointSparkle(ctx, p.x, p.y, 10 + (idx % 3) * 5, 0.92, '#F7E3BA');
      });
    }

    // Layered Eraser macro pass slicing cleanly through both stroke & imported photo edge
    if (isEraserMacro) {
      const ep = clamp01((lt - 8.2) / 2.2);
      const ex = cx + 130 + ep * 240;
      const ey = cy + 250 + Math.sin(ep * Math.PI * 2) * 38;
      ctx.fillStyle = PARCHMENT;
      ctx.beginPath();
      ctx.arc(ex - 26, ey, 34, 0, Math.PI * 2);
      ctx.arc(ex - 68, ey - 10, 32, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = BRONZE;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(ex, ey, 30, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();

    // Fill selector row (Solid / Gradient / Texture) matching real PenForge UI
    const fw = 152;
    fills.forEach((f, idx) => {
      const fx = 28 + idx * (fw + 14);
      const fy = 650;
      const active = idx === fillIdx;
      drawRoundRect(ctx, fx, fy, fw, 54, 27);
      ctx.fillStyle = active ? PARCHMENT : CARD_BG;
      ctx.fill();
      ctx.strokeStyle = active ? PARCHMENT : 'rgba(203, 178, 138, 0.34)';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.fillStyle = active ? OBSIDIAN : PARCHMENT;
      ctx.font = '600 18px "DM Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(f, fx + fw / 2, fy + 27);
    });

    // Brush / Eraser / Adjust pills
    const tools = ['Brush', 'Eraser', 'Adjust'];
    tools.forEach((tool, idx) => {
      const tx = 28 + idx * 166;
      const ty = 724;
      const active = isEraserMacro ? idx === 1 : idx === 0;
      drawRoundRect(ctx, tx, ty, 152, 50, 25);
      ctx.fillStyle = active ? PARCHMENT : '#231E18';
      ctx.fill();
      ctx.fillStyle = active ? OBSIDIAN : WOOD;
      ctx.font = '600 17px "DM Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(tool, tx + 76, ty + 25);
    });

    // Adaptive Stabilizer & Size slider bar
    ctx.fillStyle = 'rgba(232, 216, 190, 0.85)';
    ctx.font = '500 16px "DM Sans", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`${activeBrush} Size`, 32, 818);
    ctx.textAlign = 'right';
    ctx.font = '500 16px "JetBrains Mono", monospace';
    ctx.fillText('52 u', PHONE_W - 32, 818);

    drawRoundRect(ctx, 32, 840, PHONE_W - 64, 6, 3);
    ctx.fillStyle = 'rgba(203, 178, 138, 0.25)';
    ctx.fill();
    drawRoundRect(ctx, 32, 840, (PHONE_W - 64) * 0.56, 6, 3);
    ctx.fillStyle = PARCHMENT;
    ctx.fill();
    ctx.fillStyle = PARCHMENT;
    ctx.beginPath();
    ctx.arc(32 + (PHONE_W - 64) * 0.56, 843, 12, 0, Math.PI * 2);
    ctx.fill();

    // Subtle brush chips caption
    ctx.fillStyle = 'rgba(203, 178, 138, 0.72)';
    ctx.font = '400 14px "DM Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('103 Smooth Brushes · Adaptive Stabilizer On', PHONE_W / 2, 916);

    drawBottomNavPill(ctx, 'draw');
  }

  // ── TABLET COMPANION: Real Attached Brush Library + Live Flowing Preview ─────
  private renderTabletBrushLibrary(lt: number): void {
    const ctx = this.tCtx;
    drawAppBackgroundPattern(ctx, TAB_W, TAB_H);

    // Header
    ctx.fillStyle = PARCHMENT;
    ctx.font = 'italic 500 44px "Cormorant Garamond", Georgia, serif';
    ctx.textAlign = 'left';
    ctx.fillText('Brush Library', 48, 66);

    ctx.fillStyle = 'rgba(203, 178, 138, 0.85)';
    ctx.font = '400 20px "DM Sans", sans-serif';
    ctx.fillText('103 pens, paints, lines, glow & deco brushes', 48, 102);

    // Live animated flowing preview ribbon banner
    drawRoundRect(ctx, 48, 130, TAB_W - 96, 114, 24);
    ctx.fillStyle = PARCHMENT;
    ctx.fill();

    ctx.save();
    ctx.strokeStyle = '#18120C';
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.beginPath();
    const ribbonP = (lt * 0.45) % 1;
    const len = TAB_W - 220;
    for (let i = 0; i <= 48; i++) {
      const u = i / 48;
      const rx = 110 + u * len;
      const ry = 187 + Math.sin(u * Math.PI * 2.5 - ribbonP * Math.PI * 2) * 24;
      if (i === 0) ctx.moveTo(rx, ry);
      else ctx.lineTo(rx, ry);
    }
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = '#5C462E';
    ctx.font = '600 16px "DM Sans", sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText('Live Flow Preview', TAB_W - 76, 224);

    // Display 3 real attached Brush Library screenshots side by side inside clean frames
    const panels = [
      { key: 'brushPens', label: 'Pens' },
      { key: 'brushPaint', label: 'Paint' },
      { key: 'brushFx', label: 'FX & Glow' },
    ];
    const pw = 310;
    const ph = 416;
    const gap = 27;
    panels.forEach((p, idx) => {
      const px = 48 + idx * (pw + gap);
      const py = 270;
      ctx.save();
      drawRoundRect(ctx, px, py, pw, ph, 20);
      ctx.clip();
      const ok = drawImageCover(
        ctx,
        this.images.get(p.key),
        px,
        py,
        pw,
        ph,
        0.55 + Math.sin(lt * 0.5 + idx) * 0.1,
        0.34,
      );
      if (!ok) {
        ctx.fillStyle = CARD_BG;
        ctx.fillRect(px, py, pw, ph);
      }
      ctx.restore();

      drawRoundRect(ctx, px, py, pw, ph, 20);
      ctx.strokeStyle = 'rgba(203, 178, 138, 0.35)';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      ctx.fillStyle = 'rgba(232, 216, 190, 0.85)';
      ctx.font = '500 15px "DM Sans", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(p.label, px + 14, py + ph - 14);
    });
  }

  // ── SCENE 5: Full-Photo Cropping · Deep 12x Zoom · Vector Preview (9s) ───────
  private renderPhoneLetterUpload(lt: number): void {
    const ctx = this.pCtx;
    drawAppBackgroundPattern(ctx, PHONE_W, PHONE_H);

    // Header matching real Letter Upload screenshot 1000141711_20c1e790.jpg
    ctx.fillStyle = 'rgba(203, 178, 138, 0.85)';
    ctx.font = '500 14px "DM Sans", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('TARGET: MIXTURE (4 LETTERS)', 32, 54);

    ctx.fillStyle = PARCHMENT;
    ctx.font = '600 32px "DM Sans", sans-serif';
    ctx.fillText('Letter Upload', 32, 92);

    // A-Z / a-z / 0-9 / !?# segmented tabs
    const tabs = ['A–Z', 'a–z', '0–9', '!?#'];
    tabs.forEach((tab, idx) => {
      const tx = 28 + idx * 124;
      const active = idx === 0;
      drawRoundRect(ctx, tx, 122, 112, 46, 23);
      ctx.fillStyle = active ? PARCHMENT : '#231E18';
      ctx.fill();
      ctx.fillStyle = active ? OBSIDIAN : PARCHMENT;
      ctx.font = '600 17px "DM Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(tab, tx + 56, 145);
    });

    // Glyph selector strip A B C D E
    const letters = ['A', 'B', 'C', 'D', 'E'];
    const activeChar = lt < 4.9 ? 'A' : 'E';
    letters.forEach((ch, idx) => {
      const lx = 28 + idx * 98;
      const active = ch === activeChar;
      drawRoundRect(ctx, lx, 186, 84, 72, 16);
      ctx.fillStyle = active ? '#2A231B' : '#181410';
      ctx.fill();
      ctx.strokeStyle = active ? PARCHMENT : 'rgba(203, 178, 138, 0.3)';
      ctx.lineWidth = active ? 2.4 : 1.2;
      ctx.stroke();
      ctx.fillStyle = PARCHMENT;
      ctx.font = '600 28px "DM Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(ch, lx + 42, 224);
    });

    // Full un-cropped rectangular photo cropper frame
    const fx = 28;
    const fy = 282;
    const fw = PHONE_W - 56;
    const fh = 500;
    drawRoundRect(ctx, fx, fy, fw, fh, 24);
    ctx.fillStyle = '#14110D';
    ctx.fill();
    ctx.strokeStyle = 'rgba(203, 178, 138, 0.45)';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    const targetRect = getSheetGlyphNormalizedRect(activeChar);
    const zoomPhase =
      lt < 2.1
        ? 0
        : lt < 4.1
          ? easeInOutCubic((lt - 2.1) / 1.5)
          : lt < 5.6
            ? 1 - easeInOutCubic((lt - 4.1) / 1.1)
            : easeInOutCubic((lt - 5.6) / 1.3);

    const isVector = (lt >= 3.2 && lt < 4.8) || lt >= 6.8;

    ctx.save();
    drawRoundRect(ctx, fx + 12, fy + 12, fw - 24, fh - 24, 16);
    ctx.clip();

    // Full un-cropped 1:1 floral alphabet sheet (image_b4f807d2.png) warmed onto soft matte parchment
    const innerW = fw - 24;
    const innerH = fh - 24;
    const baseSize = Math.min(innerW, innerH);
    const baseX = fx + 12 + (innerW - baseSize) / 2;
    const baseY = fy + 12 + (innerH - baseSize) / 2;

    const zoomScale = 1 + zoomPhase * 3.1; // Clean dramatic visual zoom labeled 12×
    const focusX = baseX + targetRect.cx * baseSize;
    const focusY = baseY + targetRect.cy * baseSize;

    ctx.translate(fx + fw / 2, fy + fh / 2);
    ctx.scale(zoomScale, zoomScale);
    ctx.translate(
      -(fx + fw / 2 + (focusX - (fx + fw / 2)) * zoomPhase),
      -(fy + fh / 2 + (focusY - (fy + fh / 2)) * zoomPhase),
    );

    ctx.fillStyle = '#EFE5D4';
    ctx.fillRect(baseX, baseY, baseSize, baseSize);

    const floralImg = this.images.get('floralSheet');
    if (floralImg && floralImg.complete && floralImg.naturalWidth > 0) {
      ctx.save();
      ctx.globalCompositeOperation = 'multiply';
      ctx.drawImage(floralImg, baseX, baseY, baseSize, baseSize);
      ctx.restore();
    } else {
      ctx.drawImage(this.sheetCanvas, baseX, baseY, baseSize, baseSize);
    }

    // Glowing antique-bronze square crop window locking onto exact floral letter
    const boxSize = targetRect.size * baseSize;
    ctx.strokeStyle = '#C9A978';
    ctx.lineWidth = 3.2 / zoomScale;
    ctx.strokeRect(focusX - boxSize / 2, focusY - boxSize / 2, boxSize, boxSize);

    // Crisp vector node handles framed directly around the real floral letter outline
    if (isVector) {
      ctx.fillStyle = 'rgba(232, 218, 194, 0.28)';
      ctx.fillRect(focusX - boxSize / 2, focusY - boxSize / 2, boxSize, boxSize);

      ctx.strokeStyle = '#8C6C3E';
      ctx.lineWidth = 1.6 / zoomScale;
      ctx.setLineDash([4 / zoomScale, 4 / zoomScale]);
      ctx.strokeRect(focusX - boxSize * 0.42, focusY - boxSize * 0.42, boxSize * 0.84, boxSize * 0.84);
      ctx.setLineDash([]);

      // Delicate editable Bézier control dots along crop corners
      ctx.fillStyle = '#C9A978';
      const nodes = [
        [-0.42, -0.42],
        [0.42, -0.42],
        [0.42, 0.42],
        [-0.42, 0.42],
      ];
      nodes.forEach(([nx, ny]) => {
        ctx.beginPath();
        ctx.arc(focusX + nx * boxSize, focusY + ny * boxSize, 4.2 / zoomScale, 0, Math.PI * 2);
        ctx.fill();
      });
    }
    ctx.restore();

    // Magnification & mode status readout inside cropper header
    ctx.fillStyle = 'rgba(13, 12, 10, 0.85)';
    drawRoundRect(ctx, fx + 24, fy + 24, 212, 34, 17);
    ctx.fill();
    ctx.fillStyle = PARCHMENT;
    ctx.font = '500 13px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';
    const zoomLabel = zoomPhase < 0.15 ? 'FULL SHEET · 1×' : isVector ? 'VECTOR PREVIEW · 12×' : 'ZOOM LOCK · 10×';
    ctx.fillText(zoomLabel, fx + 38, fy + 42);

    // Action buttons matching real screenshot
    drawRoundRect(ctx, 28, 806, PHONE_W - 56, 62, 31);
    ctx.fillStyle = PARCHMENT;
    ctx.fill();
    ctx.fillStyle = OBSIDIAN;
    ctx.font = '600 20px "DM Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`Crop '${activeChar}' from Same Sheet`, PHONE_W / 2, 837);

    const savedGlow = lt >= 7.3;
    drawRoundRect(ctx, 28, 886, PHONE_W - 56, 60, 30);
    ctx.fillStyle = savedGlow ? '#332A1F' : '#1E1A14';
    ctx.fill();
    ctx.strokeStyle = savedGlow ? PARCHMENT : 'rgba(203, 178, 138, 0.45)';
    ctx.lineWidth = savedGlow ? 2.4 : 1.4;
    ctx.stroke();
    ctx.fillStyle = PARCHMENT;
    ctx.fillText('Save Copy in New Font File', PHONE_W / 2, 916);

    drawBottomNavPill(ctx, 'sheet');
  }

  // ── SCENE 6: Tablet Ruled Notebook + Phone 63 Chat Text Styles (9s) ──────────
  private renderTabletNotebookProof(lt: number): void {
    const ctx = this.tCtx;
    drawAppBackgroundPattern(ctx, TAB_W, TAB_H);

    // Left Half: Ruled Notebook Proofing Sheet
    drawRoundRect(ctx, 40, 44, 520, 632, 26);
    ctx.fillStyle = PARCHMENT;
    ctx.fill();

    ctx.fillStyle = '#5C462E';
    ctx.font = '600 15px "DM Sans", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('RULED NOTEBOOK · SPACING & BG', 70, 86);

    for (let i = 0; i < 8; i++) {
      const ly = 140 + i * 50;
      ctx.strokeStyle = 'rgba(130, 102, 68, 0.26)';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(70, ly);
      ctx.lineTo(526, ly);
      ctx.stroke();
    }

    ctx.fillStyle = '#18120C';
    ctx.font = '400 44px "Sacramento", "Cormorant Garamond", cursive';
    ctx.fillText('Every signature carries', 76, 178);
    ctx.fillText('a quiet warmth of paper,', 76, 228);
    ctx.fillText('crafted directly on device', 76, 278);
    ctx.fillText('— offline and unmistakably', 76, 328);
    ctx.fillText('your own handwriting.', 76, 378);

    // Interactive Spacing & BG control strip inside Notebook
    drawRoundRect(ctx, 70, 524, 460, 124, 20);
    ctx.fillStyle = '#171410';
    ctx.fill();
    ctx.fillStyle = BRONZE;
    ctx.font = '500 14px "DM Sans", sans-serif';
    ctx.fillText('Tracking +1.2 · Leading 1.45 · Warm Linen', 92, 560);

    const swatches = ['#EFE2CC', '#E8D8BE', '#CBB28A', '#231D16', '#0D0C0A'];
    swatches.forEach((sw, i) => {
      ctx.fillStyle = sw;
      ctx.beginPath();
      ctx.arc(110 + i * 54, 608, 17, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(239, 226, 204, 0.5)';
      ctx.lineWidth = 1.6;
      ctx.stroke();
    });

    // Right Half: Animated signature chat style preview cards echoing attached screenshot
    const rx = 590;
    const ry = 44;
    const rw = 450;
    const rh = 632;
    drawRoundRect(ctx, rx, ry, rw, rh, 26);
    ctx.fillStyle = '#171410';
    ctx.fill();
    ctx.strokeStyle = 'rgba(203, 178, 138, 0.42)';
    ctx.lineWidth = 1.8;
    ctx.stroke();

    ctx.fillStyle = BRONZE;
    ctx.font = '600 15px "DM Sans", sans-serif';
    ctx.fillText('CHAT TEXT STYLES (63)', rx + 28, ry + 48);

    const cards = [
      { label: 'Quill Sign-Off', sample: '✒  𝒜𝒲𝐸  ⋆˙◇' },
      { label: 'Coquette Bow', sample: '🎀 ˚. 𝒜𝒲𝐸 ⋆. 🎀' },
      { label: 'Moon & Stars', sample: '+˚✦ ☾ AWE ✦ +˚+' },
      { label: 'Gothic Rose', sample: '༺❀ 𝕬𝖂𝕬 ❀༻' },
      { label: 'Blossom Petals', sample: '⋆˚✿˚. 𝒜𝒲𝐸 ˚.✿˚⋆' },
      { label: 'Cloud Dream', sample: '⋆｡˚ ☁ AWE ☁ ˚｡⋆' },
    ];
    const activeIdx = Math.floor(lt * 0.9) % cards.length;
    cards.forEach((c, idx) => {
      const cy = ry + 78 + idx * 86;
      const isAct = idx === activeIdx;
      drawRoundRect(ctx, rx + 26, cy, rw - 52, 72, 16);
      ctx.fillStyle = isAct ? '#272018' : '#1D1813';
      ctx.fill();
      ctx.strokeStyle = isAct ? BRONZE : 'rgba(203, 178, 138, 0.22)';
      ctx.lineWidth = isAct ? 2 : 1.2;
      ctx.stroke();

      ctx.fillStyle = isAct ? '#EFE2CC' : 'rgba(232, 216, 190, 0.65)';
      ctx.font = '500 13px "DM Sans", sans-serif';
      ctx.fillText(c.label, rx + 46, cy + 24);
      ctx.fillStyle = PARCHMENT;
      ctx.font = '400 22px "DM Sans", sans-serif';
      ctx.fillText(c.sample, rx + 46, cy + 52);
    });
  }

  private renderPhoneChatStyles(lt: number): void {
    const ctx = this.pCtx;
    drawAppBackgroundPattern(ctx, PHONE_W, PHONE_H);

    // Smoothly showcase the exact attached 63 Chat Text Styles screenshot
    const ok = drawImageCover(
      ctx,
      this.images.get('chatStyles'),
      0,
      0,
      PHONE_W,
      PHONE_H,
      easeInOutCubic(lt / 8.8),
      0.02,
    );
    if (!ok) {
      ctx.fillStyle = '#141219';
      ctx.fillRect(0, 0, PHONE_W, PHONE_H);
    }
    drawBottomNavPill(ctx, 'proof');
  }

  // ── SCENE 7 (NEW): Stickers, Icons & Kaomoji Studio (9s) ─────────────────────
  private renderTabletStickerMaker(lt: number): void {
    const ctx = this.tCtx;
    drawAppBackgroundPattern(ctx, TAB_W, TAB_H);

    // Left Half: Real attached exact Proof & Stickers screenshot
    const lx = 36;
    const ly = 36;
    const lw = 480;
    const lh = 648;
    ctx.save();
    drawRoundRect(ctx, lx, ly, lw, lh, 26);
    ctx.clip();
    const ok = drawImageCover(
      ctx,
      this.images.get('proofStickers'),
      lx,
      ly,
      lw,
      lh,
      0.05 + 0.08 * Math.sin(lt * 0.8),
      0.02,
    );
    if (!ok) {
      ctx.fillStyle = CARD_BG;
      ctx.fillRect(lx, ly, lw, lh);
    }
    ctx.restore();
    drawRoundRect(ctx, lx, ly, lw, lh, 26);
    ctx.strokeStyle = 'rgba(203, 178, 138, 0.5)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Right Half: Live interactive sticker shape & corner maker preview
    const rx = 548;
    const ry = 36;
    const rw = 496;
    const rh = 648;
    drawRoundRect(ctx, rx, ry, rw, rh, 26);
    ctx.fillStyle = '#171410';
    ctx.fill();
    ctx.strokeStyle = 'rgba(203, 178, 138, 0.36)';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    ctx.fillStyle = BRONZE;
    ctx.font = '600 15px "DM Sans", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('LIVE STICKER MAKER · EXACT FONT', rx + 32, ry + 50);

    // Checkerboard transparent export preview box
    const bx = rx + 32;
    const by = ry + 78;
    const bw = rw - 64;
    const bh = 286;
    ctx.save();
    drawRoundRect(ctx, bx, by, bw, bh, 22);
    ctx.clip();
    const cell = 22;
    for (let yy = by; yy < by + bh; yy += cell) {
      for (let xx = bx; xx < bx + bw; xx += cell) {
        ctx.fillStyle = ((Math.floor((xx - bx) / cell) + Math.floor((yy - by) / cell)) % 2 === 0) ? '#27221B' : '#1B1712';
        ctx.fillRect(xx, yy, cell, cell);
      }
    }
    ctx.restore();

    const styles = [
      { name: 'Plain', corner: 'Rounded', bg: '#EFE2CC', border: '#C9B28A', ink: '#1B1410', radius: 30 },
      { name: 'Dotted', corner: 'Pill', bg: '#F7E7CE', border: '#B59467', ink: '#2B1F13', radius: 74 },
      { name: 'Cake', corner: 'Scallop', bg: '#EAE0CE', border: '#9C825A', ink: '#1B1410', radius: 46 },
      { name: 'Bubble', corner: 'Sharp', bg: '#1D1813', border: '#CBB28A', ink: '#EFE2CC', radius: 14 },
    ];
    const si = Math.min(styles.length - 1, Math.floor(lt / 2.2) % styles.length);
    const cur = styles[si];
    const pop = 0.94 + Math.sin(Math.min(1, ((lt % 2.2) / 0.35)) * Math.PI * 0.5) * 0.06;

    ctx.save();
    ctx.translate(bx + bw / 2, by + bh / 2);
    ctx.scale(pop, pop);
    drawRoundRect(ctx, -166, -78, 332, 156, cur.radius);
    ctx.fillStyle = cur.bg;
    ctx.fill();
    if (cur.name === 'Dotted') {
      ctx.setLineDash([8, 6]);
    }
    ctx.strokeStyle = cur.border;
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = cur.ink;
    ctx.font = '400 44px "Sacramento", "Cormorant Garamond", cursive';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Hello, this is my', 0, -20);
    ctx.fillText('own handwriting!', 0, 26);

    if (cur.name === 'Cake' || cur.name === 'Bubble') {
      drawFourPointSparkle(ctx, -124, -46, 9, 0.85, cur.border);
      drawFourPointSparkle(ctx, 128, 42, 11, 0.85, cur.border);
    }
    ctx.restore();

    // Shape pill strip
    ctx.fillStyle = 'rgba(232, 216, 190, 0.72)';
    ctx.font = '600 13px "DM Sans", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('SHAPE', rx + 32, ry + 408);

    styles.forEach((st, idx) => {
      const px = rx + 32 + idx * 110;
      const py = ry + 422;
      drawRoundRect(ctx, px, py, 98, 44, 22);
      ctx.fillStyle = idx === si ? PARCHMENT : CARD_BG;
      ctx.fill();
      ctx.fillStyle = idx === si ? OBSIDIAN : WOOD;
      ctx.font = '600 15px "DM Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(st.name, px + 49, py + 23);
    });

    // Corners strip
    ctx.fillStyle = 'rgba(232, 216, 190, 0.72)';
    ctx.font = '600 13px "DM Sans", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('CORNERS', rx + 32, ry + 506);

    const corners = ['Sharp', 'Rounded', 'Pill', 'Scallop'];
    corners.forEach((cn, idx) => {
      const px = rx + 32 + idx * 110;
      const py = ry + 520;
      const active = cn === cur.corner;
      drawRoundRect(ctx, px, py, 98, 44, 16);
      ctx.fillStyle = active ? BRONZE : CARD_BG;
      ctx.fill();
      ctx.fillStyle = active ? OBSIDIAN : WOOD;
      ctx.font = '600 14px "DM Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(cn, px + 49, py + 23);
    });

    // Action row
    drawRoundRect(ctx, rx + 32, ry + 584, 210, 42, 21);
    ctx.fillStyle = PARCHMENT;
    ctx.fill();
    ctx.fillStyle = OBSIDIAN;
    ctx.font = '600 15px "DM Sans", sans-serif';
    ctx.fillText('Share Sticker', rx + 137, ry + 606);

    drawRoundRect(ctx, rx + 254, ry + 584, 210, 42, 21);
    ctx.fillStyle = CARD_BG;
    ctx.fill();
    ctx.strokeStyle = 'rgba(203, 178, 138, 0.45)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.fillStyle = PARCHMENT;
    ctx.fillText('Copy PNG', rx + 359, ry + 606);
  }

  private renderPhoneIconsAndKaomoji(lt: number): void {
    const ctx = this.pCtx;
    drawAppBackgroundPattern(ctx, PHONE_W, PHONE_H);

    // Smoothly showcase the EXACT attached Emojis, Icons & Kaomoji (12 Packs) screenshot
    const ok = drawImageCover(
      ctx,
      this.images.get('kaomojiPacks'),
      0,
      0,
      PHONE_W,
      PHONE_H,
      easeInOutCubic(lt / 8.8),
      0.02,
    );
    if (!ok) {
      ctx.fillStyle = '#1B1416';
      ctx.fillRect(0, 0, PHONE_W, PHONE_H);
    }
    drawBottomNavPill(ctx, 'proof');
  }

  // ── SCENE 8: Real .ttf Export & Symmetrical Closing Glow (8.5s) ──────────────
  private renderPhoneExportClosing(lt: number): void {
    const ctx = this.pCtx;
    drawAppBackgroundPattern(ctx, PHONE_W, PHONE_H);

    const progress = easeOutCubic(lt / 3.4);

    ctx.fillStyle = PARCHMENT;
    ctx.font = '400 66px "Lavishly Yours", "Cormorant Garamond", cursive';
    ctx.textAlign = 'center';
    ctx.fillText('PenForge', PHONE_W / 2, 240);

    drawRoundRect(ctx, 48, 360, PHONE_W - 96, 300, 26);
    ctx.fillStyle = CARD_BG;
    ctx.fill();
    ctx.strokeStyle = 'rgba(203, 178, 138, 0.5)';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    ctx.fillStyle = PARCHMENT;
    ctx.font = '600 24px "DM Sans", sans-serif';
    ctx.fillText(progress >= 0.99 ? 'Font Exported (.ttf)' : 'Compiling TrueType...', PHONE_W / 2, 434);

    ctx.fillStyle = 'rgba(232, 216, 190, 0.72)';
    ctx.font = '400 17px "JetBrains Mono", monospace';
    ctx.fillText('MyHandwriting.ttf · 55.5 KB', PHONE_W / 2, 474);

    drawRoundRect(ctx, 88, 520, PHONE_W - 176, 12, 6);
    ctx.fillStyle = 'rgba(203, 178, 138, 0.2)';
    ctx.fill();

    drawRoundRect(ctx, 88, 520, (PHONE_W - 176) * progress, 12, 6);
    ctx.fillStyle = PARCHMENT;
    ctx.fill();

    ctx.fillStyle = BRONZE;
    ctx.font = '500 15px "DM Sans", sans-serif';
    ctx.fillText('100% Private & Offline · Android', PHONE_W / 2, 594);

    // Subtle candle glint passing across screen glass
    const glintX = -150 + (lt / 8) * (PHONE_W + 300);
    const gg = ctx.createLinearGradient(glintX - 80, 0, glintX + 80, PHONE_H);
    gg.addColorStop(0, 'rgba(239, 226, 204, 0)');
    gg.addColorStop(0.5, 'rgba(239, 226, 204, 0.12)');
    gg.addColorStop(1, 'rgba(239, 226, 204, 0)');
    ctx.fillStyle = gg;
    ctx.fillRect(0, 0, PHONE_W, PHONE_H);
  }

  private renderTabletExportClosing(lt: number): void {
    const ctx = this.tCtx;
    drawAppBackgroundPattern(ctx, TAB_W, TAB_H);

    ctx.fillStyle = PARCHMENT;
    ctx.font = 'italic 500 62px "Cormorant Garamond", Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('Aa  Bb  Cc  Dd  Ee', TAB_W / 2, 290);

    ctx.fillStyle = BRONZE;
    ctx.font = 'italic 400 34px "Cormorant Garamond", Georgia, serif';
    ctx.fillText('“Every word, unmistakably yours.”', TAB_W / 2, 378);

    const alpha = easeOutCubic(lt / 2.2);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = 'rgba(232, 216, 190, 0.72)';
    ctx.font = '500 20px "JetBrains Mono", monospace';
    ctx.fillText('TRUE TYPE EXPORT  ·  .TTF  ·  OFFLINE STUDIO', TAB_W / 2, 470);
    ctx.restore();
  }

  public dispose(): void {
    this.phoneTexture.dispose();
    this.tabletTexture.dispose();
    this.images.clear();
  }
}
