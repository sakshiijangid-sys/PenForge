import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { PerformanceProfile } from './performanceProfile';
import type { ProceduralTexturePack } from './proceduralAssets';

export const DESK_SURFACE_Y = 0.0;
export const PAD_TOP_Y = 0.042;
export const PAD_LOCAL_BOUNDS = {
  minX: -4.56,
  maxX: 5.26,
  minZ: -2.86,
  maxZ: 3.06,
};
export const TABLE_LOCAL_BOUNDS = {
  minX: -14.0,
  maxX: 14.0,
  minZ: -10.1,
  maxZ: 8.9,
};

export interface StudioRig {
  deskGroup: THREE.Group;
  backdropGroup: THREE.Group;
  parallaxGroup: THREE.Group;
  wallMat: THREE.MeshBasicMaterial;
  slatMat: THREE.MeshStandardMaterial;
  padMat: THREE.MeshStandardMaterial;
  backdropMaterials: Array<THREE.MeshBasicMaterial | THREE.MeshStandardMaterial>;
  inkwellGroup: THREE.Group;
  quillGroup: THREE.Group;
  paperGroup: THREE.Group;
  paperLocalBox: THREE.Box3;
  inkwellLocalBox: THREE.Box3;
  phoneGroup: THREE.Group;
  phoneLocalBox: THREE.Box3;
  phoneScreenMesh: THREE.Mesh;
  tabletGroup: THREE.Group;
  tabletLocalBox: THREE.Box3;
  tabletScreenMesh: THREE.Mesh;
  appIconGroup: THREE.Group;
  dustPoints: THREE.Points;
  dustMaterial: THREE.ShaderMaterial;
  disposables: Array<{ dispose: () => void }>;
}

