# PenForge

![PenForge — Offline Android Handwriting to Real Fonts Studio](public/og-image.jpg)

A scroll-driven 3D web showcase for **PenForge** — an offline Android handwriting-to-font studio built for turning real pen strokes into usable `.ttf` fonts, expressive stickers, chat styles, and kaomoji packs.

## Screenshots

| Splash Reveal | Brush Library — Pens | Brush Library — FX & Glow | Letter Upload |
| :---: | :---: | :---: | :---: |
| ![PenForge Splash Screen](public/screenshots/01-splash.jpg) | ![PenForge Brush Library Pens](public/screenshots/02-brushes-pens.jpg) | ![PenForge Brush Library FX and Glow](public/screenshots/03-brushes-fx.jpg) | ![PenForge Letter Upload Sheet Cropper](public/screenshots/04-letter-upload.jpg) |

| Proof & Stickers | 63 Chat Text Styles | Kaomoji Packs & `.ttf` Export |
| :---: | :---: | :---: |
| ![PenForge Proof and Stickers](public/screenshots/05-proof-stickers.jpg) | ![PenForge Chat Text Styles](public/screenshots/06-chat-styles.jpg) | ![PenForge Kaomoji Packs and TTF Export](public/screenshots/07-kaomoji-export.jpg) |

## Highlights

- **8 Scroll-Choreographed 3D Scenes** — Opening desk & inkwell atmosphere, animated quill splash reveal, multi-font glyph library, 103 smooth brushes, photo-to-vector floral paper cropping, ruled notebook proofs & 63 chat styles, stickers/icons/kaomoji studio, and closing export showcase.
- **Studio-Grade WebGL Finish** — Custom warm HDR studio environment (`PMREMGenerator`), MSAA HDR `EffectComposer` with subtle film grain and vignette, damped camera parallax, physical desk/device non-intersection clamping, and glare-free displays.
- **Responsive Overlapping Layouts** — Alternating diagonal framing on widescreen and depth-layered overlapping hardware (foreground phone over angled tablet behind) on portrait viewports.
- **Curtain-Reveal Motion Footer** — Warm breathing aurora, responsive bronze marquee, `ScrollFloat` animated typography, visible `PenForge` brand signature, and magnetic **Download and design now** APK download button.
- **Complete SEO, Favicons & Structured Data** — Multi-resolution favicon set (`favicon.ico`, `16×16`, `32×32`, `180×180`, `192×192`, `512×512`), `site.webmanifest`, `robots.txt`, `sitemap.xml`, 1200×630 OpenGraph/Twitter social card, dynamic canonical URL, and Schema.org `SoftwareApplication` JSON-LD with screenshots.

## Tech Stack

- React 19 + TypeScript + Vite
- Three.js (WebGL PBR materials, custom HDR PMREM studio environment, `EffectComposer`, dynamic `CanvasTexture` UI screens)
- GSAP + ScrollTrigger
- Tailwind CSS v4
- `lucide-react`

## Local Development

```bash
npm install
npm run dev
```

Build and type-check for production:

```bash
npm run lint
npm run build
```

## Android APK Download

The signed Android release APK is served directly from:

```text
public/PenForge.apk
```

The **Download and design now** button in the footer checks for `/PenForge.apk` and triggers a direct `PenForge.apk` download. You can also pass a custom hosted URL via the `apkUrl` prop on `CinematicFooter`.

## License

This project is licensed under the [MIT License](LICENSE).
