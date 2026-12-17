// Per-scene Pixar-style 3D cartoon animation stills generated FREE with
// no API key (Pollinations image provider). Each slide gets its OWN image
// matching its exact characters, action, background and camera — instead
// of the procedural doll world / repeated bundled background.
import { SCENE_ASSETS } from '../data/storySlides';
import type { CharacterArchetype, ProductionBible, SlideItem } from '../types/studio';

// Bumped 2026-12-17 for the no-Gemini-key switch: slides generated under
// the old Gemini-first flow (or stuck on quota/photorealistic fallbacks)
// regenerate once through the free provider. User uploads never replaced.
const SCENE_IMAGE_PROMPT_VERSION = 'free-no-key-v3';

const ARCHETYPE_PERSON: Record<CharacterArchetype, string> = {
  narrator: 'a Cambodian storyteller in his 40s with short black hair, wearing a dark shirt',
  male_young: 'a young Cambodian man in his mid-20s, short black hair, natural brown skin, wearing a plain dark work shirt and trousers',
  male_old: 'an elderly Cambodian man about 60 years old, graying short hair, weathered face with wrinkles, wearing a faded button-up shirt',
  female_young: 'a young Cambodian woman in her mid-20s, long black hair, natural makeup, wearing a modest everyday blouse',
  female_old: 'an elderly Cambodian grandmother about 68 years old, gray hair in a bun, kind wrinkled face, wearing a traditional blouse and sampot',
  child: 'a Cambodian child about 8 years old, short black hair, wearing a simple t-shirt',
  king: 'a dignified Cambodian king in his 50s wearing golden royal Khmer attire with a Mokot crown',
  queen: 'a graceful Cambodian queen in her 40s wearing golden royal Khmer attire with a Mokot crown and sbey sash',
  monster_giant: 'a giant Yaksha ogre from Khmer folklore, muscular, fierce face with fangs, traditional Khmer ornaments',
  ghost_female: 'a pale ghostly Cambodian woman in her 30s with very long black hair partly covering her face, wearing a long white dress',
};

const ACTION_DIRECTION: Record<string, string> = {
  talk: 'talking naturally mid-sentence, believable expressive face, hands gesturing',
  explain: 'explaining and gesturing naturally toward the other character',
  teach: 'teaching at a chalkboard, holding a pointer, students listening',
  study: 'sitting at a desk reading and writing in a book, focused',
  work: 'working intently at a desk with tools of the job visible',
  drink: 'sitting at a table holding a cup, mid-sip',
  eat: 'eating at a table with Cambodian dishes',
  cook: 'cooking over a stove, steam rising, stirring a pot',
  sleep: 'sleeping under a blanket in bed, peaceful, moonlight through window',
  'wake-up': 'waking up in bed, stretching, morning light',
  sweep: 'sweeping the floor with a broom, dust in sunlight',
  farm: 'working in a green rice field, planting seedlings',
  play: 'playing joyfully, dynamic playful pose',
  walk: 'walking through the scene captured mid-step, clothes and hair in motion',
  run: 'running urgently, dynamic action pose, motion energy',
  knock: 'knocking on a wooden door with one raised hand, tense posture',
  fight: 'in a dramatic fight, dynamic action pose',
  'cast-magic': 'casting magic with glowing light swirling around the hands',
  romance: 'looking at each other tenderly, romantic moment',
  laugh: 'laughing joyfully, head tilted back',
  think: 'deep in thought, worried expression, hand on chin',
  happy: 'smiling happily, bright expression',
  wave: 'waving in greeting',
  sad: 'looking sad and worried, shoulders slumped',
  cry: 'crying, tears on cheeks, emotional',
  surprised: 'looking shocked and surprised, mouth open',
  angry: 'looking angry and stern, pointing finger',
  scared: 'looking terrified, eyes wide with fear, recoiling',
  sampeah: 'performing the Cambodian sampeah greeting, palms joined at the chest, bowing respectfully',
  none: '',
};

// Rotate framing so consecutive slides never look like the same shot.
const FRAMING_CYCLE = [
  'wide establishing shot showing the full environment with the characters inside it',
  'medium two-shot at eye level, characters interacting in the foreground',
  'over-the-shoulder shot toward the main character, background in soft depth',
  'low-angle cinematic shot making the moment feel dramatic',
  'close-up on the main character face and hands, environment blurred behind',
  'high-angle shot looking down into the scene, rich environment detail',
];

export function slideImagePromptKey(
  slide: SlideItem,
  slideIndex: number,
  aspectRatio: string,
  bible: ProductionBible | null
): string {
  const raw = [
    SCENE_IMAGE_PROMPT_VERSION,
    aspectRatio,
    buildSlideImagePrompt(slide, slideIndex, aspectRatio, bible),
  ].join('|');
  let hash = 0;
  for (let i = 0; i < raw.length; i++) {
    hash = (hash * 31 + raw.charCodeAt(i)) | 0;
  }
  return `img_${(hash >>> 0).toString(36)}`;
}

