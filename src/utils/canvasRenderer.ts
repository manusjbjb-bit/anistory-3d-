import type {
  CameraMotionType,
  CameraShotType,
  ColorGradeType,
  ProjectSettings,
  SlideItem,
} from '../types/studio';
import type { Character3DRenderer } from './character3DEngine';

export interface RenderFrameParams {
  ctx: CanvasRenderingContext2D;
  width: number;
  height: number;
  slide: SlideItem;
  slideIndex?: number;
  prevSlide: SlideItem | null;
  slideElapsed: number; // seconds inside current slide
  globalTime: number; // total elapsed seconds
  images: Map<string, HTMLImageElement>;
  settings: ProjectSettings;
  character3D?: Character3DRenderer | null;
  isSpeaking?: boolean;
  voiceEnergy?: number;
  /** Paused preview: subtitle fully visible even at slideElapsed=0. */
  paused?: boolean;
}

const TRANSITION_DURATION = 0.72;

// Deterministic dust particle seed pool
const DUST_PARTICLES = Array.from({ length: 42 }, (_, idx) => ({
  x: ((idx * 173 + 31) % 1000) / 1000,
  y: ((idx * 293 + 87) % 1000) / 1000,
  size: 1.0 + ((idx * 47) % 24) / 10,
  speedX: (((idx * 71) % 20) - 10) * 0.0035,
  speedY: -0.008 - ((idx * 37) % 14) * 0.0014,
  phase: (idx * 1.37) % (Math.PI * 2),
}));

function easeOutCubic(t: number): number {
  const clamped = Math.max(0, Math.min(1, t));
  return 1 - Math.pow(1 - clamped, 3);
}

function easeInOutQuad(t: number): number {
  const clamped = Math.max(0, Math.min(1, t));
  return clamped < 0.5
    ? 2 * clamped * clamped
    : 1 - Math.pow(-2 * clamped + 2, 2) / 2;
}

// Segment Khmer text safely by grapheme clusters so coeng/vowels never break mid-character
function segmentGraphemes(text: string): string[] {
  const IntlAny = Intl as unknown as {
    Segmenter?: new (
      locale: string,
      opts: { granularity: 'grapheme' | 'word' }
    ) => { segment: (str: string) => Iterable<{ segment: string }> };
  };
  if (typeof IntlAny.Segmenter === 'function') {
    const seg = new IntlAny.Segmenter('km', { granularity: 'grapheme' });
    return Array.from(seg.segment(text), (s) => s.segment);
  }
  return Array.from(text);
}

// Segment Khmer text by natural word boundaries for clean multi-line wrapping
function segmentWords(text: string): string[] {
  const IntlAny = Intl as unknown as {
    Segmenter?: new (
      locale: string,
      opts: { granularity: 'grapheme' | 'word' }
    ) => { segment: (str: string) => Iterable<{ segment: string }> };
  };
  if (typeof IntlAny.Segmenter === 'function') {
    const seg = new IntlAny.Segmenter('km', { granularity: 'word' });
    return Array.from(seg.segment(text), (s) => s.segment);
  }
  return text.split(/(\s+)/);
}

function wrapKhmerText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const paragraphs = text.split('\n');
  const lines: string[] = [];

  for (const para of paragraphs) {
    if (!para.trim()) {
      lines.push('');
      continue;
    }
    const tokens = segmentWords(para);
    let currentLine = '';

    for (const token of tokens) {
      const candidate = currentLine + token;
      if (ctx.measureText(candidate).width <= maxWidth || !currentLine) {
        currentLine = candidate;
      } else {
        lines.push(currentLine.trimEnd());
        currentLine = token.trimStart();
      }
    }
    if (currentLine) {
      lines.push(currentLine.trimEnd());
    }
  }

  return lines;
}

