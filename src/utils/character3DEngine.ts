import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type {
  ActorChoreography,
  CameraShotType,
  CharacterActionType,
  CharacterAppearance,
  CharacterArchetype,
  ColorGradeType,
  CostumeStyle,
  StageDirection,
  TimeOfDayType,
  WeatherFxType,
} from '../types/studio';
import {
  createCartoonVfxRig,
  createDynamicPropRig,
  createWeatherSystem,
  type CartoonVfxRig,
  type DynamicPropRig,
  type SceneWeatherSystem,
} from './dynamicProps3D';
import { World3DManager } from './scene3DWorlds';

interface CharacterRig {
  root: THREE.Group;
  pelvisGroup: THREE.Group;
  spineGroup: THREE.Group;
  headGroup: THREE.Group;
  leftEyePivot: THREE.Group;
  rightEyePivot: THREE.Group;
  leftEyelid: THREE.Mesh;
  rightEyelid: THREE.Mesh;
  leftBrow: THREE.Mesh;
  rightBrow: THREE.Mesh;
  mouthUpper: THREE.Mesh;
  mouthLower: THREE.Mesh;
  mouthInner: THREE.Mesh;
  teethMesh: THREE.Mesh;
  leftShoulder: THREE.Group;
  leftElbow: THREE.Group;
  rightShoulder: THREE.Group;
  rightElbow: THREE.Group;
  leftHip: THREE.Group;
  leftKnee: THREE.Group;
  rightHip: THREE.Group;
  rightKnee: THREE.Group;
  hairSway: THREE.Group;
  shadowMesh: THREE.Mesh;
  propCoffeeCup: THREE.Group;
  propPointerStick: THREE.Mesh;
  propPen: THREE.Mesh;
  propSword: THREE.Group;
  propMagicStaff: THREE.Group;
  propHeart: THREE.Group;
  propBlanket: THREE.Group;
  propPortableBed: THREE.Group;
  propSleepZzz: THREE.Group;
  propRiceBowl: THREE.Group;
  propSpoon: THREE.Mesh;
  propBroom: THREE.Group;
  propHoe: THREE.Group;
  propPhone: THREE.Group;
  propLadle: THREE.Group;
  propBasket: THREE.Group;
  propTears: THREE.Group;
  dynamicProps: DynamicPropRig;
  cartoonVfx: CartoonVfxRig;
  isGhost: boolean;
  isChild: boolean;
  isMonster: boolean;
  baseHeightScale: number;
}

export interface CharacterRenderOptions {
  archetype: CharacterArchetype;
  characterId?: string;
  appearance?: CharacterAppearance;
  secondaryArchetype?: CharacterArchetype | 'none';
  secondaryCharacterId?: string;
  secondaryAppearance?: CharacterAppearance;
  tertiaryArchetype?: CharacterArchetype | 'none';
  tertiaryCharacterId?: string;
  tertiaryAppearance?: CharacterAppearance;
  action: CharacterActionType;
  secondaryAction?: CharacterActionType;
  tertiaryAction?: CharacterActionType;
  speakerRole?: 'character' | 'narrator';
  speakerCharacterId?: string;
  showNarratorCharacter?: boolean;
  stageDirection?: StageDirection;
  cameraShot: CameraShotType;
  sceneId?: string;
  useFull3DWorld?: boolean;
  hideActors?: boolean;
  /** Render actors/weather with a transparent background so the caller can
   * composite them over the generated scene image backdrop. World geometry
   * is hidden (anchors still used for staging); ground contact comes from
   * each rig's shadow mesh. */
  transparentBackdrop?: boolean;
  slideIndex: number;
  slideElapsed: number;
  slideDuration: number;
  globalTime: number;
  isSpeaking: boolean;
  voiceEnergy: number; // 0..1 from Web Audio AnalyserNode
  colorGrade: ColorGradeType;
  isPortrait: boolean;
}

const LOCKED_APPEARANCE_DEFAULTS: Record<string, CharacterAppearance> = {
  CHAR_01_HOTEL_GRANDPA: {
    id: 'CHAR_01_HOTEL_GRANDPA',
    name: 'តា សណ្ឋាគារ',
    archetype: 'male_old',
    costume: 'hotel-owner',
    primaryColor: '#6B728E',
    accentColor: '#2F3136',
    hairColor: '#C7CDD6',
  },
  CHAR_02_VISAL: {
    id: 'CHAR_02_VISAL',
    name: 'វិសាល',
    archetype: 'child',
    costume: 'hotel-boy',
    primaryColor: '#2563EB',
    accentColor: '#1E2433',
    hairColor: '#16161A',
  },
  CHAR_03_HOTEL_MAID: {
    id: 'CHAR_03_HOTEL_MAID',
    name: 'អ្នកបម្រើសណ្ឋាគារ',
    archetype: 'female_young',
    costume: 'hotel-maid',
    primaryColor: '#E87AA4',
    accentColor: '#F8FAFC',
    hairColor: '#1C1614',
  },
  CHAR_04_FEMALE_GHOST: {
    id: 'CHAR_04_FEMALE_GHOST',
    name: 'ខ្មោចស្រី',
    archetype: 'ghost_female',
    costume: 'horror-ghost',
    primaryColor: '#D6CEC2',
    accentColor: '#94A3B8',
    hairColor: '#0C0D10',
  },
};

function resolveEffectiveActor(
  archetype: CharacterArchetype,
  characterId?: string,
  appearance?: CharacterAppearance
): { archetype: CharacterArchetype; appearance?: CharacterAppearance } {
  const lockedId = characterId || appearance?.id;
  if (lockedId && LOCKED_APPEARANCE_DEFAULTS[lockedId]) {
    const locked = LOCKED_APPEARANCE_DEFAULTS[lockedId];
    return {
      archetype: locked.archetype,
      appearance: {
        ...locked,
        ...(appearance || {}),
        id: locked.id,
        archetype: locked.archetype,
        costume: locked.costume,
        primaryColor: appearance?.primaryColor || locked.primaryColor,
        accentColor: appearance?.accentColor || locked.accentColor,
        hairColor: appearance?.hairColor || locked.hairColor,
      },
    };
  }
  return { archetype, appearance };
}

function parseHexColor(hex: string | undefined, fallback: number): number {
  if (!hex || typeof hex !== 'string') return fallback;
  const cleaned = hex.trim().replace(/^#/, '');
  if (!/^[0-9a-fA-F]{6}$/.test(cleaned)) return fallback;
  return parseInt(cleaned, 16);
}

function makeRigCacheKey(
  archetype: CharacterArchetype,
  appearance?: CharacterAppearance,
  rigRevision = 0
): string {
  if (!appearance) return `v${rigRevision}::${archetype}`;
  return `v${rigRevision}::${appearance.id || 'anon'}::${archetype}::${appearance.costume || 'modern'}::${appearance.primaryColor || ''}::${appearance.accentColor || ''}::${appearance.hairColor || ''}`;
}

function createKramaTexture(c1 = '#991b1b', c2 = '#f8fafc'): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = c2;
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = c1;
  for (let y = 0; y < 128; y += 16) {
    ctx.globalAlpha = 0.65;
    ctx.fillRect(0, y, 128, 8);
    ctx.fillRect(y, 0, 8, 128);
  }
  ctx.globalAlpha = 1;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  return tex;
}

function createClothWeaveTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#f2f2f2';
  ctx.fillRect(0, 0, 128, 128);
  // Subtle woven twill fabric grain (multiplies cleanly with material color)
  for (let y = 0; y < 128; y += 4) {
    ctx.fillStyle = y % 8 === 0 ? 'rgba(255,255,255,0.22)' : 'rgba(0,0,0,0.065)';
    ctx.fillRect(0, y, 128, 2);
  }
  for (let x = 0; x < 128; x += 4) {
    ctx.fillStyle = x % 8 === 0 ? 'rgba(255,255,255,0.16)' : 'rgba(0,0,0,0.05)';
    ctx.fillRect(x, 0, 2, 128);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 4);
  return tex;
}

function createKhmerSilkTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#eaeaea';
  ctx.fillRect(0, 0, 128, 128);
  // Subtle silk horizontal sheen
  for (let y = 0; y < 128; y += 3) {
    ctx.fillStyle = y % 6 === 0 ? 'rgba(255,255,255,0.2)' : 'rgba(0,0,0,0.05)';
    ctx.fillRect(0, y, 128, 1);
  }
  // Golden Khmer Hol/Pamuong Kbach diamond lattice motif
  ctx.strokeStyle = 'rgba(255, 224, 130, 0.55)';
  ctx.lineWidth = 1.6;
  const step = 32;
  for (let y = 0; y < 128; y += step) {
    for (let x = 0; x < 128; x += step) {
      const cx = x + step / 2;
      const cy = y + step / 2;
      ctx.beginPath();
      ctx.moveTo(cx, y + 3);
      ctx.lineTo(x + step - 3, cy);
      ctx.lineTo(cx, y + step - 3);
      ctx.lineTo(x + 3, cy);
      ctx.closePath();
      ctx.stroke();

      ctx.fillStyle = 'rgba(255, 236, 179, 0.48)';
      ctx.beginPath();
      ctx.arc(cx, cy, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  return tex;
}

function createHairStrandTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#e5e5e5';
  ctx.fillRect(0, 0, 128, 128);
  for (let x = 0; x < 128; x += 2) {
    const shade = 195 + Math.floor(Math.sin(x * 0.45) * 32 + Math.cos(x * 1.1) * 18);
    ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
    ctx.fillRect(x, 0, 2, 128);
  }
  // Horizontal glossy studio hair highlight band
  const sheen = ctx.createLinearGradient(0, 20, 0, 88);
  sheen.addColorStop(0, 'rgba(255,255,255,0)');
  sheen.addColorStop(0.45, 'rgba(255,255,255,0.34)');
  sheen.addColorStop(0.55, 'rgba(255,255,255,0.38)');
  sheen.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 20, 128, 68);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 1);
  return tex;
}

const SCRATCH_KEY_COLOR = new THREE.Color();
const SCRATCH_RIM_COLOR = new THREE.Color();
const SCRATCH_SKY_COLOR = new THREE.Color();
const SCRATCH_GND_COLOR = new THREE.Color();
const SCRATCH_BG_COLOR = new THREE.Color();
const SCRATCH_FOG_COLOR = new THREE.Color();
const SCRATCH_LOOK_AT = new THREE.Vector3();

function detectSoftwareWebGL(): boolean {
  if (typeof document === 'undefined') return false;
  try {
    const probeCanvas = document.createElement('canvas');
    const gl =
      probeCanvas.getContext('webgl2') ||
      probeCanvas.getContext('webgl') ||
      probeCanvas.getContext('experimental-webgl');
    if (!gl) return true;
    const ext = (gl as WebGLRenderingContext).getExtension('WEBGL_debug_renderer_info');
    const rendererStr = ext
      ? String((gl as WebGLRenderingContext).getParameter(ext.UNMASKED_RENDERER_WEBGL) || '')
      : String((gl as WebGLRenderingContext).getParameter((gl as WebGLRenderingContext).RENDERER) || '');
    const loseExt = (gl as WebGLRenderingContext).getExtension('WEBGL_lose_context');
    if (loseExt) loseExt.loseContext();
    return /swiftshader|llvmpipe|software|mesa offscreen/i.test(rendererStr);
  } catch {
    return false;
  }
}

function createIrisDiscTexture(irisHex: string, isGhost: boolean): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 256);

  const cx = 128;
  const cy = 128;
  const r = 118;

  // Outer limbal dark ring
  const grad = ctx.createRadialGradient(cx, cy - 12, 20, cx, cy, r);
  if (isGhost) {
    // Glowing eerie white spectral iris matching CHAR_04_FEMALE_GHOST reference
    grad.addColorStop(0, '#ffffff');
    grad.addColorStop(0.55, '#e8f1ff');
    grad.addColorStop(0.84, '#94a3b8');
    grad.addColorStop(1, '#334155');
  } else {
    grad.addColorStop(0, irisHex);
    grad.addColorStop(0.58, '#3d2214');
    grad.addColorStop(0.88, '#1c0f09');
    grad.addColorStop(1, '#0d0705');
  }
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();

  // Delicate radial iris fibers for lifelike Pixar eye depth
  ctx.save();
  ctx.translate(cx, cy);
  for (let i = 0; i < 48; i++) {
    const ang = (i / 48) * Math.PI * 2;
    ctx.rotate((Math.PI * 2) / 48);
    ctx.strokeStyle = isGhost
      ? 'rgba(255, 255, 255, 0.28)'
      : i % 2 === 0
      ? 'rgba(255, 214, 153, 0.22)'
      : 'rgba(28, 14, 8, 0.22)';
    ctx.lineWidth = i % 3 === 0 ? 2.4 : 1.4;
    ctx.beginPath();
    ctx.moveTo(46, 0);
    ctx.lineTo(r - 12 + Math.sin(ang * 5) * 4, 0);
    ctx.stroke();
  }
  ctx.restore();

  // Warm lower iris bounce light (classic Pixar alive-eye glow)
  if (!isGhost) {
    const bounce = ctx.createRadialGradient(cx, cy + 44, 6, cx, cy + 44, 62);
    bounce.addColorStop(0, 'rgba(245, 182, 108, 0.68)');
    bounce.addColorStop(0.55, 'rgba(217, 152, 92, 0.28)');
    bounce.addColorStop(1, 'rgba(217, 152, 92, 0)');
    ctx.fillStyle = bounce;
    ctx.beginPath();
    ctx.arc(cx, cy, r - 6, 0, Math.PI * 2);
    ctx.fill();
  }

  // Pupil with crisp soft rim (ghost has pale ghostly glazed white core)
  ctx.fillStyle = isGhost ? 'rgba(226, 232, 240, 0.55)' : '#060403';
  ctx.beginPath();
  ctx.arc(cx, cy, isGhost ? 26 : 52, 0, Math.PI * 2);
  ctx.fill();

  // Soft studio window top reflection arc
  ctx.fillStyle = isGhost ? 'rgba(203, 213, 225, 0.22)' : 'rgba(255, 252, 245, 0.24)';
  ctx.beginPath();
  ctx.ellipse(cx, cy - 58, 54, 22, 0, 0, Math.PI * 2);
  ctx.fill();

  // Primary & secondary studio catchlights
  ctx.fillStyle = isGhost ? 'rgba(226, 232, 240, 0.84)' : 'rgba(255, 255, 255, 0.98)';
  ctx.beginPath();
  ctx.arc(cx - 34, cy - 34, 25, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = isGhost ? 'rgba(148, 163, 184, 0.5)' : 'rgba(255, 255, 255, 0.78)';
  ctx.beginPath();
  ctx.arc(cx + 32, cy + 32, 12, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createGroundShadowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(128, 128, 14, 128, 128, 124);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.65)');
  grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.28)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Sculpted anatomical stylized human head profile via LatheGeometry (defined chin, jaw, cheeks, cranium)
function createSculptedHeadGeometry(): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.0, 0.0), // Chin tip
    new THREE.Vector2(0.052, 0.01),
    new THREE.Vector2(0.092, 0.036), // Lower jaw
    new THREE.Vector2(0.122, 0.076), // Jaw corner
    new THREE.Vector2(0.138, 0.126), // Soft Pixar cheeks
    new THREE.Vector2(0.136, 0.184), // Temples / brow level
    new THREE.Vector2(0.137, 0.244), // Upper forehead
    new THREE.Vector2(0.124, 0.296), // Crown curve
    new THREE.Vector2(0.084, 0.333),
    new THREE.Vector2(0.0, 0.348), // Top of skull
  ];
  const geo = new THREE.LatheGeometry(pts, 36);
  geo.computeVertexNormals();
  return geo;
}

// Sculpted Pixar-style contoured torso (tailored waist -> chest -> rounded collar)
function createSculptedTorsoGeometry(isFemale: boolean): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = isFemale
    ? [
        new THREE.Vector2(0.148, 0.0),
        new THREE.Vector2(0.124, 0.08),
        new THREE.Vector2(0.126, 0.17),
        new THREE.Vector2(0.162, 0.27),
        new THREE.Vector2(0.174, 0.36),
        new THREE.Vector2(0.164, 0.43),
        new THREE.Vector2(0.075, 0.465),
        new THREE.Vector2(0.0, 0.468),
      ]
    : [
        new THREE.Vector2(0.156, 0.0),
        new THREE.Vector2(0.148, 0.09),
        new THREE.Vector2(0.162, 0.19),
        new THREE.Vector2(0.188, 0.31),
        new THREE.Vector2(0.202, 0.4),
        new THREE.Vector2(0.184, 0.445),
        new THREE.Vector2(0.082, 0.47),
        new THREE.Vector2(0.0, 0.472),
      ];
  const geo = new THREE.LatheGeometry(pts, 30);
  geo.computeVertexNormals();
  return geo;
}

// Gracefully flared Khmer Sampot / Gown skirt geometry
function createSculptedSkirtGeometry(): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.235, -0.62),
    new THREE.Vector2(0.214, -0.44),
    new THREE.Vector2(0.192, -0.22),
    new THREE.Vector2(0.176, -0.04),
    new THREE.Vector2(0.152, 0.05),
    new THREE.Vector2(0.0, 0.05),
  ];
  const geo = new THREE.LatheGeometry(pts, 28);
  geo.computeVertexNormals();
  return geo;
}

export class Character3DRenderer {
  private renderer: THREE.WebGLRenderer | null = null;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private pmremGenerator: THREE.PMREMGenerator | null = null;
  private envRT: THREE.WebGLRenderTarget | null = null;

  private keyLight: THREE.DirectionalLight;
  private fillLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private rimLight: THREE.DirectionalLight;
  private worldManager: World3DManager;

  private weatherSystem: SceneWeatherSystem;
  /** Visible bench under seated actors when the world is hidden behind a
   * generated backdrop (otherwise seated actors float / read as standing). */
  private seatBench: THREE.Group;

  // Triple pools keyed by Character ID + Appearance signature + rigRevision so locked characters render identically everywhere!
  private primaryRigs: Map<string, CharacterRig> = new Map();
  private secondaryRigs: Map<string, CharacterRig> = new Map();
  private tertiaryRigs: Map<string, CharacterRig> = new Map();
  private rigRevision = 1;
  private sharedHeadGeo: THREE.LatheGeometry | null = null;
  private sharedTorsoMaleGeo: THREE.LatheGeometry | null = null;
  private sharedTorsoFemaleGeo: THREE.LatheGeometry | null = null;
  private sharedSkirtGeo: THREE.LatheGeometry | null = null;

  private irisTexHuman: THREE.CanvasTexture | null = null;
  private irisTexGhost: THREE.CanvasTexture | null = null;
  private irisTexMonster: THREE.CanvasTexture | null = null;
  private kramaTex: THREE.CanvasTexture | null = null;
  private clothTex: THREE.CanvasTexture | null = null;
  private khmerSilkTex: THREE.CanvasTexture | null = null;
  private hairTex: THREE.CanvasTexture | null = null;
  private shadowTex: THREE.CanvasTexture | null = null;

  private isDisposed = false;
  private isSoftwareGl = false;
  private initFailed = false;
  private currentBufW = 0;
  private currentBufH = 0;

  constructor() {
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(34, 16 / 9, 0.1, 80);
    this.camera.position.set(0, 1.48, 2.8);

    // 4-point cinema lighting rig with shadow-casting key light
    this.hemiLight = new THREE.HemisphereLight(0xdcebff, 0x3b2c22, 0.85);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xfff1dc, 2.35);
    this.keyLight.position.set(3.8, 5.6, 4.4);
    this.keyLight.castShadow = true;
    this.keyLight.shadow.mapSize.set(2048, 2048);
    this.keyLight.shadow.radius = 3;
    this.keyLight.shadow.camera.near = 0.5;
    this.keyLight.shadow.camera.far = 24;
    this.keyLight.shadow.camera.left = -6.5;
    this.keyLight.shadow.camera.right = 6.5;
    this.keyLight.shadow.camera.top = 6.5;
    this.keyLight.shadow.camera.bottom = -6.5;
    this.keyLight.shadow.bias = -0.0004;
    this.keyLight.shadow.normalBias = 0.02;
    this.scene.add(this.keyLight);

    this.fillLight = new THREE.DirectionalLight(0xc7dfff, 0.78);
    this.fillLight.position.set(-3.0, 2.4, 3.0);
    this.scene.add(this.fillLight);

    this.rimLight = new THREE.DirectionalLight(0xfbbf24, 1.85);
    this.rimLight.position.set(-2.6, 3.4, -3.4);
    this.scene.add(this.rimLight);

