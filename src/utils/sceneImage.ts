// Per-scene Pixar-style 3D cartoon animation stills generated with the
// user's own Gemini key. Each slide gets its OWN image matching its exact
// characters, action, background and camera — instead of the procedural
// doll world / repeated bundled background.
import { SCENE_ASSETS } from '../data/storySlides';
import type { CharacterArchetype, ProductionBible, SlideItem } from '../types/studio';
import { getStoredGeminiApiKey } from './browserAi';

const IMAGE_MODELS = [
  'gemini-3.1-flash-image',
  'gemini-3.1-flash-lite-image',
  'gemini-2.5-flash-image',
];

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

export function slideImagePromptKey(slide: SlideItem): string {
  const raw = [
    slide.text,
    slide.sceneId,
    slide.characterAction || '',
    slide.production?.imagePrompt || '',
    slide.production?.backgroundDescription || '',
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
    `Framing: ${prod?.cameraAngle || framing}.`,
  ];

  if (prod?.imagePrompt && prod.imagePrompt.trim().length > 40) {
    parts.push(
      prod.imagePrompt
        .replace(/photo-?realistic/gi, '3D cartoon animation')
        .replace(/live-action( photo)?/gi, '3D cartoon animation')
        .trim()
    );
  } else if (!noActor) {
    const name = slide.characterName ? ` named ${slide.characterName}` : '';
    const secondary =
      slide.secondaryArchetype && slide.secondaryArchetype !== 'none'
        ? ` A second character is present: ${ARCHETYPE_PERSON[slide.secondaryArchetype]}, reacting naturally.`
        : '';
    parts.push(
      `Main character: ${ARCHETYPE_PERSON[archetype]}${name}, ${action}.${secondary}`
    );
  } else {
    parts.push('No people in frame — an establishing shot of the place only, full of story detail.');
  }

  if (prod?.characterActions) parts.push(`Exact action happening now: ${prod.characterActions}.`);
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

async function compressToDataUrl(base64: string, mimeType: string): Promise<string> {
  const img = new Image();
  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = () => reject(new Error('image decode failed'));
    img.src = `data:${mimeType};base64,${base64}`;
  });
  const maxW = 1024;
  const scale = Math.min(1, maxW / Math.max(1, img.naturalWidth));
  const w = Math.max(1, Math.round(img.naturalWidth * scale));
  const h = Math.max(1, Math.round(img.naturalHeight * scale));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return `data:${mimeType};base64,${base64}`;
  ctx.drawImage(img, 0, 0, w, h);
  return canvas.toDataURL('image/jpeg', 0.72);
}

export async function generateSceneImage(
  prompt: string,
  aspectRatio: string
): Promise<string> {
  const apiKey = getStoredGeminiApiKey();
  if (!apiKey) {
    throw new Error('API Key មិនទាន់មាន — សូមបញ្ចូល Gemini API Key ក្នុងផ្ទាំង Script។');
  }
  let lastError: Error | null = null;
  for (const model of IMAGE_MODELS) {
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
          body: JSON.stringify({
            contents: [{ role: 'user', parts: [{ text: prompt }] }],
            generationConfig: {
              responseModalities: ['IMAGE'],
              imageConfig: { aspectRatio },
            },
          }),
        }
      );
      const data = (await res.json().catch(() => null)) as Record<string, unknown> | null;
      if (!res.ok) {
        const detail = (data?.error as Record<string, unknown> | undefined)?.message as
          | string
          | undefined;
        if (res.status === 400 || res.status === 401 || res.status === 403) {
          throw new Error(
            `Gemini API Key មិនត្រឹមត្រូវ ឬ Key នេះគ្មានសិទ្ធិបង្កើតរូបភាព (${res.status})។${detail ? ' ' + detail : ''}`
          );
        }
        if (res.status === 429) {
          throw new Error('Quota បង្កើតរូបភាព Gemini ពេញបណ្តោះអាសន្ន សូមរង់ចាំបន្តិចហើយសាកម្តងទៀត។');
        }
        throw new Error(`Gemini image ឆ្លើយកូដ ${res.status}${detail ? ': ' + detail : ''}`);
      }
      const candidates = data?.candidates as
        | Array<{
            content?: {
              parts?: Array<{ inlineData?: { data?: string; mimeType?: string } }>;
            };
          }>
        | undefined;
      const part = (candidates?.[0]?.content?.parts ?? []).find((p) => p.inlineData?.data);
      if (!part?.inlineData?.data) {
        throw new Error('Gemini មិនបានត្រឡប់រូបភាពទេ សូមសាកម្តងទៀត។');
      }
      return await compressToDataUrl(part.inlineData.data, part.inlineData.mimeType || 'image/png');
    } catch (err) {
      lastError = err instanceof Error ? err : new Error(String(err));
      if (/API Key|Quota/.test(lastError.message)) throw lastError;
    }
  }
  throw lastError ?? new Error('បង្កើតរូប 3D Animation មិនបាន សូមសាកម្តងទៀត។');
}