function profileClause(
  slide: SlideItem,
  bible: ProductionBible | null
): string {
  const ids = [slide.characterId, slide.secondaryCharacterId, slide.tertiaryCharacterId].filter(
    Boolean
  ) as string[];
  const profiles = (bible?.characters || []).filter((c) => ids.includes(c.id));
  if (profiles.length === 0) return '';
  return (
    'LOCKED CHARACTER IDENTITY (same exact people in every scene, never redesign): ' +
    profiles
      .map(
        (c) =>
          `${c.name} — ${c.age}, ${c.gender}, ${c.faceDescription}, ${c.hairstyle}, wearing ${c.clothing}, ${c.skinTone}, ${c.bodyProportions}`
      )
      .join('; ') +
    '.'
  );
}

export function buildSlideImagePrompt(
  slide: SlideItem,
  slideIndex: number,
  aspectRatio: string,
  bible: ProductionBible | null
): string {
  const prod = slide.production;
  const scene = SCENE_ASSETS.find((s) => s.id === slide.sceneId);
  const archetype = slide.characterArchetype || 'narrator';
  const action =
    ACTION_DIRECTION[slide.characterAction || 'talk'] || 'acting naturally in the scene';
  const noActor = (slide.characterAction || 'talk') === 'none';
  const framing = FRAMING_CYCLE[Math.abs(slideIndex) % FRAMING_CYCLE.length];

  const parts: string[] = [
    'High-quality cinematic 3D cartoon animation film still, Pixar/DreamWorks feature-film render, stylized 3D characters with expressive eyes, smooth subsurface-scattering skin, detailed hair strands, correct hands with five fingers.',
    `This is scene ${slideIndex + 1} of the story — a UNIQUE moment, different composition, camera angle and background detail from every other scene. Never a generic or repeated image.`,
    `Required shot composition: ${framing}. Production camera note (secondary): ${prod?.cameraAngle || 'cinematic eye-level framing'}. Keep this shot visibly different from adjacent scenes.`,
  ];

  if (prod?.imagePrompt && prod.imagePrompt.trim().length > 40) {
    parts.push(
      prod.imagePrompt
        .replace(/photo-?realistic/gi, '3D cartoon animation')
        .replace(/live-action( photo)?/gi, '3D cartoon animation')
        .trim()
    );
  }

  if (!noActor) {
    const name = slide.characterName ? ` named ${slide.characterName}` : '';
    const secondary =
      slide.secondaryArchetype && slide.secondaryArchetype !== 'none'
        ? ` A second character is present: ${ARCHETYPE_PERSON[slide.secondaryArchetype]}, reacting naturally.`
        : '';
    parts.push(
      `The main character is ${ARCHETYPE_PERSON[archetype]}${name}. Show this exact visible action and body pose: ${action}.${secondary}`
    );
  } else {
    parts.push('No people in frame — an establishing shot of the place only, full of story detail.');
  }

  if (prod?.characterActions) {
    parts.push(`The exact action happening in this frame is: ${prod.characterActions}.`);
  }
  if (prod?.facialExpressions) parts.push(`Facial expressions: ${prod.facialExpressions}.`);
  parts.push(
    `Background / location (must match the story exactly, rich believable detail, foreground-midground-background depth): ${
      prod?.backgroundDescription || prod?.location || scene?.labelKm || slide.sceneId
    }.`
  );
  if (prod?.lighting) parts.push(`Lighting: ${prod.lighting}.`);
  const identity = profileClause(slide, bible);
  if (identity) parts.push(identity);
  parts.push(
    `Story moment for context only, do not render any text: "${slide.text}"`,
    'Authentic Cambodian characters, clothing, architecture and era exactly as the story describes.',
    `Composition for ${aspectRatio} video, main subject clearly visible and in motion, lower third slightly darker and uncluttered for subtitles.`,
    'Absolutely no text, no subtitles, no captions, no watermark, no logo, no live-action photo, no flat 2D illustration, no anime, no primitive doll, no repeated stock background.'
  );
  return parts.join(' ');
}

async function compressToDataUrl(base64: string, mimeType: string, cropBottomRatio = 0): Promise<string> {
  const img = new Image();
  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = () => reject(new Error('image decode failed'));
    img.src = `data:${mimeType};base64,${base64}`;
  });
  const srcH = Math.max(1, Math.round(img.naturalHeight * (1 - cropBottomRatio)));
  const maxW = 1024;
  const scale = Math.min(1, maxW / Math.max(1, img.naturalWidth));
  const w = Math.max(1, Math.round(img.naturalWidth * scale));
  const h = Math.max(1, Math.round(srcH * scale));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return `data:${mimeType};base64,${base64}`;
  ctx.drawImage(img, 0, 0, img.naturalWidth, srcH, 0, 0, w, h);
  return canvas.toDataURL('image/jpeg', 0.72);
}

