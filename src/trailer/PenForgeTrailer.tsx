import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import * as THREE from 'three';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { detectPerformanceProfile } from './performanceProfile';
import { createProceduralAssets } from './proceduralAssets';
import { TRAILER_DURATION } from './scenes';
import { PenForgeScreenRenderer } from './screenRenderer';
import {
  buildStudioRig,
  DESK_SURFACE_Y,
  PAD_LOCAL_BOUNDS,
  PAD_TOP_Y,
  TABLE_LOCAL_BOUNDS,
} from './studioObjects';

// Reusable scratch objects for zero-allocation per-frame physical non-intersection checks
const _cornerVec = new THREE.Vector3();
const _phoneWorldBox = new THREE.Box3();
const _tabletWorldBox = new THREE.Box3();
const _paperWorldBox = new THREE.Box3();
const _inkWorldBox = new THREE.Box3();

function computeWorldBoxFromLocal(
  obj: THREE.Object3D,
  localBox: THREE.Box3,
  outBox: THREE.Box3,
): THREE.Box3 {
  obj.updateMatrixWorld(true);
  const m = obj.matrixWorld;
  const minX = localBox.min.x;
  const minY = localBox.min.y;
  const minZ = localBox.min.z;
  const maxX = localBox.max.x;
  const maxY = localBox.max.y;
  const maxZ = localBox.max.z;

  outBox.makeEmpty();
  const xs = [minX, maxX];
  const ys = [minY, maxY];
  const zs = [minZ, maxZ];
  for (let ix = 0; ix < 2; ix++) {
    for (let iy = 0; iy < 2; iy++) {
      for (let iz = 0; iz < 2; iz++) {
        _cornerVec.set(xs[ix], ys[iy], zs[iz]).applyMatrix4(m);
        outBox.expandByPoint(_cornerVec);
      }
    }
  }
  return outBox;
}

function boxesOverlapXZ(
  a: THREE.Box3,
  bMinX: number,
  bMaxX: number,
  bMinZ: number,
  bMaxZ: number,
): boolean {
  return a.max.x >= bMinX && a.min.x <= bMaxX && a.max.z >= bMinZ && a.min.z <= bMaxZ;
}

function enforceDeskClearance(
  obj: THREE.Object3D,
  localBox: THREE.Box3,
  outWorldBox: THREE.Box3,
  deskY: number,
  deskZ: number,
  paperWorldBox: THREE.Box3 | null,
  margin: number,
): void {
  computeWorldBoxFromLocal(obj, localBox, outWorldBox);

  let floorY = -Infinity;

  // Check walnut table top
  if (
    boxesOverlapXZ(
      outWorldBox,
      TABLE_LOCAL_BOUNDS.minX,
      TABLE_LOCAL_BOUNDS.maxX,
      TABLE_LOCAL_BOUNDS.minZ + deskZ,
      TABLE_LOCAL_BOUNDS.maxZ + deskZ,
    )
  ) {
    floorY = Math.max(floorY, deskY + DESK_SURFACE_Y);
  }

  // Check raised leather desk pad top
  if (
    boxesOverlapXZ(
      outWorldBox,
      PAD_LOCAL_BOUNDS.minX,
      PAD_LOCAL_BOUNDS.maxX,
      PAD_LOCAL_BOUNDS.minZ + deskZ,
      PAD_LOCAL_BOUNDS.maxZ + deskZ,
    )
  ) {
    floorY = Math.max(floorY, deskY + PAD_TOP_Y);
  }

  // Check floral paper stack top when object hovers over paper footprint
  if (
    paperWorldBox &&
    boxesOverlapXZ(
      outWorldBox,
      paperWorldBox.min.x,
      paperWorldBox.max.x,
      paperWorldBox.min.z,
      paperWorldBox.max.z,
    )
  ) {
    floorY = Math.max(floorY, paperWorldBox.max.y);
  }

  if (floorY > -Infinity && outWorldBox.min.y < floorY + margin) {
    const lift = floorY + margin - outWorldBox.min.y;
    obj.position.y += lift;
    outWorldBox.min.y += lift;
    outWorldBox.max.y += lift;
    obj.updateMatrixWorld(true);
  }
}

function enforceDeviceSeparation(
  phoneGroup: THREE.Object3D,
  phoneWorldBox: THREE.Box3,
  tabletGroup: THREE.Object3D,
  tabletWorldBox: THREE.Box3,
  minGap: number,
): void {
  if (!tabletGroup.visible) return;
  const overlapX =
    phoneWorldBox.max.x + minGap > tabletWorldBox.min.x &&
    phoneWorldBox.min.x - minGap < tabletWorldBox.max.x;
  const overlapY =
    phoneWorldBox.max.y + minGap > tabletWorldBox.min.y &&
    phoneWorldBox.min.y - minGap < tabletWorldBox.max.y;
  if (!overlapX || !overlapY) return;

  // Keep phone in front of tablet along camera Z axis with guaranteed physical gap
  const requiredPhoneMinZ = tabletWorldBox.max.z + minGap;
  if (phoneWorldBox.min.z < requiredPhoneMinZ) {
    const push = requiredPhoneMinZ - phoneWorldBox.min.z;
    const tabletShift = push * 0.65;
    const phoneShift = push * 0.35;
    tabletGroup.position.z -= tabletShift;
    tabletWorldBox.min.z -= tabletShift;
    tabletWorldBox.max.z -= tabletShift;
    tabletGroup.updateMatrixWorld(true);

    phoneGroup.position.z += phoneShift;
    phoneWorldBox.min.z += phoneShift;
    phoneWorldBox.max.z += phoneShift;
    phoneGroup.updateMatrixWorld(true);
  }
}

/**
 * Custom HDR studio environment built with warm tungsten softbox strips,
 * antique-bronze bounce panels, cool slate rim light, and deep espresso floor
 * so brushed metals and cut glass catch cohesive gallery reflections.
 */
function createStudioEnvironment(renderer: THREE.WebGLRenderer): THREE.WebGLRenderTarget {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x0b0a08);

  const disposables: Array<{ dispose: () => void }> = [];
  const addPanel = (
    w: number,
    h: number,
    color: number,
    intensity: number,
    pos: [number, number, number],
    lookAt: [number, number, number] = [0, 0, 0],
  ) => {
    const geo = new THREE.PlaneGeometry(w, h);
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(color).multiplyScalar(intensity),
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(pos[0], pos[1], pos[2]);
    mesh.lookAt(lookAt[0], lookAt[1], lookAt[2]);
    envScene.add(mesh);
    disposables.push(geo, mat);
  };

  // Soft matte gallery softbox panels (rich tonal sculpting without shiny glare)
  addPanel(16, 4.5, 0xe8d8be, 1.15, [0, 8.5, -1.5]);
  // Right antique-bronze key bounce card
  addPanel(7, 8, 0xd4b68c, 0.95, [9.0, 2.2, -3.5]);
  // Left cool slate rim card for subtle warm/cool separation
  addPanel(6, 9, 0x9ab0c8, 0.72, [-9.2, 2.6, -2.5]);
  // Rear narrow rim kicker strip to trace device silhouettes
  addPanel(14, 1.8, 0xe4cfa8, 1.25, [0, 4.2, -9.5]);
  // Soft warm espresso table bounce from below
  addPanel(20, 14, 0x2b1f15, 0.45, [0, -6.5, 0]);
  // Subtle lower accent fill behind side bevels (zero front screen washout)
  addPanel(10, 3.5, 0xa8916e, 0.48, [-4.5, -1.2, -8.0]);

  const envRT = pmrem.fromScene(envScene, 0.035);
  disposables.forEach((d) => d.dispose());
  pmrem.dispose();
  return envRT;
}