function drawBackgroundScene(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  slide: SlideItem,
  progress: number,
  globalTime: number,
  images: Map<string, HTMLImageElement>,
  alpha = 1,
  offsetX = 0,
  slideIndex = 0,
  hidePhoto = false
) {
  ctx.save();
  ctx.globalAlpha = alpha;

  const imgKey = slide.customImageUrl || slide.sceneId;
  const img = hidePhoto && !slide.customImageUrl ? undefined : images.get(imgKey);

  const proceduralScenes = new Set([
    'warm-aurora',
    'clean-corporate',
    'starry-sky',
    'storm-night',
    'misty-forest',
    'blood-eclipse',
  ]);

  if (!slide.customImageUrl && proceduralScenes.has(slide.sceneId)) {
    ctx.translate(offsetX, 0);
    if (slide.sceneId === 'warm-aurora') {
      const bg = ctx.createLinearGradient(0, 0, width, height);
      bg.addColorStop(0, '#1e120b');
      bg.addColorStop(0.5, '#3b1f10');
      bg.addColorStop(1, '#140c08');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, width, height);

      // Floating warm golden bokeh orbs
      for (let i = 0; i < 14; i++) {
        const bx = (((i * 0.19 + globalTime * 0.02 * (i % 2 === 0 ? 1 : -1)) % 1) + 1) % 1;
        const by = (((i * 0.27 - globalTime * 0.015) % 1) + 1) % 1;
        const r = Math.min(width, height) * (0.08 + (i % 4) * 0.045);
        const orb = ctx.createRadialGradient(bx * width, by * height, 4, bx * width, by * height, r);
        orb.addColorStop(0, i % 2 === 0 ? 'rgba(251, 191, 36, 0.24)' : 'rgba(251, 146, 60, 0.2)');
        orb.addColorStop(1, 'rgba(251, 191, 36, 0)');
        ctx.fillStyle = orb;
        ctx.fillRect(0, 0, width, height);
      }
    } else if (slide.sceneId === 'clean-corporate') {
      const bg = ctx.createLinearGradient(0, 0, width, height);
      bg.addColorStop(0, '#0b1322');
      bg.addColorStop(0.55, '#0f1d33');
      bg.addColorStop(1, '#09101c');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, width, height);

      // Soft ambient key light from upper-right
      const key = ctx.createRadialGradient(width * 0.8, height * 0.2, 10, width * 0.8, height * 0.2, width * 0.65);
      key.addColorStop(0, 'rgba(56, 189, 248, 0.22)');
      key.addColorStop(0.5, 'rgba(14, 165, 233, 0.08)');
      key.addColorStop(1, 'rgba(11, 19, 34, 0)');
      ctx.fillStyle = key;
      ctx.fillRect(0, 0, width, height);

      // Subtle drifting editorial architectural grid lines
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
      ctx.lineWidth = 1;
      const shift = (globalTime * 16) % 80;
      ctx.beginPath();
      for (let x = -80; x < width + 80; x += 80) {
        ctx.moveTo(x + shift, 0);
        ctx.lineTo(x + shift, height);
      }
      for (let y = 0; y < height; y += 80) {
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
      }
      ctx.stroke();
    } else if (slide.sceneId === 'starry-sky') {
      const bg = ctx.createLinearGradient(0, 0, 0, height);
      bg.addColorStop(0, '#070b1a');
      bg.addColorStop(0.6, '#131b36');
      bg.addColorStop(1, '#090d1a');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, width, height);

      // Soft horizon twilight glow
      const horizon = ctx.createLinearGradient(0, height * 0.65, 0, height);
      horizon.addColorStop(0, 'rgba(99, 102, 241, 0)');
      horizon.addColorStop(1, 'rgba(56, 189, 248, 0.16)');
      ctx.fillStyle = horizon;
      ctx.fillRect(0, height * 0.65, width, height * 0.35);

      // Twinkling peaceful stars
      for (let i = 0; i < 65; i++) {
        const sx = ((i * 223 + 47) % 1000) / 1000 * width;
        const sy = ((i * 157 + 29) % 820) / 1000 * height;
        const tw = 0.25 + 0.65 * (0.5 + 0.5 * Math.sin(globalTime * (1.2 + (i % 4) * 0.5) + i));
        const r = 0.9 + (i % 3) * 0.65;
        ctx.fillStyle = `rgba(226, 232, 240, ${tw})`;
        ctx.beginPath();
        ctx.arc(sx, sy, r, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (slide.sceneId === 'storm-night') {
      const sky = ctx.createLinearGradient(0, 0, 0, height);
      sky.addColorStop(0, '#070b14');
      sky.addColorStop(0.55, '#111a2c');
      sky.addColorStop(1, '#050609');
      ctx.fillStyle = sky;
      ctx.fillRect(0, 0, width, height);

      // Periodic distant lightning flash
      const flash = Math.sin(globalTime * 5.7) * Math.sin(globalTime * 13.3);
      if (flash > 0.88) {
        ctx.fillStyle = `rgba(210, 230, 255, ${(flash - 0.88) * 3.5})`;
        ctx.fillRect(0, 0, width, height);
      }

      // Animated diagonal night rain streaks
      ctx.strokeStyle = 'rgba(186, 210, 240, 0.22)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      for (let i = 0; i < 85; i++) {
        const rx = (((i * 197 + globalTime * 220) % (width + 180)) - 90);
        const ry = (((i * 311 + globalTime * 760) % (height + 120)) - 60);
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx - 10, ry + 34);
      }
      ctx.stroke();
    } else if (slide.sceneId === 'misty-forest') {
      const bg = ctx.createLinearGradient(0, 0, 0, height);
      bg.addColorStop(0, '#0a1320');
      bg.addColorStop(0.5, '#132030');
      bg.addColorStop(1, '#040608');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, width, height);

      const moonX = width * (0.52 + Math.sin(globalTime * 0.15) * 0.03);
      const moonY = height * 0.28;
      const glow = ctx.createRadialGradient(moonX, moonY, 8, moonX, moonY, width * 0.36);
      glow.addColorStop(0, 'rgba(220, 236, 255, 0.55)');
      glow.addColorStop(0.22, 'rgba(148, 184, 224, 0.22)');
      glow.addColorStop(1, 'rgba(10, 18, 30, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, width, height);

      const driftX = (progress - 0.5) * 48;
      ctx.fillStyle = 'rgba(4, 7, 11, 0.88)';
      for (let i = 0; i < 14; i++) {
        const tx = ((i / 13) * width * 1.15 - width * 0.075) + driftX * (0.6 + (i % 3) * 0.3);
        const tw = 16 + (i * 19) % 34;
        ctx.fillRect(tx, 0, tw, height);
      }

      const mist = ctx.createLinearGradient(0, height * 0.58, 0, height);
      mist.addColorStop(0, 'rgba(180, 200, 220, 0)');
      mist.addColorStop(0.6, 'rgba(160, 185, 210, 0.16)');
      mist.addColorStop(1, 'rgba(8, 10, 14, 0.85)');
      ctx.fillStyle = mist;
      ctx.fillRect(0, height * 0.58, width, height * 0.42);
    } else {
      // blood-eclipse
      const bg = ctx.createLinearGradient(0, 0, 0, height);
      bg.addColorStop(0, '#0a0407');
      bg.addColorStop(0.5, '#24080f');
      bg.addColorStop(1, '#050304');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, width, height);

      const mx = width * 0.5;
      const my = height * 0.38;
      const radius = Math.min(width, height) * (0.14 + progress * 0.025);
      const aura = ctx.createRadialGradient(mx, my, radius * 0.6, mx, my, radius * 3.4);
      aura.addColorStop(0, 'rgba(225, 29, 72, 0.55)');
      aura.addColorStop(0.4, 'rgba(136, 19, 55, 0.25)');
      aura.addColorStop(1, 'rgba(10, 4, 7, 0)');
      ctx.fillStyle = aura;
      ctx.fillRect(0, 0, width, height);

      ctx.fillStyle = '#9f1239';
      ctx.beginPath();
      ctx.arc(mx, my, radius, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#090306';
      ctx.beginPath();
      ctx.arc(mx + radius * 0.16, my - radius * 0.06, radius * 0.92, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    return;
  }

  if (!img || slide.sceneId === 'pitch-black') {
    if (hidePhoto && slide.sceneId !== 'pitch-black') {
      // Stylized 3D-looking placeholder while the AI 3D image generates —
      // never the photorealistic bundled photo in ai3d mode.
      let hash = 0;
      for (let i = 0; i < slide.sceneId.length; i++) hash = (hash * 31 + slide.sceneId.charCodeAt(i)) | 0;
      const hue = Math.abs(hash) % 360;
      const bg = ctx.createLinearGradient(offsetX, 0, offsetX + width, height);
      bg.addColorStop(0, `hsl(${hue} 45% 16%)`);
      bg.addColorStop(0.55, `hsl(${(hue + 40) % 360} 50% 24%)`);
      bg.addColorStop(1, `hsl(${(hue + 90) % 360} 45% 12%)`);
      ctx.fillStyle = bg;
      ctx.fillRect(offsetX, 0, width, height);
      for (let i = 0; i < 12; i++) {
        const bx = offsetX + (((i * 0.23 + globalTime * 0.015 * (i % 2 ? -1 : 1)) % 1) + 1) % 1 * width;
        const by = (((i * 0.31 - globalTime * 0.01) % 1) + 1) % 1 * height;
        const r = Math.min(width, height) * (0.06 + (i % 4) * 0.04);
        const orb = ctx.createRadialGradient(bx, by, 2, bx, by, r);
        orb.addColorStop(0, 'rgba(255,220,170,0.20)');
        orb.addColorStop(1, 'rgba(255,220,170,0)');
        ctx.fillStyle = orb;
        ctx.fillRect(offsetX, 0, width, height);
      }
    } else {
      ctx.fillStyle = '#050507';
      ctx.fillRect(offsetX, 0, width, height);
    }
    ctx.restore();
    return;
  }

  const p = easeInOutQuad(progress);
  let scale = 1.08;
  let panX = 0;
  let panY = 0;
  let rot = 0;

  // Action-matched cinematic motion: the camera move follows what the
  // character is doing in this exact scene, and direction alternates per
  // slide so consecutive scenes never move the same way.
  const action = slide.characterAction || 'talk';
  const dir = slideIndex % 2 === 0 ? 1 : -1;
  const moveText = `${slide.production?.cameraMovement || ''} ${slide.production?.cameraAngle || ''}`.toLowerCase();
  let motion: CameraMotionType = slide.cameraMotion;
  if (/orbit|arc|track|follow/.test(moveText)) motion = dir > 0 ? 'pan-right' : 'pan-left';
  else if (/push|dolly in|zoom in|close/.test(moveText)) motion = 'zoom-in';
  else if (/pull|dolly out|zoom out|reveal|wide/.test(moveText)) motion = 'zoom-out';
  else if (action === 'run' || action === 'walk') motion = dir > 0 ? 'pan-right' : 'pan-left';
  else if (action === 'knock' || action === 'scared') motion = 'horror-shake';
  else if (action === 'sleep' || action === 'sad' || action === 'cry') motion = 'drift';
  else if (motion === 'static') motion = dir > 0 ? 'zoom-in' : 'pan-left';

  switch (motion) {
    case 'zoom-in':
      scale = 1.05 + p * 0.2;
      panX = dir * (p - 0.5) * width * 0.03;
      panY = -p * height * 0.02;
      break;
    case 'zoom-out':
      scale = 1.26 - p * 0.2;
      panX = dir * (0.5 - p) * width * 0.03;
      break;
    case 'pan-left':
      scale = 1.18;
      panX = (0.5 - p) * width * 0.11;
      panY = Math.sin(p * Math.PI) * height * 0.015;
      break;
    case 'pan-right':
      scale = 1.18;
      panX = (p - 0.5) * width * 0.11;
      panY = Math.sin(p * Math.PI) * height * 0.015;
      break;
    case 'drift':
      scale = 1.12 + p * 0.05;
      panX = Math.sin(globalTime * 0.5) * width * 0.022;
      panY = Math.cos(globalTime * 0.38) * height * 0.02 + p * height * 0.015;
      break;
    case 'horror-shake': {
      scale = 1.14 + p * 0.1;
      const shakePower = 1 - Math.min(1, progress * 0.6);
      panX = Math.sin(globalTime * 46) * 7.5 * shakePower;
      panY = Math.cos(globalTime * 53) * 5.5 * shakePower;
      rot = Math.sin(globalTime * 31) * 0.008 * shakePower;
      break;
    }
    default:
      scale = 1.06 + p * 0.06;
      break;
  }

  // Living-frame life for AI 3D stills: gentle handheld breathing + action bob
  // so the generated scene feels like animation, not a frozen photo.
  if (slide.customImageUrl) {
    scale *= 1.04;
    panX += Math.sin(globalTime * 0.9 + slideIndex) * width * 0.006;
    panY += Math.cos(globalTime * 0.7 + slideIndex * 1.7) * height * 0.006;
    if (action === 'run' || action === 'walk') {
      panY += Math.abs(Math.sin(globalTime * (action === 'run' ? 7 : 4.5))) * height * 0.012;
      rot += Math.sin(globalTime * (action === 'run' ? 7 : 4.5)) * 0.004;
    }
    if (action === 'talk' || action === 'explain' || action === 'laugh') {
      scale *= 1 + Math.sin(globalTime * 1.6) * 0.004;
    }
  }

  // Cover-fit calculation
  const imgAspect = img.naturalWidth / Math.max(1, img.naturalHeight);
  const canvasAspect = width / Math.max(1, height);
  let drawW = width;
  let drawH = height;

  if (imgAspect > canvasAspect) {
    drawH = height;
    drawW = height * imgAspect;
  } else {
    drawW = width;
    drawH = width / imgAspect;
  }

  ctx.translate(width / 2 + panX + offsetX, height / 2 + panY);
  if (rot !== 0) ctx.rotate(rot);
  ctx.scale(scale, scale);
  ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
  ctx.restore();

  // Slow cinematic light sweep across AI stills (depth/life, not a flat photo)
  if (slide.customImageUrl) {
    ctx.save();
    ctx.globalAlpha = alpha;
    const sweepX = ((progress * 1.4 + slideIndex * 0.23) % 1.4 - 0.2) * width;
    const sweep = ctx.createLinearGradient(sweepX - width * 0.25, 0, sweepX + width * 0.25, height);
    sweep.addColorStop(0, 'rgba(255,240,214,0)');
    sweep.addColorStop(0.5, 'rgba(255,240,214,0.07)');
    sweep.addColorStop(1, 'rgba(255,240,214,0)');
    ctx.fillStyle = sweep;
    ctx.fillRect(offsetX, 0, width, height);
    ctx.restore();
  }
  ctx.save();
  ctx.restore();
}

