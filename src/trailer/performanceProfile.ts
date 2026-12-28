export type PerformanceTier = 'desktop' | 'mobile' | 'low';

export interface PerformanceProfile {
  tier: PerformanceTier;
  isMobile: boolean;
  isSoftwareGl: boolean;
  /** Maximum WebGL pixel ratio (capped <= 1.5 to avoid mobile fill-rate spikes) */
  dprCap: number;
  /** Disable WebGL antialias when post-processing or mobile profile handles fill-rate */
  antialias: boolean;
  /** Enable HDR EffectComposer + bloom + cinema grain (desktop hardware GPUs only) */
  usePostProcessing: boolean;
  /** Enable real-time shadow casting with manual shadowMap updates */
  enableShadows: boolean;
  /** Shadow map dimensions (512 on mobile, 1024 on desktop) */
  shadowMapSize: number;
  /** Enable expensive LTC RectAreaLights (desktop hardware GPUs only) */
  useRectAreaLights: boolean;
  /** Enable multi-pass physical transmission on cut-glass inkwell (desktop only) */
  useTransmission: boolean;
  /** Enable MeshPhysicalMaterial clearcoat/sheen/anisotropy (falls back to Standard/Lambert on mobile) */
  usePhysicalMaterials: boolean;
  /** Procedural texture base max resolution (512 on mobile/low, 1024 on desktop) */
  maxTextureSize: number;
  /** Whether to generate mipmaps for static PBR textures (off on mobile where unneeded) */
  useStaticMipmaps: boolean;
  /** Maximum anisotropic filtering level */
  anisotropyCap: number;
  /** Geometry curve/segment detail multiplier (lower on mobile) */
  geometryQuality: 'high' | 'low';
  /** Number of drifting studio dust motes */
  dustCount: number;
  /** Minimum ms between 2D->GPU canvas texture uploads on screenRenderer */
  screenUpdateMinMs: number;
  /** On-demand idle policy: pause RAF once damped motion settles on mobile/low */
  onDemandIdle: boolean;
  /** Respect reduced motion preferences */
  prefersReducedMotion: boolean;
}

function detectSoftwareGl(): boolean {
  try {
    const probe = document.createElement('canvas').getContext('webgl2') ||
      document.createElement('canvas').getContext('webgl');
    if (!probe) return true;
    const ext = probe.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
    const gpu = String(probe.getParameter(param) ?? '');
    probe.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function detectLowTierGpu(): boolean {
  try {
    const probe = document.createElement('canvas').getContext('webgl2') ||
      document.createElement('canvas').getContext('webgl');
    if (!probe) return true;
    const ext = probe.getExtension('WEBGL_debug_renderer_info');
    if (!ext) {
      probe.getExtension('WEBGL_lose_context')?.loseContext();
      return false;
    }
    const gpu = String(probe.getParameter(ext.UNMASKED_RENDERER_WEBGL) ?? '');
    probe.getExtension('WEBGL_lose_context')?.loseContext();
    return /Adreno\s*[345]\d\d|Adreno\s*6[01]\d|Mali-4|Mali-T|Mali-G3|Mali-G5[12]|PowerVR|Intel.*HD\s*[2345]\d\d|SwiftShader|llvmpipe|softpipe/i.test(
      gpu,
    );
  } catch {
    return false;
  }
}

export function detectPerformanceProfile(): PerformanceProfile {
  if (typeof window === 'undefined') {
    return {
      tier: 'desktop',
      isMobile: false,
      isSoftwareGl: false,
      dprCap: 1.5,
      antialias: false,
      usePostProcessing: true,
      enableShadows: true,
      shadowMapSize: 1024,
      useRectAreaLights: true,
      useTransmission: true,
      usePhysicalMaterials: true,
      maxTextureSize: 1024,
      useStaticMipmaps: true,
      anisotropyCap: 8,
      geometryQuality: 'high',
      dustCount: 96,
      screenUpdateMinMs: 16,
      onDemandIdle: false,
      prefersReducedMotion: false,
    };
  }

  const ua = navigator.userAgent || '';
  const coarsePointer = window.matchMedia?.('(pointer: coarse)').matches ?? false;
  const smallViewport = Math.min(window.innerWidth, window.innerHeight) < 900;
  const isMobileUa = /Android|iPhone|iPad|iPod|Mobile|webOS|BlackBerry|IEMobile|Opera Mini/i.test(ua);
  const isMobile = isMobileUa || (coarsePointer && smallViewport);

  const nav = navigator as Navigator & { deviceMemory?: number };
  const cores = nav.hardwareConcurrency ?? 4;
  const memory = nav.deviceMemory ?? 4;
  const prefersReducedMotion =
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

  const isSoftwareGl = detectSoftwareGl();
  const isLowGpu = isSoftwareGl || detectLowTierGpu() || cores <= 4 || memory <= 3;

  if (isSoftwareGl || (isMobile && isLowGpu)) {
    return {
      tier: 'low',
      isMobile,
      isSoftwareGl,
      dprCap: 1.0,
      antialias: false,
      usePostProcessing: false,
      enableShadows: false,
      shadowMapSize: 512,
      useRectAreaLights: false,
      useTransmission: false,
      usePhysicalMaterials: false,
      maxTextureSize: 512,
      useStaticMipmaps: false,
      anisotropyCap: 1,
      geometryQuality: 'low',
      dustCount: 24,
      screenUpdateMinMs: 40,
      onDemandIdle: true,
      prefersReducedMotion,
    };
  }

  if (isMobile) {
    return {
      tier: 'mobile',
      isMobile: true,
      isSoftwareGl: false,
      dprCap: 1.25,
      antialias: false,
      usePostProcessing: false,
      enableShadows: true,
      shadowMapSize: 512,
      useRectAreaLights: false,
      useTransmission: false,
      usePhysicalMaterials: false,
      maxTextureSize: 512,
      useStaticMipmaps: false,
      anisotropyCap: 2,
      geometryQuality: 'low',
      dustCount: 40,
      screenUpdateMinMs: 32,
      onDemandIdle: true,
      prefersReducedMotion,
    };
  }

  return {
    tier: 'desktop',
    isMobile: false,
    isSoftwareGl: false,
    dprCap: 1.5,
    antialias: false, // MSAA runs cleanly inside the HDR EffectComposer target
    usePostProcessing: true,
    enableShadows: true,
    shadowMapSize: 1024,
    useRectAreaLights: true,
    useTransmission: true,
    usePhysicalMaterials: true,
    maxTextureSize: 1024,
    useStaticMipmaps: true,
    anisotropyCap: 8,
    geometryQuality: 'high',
    dustCount: 96,
    screenUpdateMinMs: 16,
    onDemandIdle: false,
    prefersReducedMotion,
  };
}
