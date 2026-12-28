export type SceneCorner = 'bottom-left' | 'top-left' | 'top-right' | 'bottom-right' | 'top-center';
export type SceneShot = 'wide' | 'macro' | 'close' | 'overhead';

export interface TrailerScene {
  id: number;
  label: string;
  title: string;
  subtitle: string;
  start: number;
  end: number;
  alignment: SceneCorner;
  shot: SceneShot;
  accent: string;
  glow: string;
}

export const TRAILER_DURATION = 72;

export const TRAILER_SCENES: TrailerScene[] = [
  {
    id: 1,
    label: 'Opening',
    title: 'Every signature has a soul.',
    subtitle: 'Handcrafted typography begins at the quiet walnut desk.',
    start: 0,
    end: 8,
    alignment: 'bottom-left',
    shot: 'wide',
    accent: '#CBB28A',
    glow: 'radial-gradient(ellipse 68% 58% at 68% 36%, rgba(232, 216, 190, 0.16), transparent 72%)',
  },
  {
    id: 2,
    label: 'Splash',
    title: 'Introducing PenForge',
    subtitle: 'Where quill motion and living ink awaken on glass.',
    start: 8,
    end: 17,
    alignment: 'top-left',
    shot: 'macro',
    accent: '#CBB28A',
    glow: 'radial-gradient(ellipse 62% 58% at 64% 52%, rgba(232, 216, 190, 0.16), transparent 70%)',
  },
  {
    id: 3,
    label: 'Library',
    title: 'Multiple font files.\nReal glyph previews.\nTap to open instantly.',
    subtitle: 'Neon and chalk inks automatically reveal on dark obsidian strips.',
    start: 17,
    end: 25.5,
    alignment: 'top-right',
    shot: 'close',
    accent: '#CBB28A',
    glow: 'radial-gradient(ellipse 64% 58% at 32% 58%, rgba(203, 178, 138, 0.15), transparent 72%)',
  },
  {
    id: 4,
    label: 'Brushes',
    title: '103 Smooth Brushes & Adaptive Stabilizer',
    subtitle: 'Fountain Nib, Watercolor Bleed, 3D Ribbon, Heart Chain, Diamond Dust and more.',
    start: 25.5,
    end: 36.5,
    alignment: 'bottom-left',
    shot: 'wide',
    accent: '#CBB28A',
    glow: 'radial-gradient(ellipse 68% 58% at 66% 36%, rgba(232, 216, 190, 0.15), transparent 72%)',
  },
  {
    id: 5,
    label: 'Paper to Vector',
    title: 'Full-photo cropping.\nDeep 12× zoom. Save as a new font.',
    subtitle: 'Crop every corner un-clipped, refine editable outlines, keep every letter together.',
    start: 36.5,
    end: 45.5,
    alignment: 'top-center',
    shot: 'overhead',
    accent: '#CBB28A',
    glow: 'radial-gradient(ellipse 68% 58% at 50% 62%, rgba(232, 216, 190, 0.14), transparent 72%)',
  },
  {
    id: 6,
    label: 'Proof & Chats',
    title: 'Notebook Proofs & 63 Chat Styles',
    subtitle: 'Test paragraphs on ruled paper, tune tracking & backgrounds, and copy signature chat styles.',
    start: 45.5,
    end: 54.5,
    alignment: 'bottom-right',
    shot: 'wide',
    accent: '#CBB28A',
    glow: 'radial-gradient(ellipse 68% 56% at 34% 36%, rgba(203, 178, 138, 0.15), transparent 72%)',
  },
  {
    id: 7,
    label: 'Stickers & Icons',
    title: 'Stickers, Icons & Kaomoji Studio',
    subtitle: 'Shape Cake, Bubble & Scalloped stickers as PNGs and copy 12 packs of expressive icons.',
    start: 54.5,
    end: 63.5,
    alignment: 'top-left',
    shot: 'macro',
    accent: '#CBB28A',
    glow: 'radial-gradient(ellipse 68% 58% at 66% 62%, rgba(232, 216, 190, 0.16), transparent 70%)',
  },
  {
    id: 8,
    label: 'Export',
    title: 'PenForge — Turn your handwriting into real fonts.',
    subtitle: 'Real .ttf Font Export · 100% Private & Offline · Android',
    start: 63.5,
    end: 72,
    alignment: 'bottom-left',
    shot: 'wide',
    accent: '#CBB28A',
    glow: 'radial-gradient(ellipse 72% 60% at 62% 38%, rgba(232, 216, 190, 0.17), transparent 72%)',
  },
];

export const ATTACHED_ASSETS = {
  brushPaint: '/assets/aistudio/Screenshot_20261226_181018_PenForge_611dd08e.jpg',
  brushPens: '/assets/aistudio/Screenshot_20261226_181013_PenForge_781993d2.jpg',
  brushChains: '/assets/aistudio/Screenshot_20261226_181104_PenForge_022b6a2f.jpg',
  brushLines: '/assets/aistudio/Screenshot_20261226_181027_PenForge_cdf5c5ca.jpg',
  brushFx: '/assets/aistudio/Screenshot_20261226_181040_PenForge_c17be95f.jpg',
  proofStickers: '/assets/aistudio/Screenshot_20261226_180817_PenForge_7c01841e.jpg',
  chatStyles: '/assets/aistudio/1000141709_3b7797fb.jpg',
  kaomojiPacks: '/assets/aistudio/1000141710_b2319d9b.jpg',
  letterUpload: '/assets/aistudio/1000141711_20c1e790.jpg',
  appVideo: '/assets/aistudio/1000141697_091f2ba9.mp4',
  appIcon: '/assets/aistudio/step_1_media_0_28744bb3.png',
  floralSheet: '/assets/aistudio/image_b4f807d2.png',
  splashDip: '/assets/aistudio/Screenshot_20261228_104244_PenForge_7c88e61d.jpg',
  splashWrite: '/assets/aistudio/Screenshot_20261228_104315_PenForge_74625748.jpg',
} as const;

export function getSceneAtTime(t: number): TrailerScene {
  for (let i = TRAILER_SCENES.length - 1; i >= 0; i--) {
    if (t >= TRAILER_SCENES[i].start) {
      return TRAILER_SCENES[i];
    }
  }
  return TRAILER_SCENES[0];
}

export function formatTimecode(seconds: number): string {
  const clamped = Math.max(0, Math.min(TRAILER_DURATION, seconds));
  const mins = Math.floor(clamped / 60);
  const secs = Math.floor(clamped % 60);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}