function makeRoundedRectShape(w: number, h: number, r: number): THREE.Shape {
  const s = new THREE.Shape();
  const x = -w / 2;
  const y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

function normalizeFaceUVs(geo: THREE.BufferGeometry, w: number, h: number): void {
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  if (!pos || !uv) return;
  for (let i = 0; i < pos.count; i++) {
    const px = pos.getX(i);
    const py = pos.getY(i);
    uv.setXY(i, px / w + 0.5, py / h + 0.5);
  }
  uv.needsUpdate = true;
}

export function buildStudioRig(
  assets: ProceduralTexturePack,
  phoneTexture: THREE.CanvasTexture,
  tabletTexture: THREE.CanvasTexture,
  profile: PerformanceProfile,
): StudioRig {
  const disposables: Array<{ dispose: () => void }> = [];
  const isLowPoly = profile.geometryQuality === 'low';
  const usePhysical = profile.usePhysicalMaterials;
  const curveSegs = isLowPoly ? 10 : 22;
  const bevelSegs = isLowPoly ? 2 : 4;

  // Shared calibrated PBR material palette (dark satin anodized finish — crisp, low glare)
  const bronzeMat = usePhysical
    ? new THREE.MeshPhysicalMaterial({
        color: 0x997d56,
        metalness: 0.88,
        roughness: 0.56,
        roughnessMap: assets.metalRoughness,
        bumpMap: assets.metalBump,
        bumpScale: 0.004,
        clearcoat: 0.1,
        clearcoatRoughness: 0.42,
        envMapIntensity: 0.46,
        anisotropy: profile.isSoftwareGl ? 0 : 0.55,
        anisotropyRotation: Math.PI / 2,
      })
    : new THREE.MeshStandardMaterial({
        color: 0x997d56,
        metalness: 0.82,
        roughness: 0.56,
        roughnessMap: assets.metalRoughness,
        envMapIntensity: 0.46,
      });

  const obsidianFrameMat = usePhysical
    ? new THREE.MeshPhysicalMaterial({
        color: 0x110f0d,
        metalness: 0.84,
        roughness: 0.5,
        roughnessMap: assets.metalRoughness,
        bumpMap: assets.metalBump,
        bumpScale: 0.0025,
        clearcoat: 0.22,
        clearcoatRoughness: 0.36,
        envMapIntensity: 0.4,
        anisotropy: profile.isSoftwareGl ? 0 : 0.28,
      })
    : new THREE.MeshStandardMaterial({
        color: 0x110f0d,
        metalness: 0.78,
        roughness: 0.5,
        roughnessMap: assets.metalRoughness,
        envMapIntensity: 0.4,
      });

  const backGlassMat = usePhysical
    ? new THREE.MeshPhysicalMaterial({
        color: 0x0b0a08,
        metalness: 0.28,
        roughness: 0.28,
        roughnessMap: assets.metalRoughness,
        clearcoat: 0.42,
        clearcoatRoughness: 0.2,
        envMapIntensity: 0.36,
      })
    : new THREE.MeshStandardMaterial({
        color: 0x0b0a08,
        metalness: 0.25,
        roughness: 0.32,
        envMapIntensity: 0.36,
      });

  // Ultra-subtle grazing-angle Fresnel glass whisper (desktop only — skipped on mobile for zero overdraw)
  const glassFilmMat = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(0xe8d8be) },
      uStrength: { value: 0.032 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vNormalW;
      varying vec3 vViewDir;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vNormalW = normalize(mat3(modelMatrix) * normal);
        vViewDir = normalize(cameraPosition - worldPos.xyz);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uStrength;
      varying vec3 vNormalW;
      varying vec3 vViewDir;
      varying vec2 vUv;
      void main() {
        float ndv = max(dot(normalize(vNormalW), normalize(vViewDir)), 0.0);
        float fresnel = pow(1.0 - ndv, 4.5);
        float edgeBezel = smoothstep(0.45, 0.50, max(abs(vUv.x - 0.5), abs(vUv.y - 0.5)));
        float alpha = (fresnel * 0.65 + edgeBezel * 0.12) * uStrength;
        gl_FragColor = vec4(uColor, clamp(alpha, 0.0, 0.05));
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const shadowMat = new THREE.MeshBasicMaterial({
    map: assets.contactShadowMap,
    transparent: true,
    opacity: 0.64,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  disposables.push(bronzeMat, obsidianFrameMat, backGlassMat, glassFilmMat, shadowMat);

  // ── 1. SEAMLESS MINIMAL STUDIO CYCLORAMA (Zero Clutter, Soft Flagship Sweep) ──
  const backdropGroup = new THREE.Group();
  const backdropMaterials: Array<THREE.MeshBasicMaterial | THREE.MeshStandardMaterial> = [];

  // Smooth procedural tonal studio sweep (warm espresso-bronze horizon glow -> obsidian edges)
  const cycSize = isLowPoly ? 512 : 1024;
  const cycCanvas = document.createElement('canvas');
  cycCanvas.width = cycSize;
  cycCanvas.height = cycSize;
  const cctx = cycCanvas.getContext('2d');
  if (cctx) {
    cctx.save();
    if (cycSize !== 1024) {
      cctx.scale(cycSize / 1024, cycSize / 1024);
    }
    cctx.fillStyle = '#0a0908';
    cctx.fillRect(0, 0, 1024, 1024);

    // Broad soft warm gallery pool centered behind hardware
    const mainPool = cctx.createRadialGradient(512, 430, 40, 512, 470, 520);
    mainPool.addColorStop(0.0, 'rgba(46, 37, 29, 0.96)');
    mainPool.addColorStop(0.34, 'rgba(28, 23, 18, 0.94)');
    mainPool.addColorStop(0.68, 'rgba(16, 13, 10, 0.97)');
    mainPool.addColorStop(1.0, 'rgba(10, 9, 8, 1.0)');
    cctx.fillStyle = mainPool;
    cctx.fillRect(0, 0, 1024, 1024);

    // Gentle warm horizon sheen along lower sweep curve
    const floorPool = cctx.createRadialGradient(512, 740, 20, 512, 760, 460);
    floorPool.addColorStop(0.0, 'rgba(168, 142, 106, 0.10)');
    floorPool.addColorStop(0.45, 'rgba(98, 80, 58, 0.05)');
    floorPool.addColorStop(1.0, 'rgba(10, 9, 8, 0.0)');
    cctx.fillStyle = floorPool;
    cctx.fillRect(0, 0, 1024, 1024);

    // Soft upper studio key halo (zero banding)
    const topHalo = cctx.createRadialGradient(640, 260, 10, 640, 260, 420);
    topHalo.addColorStop(0.0, 'rgba(203, 178, 138, 0.07)');
    topHalo.addColorStop(1.0, 'rgba(203, 178, 138, 0.0)');
    cctx.fillStyle = topHalo;
    cctx.fillRect(0, 0, 1024, 1024);
    cctx.restore();
  }
  const cycTex = new THREE.CanvasTexture(cycCanvas);
  cycTex.colorSpace = THREE.SRGBColorSpace;
  cycTex.generateMipmaps = false;
  cycTex.minFilter = THREE.LinearFilter;
  cycTex.magFilter = THREE.LinearFilter;
  cycTex.needsUpdate = true;

  // Slightly concave seamless cyclorama screen spanning full camera travel
  const wallGeo = new THREE.PlaneGeometry(66, 30, isLowPoly ? 16 : 28, isLowPoly ? 10 : 16);
  const wp = wallGeo.attributes.position;
  for (let i = 0; i < wp.count; i++) {
    const wx = wp.getX(i);
    const wy = wp.getY(i);
    const curveX = (wx * wx) * 0.008;
    const curveY = wy < -4 ? Math.pow((-4 - wy) / 11, 2) * 5.2 : 0;
    wp.setZ(i, curveX + curveY);
  }
  wp.needsUpdate = true;
  wallGeo.computeVertexNormals();
  wallGeo.computeBoundingSphere();

  const wallMat = new THREE.MeshBasicMaterial({
    map: cycTex,
    transparent: true,
    opacity: 1,
    depthWrite: false,
  });
  const wallMesh = new THREE.Mesh(wallGeo, wallMat);
  wallMesh.position.set(0, 4.2, -11.5);
  wallMesh.renderOrder = -2;
  backdropGroup.add(wallMesh);
  backdropMaterials.push(wallMat);

  // Subtle floating architectural halo rings for calm spatial parallax (zero clutter!)
  const parallaxGroup = new THREE.Group();
  const slatMat = new THREE.MeshStandardMaterial({
    color: 0xa68c64,
    roughness: 0.4,
    metalness: 0.78,
    transparent: true,
    opacity: 0.1,
    depthWrite: false,
  });
  const outerRingGeo = new THREE.TorusGeometry(6.8, 0.022, isLowPoly ? 8 : 14, isLowPoly ? 48 : 96);
  const outerRing = new THREE.Mesh(outerRingGeo, slatMat);
  outerRing.position.set(0.6, 2.5, -8.8);
  outerRing.renderOrder = -1;
  parallaxGroup.add(outerRing);

  const innerRingGeo = new THREE.TorusGeometry(4.4, 0.015, isLowPoly ? 8 : 12, isLowPoly ? 36 : 72);
  const innerRingMat = new THREE.MeshBasicMaterial({
    color: 0xcbb28a,
    transparent: true,
    opacity: 0.055,
    depthWrite: false,
  });
  const innerRing = new THREE.Mesh(innerRingGeo, innerRingMat);
  innerRing.position.set(-0.9, 2.8, -7.8);
  innerRing.renderOrder = -1;
  parallaxGroup.add(innerRing);

  // Soft wide ambient horizon disc catching subtle depth drift
  const glowCanvas = document.createElement('canvas');
  glowCanvas.width = 256;
  glowCanvas.height = 256;
  const gctx = glowCanvas.getContext('2d');
  if (gctx) {
    const grad = gctx.createRadialGradient(128, 128, 6, 128, 128, 126);
    grad.addColorStop(0.0, 'rgba(232, 216, 190, 0.18)');
    grad.addColorStop(0.45, 'rgba(203, 178, 138, 0.07)');
    grad.addColorStop(1.0, 'rgba(13, 12, 10, 0.0)');
    gctx.fillStyle = grad;
    gctx.fillRect(0, 0, 256, 256);
  }
  const glowTex = new THREE.CanvasTexture(glowCanvas);
  glowTex.colorSpace = THREE.SRGBColorSpace;
  glowTex.generateMipmaps = false;
  glowTex.minFilter = THREE.LinearFilter;
  glowTex.magFilter = THREE.LinearFilter;
  const horizonDiscGeo = new THREE.PlaneGeometry(18, 18);
  const horizonDiscMat = new THREE.MeshBasicMaterial({
    map: glowTex,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
  });
  const horizonDisc = new THREE.Mesh(horizonDiscGeo, horizonDiscMat);
  horizonDisc.position.set(0.4, 2.6, -9.4);
  horizonDisc.renderOrder = -1;
  parallaxGroup.add(horizonDisc);

  // Subtle warm atmospheric studio dust motes (count scaled by PerformanceProfile)
  const dustCount = profile.dustCount;
  const dustPositions = new Float32Array(dustCount * 3);
  const dustSeeds = new Float32Array(dustCount);
  const dustSizes = new Float32Array(dustCount);
  for (let i = 0; i < dustCount; i++) {
    // Deterministic pseudo-random spread around studio stage
    const s1 = Math.sin(i * 12.9898) * 43758.5453;
    const s2 = Math.sin(i * 78.233 + 1.7) * 43758.5453;
    const s3 = Math.sin(i * 39.425 + 4.1) * 43758.5453;
    const r1 = s1 - Math.floor(s1);
    const r2 = s2 - Math.floor(s2);
    const r3 = s3 - Math.floor(s3);
    dustPositions[i * 3] = (r1 - 0.5) * 16;
    dustPositions[i * 3 + 1] = 0.4 + r2 * 5.8;
    dustPositions[i * 3 + 2] = -5.5 + r3 * 8.5;
    dustSeeds[i] = r1 * Math.PI * 2;
    dustSizes[i] = 1.6 + r2 * 2.8;
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
  dustGeo.setAttribute('aSeed', new THREE.BufferAttribute(dustSeeds, 1));
  dustGeo.setAttribute('aSize', new THREE.BufferAttribute(dustSizes, 1));
  const dustMaterial = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 1 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, profile.dprCap) },
      uColor: { value: new THREE.Color(0xdcc39b) },
    },
    vertexShader: /* glsl */ `
      attribute float aSeed;
      attribute float aSize;
      uniform float uTime;
      uniform float uPixelRatio;
      varying float vAlpha;
      void main() {
        vec3 p = position;
        p.x += sin(uTime * 0.22 + aSeed) * 0.28;
        p.y += cos(uTime * 0.18 + aSeed * 1.7) * 0.22;
        p.z += sin(uTime * 0.14 + aSeed * 0.9) * 0.18;
        vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        gl_PointSize = aSize * uPixelRatio * (18.0 / max(2.0, -mvPosition.z));
        vAlpha = 0.22 + 0.34 * (0.5 + 0.5 * sin(uTime * 0.65 + aSeed * 3.1));
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uOpacity;
      varying float vAlpha;
      void main() {
        vec2 c = gl_PointCoord - vec2(0.5);
        float d = length(c);
        if (d > 0.5) discard;
        float glow = smoothstep(0.5, 0.0, d);
        glow = glow * glow;
        gl_FragColor = vec4(uColor, glow * vAlpha * uOpacity * 0.22);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const dustPoints = new THREE.Points(dustGeo, dustMaterial);
  dustPoints.renderOrder = 3;
  dustPoints.frustumCulled = false;

  backdropMaterials.push(slatMat, innerRingMat, horizonDiscMat);
  disposables.push(
    cycTex,
    wallGeo,
    wallMat,
    slatMat,
    outerRingGeo,
    innerRingGeo,
    innerRingMat,
    glowTex,
    horizonDiscGeo,
    horizonDiscMat,
    dustGeo,
    dustMaterial,
  );

  // ── 2. AMERICAN BLACK WALNUT TABLE & STITCHED LEATHER DESK PAD ───────────────
  const deskGroup = new THREE.Group();
  const tableGeo = new THREE.BoxGeometry(28, 0.65, 19);
  const tableMat = new THREE.MeshStandardMaterial({
    color: 0x6f5a46,
    map: assets.walnutMap,
    roughnessMap: assets.walnutRoughness,
    bumpMap: assets.walnutBump,
    bumpScale: 0.032,
    roughness: 0.36,
    metalness: 0.08,
    envMapIntensity: 0.46,
  });
  const tableMesh = new THREE.Mesh(tableGeo, tableMat);
  tableMesh.position.set(0, -0.325, -0.6);
  tableMesh.receiveShadow = true;
  deskGroup.add(tableMesh);

  // Full-grain espresso saddle leather desk blotter resting flush on walnut (top at PAD_TOP_Y = 0.042)
  const padW = 9.8;
  const padD = 5.9;
  const padShape = makeRoundedRectShape(padW, padD, 0.28);
  const padGeo = new THREE.ExtrudeGeometry(padShape, {
    depth: 0.026,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.012,
    bevelSegments: 3,
  });
  padGeo.rotateX(-Math.PI / 2);
  normalizeFaceUVs(padGeo, padW, padD);
  const padMat = new THREE.MeshStandardMaterial({
    color: 0x7b6a58,
    map: assets.leatherMap,
    roughnessMap: assets.leatherRoughness,
    bumpMap: assets.leatherBump,
    bumpScale: 0.022,
    roughness: 0.88,
    metalness: 0.05,
    envMapIntensity: 0.55,
  });
  const padMesh = new THREE.Mesh(padGeo, padMat);
  // Shift up by bevelThickness (0.008) so bottom rests flush on walnut table y=0 and top is exactly y=0.042
  padMesh.position.set(0.35, 0.008, 0.1);
  padMesh.receiveShadow = true;
  padMesh.castShadow = true;
  deskGroup.add(padMesh);

  // Subtle brass table front edge trim strip
  const inlayGeo = new THREE.BoxGeometry(28, 0.025, 0.03);
  const inlayMesh = new THREE.Mesh(inlayGeo, bronzeMat);
  inlayMesh.position.set(0, -0.02, 8.89);
  deskGroup.add(inlayMesh);

  disposables.push(tableGeo, tableMat, padGeo, padMat, inlayGeo);

  // ── 3. HEAVY CUT-GLASS INKWELL (Octagonal Multi-Part Studio Prop) ────────────
  const inkwellGroup = new THREE.Group();

  const shadowDiscGeo = new THREE.PlaneGeometry(2.05, 2.05);
  const inkShadow = new THREE.Mesh(shadowDiscGeo, shadowMat);
  inkShadow.rotation.x = -Math.PI / 2;
  inkShadow.position.y = 0.002;
  inkwellGroup.add(inkShadow);

  // Cut-glass octagonal bottle profile with thick solid glass base
  const inkProfile = [
    new THREE.Vector2(0.01, 0.0),
    new THREE.Vector2(0.58, 0.0),
    new THREE.Vector2(0.66, 0.08),
    new THREE.Vector2(0.66, 0.14),
    new THREE.Vector2(0.62, 0.5),
    new THREE.Vector2(0.45, 0.65),
    new THREE.Vector2(0.29, 0.7),
    new THREE.Vector2(0.29, 0.88),
    new THREE.Vector2(0.34, 0.91),
    new THREE.Vector2(0.24, 0.94),
    new THREE.Vector2(0.22, 0.68),
  ];
  const inkGlassGeo = new THREE.LatheGeometry(inkProfile, 8);
  const inkGlassMat = profile.useTransmission
    ? new THREE.MeshPhysicalMaterial({
        color: 0xf4eee2,
        metalness: 0.02,
        roughness: 0.05,
        transmission: 0.92,
        transparent: true,
        opacity: 1,
        thickness: 0.78,
        ior: 1.56,
        attenuationColor: new THREE.Color(0xcab693),
        attenuationDistance: 1.6,
        clearcoat: 1.0,
        clearcoatRoughness: 0.03,
        envMapIntensity: 1.05,
        depthWrite: false,
      })
    : new THREE.MeshStandardMaterial({
        color: 0xe6dac4,
        metalness: 0.15,
        roughness: 0.12,
        transparent: true,
        opacity: 0.44,
        envMapIntensity: 0.72,
        depthWrite: false,
      });
  const inkGlassMesh = new THREE.Mesh(inkGlassGeo, inkGlassMat);
  inkGlassMesh.castShadow = profile.enableShadows;
  inkGlassMesh.renderOrder = 2;
  inkwellGroup.add(inkGlassMesh);

  // Inner dark espresso fountain ink liquid + crisp glossy meniscus ring
  const inkLiquidGeo = new THREE.CylinderGeometry(0.49, 0.51, 0.36, isLowPoly ? 10 : 16);
  const inkLiquidMat = usePhysical
    ? new THREE.MeshPhysicalMaterial({
        color: 0x090605,
        roughness: 0.04,
        metalness: 0.15,
        clearcoat: 1.0,
      })
    : new THREE.MeshStandardMaterial({
        color: 0x090605,
        roughness: 0.12,
        metalness: 0.2,
      });
  const inkLiquidMesh = new THREE.Mesh(inkLiquidGeo, inkLiquidMat);
  inkLiquidMesh.position.y = 0.25;
  inkLiquidMesh.renderOrder = 1;
  inkwellGroup.add(inkLiquidMesh);

  // Cork neck ring inside lip (lightweight MeshLambertMaterial for matte diffuse cork)
  const corkGeo = new THREE.CylinderGeometry(0.23, 0.22, 0.09, isLowPoly ? 10 : 14);
  const corkMat = new THREE.MeshLambertMaterial({ color: 0x59422e });
  const corkRing = new THREE.Mesh(corkGeo, corkMat);
  corkRing.position.y = 0.8;
  inkwellGroup.add(corkRing);

  // Brushed antique brass threaded collar ring
  const collarGeo = new THREE.TorusGeometry(0.305, 0.032, isLowPoly ? 8 : 12, isLowPoly ? 18 : 28);
  const collarMesh = new THREE.Mesh(collarGeo, bronzeMat);
  collarMesh.rotation.x = Math.PI / 2;
  collarMesh.position.y = 0.76;
  inkwellGroup.add(collarMesh);

  // Knurled antique-brass cap merged into 1 single draw call via mergeGeometries
  const capBasePart = new THREE.CylinderGeometry(0.25, 0.26, 0.17, isLowPoly ? 12 : 20);
  const capTopPart = new THREE.CylinderGeometry(0.22, 0.25, 0.04, isLowPoly ? 12 : 20);
  capTopPart.translate(0, 0.1, 0);
  const capGeo = mergeGeometries([capBasePart, capTopPart], false)!;
  capBasePart.dispose();
  capTopPart.dispose();
  const capMesh = new THREE.Mesh(capGeo, bronzeMat);
  capMesh.castShadow = profile.enableShadows;
  capMesh.position.set(0.92, 0.09, 0.44);
  inkwellGroup.add(capMesh);

  disposables.push(
    shadowDiscGeo,
    inkGlassGeo,
    inkGlassMat,
    inkLiquidGeo,
    inkLiquidMat,
    corkGeo,
    corkMat,
    collarGeo,
    capGeo,
  );

  // ── 4. SCULPTED MATTE-OBSIDIAN QUILL (Pivoted EXACTLY at Nib Tip inside Inkwell) ──
  const quillGroup = new THREE.Group();
  const quillBody = new THREE.Group();
  quillBody.position.set(0, 0.3, 0); // Nib tip at y=-0.30 shifts cleanly to local (0, 0, 0)
  quillGroup.add(quillBody);

  const rachisPoints = [
    new THREE.Vector3(0, -0.02, 0),
    new THREE.Vector3(0.02, 0.42, -0.01),
    new THREE.Vector3(0.06, 0.95, -0.03),
    new THREE.Vector3(0.14, 1.56, -0.08),
    new THREE.Vector3(0.26, 2.22, -0.14),
    new THREE.Vector3(0.42, 2.86, -0.2),
  ];
  const rachisCurve = new THREE.CatmullRomCurve3(rachisPoints);
  const rachisGeo = new THREE.TubeGeometry(rachisCurve, isLowPoly ? 20 : 38, 0.028, isLowPoly ? 6 : 10, false);
  const rPos = rachisGeo.attributes.position;
  for (let i = 0; i < rPos.count; i++) {
    const py = rPos.getY(i);
    const t = Math.max(0, Math.min(1, (py + 0.02) / 2.88));
    const center = rachisCurve.getPointAt(t);
    const taper = 1.15 - t * 0.85;
    rPos.setXYZ(
      i,
      center.x + (rPos.getX(i) - center.x) * taper,
      center.y + (rPos.getY(i) - center.y) * taper,
      center.z + (rPos.getZ(i) - center.z) * taper,
    );
  }
  rPos.needsUpdate = true;
  rachisGeo.computeVertexNormals();
  rachisGeo.computeBoundingSphere();

  const rachisMat = usePhysical
    ? new THREE.MeshPhysicalMaterial({
        color: 0x12100e,
        roughness: 0.34,
        metalness: 0.18,
        clearcoat: 0.52,
      })
    : new THREE.MeshStandardMaterial({
        color: 0x12100e,
        roughness: 0.38,
        metalness: 0.2,
      });
  const rachisMesh = new THREE.Mesh(rachisGeo, rachisMat);
  rachisMesh.castShadow = profile.enableShadows;
  quillBody.add(rachisMesh);

  // Dark matte collar matching the exact app icon quill neck
  const ferruleGeo = new THREE.CylinderGeometry(0.036, 0.048, 0.24, isLowPoly ? 10 : 18);
  const ferruleMat = usePhysical
    ? new THREE.MeshPhysicalMaterial({
        color: 0x100e0c,
        roughness: 0.28,
        metalness: 0.65,
        clearcoat: 0.4,
      })
    : new THREE.MeshStandardMaterial({
        color: 0x100e0c,
        roughness: 0.32,
        metalness: 0.62,
      });
  const ferruleMesh = new THREE.Mesh(ferruleGeo, ferruleMat);
  ferruleMesh.position.set(0.008, 0.16, -0.004);
  quillBody.add(ferruleMesh);

  // Split-tine dark charcoal fountain nib with breather hole cutout
  const nibShape = new THREE.Shape();
  nibShape.moveTo(0, -0.3);
  nibShape.quadraticCurveTo(0.078, -0.05, 0.048, 0.12);
  nibShape.lineTo(-0.048, 0.12);
  nibShape.quadraticCurveTo(-0.078, -0.05, 0, -0.3);
  const breatherHole = new THREE.Path();
  breatherHole.absarc(0, -0.06, 0.015, 0, Math.PI * 2, true);
  nibShape.holes.push(breatherHole);

  const nibGeo = new THREE.ExtrudeGeometry(nibShape, {
    depth: 0.011,
    bevelEnabled: true,
    bevelThickness: 0.003,
    bevelSize: 0.003,
    bevelSegments: isLowPoly ? 1 : 2,
    curveSegments: isLowPoly ? 6 : 12,
  });
  const nibMesh = new THREE.Mesh(nibGeo, ferruleMat);
  nibMesh.position.set(0, 0.0, -0.005);
  quillBody.add(nibMesh);

  // Aerodynamically spoon-curved 3D matte obsidian feather vane
  const vaneGeo = new THREE.PlaneGeometry(1.14, 2.48, isLowPoly ? 8 : 16, isLowPoly ? 18 : 38);
  const vp = vaneGeo.attributes.position;
  for (let i = 0; i < vp.count; i++) {
    const px = vp.getX(i);
    const py = vp.getY(i);
    const u = Math.max(0, Math.min(1, (py + 1.24) / 2.48));
    const arcX = Math.pow(u, 1.52) * 0.42;
    const cupZ = -(px * px) * 0.34 - Math.pow(u, 1.35) * 0.19;
    const twistAngle = u * 0.22;
    const localX = px * Math.cos(twistAngle);
    const localZ = cupZ + px * Math.sin(twistAngle) * 0.45;
    vp.setX(i, localX + arcX);
    vp.setZ(i, localZ);
  }
  vp.needsUpdate = true;
  vaneGeo.computeVertexNormals();
  vaneGeo.computeBoundingSphere();

  const vaneMat = usePhysical
    ? new THREE.MeshPhysicalMaterial({
        color: 0x9b9288,
        map: assets.featherMap,
        alphaMap: assets.featherAlpha,
        bumpMap: assets.featherBump,
        bumpScale: 0.036,
        transparent: true,
        alphaTest: 0.18,
        side: THREE.DoubleSide,
        roughness: 0.48,
        metalness: 0.1,
        sheen: 0.55,
        sheenRoughness: 0.45,
        sheenColor: new THREE.Color(0x6b5c4a),
      })
    : new THREE.MeshStandardMaterial({
        color: 0x9b9288,
        map: assets.featherMap,
        alphaMap: assets.featherAlpha,
        transparent: true,
        alphaTest: 0.18,
        side: THREE.DoubleSide,
        roughness: 0.55,
        metalness: 0.08,
      });
  const vaneMesh = new THREE.Mesh(vaneGeo, vaneMat);
  vaneMesh.position.set(0.05, 1.88, -0.02);
  vaneMesh.rotation.y = 0.28;
  vaneMesh.castShadow = profile.enableShadows;
  quillBody.add(vaneMesh);

  // Lock quill directly inside the inkwell mouth so nib sits submerged in liquid ink
  quillGroup.position.set(0.0, 0.34, 0.0);
  quillGroup.rotation.set(0.02, 0.22, -0.2);
  inkwellGroup.add(quillGroup);

  disposables.push(rachisGeo, rachisMat, ferruleGeo, ferruleMat, nibGeo, vaneGeo, vaneMat);

  // ── 5. THICK STACK OF COTTON RAG LINEN PAPER SHEETS (Merged & Strictly Non-Intersecting) ──
  const paperGroup = new THREE.Group();
  // Lightweight MeshLambertMaterial for matte cotton rag base sheets (zero specular cost)
  const baseSheetMat = new THREE.MeshLambertMaterial({
    color: 0xbfae94,
    emissive: 0x16110c,
    emissiveIntensity: 0.06,
  });
  const sheetThickness = 0.012;
  // Strictly stacked bottom-to-top with zero overlap, merged into 1 single draw call:
  // Sheet 1 spans [0.000, 0.012], Sheet 2 spans [0.014, 0.026]
  const sh1 = new THREE.BoxGeometry(3.22, sheetThickness, 4.28);
  sh1.rotateY(0.03);
  sh1.translate(0.07, 0.006, -0.04);
  const sh2 = new THREE.BoxGeometry(3.22, sheetThickness, 4.28);
  sh2.rotateY(-0.022);
  sh2.translate(-0.05, 0.02, 0.03);
  const stackGeo = mergeGeometries([sh1, sh2], false)!;
  sh1.dispose();
  sh2.dispose();
  const stackMesh = new THREE.Mesh(stackGeo, baseSheetMat);
  stackMesh.receiveShadow = profile.enableShadows;
  stackMesh.castShadow = profile.enableShadows;
  paperGroup.add(stackMesh);

  // Top floral specimen sheet: strictly non-negative curl + wave so it can NEVER dip below Sheet 2!
  const paperGeo = new THREE.PlaneGeometry(3.2, 4.26, isLowPoly ? 12 : 24, isLowPoly ? 14 : 28);
  const pp = paperGeo.attributes.position;
  for (let i = 0; i < pp.count; i++) {
    const px = pp.getX(i);
    const py = pp.getY(i);
    const edgeCurl = Math.pow(Math.max(0, Math.abs(px) - 1.05), 2) * 0.036;
    const cornerLift =
      Math.pow(Math.max(0, Math.abs(px) - 0.85), 2) *
      Math.pow(Math.max(0, Math.abs(py) - 1.25), 2) *
      0.018;
    // Remap sine wave strictly into [0, 0.008] so minimum displacement is 0.0
    const wave = (Math.sin(px * 1.35 + py * 0.65) * 0.5 + 0.5) * 0.008;
    pp.setZ(i, edgeCurl + cornerLift + wave);
  }
  pp.needsUpdate = true;
  paperGeo.computeVertexNormals();
  paperGeo.computeBoundingSphere();

  const paperMat = usePhysical
    ? new THREE.MeshStandardMaterial({
        color: 0xddd0bc,
        map: assets.sheetMap,
        roughnessMap: assets.paperRoughness,
        emissive: 0xede2ce,
        emissiveMap: assets.sheetMap,
        emissiveIntensity: 0.14,
        roughness: 0.98,
        metalness: 0.0,
        envMapIntensity: 0.1,
        side: THREE.DoubleSide,
      })
    : new THREE.MeshLambertMaterial({
        color: 0xddd0bc,
        map: assets.sheetMap,
        emissive: 0xede2ce,
        emissiveMap: assets.sheetMap,
        emissiveIntensity: 0.14,
        side: THREE.DoubleSide,
      });
  const paperMesh = new THREE.Mesh(paperGeo, paperMat);
  paperMesh.rotation.x = -Math.PI / 2;
  // Minimum vertex Y is 0.032 — strictly 0.006 clear above Sheet 2 top face (0.026)!
  paperMesh.position.y = 0.032;
  paperMesh.receiveShadow = profile.enableShadows;
  paperMesh.castShadow = profile.enableShadows;
  paperGroup.add(paperMesh);

  disposables.push(stackGeo, baseSheetMat, paperGeo, paperMat);

  // ── 6. HERO SMARTPHONE (Multi-Part Flagship Hardware) ────────────────────────
  const phoneW = 2.02;
  const phoneH = 4.28;
  const phoneD = 0.16;
  const phoneR = 0.28;

  const phoneGroup = new THREE.Group();
  const chassisShape = makeRoundedRectShape(phoneW, phoneH, phoneR);
  const chassisGeo = new THREE.ExtrudeGeometry(chassisShape, {
    depth: phoneD,
    bevelEnabled: true,
    bevelThickness: 0.026,
    bevelSize: 0.022,
    bevelSegments: bevelSegs,
    curveSegments: curveSegs,
  });
  chassisGeo.center();
  const chassisMesh = new THREE.Mesh(chassisGeo, obsidianFrameMat);
  chassisMesh.castShadow = profile.enableShadows;
  chassisMesh.receiveShadow = profile.enableShadows;
  phoneGroup.add(chassisMesh);

  const accentRingShape = makeRoundedRectShape(phoneW + 0.046, phoneH + 0.046, phoneR + 0.02);
  const accentHole = makeRoundedRectShape(phoneW + 0.014, phoneH + 0.014, phoneR + 0.006);
  accentRingShape.holes.push(accentHole);
  const accentGeo = new THREE.ExtrudeGeometry(accentRingShape, {
    depth: 0.032,
    bevelEnabled: false,
    curveSegments: curveSegs,
  });
  accentGeo.center();
  phoneGroup.add(new THREE.Mesh(accentGeo, bronzeMat));

  // Merge power & volume buttons into 1 single draw call via mergeGeometries
  const btnPowerPart = new THREE.BoxGeometry(0.032, 0.42, 0.042);
  btnPowerPart.translate(phoneW / 2 + 0.025, 0.65, 0);
  const btnVolPart = new THREE.BoxGeometry(0.032, 0.68, 0.042);
  btnVolPart.translate(-phoneW / 2 - 0.025, 0.72, 0);
  const sideBtnsGeo = mergeGeometries([btnPowerPart, btnVolPart], false)!;
  btnPowerPart.dispose();
  btnVolPart.dispose();
  phoneGroup.add(new THREE.Mesh(sideBtnsGeo, bronzeMat));

  const backGeo = new THREE.ShapeGeometry(
    makeRoundedRectShape(phoneW - 0.08, phoneH - 0.08, phoneR - 0.04),
    isLowPoly ? 10 : 18,
  );
  const backMesh = new THREE.Mesh(backGeo, backGlassMat);
  backMesh.position.z = -phoneD / 2 - 0.027;
  backMesh.rotation.y = Math.PI;
  phoneGroup.add(backMesh);

  // Repeated rear camera lenses instanced into 1 draw call via InstancedMesh
  const lensGeo = new THREE.CylinderGeometry(0.16, 0.17, 0.05, isLowPoly ? 12 : 20);
  const lensInstanced = new THREE.InstancedMesh(lensGeo, bronzeMat, 2);
  const lensDummy = new THREE.Object3D();
  lensDummy.rotation.x = Math.PI / 2;
  lensDummy.position.set(-0.56, 1.45, -phoneD / 2 - 0.05);
  lensDummy.updateMatrix();
  lensInstanced.setMatrixAt(0, lensDummy.matrix);
  lensDummy.position.set(-0.56, 1.05, -phoneD / 2 - 0.05);
  lensDummy.updateMatrix();
  lensInstanced.setMatrixAt(1, lensDummy.matrix);
  lensInstanced.instanceMatrix.needsUpdate = true;
  phoneGroup.add(lensInstanced);

  const screenW = phoneW - 0.12;
  const screenH = phoneH - 0.12;
  const phoneScreenShape = makeRoundedRectShape(screenW, screenH, phoneR - 0.06);
  const phoneScreenGeo = new THREE.ShapeGeometry(phoneScreenShape, curveSegs);
  normalizeFaceUVs(phoneScreenGeo, screenW, screenH);
  // Zero-lighting MeshBasicMaterial for flat self-lit OLED screen (matches 0.84 exposure, zero glare)
  const phoneScreenMat = new THREE.MeshBasicMaterial({
    color: 0xd6d6d6,
    map: phoneTexture,
    toneMapped: true,
  });
  const phoneScreenMesh = new THREE.Mesh(phoneScreenGeo, phoneScreenMat);
  phoneScreenMesh.position.z = phoneD / 2 + 0.028;
  phoneGroup.add(phoneScreenMesh);

  if (usePhysical) {
    const phoneGlassMesh = new THREE.Mesh(phoneScreenGeo, glassFilmMat);
    phoneGlassMesh.position.z = phoneD / 2 + 0.032;
    phoneGroup.add(phoneGlassMesh);
  }

  const camGeo = new THREE.CircleGeometry(0.036, isLowPoly ? 10 : 14);
  const camMat = new THREE.MeshBasicMaterial({ color: 0x050505 });
  const camDot = new THREE.Mesh(camGeo, camMat);
  camDot.position.set(0, screenH / 2 - 0.14, phoneD / 2 + 0.035);
  phoneGroup.add(camDot);

  disposables.push(
    chassisGeo,
    accentGeo,
    sideBtnsGeo,
    backGeo,
    lensGeo,
    lensInstanced,
    phoneScreenGeo,
    phoneScreenMat,
    camGeo,
    camMat,
  );

  // ── 7. COMPANION TABLET ──────────────────────────────────────────────────────
  const tabW = 5.3;
  const tabH = 3.6;
  const tabD = 0.15;
  const tabR = 0.24;

  const tabletGroup = new THREE.Group();
  const tabShape = makeRoundedRectShape(tabW, tabH, tabR);
  const tabGeo = new THREE.ExtrudeGeometry(tabShape, {
    depth: tabD,
    bevelEnabled: true,
    bevelThickness: 0.026,
    bevelSize: 0.024,
    bevelSegments: bevelSegs,
    curveSegments: curveSegs,
  });
  tabGeo.center();
  const tabBody = new THREE.Mesh(tabGeo, obsidianFrameMat);
  tabBody.castShadow = profile.enableShadows;
  tabBody.receiveShadow = profile.enableShadows;
  tabletGroup.add(tabBody);

  const tabBevelShape = makeRoundedRectShape(tabW + 0.048, tabH + 0.048, tabR + 0.02);
  const tabBevelHole = makeRoundedRectShape(tabW + 0.012, tabH + 0.012, tabR + 0.004);
  tabBevelShape.holes.push(tabBevelHole);
  const tabBevelGeo = new THREE.ExtrudeGeometry(tabBevelShape, {
    depth: 0.028,
    bevelEnabled: false,
    curveSegments: curveSegs,
  });
  tabBevelGeo.center();
  tabletGroup.add(new THREE.Mesh(tabBevelGeo, bronzeMat));

  const tabScreenW = tabW - 0.22;
  const tabScreenH = tabH - 0.22;
  const tabScreenGeo = new THREE.ShapeGeometry(
    makeRoundedRectShape(tabScreenW, tabScreenH, tabR - 0.07),
    curveSegs,
  );
  normalizeFaceUVs(tabScreenGeo, tabScreenW, tabScreenH);
  const tabScreenMat = new THREE.MeshBasicMaterial({
    color: 0xd6d6d6,
    map: tabletTexture,
    toneMapped: true,
  });
  const tabletScreenMesh = new THREE.Mesh(tabScreenGeo, tabScreenMat);
  tabletScreenMesh.position.z = tabD / 2 + 0.028;
  tabletGroup.add(tabletScreenMesh);

  if (usePhysical) {
    const tabGlassMesh = new THREE.Mesh(tabScreenGeo, glassFilmMat);
    tabGlassMesh.position.z = tabD / 2 + 0.032;
    tabletGroup.add(tabGlassMesh);
  }

  disposables.push(tabGeo, tabBevelGeo, tabScreenGeo, tabScreenMat);

  // ── 8. PENFORGE BEVELED APP ICON MEDALLION ───────────────────────────────────
  const iconSize = 1.92;
  const iconShape = makeRoundedRectShape(iconSize, iconSize, 0.44);
  const iconBodyGeo = new THREE.ExtrudeGeometry(iconShape, {
    depth: 0.24,
    bevelEnabled: true,
    bevelThickness: 0.055,
    bevelSize: 0.045,
    bevelSegments: 5,
    curveSegments: 24,
  });
  iconBodyGeo.center();

  const appIconGroup = new THREE.Group();
  const iconBody = new THREE.Mesh(iconBodyGeo, obsidianFrameMat);
  iconBody.castShadow = true;
  appIconGroup.add(iconBody);

  const iconRimShape = makeRoundedRectShape(iconSize + 0.09, iconSize + 0.09, 0.48);
  const iconRimHole = makeRoundedRectShape(iconSize + 0.02, iconSize + 0.02, 0.44);
  iconRimShape.holes.push(iconRimHole);
  const iconRimGeo = new THREE.ExtrudeGeometry(iconRimShape, {
    depth: 0.05,
    bevelEnabled: false,
    curveSegments: 22,
  });
  iconRimGeo.center();
  appIconGroup.add(new THREE.Mesh(iconRimGeo, bronzeMat));

  const iconFaceGeo = new THREE.ShapeGeometry(
    makeRoundedRectShape(iconSize - 0.04, iconSize - 0.04, 0.4),
    24,
  );
  normalizeFaceUVs(iconFaceGeo, iconSize - 0.04, iconSize - 0.04);
  const iconFaceMat = new THREE.MeshStandardMaterial({
    map: assets.appIconMap,
    roughness: 0.28,
    metalness: 0.12,
  });
  const iconFace = new THREE.Mesh(iconFaceGeo, iconFaceMat);
  iconFace.position.z = 0.178;
  appIconGroup.add(iconFace);

  disposables.push(iconBodyGeo, iconRimGeo, iconFaceGeo, iconFaceMat);

  // Compute exact unscaled local bounding boxes for real-time physical non-intersection clamping
  phoneGroup.updateMatrixWorld(true);
  tabletGroup.updateMatrixWorld(true);
  paperGroup.updateMatrixWorld(true);
  inkwellGroup.updateMatrixWorld(true);

  const phoneLocalBox = new THREE.Box3().setFromObject(phoneGroup);
  const tabletLocalBox = new THREE.Box3().setFromObject(tabletGroup);
  const paperLocalBox = new THREE.Box3().setFromObject(paperGroup);
  const inkwellLocalBox = new THREE.Box3().setFromObject(inkwellGroup);

  return {
    deskGroup,
    backdropGroup,
    parallaxGroup,
    wallMat,
    slatMat,
    padMat,
    backdropMaterials,
    inkwellGroup,
    quillGroup,
    paperGroup,
    paperLocalBox,
    inkwellLocalBox,
    phoneGroup,
    phoneLocalBox,
    phoneScreenMesh,
    tabletGroup,
    tabletLocalBox,
    tabletScreenMesh,
    appIconGroup,
    dustPoints,
    dustMaterial,
    disposables,
  };
}
