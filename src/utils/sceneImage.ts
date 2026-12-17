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
  /** Internal/testing override for the free-tier spacing between starts. */
  spacingMs?: number;
}

/** Thrown when queued/in-flight free-image work is abandoned because the
 * user replaced the project (new Auto Generate). Callers must treat this
 * as a silent cancellation, never as a generation failure. */
export class ImageQueueCancelledError extends Error {
  constructor() {
    super('image queue cancelled: project replaced');
    this.name = 'ImageQueueCancelled';
  }
}

export function isImageQueueCancelled(err: unknown): boolean {
  return (
    err instanceof ImageQueueCancelledError ||
    (err instanceof Error && err.name === 'ImageQueueCancelled')
  );
}

// Shorten the long director prompt for the free provider. Sana follows a
// short subject/action/location prompt far better than the full 1100-char
// director sheet (live check 2026-12-17: the long prompt produced an
// unrelated close-up instead of the rabbit in the forest), so keep the
// locked-character/action/location core and drop the repeated identity
// clause and framing boilerplate.
export function freeImagePrompt(prompt: string): string {
  const cleaned = prompt
    .replace(/Story moment for context only[^"]*"[^"]*"/, '')
    .replace(/\s+/g, ' ')
    .trim();
  const head =
    'Pixar DreamWorks 3D cartoon animation film still, stylized 3D rendered characters, ' +
    'expressive eyes, cinematic lighting, NOT photorealistic, NOT live-action, no text, no watermark. ';
  const markers = ['Locked characters', 'The main character is', 'Exact action', 'No people in frame'];
  let start = -1;
  for (const marker of markers) {
    const idx = cleaned.indexOf(marker);
    if (idx >= 0 && (start < 0 || idx < start)) start = idx;
  }
  let body = start >= 0 ? cleaned.slice(start) : cleaned;
  body = body
    .replace(/LOCKED CHARACTER IDENTITY[\s\S]*?(?=Authentic Cambodian)/, '')
    .replace('Locked characters (same exact people in every scene, never redesign):', 'Characters:')
    .replace('Exact action in this frame:', 'Action:')
    // Drop long parenthetical profile sheets; the subject noun phrase
    // before them already identifies the character for the free model.
    .replace(/\([^)]{20,}\)/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  return (head + body).slice(0, 650);
}

// Free no-key PRIMARY provider: Pollinations image API (CORS-enabled,
// verified 2026-12-17; anonymous tier allows ~1 image / 45s per network,
// so requests run through a sequential queue with 45s spacing and we wait
// out its retry-after instead of giving up). The scene prompt leaves the
// browser to pollinations.ai. Result is converted to a data URL
// (canvas/export safe) and the bottom watermark strip is cropped off.
//
// Queue correctness (fixed 2026-12-17 after live test): every job carries
// the queue epoch it was enqueued in. cancelPendingSceneImages() bumps the
// epoch, rejects all queued jobs and aborts the in-flight request, so
// starting a new story can never leave the old project's queue counting
// (e.g. "5/18") or burning the free quota ahead of the new story.
const MAX_FREE_ATTEMPTS = 8;

function sleepInterruptible(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(new ImageQueueCancelledError());
      return;
    }
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(new ImageQueueCancelledError());
    };
    signal.addEventListener('abort', onAbort, { once: true });
  });
}

async function generateViaPollinations(
  prompt: string,
  aspectRatio: string,
  seed: number,
  signal: AbortSignal,
  onStatus?: (message: string) => void
): Promise<string> {
  const dims =
    aspectRatio === '9:16'
      ? { width: 576, height: 1024 }
      : aspectRatio === '1:1'
        ? { width: 768, height: 768 }
        : { width: 1024, height: 576 };
  const url =
    `https://image.pollinations.ai/prompt/${encodeURIComponent(freeImagePrompt(prompt))}` +
    `?width=${dims.width}&height=${dims.height}&seed=${seed}&model=sana&nologo=true&referrer=khmer3d-studio`;
  let lastError: Error | null = null;
  for (let attempt = 1; attempt <= MAX_FREE_ATTEMPTS; attempt++) {
    if (signal.aborted) throw new ImageQueueCancelledError();
    try {
      const controller = new AbortController();
      const onOuterAbort = () => controller.abort();
      signal.addEventListener('abort', onOuterAbort, { once: true });
      const timeout = setTimeout(() => controller.abort(), 150_000);
      let res: Response;
      try {
        res = await fetch(url, { signal: controller.signal });
      } finally {
        clearTimeout(timeout);
        signal.removeEventListener('abort', onOuterAbort);
      }
      const type = res.headers.get('content-type') || '';
      if (res.ok && type.startsWith('image/')) {
        const blob = await res.blob();
        if (!blob.size) throw new Error('free image provider returned an empty image');
        const base64 = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result).split(',')[1] || '');
          reader.onerror = () => reject(new Error('read failed'));
          reader.readAsDataURL(blob);
        });
        if (!base64) throw new Error('free image provider returned an empty image');
        // compressToDataUrl decodes the image; a broken payload throws
        // here instead of being stored as if it succeeded.
        return await compressToDataUrl(base64, type.split(';')[0], 0.09);
      }
      const body = await res.text().catch(() => '');
      const retryAfterHeader = Number(res.headers.get('retry-after'));
      const retryMatch = body.match(/Retry after (\d+)s/i) || body.match(/wait (\d+) seconds/i);
      const retryAfterSec =
        Number.isFinite(retryAfterHeader) && retryAfterHeader > 0
          ? retryAfterHeader
          : retryMatch
            ? parseInt(retryMatch[1], 10)
            : null;
      if (res.status === 402 || res.status === 429 || res.status === 503 || retryAfterSec !== null) {
        if (attempt >= MAX_FREE_ATTEMPTS) break;
        const waitSec = Math.min(75, Math.max(3, (retryAfterSec ?? 20) + 2));
        onStatus?.(
          `ម៉ាស៊ីនរូបឥតគិតថ្លៃរវល់ (${res.status}) — សាកម្តងទៀតក្នុង ${waitSec} វិនាទី (លើកទី ${attempt}/${MAX_FREE_ATTEMPTS})…`
        );
        await sleepInterruptible(waitSec * 1000, signal);
        continue;
      }
      throw new Error(`free image provider ${res.status}`);
    } catch (err) {
      if (signal.aborted || isImageQueueCancelled(err)) {
        throw new ImageQueueCancelledError();
      }
      lastError = err instanceof Error ? err : new Error(String(err));
      if (/free image provider 4\d\d/.test(lastError.message)) throw lastError;
      if (attempt >= MAX_FREE_ATTEMPTS) break;
      onStatus?.(
        `ភ្ជាប់ម៉ាស៊ីនរូបឥតគិតថ្លៃមិនបាន — សាកម្តងទៀតក្នុង 8 វិនាទី (លើកទី ${attempt}/${MAX_FREE_ATTEMPTS})…`
      );
      await sleepInterruptible(8000, signal);
    }
  }
  throw new Error(
    `ម៉ាស៊ីនរូបឥតគិតថ្លៃរវល់ខ្លាំង (សាក ${MAX_FREE_ATTEMPTS} ដងហើយ${lastError ? `: ${lastError.message}` : ''}) — នឹងសាកម្តងទៀតដោយស្វ័យប្រវត្តិ`
  );
}