export interface SceneImageOptions {
  seed?: number;
  onStatus?: (message: string) => void;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// Shorten the long director prompt for the free provider (URL length
// limits): keep the style/scene/action direction, drop the Khmer quote.
function freePrompt(prompt: string): string {
  const cleaned = prompt
    .replace(/Story moment for context only[^"]*"[^"]*"/, '')
    .replace(/\s+/g, ' ')
    .trim();
  const head =
    'Pixar DreamWorks 3D cartoon animation film still, stylized 3D rendered characters, ' +
    'expressive eyes, subsurface scattering skin, cinematic lighting, ' +
    'NOT photorealistic, NOT live-action, NOT a photo, no text, no watermark. ';
  return (head + cleaned).slice(0, 1100);
}

// Free no-key PRIMARY provider: Pollinations image API (CORS-enabled,
// verified 2026-12-17; anonymous tier allows ~1 image / 45s per network,
// so requests run through a sequential queue with 45s spacing and we wait
// out its retry-after instead of giving up). The scene prompt leaves the
// browser to pollinations.ai. Result is converted to a data URL
// (canvas/export safe) and the bottom watermark strip is cropped off.
async function generateViaPollinations(
  prompt: string,
  aspectRatio: string,
  seed: number,
  onStatus?: (message: string) => void
): Promise<string> {
  const dims =
    aspectRatio === '9:16'
      ? { width: 576, height: 1024 }
      : aspectRatio === '1:1'
        ? { width: 768, height: 768 }
        : { width: 1024, height: 576 };
  const url =
    `https://image.pollinations.ai/prompt/${encodeURIComponent(freePrompt(prompt))}` +
    `?width=${dims.width}&height=${dims.height}&seed=${seed}&model=sana&nologo=true&referrer=khmer3d-studio`;
  let lastError: Error | null = null;
  for (let attempt = 0; attempt < 10; attempt++) {
    try {
      const controller = new AbortController();
      const timeout = window.setTimeout(() => controller.abort(), 150_000);
      let res: Response;
      try {
        res = await fetch(url, { signal: controller.signal });
      } finally {
        window.clearTimeout(timeout);
      }
      const type = res.headers.get('content-type') || '';
      if (res.ok && type.startsWith('image/')) {
        const blob = await res.blob();
        const base64 = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result).split(',')[1] || '');
          reader.onerror = () => reject(new Error('read failed'));
          reader.readAsDataURL(blob);
        });
        return await compressToDataUrl(base64, type.split(';')[0], 0.09);
      }
      const body = await res.text().catch(() => '');
      const retryMatch = body.match(/Retry after (\d+)s/i) || body.match(/wait (\d+) seconds/i);
      if (res.status === 402 || res.status === 429 || retryMatch) {
        const waitSec = Math.min(60, Math.max(5, retryMatch ? parseInt(retryMatch[1], 10) + 2 : 20));
        onStatus?.(
          `រូប 3D ឥតគិតថ្លៃ៖ រង់ចាំ ${waitSec} វិនាទី…`
        );
        await sleep(waitSec * 1000);
        continue;
      }
      throw new Error(`free image provider ${res.status}`);
    } catch (err) {
      lastError = err instanceof Error ? err : new Error(String(err));
      if (/free image provider 4\d\d/.test(lastError.message)) throw lastError;
      await sleep(5000);
    }
  }
  throw lastError ?? new Error('បង្កើតរូប 3D Animation មិនបាន សូមសាកម្តងទៀត។');
}

// Sequential free-image queue: one request at a time, starts spaced at
// least ~45s apart (anonymous free-tier limit), with a small in-memory
// cache so identical prompts never regenerate.
const FREE_IMAGE_SPACING_MS = 45_000;
let freeImageQueue: Promise<unknown> = Promise.resolve();
let lastFreeImageStartAt = 0;
const freeImageCache = new Map<string, string>();

export async function generateSceneImage(
  prompt: string,
  aspectRatio: string,
  options: SceneImageOptions = {}
): Promise<string> {
  const seed = Math.abs(options.seed ?? 42) % 1000000;
  const cacheKey = `${aspectRatio}|${seed}|${prompt}`;
  const cached = freeImageCache.get(cacheKey);
  if (cached) return cached;

  const run = async (): Promise<string> => {
    const waitMs = lastFreeImageStartAt + FREE_IMAGE_SPACING_MS - Date.now();
    if (lastFreeImageStartAt > 0 && waitMs > 0) {
      let remaining = Math.ceil(waitMs / 1000);
      while (remaining > 0) {
        options.onStatus?.(`រូប 3D ឥតគិតថ្លៃ៖ រង់ចាំ ${remaining} វិនាទី…`);
        await sleep(Math.min(1000, remaining * 1000));
        remaining -= 1;
      }
    }
    lastFreeImageStartAt = Date.now();
    const url = await generateViaPollinations(prompt, aspectRatio, seed, options.onStatus);
    if (freeImageCache.size >= 40) {
      const oldestKey = freeImageCache.keys().next().value;
      if (oldestKey) freeImageCache.delete(oldestKey);
    }
    freeImageCache.set(cacheKey, url);
    return url;
  };

  const result = freeImageQueue.then(run, run);
  freeImageQueue = result.catch(() => undefined);
  return result;
}