    this.worldManager = new World3DManager(this.scene);
    this.weatherSystem = createWeatherSystem(this.scene);
    this.seatBench = (() => {
      const g = new THREE.Group();
      const wood = new THREE.MeshStandardMaterial({ color: 0x8a5a33, roughness: 0.8 });
      const cushion = new THREE.MeshStandardMaterial({ color: 0x7c2d3e, roughness: 0.9 });
      const seat = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.16, 0.62), cushion);
      seat.position.set(0, 0.43, 0);
      const back = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.72, 0.14), wood);
      back.position.set(0, 0.82, -0.3);
      const backPad = new THREE.Mesh(new THREE.BoxGeometry(1.95, 0.5, 0.08), cushion);
      backPad.position.set(0, 0.84, -0.21);
      g.add(seat, back, backPad);
      [-1.02, 1.02].forEach((x) => {
        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.34, 0.62), wood);
        arm.position.set(x, 0.66, 0);
        g.add(arm);
      });
      [-0.95, 0.95].forEach((x) => {
        [-0.22, 0.22].forEach((z) => {
          const leg = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.38, 0.09), wood);
          leg.position.set(x, 0.19, z);
          g.add(leg);
        });
      });
      g.visible = false;
      return g;
    })();
    this.scene.add(this.seatBench);
  }

  private ensureInitialized(isPortrait: boolean): boolean {
    if (this.isDisposed || this.initFailed) return false;

    const targetW = this.isSoftwareGl
      ? isPortrait
        ? 360
        : 640
      : isPortrait
      ? 720
      : 1280;
    const targetH = this.isSoftwareGl
      ? isPortrait
        ? 640
        : 360
      : isPortrait
      ? 1280
      : 720;

    if (!this.renderer) {
      try {
        this.isSoftwareGl = detectSoftwareWebGL();
        const initW = this.isSoftwareGl
          ? isPortrait
            ? 360
            : 640
          : isPortrait
          ? 720
          : 1280;
        const initH = this.isSoftwareGl
          ? isPortrait
            ? 640
            : 360
          : isPortrait
          ? 1280
          : 720;

        const renderer = new THREE.WebGLRenderer({
          alpha: true,
          antialias: !this.isSoftwareGl,
          preserveDrawingBuffer: true,
          powerPreference: 'high-performance',
        });
        renderer.setPixelRatio(1);
        renderer.setSize(initW, initH, false);
        renderer.outputColorSpace = THREE.SRGBColorSpace;
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.12;
        renderer.shadowMap.enabled = !this.isSoftwareGl;
        renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        renderer.setClearColor(0x000000, 0);

        const pmrem = new THREE.PMREMGenerator(renderer);
        const roomEnv = new RoomEnvironment();
        const envRT = pmrem.fromScene(roomEnv, 0.04);
        this.scene.environment = envRT.texture;
        roomEnv.dispose();

        this.renderer = renderer;
        this.pmremGenerator = pmrem;
        this.envRT = envRT;
        this.currentBufW = initW;
        this.currentBufH = initH;

        this.sharedHeadGeo = createSculptedHeadGeometry();
        this.sharedTorsoMaleGeo = createSculptedTorsoGeometry(false);
        this.sharedTorsoFemaleGeo = createSculptedTorsoGeometry(true);
        this.sharedSkirtGeo = createSculptedSkirtGeometry();
        this.irisTexHuman = createIrisDiscTexture('#7c4321', false);
        this.irisTexGhost = createIrisDiscTexture('#64748b', true);
        this.irisTexMonster = createIrisDiscTexture('#f59e0b', false);
        this.kramaTex = createKramaTexture('#991b1b', '#f8fafc');
        this.clothTex = createClothWeaveTexture();
        this.khmerSilkTex = createKhmerSilkTexture();
        this.hairTex = createHairStrandTexture();
        this.shadowTex = createGroundShadowTexture();
      } catch {
        this.initFailed = true;
        return false;
      }
    } else if (this.currentBufW !== targetW || this.currentBufH !== targetH) {
      this.renderer.setSize(targetW, targetH, false);
      this.currentBufW = targetW;
      this.currentBufH = targetH;
    }

    const desiredAspect = isPortrait ? 9 / 16 : 16 / 9;
    if (Math.abs(this.camera.aspect - desiredAspect) > 0.01) {
      this.camera.aspect = desiredAspect;
      this.camera.updateProjectionMatrix();
    }

    return true;
  }

  /**
   * Immediately purges all cached 3D character rigs from memory & scene graph
   * whenever Character References are replaced or updated, so old rigs can NEVER reappear.
   */
  public clearRigCache() {
    const clearPool = (pool: Map<string, CharacterRig>) => {
      pool.forEach((rig) => {
        this.scene.remove(rig.root);
        rig.dynamicProps.dispose();
      });
      pool.clear();
    };
    clearPool(this.primaryRigs);
    clearPool(this.secondaryRigs);
    clearPool(this.tertiaryRigs);
    this.rigRevision += 1;
  }

  private getRigFromPool(
    pool: Map<string, CharacterRig>,
    archetype: CharacterArchetype,
    appearance?: CharacterAppearance
  ): CharacterRig {
    const resolved = resolveEffectiveActor(archetype, appearance?.id, appearance);
    const key = makeRigCacheKey(resolved.archetype, resolved.appearance, this.rigRevision);
    const existing = pool.get(key);
    if (existing) return existing;

    // Cap pool size cleanly if user imports many scripts in one session
    if (pool.size >= 18) {
      const oldestKey = pool.keys().next().value;
      if (oldestKey) {
        const oldRig = pool.get(oldestKey);
        if (oldRig) {
          this.scene.remove(oldRig.root);
          oldRig.dynamicProps.dispose();
        }
        pool.delete(oldestKey);
      }
    }

    const rig = this.buildFilmCharacterRig(resolved.archetype, resolved.appearance);
    rig.root.visible = false;
    this.scene.add(rig.root);
    pool.set(key, rig);
    return rig;
  }

  private buildFilmCharacterRig(
    archetype: CharacterArchetype,
    appearance?: CharacterAppearance
  ): CharacterRig {
    const lockedId = appearance?.id || '';
    const isGhost = archetype === 'ghost_female' || lockedId === 'CHAR_04_FEMALE_GHOST';
    const isChild = archetype === 'child' || lockedId === 'CHAR_02_VISAL';
    const isMonster = archetype === 'monster_giant';
    const isKing = archetype === 'king';
    const isQueen = archetype === 'queen';
    const isFemale =
      archetype === 'female_young' ||
      archetype === 'female_old' ||
      archetype === 'queen' ||
      isGhost ||
      lockedId === 'CHAR_03_HOTEL_MAID';
    const isElder =
      archetype === 'male_old' ||
      archetype === 'female_old' ||
      lockedId === 'CHAR_01_HOTEL_GRANDPA';
    const isHotelOwner =
      appearance?.costume === 'hotel-owner' || lockedId === 'CHAR_01_HOTEL_GRANDPA';
    const isHotelBoy =
      appearance?.costume === 'hotel-boy' || lockedId === 'CHAR_02_VISAL';
    const isHotelMaid =
      appearance?.costume === 'hotel-maid' || lockedId === 'CHAR_03_HOTEL_MAID';
    const costume: CostumeStyle = isHotelOwner
      ? 'hotel-owner'
      : isHotelBoy
      ? 'hotel-boy'
      : isHotelMaid
      ? 'hotel-maid'
      : isGhost
      ? 'horror-ghost'
      : appearance?.costume ||
        (isKing || isQueen
          ? 'royal-khmer'
          : isMonster
          ? 'hero-adventure'
          : 'modern');
    const isRoyal = isKing || isQueen || costume === 'royal-khmer';
    const isKhmerTrad = costume === 'khmer-traditional' || isRoyal;

    // Film-accurate Cambodian stylized color palette with consistent Character Bible overrides!
    const skinHex = isGhost
      ? 0xbfc7cf
      : isMonster
      ? 0x2d5a3c // Iconic emerald Yaksha / 3D cartoon giant skin
      : isHotelOwner
      ? 0xd9a078
      : isHotelBoy
      ? 0xf0c19d
      : isHotelMaid
      ? 0xf1c2a0
      : archetype === 'male_old'
      ? 0xd29c76
      : archetype === 'female_old'
      ? 0xdca984
      : archetype === 'child'
      ? 0xecbe9a
      : archetype === 'female_young' || isQueen
      ? 0xf0c19d
      : archetype === 'male_young' || isKing
      ? 0xd8a37c
      : 0xe0ae88;

    const defaultHairHex = isHotelOwner
      ? 0xc7cdd6
      : isHotelBoy
      ? 0x16161a
      : isHotelMaid
      ? 0x1c1614
      : isElder
      ? 0xc8cbd0
      : isGhost
      ? 0x0c0d10
      : isMonster
      ? 0x1c1917
      : archetype === 'female_young' || isQueen
      ? 0x1a1412
      : 0x171412;
    const hairHex = parseHexColor(appearance?.hairColor, defaultHairHex);

    const defaultOutfitPrimary = isHotelOwner
      ? 0x6b728e
      : isHotelBoy
      ? 0x2563eb
      : isHotelMaid
      ? 0xe87aa4
      : archetype === 'narrator'
      ? 0x1e293b
      : isKing
      ? 0x881337 // Royal Khmer Crimson & Gold Silk Tunic
      : isQueen
      ? 0xbe123c // Royal Khmer Ruby Silk Sbey & Gown
      : isMonster
      ? 0x3b1d14 // Giant Yaksha Leather & Gold Armor
      : archetype === 'male_young'
      ? 0x264653
      : archetype === 'male_old'
      ? 0x5a3e31
      : archetype === 'female_young'
      ? 0x0f766e
      : archetype === 'female_old'
      ? 0x6b2139
      : archetype === 'child'
      ? 0x2563eb
      : 0xd6cec2;
    const outfitPrimaryHex = parseHexColor(appearance?.primaryColor, defaultOutfitPrimary);

    const defaultOutfitAccent = isHotelOwner
      ? 0x2f3136
      : isHotelBoy
      ? 0x1e2433
      : isHotelMaid
      ? 0xf8fafc
      : archetype === 'narrator'
      ? 0xdc2626
      : isRoyal
      ? 0xf4c44e // Gilded Khmer royal gold
      : isMonster
      ? 0xf59e0b
      : archetype === 'male_young'
      ? 0xf8fafc
      : archetype === 'male_old'
      ? 0xf5ebd6
      : archetype === 'female_young'
      ? 0xf59e0b
      : archetype === 'female_old'
      ? 0xd97706
      : archetype === 'child'
      ? 0xfacc15
      : 0x9ca3af;
    const outfitAccentHex = parseHexColor(appearance?.accentColor, defaultOutfitAccent);

    const pantsHex = isHotelOwner
      ? 0x2f3136
      : isHotelBoy
      ? 0x1e2433
      : isHotelMaid
      ? outfitPrimaryHex
      : isRoyal
      ? 0x4c1d95 // Rich royal indigo-purple Sampot Chang Kben
      : isMonster
      ? 0x292524
      : archetype === 'narrator'
      ? 0x0f172a
      : archetype === 'male_young'
      ? 0x1e293b
      : archetype === 'male_old'
      ? 0x292524
      : archetype === 'female_young'
      ? 0x1e1b4b
      : archetype === 'female_old'
      ? 0x271923
      : archetype === 'child'
      ? 0x1e3a5f
      : 0xd6cec2;

    const fabricTex = isKhmerTrad ? this.khmerSilkTex : this.clothTex;

    const skinMat = new THREE.MeshPhysicalMaterial({
      color: skinHex,
      roughness: 0.44,
      metalness: 0.0,
      sheen: 0.45,
      sheenRoughness: 0.56,
      sheenColor: new THREE.Color(isGhost ? 0x94a3b8 : isMonster ? 0x6ee7b7 : 0xffbda0),
      clearcoat: 0.06,
      clearcoatRoughness: 0.55,
      emissive: isGhost ? new THREE.Color(0x1e293b) : new THREE.Color(0x000000),
      emissiveIntensity: isGhost ? 0.2 : 0,
    });

    const blushMat = new THREE.MeshStandardMaterial({
      color: isGhost ? 0x475569 : 0xf27d83,
      roughness: 0.72,
      metalness: 0,
      transparent: true,
      opacity: isGhost ? 0.2 : isHotelBoy || isHotelMaid ? 0.34 : 0.28,
      depthWrite: false,
    });

    const hairMat = new THREE.MeshPhysicalMaterial({
      color: hairHex,
      map: this.hairTex,
      roughness: isElder ? 0.36 : 0.26,
      metalness: 0.06,
      clearcoat: 0.48,
      clearcoatRoughness: 0.24,
      sheen: 0.62,
      sheenRoughness: 0.42,
      sheenColor: new THREE.Color(isElder ? 0xffffff : 0xcbd5e1),
    });

    const outfitPrimaryMat = new THREE.MeshPhysicalMaterial({
      color: outfitPrimaryHex,
      map: isGhost ? this.clothTex : fabricTex,
      roughness: isGhost ? 0.88 : isRoyal ? 0.48 : 0.7,
      metalness: isRoyal ? 0.08 : 0.02,
      sheen: isRoyal ? 0.68 : 0.34,
      sheenRoughness: 0.55,
      sheenColor: new THREE.Color(isRoyal ? 0xfde68a : isHotelMaid ? 0xfbcfe8 : 0xe2e8f0),
      transparent: isGhost,
      opacity: isGhost ? 0.94 : 1.0,
      emissive: isGhost ? new THREE.Color(0x334155) : new THREE.Color(0x000000),
      emissiveIntensity: isGhost ? 0.14 : 0,
    });

    const outfitAccentMat = new THREE.MeshPhysicalMaterial({
      color: outfitAccentHex,
      map: isKhmerTrad ? this.khmerSilkTex : this.clothTex,
      roughness: isRoyal ? 0.36 : 0.55,
      metalness: isRoyal ? 0.22 : 0.05,
      sheen: 0.45,
      sheenColor: new THREE.Color(0xfef3c7),
    });

    const crispWhiteMat = new THREE.MeshPhysicalMaterial({
      color: 0xf8fafc,
      map: this.clothTex,
      roughness: 0.68,
      metalness: 0.0,
      sheen: 0.35,
      sheenColor: new THREE.Color(0xffffff),
    });

    const pantsMat = new THREE.MeshPhysicalMaterial({
      color: pantsHex,
      map: isGhost ? this.clothTex : fabricTex,
      roughness: isRoyal ? 0.52 : 0.78,
      metalness: 0.02,
      sheen: isRoyal ? 0.55 : 0.25,
      sheenRoughness: 0.6,
      sheenColor: new THREE.Color(isRoyal ? 0xfde68a : 0xcbd5e1),
    });

    const shoeMat = new THREE.MeshPhysicalMaterial({
      color: isHotelBoy ? 0x1d4ed8 : isHotelOwner ? 0x4a2c1d : 0x18181b,
      roughness: isHotelBoy ? 0.42 : 0.28,
      metalness: isHotelBoy ? 0.05 : 0.14,
      clearcoat: isHotelBoy ? 0.22 : 0.38,
      clearcoatRoughness: 0.24,
    });

    const shoeSoleMat = new THREE.MeshStandardMaterial({
      color: isHotelOwner ? 0x3b2316 : 0xf8fafc,
      roughness: 0.72,
    });

    const metalGoldMat = new THREE.MeshPhysicalMaterial({
      color: 0xf6c95e,
      roughness: 0.18,
      metalness: 0.92,
      clearcoat: 0.45,
      clearcoatRoughness: 0.15,
    });

    const metalSilverMat = new THREE.MeshPhysicalMaterial({
      color: 0xd4d8e0,
      roughness: 0.2,
      metalness: 0.9,
      clearcoat: 0.4,
    });

    const scleraMat = new THREE.MeshPhysicalMaterial({
      color: isGhost ? 0xf1f5f9 : 0xfcfbf9,
      roughness: 0.12,
      metalness: 0.02,
      clearcoat: 0.9,
      clearcoatRoughness: 0.08,
      emissive: isGhost ? new THREE.Color(0xe2e8f0) : new THREE.Color(0x000000),
      emissiveIntensity: isGhost ? 0.65 : 0,
    });

    const corneaMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      roughness: 0.04,
      metalness: 0.0,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
    });

    const irisMat = new THREE.MeshBasicMaterial({
      map: isGhost ? this.irisTexGhost : isMonster ? this.irisTexMonster : this.irisTexHuman,
      transparent: true,
    });

    const lashMat = new THREE.MeshStandardMaterial({
      color: 0x120e0d,
      roughness: 0.35,
      metalness: 0.05,
    });

    const lipMat = new THREE.MeshPhysicalMaterial({
      color: isGhost ? 0x3f242c : isMonster ? 0x1f3d28 : isFemale ? 0xd05868 : 0xaa665b,
      roughness: 0.28,
      metalness: 0.02,
      clearcoat: isFemale && !isGhost ? 0.45 : 0.12,
      clearcoatRoughness: 0.28,
    });

    const mouthInnerMat = new THREE.MeshStandardMaterial({
      color: 0x3b1016,
      roughness: 0.9,
      metalness: 0,
    });

    const teethMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      roughness: 0.18,
      metalness: 0.02,
      clearcoat: 0.5,
    });

    const root = new THREE.Group();
    const baseHeightScale = isChild ? 0.78 : isMonster ? 1.24 : isFemale ? 0.96 : 1.0;
    root.scale.setScalar(baseHeightScale);

    // Grounded soft contact shadow under shoes
    const shadowMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(1.1, 1.1),
      new THREE.MeshBasicMaterial({
        map: this.shadowTex,
        transparent: true,
        depthWrite: false,
        opacity: isGhost ? 0.32 : 0.65,
      })
    );
    shadowMesh.rotation.x = -Math.PI / 2;
    shadowMesh.position.y = 0.01;
    root.add(shadowMesh);

    // Pelvis sits at natural hip height (0.86m for ~1.72m stylized human)
    const pelvisGroup = new THREE.Group();
    pelvisGroup.position.y = 0.86;
    root.add(pelvisGroup);

    // Pelvis / hip core
    const pelvisMesh = new THREE.Mesh(
      new THREE.SphereGeometry(isFemale ? 0.155 : 0.148, 18, 12),
      isGhost ? outfitPrimaryMat : pantsMat
    );
    pelvisMesh.scale.set(1.16, 0.72, 0.84);
    pelvisGroup.add(pelvisMesh);

    // ===== ARTICULATED LEGS & SHOES (Real walking stride!) =====
    const buildLeg = (side: -1 | 1) => {
      const hip = new THREE.Group();
      hip.position.set(side * 0.095, -0.02, 0);
      pelvisGroup.add(hip);

      if (!isGhost) {
        if (isHotelBoy) {
          // Dark navy-black shorts ending cleanly above knee + bare skin knee
          const shortLeg = new THREE.Mesh(
            new THREE.CylinderGeometry(0.074, 0.068, 0.28, 16),
            pantsMat
          );
          shortLeg.position.y = -0.15;
          hip.add(shortLeg);

          const lowerThighSkin = new THREE.Mesh(
            new THREE.CapsuleGeometry(0.054, 0.12, 8, 12),
            skinMat
          );
          lowerThighSkin.position.y = -0.34;
          hip.add(lowerThighSkin);
        } else {
          const thigh = new THREE.Mesh(
            new THREE.CapsuleGeometry(0.068, 0.3, 8, 14),
            isHotelMaid ? skinMat : pantsMat
          );
          thigh.position.y = -0.2;
          hip.add(thigh);
        }
      }

      const knee = new THREE.Group();
      knee.position.set(0, -0.41, 0);
      hip.add(knee);

      if (isGhost) {
        // Bare pale spectral feet peeking below tattered ivory gown
        const bareFoot = new THREE.Mesh(new THREE.CapsuleGeometry(0.04, 0.08, 6, 10), skinMat);
        bareFoot.rotation.x = Math.PI / 2;
        bareFoot.position.set(0, -0.415, 0.032);
        knee.add(bareFoot);
      } else if (isHotelBoy) {
        // Bare upper calf + crisp white crew sock + royal-blue sneaker with white sole & laces!
        const upperCalf = new THREE.Mesh(new THREE.CapsuleGeometry(0.05, 0.16, 8, 12), skinMat);
        upperCalf.position.y = -0.11;
        knee.add(upperCalf);

        const whiteSock = new THREE.Mesh(
          new THREE.CylinderGeometry(0.054, 0.048, 0.15, 14),
          crispWhiteMat
        );
        whiteSock.position.y = -0.295;
        knee.add(whiteSock);

        const sneaker = new THREE.Mesh(new THREE.CapsuleGeometry(0.054, 0.095, 6, 12), shoeMat);
        sneaker.rotation.x = Math.PI / 2;
        sneaker.position.set(0, -0.396, 0.038);
        knee.add(sneaker);

        const sole = new THREE.Mesh(new THREE.BoxGeometry(0.098, 0.022, 0.178), shoeSoleMat);
        sole.position.set(0, -0.442, 0.038);
        knee.add(sole);

        // White sneaker laces & toe cap
        for (let l = 0; l < 2; l++) {
          const lace = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.008, 0.014), crispWhiteMat);
          lace.position.set(0, -0.352, 0.035 + l * 0.024);
          knee.add(lace);
        }
      } else if (isHotelOwner) {
        // Charcoal trousers + bare foot in brown leather strap sandals!
        const calf = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.28, 8, 14), pantsMat);
        calf.position.y = -0.18;
        knee.add(calf);

        const bareFoot = new THREE.Mesh(new THREE.CapsuleGeometry(0.046, 0.085, 6, 12), skinMat);
        bareFoot.rotation.x = Math.PI / 2;
        bareFoot.position.set(0, -0.402, 0.036);
        knee.add(bareFoot);

        const sandalSole = new THREE.Mesh(new THREE.BoxGeometry(0.098, 0.02, 0.175), shoeSoleMat);
        sandalSole.position.set(0, -0.442, 0.036);
        knee.add(sandalSole);

        const strapFront = new THREE.Mesh(new THREE.BoxGeometry(0.098, 0.022, 0.026), shoeMat);
        strapFront.position.set(0, -0.392, 0.062);
        knee.add(strapFront);

        const strapBack = new THREE.Mesh(new THREE.BoxGeometry(0.098, 0.022, 0.028), shoeMat);
        strapBack.position.set(0, -0.386, 0.012);
        knee.add(strapBack);
      } else if (isHotelMaid) {
        // Bare lower legs + sleek black ballet flats
        const calf = new THREE.Mesh(new THREE.CapsuleGeometry(0.048, 0.29, 8, 14), skinMat);
        calf.position.y = -0.19;
        knee.add(calf);

        const footTop = new THREE.Mesh(new THREE.CapsuleGeometry(0.04, 0.06, 6, 10), skinMat);
        footTop.rotation.x = Math.PI / 2;
        footTop.position.set(0, -0.392, 0.022);
        knee.add(footTop);

        const flatShoe = new THREE.Mesh(new THREE.CapsuleGeometry(0.048, 0.095, 6, 12), shoeMat);
        flatShoe.rotation.x = Math.PI / 2;
        flatShoe.scale.set(1.0, 1.0, 0.68);
        flatShoe.position.set(0, -0.415, 0.038);
        knee.add(flatShoe);
      } else {
        const calf = new THREE.Mesh(
          new THREE.CapsuleGeometry(0.056, 0.29, 8, 14),
          pantsMat
        );
        calf.position.y = -0.19;
        knee.add(calf);

        // Stylized shoe with contrasting sole strip
        const shoe = new THREE.Mesh(new THREE.CapsuleGeometry(0.052, 0.09, 6, 12), shoeMat);
        shoe.rotation.x = Math.PI / 2;
        shoe.position.set(0, -0.398, 0.036);
        knee.add(shoe);

        const sole = new THREE.Mesh(new THREE.BoxGeometry(0.092, 0.018, 0.165), shoeSoleMat);
        sole.position.set(0, -0.442, 0.036);
        knee.add(sole);
      }

      return { hip, knee };
    };

    const leftLeg = buildLeg(-1);
    const rightLeg = buildLeg(1);

    // Traditional Khmer skirt / hotel maid uniform skirt + white apron / ghost tattered vintage gown
    if (isGhost) {
      const gown = new THREE.Mesh(
        new THREE.CylinderGeometry(0.14, 0.3, 0.78, 24),
        outfitPrimaryMat
      );
      gown.position.y = -0.31;
      pelvisGroup.add(gown);

      // Layered ragged torn strips hanging around the tattered hem of the vintage ivory ghost dress
      for (let t = 0; t < 10; t++) {
        const ang = (t / 10) * Math.PI * 2;
        const shredH = 0.18 + (t % 3) * 0.06;
        const shred = new THREE.Mesh(
          new THREE.ConeGeometry(0.052, shredH, 5),
          outfitPrimaryMat
        );
        shred.rotation.x = Math.PI;
        shred.position.set(
          Math.cos(ang) * 0.255,
          -0.67 - (t % 2) * 0.04,
          Math.sin(ang) * 0.22
        );
        pelvisGroup.add(shred);
      }
    } else if (isHotelMaid) {
      // Knee-length pastel rose-pink hotel maid dress skirt + crisp white waist apron & rear white bow!
      const maidSkirt = new THREE.Mesh(
        new THREE.CylinderGeometry(0.145, 0.275, 0.48, 26),
        outfitPrimaryMat
      );
      maidSkirt.scale.set(1.06, 1.0, 0.88);
      maidSkirt.position.y = -0.2;
      pelvisGroup.add(maidSkirt);

      // Crisp white waist apron band
      const apronBand = new THREE.Mesh(
        new THREE.TorusGeometry(0.156, 0.018, 10, 26),
        crispWhiteMat
      );
      apronBand.rotation.x = Math.PI / 2;
      apronBand.scale.set(1.04, 0.88, 1);
      apronBand.position.y = 0.04;
      pelvisGroup.add(apronBand);

      // Front white rounded maid apron panel (curved half-cylinder right in front of pink skirt)
      const apronPanel = new THREE.Mesh(
        new THREE.CylinderGeometry(0.16, 0.235, 0.34, 20, 1, false, -Math.PI * 0.36, Math.PI * 0.72),
        crispWhiteMat
      );
      apronPanel.scale.set(1.06, 1.0, 0.92);
      apronPanel.position.set(0, -0.14, 0.025);
      pelvisGroup.add(apronPanel);

      // Rear white bow loops + tails on back of waist (visible in side/turnaround angles)
      const bowCenter = new THREE.Mesh(new THREE.SphereGeometry(0.024, 10, 8), crispWhiteMat);
      bowCenter.position.set(0, 0.03, -0.152);
      pelvisGroup.add(bowCenter);
      for (const sx of [-1, 1]) {
        const bowLoop = new THREE.Mesh(new THREE.SphereGeometry(0.036, 10, 8), crispWhiteMat);
        bowLoop.scale.set(1.15, 0.72, 0.55);
        bowLoop.position.set(sx * 0.042, 0.035, -0.16);
        pelvisGroup.add(bowLoop);

        const bowTail = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.14, 0.014), crispWhiteMat);
        bowTail.position.set(sx * 0.026, -0.05, -0.168);
        bowTail.rotation.z = sx * 0.18;
        bowTail.rotation.x = 0.14;
        pelvisGroup.add(bowTail);
      }
    } else if (isFemale) {
      const sampot = new THREE.Mesh(this.sharedSkirtGeo!, pantsMat);
      sampot.position.y = 0.02;
      sampot.scale.set(1.06, 1.0, 0.88);
      pelvisGroup.add(sampot);

      // Gilded hem band on Khmer traditional/royal Sampot
      if (isKhmerTrad) {
        const hemTrim = new THREE.Mesh(
          new THREE.TorusGeometry(0.225, 0.014, 10, 28),
          metalGoldMat
        );
        hemTrim.rotation.x = Math.PI / 2;
        hemTrim.scale.set(1.06, 0.88, 1);
        hemTrim.position.y = -0.58;
        pelvisGroup.add(hemTrim);
      }

      const goldBelt = new THREE.Mesh(
        new THREE.TorusGeometry(0.155, 0.016, 10, 26),
        metalGoldMat
      );
      goldBelt.rotation.x = Math.PI / 2;
      goldBelt.position.y = 0.05;
      pelvisGroup.add(goldBelt);

      const beltClasp = new THREE.Mesh(new THREE.OctahedronGeometry(0.026, 0), metalGoldMat);
      beltClasp.position.set(0, 0.05, 0.152);
      pelvisGroup.add(beltClasp);
    } else if (isHotelOwner) {
      // Untucked straight lower hem of Grandpa's slate-blue mandarin shirt draping cleanly over charcoal pants
      const shirtHem = new THREE.Mesh(
        new THREE.CylinderGeometry(0.182, 0.194, 0.22, 22),
        outfitPrimaryMat
      );
      shirtHem.scale.set(1.08, 1.0, 0.74);
      shirtHem.position.y = -0.04;
      pelvisGroup.add(shirtHem);

      // Two front lower patch pockets matching Grandpa's shirt
      for (const px of [-0.105, 0.105]) {
        const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.078, 0.016), outfitPrimaryMat);
        pocket.position.set(px, -0.04, 0.142);
        pelvisGroup.add(pocket);
      }
    } else if (!isHotelBoy) {
      const belt = new THREE.Mesh(
        new THREE.CylinderGeometry(0.165, 0.162, 0.048, 22),
        shoeMat
      );
      belt.position.y = 0.05;
      pelvisGroup.add(belt);

      const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.042, 0.03), metalGoldMat);
      buckle.position.set(0, 0.05, 0.16);
      pelvisGroup.add(buckle);
    }

    // ===== UPPER SPINE & SCULPTED CONTOURED TORSO =====
    const spineGroup = new THREE.Group();
    spineGroup.position.y = 0.05;
    pelvisGroup.add(spineGroup);

    const chestTopR = isFemale ? 0.168 : isChild ? 0.16 : 0.195;
    const torsoMesh = new THREE.Mesh(
      isFemale ? this.sharedTorsoFemaleGeo! : this.sharedTorsoMaleGeo!,
      outfitPrimaryMat
    );
    torsoMesh.position.y = 0.0;
    torsoMesh.scale.set(isChild ? 0.92 : 1.08, 1.0, 0.72);
    spineGroup.add(torsoMesh);

    // Smooth anatomical shoulder yoke
    const shoulderYoke = new THREE.Mesh(
      new THREE.SphereGeometry(chestTopR * 1.04, 24, 16),
      outfitPrimaryMat
    );
    shoulderYoke.scale.set(1.18, 0.44, 0.72);
    shoulderYoke.position.y = 0.425;
    spineGroup.add(shoulderYoke);

    // Wardrobe details per archetype + Authentic Cambodian / Royal / Fantasy / Hero / Hotel Reference Costumes!
    if (isHotelOwner) {
      // Grandpa Hotel Owner: Raised slate-blue Mandarin collar + center button placket + 4 dark buttons
      const mandarinCollar = new THREE.Mesh(
        new THREE.CylinderGeometry(0.072, 0.078, 0.052, 18),
        outfitPrimaryMat
      );
      mandarinCollar.position.set(0, 0.468, 0.006);
      spineGroup.add(mandarinCollar);

      const placket = new THREE.Mesh(
        new THREE.BoxGeometry(0.024, 0.42, 0.014),
        outfitPrimaryMat
      );
      placket.position.set(0, 0.24, 0.148);
      spineGroup.add(placket);

      const btnMat = new THREE.MeshStandardMaterial({ color: 0x3f4558, roughness: 0.42 });
      for (let b = 0; b < 4; b++) {
        const btn = new THREE.Mesh(new THREE.SphereGeometry(0.01, 10, 8), btnMat);
        btn.position.set(0, 0.4 - b * 0.085, 0.156);
        spineGroup.add(btn);
      }

      const chestPocket = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.066, 0.014), outfitPrimaryMat);
      chestPocket.position.set(0.095, 0.31, 0.144);
      spineGroup.add(chestPocket);
    } else if (isHotelBoy) {
      // Visal (12yo boy): Bright royal-blue collared polo shirt with folded collar & front button placket (NO suspenders!)
      const poloCollar = new THREE.Mesh(
        new THREE.TorusGeometry(0.076, 0.022, 10, 22),
        outfitPrimaryMat
      );
      poloCollar.rotation.x = Math.PI / 2 + 0.18;
      poloCollar.position.set(0, 0.458, 0.012);
      spineGroup.add(poloCollar);

      const poloPlacket = new THREE.Mesh(
        new THREE.BoxGeometry(0.026, 0.17, 0.014),
        outfitPrimaryMat
      );
      poloPlacket.position.set(0, 0.37, 0.142);
      spineGroup.add(poloPlacket);

      for (let b = 0; b < 2; b++) {
        const pBtn = new THREE.Mesh(new THREE.SphereGeometry(0.0085, 8, 8), crispWhiteMat);
        pBtn.position.set(0, 0.41 - b * 0.055, 0.151);
        spineGroup.add(pBtn);
      }
    } else if (isHotelMaid) {
      // Hotel Maid: Rose-pink dress bodice + crisp white pointed collar + small white chest name badge + white front buttons
      const maidCollarL = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.022, 0.055), crispWhiteMat);
      maidCollarL.position.set(-0.048, 0.455, 0.068);
      maidCollarL.rotation.set(0.32, 0.25, -0.35);
      spineGroup.add(maidCollarL);

      const maidCollarR = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.022, 0.055), crispWhiteMat);
      maidCollarR.position.set(0.048, 0.455, 0.068);
      maidCollarR.rotation.set(0.32, -0.25, 0.35);
      spineGroup.add(maidCollarR);

      const collarBack = new THREE.Mesh(
        new THREE.TorusGeometry(0.074, 0.016, 8, 18),
        crispWhiteMat
      );
      collarBack.rotation.x = Math.PI / 2;
      collarBack.position.set(0, 0.462, 0.002);
      spineGroup.add(collarBack);

      // Small white hotel name tag badge on left chest
      const nameBadge = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.02, 0.01), crispWhiteMat);
      nameBadge.position.set(0.078, 0.33, 0.132);
      spineGroup.add(nameBadge);

      for (let b = 0; b < 3; b++) {
        const mBtn = new THREE.Mesh(new THREE.SphereGeometry(0.008, 8, 8), crispWhiteMat);
        mBtn.position.set(0, 0.39 - b * 0.07, 0.138);
        spineGroup.add(mBtn);
      }
    } else if (isRoyal) {
      // Ornate Royal Khmer Gold Collar (Sorangkor) & Diagonal Silk Sbey Sash
      const royalCollar = new THREE.Mesh(
        new THREE.TorusGeometry(0.145, 0.026, 10, 24),
        metalGoldMat
      );
      royalCollar.rotation.x = Math.PI / 2;
      royalCollar.position.set(0, 0.44, 0.01);
      spineGroup.add(royalCollar);

      const royalSash = new THREE.Mesh(
        new THREE.TorusGeometry(0.195, 0.044, 10, 24),
        metalGoldMat
      );
      royalSash.position.set(0.015, 0.26, 0.018);
      royalSash.rotation.set(0.42, 0.24, 0.65);
      royalSash.scale.set(1.06, 1.12, 0.68);
      spineGroup.add(royalSash);

      // Gilded Shoulder Epaulets
      for (const sx of [-0.21, 0.21]) {
        const ep = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.14, 6), metalGoldMat);
        ep.position.set(sx, 0.47, 0);
        ep.rotation.z = sx > 0 ? -0.65 : 0.65;
        spineGroup.add(ep);
      }
    } else if (isMonster) {
      // Yaksha / Fantasy Giant Gold Chest Medallion & Armored Straps
      const strap = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.036, 8, 20), metalGoldMat);
      strap.position.set(0, 0.28, 0.01);
      strap.rotation.set(0.4, 0.2, 0.7);
      spineGroup.add(strap);
      const med = new THREE.Mesh(new THREE.OctahedronGeometry(0.055, 0), metalGoldMat);
      med.position.set(0, 0.3, 0.16);
      spineGroup.add(med);
    } else if (isKhmerTrad) {
      // Authentic Cambodian Checkered Krama Scarf (men) or Golden Silk Sbey Sash (women)!
      if (isFemale) {
        const sbey = new THREE.Mesh(
          new THREE.TorusGeometry(0.185, 0.04, 10, 24),
          outfitAccentMat
        );
        sbey.position.set(0.015, 0.27, 0.015);
        sbey.rotation.set(0.42, 0.24, 0.65);
        sbey.scale.set(1.06, 1.12, 0.68);
        spineGroup.add(sbey);
      } else {
        const kramaMat = new THREE.MeshStandardMaterial({
          map: this.kramaTex,
          roughness: 0.85,
        });
        const kramaLoop = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.032, 8, 22), kramaMat);
        kramaLoop.rotation.x = Math.PI / 2.2;
        kramaLoop.position.set(0, 0.44, 0.02);
        spineGroup.add(kramaLoop);
        const kramaTail = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.26, 0.022), kramaMat);
        kramaTail.position.set(-0.07, 0.29, 0.14);
        kramaTail.rotation.z = 0.12;
        spineGroup.add(kramaTail);
      }
    } else if (costume === 'hero-adventure' || costume === 'fantasy-mage') {
      // Flowing Hero / Mage Cape & Glowing Emblem
      const cape = new THREE.Mesh(
        new THREE.BoxGeometry(0.38, 0.68, 0.035),
        outfitAccentMat
      );
      cape.position.set(0, 0.16, -0.14);
      cape.rotation.x = 0.12;
      spineGroup.add(cape);

      const emblem = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.035, 0),
        new THREE.MeshStandardMaterial({
          color: 0x38bdf8,
          emissive: 0x0ea5e9,
          emissiveIntensity: 0.9,
          roughness: 0.2,
        })
      );
      emblem.position.set(0, 0.35, 0.15);
      spineGroup.add(emblem);
    } else if (archetype === 'narrator') {
      const whiteShirt = new THREE.Mesh(
        new THREE.CylinderGeometry(0.088, 0.04, 0.24, 14),
        new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.76, metalness: 0 })
      );
      whiteShirt.position.set(0, 0.35, 0.11);
      whiteShirt.scale.set(1, 1, 0.36);
      spineGroup.add(whiteShirt);

      const tieKnot = new THREE.Mesh(new THREE.OctahedronGeometry(0.026, 0), outfitAccentMat);
      tieKnot.position.set(0, 0.42, 0.145);
      spineGroup.add(tieKnot);

      const tieBlade = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.21, 0.016), outfitAccentMat);
      tieBlade.position.set(0, 0.3, 0.148);
      spineGroup.add(tieBlade);

      const tieClip = new THREE.Mesh(new THREE.BoxGeometry(0.046, 0.011, 0.022), metalGoldMat);
      tieClip.position.set(0, 0.32, 0.155);
      spineGroup.add(tieClip);

      const lapelGeo = new THREE.BoxGeometry(0.045, 0.24, 0.025);
      const lLapel = new THREE.Mesh(lapelGeo, outfitPrimaryMat);
      lLapel.position.set(-0.072, 0.34, 0.138);
      lLapel.rotation.z = -0.22;
      spineGroup.add(lLapel);

      const rLapel = new THREE.Mesh(lapelGeo, outfitPrimaryMat);
      rLapel.position.set(0.072, 0.34, 0.138);
      rLapel.rotation.z = 0.22;
      spineGroup.add(rLapel);
    } else if (archetype === 'male_young') {
      const innerTee = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.36, 0.045), outfitAccentMat);
      innerTee.position.set(0, 0.25, 0.132);
      spineGroup.add(innerTee);

      const collar = new THREE.Mesh(
        new THREE.TorusGeometry(0.088, 0.02, 10, 20),
        outfitPrimaryMat
      );
      collar.rotation.x = Math.PI / 2;
      collar.position.set(0, 0.46, 0.01);
      spineGroup.add(collar);
    } else if (archetype === 'male_old') {
      const innerShirt = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.28, 0.04), outfitAccentMat);
      innerShirt.position.set(0, 0.33, 0.134);
      spineGroup.add(innerShirt);

      for (let b = 0; b < 3; b++) {
        const btn = new THREE.Mesh(new THREE.SphereGeometry(0.013, 10, 8), metalGoldMat);
        btn.position.set(0.032, 0.31 - b * 0.085, 0.15);
        spineGroup.add(btn);
      }
    } else if (archetype === 'female_young') {
      const necklace = new THREE.Mesh(
        new THREE.TorusGeometry(0.088, 0.009, 8, 24),
        metalGoldMat
      );
      necklace.rotation.x = Math.PI / 2.25;
      necklace.position.set(0, 0.45, 0.03);
      spineGroup.add(necklace);

      const pendant = new THREE.Mesh(new THREE.OctahedronGeometry(0.02, 0), metalGoldMat);
      pendant.position.set(0, 0.39, 0.125);
      spineGroup.add(pendant);
    } else if (archetype === 'female_old') {
      const shawl = new THREE.Mesh(
        new THREE.TorusGeometry(0.19, 0.042, 10, 24),
        outfitAccentMat
      );
      shawl.position.set(0.015, 0.27, 0.015);
      shawl.rotation.set(0.42, 0.24, 0.65);
      shawl.scale.set(1.06, 1.12, 0.68);
      spineGroup.add(shawl);
    } else if (archetype === 'child') {
      const collar = new THREE.Mesh(
        new THREE.TorusGeometry(0.085, 0.024, 10, 20),
        outfitAccentMat
      );
      collar.rotation.x = Math.PI / 2;
      collar.position.set(0, 0.45, 0.01);
      spineGroup.add(collar);

      const strapGeo = new THREE.BoxGeometry(0.034, 0.36, 0.035);
      const lStrap = new THREE.Mesh(strapGeo, outfitAccentMat);
      lStrap.position.set(-0.095, 0.27, 0.125);
      spineGroup.add(lStrap);

      const rStrap = new THREE.Mesh(strapGeo, outfitAccentMat);
      rStrap.position.set(0.095, 0.27, 0.125);
      spineGroup.add(rStrap);
    }

    // Neck
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.06, 0.12, 16), skinMat);
    neck.position.y = 0.5;
    spineGroup.add(neck);

    // ===== ARTICULATED ARMS WITH REAL PROPORTIONS & HANDS =====
    const sleeveMat =
      isHotelOwner || isHotelBoy || isHotelMaid
        ? outfitPrimaryMat
        : archetype === 'male_old'
        ? outfitAccentMat
        : outfitPrimaryMat;
    const forearmMat =
      isHotelOwner ||
      isHotelBoy ||
      isHotelMaid ||
      archetype === 'female_young' ||
      archetype === 'child'
        ? skinMat
        : sleeveMat;

    const buildArm = (side: -1 | 1) => {
      const shoulder = new THREE.Group();
      shoulder.position.set(side * (chestTopR * 1.24), 0.42, 0);
      spineGroup.add(shoulder);

      const upperArm = new THREE.Mesh(
        new THREE.CapsuleGeometry(isHotelOwner || isGhost ? 0.052 : 0.046, 0.21, 8, 12),
        sleeveMat
      );
      upperArm.position.y = -0.13;
      shoulder.add(upperArm);

      // Crisp white short-sleeve cuff on Hotel Maid uniform!
      if (isHotelMaid) {
        const maidCuff = new THREE.Mesh(
          new THREE.CylinderGeometry(0.051, 0.053, 0.032, 14),
          crispWhiteMat
        );
        maidCuff.position.y = -0.22;
        shoulder.add(maidCuff);
      }

      const elbow = new THREE.Group();
      elbow.position.set(0, -0.26, 0);
      shoulder.add(elbow);

      const forearm = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.039, 0.2, 8, 12),
        forearmMat
      );
      forearm.position.y = -0.12;
      elbow.add(forearm);

      // Loose tattered bell sleeve flare on Ghost forearms
      if (isGhost) {
        const bellSleeve = new THREE.Mesh(
          new THREE.CylinderGeometry(0.046, 0.072, 0.18, 12),
          outfitPrimaryMat
        );
        bellSleeve.position.y = -0.09;
        elbow.add(bellSleeve);
      }

      // Silver wristwatch on Grandpa Hotel Owner's left wrist!
      if (isHotelOwner && side === -1) {
        const watchBand = new THREE.Mesh(
          new THREE.TorusGeometry(0.042, 0.008, 8, 16),
          metalSilverMat
        );
        watchBand.rotation.x = Math.PI / 2;
        watchBand.position.y = -0.215;
        elbow.add(watchBand);

        const watchDial = new THREE.Mesh(
          new THREE.CylinderGeometry(0.018, 0.018, 0.012, 12),
          metalSilverMat
        );
        watchDial.rotation.z = Math.PI / 2;
        watchDial.position.set(-0.044, -0.215, 0.005);
        elbow.add(watchDial);
      } else if (isRoyal || isKhmerTrad) {
        const bangle = new THREE.Mesh(new THREE.TorusGeometry(0.042, 0.008, 8, 16), metalGoldMat);
        bangle.rotation.x = Math.PI / 2;
        bangle.position.y = -0.22;
        elbow.add(bangle);
      } else if (forearmMat !== skinMat && !isGhost) {
        const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.043, 0.041, 0.032, 14), outfitAccentMat);
        cuff.position.y = -0.215;
        elbow.add(cuff);
      }

      // Expressive hand (palm + fingers paddle + thumb)
      const palm = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.068, 0.026), skinMat);
      palm.position.y = -0.265;
      elbow.add(palm);

      const fingers = new THREE.Mesh(new THREE.CapsuleGeometry(0.024, 0.042, 6, 10), skinMat);
      fingers.scale.set(1.05, 1.0, 0.55);
      fingers.position.y = -0.315;
      elbow.add(fingers);

      const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.013, 0.03, 6, 8), skinMat);
      thumb.position.set(-side * 0.036, -0.275, 0.015);
      thumb.rotation.z = side * 0.55;
      elbow.add(thumb);

      return { shoulder, elbow };
    };

    const leftArm = buildArm(-1);
    const rightArm = buildArm(1);

    // ===== HAND-HELD 3D ACTING PROPS (attached to right hand, toggled per action!) =====
    const propCoffeeCup = new THREE.Group();
    const cupMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.22 });
    const cupBody = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.036, 0.085, 14), cupMat);
    propCoffeeCup.add(cupBody);
    const cupHandle = new THREE.Mesh(new THREE.TorusGeometry(0.024, 0.007, 6, 12), cupMat);
    cupHandle.position.set(0.044, 0.005, 0);
    propCoffeeCup.add(cupHandle);
    propCoffeeCup.position.set(0, -0.285, 0.048);
    propCoffeeCup.rotation.x = Math.PI / 2;
    propCoffeeCup.visible = false;
    rightArm.elbow.add(propCoffeeCup);

    const propPointerStick = new THREE.Mesh(
      new THREE.CylinderGeometry(0.007, 0.011, 0.62, 8),
      new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.48 })
    );
    propPointerStick.position.set(0, -0.49, 0.14);
    propPointerStick.rotation.x = 0.45;
    propPointerStick.visible = false;
    rightArm.elbow.add(propPointerStick);

    const propPen = new THREE.Mesh(
      new THREE.CylinderGeometry(0.005, 0.005, 0.16, 8),
      new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.35 })
    );
    propPen.position.set(0, -0.31, 0.05);
    propPen.rotation.x = 0.85;
    propPen.visible = false;
    rightArm.elbow.add(propPen);

    // 3D Heroic Sword (Action / Folktale Battle!)
    const propSword = new THREE.Group();
    const bladeMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.18,
      metalness: 0.88,
    });
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.72, 0.012), bladeMat);
    blade.position.y = 0.42;
    propSword.add(blade);
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.028, 0.03), metalGoldMat);
    guard.position.y = 0.06;
    propSword.add(guard);
    const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.14, 8), shoeMat);
    hilt.position.y = -0.02;
    propSword.add(hilt);
    propSword.position.set(0, -0.3, 0.06);
    propSword.rotation.x = Math.PI / 2 - 0.15;
    propSword.visible = false;
    rightArm.elbow.add(propSword);

    // 3D Glowing Fantasy Magic Staff
    const propMagicStaff = new THREE.Group();
    const staffPole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.016, 0.014, 1.35, 8),
      new THREE.MeshStandardMaterial({ color: 0x5c3820, roughness: 0.75 })
    );
    staffPole.position.y = 0.25;
    propMagicStaff.add(staffPole);
    const staffOrb = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.085, 1),
      new THREE.MeshStandardMaterial({
        color: 0x67e8f9,
        emissive: 0x22d3ee,
        emissiveIntensity: 1.6,
        roughness: 0.15,
      })
    );
    staffOrb.position.y = 0.98;
    propMagicStaff.add(staffOrb);
    propMagicStaff.position.set(0, -0.28, 0.06);
    propMagicStaff.rotation.x = Math.PI / 2 - 0.2;
    propMagicStaff.visible = false;
    rightArm.elbow.add(propMagicStaff);

    // 3D Glossy Floating Cartoon Heart (Romance!)
    const propHeart = new THREE.Group();
    const heartMat = new THREE.MeshStandardMaterial({
      color: 0xf43f5e,
      emissive: 0xe11d48,
      emissiveIntensity: 0.55,
      roughness: 0.22,
    });
    const hL = new THREE.Mesh(new THREE.SphereGeometry(0.052, 12, 10), heartMat);
    hL.position.set(-0.036, 0.025, 0);
    propHeart.add(hL);
    const hR = new THREE.Mesh(new THREE.SphereGeometry(0.052, 12, 10), heartMat);
    hR.position.set(0.036, 0.025, 0);
    propHeart.add(hR);
    const hTip = new THREE.Mesh(new THREE.ConeGeometry(0.072, 0.11, 10), heartMat);
    hTip.rotation.x = Math.PI;
    hTip.position.set(0, -0.042, 0);
    propHeart.add(hTip);
    propHeart.position.set(0, 0.62, 0.22);
    propHeart.visible = false;
    spineGroup.add(propHeart);

    // ===== NEW EVERYDAY KHMER STORY 3D ACTING PROPS (Sleep Blanket, Rice Bowl, Broom, Hoe, Phone, Ladle, Basket, Tears) =====
    // 1. Sculpted 3D Quilted Blanket (ភួយ) draped over sleeping character!
    const propBlanket = new THREE.Group();
    const blanketMat = new THREE.MeshPhysicalMaterial({
      color: 0xe11d48,
      map: this.clothTex,
      roughness: 0.72,
      sheen: 0.55,
      sheenRoughness: 0.5,
      sheenColor: new THREE.Color(0xfda4af),
    });
    const blanketTrimMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.78 });
    const quiltBody = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.28, 1.18, 22, 1, false, -Math.PI * 0.52, Math.PI * 1.04),
      blanketMat
    );
    quiltBody.rotation.z = Math.PI / 2;
    quiltBody.scale.set(0.82, 1.0, 1.28);
    quiltBody.position.set(0.28, 0.12, 0.02);
    propBlanket.add(quiltBody);

    // Folded soft blanket cuff tucked neatly near chin/chest
    const quiltCuff = new THREE.Mesh(
      new THREE.CylinderGeometry(0.335, 0.335, 0.14, 20, 1, false, -Math.PI * 0.52, Math.PI * 1.04),
      blanketTrimMat
    );
    quiltCuff.rotation.z = Math.PI / 2;
    quiltCuff.scale.set(0.84, 1.0, 1.3);
    quiltCuff.position.set(-0.28, 0.12, 0.02);
    propBlanket.add(quiltCuff);
    propBlanket.visible = false;
    root.add(propBlanket);

    // 2. Fallback 3D Bed + Fluffy Pillow (shown automatically if 'sleep' is triggered outside bedroom world)
    const propPortableBed = new THREE.Group();
    const pBedWood = new THREE.MeshStandardMaterial({ color: 0x6b3e1f, roughness: 0.58 });
    const pBedMat = new THREE.MeshStandardMaterial({ color: 0xbae6fd, roughness: 0.82 });
    const pPillowMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8 });
    const pFrame = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.24, 1.1), pBedWood);
    pFrame.position.set(0.05, -0.24, 0);
    propPortableBed.add(pFrame);
    const pMatt = new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.18, 1.04), pBedMat);
    pMatt.position.set(0.05, -0.05, 0);
    propPortableBed.add(pMatt);
    const pPillow = new THREE.Mesh(new THREE.SphereGeometry(0.28, 16, 12), pPillowMat);
    pPillow.scale.set(0.85, 0.42, 1.35);
    pPillow.position.set(-0.68, 0.08, 0);
    propPortableBed.add(pPillow);
    propPortableBed.visible = false;
    root.add(propPortableBed);

    // 3. Floating 3D Sleep Bubbles ("Z z z" puffs rising over sleeping head)
    const propSleepZzz = new THREE.Group();
    const zzzMat = new THREE.MeshStandardMaterial({
      color: 0xe0f2fe,
      emissive: 0x7dd3fc,
      emissiveIntensity: 0.55,
      transparent: true,
      opacity: 0.78,
      roughness: 0.2,
    });
    for (let i = 0; i < 3; i++) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(0.036 + i * 0.015, 10, 8), zzzMat);
      puff.position.set(i * 0.08, i * 0.15, 0);
      puff.userData.noShadow = true;
      propSleepZzz.add(puff);
    }
    propSleepZzz.position.set(-0.68, 0.46, 0.12);
    propSleepZzz.visible = false;
    root.add(propSleepZzz);

    // 4. 3D Rice Bowl (left hand) & Spoon (right hand) for 'eat'
    const propRiceBowl = new THREE.Group();
    const ceramicMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.22 });
    const rBowl = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.055, 0.062, 14), ceramicMat);
    propRiceBowl.add(rBowl);
    const rMound = new THREE.Mesh(
      new THREE.SphereGeometry(0.075, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5),
      new THREE.MeshStandardMaterial({ color: 0xfffbeb, roughness: 0.88 })
    );
    rMound.position.y = 0.02;
    propRiceBowl.add(rMound);
    propRiceBowl.position.set(0.02, -0.29, 0.06);
    propRiceBowl.rotation.x = Math.PI / 2;
    propRiceBowl.visible = false;
    leftArm.elbow.add(propRiceBowl);

    const propSpoon = new THREE.Mesh(
      new THREE.CylinderGeometry(0.006, 0.012, 0.18, 8),
      new THREE.MeshStandardMaterial({ color: 0xd4d4d8, roughness: 0.2, metalness: 0.85 })
    );
    propSpoon.position.set(0, -0.31, 0.06);
    propSpoon.rotation.x = Math.PI / 2 - 0.3;
    propSpoon.visible = false;
    rightArm.elbow.add(propSpoon);

    // 5. 3D Traditional Cambodian Broom (អំបោស) for 'sweep'
    const propBroom = new THREE.Group();
    const bambooMat = new THREE.MeshStandardMaterial({ color: 0xb48248, roughness: 0.72 });
    const bristleMat = new THREE.MeshStandardMaterial({ color: 0xd9a05b, roughness: 0.92 });
    const broomStick = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 1.25, 8), bambooMat);
    broomStick.position.y = -0.15;
    propBroom.add(broomStick);
    const broomHead = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.28, 10), bristleMat);
    broomHead.scale.set(1.25, 1, 0.42);
    broomHead.position.y = -0.78;
    propBroom.add(broomHead);
    propBroom.position.set(0, -0.28, 0.07);
    propBroom.rotation.x = 0.52;
    propBroom.visible = false;
    rightArm.elbow.add(propBroom);

    // 6. 3D Farming Hoe (ចបកាប់) for 'farm'
    const propHoe = new THREE.Group();
    const hoeHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 1.22, 8), bambooMat);
    hoeHandle.position.y = -0.22;
    propHoe.add(hoeHandle);
    const hoeBlade = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.22, 0.018),
      new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.35, metalness: 0.78 })
    );
    hoeBlade.position.set(0, -0.82, 0.09);
    hoeBlade.rotation.x = Math.PI / 2 - 0.2;
    propHoe.add(hoeBlade);
    propHoe.position.set(0, -0.28, 0.06);
    propHoe.rotation.x = Math.PI / 2 - 0.25;
    propHoe.visible = false;
    rightArm.elbow.add(propHoe);

    // 7. 3D Glowing Smartphone (ទូរស័ព្ទ) for 'play'
    const propPhone = new THREE.Group();
    const phoneBody = new THREE.Mesh(
      new THREE.BoxGeometry(0.068, 0.125, 0.012),
      new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.25, metalness: 0.5 })
    );
    propPhone.add(phoneBody);
    const phoneScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(0.058, 0.108),
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x0ea5e9,
        emissiveIntensity: 1.1,
      })
    );
    phoneScreen.position.z = 0.007;
    propPhone.add(phoneScreen);
    propPhone.position.set(0, -0.29, 0.055);
    propPhone.rotation.set(-0.55, 0, 0);
    propPhone.visible = false;
    rightArm.elbow.add(propPhone);

    // 8. 3D Cooking Ladle (វែកកូរម្ហូប) for 'cook'
    const propLadle = new THREE.Group();
    const ladleStick = new THREE.Mesh(
      new THREE.CylinderGeometry(0.008, 0.008, 0.42, 8),
      new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.22, metalness: 0.85 })
    );
    ladleStick.position.y = 0.14;
    propLadle.add(ladleStick);
    const ladleCup = new THREE.Mesh(
      new THREE.SphereGeometry(0.048, 12, 8, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.5),
      new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.22, metalness: 0.85 })
    );
    ladleCup.position.y = 0.36;
    propLadle.add(ladleCup);
    propLadle.position.set(0, -0.29, 0.05);
    propLadle.rotation.x = Math.PI / 2;
    propLadle.visible = false;
    rightArm.elbow.add(propLadle);

    // 9. 3D Woven Market Basket (កន្ត្រកផ្សារ) for 'carry'
    const propBasket = new THREE.Group();
    const basketMat = new THREE.MeshStandardMaterial({ color: 0xc29356, roughness: 0.85 });
    const bBody = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.1, 0.16, 12), basketMat);
    propBasket.add(bBody);
    const bHandle = new THREE.Mesh(
      new THREE.TorusGeometry(0.12, 0.012, 6, 14, Math.PI),
      basketMat
    );
    bHandle.position.y = 0.07;
    propBasket.add(bHandle);
    const bFruit = new THREE.Mesh(
      new THREE.SphereGeometry(0.052, 10, 8),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.45 })
    );
    bFruit.position.set(-0.03, 0.09, 0.02);
    propBasket.add(bFruit);
    const bVeg = new THREE.Mesh(
      new THREE.SphereGeometry(0.048, 10, 8),
      new THREE.MeshStandardMaterial({ color: 0x22c55e, roughness: 0.5 })
    );
    bVeg.position.set(0.045, 0.085, -0.01);
    propBasket.add(bVeg);
    propBasket.position.set(0.14, -0.32, 0.14);
    propBasket.scale.setScalar(1.3);
    propBasket.visible = false;
    leftArm.elbow.add(propBasket);

    // ===== SCULPTED ANATOMICAL FILM HEAD (ZERO HAIR-MASK BUG!) =====
    const headGroup = new THREE.Group();
    headGroup.position.set(0, 0.54, 0.01);
    const headScale = isChild ? 1.15 : 1.0;
    headGroup.scale.setScalar(headScale);
    spineGroup.add(headGroup);

    // Sculpted LatheGeometry head (chin at y=0, eyes at y=0.165, forehead/hairline at y=0.255, top at y=0.346)
    const headMesh = new THREE.Mesh(this.sharedHeadGeo!, skinMat);
    headMesh.scale.set(0.95, 1.0, 0.98);
    headGroup.add(headMesh);

    // Ears
    const earGeo = new THREE.SphereGeometry(0.032, 12, 10);
    const leftEar = new THREE.Mesh(earGeo, skinMat);
    leftEar.scale.set(0.5, 1.15, 0.72);
    leftEar.position.set(-0.128, 0.155, -0.01);
    headGroup.add(leftEar);

    const rightEar = new THREE.Mesh(earGeo, skinMat);
    rightEar.scale.set(0.5, 1.15, 0.72);
    rightEar.position.set(0.128, 0.155, -0.01);
    headGroup.add(rightEar);

    // Sculpted Nose bridge + tip
    const noseBridge = new THREE.Mesh(new THREE.CapsuleGeometry(0.012, 0.034, 6, 8), skinMat);
    noseBridge.position.set(0, 0.145, 0.128);
    noseBridge.rotation.x = -0.22;
    headGroup.add(noseBridge);

    const noseTip = new THREE.Mesh(new THREE.SphereGeometry(0.017, 12, 10), skinMat);
    noseTip.scale.set(1.08, 0.85, 1.0);
    noseTip.position.set(0, 0.126, 0.139);
    headGroup.add(noseTip);

    // Soft cheek blushes
    const blushGeo = new THREE.SphereGeometry(0.028, 10, 8);
    const lBlush = new THREE.Mesh(blushGeo, blushMat);
    lBlush.scale.set(1.25, 0.72, 0.35);
    lBlush.position.set(-0.072, 0.115, 0.112);
    headGroup.add(lBlush);

    const rBlush = new THREE.Mesh(blushGeo, blushMat);
    rBlush.scale.set(1.25, 0.72, 0.35);
    rBlush.position.set(0.072, 0.115, 0.112);
    headGroup.add(rBlush);

    // ===== FORWARD-FACING GAZE-TRACKING EXPRESSIVE EYES =====
    const eyeRadius = isChild ? 0.032 : isFemale ? 0.03 : 0.027;
    const buildEye = (xPos: number) => {
      const pivot = new THREE.Group();
      pivot.position.set(xPos, 0.168, 0.106);
      headGroup.add(pivot);

      const sclera = new THREE.Mesh(new THREE.SphereGeometry(eyeRadius, 22, 16), scleraMat);
      pivot.add(sclera);

      // Forward-facing iris disc positioned right on the +Z cornea surface!
      const irisDisc = new THREE.Mesh(new THREE.CircleGeometry(eyeRadius * 0.65, 28), irisMat);
      irisDisc.position.z = eyeRadius * 1.012;
      irisDisc.userData.noShadow = true;
      pivot.add(irisDisc);

      // Glossy wet cornea shell over sclera + iris for authentic Pixar specular catchlight!
      const cornea = new THREE.Mesh(new THREE.SphereGeometry(eyeRadius * 1.055, 20, 14), corneaMat);
      cornea.userData.noShadow = true;
      pivot.add(cornea);

      // Upper eyelash arc framing the top of the eye
      const lashArc = new THREE.Mesh(
        new THREE.TorusGeometry(eyeRadius * 1.04, isFemale ? 0.0046 : 0.003, 6, 18, Math.PI * 0.84),
        lashMat
      );
      lashArc.position.set(xPos, 0.172, 0.114);
      lashArc.rotation.z = Math.PI * 0.08;
      headGroup.add(lashArc);

      // Upper eyelid cap for realistic blinking (starts open tilted backward behind brow)
      const lid = new THREE.Mesh(
        new THREE.SphereGeometry(eyeRadius * 1.14, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.54),
        skinMat
      );
      lid.position.copy(pivot.position);
      lid.rotation.x = -0.95; // Open! Negative X tilts north pole toward -Z (back of head)
      headGroup.add(lid);

      return { pivot, lid };
    };

    const leftEyeObj = buildEye(-0.048);
    const rightEyeObj = buildEye(0.048);

    // Sculpted Expressive Eyebrows (cleanly positioned at y = 0.212, well above eyes!)
    const browGeo = new THREE.CapsuleGeometry(isFemale ? 0.0055 : 0.0075, 0.042, 6, 8);
    const leftBrow = new THREE.Mesh(browGeo, hairMat);
    leftBrow.rotation.z = Math.PI / 2;
    leftBrow.position.set(-0.048, 0.214, 0.126);
    headGroup.add(leftBrow);

    const rightBrow = new THREE.Mesh(browGeo, hairMat);
    rightBrow.rotation.z = Math.PI / 2;
    rightBrow.position.set(0.048, 0.214, 0.126);
    headGroup.add(rightBrow);

    // ===== ARTICULATED LIP-SYNC MOUTH & TEETH =====
    const mouthInner = new THREE.Mesh(
      new THREE.SphereGeometry(0.026, 14, 10),
      mouthInnerMat
    );
    mouthInner.scale.set(1.22, 0.14, 0.42);
    mouthInner.position.set(0, 0.068, 0.116);
    headGroup.add(mouthInner);

    const teethMesh = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.01, 0.012), teethMat);
    teethMesh.position.set(0, 0.075, 0.123);
    teethMesh.visible = false;
    headGroup.add(teethMesh);

    const mouthUpper = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.0065, 0.038, 6, 10),
      lipMat
    );
    mouthUpper.rotation.z = Math.PI / 2;
    mouthUpper.position.set(0, 0.075, 0.128);
    headGroup.add(mouthUpper);

    const mouthLower = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.0075, 0.034, 6, 10),
      lipMat
    );
    mouthLower.rotation.z = Math.PI / 2;
    mouthLower.position.set(0, 0.064, 0.126);
    headGroup.add(mouthLower);

    // Dark sunken shadowed eye sockets for Ghost Female reference
    if (isGhost) {
      const socketMat = new THREE.MeshStandardMaterial({
        color: 0x1e1b26,
        roughness: 0.9,
        transparent: true,
        opacity: 0.62,
        depthWrite: false,
      });
      for (const sx of [-0.048, 0.048]) {
        const socketRing = new THREE.Mesh(new THREE.TorusGeometry(0.034, 0.012, 8, 20), socketMat);
        socketRing.position.set(sx, 0.166, 0.118);
        socketRing.userData.noShadow = true;
        headGroup.add(socketRing);
      }
    }

    // Elder mustache + neat goatee beard (Grandpa Hotel Owner has NO glasses; generic male_old keeps glasses)
    if (archetype === 'male_old') {
      const mGeo = new THREE.CapsuleGeometry(isHotelOwner ? 0.011 : 0.009, 0.034, 6, 8);
      const mL = new THREE.Mesh(mGeo, hairMat);
      mL.position.set(-0.023, 0.093, 0.133);
      mL.rotation.z = Math.PI / 2 + 0.18;
      headGroup.add(mL);

      const mR = new THREE.Mesh(mGeo, hairMat);
      mR.position.set(0.023, 0.093, 0.133);
      mR.rotation.z = Math.PI / 2 - 0.18;
      headGroup.add(mR);

      if (isHotelOwner) {
        // Neat sculpted silver-grey chin goatee beard matching CHAR_01_HOTEL_GRANDPA
        const goatee = new THREE.Mesh(new THREE.SphereGeometry(0.034, 14, 12), hairMat);
        goatee.scale.set(1.05, 1.18, 0.72);
        goatee.position.set(0, 0.028, 0.114);
        headGroup.add(goatee);
      } else {
        const rimGeo = new THREE.TorusGeometry(0.038, 0.0042, 8, 22);
        const gL = new THREE.Mesh(rimGeo, metalGoldMat);
        gL.position.set(-0.048, 0.168, 0.144);
        headGroup.add(gL);

        const gR = new THREE.Mesh(rimGeo, metalGoldMat);
        gR.position.set(0.048, 0.168, 0.144);
        headGroup.add(gR);

        const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.006, 0.006), metalGoldMat);
        bridge.position.set(0, 0.172, 0.145);
        headGroup.add(bridge);
      }
    }

    // ===== SCULPTED HAIR (STRICTLY BEHIND FOREHEAD / ABOVE BROWS — NEVER BLOCKS EYES!) =====
    const hairSway = new THREE.Group();
    headGroup.add(hairSway);

    // Back-and-top cranial hair volume shifted backward (-Z) and upward (+Y) so face is 100% open!
    const backSkullHair = new THREE.Mesh(new THREE.SphereGeometry(0.146, 22, 18), hairMat);
    backSkullHair.scale.set(1.02, 1.06, 0.96);
    backSkullHair.position.set(0, 0.228, -0.038);
    headGroup.add(backSkullHair);

    // Sculpted side-temple hair pieces framing ears neatly (staying behind z = +0.02)
    const sideGeo = new THREE.CapsuleGeometry(0.028, 0.095, 6, 10);
    const lSide = new THREE.Mesh(sideGeo, hairMat);
    lSide.position.set(-0.122, 0.225, -0.015);
    headGroup.add(lSide);

    const rSide = new THREE.Mesh(sideGeo, hairMat);
    rSide.position.set(0.122, 0.225, -0.015);
    headGroup.add(rSide);

    if (archetype === 'narrator' || archetype === 'male_young' || archetype === 'male_old' || isKing) {
      // Swept sculpted layered top hair resting cleanly above forehead (y >= 0.30)
      const topWave = new THREE.Mesh(new THREE.SphereGeometry(isHotelOwner ? 0.122 : 0.112, 20, 14), hairMat);
      topWave.scale.set(1.28, 0.58, 1.08);
      topWave.position.set(-0.01, 0.338, 0.018);
      topWave.rotation.z = -0.1;
      headGroup.add(topWave);

      // Sculpted layered front hair locks (strictly above y = 0.285 so eyes remain 100% open!)
      const frontLock1 = new THREE.Mesh(new THREE.CapsuleGeometry(0.024, 0.09, 8, 12), hairMat);
      frontLock1.rotation.set(0.14, 0.1, Math.PI / 2 - 0.18);
      frontLock1.position.set(0.018, 0.298, 0.098);
      headGroup.add(frontLock1);

      const frontLock2 = new THREE.Mesh(new THREE.CapsuleGeometry(0.02, 0.075, 8, 10), hairMat);
      frontLock2.rotation.set(0.12, -0.15, Math.PI / 2 + 0.24);
      frontLock2.position.set(-0.055, 0.296, 0.088);
      headGroup.add(frontLock2);
    } else if (isHotelMaid) {
      // Hotel Maid (CHAR_03_HOTEL_MAID): High glossy flowing ponytail with pink hair tie + side-parted framing bangs!
      const pinkTieMat = new THREE.MeshStandardMaterial({ color: 0xf472b6, roughness: 0.4 });
      const hairTie = new THREE.Mesh(new THREE.TorusGeometry(0.044, 0.014, 8, 18), pinkTieMat);
      hairTie.position.set(0, 0.29, -0.15);
      hairTie.rotation.x = 0.55;
      headGroup.add(hairTie);

      const ponyBase = new THREE.Mesh(new THREE.SphereGeometry(0.072, 16, 12), hairMat);
      ponyBase.scale.set(0.95, 1.25, 1.05);
      ponyBase.position.set(0, 0.26, -0.2);
      hairSway.add(ponyBase);

      const ponyTail = new THREE.Mesh(new THREE.CapsuleGeometry(0.058, 0.32, 10, 16), hairMat);
      ponyTail.scale.set(0.95, 1.0, 0.85);
      ponyTail.position.set(0, 0.06, -0.225);
      ponyTail.rotation.x = 0.16;
      hairSway.add(ponyTail);

      const ponyTip = new THREE.Mesh(new THREE.ConeGeometry(0.048, 0.12, 12), hairMat);
      ponyTip.rotation.x = Math.PI + 0.12;
      ponyTip.position.set(0, -0.16, -0.24);
      hairSway.add(ponyTip);

      // Soft side-parted bangs framing forehead cleanly above eyebrows
      const sweptBangsL = new THREE.Mesh(new THREE.SphereGeometry(0.088, 16, 12), hairMat);
      sweptBangsL.scale.set(1.18, 0.46, 0.72);
      sweptBangsL.position.set(-0.046, 0.304, 0.068);
      sweptBangsL.rotation.z = 0.22;
      headGroup.add(sweptBangsL);

      const sweptBangsR = new THREE.Mesh(new THREE.SphereGeometry(0.078, 16, 12), hairMat);
      sweptBangsR.scale.set(1.1, 0.44, 0.68);
      sweptBangsR.position.set(0.054, 0.302, 0.064);
      sweptBangsR.rotation.z = -0.22;
      headGroup.add(sweptBangsR);
    } else if (archetype === 'female_young' || isQueen) {
      // Long flowing silky hair down back + soft side framing locks + gold hairclip
      const longBack = new THREE.Mesh(new THREE.CapsuleGeometry(0.148, 0.36, 12, 20), hairMat);
      longBack.scale.set(1.08, 1.0, 0.56);
      longBack.position.set(0, 0.05, -0.105);
      hairSway.add(longBack);

      const strandGeo = new THREE.CapsuleGeometry(0.029, 0.24, 8, 14);
      const lStrand = new THREE.Mesh(strandGeo, hairMat);
      lStrand.position.set(-0.128, 0.09, 0.032);
      lStrand.rotation.z = 0.08;
      hairSway.add(lStrand);

      const rStrand = new THREE.Mesh(strandGeo, hairMat);
      rStrand.position.set(0.128, 0.09, 0.032);
      rStrand.rotation.z = -0.08;
      hairSway.add(rStrand);

      // Soft parted sweeping bangs framing forehead cleanly above eyebrows
      const sweptBangsL = new THREE.Mesh(new THREE.SphereGeometry(0.088, 16, 12), hairMat);
      sweptBangsL.scale.set(1.18, 0.46, 0.72);
      sweptBangsL.position.set(-0.044, 0.304, 0.068);
      sweptBangsL.rotation.z = 0.2;
      headGroup.add(sweptBangsL);

      const sweptBangsR = new THREE.Mesh(new THREE.SphereGeometry(0.078, 16, 12), hairMat);
      sweptBangsR.scale.set(1.1, 0.44, 0.68);
      sweptBangsR.position.set(0.054, 0.302, 0.064);
      sweptBangsR.rotation.z = -0.22;
      headGroup.add(sweptBangsR);

      const clip = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.014, 0.015), metalGoldMat);
      clip.position.set(0.092, 0.278, 0.096);
      clip.rotation.z = -0.32;
      headGroup.add(clip);
    } else if (archetype === 'female_old') {
      // Neat traditional Khmer silver bun behind head + gold hairpin
      const bun = new THREE.Mesh(new THREE.SphereGeometry(0.084, 18, 14), hairMat);
      bun.position.set(0, 0.2, -0.185);
      headGroup.add(bun);

      const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.19, 8), metalGoldMat);
      pin.position.set(0, 0.21, -0.185);
      pin.rotation.z = Math.PI / 2 + 0.28;
      headGroup.add(pin);
    } else if (archetype === 'child') {
      // Fluffy tousled jet-black boy bangs & layered crown (Visal CHAR_02_VISAL style!)
      const bangs = new THREE.Mesh(new THREE.SphereGeometry(0.112, 18, 14), hairMat);
      bangs.scale.set(1.26, 0.52, 0.92);
      bangs.position.set(0, 0.304, 0.048);
      headGroup.add(bangs);

      if (isHotelBoy) {
        for (const [bx, by, bz, rz] of [
          [-0.055, 0.285, 0.104, 0.26],
          [0.012, 0.286, 0.11, -0.14],
          [0.068, 0.282, 0.096, -0.32],
        ] as [number, number, number, number][]) {
          const tuft = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.072, 10), hairMat);
          tuft.rotation.set(0.35, 0, Math.PI + rz);
          tuft.position.set(bx, by, bz);
          headGroup.add(tuft);
        }
      } else {
        const cowlick = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.078, 12), hairMat);
        cowlick.position.set(0.015, 0.376, 0.01);
        cowlick.rotation.z = -0.3;
        headGroup.add(cowlick);
      }
    } else if (archetype === 'ghost_female') {
      // Long wild cascading damp-looking jet-black hair framing pale face while keeping glowing white eyes clear!
      const backHair = new THREE.Mesh(new THREE.CylinderGeometry(0.152, 0.23, 0.68, 20), hairMat);
      backHair.scale.set(1.08, 1.0, 0.56);
      backHair.position.set(0, -0.08, -0.095);
      hairSway.add(backHair);

      const veilGeo = new THREE.CapsuleGeometry(0.03, 0.38, 8, 12);
      const lVeil = new THREE.Mesh(veilGeo, hairMat);
      lVeil.position.set(-0.118, 0.02, 0.058);
      hairSway.add(lVeil);

      const rVeil = new THREE.Mesh(veilGeo, hairMat);
      rVeil.position.set(0.118, 0.02, 0.058);
      hairSway.add(rVeil);

      // Messy wispy bangs parting above forehead
      for (const wx of [-0.075, -0.025, 0.032, 0.08]) {
        const wisp = new THREE.Mesh(new THREE.CapsuleGeometry(0.011, 0.09, 6, 8), hairMat);
        wisp.position.set(wx, 0.258, 0.118);
        wisp.rotation.z = wx * 1.4;
        headGroup.add(wisp);
      }
    }

    // Authentic Jeweled Khmer Royal Spire Crown (Mokot / មកុដ) for Kings & Queens!
    if (isRoyal) {
      const rubyMat = new THREE.MeshPhysicalMaterial({
        color: 0xe11d48,
        emissive: 0x9f1239,
        emissiveIntensity: 0.65,
        roughness: 0.12,
        clearcoat: 1.0,
      });

      const crownBase = new THREE.Mesh(
        new THREE.CylinderGeometry(0.145, 0.14, 0.072, 20),
        metalGoldMat
      );
      crownBase.position.set(0, 0.335, -0.01);
      headGroup.add(crownBase);

      // Ornate filigree rings & centerpiece ruby gem
      const ring1 = new THREE.Mesh(new THREE.TorusGeometry(0.144, 0.012, 8, 24), metalGoldMat);
      ring1.rotation.x = Math.PI / 2;
      ring1.position.set(0, 0.305, -0.01);
      headGroup.add(ring1);

      const crownGem = new THREE.Mesh(new THREE.OctahedronGeometry(0.026, 0), rubyMat);
      crownGem.position.set(0, 0.338, 0.138);
      headGroup.add(crownGem);

      // Graceful golden Khmer ear-spires (ត្រចៀកមកុដ)
      for (const sx of [-1, 1]) {
        const earSpire = new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.14, 6), metalGoldMat);
        earSpire.position.set(sx * 0.155, 0.285, -0.01);
        earSpire.rotation.z = -sx * 0.36;
        headGroup.add(earSpire);
      }

      const crownTier2 = new THREE.Mesh(
        new THREE.CylinderGeometry(0.104, 0.136, 0.085, 18),
        metalGoldMat
      );
      crownTier2.position.set(0, 0.41, -0.01);
      headGroup.add(crownTier2);

      const ring2 = new THREE.Mesh(new THREE.TorusGeometry(0.118, 0.01, 8, 22), metalGoldMat);
      ring2.rotation.x = Math.PI / 2;
      ring2.position.set(0, 0.448, -0.01);
      headGroup.add(ring2);

      const crownSpire = new THREE.Mesh(new THREE.ConeGeometry(0.082, 0.26, 16), metalGoldMat);
      crownSpire.position.set(0, 0.575, -0.01);
      headGroup.add(crownSpire);

      const finial = new THREE.Mesh(new THREE.SphereGeometry(0.018, 12, 10), metalGoldMat);
      finial.position.set(0, 0.71, -0.01);
      headGroup.add(finial);
    }

    // Iconic Cartoon Horns & Fangs for Monsters / Yaksha Giants!
    if (isMonster) {
      const hornMat = new THREE.MeshPhysicalMaterial({
        color: 0xfef3c7,
        roughness: 0.32,
        clearcoat: 0.3,
      });
      for (const sx of [-1, 1]) {
        const horn = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.18, 12), hornMat);
        horn.position.set(sx * 0.095, 0.36, 0.02);
        horn.rotation.z = -sx * 0.38;
        headGroup.add(horn);

        // Cartoon curved lower tusks
        const fang = new THREE.Mesh(new THREE.ConeGeometry(0.01, 0.038, 8), hornMat);
        fang.position.set(sx * 0.026, 0.082, 0.13);
        headGroup.add(fang);
      }
    }

    // 10. Glistening 3D Tear Drops under eyes for 'cry'
    const propTears = new THREE.Group();
    const tearMat = new THREE.MeshPhysicalMaterial({
      color: 0x7dd3fc,
      emissive: 0x38bdf8,
      emissiveIntensity: 0.35,
      roughness: 0.08,
      clearcoat: 1.0,
      transparent: true,
      opacity: 0.86,
    });
    for (const tx of [-0.048, 0.048]) {
      const tear = new THREE.Mesh(new THREE.SphereGeometry(0.011, 10, 8), tearMat);
      tear.scale.set(0.85, 1.4, 0.85);
      tear.position.set(tx, 0.132, 0.128);
      tear.userData.noShadow = true;
      propTears.add(tear);
    }
    propTears.visible = false;
    headGroup.add(propTears);

    // 11. Universal Dynamic 3D Props & Cartoon Emotion VFX (supports ANY scripted object or expression!)
    const rightHandSocket = new THREE.Group();
    rightHandSocket.position.set(0, -0.27, 0.04);
    rightArm.elbow.add(rightHandSocket);

    const leftHandSocket = new THREE.Group();
    leftHandSocket.position.set(0, -0.27, 0.04);
    leftArm.elbow.add(leftHandSocket);

    const dynamicProps = createDynamicPropRig(rightHandSocket, leftHandSocket);
    const cartoonVfx = createCartoonVfxRig(headGroup, root);
    for (const grp of Object.values(cartoonVfx.effects)) {
      if (grp) {
        grp.traverse((child) => {
          child.userData.noShadow = true;
        });
      }
    }

    // Tag transparent facial overlay decals so they never cast shadows onto skin
    lBlush.userData.noShadow = true;
    rBlush.userData.noShadow = true;
    propHeart.traverse((child) => {
      child.userData.noShadow = true;
    });

    // Enable crisp shadows on solid character body, hair, outfits, crowns, and props
    root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh && obj !== shadowMesh && !obj.userData.noShadow) {
        obj.castShadow = true;
        obj.receiveShadow = true;
      }
    });

    return {
      root,
      pelvisGroup,
      spineGroup,
      headGroup,
      leftEyePivot: leftEyeObj.pivot,
      rightEyePivot: rightEyeObj.pivot,
      leftEyelid: leftEyeObj.lid,
      rightEyelid: rightEyeObj.lid,
      leftBrow,
      rightBrow,
      mouthUpper,
      mouthLower,
      mouthInner,
      teethMesh,
      leftShoulder: leftArm.shoulder,
      leftElbow: leftArm.elbow,
      rightShoulder: rightArm.shoulder,
      rightElbow: rightArm.elbow,
      leftHip: leftLeg.hip,
      leftKnee: leftLeg.knee,
      rightHip: rightLeg.hip,
      rightKnee: rightLeg.knee,
      hairSway,
      shadowMesh,
      propCoffeeCup,
      propPointerStick,
      propPen,
      propSword,
      propMagicStaff,
      propHeart,
      propBlanket,
      propPortableBed,
      propSleepZzz,
      propRiceBowl,
      propSpoon,
      propBroom,
      propHoe,
      propPhone,
      propLadle,
      propBasket,
      propTears,
      dynamicProps,
      cartoonVfx,
      isGhost,
      isChild,
      isMonster,
      baseHeightScale,
    };
  }

  private applyCinemaLighting(
    grade: ColorGradeType,
    isGhost: boolean,
    timeOfDay?: TimeOfDayType
  ) {
    if (timeOfDay === 'night') {
      SCRATCH_KEY_COLOR.setHex(0xb8d4ff);
      SCRATCH_RIM_COLOR.setHex(0x60a5fa);
      SCRATCH_SKY_COLOR.setHex(0x475569);
      SCRATCH_GND_COLOR.setHex(0x0f172a);
      this.keyLight.intensity = 1.55;
      this.rimLight.intensity = 2.05;
      this.hemiLight.intensity = 0.55;
      this.keyLight.position.set(-2.5, 5.2, 3.2);
    } else if (timeOfDay === 'sunset') {
      SCRATCH_KEY_COLOR.setHex(0xffb37b);
      SCRATCH_RIM_COLOR.setHex(0xf97316);
      SCRATCH_SKY_COLOR.setHex(0xfed7aa);
      SCRATCH_GND_COLOR.setHex(0x451a03);
      this.keyLight.intensity = 2.3;
      this.rimLight.intensity = 2.25;
      this.hemiLight.intensity = 0.78;
      this.keyLight.position.set(5.2, 2.8, 3.4);
    } else if (timeOfDay === 'morning') {
      SCRATCH_KEY_COLOR.setHex(0xfff0c7);
      SCRATCH_RIM_COLOR.setHex(0xfde047);
      SCRATCH_SKY_COLOR.setHex(0xe0f2fe);
      SCRATCH_GND_COLOR.setHex(0x423322);
      this.keyLight.intensity = 2.4;
      this.rimLight.intensity = 1.85;
      this.hemiLight.intensity = 0.92;
      this.keyLight.position.set(4.5, 4.4, 4.2);
    } else if (isGhost || grade === 'blood-crimson') {
      SCRATCH_KEY_COLOR.setHex(grade === 'blood-crimson' ? 0xffcfd7 : 0xdbeafe);
      SCRATCH_RIM_COLOR.setHex(grade === 'blood-crimson' ? 0xf43f5e : 0x38bdf8);
      SCRATCH_SKY_COLOR.setHex(0x94a3b8);
      SCRATCH_GND_COLOR.setHex(0x1f1218);
      this.keyLight.intensity = 1.85;
      this.rimLight.intensity = 2.25;
      this.hemiLight.intensity = 0.65;
    } else if (grade === 'cold-moon' || grade === 'pitch-black') {
      SCRATCH_KEY_COLOR.setHex(0xd6e6ff);
      SCRATCH_RIM_COLOR.setHex(0x60a5fa);
      SCRATCH_SKY_COLOR.setHex(0x93c5fd);
      SCRATCH_GND_COLOR.setHex(0x172033);
      this.keyLight.intensity = 1.9;
      this.rimLight.intensity = 1.95;
      this.hemiLight.intensity = 0.7;
    } else if (grade === 'golden-sun' || grade === 'warm-hotel') {
      SCRATCH_KEY_COLOR.setHex(0xffe1b3);
      SCRATCH_RIM_COLOR.setHex(0xfbbf24);
      SCRATCH_SKY_COLOR.setHex(0xfef3c7);
      SCRATCH_GND_COLOR.setHex(0x452b18);
      this.keyLight.intensity = 2.35;
      this.rimLight.intensity = 1.9;
      this.hemiLight.intensity = 0.85;
    } else {
      SCRATCH_KEY_COLOR.setHex(0xfff5e8);
      SCRATCH_RIM_COLOR.setHex(0x93c5fd);
      SCRATCH_SKY_COLOR.setHex(0xe0f2fe);
      SCRATCH_GND_COLOR.setHex(0x3b2d23);
      this.keyLight.intensity = 2.2;
      this.rimLight.intensity = 1.65;
      this.hemiLight.intensity = 0.82;
    }
    this.keyLight.color.copy(SCRATCH_KEY_COLOR);
    this.rimLight.color.copy(SCRATCH_RIM_COLOR);
    this.hemiLight.color.copy(SCRATCH_SKY_COLOR);
    this.hemiLight.groundColor.copy(SCRATCH_GND_COLOR);
  }

  private animateActor(
    rig: CharacterRig,
    params: {
      action: CharacterActionType;
      choreo?: ActorChoreography;
      globalTime: number;
      slideElapsed: number;
      slideDuration?: number;
      isSpeaking: boolean;
      voiceEnergy: number;
      isWalking: boolean;
      isRunning: boolean;
      isSeated: boolean;
      usePortableBed?: boolean;
      walkSpeedFactor: number;
      isListener: boolean;
      gazeYaw: number;
      phaseOffset: number;
    }
  ) {
    const t = params.globalTime + params.phaseOffset;
    const elapsed = Math.max(0, params.slideElapsed);
    const choreo = params.choreo;
    const action = params.action;
    const hasCustomChoreo = Boolean(
      choreo &&
        ((choreo.posture && choreo.posture !== 'auto') ||
          (choreo.movement && choreo.movement !== 'auto') ||
          (choreo.armGesture && choreo.armGesture !== 'auto') ||
          (choreo.headGesture && choreo.headGesture !== 'auto') ||
          (choreo.emotion && choreo.emotion !== 'auto') ||
          (choreo.prop && choreo.prop !== 'auto' && choreo.prop !== 'none') ||
          (choreo.vfx && choreo.vfx !== 'auto' && choreo.vfx !== 'none'))
    );
    const useSimpleListenerIdle = params.isListener && action === 'talk' && !hasCustomChoreo;

    // Reset base transforms & hand/body props cleanly
    rig.pelvisGroup.position.set(0, rig.isGhost ? 0.96 : 0.86, 0);
    rig.pelvisGroup.rotation.set(0, 0, 0);
    rig.spineGroup.rotation.set(0, 0, 0);
    rig.leftHip.rotation.set(0, 0, 0);
    rig.leftKnee.rotation.set(0, 0, 0);
    rig.rightHip.rotation.set(0, 0, 0);
    rig.rightKnee.rotation.set(0, 0, 0);
    rig.propCoffeeCup.visible = false;
    rig.propPointerStick.visible = false;
    rig.propPen.visible = false;
    rig.propSword.visible = false;
    rig.propMagicStaff.visible = false;
    rig.propHeart.visible = false;
    rig.propBlanket.visible = false;
    rig.propPortableBed.visible = false;
    rig.propSleepZzz.visible = false;
    rig.propRiceBowl.visible = false;
    rig.propSpoon.visible = false;
    rig.propBroom.visible = false;
    rig.propHoe.visible = false;
    rig.propPhone.visible = false;
    rig.propLadle.visible = false;
    rig.propBasket.visible = false;
    rig.propTears.visible = false;
    rig.dynamicProps.hideAll();
    rig.cartoonVfx.hideAll();

    // ===== 1. SLEEPING UNDER 3D BLANKET ON BED (Horizontal lying pose, closed eyes, slow breathing, Zzz puffs!) =====
    if ((action === 'sleep' || choreo?.posture === 'lie-bed') && !rig.isGhost) {
      const slowBreath = Math.sin(t * 1.75);
      rig.pelvisGroup.position.set(0.04, 0.14 + slowBreath * 0.012, 0.02);
      // +90 deg around Z puts head onto left pillow (-X) & legs right (+X); -0.34 around X angles face gently up toward camera
      rig.pelvisGroup.rotation.set(-0.34, 0, Math.PI / 2);
      rig.spineGroup.rotation.set(0.04, 0, 0);
      rig.headGroup.rotation.set(0.08, 0.18 + Math.sin(t * 0.7) * 0.04, -0.08);
      rig.leftShoulder.rotation.set(-0.25, 0, 0.22);
      rig.leftElbow.rotation.set(-0.55, 0, 0);
      rig.rightShoulder.rotation.set(-0.35, 0, -0.18);
      rig.rightElbow.rotation.set(-0.75, 0, 0);
      rig.leftHip.rotation.set(-0.08, 0, 0.04);
      rig.rightHip.rotation.set(-0.14, 0, -0.04);
      rig.leftKnee.rotation.set(0.12, 0, 0);
      rig.rightKnee.rotation.set(0.18, 0, 0);

      // Gently closed sleeping eyes & relaxed brows
      rig.leftEyelid.rotation.x = 0.08;
      rig.rightEyelid.rotation.x = 0.08;
      rig.leftBrow.position.y = 0.214;
      rig.rightBrow.position.y = 0.214;
      rig.leftBrow.rotation.z = Math.PI / 2;
      rig.rightBrow.rotation.z = Math.PI / 2;

      // Drape 3D quilted blanket right over torso & legs + rise/fall with breathing!
      rig.propBlanket.visible = true;
      rig.propBlanket.scale.set(1, 0.96 + slowBreath * 0.06, 1);
      rig.propPortableBed.visible = Boolean(params.usePortableBed);

      // Animate floating Zzz sleep bubbles rising smoothly above head
      rig.propSleepZzz.visible = true;
      rig.propSleepZzz.children.forEach((puff, idx) => {
        const cycle = ((t * 0.45 + idx * 0.33) % 1);
        puff.position.set(
          Math.sin(t * 1.4 + idx) * 0.05 + cycle * 0.12,
          cycle * 0.46,
          0
        );
        const s = Math.sin(cycle * Math.PI);
        puff.scale.setScalar(0.45 + s * 0.75);
      });

      // Soft sleeping mouth (gentle breathing / light snore)
      const snore = Math.max(0, slowBreath) * 0.22;
      rig.mouthUpper.position.y = 0.075;
      rig.mouthLower.position.y = 0.064 - snore * 0.015;
      rig.mouthInner.scale.set(0.95, Math.max(0.08, snore * 0.65), 0.4);
      rig.mouthInner.position.y = 0.069 - snore * 0.005;
      rig.mouthInner.visible = snore > 0.09;
      rig.teethMesh.visible = false;
      return;
    }

    // ===== 2. LYING COLLAPSED / FAINTED / SICK ON GROUND (e.g. Mom collapses sick on street, defeated villain!) =====
    if ((choreo?.posture === 'lie-ground' || choreo?.movement === 'fall-down') && !rig.isGhost) {
      const fallT =
        choreo?.movement === 'fall-down' ? Math.min(1, elapsed / 0.72) : 1;
      const fallEase = 1 - Math.pow(1 - fallT, 2.4);
      const weakBreath = Math.sin(t * 2.1);
      rig.pelvisGroup.position.set(
        0,
        THREE.MathUtils.lerp(0.86, 0.17 + weakBreath * 0.01, fallEase),
        0
      );
      rig.pelvisGroup.rotation.set(
        THREE.MathUtils.lerp(0, -0.28, fallEase),
        0,
        THREE.MathUtils.lerp(0, Math.PI / 2, fallEase)
      );
      rig.spineGroup.rotation.set(0.08 * fallEase, 0, 0);
      rig.headGroup.rotation.set(0.14, 0.12 + weakBreath * 0.05, -0.1);
      rig.leftShoulder.rotation.set(-0.4, 0, 0.35);
      rig.leftElbow.rotation.set(-0.65, 0, 0);
      rig.rightShoulder.rotation.set(-0.52, 0, -0.25);
      rig.rightElbow.rotation.set(-0.85, 0, 0);
      rig.leftHip.rotation.set(-0.22, 0, 0.06);
      rig.rightHip.rotation.set(-0.14, 0, -0.05);
      rig.leftKnee.rotation.set(0.45, 0, 0);
      rig.rightKnee.rotation.set(0.28, 0, 0);

      // Pained / weak half-closed eyes & furrowed worried brows
      rig.leftEyelid.rotation.x = choreo?.emotion === 'pain' ? -0.18 : 0.05;
      rig.rightEyelid.rotation.x = choreo?.emotion === 'pain' ? -0.18 : 0.05;
      rig.leftBrow.position.y = 0.214;
      rig.rightBrow.position.y = 0.214;
      rig.leftBrow.rotation.z = Math.PI / 2 + 0.26;
      rig.rightBrow.rotation.z = Math.PI / 2 - 0.26;
      if (choreo?.vfx && choreo.vfx !== 'auto' && choreo.vfx !== 'none') {
        rig.cartoonVfx.update(choreo.vfx, t);
      } else if (choreo?.emotion === 'pain' || choreo?.emotion === 'tired') {
        rig.cartoonVfx.update('sweat-drop', t);
      }
      rig.mouthUpper.position.y = 0.075;
      rig.mouthLower.position.y = 0.06;
      rig.mouthInner.scale.set(0.9, 0.22, 0.4);
      rig.mouthInner.position.y = 0.066;
      rig.mouthInner.visible = true;
      rig.teethMesh.visible = false;
      return;
    }

    // Seated / Kneeling / Crouching / Jumping lower-body kinematics
    const posture = choreo?.posture || 'auto';
    if (params.isSeated && posture !== 'kneel' && posture !== 'crouch' && posture !== 'jump' && !rig.isGhost) {
      rig.pelvisGroup.position.set(0, 0.51, 0.04);
      rig.leftHip.rotation.set(-1.46, 0, 0.06);
      rig.rightHip.rotation.set(-1.46, 0, -0.06);
      rig.leftKnee.rotation.set(1.46, 0, 0);
      rig.rightKnee.rotation.set(1.46, 0, 0);
    } else if ((action === 'pray' || posture === 'kneel') && !rig.isGhost) {
      // Kneeling respectfully on floor (លុតជង្គង់សុំទោស / បួងសួង / លួងលោមអ្នកឈឺ)
      rig.pelvisGroup.position.set(0, 0.44, 0);
      rig.leftHip.rotation.set(-0.08, 0, 0.08);
      rig.rightHip.rotation.set(-0.08, 0, -0.08);
      rig.leftKnee.rotation.set(1.56, 0, 0);
      rig.rightKnee.rotation.set(1.56, 0, 0);
    } else if (posture === 'crouch' && !rig.isGhost) {
      rig.pelvisGroup.position.set(0, 0.56, 0.06);
      rig.leftHip.rotation.set(-1.12, 0, 0.14);
      rig.rightHip.rotation.set(-1.12, 0, -0.14);
      rig.leftKnee.rotation.set(1.85, 0, 0);
      rig.rightKnee.rotation.set(1.85, 0, 0);
    } else if (posture === 'jump' && !rig.isGhost) {
      const hop = Math.abs(Math.sin(t * 4.8));
      rig.pelvisGroup.position.y = 0.86 + hop * 0.34;
      rig.leftHip.rotation.set(-hop * 0.42, 0, 0.08);
      rig.rightHip.rotation.set(-hop * 0.42, 0, -0.08);
      rig.leftKnee.rotation.set(hop * 0.72, 0, 0);
      rig.rightKnee.rotation.set(hop * 0.72, 0, 0);
    } else if (posture === 'float') {
      rig.pelvisGroup.position.y = 1.08 + Math.sin(t * 2.4) * 0.09;
    }

    // Breathing / Ghost floating
    const breath = rig.isGhost ? Math.sin(t * 2.1) * 0.05 : Math.sin(t * 2.2) * 0.01;
    rig.pelvisGroup.position.y += breath;

    // Periodic natural eye blink (half-sleepy lids when waking up!)
    const blinkCycle = (t * 1.0) % 3.4;
    const blinkAmount =
      blinkCycle < 0.13
        ? Math.sin((blinkCycle / 0.13) * Math.PI)
        : blinkCycle > 0.21 && blinkCycle < 0.33 && Math.floor(t / 3.4) % 3 === 0
        ? Math.sin(((blinkCycle - 0.21) / 0.12) * Math.PI)
        : 0;
    const baseLid = action === 'wake-up' ? -0.46 : -0.95;
    const lidRotX = baseLid + blinkAmount * (0.08 - baseLid);
    rig.leftEyelid.rotation.x = lidRotX;
    rig.rightEyelid.rotation.x = lidRotX;

    // Natural eye gaze tracking
    const saccadeY = params.gazeYaw + Math.sin(t * 0.7) * 0.06;
    const saccadeX = Math.cos(t * 0.55) * 0.035;
    rig.leftEyePivot.rotation.set(saccadeX, saccadeY, 0);
    rig.rightEyePivot.rotation.set(saccadeX, saccadeY, 0);

    // Walking / Running locomotion animation
    if ((params.isWalking || params.isRunning) && !params.isSeated && !rig.isGhost) {
      const freq = params.isRunning ? 11.2 : 7.4;
      const w = t * freq;
      const amp = Math.max(0.85, params.walkSpeedFactor);
      const stride = Math.sin(w) * (params.isRunning ? 0.78 : 0.6) * amp;
      rig.leftHip.rotation.x = stride;
      rig.rightHip.rotation.x = -stride;
      rig.leftKnee.rotation.x = Math.max(0, -Math.cos(w)) * (params.isRunning ? 0.95 : 0.58) * amp;
      rig.rightKnee.rotation.x = Math.max(0, Math.cos(w)) * (params.isRunning ? 0.95 : 0.58) * amp;
      rig.pelvisGroup.position.y += Math.abs(Math.sin(w)) * (params.isRunning ? 0.05 : 0.028) * amp;
      rig.pelvisGroup.rotation.y = Math.sin(w) * 0.08 * amp;
      rig.spineGroup.rotation.y = -Math.sin(w) * 0.09 * amp;
      rig.spineGroup.rotation.x = (params.isRunning ? 0.22 : 0.06) * amp;

      const armSwing = stride * (params.isRunning ? 1.05 : 0.78);
      rig.leftShoulder.rotation.set(-armSwing, 0, 0.14);
      rig.leftElbow.rotation.set((params.isRunning ? -1.15 : -0.38) - Math.max(0, stride) * 0.3, 0, 0);
      rig.rightShoulder.rotation.set(armSwing, 0, -0.14);
      rig.rightElbow.rotation.set((params.isRunning ? -1.15 : -0.38) - Math.max(0, -stride) * 0.3, 0, 0);

      // Held props MUST show during locomotion too (2026-12-18: basket /
      // umbrella only existed in the non-locomotion branch, so the walking
      // actor had empty hands and the backdrop figure held the umbrella).
      const heldProp = choreo?.prop;
      if (heldProp === 'basket') {
        rig.propBasket.visible = true;
        rig.propBasket.rotation.set(1.12, 0, -0.12);
        rig.leftShoulder.rotation.set(-0.34 + Math.sin(w) * 0.07, 0, 0.42);
        rig.leftElbow.rotation.set(-0.62, 0, 0);
      } else if (heldProp === 'umbrella') {
        rig.dynamicProps.showProp('umbrella', t);
        const umb = rig.dynamicProps.props.umbrella;
        if (umb) { umb.rotation.set(1.98, 0, 0.08); umb.position.set(0, 0.02, 0.02); }
        rig.rightShoulder.rotation.set(-1.24, 0, -0.18);
        rig.rightElbow.rotation.set(-0.82, 0, 0);
      } else if (heldProp && heldProp !== 'auto' && heldProp !== 'none') {
        if (heldProp === 'phone') rig.propPhone.visible = true;
        else if (heldProp === 'sword') rig.propSword.visible = true;
        else if (heldProp === 'magic-staff') rig.propMagicStaff.visible = true;
        else if (heldProp === 'broom') rig.propBroom.visible = true;
        else if (heldProp === 'hoe') rig.propHoe.visible = true;
        else rig.dynamicProps.showProp(heldProp as never, t);
      }
      rig.headGroup.rotation.set(
        Math.sin(w * 2) * 0.03 * amp,
        params.gazeYaw * 0.45,
        Math.sin(w) * 0.025 * amp
      );
      rig.leftBrow.position.y = params.isRunning ? 0.224 : 0.214;
      rig.rightBrow.position.y = params.isRunning ? 0.224 : 0.214;
      rig.leftBrow.rotation.z = Math.PI / 2;
      rig.rightBrow.rotation.z = Math.PI / 2;
    } else if (useSimpleListenerIdle) {
      // Attentive listener acting (seated or standing): gentle nodding & natural hands
      rig.pelvisGroup.rotation.z = Math.sin(t * 0.9) * 0.018;
      rig.spineGroup.rotation.x = (params.isSeated ? 0.06 : 0.03) + Math.sin(t * 1.4) * 0.02;
      rig.headGroup.rotation.set(
        Math.sin(t * 2.1) * 0.065,
        params.gazeYaw * 0.5 + Math.sin(t * 0.8) * 0.05,
        Math.cos(t * 1.0) * 0.04
      );
      rig.leftShoulder.rotation.set(params.isSeated ? -0.45 : -0.14, 0, 0.12);
      rig.leftElbow.rotation.set(params.isSeated ? -0.78 : -0.42, 0, 0);
      rig.rightShoulder.rotation.set(params.isSeated ? -0.48 : -0.18, 0, -0.14);
      rig.rightElbow.rotation.set(params.isSeated ? -0.82 : -0.48, 0, 0);
      rig.leftBrow.position.y = 0.216;
      rig.rightBrow.position.y = 0.216;
      rig.leftBrow.rotation.z = Math.PI / 2;
      rig.rightBrow.rotation.z = Math.PI / 2;
    } else {
      // Full-body physical & emotional film acting!
      let spineX = params.isSeated ? 0.05 : 0.02;
      let spineY = Math.sin(t * 0.85) * 0.07;
      let spineZ = Math.sin(t * 0.7) * 0.02;

      let headX = Math.sin(t * 2.2) * 0.045;
      let headY = params.gazeYaw * 0.45 + Math.sin(t * 1.1) * 0.09;
      let headZ = Math.cos(t * 1.2) * 0.035;

      let browY = 0.214;
      let browTilt = 0;

      let lShX = params.isSeated ? -0.52 : -0.34;
      let lShZ = 0.18;
      let lElX = params.isSeated ? -0.82 : -0.68;
      let rShX = params.isSeated ? -0.56 : -0.44;
      let rShZ = -0.2;
      let rElX = params.isSeated ? -0.88 : -0.78;

      switch (action) {
        case 'teach': {
          // Teacher pointing at chalkboard lesson with wooden pointer stick, turning to class
          rig.propPointerStick.visible = true;
          const pointWave = Math.sin(t * 1.8);
          spineY = -0.28 + pointWave * 0.22;
          headY = 0.25 - pointWave * 0.2;
          headX = -0.04 + Math.sin(t * 2.4) * 0.04;
          lShX = -0.42;
          lShZ = 0.18;
          lElX = -0.85;
          rShX = -1.35 + Math.sin(t * 2.6) * 0.24;
          rShZ = -0.52 - Math.max(0, pointWave) * 0.22;
          rElX = -0.38;
          break;
        }
        case 'study': {
          // Seated at desk with open book, writing smoothly with 3D pen & looking up occasionally
          rig.propPen.visible = true;
          const glanceUp = Math.sin(t * 0.9) > 0.55 ? 1 : 0;
          spineX = 0.16 - glanceUp * 0.06;
          headX = 0.26 - glanceUp * 0.22;
          headY = Math.sin(t * 1.3) * 0.08;
          lShX = -0.82;
          lShZ = 0.12;
          lElX = -0.78;
          rShX = -0.92;
          rShZ = -0.14 + Math.sin(t * 7.8) * 0.08;
          rElX = -0.78 + Math.cos(t * 7.8) * 0.06;
          break;
        }
        case 'work': {
          // Seated at office desk typing actively with both hands on glowing 3D laptop
          spineX = 0.12;
          headX = 0.14 + Math.sin(t * 1.6) * 0.04;
          headY = Math.sin(t * 0.9) * 0.06;
          lShX = -0.88;
          lShZ = 0.12;
          lElX = -0.82 + Math.sin(t * 14.5) * 0.055;
          rShX = -0.88;
          rShZ = -0.12;
          rElX = -0.82 + Math.cos(t * 15.8) * 0.055;
          break;
        }
        case 'drink': {
          // Seated at café/home table holding steaming 3D coffee mug, smoothly lifting to sip!
          rig.propCoffeeCup.visible = true;
          const cycle = (t * 0.42) % 1;
          // Smooth sip envelope from 0.28..0.68 of cycle
          const sipAmount =
            cycle > 0.25 && cycle < 0.72
              ? Math.sin(((cycle - 0.25) / 0.47) * Math.PI)
              : 0;
          spineX = 0.06 - sipAmount * 0.05;
          headX = -sipAmount * 0.12 + Math.sin(t * 1.8) * 0.03;
          lShX = -0.58;
          lShZ = 0.18;
          lElX = -0.84;
          rShX = -0.72 - sipAmount * 0.56;
          rShZ = -0.12 + sipAmount * 0.24;
          rElX = -0.88 - sipAmount * 0.65;
          break;
        }
        case 'sit-talk': {
          const p1 = Math.sin(t * 3.6);
          const p2 = Math.cos(t * 3.1);
          spineX = 0.1 + Math.sin(t * 1.8) * 0.03;
          spineY = Math.sin(t * 1.3) * 0.14;
          headX = Math.sin(t * 2.9) * 0.09;
          headZ = Math.cos(t * 2.3) * 0.07;
          lShX = -0.78 + p1 * 0.3;
          lShZ = 0.3 + Math.max(0, p1) * 0.12;
          lElX = -1.02 + p1 * 0.24;
          rShX = -0.84 + p2 * 0.32;
          rShZ = -0.3 - Math.max(0, p2) * 0.12;
          rElX = -1.08 - p2 * 0.26;
          break;
        }
        case 'sampeah': {
          // Authentic Cambodian respectful Sampeah bow (palms joined gracefully at chest/chin!)
          const bow = 0.5 + 0.5 * Math.sin(Math.min(Math.PI, elapsed * 1.6));
          spineX = 0.12 + bow * 0.14;
          headX = 0.14 + bow * 0.14;
          headY = 0;
          browY = 0.22;
          lShX = -0.88;
          lShZ = -0.32;
          lElX = -1.36;
          rShX = -0.88;
          rShZ = 0.32;
          rElX = -1.36;
          break;
        }
        case 'knock': {
          // Physically knocking on 3D door rhythmically!
          const knockWave = Math.pow(Math.max(0, Math.sin(t * 6.8)), 4);
          spineX = 0.08 + knockWave * 0.04;
          headX = -0.02;
          headY = Math.sin(t * 1.2) * 0.08;
          lShX = -0.24;
          lShZ = 0.14;
          lElX = -0.5;
          rShX = -1.36 + knockWave * 0.24;
          rShZ = -0.1;
          rElX = -0.78 + knockWave * 0.38;
          break;
        }
        case 'fight': {
          // Dynamic 3D cartoon action battle stance & heroic sword swing!
          rig.propSword.visible = true;
          const slash = Math.sin(t * 5.2);
          spineX = 0.16;
          spineY = -0.24 + slash * 0.34;
          headY = 0.18 - slash * 0.14;
          browY = 0.206;
          browTilt = -0.32;
          lShX = -0.78;
          lShZ = 0.42;
          lElX = -1.05;
          rShX = -1.45 + slash * 0.65;
          rShZ = -0.38 - Math.max(0, slash) * 0.45;
          rElX = -0.42 + Math.max(0, -slash) * 0.35;
          break;
        }
        case 'cast-magic': {
          // Enchanted Fantasy Spellcasting with glowing 3D magic staff raised!
          rig.propMagicStaff.visible = true;
          const surge = Math.sin(t * 3.6);
          spineX = -0.06;
          spineY = Math.sin(t * 1.4) * 0.12;
          headX = -0.08;
          browY = 0.224;
          lShX = -1.12 + surge * 0.16;
          lShZ = 0.48;
          lElX = -0.52;
          rShX = -1.78 + surge * 0.22;
          rShZ = -0.26;
          rElX = -0.35;
          break;
        }
        case 'romance': {
          // Tender romantic gesture with gentle floating 3D heart & warm blush gaze!
          rig.propHeart.visible = true;
          rig.propHeart.position.y = 0.64 + Math.sin(t * 2.6) * 0.06;
          rig.propHeart.rotation.y = t * 1.6;
          spineX = 0.05;
          spineZ = Math.sin(t * 1.4) * 0.04;
          headZ = 0.09 + Math.sin(t * 1.6) * 0.04;
          headX = -0.02;
          browY = 0.22;
          browTilt = 0.08;
          lShX = -0.72;
          lShZ = -0.18;
          lElX = -1.28;
          rShX = -0.68 + Math.sin(t * 2.0) * 0.1;
          rShZ = -0.16;
          rElX = -1.02;
          break;
        }
        case 'laugh': {
          // Hearty 3D cartoon comedy belly laugh with bouncy shoulders!
          const bounce = Math.abs(Math.sin(t * 8.4));
          if (!params.isSeated) {
            rig.pelvisGroup.position.y += bounce * 0.036;
          }
          spineX = -0.08 - bounce * 0.06;
          spineZ = Math.sin(t * 4.2) * 0.06;
          headX = -0.12 - bounce * 0.08;
          headZ = Math.sin(t * 4.2) * 0.1;
          browY = 0.228;
          browTilt = 0.1;
          lShX = -0.64 - bounce * 0.14;
          lShZ = 0.24;
          lElX = -1.15;
          rShX = -0.64 - bounce * 0.14;
          rShZ = -0.24;
          rElX = -1.15;
          break;
        }
        case 'happy': {
          if (!params.isSeated) {
            rig.pelvisGroup.position.y += Math.abs(Math.sin(t * 4.4)) * 0.026;
          }
          spineX = -0.04;
          spineZ = Math.sin(t * 2.4) * 0.045;
          headX = -0.05 + Math.sin(t * 4.4) * 0.035;
          headZ = Math.sin(t * 2.6) * 0.08;
          browY = 0.224;
          browTilt = 0.05;
          lShX = -0.52 - Math.sin(t * 3.8) * 0.22;
          lShZ = 0.34;
          lElX = -0.82;
          rShX = -0.56 + Math.sin(t * 3.8) * 0.22;
          rShZ = -0.34;
          rElX = -0.86;
          break;
        }
        case 'wave': {
          spineZ = -0.04 + Math.sin(t * 2.4) * 0.03;
          headZ = 0.08 + Math.sin(t * 2.4) * 0.035;
          browY = 0.222;
          lShX = -0.16;
          lShZ = 0.16;
          lElX = -0.38;
          rShX = -2.18;
          rShZ = -0.42 + Math.sin(t * 6.8) * 0.25;
          rElX = -0.32 + Math.cos(t * 6.8) * 0.16;
          break;
        }
        case 'explain': {
          const g = Math.sin(t * 2.9);
          spineY = Math.sin(t * 1.0) * 0.11;
          headY = params.gazeYaw * 0.4 + Math.sin(t * 1.4) * 0.12;
          headX = Math.sin(t * 2.6) * 0.055;
          lShX = -0.56 + g * 0.2;
          lShZ = 0.24 + Math.max(0, g) * 0.12;
          lElX = -0.95;
          rShX = -0.68 - g * 0.24;
          rShZ = -0.28 - Math.max(0, -g) * 0.15;
          rElX = -1.02;
          break;
        }
        case 'think': {
          spineX = 0.08;
          spineY = -0.1;
          headX = 0.08 + Math.sin(t * 1.2) * 0.03;
          headZ = 0.11;
          browY = 0.219;
          browTilt = 0.12;
          lShX = -0.26;
          lShZ = 0.12;
          lElX = -0.55;
          rShX = -1.18;
          rShZ = -0.12;
          rElX = -1.48;
          break;
        }
        case 'sad': {
          spineX = 0.14;
          headX = 0.22 + Math.sin(t * 1.3) * 0.03;
          headZ = -0.09;
          browY = 0.216;
          browTilt = 0.24;
          lShX = -0.28;
          lShZ = 0.06;
          lElX = -0.62;
          rShX = -0.3;
          rShZ = -0.06;
          rElX = -0.68;
          break;
        }
        case 'surprised': {
          const recoil = Math.exp(-elapsed * 2.0) * 0.06;
          rig.pelvisGroup.position.z -= recoil;
          spineX = -0.08;
          headX = -0.07;
          browY = 0.232;
          browTilt = 0.06;
          lShX = -0.98;
          lShZ = 0.4;
          lElX = -1.18;
          rShX = -0.98;
          rShZ = -0.4;
          rElX = -1.18;
          break;
        }
        case 'angry': {
          const chop = Math.sin(t * 5.8);
          spineX = 0.12;
          spineY = chop * 0.08;
          headX = 0.08 + Math.sin(t * 5.8) * 0.04;
          browY = 0.205;
          browTilt = -0.34;
          lShX = -0.62 + chop * 0.18;
          lShZ = 0.28;
          lElX = -0.95;
          rShX = -1.05 - chop * 0.28;
          rShZ = -0.2;
          rElX = -0.78;
          break;
        }
        case 'wake-up': {
          // Big sleepy morning stretch & yawn sitting on bed edge!
          const stretch = 0.5 + 0.5 * Math.sin(t * 1.9);
          spineX = -0.1 - stretch * 0.1;
          headX = -0.14 * stretch;
          headZ = Math.sin(t * 1.2) * 0.08;
          browY = 0.222;
          browTilt = 0.1;
          lShX = -2.25 - stretch * 0.42;
          lShZ = 0.45 + stretch * 0.22;
          lElX = -0.35;
          rShX = -2.25 - stretch * 0.42;
          rShZ = -0.45 - stretch * 0.22;
          rElX = -0.35;
          break;
        }
        case 'eat': {
          // Holding 3D rice bowl in left hand & scooping spoon to mouth with right hand!
          rig.propRiceBowl.visible = true;
          rig.propSpoon.visible = true;
          const scoop = 0.5 + 0.5 * Math.sin(t * 2.8);
          spineX = 0.1;
          headX = 0.12 - scoop * 0.08;
          lShX = -0.78;
          lShZ = -0.18;
          lElX = -1.18;
          rShX = -0.72 - scoop * 0.52;
          rShZ = 0.18;
          rElX = -0.95 - scoop * 0.62;
          break;
        }
        case 'cook': {
          // Standing in kitchen holding steaming 3D rice cooking pot + stirring smoothly with 3D ladle!
          rig.propLadle.visible = true;
          rig.dynamicProps.showProp('cooking-pot', t);
          const stirX = Math.sin(t * 4.2);
          const stirZ = Math.cos(t * 4.2);
          spineX = 0.09;
          spineY = stirX * 0.05;
          headX = 0.16;
          // Left arm cradles steaming pot cleanly in front of torso
          lShX = -0.78;
          lShZ = -0.12;
          lElX = -1.16;
          // Right arm stirs circularly over the steaming pot with wooden ladle
          rShX = -0.96 + stirX * 0.14;
          rShZ = 0.14 + stirZ * 0.14;
          rElX = -0.82 + stirZ * 0.12;
          break;
        }
        case 'sweep': {
          // Sweeping floor rhythmically left-and-right with 3D Cambodian broom!
          rig.propBroom.visible = true;
          const sw = Math.sin(t * 4.0);
          spineX = 0.18;
          spineY = sw * 0.22;
          headX = 0.2;
          lShX = -0.68 - sw * 0.14;
          lShZ = -0.22;
          lElX = -0.85;
          rShX = -0.88 + sw * 0.24;
          rShZ = 0.16 + sw * 0.2;
          rElX = -0.68;
          break;
        }
        case 'farm': {
          // Swinging 3D wooden hoe up & down into rice field earth!
          rig.propHoe.visible = true;
          const dig = Math.sin(t * 3.6);
          spineX = 0.24 - dig * 0.18;
          headX = 0.18 - dig * 0.1;
          lShX = -1.05 - dig * 0.52;
          lShZ = -0.16;
          lElX = -0.58;
          rShX = -1.12 - dig * 0.58;
          rShZ = 0.16;
          rElX = -0.52;
          break;
        }
        case 'play': {
          // Slouched lazily playing/scrolling glowing 3D smartphone!
          rig.propPhone.visible = true;
          const tap = Math.sin(t * 9.5);
          spineX = 0.16;
          headX = 0.28 + Math.sin(t * 1.5) * 0.04;
          browY = 0.218;
          lShX = -0.82;
          lShZ = -0.24;
          lElX = -1.24 + tap * 0.04;
          rShX = -0.86;
          rShZ = 0.24;
          rElX = -1.28 - tap * 0.05;
          break;
        }
        case 'cry': {
          // Sobbing with hands wiping eyes & glistening 3D tears!
          rig.propTears.visible = true;
          const sob = Math.sin(t * 6.5);
          spineX = 0.2 + Math.abs(sob) * 0.04;
          headX = 0.24 + sob * 0.05;
          headZ = Math.sin(t * 2.2) * 0.08;
          browY = 0.22;
          browTilt = 0.28;
          lShX = -1.28 + sob * 0.08;
          lShZ = -0.22;
          lElX = -1.68;
          rShX = -1.28 - sob * 0.08;
          rShZ = 0.22;
          rElX = -1.68;
          rig.propTears.position.y = -((t * 0.08) % 0.035);
          break;
        }
        case 'pray': {
          // Kneeling with palms joined in earnest Khmer apology / prayer!
          const bow = 0.5 + 0.5 * Math.sin(t * 1.5);
          spineX = 0.22 + bow * 0.14;
          headX = 0.26 + bow * 0.12;
          browY = 0.22;
          browTilt = 0.16;
          lShX = -0.96;
          lShZ = -0.32;
          lElX = -1.42;
          rShX = -0.96;
          rShZ = 0.32;
          rElX = -1.42;
          break;
        }
        case 'carry': {
          // Carrying 3D woven basket on left arm while gesturing with right hand
          rig.propBasket.visible = true;
          spineZ = 0.04;
          lShX = -0.35;
          lShZ = 0.12;
          lElX = -1.12;
          rShX = -0.42 + Math.sin(t * 2.4) * 0.18;
          rShZ = -0.18;
          rElX = -0.78;
          break;
        }
        case 'scared': {
          const tremble = Math.sin(t * 34) * 0.01;
          rig.pelvisGroup.position.x += tremble;
          spineX = -0.07;
          headY = Math.sin(t * 4.2) * 0.16;
          browY = 0.228;
          browTilt = 0.24;
          lShX = -1.08;
          lShZ = 0.18;
          lElX = -1.42;
          rShX = -1.08;
          rShZ = -0.18;
          rElX = -1.42;
          break;
        }
        case 'talk':
        default: {
          const p1 = Math.sin(t * 2.8);
          const p2 = Math.cos(t * 2.1);
          spineY = Math.sin(t * 0.9) * 0.09;
          lShX = (params.isSeated ? -0.54 : -0.38) + p1 * 0.18;
          lShZ = 0.18 + Math.max(0, p1) * 0.1;
          lElX = (params.isSeated ? -0.88 : -0.74) + p1 * 0.16;
          rShX = (params.isSeated ? -0.6 : -0.48) + p2 * 0.22;
          rShZ = -0.2 - Math.max(0, p2) * 0.12;
          rElX = (params.isSeated ? -0.94 : -0.86) - p2 * 0.18;
          break;
        }
      }

      // ===== UNIVERSAL PROCEDURAL CHOREOGRAPHY OVERLAY (executes ANY scripted gesture, emotion, movement, prop & VFX!) =====
      if (choreo) {
        // A. Custom Movement accents (dance, tremble, pace)
        if (choreo.movement === 'dance' && !params.isSeated) {
          const groove = Math.sin(t * 6.2);
          rig.pelvisGroup.position.y += Math.abs(groove) * 0.045;
          spineZ += groove * 0.14;
          spineY += Math.cos(t * 3.1) * 0.22;
          lShX = -1.35 + groove * 0.45;
          rShX = -1.35 - groove * 0.45;
          lShZ = 0.42;
          rShZ = -0.42;
          lElX = -0.85;
          rElX = -0.85;
        } else if (choreo.movement === 'tremble') {
          rig.pelvisGroup.position.x += Math.sin(t * 34) * 0.014;
        }

        // B. Expressive Arm Gestures (overrides upper limbs cleanly for any story beat!)
        switch (choreo.armGesture) {
          case 'point-at-partner': {
            if (action === 'sit-talk') break;
            const jab = Math.sin(t * 5.2) * 0.12;
            spineX = Math.max(spineX, 0.12);
            lShX = -0.32;
            lShZ = 0.26;
            lElX = -0.95;
            rShX = -1.48 + jab;
            rShZ = -0.06;
            rElX = -0.14;
            break;
          }
          case 'cross-arms':
            lShX = -0.78;
            lShZ = -0.44;
            lElX = -1.55;
            rShX = -0.74;
            rShZ = 0.44;
            rElX = -1.55;
            break;
          case 'hands-on-hips':
            lShX = -0.18;
            lShZ = 0.56;
            lElX = -1.38;
            rShX = -0.18;
            rShZ = -0.56;
            rElX = -1.38;
            break;
          case 'reach-out':
            spineX = 0.14;
            lShX = -1.18 + Math.sin(t * 2.6) * 0.08;
            lShZ = 0.18;
            lElX = -0.34;
            rShX = -1.22 + Math.cos(t * 2.6) * 0.08;
            rShZ = -0.18;
            rElX = -0.34;
            break;
          case 'hug':
            spineX = 0.14;
            lShX = -1.12;
            lShZ = -0.34;
            lElX = -0.95;
            rShX = -1.12;
            rShZ = 0.34;
            rElX = -0.95;
            break;
          case 'give-item':
            spineX = 0.1;
            lShX = -0.28;
            lShZ = 0.14;
            lElX = -0.62;
            rShX = -1.24 + Math.sin(t * 2.2) * 0.08;
            rShZ = -0.06;
            rElX = -0.42;
            break;
          case 'cover-face':
            headX = 0.2;
            lShX = -1.34;
            lShZ = -0.22;
            lElX = -1.68;
            rShX = -1.34;
            rShZ = 0.22;
            rElX = -1.68;
            break;
          case 'head-hold':
            headX = 0.14;
            lShX = -1.65;
            lShZ = 0.28;
            lElX = -1.72;
            rShX = -1.65;
            rShZ = -0.28;
            rElX = -1.72;
            break;
          case 'cheer': {
            const pump = Math.sin(t * 6.5) * 0.22;
            lShX = -2.42 + pump;
            lShZ = 0.38;
            lElX = -0.28;
            rShX = -2.42 - pump;
            rShZ = -0.38;
            rElX = -0.28;
            break;
          }
          case 'push-away':
            spineX = -0.06;
            lShX = -1.32;
            lShZ = 0.24;
            lElX = -0.22;
            rShX = -1.32;
            rShZ = -0.24;
            rElX = -0.22;
            break;
          case 'stretch-up': {
            const st = 0.5 + 0.5 * Math.sin(t * 2.0);
            lShX = -2.2 - st * 0.45;
            lShZ = 0.45;
            lElX = -0.3;
            rShX = -2.2 - st * 0.45;
            rShZ = -0.45;
            rElX = -0.3;
            break;
          }
          case 'sampeah':
            lShX = -0.9;
            lShZ = -0.32;
            lElX = -1.38;
            rShX = -0.9;
            rShZ = 0.32;
            rElX = -1.38;
            break;
          case 'swing-tool': {
            const sw = Math.sin(t * 4.4);
            spineX = 0.18 - sw * 0.14;
            lShX = -1.02 - sw * 0.42;
            lShZ = -0.14;
            lElX = -0.6;
            rShX = -1.16 - sw * 0.54;
            rShZ = 0.14;
            rElX = -0.52;
            break;
          }
          case 'wave':
            rShX = -2.18;
            rShZ = -0.42 + Math.sin(t * 6.8) * 0.25;
            rElX = -0.32;
            break;
          default:
            break;
        }

        // C. Expressive Head Gestures
        switch (choreo.headGesture) {
          case 'nod':
            headX = Math.sin(t * 4.8) * 0.16;
            break;
          case 'shake-no':
            headY = Math.sin(t * 6.2) * 0.26;
            break;
          case 'look-down':
            headX = 0.28 + Math.sin(t * 1.4) * 0.04;
            break;
          case 'look-up':
            headX = -0.24 + Math.sin(t * 1.4) * 0.04;
            break;
          case 'tilt-curious':
            headZ = 0.22;
            break;
          case 'look-partner':
            headY = params.gazeYaw * 0.85;
            break;
          case 'look-camera':
            headY = Math.sin(t * 1.1) * 0.06;
            break;
          default:
            break;
        }

        // D. Facial Emotion Override (brows + eyelids + tears)
        switch (choreo.emotion) {
          case 'angry':
            browY = 0.204;
            browTilt = -0.36;
            break;
          case 'sad':
          case 'pain':
            browY = 0.216;
            browTilt = 0.26;
            break;
          case 'cry':
            browY = 0.22;
            browTilt = 0.3;
            rig.propTears.visible = true;
            rig.propTears.position.y = -((t * 0.08) % 0.035);
            break;
          case 'scared':
            browY = 0.232;
            browTilt = 0.24;
            break;
          case 'surprised':
            browY = 0.236;
            browTilt = 0.08;
            break;
          case 'happy':
          case 'laugh':
          case 'proud':
            browY = 0.226;
            browTilt = 0.06;
            break;
          case 'love':
            browY = 0.222;
            browTilt = 0.08;
            rig.propHeart.visible = true;
            rig.propHeart.position.y = 0.64 + Math.sin(t * 2.6) * 0.06;
            rig.propHeart.rotation.y = t * 1.6;
            break;
          case 'sleepy':
          case 'tired':
            browY = 0.214;
            browTilt = 0.14;
            rig.leftEyelid.rotation.x = -0.36;
            rig.rightEyelid.rotation.x = -0.36;
            break;
          default:
            break;
        }

        // E. Dynamic 3D Props (supports ALL 28 built-in + modular composite props!)
        const dynProp = choreo.prop;
        if (dynProp && dynProp !== 'auto' && dynProp !== 'none') {
          if (dynProp === 'phone') rig.propPhone.visible = true;
          else if (dynProp === 'rice-bowl') {
            rig.propRiceBowl.visible = true;
            rig.propSpoon.visible = true;
          } else if (dynProp === 'cooking-ladle') rig.propLadle.visible = true;
          else if (dynProp === 'broom') rig.propBroom.visible = true;
          else if (dynProp === 'hoe') rig.propHoe.visible = true;
          else if (dynProp === 'basket') rig.propBasket.visible = true;
          else if (dynProp === 'sword') rig.propSword.visible = true;
          else if (dynProp === 'magic-staff') rig.propMagicStaff.visible = true;
          else if (dynProp === 'coffee-cup') rig.propCoffeeCup.visible = true;
          else if (dynProp === 'pointer-stick') rig.propPointerStick.visible = true;
          else if (dynProp === 'book') rig.propPen.visible = true;
          else {
            rig.dynamicProps.showProp(dynProp, t);
            // Position arm naturally to showcase held prop when armGesture wasn't explicitly set
            if (!choreo.armGesture || choreo.armGesture === 'auto' || choreo.armGesture === 'natural') {
              if (dynProp === 'umbrella') {
                rShX = -1.18;
                rShZ = -0.15;
                rElX = -0.95;
              } else if (dynProp === 'lantern' || dynProp === 'flashlight') {
                rShX = -1.12;
                rShZ = -0.14;
                rElX = -0.58;
              } else if (dynProp === 'guitar') {
                lShX = -0.88;
                lShZ = -0.18;
                lElX = -1.12;
                rShX = -0.68;
                rShZ = 0.2;
                rElX = -1.1 + Math.sin(t * 8.5) * 0.14;
              } else if (dynProp === 'fishing-rod') {
                rShX = -0.95 + Math.sin(t * 1.4) * 0.1;
                rShZ = -0.1;
                rElX = -0.65;
              } else if (dynProp === 'trophy') {
                rShX = -2.15 + Math.sin(t * 4.0) * 0.15;
                rShZ = -0.25;
                rElX = -0.35;
              } else if (dynProp === 'flower-bouquet' || dynProp === 'gift-box' || dynProp === 'letter' || dynProp === 'medicine-bottle') {
                rShX = -0.95;
                rShZ = 0.08;
                rElX = -0.82;
              } else if (dynProp === 'axe') {
                const chop = Math.sin(t * 4.5);
                rShX = -1.35 + chop * 0.55;
                rShZ = -0.14;
                rElX = -0.5;
              } else if (dynProp === 'water-bucket' || dynProp === 'ball') {
                lShX = -0.38;
                lShZ = 0.16;
                lElX = -0.92;
              } else if (dynProp === 'cooking-pot') {
                // Holding steaming rice cooking pot prominently in front of chest
                lShX = -0.78;
                lShZ = -0.12;
                lElX = -1.16;
                if (params.action !== 'cook') {
                  rShX = -0.76;
                  rShZ = 0.12;
                  rElX = -1.14;
                }
              } else if (dynProp === 'kettle') {
                const pour = Math.sin(t * 2.2) * 0.14;
                rShX = -0.74 + pour;
                rShZ = -0.1;
                rElX = -0.88 - pour * 0.4;
              } else if (dynProp === 'money-bag') {
                rShX = -0.52;
                rShZ = -0.16;
                rElX = -0.95;
              }
            }
          }
        }

        // E2. Dynamic Procedural 3D Prop Composer (renders ANY novel AI-composed 3D object!)
        if (choreo.customProp && Array.isArray(choreo.customProp.parts) && choreo.customProp.parts.length > 0) {
          rig.dynamicProps.showCustomProp(choreo.customProp, t);
          if (
            !choreo.customMotion &&
            (!choreo.armGesture || choreo.armGesture === 'auto' || choreo.armGesture === 'natural')
          ) {
            if (choreo.customProp.attachTo === 'both-hands') {
              lShX = -0.82;
              lShZ = -0.14;
              lElX = -1.12;
              rShX = -0.82;
              rShZ = 0.14;
              rElX = -1.12;
            } else if (choreo.customProp.attachTo === 'left-hand') {
              lShX = -0.88;
              lShZ = 0.08;
              lElX = -0.94;
            } else {
              rShX = -0.88;
              rShZ = -0.08;
              rElX = -0.94;
            }
          }
        }

        // F. Expressive 3D Cartoon VFX (anger-mark, sweat-drop, sparkles, question-mark, exclamation, music-notes, magic-aura, fire-sparks, tears, hearts)
        const vfx = choreo.vfx;
        if (vfx && vfx !== 'auto' && vfx !== 'none') {
          if (vfx === 'tears') {
            rig.propTears.visible = true;
            rig.propTears.position.y = -((t * 0.08) % 0.035);
          } else if (vfx === 'hearts') {
            rig.propHeart.visible = true;
            rig.propHeart.position.y = 0.64 + Math.sin(t * 2.6) * 0.06;
            rig.propHeart.rotation.y = t * 1.6;
          } else if (vfx === 'zzz') {
            rig.propSleepZzz.visible = true;
          } else {
            rig.cartoonVfx.update(vfx, t);
          }
        }

        // G. UNIVERSAL PARAMETRIC SKELETAL KEYFRAME PLAYER (executes ANY brand-new scripted human motion!)
        if (choreo.customMotion?.poseA && choreo.customMotion?.poseB) {
          const { poseA, poseB } = choreo.customMotion;
          const speed = Math.max(1.0, Math.min(6.5, choreo.customMotion.cycleSpeed ?? 2.8));
          const blend = 0.5 - 0.5 * Math.cos(t * speed);
          const lerpJ = (
            a: number | undefined,
            b: number | undefined,
            cur: number,
            min: number,
            max: number
          ): number => {
            if (typeof a !== 'number' && typeof b !== 'number') return cur;
            const va = typeof a === 'number' && Number.isFinite(a) ? a : cur;
            const vb = typeof b === 'number' && Number.isFinite(b) ? b : va;
            return Math.max(min, Math.min(max, va + (vb - va) * blend));
          };

          spineX = lerpJ(poseA.spinePitch, poseB.spinePitch, spineX, -0.5, 0.78);
          spineY = lerpJ(poseA.spineYaw, poseB.spineYaw, spineY, -0.65, 0.65);
          spineZ = lerpJ(poseA.spineRoll, poseB.spineRoll, spineZ, -0.45, 0.45);
          headX = lerpJ(poseA.headPitch, poseB.headPitch, headX, -0.42, 0.52);
          headY = lerpJ(poseA.headYaw, poseB.headYaw, headY, -0.75, 0.75);
          lShX = lerpJ(poseA.leftShoulderX, poseB.leftShoulderX, lShX, -2.55, 0.65);
          lShZ = lerpJ(poseA.leftShoulderZ, poseB.leftShoulderZ, lShZ, -0.55, 1.25);
          lElX = lerpJ(poseA.leftElbowX, poseB.leftElbowX, lElX, -2.15, 0.0);
          rShX = lerpJ(poseA.rightShoulderX, poseB.rightShoulderX, rShX, -2.55, 0.65);
          rShZ = lerpJ(poseA.rightShoulderZ, poseB.rightShoulderZ, rShZ, -1.25, 0.55);
          rElX = lerpJ(poseA.rightElbowX, poseB.rightElbowX, rElX, -2.15, 0.0);

          if (typeof poseA.hipOffsetY === 'number' || typeof poseB.hipOffsetY === 'number') {
            const hipY = lerpJ(poseA.hipOffsetY, poseB.hipOffsetY, 0, -0.35, 0.25);
            rig.pelvisGroup.position.y += hipY;
          }
        }
      }

      rig.spineGroup.rotation.set(spineX, spineY, spineZ);
      rig.headGroup.rotation.set(headX, headY, headZ);
      rig.leftBrow.position.y = browY;
      rig.rightBrow.position.y = browY;
      rig.leftBrow.rotation.z = Math.PI / 2 + browTilt;
      rig.rightBrow.rotation.z = Math.PI / 2 - browTilt;

      rig.leftShoulder.rotation.set(lShX, 0, lShZ);
      rig.leftElbow.rotation.set(lElX, 0, 0);
      rig.rightShoulder.rotation.set(rShX, 0, rShZ);
      rig.rightElbow.rotation.set(rElX, 0, 0);
    }

    // Subtle secondary hair motion
    rig.hairSway.rotation.z = Math.sin(t * (rig.isGhost ? 2.5 : 1.6)) * (rig.isGhost ? 0.07 : 0.022);
    rig.hairSway.rotation.x = Math.cos(t * 1.3) * 0.02;

    // ===== REAL-TIME LIP-SYNC =====
    let mouthOpen = 0.03;
    if (!params.isListener) {
      if (params.voiceEnergy > 0.04) {
        mouthOpen = Math.min(1.0, params.voiceEnergy * 1.4);
      } else if (params.isSpeaking) {
        const syl =
          Math.abs(Math.sin(t * 13.2)) * 0.55 +
          Math.abs(Math.sin(t * 7.4 + 1.2)) * 0.35 +
          Math.abs(Math.cos(t * 18.8)) * 0.16;
        const phraseGate = Math.sin(t * 2.0) > -0.76 ? 1 : 0.1;
        mouthOpen = Math.min(0.92, syl * phraseGate);
      } else if (action === 'surprised') {
        mouthOpen = 0.45;
      }
    }

    const smileLift =
      action === 'happy' || action === 'wave' || action === 'sampeah'
        ? 0.005
        : action === 'sad'
        ? -0.004
        : 0;

    rig.mouthUpper.position.y = 0.075 + mouthOpen * 0.004 + smileLift * 0.4;
    rig.mouthLower.position.y = 0.064 - mouthOpen * 0.021 + smileLift;
    rig.mouthInner.scale.set(
      1.18 + (action === 'happy' ? 0.18 : 0) - mouthOpen * 0.12,
      Math.max(0.08, mouthOpen * 0.85),
      0.42
    );
    rig.mouthInner.position.y = 0.069 - mouthOpen * 0.008;
    rig.mouthInner.visible = mouthOpen > 0.07;
    rig.teethMesh.visible = mouthOpen > 0.24 && !rig.isGhost;
  }

  public renderScene(opts: CharacterRenderOptions): HTMLCanvasElement | null {
    const useFull3D = opts.useFull3DWorld !== false;

    // Resolve locked Character IDs -> exact locked appearances BEFORE building or pooling rigs
    const resolvedPrimary = resolveEffectiveActor(
      opts.archetype,
      opts.characterId || opts.appearance?.id,
      opts.appearance
    );
    const hasSecondaryRaw =
      Boolean(opts.secondaryArchetype) &&
      opts.secondaryArchetype !== 'none' &&
      (opts.showNarratorCharacter || opts.secondaryArchetype !== 'narrator');
    let resolvedSecondary = hasSecondaryRaw
      ? resolveEffectiveActor(
          opts.secondaryArchetype as CharacterArchetype,
          opts.secondaryCharacterId || opts.secondaryAppearance?.id,
          opts.secondaryAppearance
        )
      : null;
    const hasTertiaryRaw =
      Boolean(opts.tertiaryArchetype) &&
      opts.tertiaryArchetype !== 'none' &&
      (opts.showNarratorCharacter || opts.tertiaryArchetype !== 'narrator');
    let resolvedTertiary = hasTertiaryRaw
      ? resolveEffectiveActor(
          opts.tertiaryArchetype as CharacterArchetype,
          opts.tertiaryCharacterId || opts.tertiaryAppearance?.id,
          opts.tertiaryAppearance
        )
      : null;

    // Narrator is audio-only by default: NEVER spawn a visible 5th narrator 3D model unless explicitly requested!
    let effectivePrimary = resolvedPrimary;
    let suppressNarratorModel = false;
    if (effectivePrimary.archetype === 'narrator' && !opts.showNarratorCharacter) {
      if (resolvedSecondary) {
        effectivePrimary = resolvedSecondary;
        resolvedSecondary = resolvedTertiary;
        resolvedTertiary = null;
      } else if (resolvedTertiary) {
        effectivePrimary = resolvedTertiary;
        resolvedTertiary = null;
      } else {
        suppressNarratorModel = true;
      }
    }

    const hideActors = Boolean(opts.hideActors) || opts.action === 'none' || suppressNarratorModel;
    if (!useFull3D && hideActors) return null;
    if (!this.ensureInitialized(opts.isPortrait) || !this.renderer) return null;

    this.seatBench.visible = false;
    // Hide all pooled rigs before staging the current shot
    this.primaryRigs.forEach((r) => {
      r.root.visible = false;
    });
    this.secondaryRigs.forEach((r) => {
      r.root.visible = false;
    });
    this.tertiaryRigs.forEach((r) => {
      r.root.visible = false;
    });

    const slideProgress = Math.max(
      0,
      Math.min(1, opts.slideElapsed / Math.max(0.5, opts.slideDuration))
    );

    // Pure Full-3D Establishing / Title Card World Shot (100% 3D Cartoon Animation Style!)
    if (useFull3D && hideActors) {
      const world = this.worldManager.activate(opts.sceneId || 'studio');
      world.update(opts.globalTime, opts.slideElapsed);
      if (opts.transparentBackdrop) {
        world.group.visible = false;
        this.scene.background = null;
        this.scene.fog = null;
        this.renderer.setClearColor(0x000000, 0);
        this.weatherSystem.update(opts.stageDirection?.weather || 'auto', opts.globalTime);
        this.camera.fov = opts.isPortrait ? 48 : 38;
        this.camera.position.set((slideProgress - 0.5) * 1.8, 1.85, (opts.isPortrait ? 4.8 : 4.1) - slideProgress * 0.75);
        SCRATCH_LOOK_AT.set(0, 1.35, -3.5);
        this.camera.lookAt(SCRATCH_LOOK_AT);
        this.camera.updateProjectionMatrix();
        this.renderer.render(this.scene, this.camera);
        return this.renderer.domElement;
      }

      const stageDir = opts.stageDirection;
      const weatherFx: WeatherFxType = stageDir?.weather || 'auto';
      this.weatherSystem.update(weatherFx, opts.globalTime);

      SCRATCH_BG_COLOR.setHex(
        stageDir?.timeOfDay === 'night'
          ? 0x0b1026
          : stageDir?.timeOfDay === 'sunset'
          ? 0xd97757
          : world.skyColor
      );
      SCRATCH_FOG_COLOR.setHex(
        stageDir?.timeOfDay === 'night'
          ? 0x0f172a
          : stageDir?.timeOfDay === 'sunset'
          ? 0xd97757
          : world.fogColor
      );
      this.scene.background = SCRATCH_BG_COLOR;
      this.scene.fog = new THREE.Fog(SCRATCH_FOG_COLOR, world.fogNear, world.fogFar);
      this.renderer.setClearColor(SCRATCH_BG_COLOR, 1);
      this.applyCinemaLighting(opts.colorGrade, false, stageDir?.timeOfDay);

      this.camera.fov = opts.isPortrait ? 48 : 38;
      const panX = (slideProgress - 0.5) * 1.8;
      const zoomZ = (opts.isPortrait ? 4.8 : 4.1) - slideProgress * 0.75;
      this.camera.position.set(panX, 1.85, zoomZ);
      SCRATCH_LOOK_AT.set(0, 1.35, -3.5);
      this.camera.lookAt(SCRATCH_LOOK_AT);
      this.camera.updateProjectionMatrix();

      this.renderer.render(this.scene, this.camera);
      return this.renderer.domElement;
    }

    const primaryRig = this.getRigFromPool(
      this.primaryRigs,
      effectivePrimary.archetype,
      effectivePrimary.appearance
    );
    primaryRig.root.visible = true;

    const secondaryRig = resolvedSecondary
      ? this.getRigFromPool(
          this.secondaryRigs,
          resolvedSecondary.archetype,
          resolvedSecondary.appearance
        )
      : null;
    if (secondaryRig) {
      secondaryRig.root.visible = true;
    }

    const tertiaryRig = resolvedTertiary
      ? this.getRigFromPool(
          this.tertiaryRigs,
          resolvedTertiary.archetype,
          resolvedTertiary.appearance
        )
      : null;
    if (tertiaryRig) {
      tertiaryRig.root.visible = true;
    }

    const sideSign = opts.slideIndex % 2 === 0 ? -1 : 1;
    const shot: CameraShotType = opts.cameraShot || 'medium';

    // Reset actor roots
    primaryRig.root.position.set(0, 0, 0);
    primaryRig.root.rotation.set(0, 0, 0);
    primaryRig.shadowMesh.visible = true;

    if (secondaryRig) {
      secondaryRig.root.position.set(0, 0, 0);
      secondaryRig.root.rotation.set(0, 0, 0);
      secondaryRig.shadowMesh.visible = true;
    }

    if (tertiaryRig) {
      tertiaryRig.root.position.set(0, 0, 0);
      tertiaryRig.root.rotation.set(0, 0, 0);
      tertiaryRig.shadowMesh.visible = true;
    }

    const stageDir = opts.stageDirection;
    const pChoreo = stageDir?.primary;
    const sChoreo = stageDir?.secondary;
    const tChoreo = stageDir?.tertiary;
    const interaction = stageDir?.interaction || 'none';
    const secondaryAction: CharacterActionType = opts.secondaryAction || 'talk';
    const tertiaryAction: CharacterActionType = opts.tertiaryAction || 'talk';

    let isWalking = opts.action === 'walk' || pChoreo?.movement === 'walk-across' || pChoreo?.movement === 'walk-in';
    let isRunning = opts.action === 'run' || pChoreo?.movement === 'run-across';
    let isSecWalking = secondaryAction === 'walk' || sChoreo?.movement === 'walk-across';
    let isSecRunning = secondaryAction === 'run' || sChoreo?.movement === 'run-across';
    let isPrimarySeated = false;
    let isSecondarySeated = false;
    let walkSpeedFactor = 1.0;
    let secWalkSpeedFactor = 0.0;
    let primaryGazeYaw = -sideSign * 0.14;

    if (useFull3D) {
      // ===== FULL 3D ANIMATED MOVIE WORLD & REAL PHYSICAL STAGING =====
      const world = this.worldManager.activate(opts.sceneId || 'studio');
      world.update(opts.globalTime, opts.slideElapsed);

      const weatherFx: WeatherFxType = stageDir?.weather || 'auto';
      this.weatherSystem.update(weatherFx, opts.globalTime);

      if (opts.transparentBackdrop) {
        // Actors over the generated scene-image backdrop: hide world
        // geometry + sky so the backdrop shows through; staging anchors,
        // weather (rain) and rig shadows remain.
        world.group.visible = false;
      }

      const timeSky =
        stageDir?.timeOfDay === 'night'
          ? 0x0b1026
          : stageDir?.timeOfDay === 'sunset'
          ? 0xd97757
          : weatherFx === 'rain'
          ? 0x475569
          : world.skyColor;
      const timeFog =
        stageDir?.timeOfDay === 'night'
          ? 0x0f172a
          : stageDir?.timeOfDay === 'sunset'
          ? 0xd97757
          : weatherFx === 'rain'
          ? 0x64748b
          : world.fogColor;

      SCRATCH_BG_COLOR.setHex(timeSky);
      SCRATCH_FOG_COLOR.setHex(timeFog);
      if (opts.transparentBackdrop) {
        this.scene.background = null;
        this.scene.fog = null;
        this.renderer.setClearColor(0x000000, 0);
      } else {
        this.scene.background = SCRATCH_BG_COLOR;
        this.scene.fog = new THREE.Fog(SCRATCH_FOG_COLOR, world.fogNear, world.fogFar);
        this.renderer.setClearColor(SCRATCH_BG_COLOR, 1);
      }

      const anchors = world.anchors;
      const isPrimarySleeping =
        (opts.action === 'sleep' || pChoreo?.posture === 'lie-bed') && !primaryRig.isGhost;
      const isSecondarySleeping =
        Boolean(secondaryRig) &&
        (secondaryAction === 'sleep' || sChoreo?.posture === 'lie-bed') &&
        !secondaryRig?.isGhost;
      const isPrimaryFallen =
        (pChoreo?.posture === 'lie-ground' || pChoreo?.movement === 'fall-down') && !primaryRig.isGhost;
      const isSecondaryFallen =
        Boolean(secondaryRig) &&
        (sChoreo?.posture === 'lie-ground' || sChoreo?.movement === 'fall-down') &&
        !secondaryRig?.isGhost;
      const isPraying = (opts.action === 'pray' || pChoreo?.posture === 'kneel') && !primaryRig.isGhost;
      const seatedAction =
        pChoreo?.posture === 'sit' ||
        opts.action === 'study' ||
        opts.action === 'work' ||
        opts.action === 'drink' ||
        opts.action === 'eat' ||
        opts.action === 'play' ||
        opts.action === 'wake-up' ||
        opts.action === 'sit-talk';

      const standingOrActiveAction =
        pChoreo?.posture === 'stand' ||
        pChoreo?.posture === 'kneel' ||
        pChoreo?.posture === 'crouch' ||
        pChoreo?.posture === 'jump' ||
        shot === 'walk-in' ||
        isPrimarySleeping ||
        isPrimaryFallen ||
        isPraying ||
        opts.action === 'walk' ||
        opts.action === 'run' ||
        opts.action === 'knock' ||
        opts.action === 'teach' ||
        opts.action === 'fight' ||
        opts.action === 'cast-magic' ||
        opts.action === 'sampeah' ||
        opts.action === 'sweep' ||
        opts.action === 'farm' ||
        opts.action === 'cook' ||
        opts.action === 'carry' ||
        opts.action === 'cry' ||
        opts.action === 'angry' ||
        opts.action === 'scared' ||
        opts.action === 'surprised' ||
        opts.action === 'wave';

      const autoSeatWorld =
        world.supportsSitting &&
        (world.theme === 'cafe' ||
          world.theme === 'office' ||
          (world.theme === 'royal-palace' &&
            (opts.archetype === 'king' || opts.archetype === 'queen'))) &&
        !standingOrActiveAction;

      const shouldSitPrimary =
        !isPrimarySleeping &&
        !isPrimaryFallen &&
        !isPraying &&
        (seatedAction || autoSeatWorld) &&
        Boolean(anchors.seatPrimary) &&
        !primaryRig.isGhost;

      let usePortableBedPrimary = false;
      let usePortableBedSecondary = false;
      let isMirrorHaunt = interaction === 'mirror-haunt';
      let isHoldHandsRun = interaction === 'hold-hands-run' && Boolean(secondaryRig);
      let isThreeActorShot = Boolean(secondaryRig && tertiaryRig);

      // 1. Place Primary, Secondary & Tertiary Actors using real 3D physical staging!
      if (isMirrorHaunt && secondaryRig) {
        // Scenes 12 & 13: Ghost floats eerily out of the antique mirror behind Visal & Hotel Maid!
        // Ensure whichever rig is the Ghost floats behind them in front of the antique mirror at (2.25, 1.15, -2.2)
        const ghostSlot = primaryRig.isGhost
          ? primaryRig
          : secondaryRig.isGhost
          ? secondaryRig
          : tertiaryRig?.isGhost
          ? tertiaryRig
          : primaryRig;
        const mortals = [primaryRig, secondaryRig, tertiaryRig].filter(
          (r): r is CharacterRig => Boolean(r) && r !== ghostSlot
        );

        ghostSlot.root.position.set(1.48, 0.24, -1.68);
        ghostSlot.root.rotation.y = -0.34;
        ghostSlot.shadowMesh.visible = false;

        if (mortals[0]) {
          // Visal (foreground left) turning in terror
          mortals[0].root.position.set(0.18, anchors.standPrimary.y, -0.36);
          mortals[0].root.rotation.y = 0.28;
        }
        if (mortals[1]) {
          // Hotel Maid (foreground right) reacting in shock
          mortals[1].root.position.set(1.18, anchors.standSecondary.y, -0.34);
          mortals[1].root.rotation.y = -0.24;
        }
      } else if (isHoldHandsRun && secondaryRig) {
        // Scene 16: Visal holds the Hotel Maid's hand and both run away together!
        const runT = Math.min(1, slideProgress);
        const curX = THREE.MathUtils.lerp(-1.15, 1.05, runT);
        const curZ = THREE.MathUtils.lerp(-0.95, 0.12, runT);
        primaryRig.root.position.set(curX - 0.24, anchors.standPrimary.y, curZ);
        primaryRig.root.rotation.y = 0.56;
        secondaryRig.root.position.set(curX + 0.28, anchors.standSecondary.y, curZ - 0.06);
        secondaryRig.root.rotation.y = 0.52;
        isRunning = true;
        isSecRunning = true;
        isWalking = false;
        isSecWalking = false;
        walkSpeedFactor = 1.0;
        secWalkSpeedFactor = 1.0;
        if (tertiaryRig) {
          tertiaryRig.root.position.set(curX - 1.25, 0.18, curZ - 1.15);
          tertiaryRig.root.rotation.y = 0.55;
        }
      } else if (isPrimarySleeping) {
        if (anchors.bedSpot) {
          primaryRig.root.position.set(anchors.bedSpot.x, anchors.bedSpot.y, anchors.bedSpot.z);
          primaryRig.root.rotation.y = anchors.bedSpot.rotY;
        } else {
          primaryRig.root.position.set(0.05, 0.56, -0.95);
          primaryRig.root.rotation.y = 0;
          usePortableBedPrimary = true;
        }
        if (secondaryRig) {
          secondaryRig.root.position.set(
            anchors.standSecondary.x,
            anchors.standSecondary.y,
            anchors.standSecondary.z
          );
          secondaryRig.root.rotation.y = 0.72;
        }
      } else if (isSecondarySleeping && secondaryRig) {
        // Mom / co-star stands beside the bed scolding/waking the sleeper who stays tucked under the 3D blanket!
        if (anchors.bedSpot) {
          secondaryRig.root.position.set(anchors.bedSpot.x, anchors.bedSpot.y, anchors.bedSpot.z);
          secondaryRig.root.rotation.y = anchors.bedSpot.rotY;
        } else {
          secondaryRig.root.position.set(0.05, 0.56, -0.95);
          secondaryRig.root.rotation.y = 0;
          usePortableBedSecondary = true;
        }
        primaryRig.root.position.set(
          anchors.standSecondary.x,
          anchors.standSecondary.y,
          anchors.standSecondary.z
        );
        primaryRig.root.rotation.y = 0.78;
      } else if ((interaction === 'comfort-fallen' || isSecondaryFallen) && secondaryRig) {
        // One actor collapsed/sick on the ground while the other kneels right beside them!
        secondaryRig.root.position.set(0.32, anchors.standPrimary.y, -0.58);
        secondaryRig.root.rotation.y = -0.15;
        primaryRig.root.position.set(-0.42, anchors.standPrimary.y, -0.45);
        primaryRig.root.rotation.y = 1.05;
      } else if (isPrimaryFallen) {
        primaryRig.root.position.set(0.1, anchors.standPrimary.y, -0.55);
        primaryRig.root.rotation.y = -0.1;
        if (secondaryRig) {
          secondaryRig.root.position.set(-0.62, anchors.standPrimary.y, -0.42);
          secondaryRig.root.rotation.y = 1.1;
        }
      } else if (interaction === 'hug' && secondaryRig) {
        const closeIn = THREE.MathUtils.lerp(0.45, 0.24, Math.min(1, slideProgress * 2.2));
        primaryRig.root.position.set(-closeIn, anchors.standPrimary.y, -0.55);
        primaryRig.root.rotation.y = Math.PI / 2 - 0.12;
        secondaryRig.root.position.set(closeIn, anchors.standPrimary.y, -0.55);
        secondaryRig.root.rotation.y = -Math.PI / 2 + 0.12;
      } else if (interaction === 'chase' && secondaryRig) {
        const chaseT = Math.min(1, slideProgress);
        const leadX = THREE.MathUtils.lerp(-1.4, 1.35, chaseT);
        const pursueX = leadX - 0.95;
        secondaryRig.root.position.set(leadX, anchors.standPrimary.y, -0.65);
        secondaryRig.root.rotation.y = Math.PI / 2;
        primaryRig.root.position.set(pursueX, anchors.standPrimary.y, -0.55);
        primaryRig.root.rotation.y = Math.PI / 2;
        isRunning = true;
        isSecRunning = true;
        walkSpeedFactor = 1.0;
        secWalkSpeedFactor = 1.0;
      } else if (
        (interaction === 'battle-clash' ||
          interaction === 'confront' ||
          interaction === 'give-receive') &&
        secondaryRig
      ) {
        const gap = interaction === 'give-receive' ? 0.44 : interaction === 'confront' ? 0.48 : 0.62;
        primaryRig.root.position.set(-gap, anchors.standPrimary.y, -0.58);
        primaryRig.root.rotation.y = Math.PI / 2 - 0.18;
        secondaryRig.root.position.set(gap, anchors.standPrimary.y, -0.58);
        secondaryRig.root.rotation.y = -Math.PI / 2 + 0.18;
      } else if (
        opts.action === 'walk' ||
        opts.action === 'run' ||
        pChoreo?.movement === 'walk-across' ||
        pChoreo?.movement === 'run-across' ||
        pChoreo?.movement === 'walk-in' ||
        shot === 'walk-in'
      ) {
        const isFullWalk =
          opts.action === 'walk' ||
          opts.action === 'run' ||
          pChoreo?.movement === 'walk-across' ||
          pChoreo?.movement === 'run-across';
        const walkDur = isFullWalk ? opts.slideDuration : Math.min(2.4, opts.slideDuration * 0.56);
        const walkT = Math.min(1, opts.slideElapsed / Math.max(0.4, walkDur));
        // Mostly-linear traverse: actor keeps crossing the stage in
        // profile/diagonal for the whole slide instead of easing to a
        // front-facing stop (2026-12-18 live failure).
        const walkEase = isFullWalk
          ? walkT * 0.82 + (1 - Math.pow(1 - walkT, 1.8)) * 0.18
          : 1 - Math.pow(1 - walkT, 1.8);

        const curX = THREE.MathUtils.lerp(anchors.walkStart.x, anchors.walkEnd.x, walkEase);
        const curZ = THREE.MathUtils.lerp(anchors.walkStart.z, anchors.walkEnd.z, walkEase);
        const dx = anchors.walkEnd.x - anchors.walkStart.x;
        const dz = anchors.walkEnd.z - anchors.walkStart.z;
        const travelYaw = Math.atan2(dx, dz);

        primaryRig.root.position.set(curX, anchors.standPrimary.y, curZ);
        if (isFullWalk) {
          // Full walk/run: stay in travel profile, legs swinging, until
          // the slide ends (preview loop wraps to the start).
          isWalking = !isRunning;
          walkSpeedFactor = 1;
          primaryRig.root.rotation.y = travelYaw;
        } else if (walkT < 0.94) {
          isWalking = !isRunning;
          walkSpeedFactor = Math.min(1, (1 - walkT) * 3.8 + 0.5);
          const turnBlend = Math.max(0, (walkT - 0.72) / 0.22);
          primaryRig.root.rotation.y = THREE.MathUtils.lerp(travelYaw, 0.22 * -sideSign, turnBlend);
        } else {
          isWalking = false;
          isRunning = false;
          primaryRig.root.rotation.y = 0.22 * -sideSign;
        }

        if (secondaryRig) {
          if (interaction === 'side-by-side') {
            secondaryRig.root.position.set(curX + 0.68, anchors.standSecondary.y, curZ - 0.08);
            secondaryRig.root.rotation.y = primaryRig.root.rotation.y;
            isSecWalking = isWalking;
            isSecRunning = isRunning;
            secWalkSpeedFactor = walkSpeedFactor;
          } else {
            secondaryRig.root.position.set(
              anchors.standSecondary.x,
              anchors.standSecondary.y,
              anchors.standSecondary.z
            );
            secondaryRig.root.rotation.y = anchors.standSecondary.rotY;
          }
        }
        if (tertiaryRig) {
          tertiaryRig.root.position.set(curX + 1.24, anchors.standSecondary.y, curZ - 0.16);
          tertiaryRig.root.rotation.y = -0.35;
        }
      } else if (opts.action === 'teach' && anchors.boardSpot) {
        primaryRig.root.position.set(anchors.boardSpot.x, anchors.boardSpot.y, anchors.boardSpot.z);
        primaryRig.root.rotation.y = anchors.boardSpot.rotY;
        if (secondaryRig && anchors.seatPrimary) {
          secondaryRig.root.position.set(
            anchors.seatPrimary.x,
            anchors.seatPrimary.y,
            anchors.seatPrimary.z
          );
          secondaryRig.root.rotation.y = Math.PI - 0.25;
          isSecondarySeated = true;
        }
      } else if (opts.action === 'knock' && anchors.doorSpot) {
        primaryRig.root.position.set(anchors.doorSpot.x, anchors.doorSpot.y, anchors.doorSpot.z);
        primaryRig.root.rotation.y = anchors.doorSpot.rotY;
        if (secondaryRig) {
          secondaryRig.root.position.set(
            anchors.standSecondary.x,
            anchors.standSecondary.y,
            anchors.standSecondary.z
          );
          secondaryRig.root.rotation.y = anchors.standSecondary.rotY;
        }
      } else if (shouldSitPrimary && anchors.seatPrimary) {
        const secWantsStand =
          opts.action === 'wake-up' ||
          sChoreo?.posture === 'stand' ||
          secondaryAction === 'cook' ||
          secondaryAction === 'sweep' ||
          secondaryAction === 'angry';
        const seatedPair =
          Boolean(secondaryRig) && !secWantsStand && opts.action === 'sit-talk';
        if (seatedPair && secondaryRig) {
          // Sit-talk pair: side by side on one bench, turned toward each
          // other, gesturing — readable at any paused time.
          const seatZ = anchors.seatPrimary.z;
          primaryRig.root.position.set(-0.58, anchors.seatPrimary.y, seatZ);
          primaryRig.root.rotation.y = 0.72;
          secondaryRig.root.position.set(0.58, anchors.seatPrimary.y, seatZ);
          secondaryRig.root.rotation.y = -0.72;
          isPrimarySeated = true;
          isSecondarySeated = !secondaryRig.isGhost;
          if (opts.transparentBackdrop) {
            this.seatBench.visible = true;
            this.seatBench.scale.set(1, 1, 1);
            this.seatBench.position.set(0, anchors.seatPrimary.y, seatZ - 0.04);
            this.seatBench.rotation.y = 0;
          }
        } else {
          primaryRig.root.position.set(
            anchors.seatPrimary.x,
            anchors.seatPrimary.y,
            anchors.seatPrimary.z
          );
          primaryRig.root.rotation.y = anchors.seatPrimary.rotY;
          isPrimarySeated = true;
          if (opts.transparentBackdrop) {
            this.seatBench.visible = true;
            this.seatBench.scale.set(0.55, 1, 1);
            this.seatBench.position.set(
              anchors.seatPrimary.x,
              anchors.seatPrimary.y,
              anchors.seatPrimary.z - 0.04
            );
            this.seatBench.rotation.y = anchors.seatPrimary.rotY;
          }
          if (secondaryRig) {
            const sec = secWantsStand
              ? anchors.standSecondary
              : anchors.seatSecondary || anchors.standSecondary;
            secondaryRig.root.position.set(sec.x, sec.y, sec.z);
            secondaryRig.root.rotation.y = sec.rotY;
            isSecondarySeated = !secWantsStand && Boolean(sec.seated) && !secondaryRig.isGhost;
          }
        }
      } else if (isThreeActorShot && secondaryRig && tertiaryRig) {
        // Balanced 3-Actor Cinema Dialogue Staging (e.g. Scene 04 & Scene 07: Grandpa + Visal + Maid!)
        primaryRig.root.position.set(-0.78, anchors.standPrimary.y, -0.58);
        primaryRig.root.rotation.y = 0.48;
        secondaryRig.root.position.set(0.12, anchors.standSecondary.y, -0.74);
        secondaryRig.root.rotation.y = -0.18;
        tertiaryRig.root.position.set(0.92, anchors.standSecondary.y, -0.52);
        tertiaryRig.root.rotation.y = -0.52;
      } else {
        primaryRig.root.position.set(
          anchors.standPrimary.x,
          anchors.standPrimary.y,
          anchors.standPrimary.z
        );
        primaryRig.root.rotation.y = anchors.standPrimary.rotY;
        if (pChoreo?.movement === 'approach-partner' && secondaryRig) {
          primaryRig.root.position.x = THREE.MathUtils.lerp(
            anchors.standPrimary.x - 0.35,
            anchors.standPrimary.x + 0.18,
            slideProgress
          );
        } else if (pChoreo?.movement === 'step-back') {
          primaryRig.root.position.z = THREE.MathUtils.lerp(
            anchors.standPrimary.z,
            anchors.standPrimary.z - 0.42,
            slideProgress
          );
        } else if (pChoreo?.movement === 'pace') {
          primaryRig.root.position.x += Math.sin(opts.globalTime * 1.8) * 0.42;
        }
        if (secondaryRig) {
          const secWantsSit =
            sChoreo?.posture === 'sit' ||
            secondaryAction === 'sit-talk' ||
            secondaryAction === 'eat' ||
            secondaryAction === 'play' ||
            secondaryAction === 'study';
          const sec =
            secWantsSit && anchors.seatSecondary ? anchors.seatSecondary : anchors.standSecondary;
          secondaryRig.root.position.set(sec.x, sec.y, sec.z);
          secondaryRig.root.rotation.y = sec.rotY;
          isSecondarySeated = secWantsSit && Boolean(sec.seated) && !secondaryRig.isGhost;
        }
      }

      // 2. Cinema Camera Framing Relative to Real 3D Actor Positions Inside the World!
      const pPos = primaryRig.root.position;
      const pHeadY = (isPraying ? 1.1 : isPrimarySeated ? 1.22 : 1.54) * primaryRig.baseHeightScale;
      const pChestY = (isPraying ? 0.86 : isPrimarySeated ? 0.98 : 1.24) * primaryRig.baseHeightScale;

      primaryRig.shadowMesh.visible = !isPrimarySeated && !isPrimarySleeping && !isPrimaryFallen;
      if (secondaryRig) {
        secondaryRig.shadowMesh.visible = !isSecondarySeated && !isSecondarySleeping && !isSecondaryFallen;
      }

      if (isMirrorHaunt && secondaryRig) {
        // Scenes 12 & 13: Dramatic mirror framing showing antique mirror, floating ghost behind, and terrified Visal + Maid in front!
        this.camera.fov = opts.isPortrait ? 46 : 38;
        const pan = (slideProgress - 0.5) * 0.28;
        this.camera.position.set(
          0.45 + pan,
          1.46,
          (opts.isPortrait ? 3.25 : 2.48) - slideProgress * 0.18
        );
        SCRATCH_LOOK_AT.set(1.02, 1.24, -1.08);
        this.camera.lookAt(SCRATCH_LOOK_AT);
      } else if (isHoldHandsRun && secondaryRig) {
        // Scene 16: Tracking camera following Visal & Hotel Maid holding hands and sprinting away together!
        const midX = (primaryRig.root.position.x + secondaryRig.root.position.x) * 0.5;
        const midZ = (primaryRig.root.position.z + secondaryRig.root.position.z) * 0.5;
        this.camera.fov = opts.isPortrait ? 44 : 36;
        this.camera.position.set(
          midX * 0.72 + 0.35,
          1.34,
          midZ + (opts.isPortrait ? 3.55 : 2.88)
        );
        SCRATCH_LOOK_AT.set(midX, 1.06, midZ - 0.1);
        this.camera.lookAt(SCRATCH_LOOK_AT);
      } else if (isThreeActorShot && secondaryRig && tertiaryRig && !isPrimarySleeping && !isSecondarySleeping) {
        // Scenes 04 & 07: Balanced 3-Character Cinema Group Shot (Grandpa + Visal + Maid clearly framed!)
        const avgX =
          (primaryRig.root.position.x +
            secondaryRig.root.position.x +
            tertiaryRig.root.position.x) /
          3;
        const avgZ =
          (primaryRig.root.position.z +
            secondaryRig.root.position.z +
            tertiaryRig.root.position.z) /
          3;
        this.camera.fov = opts.isPortrait ? 45 : 36;
        const pan = (slideProgress - 0.5) * 0.36;
        const dist = (opts.isPortrait ? 3.9 : 3.05) - slideProgress * 0.18;
        this.camera.position.set(avgX + pan, 1.38, avgZ + dist);
        SCRATCH_LOOK_AT.set(avgX, 1.12, avgZ);
        this.camera.lookAt(SCRATCH_LOOK_AT);
        primaryGazeYaw = 0.24;
      } else if (isPrimarySleeping || isSecondarySleeping) {
        // Dedicated Bedroom Cinema Framing: showcases BOTH sleeper under 3D blanket AND standing Mom/co-star beside bed!
        const bedPos = isPrimarySleeping ? pPos : secondaryRig!.root.position;
        this.camera.fov = opts.isPortrait ? 44 : 36;
        const pan = (slideProgress - 0.5) * 0.32;
        const dist = (opts.isPortrait ? 3.55 : 2.8) - slideProgress * 0.2;
        const camX = bedPos.x + (secondaryRig ? -0.4 : 0.12) + pan;
        this.camera.position.set(camX, bedPos.y + 0.98, bedPos.z + dist);
        SCRATCH_LOOK_AT.set(
          bedPos.x - (secondaryRig ? 0.32 : 0.08),
          bedPos.y + (isSecondarySleeping ? 0.42 : 0.24),
          bedPos.z
        );
        this.camera.lookAt(SCRATCH_LOOK_AT);
      } else if (isPrimaryFallen || isSecondaryFallen) {
        // Dramatic low-angle cinematic framing capturing fallen/sick actor on ground + kneeling rescuer!
        const focusX = secondaryRig
          ? (pPos.x + secondaryRig.root.position.x) * 0.5
          : pPos.x;
        const focusZ = pPos.z;
        this.camera.fov = opts.isPortrait ? 42 : 35;
        const pan = (slideProgress - 0.5) * 0.28;
        this.camera.position.set(focusX + pan, 1.05, focusZ + (opts.isPortrait ? 3.1 : 2.45) - slideProgress * 0.18);
        SCRATCH_LOOK_AT.set(focusX, 0.52, focusZ);
        this.camera.lookAt(SCRATCH_LOOK_AT);
      } else if (shot === 'closeup') {
        this.camera.fov = opts.isPortrait ? 34 : 28;
        const orbit = (slideProgress - 0.5) * 0.24;
        const dist = (opts.isPortrait ? 1.75 : 1.48) - slideProgress * 0.14;
        const camX = pPos.x + sideSign * 0.28 + orbit;
        const camZ = pPos.z + dist;
        this.camera.position.set(camX, pHeadY + 0.04, camZ);
        SCRATCH_LOOK_AT.set(pPos.x, pHeadY - 0.06, pPos.z);
        this.camera.lookAt(SCRATCH_LOOK_AT);
        primaryGazeYaw = -sideSign * 0.12;
      } else if ((shot === 'two-shot' || shot === 'over-shoulder') && secondaryRig) {
        const sPos = secondaryRig.root.position;
        const midX = (pPos.x + sPos.x) * 0.5;
        const midZ = (pPos.z + sPos.z) * 0.5;
        const midY = (pChestY + (isSecondarySeated ? 0.98 : 1.22)) * 0.5;

        if (shot === 'over-shoulder') {
          this.camera.fov = opts.isPortrait ? 38 : 32;
          const dirX = sPos.x - pPos.x;
          const camX = sPos.x + (dirX >= 0 ? 0.52 : -0.52);
          const camZ = Math.max(pPos.z, sPos.z) + (opts.isPortrait ? 2.15 : 1.75) - slideProgress * 0.18;
          this.camera.position.set(camX, pHeadY + 0.08, camZ);
          SCRATCH_LOOK_AT.set(pPos.x, pHeadY - 0.1, pPos.z);
          this.camera.lookAt(SCRATCH_LOOK_AT);
        } else {
          this.camera.fov = opts.isPortrait ? 42 : 34;
          const pan = (slideProgress - 0.5) * 0.42;
          const dist = (opts.isPortrait ? 3.55 : 2.85) - slideProgress * 0.22;
          this.camera.position.set(midX + pan, midY + 0.22, midZ + dist);
          SCRATCH_LOOK_AT.set(midX, midY - 0.04, midZ);
          this.camera.lookAt(SCRATCH_LOOK_AT);
        }
        primaryGazeYaw = sPos.x > pPos.x ? 0.24 : -0.24;
      } else if (opts.action === 'knock' && anchors.doorSpot) {
        this.camera.fov = opts.isPortrait ? 40 : 34;
        this.camera.position.set(pPos.x + 0.95, 1.48, pPos.z + 2.25 - slideProgress * 0.28);
        SCRATCH_LOOK_AT.set(0, 1.32, -2.45);
        this.camera.lookAt(SCRATCH_LOOK_AT);
      } else if (shot === 'wide-stage' || isWalking || isRunning || shot === 'walk-in') {
        this.camera.fov = opts.isPortrait ? 44 : 36;
        const trackX = pPos.x * 0.52 + (slideProgress - 0.5) * 0.55;
        const trackZ = pPos.z + (opts.isPortrait ? 4.25 : 3.45) - slideProgress * 0.35;
        this.camera.position.set(trackX, 1.48, trackZ);
        SCRATCH_LOOK_AT.set(pPos.x * 0.8, pChestY - 0.05, pPos.z - 0.2);
        this.camera.lookAt(SCRATCH_LOOK_AT);
      } else {
        this.camera.fov = opts.isPortrait ? 40 : 33;
        const dollyX = pPos.x + sideSign * 0.55 + (slideProgress - 0.5) * 0.36;
        const dollyZ = pPos.z + (opts.isPortrait ? 2.75 : 2.25) - slideProgress * 0.22;
        this.camera.position.set(dollyX, pHeadY - 0.02, dollyZ);
        SCRATCH_LOOK_AT.set(pPos.x, pChestY + 0.04, pPos.z - 0.15);
        this.camera.lookAt(SCRATCH_LOOK_AT);
        primaryGazeYaw = -sideSign * 0.14;
      }

      primaryRig.root.userData.usePortableBed = usePortableBedPrimary;
      if (secondaryRig) {
        secondaryRig.root.userData.usePortableBed = usePortableBedSecondary;
      }
    } else {
      // ===== TRANSPARENT OVERLAY MODE (only when user uploads their own custom 2D background photo) =====
      this.worldManager.hideAll();
      this.weatherSystem.update('clear', opts.globalTime);
      this.scene.background = null;
      this.scene.fog = null;
      this.renderer.setClearColor(0x000000, 0);

      const headHeight = 1.56 * primaryRig.baseHeightScale;
      primaryRig.shadowMesh.visible = false;
      if (secondaryRig) secondaryRig.shadowMesh.visible = false;

      if (shot === 'closeup') {
        this.camera.fov = opts.isPortrait ? 30 : 25;
        const offsetX = sideSign * (opts.isPortrait ? 0.05 : 0.16);
        primaryRig.root.position.set(offsetX, 0, 0);
        primaryRig.root.rotation.y = -sideSign * 0.24;
        const camZ = (opts.isPortrait ? 1.72 : 1.48) - slideProgress * 0.14;
        this.camera.position.set(offsetX * 0.45, headHeight + 0.02, camZ);
        SCRATCH_LOOK_AT.set(offsetX * 0.6, headHeight - 0.06, 0);
        this.camera.lookAt(SCRATCH_LOOK_AT);
      } else if (secondaryRig && (shot === 'two-shot' || shot === 'over-shoulder')) {
        this.camera.fov = opts.isPortrait ? 38 : 30;
        const spreadX = opts.isPortrait ? 0.42 : 0.62;
        primaryRig.root.position.set(sideSign * spreadX, 0, 0.05);
        primaryRig.root.rotation.y = -sideSign * 0.62;
        secondaryRig.root.position.set(-sideSign * spreadX, 0, -0.05);
        secondaryRig.root.rotation.y = sideSign * 0.68;
        this.camera.position.set((slideProgress - 0.5) * 0.22, 1.38, (opts.isPortrait ? 3.2 : 2.65) - slideProgress * 0.18);
        SCRATCH_LOOK_AT.set(0, 1.24, 0);
        this.camera.lookAt(SCRATCH_LOOK_AT);
      } else {
        this.camera.fov = opts.isPortrait ? 34 : 28;
        const offsetX = sideSign * (opts.isPortrait ? 0.08 : 0.34);
        primaryRig.root.position.set(offsetX, 0, 0);
        primaryRig.root.rotation.y = -sideSign * 0.32;
        const camZ = (opts.isPortrait ? 2.52 : 2.15) - slideProgress * 0.18;
        this.camera.position.set(offsetX * 0.35 + (slideProgress - 0.5) * 0.12, headHeight - 0.12, camZ);
        SCRATCH_LOOK_AT.set(offsetX * 0.55, headHeight - 0.22, 0);
        this.camera.lookAt(SCRATCH_LOOK_AT);
      }
    }

    this.camera.updateProjectionMatrix();

    // Sync cinema lighting to scene color grade & time of day
    const anyGhostVisible =
      primaryRig.isGhost || Boolean(secondaryRig?.isGhost) || Boolean(tertiaryRig?.isGhost);
    this.applyCinemaLighting(opts.colorGrade, anyGhostVisible, stageDir?.timeOfDay);

    // ===== STRICT SPEAKER vs VISIBLE ACTOR LIP-SYNC ROUTING =====
    // Only the actual dialogue speaker performs lip-sync.
    // Audio-only narration (speakerRole === 'narrator') triggers ZERO lip-sync on any visible 3D character!
    const primaryId = resolvedPrimary.appearance?.id || opts.characterId;
    const secondaryId = resolvedSecondary?.appearance?.id || opts.secondaryCharacterId;
    const tertiaryId = resolvedTertiary?.appearance?.id || opts.tertiaryCharacterId;
    let speakerSlot: 'primary' | 'secondary' | 'tertiary' | 'none' = 'primary';
    if (opts.speakerRole === 'narrator') {
      speakerSlot = 'none';
    } else if (opts.speakerCharacterId) {
      if (secondaryRig && opts.speakerCharacterId === secondaryId) {
        speakerSlot = 'secondary';
      } else if (tertiaryRig && opts.speakerCharacterId === tertiaryId) {
        speakerSlot = 'tertiary';
      } else if (opts.speakerCharacterId === primaryId) {
        speakerSlot = 'primary';
      }
    }

    // Animate primary actor with full universal choreography!
    this.animateActor(primaryRig, {
      action: opts.action,
      choreo: pChoreo,
      globalTime: opts.globalTime,
      slideElapsed: opts.slideElapsed,
      slideDuration: opts.slideDuration,
      isSpeaking: speakerSlot === 'primary' ? opts.isSpeaking : false,
      voiceEnergy: speakerSlot === 'primary' ? opts.voiceEnergy : 0,
      isWalking,
      isRunning,
      isSeated: isPrimarySeated,
      usePortableBed: Boolean(primaryRig.root.userData.usePortableBed),
      walkSpeedFactor,
      isListener: speakerSlot !== 'primary',
      gazeYaw: primaryGazeYaw,
      phaseOffset: 0,
    });

    // Animate co-star actor with their OWN full physical action & choreography
    if (secondaryRig) {
      this.animateActor(secondaryRig, {
        action:
          secondaryAction !== 'talk'
            ? secondaryAction
            : isSecondarySeated
            ? 'sit-talk'
            : 'talk',
        choreo: sChoreo,
        globalTime: opts.globalTime,
        slideElapsed: opts.slideElapsed,
        slideDuration: opts.slideDuration,
        isSpeaking: speakerSlot === 'secondary' ? opts.isSpeaking : false,
        voiceEnergy: speakerSlot === 'secondary' ? opts.voiceEnergy : 0,
        isWalking: isSecWalking,
        isRunning: isSecRunning,
        isSeated: isSecondarySeated,
        usePortableBed: Boolean(secondaryRig.root.userData.usePortableBed),
        walkSpeedFactor: secWalkSpeedFactor,
        isListener: speakerSlot !== 'secondary',
        gazeYaw: -primaryGazeYaw,
        phaseOffset: 1.7,
      });

      // Scene 16 hand-holding pose while Visal & Maid run away together
      if (interaction === 'hold-hands-run') {
        primaryRig.rightShoulder.rotation.set(-0.62, 0.24, 0.34);
        primaryRig.rightElbow.rotation.set(-0.35, 0, 0);
        secondaryRig.leftShoulder.rotation.set(-0.62, -0.24, -0.34);
        secondaryRig.leftElbow.rotation.set(-0.35, 0, 0);
      }
    }

    // Animate 3rd visible character (e.g. Scenes 04, 07, 12, 13)
    if (tertiaryRig) {
      this.animateActor(tertiaryRig, {
        action: tertiaryAction !== 'talk' ? tertiaryAction : 'talk',
        choreo: tChoreo,
        globalTime: opts.globalTime,
        slideElapsed: opts.slideElapsed,
        slideDuration: opts.slideDuration,
        isSpeaking: speakerSlot === 'tertiary' ? opts.isSpeaking : false,
        voiceEnergy: speakerSlot === 'tertiary' ? opts.voiceEnergy : 0,
        isWalking: false,
        isRunning: false,
        isSeated: false,
        usePortableBed: false,
        walkSpeedFactor: 0,
        isListener: speakerSlot !== 'tertiary',
        gazeYaw: -0.28,
        phaseOffset: 3.1,
      });
    }

    this.renderer.render(this.scene, this.camera);
    return this.renderer.domElement;
  }

  /**
   * Renders a clean 1:1 3D cartoon character reference portrait straight from the live Three.js rig
   * so every Character Profile has a consistent, identity-locked visual reference card.
   */
  public renderCharacterPortrait(
    archetype: CharacterArchetype,
    appearance?: CharacterAppearance,
    size = 320
  ): string | null {
    if (!this.ensureInitialized(false) || !this.renderer) return null;

    const prevSize = new THREE.Vector2();
    this.renderer.getSize(prevSize);
    const prevAspect = this.camera.aspect;

    try {
      this.primaryRigs.forEach((r) => {
        r.root.visible = false;
      });
      this.secondaryRigs.forEach((r) => {
        r.root.visible = false;
      });
      this.tertiaryRigs.forEach((r) => {
        r.root.visible = false;
      });
      this.worldManager.hideAll();
      this.seatBench.visible = false;
      this.weatherSystem.update('clear', 0);

      const rig = this.getRigFromPool(this.primaryRigs, archetype, appearance);
      rig.root.visible = true;
      rig.root.position.set(0, 0, 0);
      rig.root.rotation.set(0, -0.22, 0);
      rig.shadowMesh.visible = true;

      this.renderer.setSize(size, size, false);
      this.camera.aspect = 1;
      this.camera.fov = 34;

      const isChild = archetype === 'child';
      const isGiant = archetype === 'monster_giant';
      const headH = isChild ? 1.2 : isGiant ? 2.02 : 1.56;

      SCRATCH_BG_COLOR.setHex(rig.isGhost ? 0x0f1221 : 0x161a26);
      this.scene.background = SCRATCH_BG_COLOR;
      this.scene.fog = null;
      this.renderer.setClearColor(SCRATCH_BG_COLOR, 1);

      this.applyCinemaLighting('natural', rig.isGhost, 'morning');

      this.animateActor(rig, {
        action: rig.isGhost ? 'scared' : isGiant ? 'angry' : 'happy',
        choreo: {
          posture: 'stand',
          movement: 'still',
          armGesture: 'natural',
          headGesture: 'look-camera',
          emotion: rig.isGhost ? 'scared' : isGiant ? 'angry' : 'happy',
          prop: 'none',
          vfx: 'none',
        },
        globalTime: 0.4,
        slideElapsed: 0.4,
        slideDuration: 4,
        isSpeaking: false,
        voiceEnergy: 0,
        isWalking: false,
        isRunning: false,
        isSeated: false,
        usePortableBed: false,
        walkSpeedFactor: 0,
        isListener: false,
        gazeYaw: 0.14,
        phaseOffset: 0,
      });

      this.camera.position.set(0.08, headH - 0.05, isGiant ? 3.4 : isChild ? 2.2 : 2.75);
      SCRATCH_LOOK_AT.set(0, headH - 0.42, 0);
      this.camera.lookAt(SCRATCH_LOOK_AT);
      this.camera.updateProjectionMatrix();

      this.renderer.render(this.scene, this.camera);
      return this.renderer.domElement.toDataURL('image/png');
    } catch {
      return null;
    } finally {
      this.renderer.setSize(Math.max(1, prevSize.x), Math.max(1, prevSize.y), false);
      this.camera.aspect = prevAspect;
      this.camera.updateProjectionMatrix();
    }
  }

  public dispose() {
    if (this.isDisposed) return;
    this.isDisposed = true;

    this.worldManager.dispose();
    this.weatherSystem.dispose();

    this.scene.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.geometry?.dispose();
        if (Array.isArray(mesh.material)) {
          mesh.material.forEach((m) => m.dispose());
        } else {
          mesh.material?.dispose();
        }
      }
    });

    this.sharedHeadGeo?.dispose();
    this.sharedTorsoMaleGeo?.dispose();
    this.sharedTorsoFemaleGeo?.dispose();
    this.sharedSkirtGeo?.dispose();
    this.irisTexHuman?.dispose();
    this.irisTexGhost?.dispose();
    this.irisTexMonster?.dispose();
    this.kramaTex?.dispose();
    this.clothTex?.dispose();
    this.khmerSilkTex?.dispose();
    this.hairTex?.dispose();
    this.shadowTex?.dispose();
    this.envRT?.dispose();
    this.pmremGenerator?.dispose();
    this.renderer?.dispose();

    this.primaryRigs.forEach((rig) => rig.dynamicProps.dispose());
    this.secondaryRigs.forEach((rig) => rig.dynamicProps.dispose());
    this.tertiaryRigs.forEach((rig) => rig.dynamicProps.dispose());
    this.primaryRigs.clear();
    this.secondaryRigs.clear();
    this.tertiaryRigs.clear();
    this.renderer = null;
  }
}