// Sequential free-image queue: one request at a time, starts spaced at
// least ~45s apart (anonymous free-tier limit), with a small in-memory
// cache so identical prompts never regenerate.
const FREE_IMAGE_SPACING_MS = 45_000;
let lastFreeImageStartAt = 0;
const freeImageCache = new Map<string, string>();

interface FreeImageJob {
  epoch: number;
  cacheKey: string;
  prompt: string;
  aspectRatio: string;
  seed: number;
  spacingMs: number;
  onStatus?: (message: string) => void;
  resolve: (url: string) => void;
  reject: (err: unknown) => void;
}

let queueEpoch = 0;
const freeImageJobs: FreeImageJob[] = [];
let freeImageProcessing = false;
let currentJobAbort: AbortController | null = null;

/** Abandon every queued and in-flight free-image job (project replaced).
 * The next enqueued job belongs to the new epoch and gets the next slot
 * (still respecting spacing from the last request start). */
export function cancelPendingSceneImages(): void {
  queueEpoch += 1;
  const abandoned = freeImageJobs.splice(0, freeImageJobs.length);
  for (const job of abandoned) job.reject(new ImageQueueCancelledError());
  currentJobAbort?.abort();
}

async function processFreeImageQueue(): Promise<void> {
  if (freeImageProcessing) return;
  freeImageProcessing = true;
  try {
    while (freeImageJobs.length > 0) {
      const job = freeImageJobs.shift()!;
      if (job.epoch !== queueEpoch) {
        job.reject(new ImageQueueCancelledError());
        continue;
      }
      const cached = freeImageCache.get(job.cacheKey);
      if (cached) {
        job.resolve(cached);
        continue;
      }
      const abort = new AbortController();
      currentJobAbort = abort;
      try {
        const waitMs = lastFreeImageStartAt + job.spacingMs - Date.now();
        if (lastFreeImageStartAt > 0 && waitMs > 0) {
          let remaining = Math.ceil(waitMs / 1000);
          while (remaining > 0) {
            if (job.epoch !== queueEpoch || abort.signal.aborted) {
              throw new ImageQueueCancelledError();
            }
            job.onStatus?.(`រូប 3D ឥតគិតថ្លៃ៖ រង់ចាំ ${remaining} វិនាទី…`);
            await sleepInterruptible(Math.min(1000, remaining * 1000), abort.signal);
            remaining -= 1;
          }
        }
        if (job.epoch !== queueEpoch || abort.signal.aborted) {
          throw new ImageQueueCancelledError();
        }
        lastFreeImageStartAt = Date.now();
        const url = await generateViaPollinations(
          job.prompt,
          job.aspectRatio,
          job.seed,
          abort.signal,
          job.onStatus
        );
        if (freeImageCache.size >= 40) {
          const oldestKey = freeImageCache.keys().next().value;
          if (oldestKey) freeImageCache.delete(oldestKey);
        }
        freeImageCache.set(job.cacheKey, url);
        job.resolve(url);
      } catch (err) {
        job.reject(
          abort.signal.aborted || job.epoch !== queueEpoch
            ? new ImageQueueCancelledError()
            : err
        );
      } finally {
        if (currentJobAbort === abort) currentJobAbort = null;
      }
    }
  } finally {
    freeImageProcessing = false;
  }
}

export async function generateSceneImage(
  prompt: string,
  aspectRatio: string,
  options: SceneImageOptions = {}
): Promise<string> {
  const seed = Math.abs(options.seed ?? 42) % 1000000;
  const cacheKey = `${aspectRatio}|${seed}|${prompt}`;
  const cached = freeImageCache.get(cacheKey);
  if (cached) return cached;
  const epoch = queueEpoch;
  return new Promise<string>((resolve, reject) => {
    freeImageJobs.push({
      epoch,
      cacheKey,
      prompt,
      aspectRatio,
      seed,
      spacingMs: options.spacingMs ?? FREE_IMAGE_SPACING_MS,
      onStatus: options.onStatus,
      resolve,
      reject,
    });
    void processFreeImageQueue();
  });
}