function drawColorGrade(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  grade: ColorGradeType,
  flickerLight: boolean | undefined,
  globalTime: number
) {
  ctx.save();

  switch (grade) {
    case 'golden-sun':
      ctx.fillStyle = 'rgba(245, 158, 11, 0.12)';
      ctx.fillRect(0, 0, width, height);
      break;
    case 'ocean-calm':
      ctx.fillStyle = 'rgba(14, 116, 144, 0.16)';
      ctx.fillRect(0, 0, width, height);
      break;
    case 'clean-studio':
      ctx.fillStyle = 'rgba(15, 23, 42, 0.18)';
      ctx.fillRect(0, 0, width, height);
      break;
    case 'cold-moon':
      ctx.fillStyle = 'rgba(12, 24, 46, 0.34)';
      ctx.fillRect(0, 0, width, height);
      break;
    case 'warm-hotel':
      ctx.fillStyle = 'rgba(42, 22, 8, 0.32)';
      ctx.fillRect(0, 0, width, height);
      break;
    case 'blood-crimson':
      ctx.fillStyle = 'rgba(88, 10, 22, 0.36)';
      ctx.fillRect(0, 0, width, height);
      break;
    case 'fog-dawn':
      ctx.fillStyle = 'rgba(148, 163, 184, 0.14)';
      ctx.fillRect(0, 0, width, height);
      break;
    case 'pitch-black':
      ctx.fillStyle = 'rgba(0, 0, 0, 0.88)';
      ctx.fillRect(0, 0, width, height);
      break;
    case 'natural':
    default:
      ctx.fillStyle = 'rgba(6, 6, 10, 0.1)';
      ctx.fillRect(0, 0, width, height);
      break;
  }

  // Subtle flickering tungsten/bulb effect
  if (flickerLight) {
    const wave =
      Math.sin(globalTime * 19.3) *
      Math.sin(globalTime * 7.1) *
      Math.cos(globalTime * 31.7);
    if (wave > 0.62) {
      ctx.fillStyle = `rgba(0, 0, 0, ${Math.min(0.45, (wave - 0.6) * 1.1)})`;
      ctx.fillRect(0, 0, width, height);
    }
  }

  // Lighter vignette for bright/general grades, deeper vignette for horror/dark grades
  const isBrightGrade =
    grade === 'natural' ||
    grade === 'golden-sun' ||
    grade === 'ocean-calm' ||
    grade === 'clean-studio' ||
    grade === 'fog-dawn';

  const vignette = ctx.createRadialGradient(
    width / 2,
    height / 2,
    Math.min(width, height) * 0.3,
    width / 2,
    height / 2,
    Math.max(width, height) * 0.8
  );
  vignette.addColorStop(0, 'rgba(0, 0, 0, 0)');
  vignette.addColorStop(0.7, isBrightGrade ? 'rgba(0, 0, 0, 0.14)' : 'rgba(0, 0, 0, 0.32)');
  vignette.addColorStop(1, isBrightGrade ? 'rgba(0, 0, 0, 0.52)' : 'rgba(0, 0, 0, 0.86)');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, width, height);

  ctx.restore();
}