/**
 * Alpha-safe cinematic finishing shader: adds subtle animated film grain,
 * gentle shadow richness, and soft optical vignette while keeping transparent
 * pixels around the floating 3D devices completely clear for the rising footer.
 */
const CinemaFinishShader = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    uTime: { value: 0 },
    uGrain: { value: 0.016 },
    uVignette: { value: 0.28 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform float uGrain;
    uniform float uVignette;
    varying vec2 vUv;

    float hash12(vec2 p) {
      vec3 p3 = fract(vec3(p.xyx) * 0.1031);
      p3 += dot(p3, p3.yzx + 33.33);
      return fract((p3.x + p3.y) * p3.z);
    }

    void main() {
      vec4 tex = texture2D(tDiffuse, vUv);
      vec3 col = tex.rgb;

      // Subtle optical edge vignette scaled by alpha & footer blend
      vec2 centered = vUv - 0.5;
      float dist = length(centered * vec2(1.05, 0.96));
      float vig = 1.0 - smoothstep(0.42, 0.95, dist) * uVignette;
      col *= mix(1.0, vig, step(0.01, tex.a));

      // Fine monochrome cinema grain masked strictly inside opaque pixels
      float n = hash12(vUv * 1280.0 + fract(uTime * 1.37) * 97.0) - 0.5;
      col = max(vec3(0.0), col + n * uGrain * tex.a);

      gl_FragColor = vec4(col, tex.a);
    }
  `,
};

interface PenForgeTrailerProps {
  /** Normalized scroll progress [0..1] driving the 8-scene GSAP timeline */
  scrollProgressRef: React.MutableRefObject<number>;
  /** Normalized progress [0..1] as the editorial footer rises behind the 3D devices */
  footerProgressRef: React.MutableRefObject<number>;
  onTimeUpdate: (time: number) => void;
  onWebglError?: () => void;
}

type LayoutMode = 'portrait' | 'tablet' | 'wide';

function getLayoutMode(width: number, height: number) {
  const aspect = width / Math.max(1, height);
  if (aspect < 0.78) {
    return {
      mode: 'portrait' as LayoutMode,
      aspect,
      fov: 40,
      safeW: 0.9,
      safeH: 0.66,
      yBias: -0.58,
    };
  }
  if (aspect < 1.18) {
    return {
      mode: 'tablet' as LayoutMode,
      aspect,
      fov: 38,
      safeW: 0.88,
      safeH: 0.7,
      yBias: -0.28,
    };
  }
  return {
    mode: 'wide' as LayoutMode,
    aspect,
    fov: 34,
    safeW: 0.88,
    safeH: 0.74,
    yBias: -0.06,
  };
}

function computeFitDistance(
  boxW: number,
  boxH: number,
  fovDeg: number,
  aspect: number,
  safeW: number,
  safeH: number,
): number {
  const vHalfTan = Math.tan(THREE.MathUtils.degToRad(fovDeg * 0.5));
  const distH = (boxH * 0.5) / (vHalfTan * safeH);
  const distW = (boxW * 0.5) / (vHalfTan * Math.max(0.35, aspect) * safeW);
  return Math.max(distH, distW);
}

function getSceneFraming(
  t: number,
  mode: LayoutMode,
): { w: number; h: number; cy: number; cx: number; zoomScale: number } {
  if (t < 8) {
    return mode === 'portrait'
      ? { w: 4.8, h: 4.8, cy: 1.55, cx: 0, zoomScale: 1.0 }
      : { w: 9.2, h: 4.8, cy: 1.55, cx: 0.15, zoomScale: 1.02 };
  }
  if (t < 17) {
    return mode === 'portrait'
      ? { w: 2.55, h: 4.8, cy: 2.25, cx: 0, zoomScale: 0.86 }
      : { w: 3.4, h: 4.65, cy: 2.24, cx: 0.42, zoomScale: 0.72 };
  }
  if (t < 25.5) {
    return mode === 'wide'
      ? { w: 5.4, h: 4.65, cy: 2.05, cx: -0.68, zoomScale: 0.78 }
      : { w: 2.6, h: 4.8, cy: 2.18, cx: 0, zoomScale: 0.88 };
  }
  if (t < 36.5) {
    const p = THREE.MathUtils.smoothstep(t, 26.2, 32.2);
    if (mode === 'portrait') {
      return { w: 4.8, h: 4.7, cy: 2.38, cx: 0, zoomScale: THREE.MathUtils.lerp(0.88, 1.0, p) };
    }
    if (mode === 'tablet') {
      return { w: 7.4, h: 4.8, cy: 2.42, cx: 0.15, zoomScale: THREE.MathUtils.lerp(0.86, 1.0, p) };
    }
    return { w: 9.4, h: 4.8, cy: 2.45, cx: 0.45, zoomScale: THREE.MathUtils.lerp(0.78, 1.0, p) };
  }
  if (t < 45.5) {
    return mode === 'portrait'
      ? { w: 5.4, h: 5.0, cy: 0.25, cx: 0, zoomScale: 1.04 }
      : { w: 7.4, h: 4.8, cy: 0.25, cx: 0, zoomScale: 0.96 };
  }
  if (t < 54.5) {
    if (mode === 'portrait') {
      return { w: 4.8, h: 4.7, cy: 2.4, cx: 0, zoomScale: 0.98 };
    }
    if (mode === 'tablet') {
      return { w: 7.6, h: 4.8, cy: 2.42, cx: -0.15, zoomScale: 0.98 };
    }
    return { w: 9.6, h: 4.8, cy: 2.48, cx: -0.35, zoomScale: 0.98 };
  }
  if (t < 63.5) {
    if (mode === 'portrait') {
      return { w: 4.6, h: 4.5, cy: 2.32, cx: 0, zoomScale: 0.88 };
    }
    if (mode === 'tablet') {
      return { w: 7.2, h: 4.6, cy: 2.28, cx: 0.28, zoomScale: 0.88 };
    }
    return { w: 8.6, h: 4.55, cy: 2.2, cx: 0.85, zoomScale: 0.82 };
  }
  // S8: Export Finale — Balanced Wide Showcase (no center icon)
  if (mode === 'portrait') {
    return { w: 4.6, h: 4.6, cy: 2.38, cx: 0, zoomScale: 1.0 };
  }
  if (mode === 'tablet') {
    return { w: 7.2, h: 4.7, cy: 2.4, cx: 0.15, zoomScale: 1.0 };
  }
  return { w: 9.2, h: 4.8, cy: 2.44, cx: 0.35, zoomScale: 1.02 };
}

export function PenForgeTrailer({
  scrollProgressRef,
  footerProgressRef,
  onTimeUpdate,
  onWebglError,
}: PenForgeTrailerProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const onTimeUpdateRef = useRef(onTimeUpdate);
  onTimeUpdateRef.current = onTimeUpdate;
  const onWebglErrorRef = useRef(onWebglError);
  onWebglErrorRef.current = onWebglError;

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const profile = detectPerformanceProfile();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: profile.antialias,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      onWebglErrorRef.current?.();
      return;
    }

    const initW = container.clientWidth || window.innerWidth;
    const initH = container.clientHeight || window.innerHeight;
    let layout = getLayoutMode(initW, initH);

    renderer.setClearColor(0x000000, 0);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.84;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, profile.dprCap));
    renderer.shadowMap.enabled = profile.enableShadows;
    renderer.shadowMap.type = profile.isMobile ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
    // Manual shadow updates prevent re-rendering shadow maps when scene is idle
    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.needsUpdate = profile.enableShadows;
    renderer.setSize(initW, initH);

    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      onWebglErrorRef.current?.();
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost, false);

    // Transparent scene background lets the editorial footer rise cleanly BEHIND the 3D devices!
    const scene = new THREE.Scene();
    scene.background = null;
    scene.fog = new THREE.FogExp2(0x0b0a08, 0.013);

    const envRT = createStudioEnvironment(renderer);
    scene.environment = envRT.texture;
    scene.environmentIntensity = 0.38;

    const camera = new THREE.PerspectiveCamera(layout.fov, initW / initH, 0.1, 100);

    // ── CALM, VELVET SIDE & REAR SCULPTING STUDIO RIG (Zero Shine / Zero Front Washout) ──
    const hemi = new THREE.HemisphereLight(0xb2a898, 0x1e160f, profile.isMobile ? 0.42 : 0.28);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xeed7b6, profile.isMobile ? 1.18 : 1.08);
    keyLight.position.set(9.5, 9.2, -3.2);
    keyLight.castShadow = profile.enableShadows;
    if (profile.enableShadows) {
      keyLight.shadow.mapSize.set(profile.shadowMapSize, profile.shadowMapSize);
      keyLight.shadow.camera.near = 1;
      keyLight.shadow.camera.far = 30;
      const d = 11;
      keyLight.shadow.camera.left = -d;
      keyLight.shadow.camera.right = d;
      keyLight.shadow.camera.top = d;
      keyLight.shadow.camera.bottom = -d;
      keyLight.shadow.bias = -0.00045;
      keyLight.shadow.normalBias = 0.024;
      keyLight.shadow.radius = profile.isMobile ? 2 : 3;
    }
    scene.add(keyLight);

    const sideFill = new THREE.DirectionalLight(0xb4c2d4, profile.isMobile ? 0.48 : 0.42);
    sideFill.position.set(-9.5, 4.8, -2.0);
    scene.add(sideFill);

    const rimLeft = new THREE.DirectionalLight(0xdcc29a, 0.92);
    rimLeft.position.set(-6.4, 5.8, -7.2);
    scene.add(rimLeft);

    const rimRight = new THREE.DirectionalLight(0xcab08a, 0.78);
    rimRight.position.set(6.8, 4.8, -6.8);
    scene.add(rimRight);

    // LTC RectAreaLights enabled on desktop hardware GPUs only (expensive on mobile tile GPUs)
    if (profile.useRectAreaLights) {
      RectAreaLightUniformsLib.init();

      const overheadSoftbox = new THREE.RectAreaLight(0xe8d9c0, 0.72, 14, 5);
      overheadSoftbox.position.set(0, 9.8, -2.8);
      overheadSoftbox.lookAt(0, 1.4, -0.5);
      scene.add(overheadSoftbox);

      const leftRimCard = new THREE.RectAreaLight(0xb8c6d6, 0.42, 5, 7);
      leftRimCard.position.set(-8.6, 3.8, -3.6);
      leftRimCard.lookAt(0, 2.0, 0);
      scene.add(leftRimCard);

      const rightRimCard = new THREE.RectAreaLight(0xd4b68c, 0.48, 7, 4);
      rightRimCard.position.set(7.6, 4.6, -4.4);
      rightRimCard.lookAt(0, 2.0, 0);
      scene.add(rightRimCard);
    }

    let requestRenderRef: () => void = () => {};
    const onAssetReady = () => {
      if (profile.enableShadows) renderer.shadowMap.needsUpdate = true;
      requestRenderRef();
    };

    const assets = createProceduralAssets(renderer, profile, onAssetReady);
    const screenRenderer = new PenForgeScreenRenderer(
      assets.sheetCanvas,
      Math.min(renderer.capabilities.getMaxAnisotropy(), profile.anisotropyCap),
      profile.screenUpdateMinMs,
      onAssetReady,
    );
    const rig = buildStudioRig(
      assets,
      screenRenderer.phoneTexture,
      screenRenderer.tabletTexture,
      profile,
    );
    const baseBackdropOpacities = rig.backdropMaterials.map((m) => m.opacity);

    scene.add(
      rig.backdropGroup,
      rig.parallaxGroup,
      rig.dustPoints,
      rig.deskGroup,
      rig.inkwellGroup,
      rig.paperGroup,
      rig.phoneGroup,
      rig.tabletGroup,
    );

    const camOrbit = { x: -2.4, y: 2.35, lookX: 0 };
    const envMotion = { bx: 0, by: 0, bz: 0, px: 0, pz: 0 };
    const sceneFade = { exposure: 0.84 };

    const phonePose = { x: 0.12, y: PAD_TOP_Y + 0.16, z: 0.35, rx: -Math.PI / 2, ry: 0, rz: 0, s: 1 };
    const tabletPose = { x: -10.5, y: 2.55, z: -2.4, rx: 0, ry: 0.28, rz: 0, s: 0.82 };
    const deskPose = { y: 0, z: 0 };
    const paperPose = { x: 3.3, y: PAD_TOP_Y, z: -0.35, ry: -0.1 };
    const inkPose = { x: -2.75, y: PAD_TOP_Y, z: -1.15 };

    rig.tabletGroup.visible = false;
    rig.appIconGroup.visible = false;

    const tl = gsap.timeline({
      paused: true,
      defaults: { ease: 'power2.inOut' },
    });

    // SCENE 1 (0 -> 8s): Opening — Text BL | Phone lifts cleanly upward off desk before standing upright
    tl.to(camOrbit, { x: 0.55, y: 2.28, lookX: 0.2, duration: 8, ease: 'power1.inOut' }, 0);
    tl.to(phonePose, { y: 2.52, z: 1.05, duration: 2.5, ease: 'power2.out' }, 2.2);
    tl.to(phonePose, { x: 1.45, y: 2.38, rx: 0, ry: -0.18, rz: 0, duration: 4.8, ease: 'power2.inOut' }, 2.8);
    tl.to(envMotion, { bx: -1.6, px: -2.2, duration: 8, ease: 'none' }, 0);

    // SCENE 2 (8 -> 17s): Splash Reveal — Text TL | Phone Center-Right | Tight Macro
    tl.to(deskPose, { y: -7.0, z: -6.5, duration: 2.3, ease: 'power3.inOut' }, 8);
    tl.to(inkPose, { x: -5.8, y: -7.0, z: -6.5, duration: 2.1, ease: 'power3.inOut' }, 8);
    tl.to(paperPose, { x: 6.4, y: -7.0, z: -6.5, duration: 2.1, ease: 'power3.inOut' }, 8);
    tl.to(envMotion, { bx: -3.2, by: 0.6, bz: -1.2, px: -4.2, duration: 9, ease: 'sine.inOut' }, 8);
    tl.to(camOrbit, { x: 0.15, y: 2.32, lookX: 0.35, duration: 2.2 }, 8);
    tl.to(phonePose, { x: 1.18, y: 2.24, z: 1.15, rx: 0, ry: -0.12, rz: 0, s: 1.02, duration: 2.0 }, 8);

    // SCENE 3 (17 -> 25.5s): Library — Text TR | Phone Bottom-Left | Close-Up
    tl.to(
      phonePose,
      { x: -1.55, y: 1.98, z: 0.92, rx: -0.02, ry: Math.PI * 2 + 0.3, rz: 0, s: 1.0, duration: 2.7, ease: 'power3.inOut' },
      17,
    );
    tl.to(envMotion, { bx: 3.4, by: -0.4, bz: 0.4, px: 4.5, duration: 8.5, ease: 'sine.inOut' }, 17);
    tl.to(camOrbit, { x: -0.95, y: 2.15, lookX: -0.45, duration: 2.2 }, 17);
    tl.to(camOrbit, { x: 0.75, duration: 6.2, ease: 'none' }, 19.3);

    // SCENE 4 (25.5 -> 36.5s): Brushes — Text BL | Overlapping Devices Upper-Right | Macro -> Wide
    tl.set(rig.tabletGroup, { visible: true }, 25.2);
    tl.fromTo(
      tabletPose,
      { x: -11.5, y: 4.0, z: -4.2, rx: 0.45, ry: -Math.PI * 0.55, rz: 0.18, s: 0.66 },
      { x: -0.35, y: 2.82, z: -1.05, rx: -0.03, ry: 0.24, rz: 0, s: 0.8, duration: 2.6, ease: 'power3.out' },
      25.4,
    );
    tl.to(
      phonePose,
      { x: 2.45, y: 2.48, z: 0.92, rx: -0.02, ry: Math.PI * 4 - 0.22, rz: 0.01, s: 0.9, duration: 2.6, ease: 'power3.inOut' },
      25.4,
    );
    tl.to(envMotion, { bx: -5.0, by: 0.7, bz: -1.1, px: -6.4, duration: 11, ease: 'sine.inOut' }, 25.5);
    tl.to(camOrbit, { x: -1.45, y: 2.68, lookX: 0.3, duration: 5.2, ease: 'sine.inOut' }, 25.5);
    tl.to(camOrbit, { x: 1.85, y: 2.48, duration: 5.6, ease: 'sine.inOut' }, 30.8);

    // SCENE 5 (36.5 -> 45.5s): Paper to Vector — Phone flattens while hovering above rising desk, then lands flush on pad
    tl.to(tabletPose, { x: -12.5, y: 4.4, z: -5.5, ry: 1.2, duration: 1.8, ease: 'power2.in' }, 36.2);
    tl.set(rig.tabletGroup, { visible: false }, 38.0);
    tl.to(deskPose, { y: 0, z: 0, duration: 2.2, ease: 'power3.out' }, 36.5);
    tl.to(paperPose, { x: -1.62, y: PAD_TOP_Y, z: 0.55, ry: 0.05, duration: 2.1, ease: 'power3.out' }, 36.5);
    tl.to(
      phonePose,
      { x: 1.62, y: 1.45, z: 0.55, rx: -Math.PI / 2, ry: Math.PI * 4, rz: -0.04, s: 0.98, duration: 1.35, ease: 'power2.out' },
      36.5,
    );
    tl.to(
      phonePose,
      { y: PAD_TOP_Y + 0.16, duration: 1.05, ease: 'power3.inOut' },
      37.8,
    );
    tl.to(envMotion, { bx: 0.2, by: -1.2, bz: -1.5, px: 0.4, duration: 9, ease: 'sine.inOut' }, 36.5);
    tl.to(camOrbit, { x: 0, y: 5.8, lookX: 0, duration: 2.4 }, 36.5);
    tl.to(camOrbit, { x: 1.15, y: 4.9, duration: 6.2, ease: 'sine.inOut' }, 39.0);

    // SCENE 6 (45.5 -> 54.5s): Proof & Chats — Tablet glides in from upper-left above desk (never phases through table)
    tl.to(deskPose, { y: -7.2, z: -6.5, duration: 2.0, ease: 'power3.in' }, 45.4);
    tl.to(paperPose, { x: -8.5, y: -7.2, z: -6.5, duration: 1.9, ease: 'power3.in' }, 45.4);
    tl.set(rig.tabletGroup, { visible: true }, 45.4);
    tl.fromTo(
      tabletPose,
      { x: -11.2, y: 3.55, z: -3.6, rx: 0.28, ry: -0.35, rz: 0, s: 0.72 },
      { x: -1.95, y: 2.82, z: -1.0, rx: 0, ry: 0.25, rz: 0, s: 0.82, duration: 2.5, ease: 'power3.out' },
      45.5,
    );
    tl.to(
      phonePose,
      { x: 1.05, y: 2.52, z: 0.95, rx: 0, ry: Math.PI * 6 - 0.2, rz: 0, s: 0.9, duration: 2.5, ease: 'power3.inOut' },
      45.5,
    );
    tl.to(envMotion, { bx: 4.2, by: 0.5, bz: -0.6, px: 5.6, duration: 9, ease: 'sine.inOut' }, 45.5);
    tl.to(camOrbit, { x: -1.45, y: 2.58, lookX: -0.25, duration: 2.4 }, 45.5);
    tl.to(camOrbit, { x: 1.35, y: 2.42, duration: 6.4, ease: 'sine.inOut' }, 48.0);

    // SCENE 7 (54.5 -> 63.5s): Stickers & Icons — Text TL | Overlapping Devices Lower-Right | Macro
    tl.to(
      tabletPose,
      { x: 0.28, y: 2.18, z: -0.95, rx: -0.04, ry: Math.PI * 2 + 0.2, rz: -0.02, s: 0.82, duration: 2.6, ease: 'power3.inOut' },
      54.5,
    );
    tl.to(
      phonePose,
      { x: 2.92, y: 1.98, z: 1.05, rx: 0.02, ry: Math.PI * 8 - 0.26, rz: 0.02, s: 0.92, duration: 2.6, ease: 'power3.inOut' },
      54.5,
    );
    tl.to(envMotion, { bx: -4.0, by: -0.35, bz: 0.3, px: -5.4, duration: 9, ease: 'sine.inOut' }, 54.5);
    tl.to(camOrbit, { x: 1.95, y: 2.42, lookX: 0.55, duration: 4.5, ease: 'sine.inOut' }, 54.5);
    tl.to(camOrbit, { x: -0.95, y: 2.28, duration: 4.5, ease: 'sine.inOut' }, 59.0);

    // SCENE 8 (63.5 -> 72s): Export Finale — Text BL | Clean Two-Device Upper-Right | Wide (NO center icon)
    tl.to(
      tabletPose,
      { x: -0.55, y: 2.74, z: -0.68, rx: 0, ry: Math.PI * 2 + 0.16, rz: 0, s: 0.84, duration: 2.4, ease: 'power3.inOut' },
      63.5,
    );
    tl.to(
      phonePose,
      { x: 2.48, y: 2.55, z: 0.65, rx: 0, ry: Math.PI * 8 - 0.16, rz: 0, s: 0.94, duration: 2.4, ease: 'power3.inOut' },
      63.5,
    );
    tl.to(envMotion, { bx: 0, by: 0.2, bz: -0.9, px: 0, duration: 8.5, ease: 'power2.inOut' }, 63.5);
    tl.to(camOrbit, { x: 0.2, y: 2.52, lookX: 0.25, duration: 8.0, ease: 'power1.inOut' }, 63.5);
    tl.to(sceneFade, { exposure: 0.82, duration: 2.2, ease: 'power2.in' }, 69.8);

    // ── HDR MSAA EFFECT COMPOSER (Desktop Hardware GPUs Only; Disabled on Mobile/Low) ──
    let composer: EffectComposer | null = null;
    let composerTarget: THREE.WebGLRenderTarget | null = null;
    let bloomPass: UnrealBloomPass | null = null;
    let cinemaPass: ShaderPass | null = null;
    let outputPass: OutputPass | null = null;

    if (profile.usePostProcessing) {
      const gl2 = renderer.getContext();
      const supportsMsaa =
        typeof WebGL2RenderingContext !== 'undefined' && gl2 instanceof WebGL2RenderingContext;
      const dpr = Math.min(window.devicePixelRatio || 1, profile.dprCap);
      composerTarget = new THREE.WebGLRenderTarget(initW * dpr, initH * dpr, {
        type: THREE.HalfFloatType,
        samples: supportsMsaa ? 4 : 0,
        minFilter: THREE.LinearFilter,
        magFilter: THREE.LinearFilter,
      });

      composer = new EffectComposer(renderer, composerTarget);
      composer.setPixelRatio(dpr);
      composer.setSize(initW, initH);

      const renderPass = new RenderPass(scene, camera);
      renderPass.clearAlpha = 0;
      renderPass.clearColor = new THREE.Color(0x000000);
      composer.addPass(renderPass);

      bloomPass = new UnrealBloomPass(
        new THREE.Vector2(Math.max(1, Math.floor(initW / 2)), Math.max(1, Math.floor(initH / 2))),
        0.04, // ultra-restrained so bright screens and paper never wash out
        0.22,
        1.85, // high HDR threshold — UI screens and parchment paper stay sharp & matte
      );
      composer.addPass(bloomPass);

      cinemaPass = new ShaderPass(CinemaFinishShader);
      composer.addPass(cinemaPass);

      outputPass = new OutputPass();
      composer.addPass(outputPass);

      renderer.compile(scene, camera);
    }

    // ── THROTTLED RESIZE, PASSIVE INPUT & VISIBILITY-AWARE ON-DEMAND RENDER LOOP ──
    let frameId = 0;
    let resizeRafId = 0;
    let disposed = false;
    let loopActive = false;
    let dirty = true;
    let isHidden = typeof document !== 'undefined' ? document.hidden : false;
    let currentTime = 0;
    let prevTime = 0;
    let smoothVelocity = 0;
    let footerBlend = 0;
    let lastReport = 0;
    let lastShadowTime = -1;
    let lastShadowDeskY = -99;
    let smoothDist = 11.0;
    let smoothLookX = 0;
    let smoothLookY = 1.6;
    let smoothLookZ = 0;
    let posesInitialized = false;
    const smoothPhone = { x: 0.12, y: PAD_TOP_Y + 0.16, z: 0.35, rx: -Math.PI / 2, ry: 0, rz: 0, s: 1 };
    const smoothTablet = { x: -10.5, y: 2.55, z: -2.4, rx: 0, ry: 0.28, rz: 0, s: 0.82 };
    const clock = new THREE.Clock();

    function scheduleNextFrame() {
      if (disposed || isHidden || loopActive) return;
      loopActive = true;
      if (profile.isSoftwareGl) {
        afterDraw(() => {
          loopActive = false;
          tick();
        });
      } else {
        frameId = requestAnimationFrame(() => {
          loopActive = false;
          tick();
        });
      }
    }

    function requestRender() {
      dirty = true;
      if (!isHidden && !disposed && !loopActive) {
        // Clamp clock delta cleanly when waking from idle so animations never jump
        clock.getDelta();
        scheduleNextFrame();
      }
    }
    requestRenderRef = requestRender;

    const applyResize = () => {
      resizeRafId = 0;
      if (!container || disposed) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      const dpr = Math.min(window.devicePixelRatio || 1, profile.dprCap);
      layout = getLayoutMode(w, h);
      camera.fov = layout.fov;
      camera.aspect = layout.aspect;
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(dpr);
      renderer.setSize(w, h);
      rig.dustMaterial.uniforms.uPixelRatio.value = dpr;
      if (composer) {
        composer.setPixelRatio(dpr);
        composer.setSize(w, h);
      }
      if (bloomPass) {
        bloomPass.resolution.set(Math.max(1, Math.floor(w / 2)), Math.max(1, Math.floor(h / 2)));
      }
      requestRender();
    };

    const handleResize = () => {
      if (resizeRafId) return;
      resizeRafId = requestAnimationFrame(applyResize);
    };
    window.addEventListener('resize', handleResize, { passive: true });
    const resizeObserver =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(handleResize) : null;
    resizeObserver?.observe(container);

    // Subtle pointer parallax micro-interaction (weighted studio camera feel, passive)
    const pointerTarget = { x: 0, y: 0 };
    const pointerSmooth = { x: 0, y: 0 };
    const handlePointerMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      pointerTarget.x = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
      pointerTarget.y = (e.clientY / Math.max(1, window.innerHeight)) * 2 - 1;
      requestRender();
    };
    const handlePointerLeave = () => {
      pointerTarget.x = 0;
      pointerTarget.y = 0;
      requestRender();
    };
    const handleScrollOrTouch = () => {
      requestRender();
    };
    const handleVisibilityChange = () => {
      isHidden = document.hidden;
      if (isHidden) {
        cancelAnimationFrame(frameId);
        clearTimeout(frameId);
        loopActive = false;
      } else {
        clock.getDelta();
        requestRender();
      }
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('scroll', handleScrollOrTouch, { passive: true });
    window.addEventListener('touchstart', handleScrollOrTouch, { passive: true });
    window.addEventListener('touchmove', handleScrollOrTouch, { passive: true });
    document.addEventListener('pointerleave', handlePointerLeave);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (!gl || typeof gl.fenceSync !== 'function') {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed || isHidden) {
          loopActive = false;
          if (sync) gl.deleteSync(sync);
          return;
        }
        const status = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (status === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function tick() {
      if (disposed || isHidden) return;
      const nowMs = performance.now();
      const dt = Math.min(0.05, clock.getDelta());
      const elapsed = clock.elapsedTime;

      const targetTime = Math.max(0, Math.min(1, scrollProgressRef.current)) * TRAILER_DURATION;
      prevTime = currentTime;
      currentTime = THREE.MathUtils.damp(currentTime, targetTime, profile.isMobile ? 6.2 : 4.2, dt);
      const rawVel = dt > 0.0001 ? THREE.MathUtils.clamp((currentTime - prevTime) / dt, -24, 24) : 0;
      smoothVelocity = THREE.MathUtils.damp(smoothVelocity, rawVel, 5.5, dt);

      const targetFooter = Math.max(0, Math.min(1, footerProgressRef.current));
      footerBlend = THREE.MathUtils.damp(footerBlend, targetFooter, profile.isMobile ? 6.2 : 4.8, dt);

      pointerSmooth.x = THREE.MathUtils.damp(pointerSmooth.x, pointerTarget.x, 3.8, dt);
      pointerSmooth.y = THREE.MathUtils.damp(pointerSmooth.y, pointerTarget.y, 3.8, dt);

      tl.seek(currentTime, false);

      // Fade seamless studio cyclorama & warm dust smoothly out as the footer rises behind the 3D devices!
      const bgAlpha = THREE.MathUtils.clamp(1 - footerBlend * 1.9, 0, 1);
      rig.backdropGroup.visible = bgAlpha > 0.01;
      rig.parallaxGroup.visible = bgAlpha > 0.01;
      rig.dustPoints.visible = bgAlpha > 0.01;
      rig.dustMaterial.uniforms.uTime.value = elapsed;
      rig.dustMaterial.uniforms.uOpacity.value = bgAlpha;
      for (let i = 0; i < rig.backdropMaterials.length; i++) {
        rig.backdropMaterials[i].opacity = baseBackdropOpacities[i] * bgAlpha;
      }

      rig.backdropGroup.position.set(envMotion.bx, envMotion.by, envMotion.bz);
      rig.parallaxGroup.position.set(envMotion.px, envMotion.by * 0.45, envMotion.pz);

      rig.deskGroup.position.set(0, deskPose.y, deskPose.z);
      rig.paperGroup.position.set(paperPose.x, paperPose.y, paperPose.z);
      rig.paperGroup.rotation.set(0, paperPose.ry, 0);
      rig.inkwellGroup.position.set(inkPose.x, inkPose.y, inkPose.z);

      const isPortrait = layout.mode === 'portrait';
      const isTablet = layout.mode === 'tablet';
      const inBrushScene = currentTime >= 25.4 && currentTime < 36.4;
      const inProofScene = currentTime >= 45.4 && currentTime < 54.4;
      const inStickerScene = currentTime >= 54.4 && currentTime < 63.4;
      const inFinale = currentTime >= 63.4;
      const inDualScene = inBrushScene || inProofScene || inStickerScene;
      const inSoloFront = currentTime >= 8 && currentTime < 25.4;

      let px = phonePose.x;
      let py = phonePose.y;
      let pz = phonePose.z;
      let pry = phonePose.ry;
      let ps = phonePose.s;

      let tx = tabletPose.x;
      let ty = tabletPose.y;
      let tz = tabletPose.z;
      let tryRot = tabletPose.ry;
      let ts = tabletPose.s;

      if (isPortrait) {
        if (inDualScene || inFinale) {
          const flipSide = inProofScene;
          tx = flipSide ? 0.58 : -0.58;
          ty = inStickerScene ? 2.86 : 3.0;
          tz = -1.05;
          ts = inFinale ? 0.68 : inStickerScene ? 0.72 : 0.7;
          const baseTabTurns = Math.round(tabletPose.ry / (Math.PI * 2)) * Math.PI * 2;
          tryRot = baseTabTurns + (flipSide ? -0.26 : 0.26);

          px = flipSide ? -0.92 : 0.92;
          py = inStickerScene ? 2.02 : 2.12;
          pz = 0.96;
          ps = inFinale ? 0.8 : inStickerScene ? 0.84 : 0.82;
          const basePhoneTurns = Math.round(phonePose.ry / (Math.PI * 2)) * Math.PI * 2;
          pry = basePhoneTurns + (flipSide ? 0.18 : -0.18);
        } else if (inSoloFront) {
          px = 0;
          py = 2.28;
          pz = 0.95;
        }
      } else if (isTablet) {
        if (inDualScene) {
          tx = tabletPose.x * 0.78;
          px = phonePose.x * 0.78;
          tz = -0.95;
          pz = 0.92;
          ts = 0.74;
          ps = 0.86;
        } else if (inFinale) {
          tx = -0.48;
          px = 1.98;
          tz = -0.78;
          pz = 0.72;
          ts = 0.76;
          ps = 0.86;
        } else if (inSoloFront) {
          px = currentTime < 17 ? 0.45 : -0.55;
        }
      }

      // Reduce device sizes cleanly so both hover gracefully ABOVE the Motion Footer marquee & CTA!
      if (footerBlend > 0.001) {
        const fb = THREE.MathUtils.smoothstep(footerBlend, 0, 1);
        const fTabTurns = Math.round(tabletPose.ry / (Math.PI * 2)) * Math.PI * 2;
        const fPhoneTurns = Math.round(phonePose.ry / (Math.PI * 2)) * Math.PI * 2;

        if (isPortrait) {
          tx = THREE.MathUtils.lerp(tx, -0.42, fb);
          ty = THREE.MathUtils.lerp(ty, 2.86, fb);
          tz = THREE.MathUtils.lerp(tz, -0.82, fb);
          tryRot = THREE.MathUtils.lerp(tryRot, fTabTurns + 0.24, fb);
          ts = THREE.MathUtils.lerp(ts, 0.38, fb);

          px = THREE.MathUtils.lerp(px, 0.56, fb);
          py = THREE.MathUtils.lerp(py, 2.38, fb);
          pz = THREE.MathUtils.lerp(pz, 0.78, fb);
          pry = THREE.MathUtils.lerp(pry, fPhoneTurns - 0.16, fb);
          ps = THREE.MathUtils.lerp(ps, 0.46, fb);
        } else if (isTablet) {
          tx = THREE.MathUtils.lerp(tx, -0.96, fb);
          ty = THREE.MathUtils.lerp(ty, 2.68, fb);
          tz = THREE.MathUtils.lerp(tz, -0.62, fb);
          tryRot = THREE.MathUtils.lerp(tryRot, fTabTurns + 0.16, fb);
          ts = THREE.MathUtils.lerp(ts, 0.44, fb);

          px = THREE.MathUtils.lerp(px, 1.15, fb);
          py = THREE.MathUtils.lerp(py, 2.58, fb);
          pz = THREE.MathUtils.lerp(pz, 0.62, fb);
          pry = THREE.MathUtils.lerp(pry, fPhoneTurns - 0.16, fb);
          ps = THREE.MathUtils.lerp(ps, 0.5, fb);
        } else {
          tx = THREE.MathUtils.lerp(tx, -1.15, fb);
          ty = THREE.MathUtils.lerp(ty, 2.66, fb);
          tz = THREE.MathUtils.lerp(tz, -0.6, fb);
          tryRot = THREE.MathUtils.lerp(tryRot, fTabTurns + 0.15, fb);
          ts = THREE.MathUtils.lerp(ts, 0.48, fb);

          px = THREE.MathUtils.lerp(px, 1.32, fb);
          py = THREE.MathUtils.lerp(py, 2.58, fb);
          pz = THREE.MathUtils.lerp(pz, 0.6, fb);
          pry = THREE.MathUtils.lerp(pry, fPhoneTurns - 0.15, fb);
          ps = THREE.MathUtils.lerp(ps, 0.54, fb);
        }
      }

      if (!posesInitialized) {
        Object.assign(smoothPhone, { x: px, y: py, z: pz, rx: phonePose.rx, ry: pry, rz: phonePose.rz, s: ps });
        Object.assign(smoothTablet, { x: tx, y: ty, z: tz, rx: tabletPose.rx, ry: tryRot, rz: tabletPose.rz, s: ts });
        posesInitialized = true;
      } else {
        const poseLambda = profile.isMobile ? 9.0 : 7.2;
        smoothPhone.x = THREE.MathUtils.damp(smoothPhone.x, px, poseLambda, dt);
        smoothPhone.y = THREE.MathUtils.damp(smoothPhone.y, py, poseLambda, dt);
        smoothPhone.z = THREE.MathUtils.damp(smoothPhone.z, pz, poseLambda, dt);
        smoothPhone.rx = THREE.MathUtils.damp(smoothPhone.rx, phonePose.rx, poseLambda, dt);
        smoothPhone.ry = THREE.MathUtils.damp(smoothPhone.ry, pry, poseLambda, dt);
        smoothPhone.rz = THREE.MathUtils.damp(smoothPhone.rz, phonePose.rz, poseLambda, dt);
        smoothPhone.s = THREE.MathUtils.damp(smoothPhone.s, ps, poseLambda, dt);

        smoothTablet.x = THREE.MathUtils.damp(smoothTablet.x, tx, poseLambda, dt);
        smoothTablet.y = THREE.MathUtils.damp(smoothTablet.y, ty, poseLambda, dt);
        smoothTablet.z = THREE.MathUtils.damp(smoothTablet.z, tz, poseLambda, dt);
        smoothTablet.rx = THREE.MathUtils.damp(smoothTablet.rx, tabletPose.rx, poseLambda, dt);
        smoothTablet.ry = THREE.MathUtils.damp(smoothTablet.ry, tryRot, poseLambda, dt);
        smoothTablet.rz = THREE.MathUtils.damp(smoothTablet.rz, tabletPose.rz, poseLambda, dt);
        smoothTablet.s = THREE.MathUtils.damp(smoothTablet.s, ts, poseLambda, dt);
      }

      // Subtle breathing float + damped pointer tilt (disabled on desk and reduced-motion/mobile idle)
      const inOverhead = currentTime >= 36.5 && currentTime < 45.4;
      const onDesk = currentTime < 2.2 || inOverhead;
      const hoverWeight = onDesk || profile.prefersReducedMotion || profile.onDemandIdle ? 0 : 1;
      const pointerWeight = 1 - footerBlend * 0.85;
      const phoneBreathY = Math.sin(elapsed * 0.95) * 0.045 * hoverWeight;
      const phoneTiltY = pointerSmooth.x * 0.095 * pointerWeight * hoverWeight;
      const phoneTiltX = pointerSmooth.y * 0.045 * pointerWeight * hoverWeight;
      const tabBreathY = Math.sin(elapsed * 0.82 + 1.4) * 0.05 * hoverWeight;
      const tabTiltY = pointerSmooth.x * 0.065 * pointerWeight * hoverWeight;
      const tabTiltX = pointerSmooth.y * 0.032 * pointerWeight * hoverWeight;

      rig.phoneGroup.position.set(smoothPhone.x, smoothPhone.y + phoneBreathY, smoothPhone.z);
      rig.phoneGroup.rotation.set(
        smoothPhone.rx + phoneTiltX,
        smoothPhone.ry + phoneTiltY,
        smoothPhone.rz,
      );
      rig.phoneGroup.scale.setScalar(smoothPhone.s);

      rig.tabletGroup.position.set(smoothTablet.x, smoothTablet.y + tabBreathY, smoothTablet.z);
      rig.tabletGroup.rotation.set(
        smoothTablet.rx + tabTiltX,
        smoothTablet.ry + tabTiltY,
        smoothTablet.rz,
      );
      rig.tabletGroup.scale.setScalar(smoothTablet.s);

      // ── REAL-TIME PHYSICAL NON-INTERSECTION CONSTRAINTS ──
      enforceDeskClearance(
        rig.paperGroup,
        rig.paperLocalBox,
        _paperWorldBox,
        deskPose.y,
        deskPose.z,
        null,
        0.0,
      );
      enforceDeskClearance(
        rig.inkwellGroup,
        rig.inkwellLocalBox,
        _inkWorldBox,
        deskPose.y,
        deskPose.z,
        null,
        0.0,
      );
      enforceDeskClearance(
        rig.phoneGroup,
        rig.phoneLocalBox,
        _phoneWorldBox,
        deskPose.y,
        deskPose.z,
        _paperWorldBox,
        0.006,
      );
      if (rig.tabletGroup.visible) {
        enforceDeskClearance(
          rig.tabletGroup,
          rig.tabletLocalBox,
          _tabletWorldBox,
          deskPose.y,
          deskPose.z,
          _paperWorldBox,
          0.015,
        );
      }
      enforceDeviceSeparation(
        rig.phoneGroup,
        _phoneWorldBox,
        rig.tabletGroup,
        _tabletWorldBox,
        0.2,
      );

      // Compute camera distance & lower lookY during footer so compact devices float cleanly ABOVE footer marquee
      const framing = getSceneFraming(currentTime, layout.mode);
      const baseFitDist =
        computeFitDistance(
          framing.w,
          framing.h,
          layout.fov,
          layout.aspect,
          layout.safeW,
          layout.safeH,
        ) * framing.zoomScale;
      const footerFitDist = isPortrait ? 12.8 : isTablet ? 12.2 : 12.6;
      const targetDist = THREE.MathUtils.lerp(baseFitDist, footerFitDist, footerBlend);
      smoothDist = THREE.MathUtils.damp(smoothDist, targetDist, profile.isMobile ? 6.2 : 4.4, dt);

      const baseLookX = isPortrait ? 0 : framing.cx + camOrbit.lookX * 0.25;
      const baseLookY = framing.cy + layout.yBias;
      const footerLookY = isPortrait ? 0.92 : isTablet ? 0.78 : 0.72;
      const targetLookX = THREE.MathUtils.lerp(baseLookX, 0, footerBlend);
      const targetLookY = THREE.MathUtils.lerp(baseLookY, footerLookY, footerBlend);
      const targetLookZ = inOverhead ? (isPortrait ? -1.4 : -1.05) : 0;
      smoothLookX = THREE.MathUtils.damp(smoothLookX, targetLookX, profile.isMobile ? 6.2 : 4.4, dt);
      smoothLookY = THREE.MathUtils.damp(smoothLookY, targetLookY, profile.isMobile ? 6.2 : 4.4, dt);
      smoothLookZ = THREE.MathUtils.damp(smoothLookZ, targetLookZ, profile.isMobile ? 6.2 : 4.4, dt);

      const elevY = inOverhead
        ? smoothLookY + smoothDist * 0.62
        : THREE.MathUtils.lerp(smoothLookY + (camOrbit.y - framing.cy) * 0.42 + 0.14, smoothLookY + 0.45, footerBlend);

      const camParallaxX = pointerSmooth.x * (isPortrait ? 0.08 : 0.36) * pointerWeight * hoverWeight;
      const camParallaxY = -pointerSmooth.y * (isPortrait ? 0.05 : 0.22) * pointerWeight * hoverWeight;
      const camBreathX = Math.sin(elapsed * 0.38) * 0.05 * (1 - footerBlend * 0.5) * hoverWeight;
      const camBreathY = Math.cos(elapsed * 0.29) * 0.035 * (1 - footerBlend * 0.5) * hoverWeight;

      camera.position.set(
        smoothLookX + camOrbit.x * (isPortrait ? 0.22 : 0.68) * (1 - footerBlend * 0.9) + camParallaxX + camBreathX,
        elevY + camParallaxY + camBreathY,
        smoothDist * (inOverhead ? 0.86 : 1.0),
      );
      camera.lookAt(smoothLookX, smoothLookY, smoothLookZ);
      const bankRoll = THREE.MathUtils.clamp(smoothVelocity * 0.0012, -0.016, 0.016) * (1 - footerBlend);
      camera.rotation.z += bankRoll;

      renderer.toneMappingExposure = sceneFade.exposure;

      screenRenderer.update(currentTime, nowMs);

      // Update shadows manually only when desk is visible and poses changed
      if (
        profile.enableShadows &&
        deskPose.y > -5.5 &&
        (Math.abs(currentTime - lastShadowTime) > 0.015 || Math.abs(deskPose.y - lastShadowDeskY) > 0.01)
      ) {
        renderer.shadowMap.needsUpdate = true;
        lastShadowTime = currentTime;
        lastShadowDeskY = deskPose.y;
      }

      if (composer && cinemaPass) {
        cinemaPass.uniforms.uTime.value = elapsed;
        cinemaPass.uniforms.uVignette.value = 0.18 * bgAlpha;
        cinemaPass.uniforms.uGrain.value = 0.011 * Math.max(0.2, bgAlpha);
        composer.render();
      } else {
        renderer.render(scene, camera);
      }

      if (nowMs - lastReport > 55) {
        lastReport = nowMs;
        onTimeUpdateRef.current(currentTime);
      }

      // Check whether any damped animation is still settling
      const stillSettling =
        Math.abs(targetTime - currentTime) > 0.012 ||
        Math.abs(targetFooter - footerBlend) > 0.003 ||
        Math.abs(pointerTarget.x - pointerSmooth.x) > 0.004 ||
        Math.abs(pointerTarget.y - pointerSmooth.y) > 0.004 ||
        Math.abs(targetDist - smoothDist) > 0.012 ||
        Math.abs(px - smoothPhone.x) > 0.004 ||
        Math.abs(py - smoothPhone.y) > 0.004 ||
        Math.abs(tx - smoothTablet.x) > 0.004 ||
        Math.abs(ty - smoothTablet.y) > 0.004 ||
        dirty;
      dirty = false;

      // On mobile/low profiles, pause RAF completely when idle to eliminate battery drain & lag
      if (!profile.onDemandIdle || stillSettling) {
        scheduleNextFrame();
      }
    }

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      cancelAnimationFrame(resizeRafId);
      clearTimeout(frameId);
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('scroll', handleScrollOrTouch);
      window.removeEventListener('touchstart', handleScrollOrTouch);
      window.removeEventListener('touchmove', handleScrollOrTouch);
      document.removeEventListener('pointerleave', handlePointerLeave);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      resizeObserver?.disconnect();
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      tl.kill();
      bloomPass?.dispose();
      cinemaPass?.dispose();
      outputPass?.dispose();
      composerTarget?.dispose();
      composer?.dispose();
      envRT.dispose();
      screenRenderer.dispose();
      assets.dispose();
      rig.disposables.forEach((d) => d.dispose());
      renderer.dispose();
    };
  }, [scrollProgressRef, footerProgressRef]);

  return (
    <div
      ref={mountRef}
      className="w-full h-full fixed inset-0 z-20 pointer-events-none"
      aria-label="PenForge 3D realistic studio scene"
    />
  );
}