function drawAtmosphere(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  globalTime: number,
  settings: ProjectSettings
) {
  if (settings.dustParticles) {
    ctx.save();
    for (const p of DUST_PARTICLES) {
      const px = ((p.x + globalTime * p.speedX) % 1 + 1) % 1;
      const py = ((p.y + globalTime * p.speedY) % 1 + 1) % 1;
      const twinkle = 0.14 + 0.24 * (0.5 + 0.5 * Math.sin(globalTime * 2.1 + p.phase));
      ctx.fillStyle = `rgba(235, 240, 248, ${twinkle})`;
      ctx.beginPath();
      ctx.arc(px * width, py * height, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  if (settings.filmGrain) {
    ctx.save();
    // Lightweight procedural cinema scratch & grain specks
    const seed = Math.floor(globalTime * 24);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.032)';
    for (let i = 0; i < 65; i++) {
      const gx = ((seed * 97 + i * 313) % 997) / 997;
      const gy = ((seed * 53 + i * 521) % 991) / 991;
      ctx.fillRect(gx * width, gy * height, 1.5, 1.5);
    }
    // Occasional subtle vertical vintage film scratch
    if (seed % 11 === 0) {
      const sx = ((seed * 193) % 100) / 100;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
      ctx.fillRect(sx * width, 0, 1, height);
    }
    ctx.restore();
  }
}

function drawSlideTypography(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  slide: SlideItem,
  slideElapsed: number,
  globalTime: number,
  isPortrait: boolean,
  letterboxHeight: number,
  paused = false
) {
  const enterDur = slide.textAnimation === 'typewriter' ? Math.min(slide.duration * 0.68, 3.6) : 0.95;
  const exitDur = 0.5;
  // Paused at 00:00 the enter animation has progress 0, which used to hide
  // the subtitle entirely even with «អក្សររត់៖ បើក» — show it fully.
  const enterProgress = paused
    ? 1
    : Math.max(0, Math.min(1, slideElapsed / Math.max(0.1, enterDur)));
  const exitRemaining = Math.max(0, slide.duration - slideElapsed);
  const exitAlpha = exitRemaining < exitDur ? exitRemaining / exitDur : 1;

  // Measured contrast scrim positioned to match text placement
  ctx.save();
  if (slide.textPosition === 'bottom') {
    const scrim = ctx.createLinearGradient(0, height * 0.45, 0, height);
    scrim.addColorStop(0, 'rgba(5, 5, 8, 0)');
    scrim.addColorStop(0.45, 'rgba(5, 5, 8, 0.62)');
    scrim.addColorStop(1, 'rgba(5, 5, 8, 0.92)');
    ctx.fillStyle = scrim;
    ctx.fillRect(0, height * 0.45, width, height * 0.55);
  } else if (slide.textPosition === 'top') {
    const scrim = ctx.createLinearGradient(0, 0, 0, height * 0.55);
    scrim.addColorStop(0, 'rgba(5, 5, 8, 0.9)');
    scrim.addColorStop(0.6, 'rgba(5, 5, 8, 0.52)');
    scrim.addColorStop(1, 'rgba(5, 5, 8, 0)');
    ctx.fillStyle = scrim;
    ctx.fillRect(0, 0, width, height * 0.55);
  } else {
    const scrim = ctx.createRadialGradient(
      width / 2,
      height / 2,
      Math.min(width, height) * 0.05,
      width / 2,
      height / 2,
      Math.max(width, height) * 0.62
    );
    scrim.addColorStop(0, 'rgba(5, 5, 8, 0.72)');
    scrim.addColorStop(0.7, 'rgba(5, 5, 8, 0.44)');
    scrim.addColorStop(1, 'rgba(5, 5, 8, 0.15)');
    ctx.fillStyle = scrim;
    ctx.fillRect(0, 0, width, height);
  }
  ctx.restore();

  const baseSize = isPortrait ? width * 0.054 : width * 0.032;
  const mainFontSize = Math.round(baseSize * slide.fontSize * (slide.isTitleCard ? 1.32 : 1));
  const subFontSize = Math.round((isPortrait ? width * 0.036 : width * 0.02));

  const mainFontFamily = slide.isTitleCard
    ? '"Noto Serif Khmer", "Kantumruy Pro", serif'
    : '"Kantumruy Pro", "Noto Serif Khmer", sans-serif';
  const uiFontFamily = '"Kantumruy Pro", sans-serif';

  const horizontalPadding = isPortrait ? width * 0.09 : width * 0.11;
  const maxTextWidth = width - horizontalPadding * 2;

  ctx.save();
  ctx.font = `${slide.isTitleCard ? 700 : 600} ${mainFontSize}px ${mainFontFamily}`;

  // Determine displayed text for typewriter animation (grapheme-safe!)
  let displayMainText = slide.text;
  if (slide.textAnimation === 'typewriter') {
    const graphemes = segmentGraphemes(slide.text);
    const visibleCount = Math.max(1, Math.floor(enterProgress * graphemes.length));
    displayMainText = graphemes.slice(0, visibleCount).join('');
  }

  const wrappedLines = wrapKhmerText(ctx, displayMainText, maxTextWidth);
  const lineHeight = mainFontSize * 1.56;
  const totalMainHeight = wrappedLines.length * lineHeight;

  const hasSubtext = Boolean(slide.subtext?.trim());
  const subSpace = hasSubtext ? subFontSize * 2.1 : 0;
  const totalBlockHeight = totalMainHeight + subSpace;

  const safeTop = letterboxHeight + height * 0.08;
  const safeBottom = height - letterboxHeight - height * 0.08;

  let blockStartY = (height - totalBlockHeight) / 2;
  if (slide.textPosition === 'top') {
    blockStartY = safeTop;
  } else if (slide.textPosition === 'bottom') {
    blockStartY = safeBottom - totalBlockHeight;
  }

  // Compute animation transforms
  const eased = easeOutCubic(enterProgress);
  let translateX = 0;
  let translateY = 0;
  let scale = 1;
  let alpha = exitAlpha;
  let blurPx = 0;
  let glitchOffset = 0;
  let crimsonPulse = 0;

  switch (slide.textAnimation) {
    case 'fade-up':
      translateY = (1 - eased) * 28;
      alpha *= eased;
      break;
    case 'typewriter':
      alpha *= Math.min(1, slideElapsed / 0.25);
      break;
    case 'zoom-cinematic':
      scale = 0.92 + eased * 0.08 + (slideElapsed / Math.max(1, slide.duration)) * 0.055;
      alpha *= eased;
      break;
    case 'glitch-horror': {
      alpha *= Math.min(1, slideElapsed / 0.2);
      const glitchBurst =
        Math.sin(globalTime * 42) > 0.72 || slideElapsed < 0.45 ? 1 : 0;
      glitchOffset = glitchBurst * Math.sin(globalTime * 91) * 6;
      translateX = glitchBurst * Math.cos(globalTime * 67) * 3;
      break;
    }
    case 'slide-left':
      translateX = (1 - eased) * 76;
      alpha *= eased;
      break;
    case 'blur-reveal':
      blurPx = (1 - eased) * 14;
      scale = 1.04 - eased * 0.04;
      alpha *= eased;
      break;
    case 'blood-drop':
      translateY = (1 - eased) * -18;
      alpha *= eased;
      crimsonPulse = 0.5 + 0.5 * Math.sin(globalTime * 3.8);
      break;
  }

  const centerX = width / 2;
  const centerY = blockStartY + totalBlockHeight / 2;

  ctx.translate(centerX + translateX, centerY + translateY);
  ctx.scale(scale, scale);
  ctx.translate(-centerX, -centerY);

  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  if (blurPx > 0.3) {
    ctx.filter = `blur(${blurPx.toFixed(1)}px)`;
  }

  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';

  let cursorY = blockStartY;

  // Draw Main Story Subtitle Text (clean spoken Khmer only, no scene number kicker above)
  ctx.font = `${slide.isTitleCard ? 700 : 600} ${mainFontSize}px ${mainFontFamily}`;

  for (let i = 0; i < wrappedLines.length; i++) {
    const line = wrappedLines[i];
    const ly = cursorY + i * lineHeight;

    // Chromatic horror glitch split layer
    if (slide.textAnimation === 'glitch-horror' && Math.abs(glitchOffset) > 0.5) {
      ctx.save();
      ctx.globalAlpha = alpha * 0.55;
      ctx.fillStyle = '#E11D48';
      ctx.fillText(line, centerX - glitchOffset, ly);
      ctx.fillStyle = '#38BDF8';
      ctx.fillText(line, centerX + glitchOffset * 0.7, ly);
      ctx.restore();
    }

    // Main text glow / drop shadow
    ctx.shadowColor =
      slide.textAnimation === 'blood-drop'
        ? `rgba(225, 29, 72, ${0.45 + crimsonPulse * 0.45})`
        : 'rgba(0, 0, 0, 0.92)';
    ctx.shadowBlur = slide.textAnimation === 'blood-drop' ? 24 : 18;
    ctx.shadowOffsetY = 3;
    ctx.fillStyle = slide.textColor || '#F4F4F5';
    ctx.fillText(line, centerX, ly);
  }

  cursorY += totalMainHeight;

  // Draw Subtext
  if (hasSubtext) {
    const subAlpha = (paused ? 1 : Math.max(0, Math.min(1, (slideElapsed - 0.35) / 0.65))) * alpha;
    ctx.save();
    ctx.globalAlpha = subAlpha;
    ctx.font = `400 ${subFontSize}px ${uiFontFamily}`;
    ctx.fillStyle = '#D4D4D8';
    ctx.shadowColor = 'rgba(0, 0, 0, 0.95)';
    ctx.shadowBlur = 12;
    const subLines = wrapKhmerText(ctx, slide.subtext || '', maxTextWidth * 0.9);
    subLines.forEach((sLine, idx) => {
      ctx.fillText(sLine, centerX, cursorY + subFontSize * 0.4 + idx * subFontSize * 1.45);
    });
    ctx.restore();
  }

  ctx.restore();
}

function resolveAutoCameraShot(slide: SlideItem, slideIndex: number): CameraShotType {
  if (slide.cameraShot) return slide.cameraShot;
  const action = slide.characterAction || 'talk';
  if (action === 'walk') return 'walk-in';
  if (action === 'run') return 'wide-stage';
  if (action === 'knock') return 'medium';
  if (action === 'angry' || action === 'scared' || action === 'surprised' || action === 'sad') {
    return slideIndex % 2 === 0 ? 'closeup' : 'medium';
  }
  if (slide.secondaryArchetype && slide.secondaryArchetype !== 'none') {
    return slideIndex % 2 === 0 ? 'two-shot' : 'over-shoulder';
  }
  const cycle: CameraShotType[] = ['medium', 'wide-stage', 'closeup', 'walk-in', 'medium'];
  return cycle[slideIndex % cycle.length];
}

function draw3DCharacterLayer(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  slide: SlideItem,
  slideIndex: number,
  slideElapsed: number,
  globalTime: number,
  isPortrait: boolean,
  letterboxHeight: number,
  character3D: Character3DRenderer | null | undefined,
  isSpeaking: boolean,
  voiceEnergy: number,
  useFull3DWorld: boolean,
  transparentBackdrop = false
): boolean {
  if (!character3D) return false;
  const shouldShowActor =
    (slide.showCharacter !== undefined ? slide.showCharacter : !slide.isTitleCard) &&
    (slide.characterAction || 'talk') !== 'none';
  const action = slide.characterAction || 'talk';
  if (!useFull3DWorld && !shouldShowActor) return false;

  // Script-text fidelity repair: Gemini enrichment / legacy saves can
  // override the local director (sit -> talk/laugh, basket/umbrella prop
  // lost). The Khmer line itself is the ground truth for these beats.
  const line = slide.text || '';
  const hasSecondary = Boolean(slide.secondaryArchetype && slide.secondaryArchetype !== 'none');
  let effectiveAction = action;
  let effectiveSecondaryAction = slide.secondaryAction;
  let effectiveShot: CameraShotType | undefined = slide.cameraShot;
  const baseDir = slide.stageDirection;
  let effectiveStageDirection = baseDir;
  const patchPrimary = (patch: Record<string, unknown>) => {
    effectiveStageDirection = {
      ...(effectiveStageDirection || ({} as SlideItem['stageDirection'])),
      primary: { ...((effectiveStageDirection as any)?.primary || {}), ...patch },
    } as SlideItem['stageDirection'];
  };
  if (/អង្គុយ/.test(line) && hasSecondary) {
    effectiveAction = 'sit-talk' as typeof action;
    effectiveSecondaryAction = 'sit-talk' as typeof effectiveSecondaryAction;
    effectiveShot = 'two-shot';
    effectiveStageDirection = {
      ...(baseDir || ({} as SlideItem['stageDirection'])),
      interaction: 'face-each-other',
      primary: { ...((baseDir as any)?.primary || {}), posture: 'sit', movement: 'still', armGesture: 'natural', headGesture: 'look-partner' },
      secondary: { ...((baseDir as any)?.secondary || {}), posture: 'sit', movement: 'still', armGesture: 'natural', headGesture: 'look-partner' },
    } as SlideItem['stageDirection'];
  } else if (/រត់/.test(line)) {
    effectiveAction = 'run' as typeof action;
    effectiveShot = 'wide-stage';
    patchPrimary({ posture: 'stand', movement: 'run-across' });
  } else if (/ដើរ/.test(line)) {
    effectiveAction = 'walk' as typeof action;
    effectiveShot = 'wide-stage';
    patchPrimary({ posture: 'stand', movement: 'walk-across' });
  }
  if (/កន្ត្រក/.test(line)) patchPrimary({ prop: 'basket' });
  else if (/ឆ័ត្រ/.test(line)) patchPrimary({ prop: 'umbrella' });
  if (/ភ្លៀង/.test(line)) {
    effectiveStageDirection = {
      ...(effectiveStageDirection || ({} as SlideItem['stageDirection'])),
      weather: 'rain',
    } as SlideItem['stageDirection'];
  }
  const cameraShot = effectiveShot || resolveAutoCameraShot(slide, slideIndex);
  const charCanvas = character3D.renderScene({
    archetype: slide.characterArchetype || 'narrator',
    characterId: slide.characterId,
    appearance: slide.characterAppearance,
    secondaryArchetype: slide.secondaryArchetype,
    secondaryCharacterId: slide.secondaryCharacterId,
    secondaryAppearance: slide.secondaryAppearance,
    tertiaryArchetype: slide.tertiaryArchetype,
    tertiaryCharacterId: slide.tertiaryCharacterId,
    tertiaryAppearance: slide.tertiaryAppearance,
    action: effectiveAction,
    secondaryAction: effectiveSecondaryAction,
    tertiaryAction: slide.tertiaryAction,
    speakerRole: slide.speakerRole,
    speakerCharacterId: slide.speakerCharacterId,
    showNarratorCharacter: slide.showNarratorCharacter,
    stageDirection: effectiveStageDirection,
    cameraShot,
    sceneId: slide.sceneId,
    useFull3DWorld,
    transparentBackdrop,
    hideActors: !shouldShowActor,
    slideIndex,
    slideElapsed,
    slideDuration: slide.duration,
    globalTime,
    isSpeaking,
    voiceEnergy,
    colorGrade: slide.colorGrade,
    isPortrait,
  });

  if (!charCanvas) return false;

  // Smooth fade in & fade out synchronized with slide transitions (immediately crisp when paused)
  const fadeIn =
    !isSpeaking && slideElapsed < 0.08
      ? 1
      : Math.min(1, (useFull3DWorld ? 0.55 : 0.25) + slideElapsed / 0.32);
  const exitRem = Math.max(0, slide.duration - slideElapsed);
  const fadeOut = exitRem < 0.28 ? exitRem / 0.28 : 1;
  const alpha = Math.max(0, Math.min(1, fadeIn * fadeOut));
  if (alpha <= 0.01) return false;

  ctx.save();
  ctx.globalAlpha = alpha;
  if (useFull3DWorld) {
    // Full 3D Cartoon Movie World fills the entire cinema canvas cleanly beneath color grading & subtitles!
    ctx.drawImage(charCanvas, 0, 0, width, height);
  } else {
    // Custom 2D photo overlay mode
    const stageY = letterboxHeight;
    const stageH = height - letterboxHeight * 2;
    ctx.drawImage(charCanvas, 0, stageY, width, stageH);
  }
  ctx.restore();
  return true;
}

export function renderVideoFrame(params: RenderFrameParams) {
  const {
    ctx,
    width,
    height,
    slide,
    slideIndex = 0,
    prevSlide,
    slideElapsed,
    globalTime,
    images,
    settings,
    character3D,
    isSpeaking = false,
    voiceEnergy = 0,
    paused = false,
  } = params;

  const isPortrait = height > width;
  const slideProgress = Math.max(0, Math.min(1, slideElapsed / Math.max(0.1, slide.duration)));
  const letterboxHeight = settings.letterbox && !isPortrait ? Math.round(height * 0.095) : 0;

  ctx.save();
  ctx.fillStyle = '#050507';
  ctx.fillRect(0, 0, width, height);

  const wants3DStudio = settings.show3DCharacters !== false && Boolean(character3D);

  // DEFAULT (2026-12-18, user: «វាចេញតែរូប slide មិនមាន 3D animation»):
  // 'procedural3d' = REAL 3D ANIMATION — rigged actors perform the scene
  // action every frame over the generated scene image as a dimmed backdrop
  // (or the full procedural 3D world while no image exists yet).
  // 'ai3d' = opt-in human-like image slide with camera motion.
  const visualMode = settings.visualMode || 'procedural3d';
  const backdropImg = slide.customImageUrl
    ? images.get(slide.customImageUrl)
    : undefined;
  const hasBackdrop = visualMode === 'procedural3d' && Boolean(backdropImg);
  const useFull3DWorld =
    wants3DStudio &&
    slide.sceneId !== 'pitch-black' &&
    (visualMode === 'procedural3d' || !slide.customImageUrl);

  let renderedFull3D = false;
  if (useFull3DWorld) {
    if (hasBackdrop) {
      // Scene image backdrop, dimmed + slightly blurred so the animated
      // actors pop; slow camera drift keeps it alive behind them.
      ctx.save();
      try {
        ctx.filter = 'blur(2px) brightness(0.72) saturate(1.05)';
      } catch { /* filter unsupported: dim overlay below still applies */ }
      drawBackgroundScene(ctx, width, height, slide, slideProgress, globalTime, images, 1, 0, slideIndex, false);
      ctx.restore();
      ctx.save();
      ctx.fillStyle = 'rgba(5, 8, 16, 0.28)';
      ctx.fillRect(0, 0, width, height);
      // Ground shadow band so actors read as standing IN the scene.
      const ground = ctx.createLinearGradient(0, height * 0.72, 0, height);
      ground.addColorStop(0, 'rgba(0,0,0,0)');
      ground.addColorStop(1, 'rgba(0,0,0,0.42)');
      ctx.fillStyle = ground;
      ctx.fillRect(0, height * 0.72, width, height * 0.28);
      ctx.restore();
    }
    renderedFull3D = draw3DCharacterLayer(
      ctx,
      width,
      height,
      slide,
      slideIndex,
      slideElapsed,
      globalTime,
      isPortrait,
      letterboxHeight,
      character3D,
      isSpeaking,
      voiceEnergy,
      true,
      hasBackdrop
    );
    if (hasBackdrop && !renderedFull3D) {
      // 3D unavailable: backdrop already drawn, don't redraw the slide.
      renderedFull3D = true;
    }
  }

  const wants3D =
    visualMode === 'procedural3d' &&
    wants3DStudio &&
    (slide.showCharacter !== undefined ? slide.showCharacter : !slide.isTitleCard) &&
    (slide.characterAction || 'talk') !== 'none';

  if (!renderedFull3D) {
    const inTransition = prevSlide !== null && slideElapsed < TRANSITION_DURATION;
    const tNorm = inTransition ? slideElapsed / TRANSITION_DURATION : 1;

    if (inTransition && prevSlide) {
      switch (slide.transition) {
        case 'crossfade':
          drawBackgroundScene(ctx, width, height, prevSlide, 1, globalTime, images, 1, 0, Math.max(0, slideIndex - 1), visualMode === 'ai3d');
          drawBackgroundScene(ctx, width, height, slide, slideProgress, globalTime, images, easeInOutQuad(tNorm), 0, slideIndex, visualMode === 'ai3d');
          break;
        case 'dip-black':
          if (tNorm < 0.5) {
            drawBackgroundScene(ctx, width, height, prevSlide, 1, globalTime, images, 1 - tNorm * 2, 0, Math.max(0, slideIndex - 1), visualMode === 'ai3d');
          } else {
            drawBackgroundScene(ctx, width, height, slide, slideProgress, globalTime, images, (tNorm - 0.5) * 2, 0, slideIndex, visualMode === 'ai3d');
          }
          break;
        case 'slide-push': {
          const push = easeOutCubic(tNorm);
          drawBackgroundScene(ctx, width, height, prevSlide, 1, globalTime, images, 1, -push * width, Math.max(0, slideIndex - 1), visualMode === 'ai3d');
          drawBackgroundScene(ctx, width, height, slide, slideProgress, globalTime, images, 1, (1 - push) * width, slideIndex, visualMode === 'ai3d');
          break;
        }
        case 'glitch-flash': {
          drawBackgroundScene(ctx, width, height, slide, slideProgress, globalTime, images, 1, 0, slideIndex, visualMode === 'ai3d');
          if (tNorm < 0.35) {
            ctx.fillStyle =
              Math.floor(tNorm * 24) % 2 === 0
                ? 'rgba(225, 29, 72, 0.35)'
                : 'rgba(255, 255, 255, 0.22)';
            ctx.fillRect(0, 0, width, height);
          }
          break;
        }
      }
    } else {
      drawBackgroundScene(ctx, width, height, slide, slideProgress, globalTime, images, 1, 0, slideIndex, visualMode === 'ai3d');
    }
  }

  // Color grade, flicker light & vignette (blends naturally over both Full-3D Movie World & 2D backgrounds!)
  drawColorGrade(ctx, width, height, slide.colorGrade, slide.flickerLight, globalTime);

  // Floating dust motes & cinema film grain
  drawAtmosphere(ctx, width, height, globalTime, settings);

  // Transparent 3D character overlay fallback (only for user-uploaded custom 2D background photos)
  if (wants3D && !renderedFull3D) {
    draw3DCharacterLayer(
      ctx,
      width,
      height,
      slide,
      slideIndex,
      slideElapsed,
      globalTime,
      isPortrait,
      letterboxHeight,
      character3D,
      isSpeaking,
      voiceEnergy,
      false
    );
  }

  // Slide animated Khmer typography (subtitle toggle in player)
  if (settings.showSubtitles !== false) drawSlideTypography(
    ctx,
    width,
    height,
    slide,
    slideElapsed,
    globalTime,
    isPortrait,
    letterboxHeight,
    paused
  );

  // Render letterbox bars on top of media & vignette
  if (letterboxHeight > 0) {
    ctx.fillStyle = '#030304';
    ctx.fillRect(0, 0, width, letterboxHeight);
    ctx.fillRect(0, height - letterboxHeight, width, letterboxHeight);
  }

  ctx.restore();
}
