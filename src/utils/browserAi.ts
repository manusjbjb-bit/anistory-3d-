/**
 * Browser-direct pipeline for the GitHub Pages build.
 *
 * 2026-12-18: the user reversed the no-key choice («ប្រើ key Gemini but
 * អោយវាប្ដូររូប and background តាម script ដូចមនុស្ស»). With a saved Gemini
 * key, Gemini analyzes the script into a locked character bible + per-slide
 * production sheets and generates photorealistic human-like scene images
 * whose image AND background change with every script moment. The key is
 * stored ONLY in this browser's localStorage and sent only to Google's
 * Gemini API. Without a key (or on Gemini failure) the deterministic local
 * Khmer Script Director + free Pollinations images keep the site working.
 * Khmer speech uses the user's public Edge-voice gateway (Piseth/Sreymom).
 */

import {
  dedupeLocations,
  inferSceneIdFromLocationText,
  normalizeSlideSpeakers,
} from './auditFixes';

const KHMER_VOICE_GATEWAY_TTS_URL = 'https://khmer-voice.fastapicloud.dev/tts';

export class BrowserAiError extends Error {
  status: number;
  code: string;
  quotaType?: string;
  retryAfterSeconds?: number;

  constructor(
    message: string,
    options: {
      status?: number;
      code?: string;
      quotaType?: string;
      retryAfterSeconds?: number;
      cause?: unknown;
    } = {}
  ) {
    super(message);
    this.name = 'BrowserAiError';
    this.status = options.status ?? 500;
    this.code = options.code ?? 'BROWSER_AI_ERROR';
    this.quotaType = options.quotaType;
    this.retryAfterSeconds = options.retryAfterSeconds;
    if (options.cause !== undefined) {
      (this as Error & { cause?: unknown }).cause = options.cause;
    }
  }
}


export const GEMINI_API_KEY_STORAGE_KEY = 'khmer3d_gemini_api_key_v1';
export const GEMINI_KEY_CHANGED_EVENT = 'khmer3d-gemini-key-changed';

export function getStoredGeminiApiKey(): string {
  try {
    return localStorage.getItem(GEMINI_API_KEY_STORAGE_KEY)?.trim() || '';
  } catch {
    return '';
  }
}

export function hasGeminiApiKey(): boolean {
  return getStoredGeminiApiKey().length > 0;
}

export function saveGeminiApiKey(apiKey: string): void {
  try {
    const trimmed = apiKey.trim();
    if (trimmed) {
      localStorage.setItem(GEMINI_API_KEY_STORAGE_KEY, trimmed);
    } else {
      localStorage.removeItem(GEMINI_API_KEY_STORAGE_KEY);
    }
  } catch {
    // Storage blocked: the field still works for this session via state.
  }
  try {
    window.dispatchEvent(new Event(GEMINI_KEY_CHANGED_EVENT));
  } catch {
    // Non-browser context (tests): nothing to notify.
  }
}

const GeminiType = {
  OBJECT: 'OBJECT',
  ARRAY: 'ARRAY',
  STRING: 'STRING',
  NUMBER: 'NUMBER',
  INTEGER: 'INTEGER',
  BOOLEAN: 'BOOLEAN',
} as const;

function isGeminiAuthError(err: unknown): boolean {
  return (
    err instanceof BrowserAiError &&
    (err.code === 'GEMINI_KEY_MISSING' || err.code === 'GEMINI_KEY_INVALID')
  );
}

function mapGeminiError(status: number, rawMessage: string): BrowserAiError {
  const raw = rawMessage || '';
  if (
    status === 401 ||
    status === 403 ||
    /API_KEY_INVALID|API key not valid|PERMISSION_DENIED|permission denied/i.test(raw)
  ) {
    return new BrowserAiError(
      'Gemini API Key មិនត្រឹមត្រូវ ឬគ្មានសិទ្ធិប្រើ model នេះទេ។ សូមពិនិត្យ Key នៅក្នុងផ្ទាំង Script។',
      { status: 403, code: 'GEMINI_KEY_INVALID' }
    );
  }
  if (status === 429 || /RESOURCE_EXHAUSTED|quota/i.test(raw)) {
    const isDailyLimit = /PerDay|requests per day|daily/i.test(raw);
    const retryAfterSeconds = isDailyLimit ? 0 : extractRetrySeconds(raw);
    return new BrowserAiError(
      isDailyLimit
        ? 'ដែនកំណត់ Gemini ប្រចាំថ្ងៃរបស់ Key នេះពេញហើយ។'
        : `ដែនកំណត់ Gemini ប្រចាំនាទីពេញបណ្តោះអាសន្ន (រង់ចាំប្រហែល ${retryAfterSeconds} វិនាទី)។`,
      {
        status: 429,
        code: 'GEMINI_QUOTA_EXCEEDED',
        quotaType: isDailyLimit ? 'daily' : 'minute',
        retryAfterSeconds,
      }
    );
  }
  if (status === 503 || /UNAVAILABLE|high demand|overloaded/i.test(raw)) {
    return new BrowserAiError('Gemini កំពុងមានអ្នកប្រើច្រើនបណ្តោះអាសន្ន។', {
      status: 503,
      code: 'GEMINI_UNAVAILABLE',
    });
  }
  if (status === 404 || /not found|not supported/i.test(raw)) {
    return new BrowserAiError('Gemini model នេះមិនមានសម្រាប់ Key នេះទេ។', {
      status: 404,
      code: 'GEMINI_MODEL_UNAVAILABLE',
    });
  }
  return new BrowserAiError('Gemini មិនអាចដំណើរការសំណើនេះបានទេ។', {
    status: status || 500,
    code: 'GEMINI_REQUEST_FAILED',
  });
}

type GeminiPart = { text: string } | { inlineData: { mimeType: string; data: string } };

async function callGeminiStructuredOnce(
  apiKey: string,
  model: string,
  parts: GeminiPart[],
  responseSchema: Record<string, unknown> | null
): Promise<{ text: string }> {
  const controller = new AbortController();
  const timeout = globalThis.setTimeout(() => controller.abort(), 180_000);
  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey,
        },
        body: JSON.stringify({
          contents: [
            {
              role: 'user',
              parts: responseSchema
                ? parts
                : [
                    ...parts,
                    {
                      text: '\n\nIMPORTANT: Return ONLY one valid JSON object matching every field described above. No Markdown fences, no explanatory text.',
                    },
                  ],
            },
          ],
          generationConfig: {
            responseMimeType: 'application/json',
            ...(responseSchema ? { responseSchema } : {}),
          },
        }),
        signal: controller.signal,
      }
    );
    const rawText = await response.text();
    let data: Record<string, unknown> = {};
    try {
      data = JSON.parse(rawText) as Record<string, unknown>;
    } catch {
      // Handled below as an upstream/non-JSON response.
    }
    if (!response.ok) {
      const apiError = data.error as Record<string, unknown> | undefined;
      throw mapGeminiError(response.status, String(apiError?.message || rawText || ''));
    }
    const candidates = Array.isArray(data.candidates) ? data.candidates : [];
    const first = candidates[0] as Record<string, unknown> | undefined;
    const content = first?.content as Record<string, unknown> | undefined;
    const responseParts = Array.isArray(content?.parts) ? content.parts : [];
    const text = responseParts
      .map((part) =>
        part && typeof part === 'object' && typeof (part as Record<string, unknown>).text === 'string'
          ? String((part as Record<string, unknown>).text)
          : ''
      )
      .join('')
      .trim();
    if (!text) {
      const blockReason = String(
        (data.promptFeedback as Record<string, unknown> | undefined)?.blockReason || ''
      );
      throw new BrowserAiError(
        blockReason || String(first?.finishReason || '') === 'SAFETY'
          ? 'Gemini បានបដិសេធមាតិកានេះដោយសារគោលការណ៍សុវត្ថិភាព។'
          : 'Gemini មិនបានបញ្ជូនលទ្ធផលត្រឡប់មកវិញទេ។',
        { status: 502, code: 'GEMINI_EMPTY_RESPONSE' }
      );
    }
    return { text };
  } catch (err) {
    if (err instanceof BrowserAiError) throw err;
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new BrowserAiError('Gemini ចំណាយពេលយូរពេក ហើយសំណើត្រូវបានបញ្ឈប់។', {
        status: 408,
        code: 'GEMINI_TIMEOUT',
        cause: err,
      });
    }
    throw new BrowserAiError('មិនអាចភ្ជាប់ទៅ Gemini បានទេ។ សូមពិនិត្យអ៊ីនធឺណិត។', {
      status: 0,
      code: 'GEMINI_NETWORK_ERROR',
      cause: err,
    });
  } finally {
    globalThis.clearTimeout(timeout);
  }
}

/** Models known to work on the user's key (pre-removal implementation),
 * with flash-lite fallbacks; final attempt drops the schema if a model
 * rejects it, keeping the same prompt. */
async function generateStructuredWithResilience(
  apiKey: string,
  parts: GeminiPart[],
  responseSchema: Record<string, unknown>
): Promise<{ text: string }> {
  const attempts: Array<{
    model: string;
    delayMs: number;
    schema: Record<string, unknown> | null;
  }> = [
    { model: 'gemini-3-flash-preview', delayMs: 0, schema: responseSchema },
    { model: 'gemini-3.1-flash-lite', delayMs: 450, schema: responseSchema },
    { model: 'gemini-3.5-flash-lite', delayMs: 1200, schema: responseSchema },
    { model: 'gemini-3-flash-preview', delayMs: 1800, schema: null },
  ];
  let lastErr: unknown = null;
  for (const step of attempts) {
    if (step.delayMs > 0) {
      await new Promise((resolve) => globalThis.setTimeout(resolve, step.delayMs));
    }
    try {
      return await callGeminiStructuredOnce(apiKey, step.model, parts, step.schema);
    } catch (err) {
      lastErr = err;
      if (isGeminiAuthError(err)) throw err;
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error('Gemini unavailable after retries');
}

function parseGeminiJsonObject(text: string): Record<string, unknown> {
  const cleaned = text
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/, '');
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start < 0 || end <= start) throw new Error('Gemini returned non-JSON output');
  const parsed = JSON.parse(cleaned.slice(start, end + 1)) as unknown;
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('Gemini returned a non-object JSON payload');
  }
  return parsed as Record<string, unknown>;
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function cleanStr(value: unknown, max = 600): string {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}

function cleanStrArray(value: unknown, maxItems = 8, maxLen = 120): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((v) => cleanStr(v, maxLen))
    .filter(Boolean)
    .slice(0, maxItems);
}

function extractRetrySeconds(rawMessage: string): number {
  const retryMatch =
    rawMessage.match(/Please retry in\s+([0-9.]+)s/i) ||
    rawMessage.match(/"retryDelay"\s*:\s*"([0-9.]+)s"/i) ||
    rawMessage.match(/retry after\s+([0-9.]+)s/i);
  if (retryMatch) {
    const parsed = Number(retryMatch[1]);
    if (Number.isFinite(parsed) && parsed > 0) {
      return Math.min(65, Math.ceil(parsed) + 1);
    }
  }
  return 20;
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

// Free Unlimited Khmer Neural Voice Profiles (Microsoft Edge Neural Voices: Piseth & Sreymom)
const KHMER_NEURAL_PROFILES: Record<
  string,
  { voice: string; rate: string; pitch: string }
> = {
  narrator: { voice: 'km-KH-PisethNeural', rate: '-4%', pitch: '-4Hz' },
  male_young: { voice: 'km-KH-PisethNeural', rate: '+4%', pitch: '+8Hz' },
  male_old: { voice: 'km-KH-PisethNeural', rate: '-14%', pitch: '-20Hz' },
  female_young: { voice: 'km-KH-SreymomNeural', rate: '+2%', pitch: '+4Hz' },
  female_old: { voice: 'km-KH-SreymomNeural', rate: '-14%', pitch: '-15Hz' },
  child: { voice: 'km-KH-SreymomNeural', rate: '+6%', pitch: '+22Hz' },
  ghost_female: { voice: 'km-KH-SreymomNeural', rate: '-18%', pitch: '-10Hz' },
  king: { voice: 'km-KH-PisethNeural', rate: '-8%', pitch: '-14Hz' },
  queen: { voice: 'km-KH-SreymomNeural', rate: '-4%', pitch: '+2Hz' },
  monster_giant: { voice: 'km-KH-PisethNeural', rate: '-18%', pitch: '-26Hz' },
};

const KHMER_CHAR_RE = /[\u1780-\u17FF]/;
const SPEAKABLE_CHAR_RE = /[\u1780-\u17FFa-zA-Z0-9]/;

function sanitizeTextForSsml(raw: string): { cleanText: string; isKhmer: boolean } {
  const isKhmer = KHMER_CHAR_RE.test(raw);
  const cleanText = raw
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, ' ')
    .replace(/&/g, isKhmer ? ' និង ' : ' and ')
    .replace(/[<>"'«»]/g, ' ')
    .replace(/[—–]/g, ', ')
    .replace(/\s+/g, ' ')
    .trim();
  return { cleanText, isKhmer };
}

/* ------------------------------------------------------------------ */
/* Deterministic Khmer Script Director (no key, runs in the browser)  */
/* ------------------------------------------------------------------ */

type Actor = { id: string; name: string; archetype: string; subjectEn?: string; aliases?: string[]; pos?: number };

const ARCHETYPE_PROFILE: Record<
  string,
  {
    age: string;
    gender: string;
    faceDescription: string;
    hairstyle: string;
    clothing: string;
    bodyProportions: string;
    costume: string;
  }
> = {
  narrator: {
    age: '40 years old', gender: 'Male',
    faceDescription: 'warm expressive 3D cartoon face, kind brown eyes, soft rounded cheeks',
    hairstyle: 'short neat black hair',
    clothing: 'plain dark shirt and trousers',
    bodyProportions: 'balanced stylized 3D animated feature-film proportions',
    costume: 'modern',
  },
  male_young: {
    age: '25 years old', gender: 'Male',
    faceDescription: 'handsome young Cambodian 3D cartoon face, expressive brown eyes, clean brows, friendly smile',
    hairstyle: 'short black hair with a natural side sweep',
    clothing: 'plain work shirt and dark trousers',
    bodyProportions: 'slim athletic stylized 3D animated proportions',
    costume: 'modern',
  },
  male_old: {
    age: '62 years old', gender: 'Male',
    faceDescription: 'elderly Cambodian 3D cartoon face, kind wrinkled cheeks, gentle wise eyes, grey moustache',
    hairstyle: 'short greying hair swept back',
    clothing: 'faded button-up shirt and dark trousers',
    bodyProportions: 'slightly stooped elderly stylized 3D animated proportions',
    costume: 'modern',
  },
  female_young: {
    age: '24 years old', gender: 'Female',
    faceDescription: 'beautiful young Cambodian 3D cartoon face, large expressive brown eyes, soft smile, natural makeup',
    hairstyle: 'long straight black hair',
    clothing: 'modest everyday blouse and long skirt',
    bodyProportions: 'graceful stylized 3D animated feature-film proportions',
    costume: 'modern',
  },
  female_old: {
    age: '68 years old', gender: 'Female',
    faceDescription: 'elderly Cambodian grandmother 3D cartoon face, kind wrinkled smile, warm eyes',
    hairstyle: 'grey hair tied in a neat bun',
    clothing: 'traditional Khmer blouse and sampot skirt',
    bodyProportions: 'small gentle elderly stylized 3D animated proportions',
    costume: 'khmer-traditional',
  },
  child: {
    age: '9 years old', gender: 'Child',
    faceDescription: 'cute Cambodian child 3D cartoon face, big round expressive eyes, chubby cheeks',
    hairstyle: 'short fluffy black hair',
    clothing: 'simple colourful t-shirt and shorts',
    bodyProportions: 'small child stylized 3D animated proportions with a larger head',
    costume: 'modern',
  },
  king: {
    age: '52 years old', gender: 'Male',
    faceDescription: 'dignified Cambodian king 3D cartoon face, noble expression, strong brows',
    hairstyle: 'black hair under a golden Mokot crown',
    clothing: 'golden royal Khmer attire with ornate sash',
    bodyProportions: 'tall regal stylized 3D animated proportions',
    costume: 'royal-khmer',
  },
  queen: {
    age: '42 years old', gender: 'Female',
    faceDescription: 'graceful Cambodian queen 3D cartoon face, elegant eyes, gentle noble smile',
    hairstyle: 'black hair in a royal bun under a golden Mokot crown',
    clothing: 'golden royal Khmer attire with sbey sash',
    bodyProportions: 'graceful regal stylized 3D animated proportions',
    costume: 'royal-khmer',
  },
  monster_giant: {
    age: 'ancient', gender: 'Male',
    faceDescription: 'giant Yaksha ogre 3D cartoon face, fierce eyes, curved fangs, ornate Khmer headdress',
    hairstyle: 'wild dark hair under a traditional Khmer crown',
    clothing: 'traditional Khmer warrior ornaments and patterned sampot',
    bodyProportions: 'huge muscular giant stylized 3D animated proportions',
    costume: 'hero-adventure',
  },
  ghost_female: {
    age: '30 years old', gender: 'Female',
    faceDescription: 'pale ghostly Cambodian woman 3D cartoon face, sorrowful glowing eyes, very long black hair partly covering her face',
    hairstyle: 'very long loose black hair',
    clothing: 'long flowing white dress',
    bodyProportions: 'slender floating stylized 3D animated proportions',
    costume: 'horror-ghost',
  },
};

const CLOTHING_COLORS = ['teal', 'rust-red', 'mustard yellow', 'deep blue', 'forest green', 'warm brown', 'plum purple', 'olive'];

const SCENE_LOCATION_EN: Record<string, { location: string; background: string; lighting: string }> = {
  'khmer-village': { location: 'a Cambodian village', background: 'wooden stilt houses, palm trees, dirt path, rice fields in the distance, warm village detail', lighting: 'warm golden morning sunlight' },
  'angkor-temple': { location: 'Angkor temple in Cambodia', background: 'ancient carved sandstone towers, stone causeway, jungle trees, morning mist', lighting: 'golden sunrise light through mist' },
  'royal-palace': { location: 'a Khmer royal palace hall', background: 'ornate golden pillars, royal throne, patterned carpets, tall carved doors', lighting: 'rich warm palace light' },
  'magic-forest': { location: 'an enchanted magic forest', background: 'glowing mushrooms, fireflies, twisted ancient trees, sparkling mist', lighting: 'magical teal and golden glow' },
  'action-arena': { location: 'an outdoor battle arena', background: 'dusty open ground, banners, dramatic sky, scattered rocks', lighting: 'dramatic late-afternoon light' },
  'temple-pagoda': { location: 'a Cambodian pagoda', background: 'ornate temple roof, golden decorations, incense smoke, stone steps', lighting: 'soft warm temple light' },
  'river-pond': { location: 'a Cambodian riverbank', background: 'calm river, wooden boat, reeds, palm trees, reflections on water', lighting: 'soft golden-hour light on water' },
  'mountain-forest': { location: 'a green mountain forest', background: 'tall trees, waterfall mist, rocks, shafts of sunlight through leaves', lighting: 'dappled forest sunlight' },
  bedroom: { location: 'a cozy bedroom', background: 'bed with blanket, wooden wardrobe, window with curtains, bedside lamp', lighting: 'soft warm evening light' },
  'kitchen-dining': { location: 'a Cambodian home kitchen', background: 'cooking stove with steaming pots, wooden table with dishes, hanging herbs, window light', lighting: 'warm kitchen light with steam' },
  'market-street': { location: 'a lively Cambodian market street', background: 'colourful market stalls, vegetables and fruit, umbrellas, shoppers in soft background', lighting: 'bright cheerful daylight' },
  'home-living': { location: 'a Cambodian family living room', background: 'sofa, family photos on wall, wooden floor, window with daylight', lighting: 'bright natural window light' },
  'office-work': { location: 'a modern office', background: 'desk with laptop and papers, office chairs, large windows, city view', lighting: 'clean bright office light' },
  'city-street': { location: 'a Cambodian city street', background: 'shop houses, motorbikes, street signs without readable text, trees along the road', lighting: 'bright daytime city light' },
  'park-garden': { location: 'a green public park', background: 'flower beds, big shade trees, walking path, benches, butterflies', lighting: 'fresh morning sunlight' },
  'hospital-room': { location: 'a hospital room', background: 'hospital bed, medical monitor, white walls, window with soft light', lighting: 'clean soft clinical light' },
  'cozy-cafe': { location: 'a cozy small cafe', background: 'wooden cafe tables, coffee cups, warm hanging lamps, window onto the street', lighting: 'warm cozy cafe light' },
  'classroom-library': { location: 'a school classroom', background: 'chalkboard, student desks, bookshelves, posters without readable text, big windows', lighting: 'bright cheerful classroom daylight' },
  'ocean-sunset': { location: 'a beach at sunset', background: 'ocean waves, sandy shore, palm silhouettes, orange sunset sky', lighting: 'warm orange sunset glow' },
  'modern-city': { location: 'a modern city at dusk', background: 'tall buildings with lit windows, city lights, wide avenue', lighting: 'blue-hour city light' },
  'sunrise-countryside': { location: 'Cambodian countryside at sunrise', background: 'green rice fields, palm trees, small wooden house, pink-orange sky', lighting: 'soft pink-golden sunrise' },
  'old-hotel': { location: 'an old provincial Cambodian hotel', background: 'aged wooden hotel building, dim corridor, vintage furniture, peeling paint detail', lighting: 'dim moody evening light' },
  'lobby-midnight': { location: 'an old hotel lobby at midnight', background: 'reception desk, grandfather clock, dim lamps, long dark corridor', lighting: 'cold moonlight mixed with dim lamp light' },
  'door-room-7': { location: 'a dark hotel corridor in front of a wooden door', background: 'old wooden door, dim corridor walls, single flickering lamp, deep shadows', lighting: 'cold flickering corridor light' },
  'empty-room': { location: 'an empty dim hotel room', background: 'single bed, bare walls, curtained window, dust in light shafts', lighting: 'pale cold window light' },
  'mirror-ghost': { location: 'a dark room with a large old mirror', background: 'tall antique mirror, dim furniture, moonlight through curtains, mist', lighting: 'cold moonlight and mirror glow' },
  'mirror-morning': { location: 'a hotel room in the morning', background: 'large mirror, bed, morning light through curtains', lighting: 'pale morning light' },
  'storm-night': { location: 'outside at night during a storm', background: 'rain, dark clouds, lightning-lit trees, wet ground reflections', lighting: 'dark storm light with lightning flashes' },
  'misty-forest': { location: 'a misty dark forest', background: 'fog between tall trees, pale moon, wet leaves', lighting: 'cold misty moonlight' },
  'blood-eclipse': { location: 'under a blood-red eclipse sky', background: 'red moon, dark silhouetted trees, ominous clouds', lighting: 'deep red eclipse light' },
  'minimal-studio': { location: 'a clean minimal studio', background: 'soft gradient backdrop, gentle floor shadow', lighting: 'clean studio light' },
};

const ACTION_EN: Record<string, string> = {
  talk: 'talking naturally mid-sentence with expressive hands',
  explain: 'explaining and gesturing toward the other character',
  teach: 'teaching at a chalkboard holding a pointer',
  study: 'sitting at a desk reading and writing in a book',
  work: 'working intently with the tools of the job visible',
  drink: 'sitting at a table holding a cup mid-sip',
  'sit-talk': 'sitting and talking warmly',
  walk: 'walking through the scene captured mid-step, clothes and hair in motion',
  run: 'running urgently in a dynamic action pose',
  sampeah: 'performing the Cambodian sampeah greeting, palms joined at the chest, bowing respectfully',
  knock: 'knocking on a wooden door with one raised hand, tense posture',
  think: 'deep in thought with a worried expression, hand on chin',
  happy: 'smiling happily with a bright expression',
  wave: 'waving in greeting',
  sad: 'looking sad and worried, shoulders slumped',
  surprised: 'looking shocked and surprised, mouth open',
  angry: 'looking angry and stern, pointing a finger',
  scared: 'looking terrified, eyes wide with fear, recoiling',
  fight: 'in a dramatic fight, dynamic action pose',
  'cast-magic': 'casting magic with glowing light swirling around the hands',
  romance: 'looking at each other tenderly in a romantic moment',
  laugh: 'laughing joyfully, head tilted back',
  sleep: 'sleeping peacefully under a blanket in bed',
  'wake-up': 'waking up in bed and stretching in morning light',
  eat: 'eating at a table with Cambodian dishes',
  cook: 'cooking over a stove, steam rising, stirring a pot',
  sweep: 'sweeping the floor with a broom, dust in sunlight',
  farm: 'working in a green rice field planting seedlings',
  play: 'playing joyfully in a dynamic playful pose',
  cry: 'crying with tears on the cheeks, emotional',
  pray: 'praying respectfully with palms joined',
  carry: 'carrying an item carefully with both hands',
  none: 'standing naturally in the scene',
};

const FRAMING_CYCLE = [
  'wide establishing shot showing the full environment with the characters inside it',
  'medium two-shot at eye level, characters interacting in the foreground',
  'over-the-shoulder shot toward the main character, background in soft depth',
  'low-angle cinematic shot making the moment feel dramatic',
  'close-up on the main character face and hands, environment blurred behind',
  'high-angle shot looking down into the scene, rich environment detail',
];

function hashText(text: string): number {
  let hash = 0;
  for (let i = 0; i < text.length; i++) hash = (hash * 31 + text.charCodeAt(i)) | 0;
  return Math.abs(hash);
}

function splitScriptLines(script: string): string[] {
  let lines = script
    .split(/\n+/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);
  if (lines.length <= 2 && script.trim().length > 220) {
    const sentences = script
      .replace(/\s+/g, ' ')
      .split(/(?<=[។!?…])\s+/)
      .map((s) => s.trim())
      .filter((s) => s.length > 0);
    if (sentences.length > lines.length) lines = sentences;
  }
  const expanded: string[] = [];
  for (const line of lines) {
    if (line.length > 260) {
      const parts = line.split(/(?<=[។!?…])\s+/).filter((s) => s.trim().length > 0);
      if (parts.length > 1) {
        expanded.push(...parts.map((s) => s.trim()));
        continue;
      }
    }
    expanded.push(line);
  }
  const MAX = 28;
  if (expanded.length <= MAX) return expanded;
  const merged: string[] = [];
  const groupSize = Math.ceil(expanded.length / MAX);
  for (let i = 0; i < expanded.length; i += groupSize) {
    merged.push(expanded.slice(i, i + groupSize).join(' '));
  }
  return merged.slice(0, MAX);
}

function profileForActor(actor: Actor, genre: string): Record<string, unknown> {
  const base = ARCHETYPE_PROFILE[actor.archetype] || ARCHETYPE_PROFILE.narrator;
  const color = CLOTHING_COLORS[hashText(actor.id + actor.name) % CLOTHING_COLORS.length];
  const clothing = actor.subjectEn
    ? 'natural fur / feathers, no clothing'
    : base.clothing.replace('plain', `plain ${color}`).replace('modest everyday', `modest ${color}`);
  const isOldAnimal = Boolean(actor.subjectEn && actor.subjectEn.startsWith('old '));
  const face = actor.subjectEn
    ? isOldAnimal
      ? `kind elderly 3D cartoon ${actor.subjectEn} face with wise gentle eyes and wrinkles`
      : `cute expressive 3D cartoon ${actor.subjectEn} face with big shiny eyes`
    : base.faceDescription;
  const hair = actor.subjectEn ? 'soft detailed fur' : base.hairstyle;
  return {
    id: actor.id,
    name: actor.name,
    archetype: actor.archetype,
    age: base.age,
    gender: base.gender,
    faceDescription: face,
    hairstyle: hair,
    clothing,
    bodyProportions: actor.subjectEn
      ? isOldAnimal
        ? `sturdy elderly stylized 3D animated ${actor.subjectEn} proportions`
        : `small cute stylized 3D animated ${actor.subjectEn} proportions`
      : base.bodyProportions,
    skinTone: 'warm natural Southeast Asian skin tone',
    personality: 'expressive, grounded, emotionally clear',
    referencePrompt:
      `High-quality Pixar/DreamWorks 3D cartoon character reference of ${actor.subjectEn || 'a Cambodian character'}: ` +
      `${face}, ${hair}, wearing ${clothing}, ${base.bodyProportions}, plain background, no text.`,
    costume:
      genre === 'khmer-folktale' && (actor.archetype === 'male_young' || actor.archetype === 'female_young')
        ? 'khmer-traditional'
        : base.costume,
    primaryColor: '#2563EB',
    accentColor: '#F59E0B',
    hairColor: '#18181B',
  };
}

/** Deterministic genre detection. Daily-life activities (market,
 * grandmother, school run, rain, home) are «general» unless strong
 * folktale/horror markers are present — Gemini previously labelled the
 * Dara daily-life script khmer-folktale (2026-12-18 retest). */
export function detectStoryGenre(script: string, requestedGenre = 'auto'): string {
  if (requestedGenre && requestedGenre !== 'auto') return requestedGenre;
  const text = script || '';
  const folktale = /ព្រះមហាក្សត្រ|ព្រះរាជ|ព្រះរាជបុត្រ|ប្រាសាទ|អង្គរ|យក្ស|រឿងព្រេង|ទេវកថា|នាងសក់ក្រអូប/.test(text);
  const horror = /ខ្មោច|វិញ្ញាណ|បន្ទប់លេខ|អាថ៌កំបាំង|រន្ធត់/.test(text);
  const daily = /ផ្សារ|ជីដូន|ផ្ទះឈើ|កន្ត្រក|ឆ័ត្រ|ភ្លៀង|ទៅសាលា|ដើរទៅ|ញញឹម|អ្នកលក់|បន្លែ|ផ្ទះ|ភូមិ|គ្រួសារ|ម្តាយ|ម្ដាយ|ឪពុក/.test(text);
  if (horror && !daily) return 'horror';
  if (folktale) return 'khmer-folktale';
  if (daily) return 'general';
  if (horror) return 'horror';
  if (/មេរៀន|លោកគ្រូ|អ្នកគ្រូ|សិស្ស|រៀនអក្សរ|គន្លឹះ|បង្រៀន/.test(text)) return 'education';
  if (/វេទមន្ត|នាគ|ទេវតា/.test(text)) return 'fantasy';
  if (/ស្នេហា|ស្រឡាញ់|គូស្នេហ៍/.test(text)) return 'romance';
  if (/ប្រយុទ្ធ|ដាវ|សង្គ្រាម/.test(text)) return 'action';
  return 'general';
}

function buildLocalScriptAnalysis(
  script: string,
  requestedGenre: string,
  lockedChars: Array<Record<string, unknown>>
) {
  const rawLines = splitScriptLines(script);
  const fullText = rawLines.join('\n');

  const detectedGenre = detectStoryGenre(fullText, requestedGenre);

  const isHorror = detectedGenre === 'horror';
  const recommendedAmbientMood = isHorror
    ? 'horror-drone'
    : detectedGenre === 'education'
      ? 'clean-focus'
      : 'warm-calm';

  const lockedById = new Map<string, Record<string, unknown>>();
  for (const lc of lockedChars) {
    if (typeof lc.id === 'string') lockedById.set(lc.id.trim(), lc);
  }

  const namedActors = new Map<string, Actor>();
  const nameRe = /ឈ្មោះ\s*([ក-៿A-Za-z]{2,20})/g;
  let nameMatch: RegExpExecArray | null;
  while ((nameMatch = nameRe.exec(fullText)) !== null) {
    const name = nameMatch[1].trim();
    if (!name || namedActors.has(name)) continue;
    const context = fullText.slice(Math.max(0, nameMatch.index - 60), nameMatch.index + 60);
    const before = fullText.slice(Math.max(0, nameMatch.index - 45), nameMatch.index);
    const archetype = /ទន្សាយ|ឆ្មា|ឆ្កែ|ក្មេង|កូន|ចៅ/.test(before)
      ? 'child'
      : /ក្មេងស្រី|កូនស្រី|នារី|បងស្រី|ប្អូនស្រី|មីង/.test(before)
        ? 'female_young'
        : /យាយ|ម្តាយ|ម្ដាយ/.test(before)
          ? 'female_old'
          : /លោកតា|ឪពុក|ពូ/.test(before)
            ? 'male_old'
            : 'male_young';
    namedActors.set(name, {
      id: `char_${hashText(name).toString(36)}`,
      name,
      archetype,
      subjectEn: /ទន្សាយ/.test(context) ? 'baby rabbit' : undefined,
    });
  }

  // Protagonist registration (fixed 2026-12-18 real-key test): a named
  // hero who simply starts every line («ដារ៉ាដើរ… / ដារ៉ាអង្គុយ… /
  // ដារ៉ារត់…») was never registered because he matched no role pattern —
  // only «ជីដូន» was, so she became primary/speaker and prompts lost him.
  // Detect (a) common Cambodian given names anywhere in the script and
  // (b) a repeated line-initial subject via common prefixes of line
  // starts, then register them as named actors (first position wins).
  const COMMON_NAMES: Array<[string, string]> = [
    ['ដារ៉ា', 'male_young'], ['សុខា', 'male_young'], ['វិសាល', 'child'],
    ['មាលី', 'female_young'], ['នារី', 'female_young'], ['ចន្ទី', 'female_young'],
    ['ស្រីមុំ', 'female_young'], ['ភារម្យ', 'male_young'], ['រតនា', 'female_young'],
    ['សុភា', 'female_young'], ['វណ្ណា', 'male_young'], ['ចំរើន', 'male_young'],
    ['កញ្ញា', 'female_young'], ['បុប្ផា', 'female_young'], ['សំណាង', 'male_young'],
  ];
  for (const [name, archetype] of COMMON_NAMES) {
    if (fullText.includes(name) && !namedActors.has(name)) {
      namedActors.set(name, { id: `char_${hashText(name).toString(36)}`, name, archetype });
    }
  }
  const SUBJECT_STOP = /^(ពេល|នៅ|ក្នុង|លើ|ក្រោម|មុខ|ក្រោយ|ថ្ងៃ|យប់|ព្រឹក|ល្ងាច|បន្ទាប់|រួច|ហើយ|តែ|បើ|ដោយ|ជាមួយ|សម្រាប់|ពី|ទៅ|មក|នេះ|នោះ|គាត់|គេ|ខ្ញុំ|យើង|ផ្ទះ|ផ្សារ|សាលា|ព្រៃ|ភូមិ|ទីក្រុង|រឿង|ឈុត|ជីដូន|យាយ|ម្តាយ|ម្ដាយ|ឪពុក|លោកតា|លោកគ្រូ|អ្នកគ្រូ|ក្មេង|សិស្ស|ព្រះ|ស្តេច|ស្ដេច)/;
  const lineStarts = rawLines.map((l) => l.replace(/^[«»"“”'\s]+/, ''));
  const prefixCounts = new Map<string, number>();
  for (let i = 0; i < lineStarts.length; i++) {
    for (let j = i + 1; j < lineStarts.length; j++) {
      let k = 0;
      while (k < lineStarts[i].length && k < lineStarts[j].length && lineStarts[i][k] === lineStarts[j][k]) k++;
      // Candidate = common prefix trimmed back to a plausible name length.
      for (let len = Math.min(k, 12); len >= 3; len--) {
        const cand = lineStarts[i].slice(0, len).trim();
        if (!/^[\u1780-\u17FF]+$/.test(cand) || SUBJECT_STOP.test(cand)) continue;
        const starts = lineStarts.filter((l) => l.startsWith(cand)).length;
        if (starts >= 2) prefixCounts.set(cand, Math.max(prefixCounts.get(cand) || 0, starts));
        break;
      }
    }
  }
  // Longest repeated subject that is not already a role/named actor and
  // whose following characters differ per line (name + different verbs).
  const repeatedSubject = [...prefixCounts.entries()]
    .filter(([name]) => !namedActors.has(name) && ![...namedActors.keys()].some((n) => n.includes(name)) && !new RegExp(`(ទន្សាយ|អណ្តើក|ឆ្មា|ឆ្កែ)\\s*${name}`).test(fullText))
    .sort((a, b) => b[1] - a[1] || b[0].length - a[0].length)[0]?.[0];
  if (repeatedSubject) {
    const femaleCue = new RegExp(`${repeatedSubject}[^។]{0,40}(នាង|ក្មេងស្រី|កូនស្រី|បងស្រី)`).test(fullText);
    namedActors.set(repeatedSubject, {
      id: `char_${hashText(repeatedSubject).toString(36)}`,
      name: repeatedSubject,
      archetype: femaleCue ? 'female_young' : 'male_young',
    });
  }

  const detectActorsInLine = (line: string): Actor[] => {
    const found: Actor[] = [];
    const pushUnique = (item: Actor) => {
      if (!found.some((f) => f.id === item.id)) found.push(item);
    };
    const locked = (id: string, fallbackName: string, archetype: string): Actor => {
      const lc = lockedById.get(id);
      return { id: lc ? String(lc.id) : `char_${hashText(fallbackName).toString(36)}`, name: lc ? String(lc.name) : fallbackName, archetype };
    };

    if (/តា\s*សណ្ឋាគារ|ម្ចាស់សណ្ឋាគារ/.test(line)) pushUnique(locked('CHAR_01_HOTEL_GRANDPA', 'ម្ចាស់សណ្ឋាគារ', 'male_old'));
    if (/វិសាល/.test(line)) pushUnique(locked('CHAR_02_VISAL', 'វិសាល', 'child'));
    if (/អ្នកបម្រើសណ្ឋាគារ|បុគ្គលិកសម្អាត/.test(line)) pushUnique(locked('CHAR_03_HOTEL_MAID', 'អ្នកបម្រើសណ្ឋាគារ', 'female_young'));
    if (/ខ្មោចស្រី|ខ្មោចស្ត្រី|ស្ត្រីក្នុងកញ្ចក់/.test(line)) pushUnique(locked('CHAR_04_FEMALE_GHOST', 'ខ្មោចស្រី', 'ghost_female'));
    else if (isHorror && /ខ្មោច|វិញ្ញាណ/.test(line)) pushUnique(locked('CHAR_04_FEMALE_GHOST', 'ខ្មោចស្រី', 'ghost_female'));

    for (const actor of namedActors.values()) {
      const pos = line.indexOf(actor.name);
      if (pos >= 0) pushUnique({ ...actor, pos });
    }

    // Animal protagonist named in-line, e.g. «កូនទន្សាយសុខ…» then later
    // just «សុខ…»: one locked character, matched by full name or alias.
    if (/ទន្សាយ\s*សុខ/.test(line) || (/សុខ/.test(line) && /ទន្សាយ/.test(fullText))) {
      pushUnique({
        id: `char_${hashText('ទន្សាយសុខ').toString(36)}`,
        name: 'ទន្សាយសុខ',
        archetype: 'child',
        subjectEn: 'baby rabbit',
        aliases: ['សុខ'],
        pos: Math.max(0, line.search(/ទន្សាយ\s*សុខ|សុខ/)),
      });
    }

    const rolePatterns: Array<[RegExp, string, string, string?]> = [
      [/ព្រះមហាក្សត្រ|ព្រះរាជា|ស្តេច|ស្ដេច/, 'ព្រះមហាក្សត្រ', 'king'],
      [/ព្រះរាជធីតា|ព្រះមហាក្សត្រី|ម្ចាស់ក្សត្រី/, 'ព្រះរាជធីតា', 'queen'],
      [/យក្ស/, 'យក្ស', 'monster_giant'],
      [/លោកគ្រូ/, 'លោកគ្រូ', 'male_old'],
      [/អ្នកគ្រូ/, 'អ្នកគ្រូ', 'female_young'],
      [/ជីដូន/, 'ជីដូន', 'female_old'],
      [/យាយ/, 'យាយ', 'female_old'],
      [/ម្តាយ|ម្ដាយ|ម៉ែ/, 'ម្តាយ', 'female_old'],
      [/ឪពុក|ប៉ា/, 'ឪពុក', 'male_old'],
      [/លោកតា|តាចាស់/, 'លោកតា', 'male_old'],
      [/ក្មេងស្រី|កូនស្រី/, 'ក្មេងស្រី', 'child'],
      [/ក្មេងប្រុស|កូនប្រុស/, 'ក្មេងប្រុស', 'child'],
      [/សិស្ស/, 'សិស្ស', 'child'],
      [/បងស្រី|ប្អូនស្រី|នារី/, 'នារី', 'female_young'],
      [/បងប្រុស|កំលោះ|យុវជន/, 'កំលោះ', 'male_young'],
      [/មីង/, 'មីង', 'female_young'],
      [/ពូ/, 'ពូ', 'male_old'],
      [/អណ្តើកចាស់/, 'អណ្តើកចាស់', 'male_old', 'old turtle'],
      [/អណ្តើក/, 'អណ្តើក', 'male_old', 'old turtle'],
      [/ទន្សាយ/, 'ទន្សាយ', 'child', 'baby rabbit'],
      [/ឆ្មា/, 'ឆ្មា', 'child', 'cat'],
      [/ឆ្កែ/, 'ឆ្កែ', 'child', 'dog'],
      [/ដំរី/, 'ដំរី', 'child', 'baby elephant'],
      [/ស្វា(?!គមន៍)/, 'ស្វា', 'child', 'monkey'],
      [/នាគ/, 'នាគ', 'monster_giant', 'friendly dragon'],
    ];
    for (const [re, name, archetype, subjectEn] of rolePatterns) {
      if (name === 'លោកតា' && found.some((f) => f.name === 'ម្ចាស់សណ្ឋាគារ')) continue;
      // One grandmother / one animal of a species per story, even when the
      // script uses two words for them (យាយ/ជីដូន, អណ្តើកចាស់/អណ្តើក).
      if (
        (name === 'យាយ' || name === 'ជីដូន') &&
        found.some((f) => f.name === 'យាយ' || f.name === 'ជីដូន')
      ) {
        continue;
      }
      if (subjectEn && found.some((f) => f.subjectEn === subjectEn)) continue;
      const pos = line.search(re);
      if (pos >= 0 && !found.some((f) => f.name === name)) {
        pushUnique({ id: `char_${hashText(name).toString(36)}`, name, archetype, subjectEn, pos });
      }
    }
    // Primary character = whoever appears first in the line, not whoever
    // the pattern list happens to check first.
    found.sort((a, b) => (a.pos ?? 0) - (b.pos ?? 0));
    return found.slice(0, 3);
  };

  const detectSceneId = (line: string, prevScene: string): string => {
    if (/កញ្ចក់/.test(line)) return isHorror ? 'mirror-ghost' : 'bedroom';
    if (/ទ្វារ|បន្ទប់លេខ\s*៧|បន្ទប់លេខ7|គោះទ្វារ/.test(line)) return 'door-room-7';
    if (/សាលសណ្ឋាគារ|តុទទួលភ្ញៀវ/.test(line)) return 'lobby-midnight';
    if (/សណ្ឋាគារ/.test(line)) return 'old-hotel';
    if (/ផ្ទះបាយ|ដាំបាយ|ចម្អិន|ឆ្នាំង|ធ្វើម្ហូប|តុបាយ|ចង្ក្រាន/.test(line)) return 'kitchen-dining';
    if (/បន្ទប់ដេក|គ្រែ|ដេក|ភួយ/.test(line)) return 'bedroom';
    if (/ផ្សារ|តូបលក់|អ្នកលក់|ទិញបន្លែ/.test(line)) return 'market-street';
    if (/វត្ត|ព្រះវិហារ|ព្រះសង្ឃ/.test(line)) return 'temple-pagoda';
    if (/ស្ទឹង|ទន្លេ|បឹង|ច្រាំងទឹក/.test(line)) return 'river-pond';
    if (/សមុទ្រ|ឆ្នេរ/.test(line)) return 'ocean-sunset';
    if (/មន្ទីរពេទ្យ|ពេទ្យ/.test(line)) return 'hospital-room';
    if (/ការិយាល័យ|ក្រុមហ៊ុន/.test(line)) return 'office-work';
    if (/ហាងកាហ្វេ|កាហ្វេ/.test(line)) return 'cozy-cafe';
    if (/សាលារៀន|ថ្នាក់រៀន|បណ្ណាល័យ|ក្តារខៀន/.test(line)) return 'classroom-library';
    if (/ប្រាសាទ|អង្គរ/.test(line)) return 'angkor-temple';
    if (/ព្រះបរមរាជវាំង|រាជវាំង/.test(line)) return 'royal-palace';
    if (/វេទមន្ត|ផ្សិតភ្លឺ/.test(line)) return 'magic-forest';
    if (/ព្រៃ|ភ្នំ|ទឹកជ្រោះ/.test(line)) return isHorror ? 'misty-forest' : 'mountain-forest';
    if (/សួន|ផ្កា/.test(line)) return 'park-garden';
    if (/ទីក្រុង|ផ្លូវធំ|អគារ/.test(line)) return 'city-street';
    if (/វាលស្រែ|ស្រែ/.test(line)) return 'sunrise-countryside';
    if (/ក្នុងផ្ទះ/.test(line)) return 'home-living';
    if (/ភូមិ|ផ្ទះឈើ|មុខផ្ទះ/.test(line)) return 'khmer-village';
    if (/ផ្ទះ|បន្ទប់ទទួលភ្ញៀវ/.test(line)) return 'home-living';
    return prevScene || (isHorror ? 'old-hotel' : 'khmer-village');
  };

  const detectAction = (line: string, arch: string) => {
    const rules: Array<[RegExp, string, string, string, string]> = [
      [/ដេក|គ្របភួយ|លង់លក់/, 'sleep', 'lie-bed', 'sleepy', 'blanket-bed'],
      [/ភ្ញាក់ពីដេក|ក្រោកពីគ្រែ/, 'wake-up', 'sit', 'surprised', 'blanket-bed'],
      [/ដាំបាយ|ចម្អិន|ឆ្នាំង|ធ្វើម្ហូប/, 'cook', 'stand', 'happy', 'cooking-pot'],
      [/បោស|សម្អាតផ្ទះ/, 'sweep', 'stand', 'neutral', 'broom'],
      [/ធ្វើស្រែ|ដាំស្រូវ|ភ្ជួរ/, 'farm', 'stand', 'happy', 'hoe'],
      [/ប្រយុទ្ធ|ដាវ/, 'fight', 'stand', 'angry', 'sword'],
      [/វេទមន្ត|ដំបងវេទមន្ត|បញ្ចេញពន្លឺ/, 'cast-magic', 'stand', 'proud', 'magic-staff'],
      [/គោះទ្វារ|គោះ/, 'knock', 'stand', 'surprised', 'none'],
      [/សំពះ/, 'sampeah', 'stand', 'happy', 'none'],
      [/អធិស្ឋាន|បន់ស្រន់/, 'pray', 'kneel', 'neutral', 'none'],
      [/រត់|ប្រញាប់|ដេញ/, 'run', 'stand', 'surprised', 'none'],
      [/ដើរ|ចូលមក|ចេញទៅ|នាំផ្លូវ/, 'walk', 'stand', 'neutral', 'none'],
      [/អង្គុយ/, 'sit-talk', 'sit', 'happy', 'none'],
      [/សើច/, 'laugh', 'stand', 'laugh', 'none'],
      [/ញញឹម|សប្បាយ|រីករាយ/, 'happy', 'stand', 'happy', 'none'],
      [/យំ|ទឹកភ្នែក/, 'cry', 'stand', 'cry', 'none'],
      [/ខឹង|ស្តីបន្ទោស|ជេរ|គំរាម/, 'angry', 'stand', 'angry', 'none'],
      [/ភ័យ|ញ័រ|រន្ធត់|ជួយផង|ស្រែក/, 'scared', 'stand', 'scared', 'none'],
      [/ភ្ញាក់ផ្អើល|ស្រាប់តែ/, 'surprised', 'stand', 'surprised', 'none'],
      [/បង្រៀន|ពន្យល់/, 'teach', 'stand', 'happy', 'pointer-stick'],
      [/រៀន|អានសៀវភៅ|សរសេរ/, 'study', 'sit', 'neutral', 'book'],
      [/ផឹក|កាហ្វេមួយពែង/, 'drink', 'sit', 'neutral', 'coffee-cup'],
      [/ញ៉ាំ|ហូប|បរិភោគ/, 'eat', 'sit', 'happy', 'rice-bowl'],
      [/គិត|ព្រួយ|តានតឹង/, 'think', 'stand', 'sad', 'none'],
      [/លេង/, 'play', 'stand', 'happy', 'ball'],
      [/លើក|កាន់|យកទៅ/, 'carry', 'stand', 'neutral', 'basket'],
      [/ធ្វើការ|ការងារ/, 'work', 'sit', 'neutral', 'none'],
    ];
    let detected = { action: 'talk', posture: 'stand', emotion: isHorror ? 'scared' : 'neutral', prop: 'none' };
    for (const [re, action, posture, emotion, prop] of rules) {
      if (re.test(line)) {
        detected = { action, posture, emotion, prop };
        break;
      }
    }
    if (detected.action === 'talk' && arch === 'ghost_female') {
      detected = { action: 'scared', posture: 'float', emotion: 'angry', prop: 'none' };
    }
    // Held props named in the script must appear in the actor's hands even
    // while walking/running (basket at the market, umbrella in the rain).
    if (/កន្ត្រក/.test(line)) detected = { ...detected, prop: 'basket' };
    else if (/ឆ័ត្រ/.test(line)) detected = { ...detected, prop: 'umbrella' };
    if (/សើច/.test(line) && detected.action === 'sit-talk') {
      detected = { ...detected, emotion: 'laugh' };
    }
    return detected;
  };

  const charRegistry = new Map<string, Record<string, unknown>>();
  const registerActor = (actor: Actor) => {
    if (charRegistry.has(actor.id)) return;
    const locked = lockedById.get(actor.id);
    if (locked) {
      const appObj = (locked.appearance && typeof locked.appearance === 'object' ? locked.appearance : locked) as Record<string, unknown>;
      charRegistry.set(actor.id, {
        ...locked,
        archetype: String(locked.archetype || appObj.archetype || actor.archetype),
        costume: String(appObj.costume || locked.costume || 'modern'),
        primaryColor: String(appObj.primaryColor || '#2563EB'),
        accentColor: String(appObj.accentColor || '#F59E0B'),
        hairColor: String(appObj.hairColor || '#18181B'),
      });
    } else {
      charRegistry.set(actor.id, profileForActor(actor, detectedGenre));
    }
  };

  let currentScene = isHorror ? 'old-hotel' : 'khmer-village';
  let lastSpeaker: Actor | null = null;
  let lastActors: Actor[] = [];
  const usedScenes = new Set<string>();

  const slides = rawLines.map((line, idx) => {
    const isTitle = idx === 0 && rawLines.length > 1 && line.length <= 58 && !/[«»""៖]/.test(line);
    currentScene = detectSceneId(line, currentScene);
    usedScenes.add(currentScene);
    let actors = detectActorsInLine(line);
    const hasSpokenQuote = /[«»"“”]/.test(line);
    const beforeQuote = hasSpokenQuote ? line.split(/[«"“]/)[0] || '' : '';

    let speakerRole: 'character' | 'narrator' = hasSpokenQuote ? 'character' : 'narrator';
    let speakerActor: Actor | null = null;
    if (hasSpokenQuote) {
      const preActors = detectActorsInLine(beforeQuote);
      speakerActor = preActors[0] || actors[0] || lastSpeaker;
      if (speakerActor) lastSpeaker = speakerActor;
      else speakerRole = 'narrator';
    }
    if (actors.length === 0 && !isTitle && lastActors.length > 0) {
      actors = lastActors.slice(0, 2);
    }
    if (speakerActor) {
      actors = [speakerActor, ...actors.filter((a) => a.id !== speakerActor!.id)].slice(0, 3);
    }
    if (actors.length > 0) lastActors = actors;

    const primary = actors[0] || null;
    const secondary = actors[1] || null;
    const tertiary = actors[2] || null;
    for (const actor of actors) registerActor(actor);

    const act = detectAction(line, primary?.archetype || 'narrator');
    const isMirrorHaunt = /កញ្ចក់/.test(line) && /ខ្មោច|អណ្ដែត|វិញ្ញាណ/.test(line);
    const isHoldHandsRun = /កាន់ដៃ/.test(line) && /រត់/.test(line);
    const hasPartner = Boolean(secondary);
    const hasThree = Boolean(secondary && tertiary);
    const sceneInfo = SCENE_LOCATION_EN[currentScene] || SCENE_LOCATION_EN['khmer-village'];
    const framing = FRAMING_CYCLE[idx % FRAMING_CYCLE.length];
    const actorClause = actors
      .map((a) => {
        const p = charRegistry.get(a.id) || profileForActor(a, detectedGenre);
        const subject =
          a.subjectEn
            ? `a cute 3D cartoon ${a.subjectEn}`
            : a.archetype === 'female_old'
              ? 'an elderly Cambodian grandmother 3D cartoon character with grey hair in a bun'
              : a.archetype === 'male_old'
                ? 'an elderly Cambodian man 3D cartoon character with grey hair'
                : a.archetype === 'child'
                  ? 'a Cambodian child 3D cartoon character'
                  : a.archetype === 'female_young'
                    ? 'a young Cambodian woman 3D cartoon character with long black hair'
                    : a.archetype === 'ghost_female'
                      ? 'a pale ghostly Cambodian woman 3D cartoon character with very long black hair'
                      : 'a Cambodian 3D cartoon character';
        return `${subject} (${String(p.age)}, ${String(p.faceDescription)}, ${String(p.hairstyle)}, wearing ${String(p.clothing)})`;
      })
      .join('; ');
    const imagePrompt = isTitle
      ? `Pixar/DreamWorks 3D cartoon animation film still, ${framing}, establishing shot of ${sceneInfo.location}: ${sceneInfo.background}. ${sceneInfo.lighting}. Unique opening composition, no text, no watermark, not photorealistic.`
      : `Pixar/DreamWorks 3D cartoon animation film still, ${framing}. ` +
        (actorClause
          ? `Locked characters (same exact people in every scene, never redesign): ${actorClause}. `
          : 'No people in frame, establishing shot of the place only. ') +
        `Exact action in this frame: ${ACTION_EN[act.action] || act.action}. ` +
        `Location: ${sceneInfo.location} — ${sceneInfo.background}. Lighting: ${sceneInfo.lighting}. ` +
        `Scene ${idx + 1} of the story, unique composition and background detail different from every other scene. ` +
        'Authentic Cambodian clothing, architecture and era. No text, no subtitles, no watermark, no logo, not photorealistic, not live-action, not flat 2D, not anime.';

    const cameraMotion = isHorror && (act.action === 'scared' || act.action === 'knock')
      ? 'horror-shake'
      : act.action === 'run' || act.action === 'fight' || act.action === 'walk'
        ? 'pan-right'
        : act.action === 'sleep' || act.action === 'think' || act.action === 'cry'
          ? 'zoom-in'
          : idx % 3 === 0
            ? 'zoom-in'
            : idx % 3 === 1
              ? 'pan-right'
              : 'drift';

    return {
      kicker: '',
      text: line,
      subtext: '',
      speakerRole: isTitle ? 'narrator' : speakerRole,
      speakerCharacterId: isTitle || speakerRole === 'narrator' ? '' : speakerActor?.id || primary?.id || '',
      primaryCharacterId: isTitle || !primary ? '' : primary.id,
      secondaryCharacterId: isTitle || !secondary ? '' : secondary.id,
      tertiaryCharacterId: isTitle || !tertiary ? '' : tertiary.id,
      characterName: isTitle || !primary ? 'អ្នកនិទានរឿង' : primary.name,
      characterArchetype: isTitle || !primary ? 'narrator' : primary.archetype,
      secondaryArchetype: isTitle || !secondary ? 'none' : secondary.archetype,
      tertiaryArchetype: isTitle || !tertiary ? 'none' : tertiary.archetype,
      characterAction: isTitle || !primary ? 'none' : act.action,
      secondaryAction: hasPartner
        ? isHoldHandsRun
          ? 'run'
          : isHorror
            ? 'scared'
            : act.action === 'sit-talk'
              ? 'sit-talk'
              : act.action === 'laugh'
                ? 'laugh'
                : 'talk'
        : 'none',
      tertiaryAction: hasThree ? (isHorror ? 'scared' : 'talk') : 'none',
      stageDirection: {
        primary: {
          posture: isMirrorHaunt && primary?.archetype === 'ghost_female' ? 'float' : act.posture,
          movement: act.action === 'run' || isHoldHandsRun ? 'run-across' : act.action === 'walk' ? 'walk-across' : 'still',
          armGesture: hasPartner ? 'point-at-partner' : 'natural',
          headGesture: hasPartner ? 'look-partner' : 'look-camera',
          emotion: act.emotion,
          prop: act.prop,
          vfx: act.action === 'sleep' ? 'zzz' : act.action === 'cry' ? 'tears' : act.action === 'cast-magic' ? 'magic-aura' : 'none',
        },
        ...(hasPartner
          ? {
              secondary: {
                posture: act.action === 'sit-talk' ? 'sit' : 'stand',
                movement: isHoldHandsRun ? 'run-across' : 'still',
                armGesture: isMirrorHaunt ? 'shield-face' : 'natural',
                headGesture: isMirrorHaunt ? 'look-back' : 'look-partner',
                emotion: isHorror ? 'scared' : 'neutral',
                prop: 'none',
                vfx: 'none',
              },
            }
          : {}),
        ...(hasThree
          ? {
              tertiary: {
                posture: 'stand',
                movement: 'still',
                armGesture: isMirrorHaunt ? 'shield-face' : 'natural',
                headGesture: isMirrorHaunt ? 'look-back' : 'look-partner',
                emotion: isHorror ? 'scared' : 'neutral',
                prop: 'none',
                vfx: 'none',
              },
            }
          : {}),
        timeOfDay: isHorror ? 'night' : /ព្រឹក/.test(line) ? 'morning' : /ល្ងាច|ថ្ងៃលិច/.test(line) ? 'sunset' : /យប់|ពាក់កណ្តាលយប់/.test(line) ? 'night' : 'morning',
        weather: isHorror ? 'mist' : /ភ្លៀង/.test(line) ? 'rain' : 'clear',
        interaction: isMirrorHaunt
          ? 'mirror-haunt'
          : isHoldHandsRun
            ? 'hold-hands-run'
            : hasPartner
              ? 'face-each-other'
              : 'none',
      },
      cameraShot: isTitle || isMirrorHaunt || isHoldHandsRun
        ? 'wide-stage'
        : hasPartner
          ? 'two-shot'
          : idx % 2 === 0
            ? 'medium'
            : 'closeup',
      voiceStyle:
        speakerRole === 'narrator'
          ? 'Speak fluent Khmer (Cambodian) in a clear, steady, engaging professional narrator voice'
          : `Speak fluent Khmer (Cambodian) expressively as ${(speakerActor || primary)?.name || 'character'}`,
      sceneId: currentScene,
      textAnimation: isHorror && primary?.archetype === 'ghost_female' ? 'glitch-horror' : 'fade-up',
      cameraMotion,
      colorGrade: isHorror ? (primary?.archetype === 'ghost_female' ? 'cold-moon' : 'warm-hotel') : 'natural',
      sfx: isHorror
        ? /គោះ/.test(line)
          ? 'knock'
          : primary?.archetype === 'ghost_female'
            ? 'whisper'
            : act.action === 'scared'
              ? 'sting'
              : 'none'
        : 'none',
      isTitleCard: isTitle,
      production: {
        sceneNumber: idx + 1,
        sceneTitle: `ឈុតទី ${idx + 1}: ${isTitle ? line.slice(0, 32) : primary?.name || 'ឈុតរឿង'}`,
        location: sceneInfo.location,
        locationId: `loc_${currentScene}`,
        charactersPresent: actors.map((a) => a.name),
        characterActions: ACTION_EN[act.action] || act.action,
        facialExpressions: act.emotion,
        backgroundDescription: sceneInfo.background,
        cameraAngle: framing,
        cameraMovement: cameraMotion,
        lighting: sceneInfo.lighting,
        soundEffects: 'none',
        imagePrompt,
        imageToVideoPrompt: `Animate this exact 3D cartoon scene: ${ACTION_EN[act.action] || act.action}, smooth cinematic camera ${cameraMotion}, characters keep the same faces and clothing, no text.`,
        negativePrompt: 'photorealistic, live-action photo, flat 2D, anime, text, subtitles, watermark, logo, repeated stock background, generic character',
      },
    };
  });

  return {
    title: rawLines[0]?.slice(0, 48) || 'គម្រោងវីដេអូថ្មី',
    detectedGenre,
    recommendedAmbientMood,
    characters: Array.from(charRegistry.values()),
    locations: Array.from(usedScenes).map((sceneId) => {
      const info = SCENE_LOCATION_EN[sceneId] || SCENE_LOCATION_EN['khmer-village'];
      return {
        id: `loc_${sceneId}`,
        name: info.location,
        sceneId,
        description: info.background,
        lighting: info.lighting,
        atmosphere: isHorror ? 'tense, cold, mysterious' : 'warm, cinematic, believable Cambodian detail',
      };
    }),
    slides,
    fallbackUsed: true,
    analyzer: 'local-no-key',
  };
}

export interface ParseScriptInput {
  script: string;
  genre?: string;
  lockedCharacters?: unknown[];
  /** Optional Gemini key override; defaults to the saved localStorage key. */
  apiKey?: string;
  onStatus?: (message: string) => void;
}

export async function parseScriptFree(
  input: ParseScriptInput
): Promise<Record<string, unknown>> {
  const { script, genre = 'auto', lockedCharacters = [] } = input;
  if (typeof script !== 'string' || !script.trim()) {
    throw new BrowserAiError('សូមបញ្ចូលអត្ថបទ Script រឿងជាមុនសិន។', {
      status: 400,
      code: 'SCRIPT_REQUIRED',
    });
  }
  const normalizedLockedChars: Array<Record<string, unknown>> = Array.isArray(lockedCharacters)
    ? lockedCharacters.filter(
        (c): c is Record<string, unknown> =>
          Boolean(c && typeof c === 'object' && typeof (c as Record<string, unknown>).id === 'string')
      )
    : [];
  return buildLocalScriptAnalysis(script.trim(), genre, normalizedLockedChars) as Record<
    string,
    unknown
  >;
}

export interface RegenerateShotInput {
  slide: Record<string, unknown> & { text: string };
  slideIndex?: number;
  totalSlides?: number;
  characters?: unknown[];
  locations?: unknown[];
  prevSceneId?: string;
  nextSceneId?: string;
  qcIssues?: string[];
  customNote?: string;
  genre?: string;
}

export async function regenerateShotFree(
  input: RegenerateShotInput
): Promise<Record<string, unknown>> {
  const { slide, slideIndex = 0, qcIssues = [], customNote = '', genre = 'general' } = input;
  if (!slide || typeof slide !== 'object' || typeof slide.text !== 'string') {
    throw new BrowserAiError('ទិន្នន័យឈុតមិនត្រឹមត្រូវទេ។', {
      status: 400,
      code: 'INVALID_SLIDE',
    });
  }
  const analysis = buildLocalScriptAnalysis(slide.text, genre, []);
  const fresh = (analysis.slides as Array<Record<string, unknown>>)[0] || {};
  const freshProduction = (fresh.production || {}) as Record<string, unknown>;
  const oldProduction = (slide.production || {}) as Record<string, unknown>;
  const variation = (hashText(slide.text + qcIssues.join('|') + customNote) + Date.now()) % 100000;
  const framing = FRAMING_CYCLE[(slideIndex + 1 + (variation % 3)) % FRAMING_CYCLE.length];
  const fixNote = [customNote, ...qcIssues].filter(Boolean).join('; ');
  return {
    sceneId: typeof slide.sceneId === 'string' && slide.sceneId ? slide.sceneId : fresh.sceneId,
    characterAction: fresh.characterAction || slide.characterAction || 'talk',
    secondaryAction: fresh.secondaryAction || slide.secondaryAction || 'none',
    cameraShot: fresh.cameraShot || slide.cameraShot || 'medium',
    cameraMotion: fresh.cameraMotion || slide.cameraMotion || 'zoom-in',
    stageDirection: fresh.stageDirection || slide.stageDirection,
    production: {
      ...oldProduction,
      ...freshProduction,
      sceneNumber: slideIndex + 1,
      cameraAngle: framing,
      imagePrompt:
        `${String(freshProduction.imagePrompt || oldProduction.imagePrompt || '')} ` +
        `Fresh composition variation ${variation}: ${framing}, visibly different from the previous attempt and from adjacent scenes, ` +
        'characters performing the exact scripted action in the exact scripted place' +
        (fixNote ? `, fixing these issues: ${fixNote.slice(0, 240)}` : '') +
        '.',
    },
  };
}

export interface VisualQcInput {
  imageBase64: string;
  scriptText?: string;
  expectedLocation?: string;
  expectedCharacter?: string;
  expectedAction?: string;
  expectedProp?: string;
  sceneNumber?: number;
  characterId?: string;
  characterIds?: string[];
  speakerRole?: string;
  speakerCharacterId?: string;
  visibleCharacters?: string[];
  useCharacterReference?: boolean;
}

export async function visualQcFree(
  input: VisualQcInput
): Promise<Record<string, unknown>> {
  const { imageBase64, sceneNumber = 1 } = input;
  if (typeof imageBase64 !== 'string' || imageBase64.trim().length < 20) {
    throw new BrowserAiError('គ្មានរូបភាព 3D សម្រាប់ត្រួតពិនិត្យទេ។', {
      status: 400,
      code: 'IMAGE_REQUIRED',
    });
  }
  return {
    matchesScript: false,
    visualScore: 0,
    identityPassed: false,
    identityScore: 0,
    referenceChecked: false,
    lipSyncCheck: 'របៀបមិនប្រើ key៖ មិនមាន AI Vision ពិនិត្យភីកសែលទេ',
    actorCheck: 'សូមមើលរូបឈុតនេះដោយភ្នែក ហើយចុច «ជួសជុល» បើមិនត្រូវ Script',
    observedScene: `ឈុត #${Number(sceneNumber)}៖ បង្ហាញរូបដែលបាន render ដើម្បីពិនិត្យដោយដៃ (គ្មាន Gemini key ដូច្នេះប្រព័ន្ធមិនដាក់ PASS ក្លែងក្លាយឡើយ)។`,
    mismatches: ['មិនទាន់បានផ្ទៀងផ្ទាត់ដោយ AI Vision (របៀប Free គ្មាន key) — ពិនិត្យដោយភ្នែក'],
    autoFixDirective: 'Regenerate this scene image with a fresh composition matching the exact scripted action, characters and location.',
  };
}

const khmerVoiceCache = new Map<string, { audioBase64: string; mimeType: string }>();

function ratePercentToMultiplier(rate: string): number {
  const parsed = Number.parseFloat(rate.replace('%', ''));
  if (!Number.isFinite(parsed)) return 1;
  return Math.max(0.5, Math.min(2, 1 + parsed / 100));
}


// ---------------------------------------------------------------------------
// Gemini enrichment on top of the local Script Director.
//
// The local parser stays the structural backbone (slide count/order/text,
// character IDs, speaker roles, actions) because it is deterministic and
// already proven on the user's phone. Gemini then rewrites the visual layer:
// locked human-like character bible, locations, and per-slide production
// sheets whose background/action/emotion/camera change with every script
// moment («ប្ដូររូប and background តាម script ដូចមនុស្ស»). Any Gemini failure
// returns the local analysis with an honest Khmer notice — never a dead end.
// ---------------------------------------------------------------------------

const VALID_GENRES = new Set([
  'horror',
  'khmer-folktale',
  'general',
  'education',
  'fantasy',
  'romance',
  'comedy',
  'action',
  'motivation',
]);
const GEMINI_GENRE_MAP: Record<string, string> = {
  'modern-drama': 'general',
  'children-education': 'education',
  'action-adventure': 'action',
};
const VALID_MOODS = new Set([
  'rain-ambience',
  'magic-sparkle',
  'horror-wind',
  'sunrise-birds',
  'city-bustle',
  'temple-bells',
  'ocean-waves',
  'soft-piano',
]);
const VALID_ARCHETYPES = new Set([
  'male_young',
  'female_young',
  'male_old',
  'female_old',
  'child',
  'king',
  'queen',
  'monster_giant',
  'ghost_female',
  'narrator',
]);
const VALID_COSTUMES = new Set([
  'modern',
  'khmer-traditional',
  'royal-khmer',
  'horror-ghost',
  'hero-adventure',
  'school',
]);

const HUMAN_DIRECTION =
  'photorealistic cinematic film still of real human people (natural skin texture, realistic hair, natural hands and body proportions, lifelike facial expression), Cambodian setting and era matching the script, shot on a cinema camera with shallow depth of field. NOT cartoon, NOT Pixar, NOT anime, NOT flat 2D, NOT a doll, no text, no subtitles, no watermark, no logo';

function characterEnrichmentSchema(): Record<string, unknown> {
  return {
    type: GeminiType.OBJECT,
    properties: {
      id: { type: GeminiType.STRING },
      name: { type: GeminiType.STRING },
      archetype: { type: GeminiType.STRING },
      age: { type: GeminiType.STRING },
      gender: { type: GeminiType.STRING },
      faceDescription: { type: GeminiType.STRING },
      hairstyle: { type: GeminiType.STRING },
      clothing: { type: GeminiType.STRING },
      bodyProportions: { type: GeminiType.STRING },
      skinTone: { type: GeminiType.STRING },
      personality: { type: GeminiType.STRING },
      referencePrompt: { type: GeminiType.STRING },
      costume: { type: GeminiType.STRING },
    },
    required: ['id', 'name', 'faceDescription', 'hairstyle', 'clothing'],
  };
}

function slideEnrichmentSchema(): Record<string, unknown> {
  return {
    type: GeminiType.OBJECT,
    properties: {
      sceneNumber: { type: GeminiType.INTEGER },
      sceneTitle: { type: GeminiType.STRING },
      location: { type: GeminiType.STRING },
      locationId: { type: GeminiType.STRING },
      charactersPresent: { type: GeminiType.ARRAY, items: { type: GeminiType.STRING } },
      characterActions: { type: GeminiType.STRING },
      facialExpressions: { type: GeminiType.STRING },
      backgroundDescription: { type: GeminiType.STRING },
      cameraAngle: { type: GeminiType.STRING },
      cameraMovement: { type: GeminiType.STRING },
      lighting: { type: GeminiType.STRING },
      soundEffects: { type: GeminiType.ARRAY, items: { type: GeminiType.STRING } },
      imagePrompt: { type: GeminiType.STRING },
      imageToVideoPrompt: { type: GeminiType.STRING },
      negativePrompt: { type: GeminiType.STRING },
    },
    required: [
      'sceneNumber',
      'location',
      'characterActions',
      'facialExpressions',
      'backgroundDescription',
      'cameraAngle',
      'imagePrompt',
    ],
  };
}

function enrichmentSchema(): Record<string, unknown> {
  return {
    type: GeminiType.OBJECT,
    properties: {
      title: { type: GeminiType.STRING },
      detectedGenre: { type: GeminiType.STRING },
      recommendedAmbientMood: { type: GeminiType.STRING },
      characters: { type: GeminiType.ARRAY, items: characterEnrichmentSchema() },
      locations: {
        type: GeminiType.ARRAY,
        items: {
          type: GeminiType.OBJECT,
          properties: {
            id: { type: GeminiType.STRING },
            name: { type: GeminiType.STRING },
            description: { type: GeminiType.STRING },
            visualElements: { type: GeminiType.ARRAY, items: { type: GeminiType.STRING } },
          },
          required: ['id', 'name', 'description'],
        },
      },
      slides: { type: GeminiType.ARRAY, items: slideEnrichmentSchema() },
    },
    required: ['characters', 'slides'],
  };
}

function mergeGeminiEnrichment(
  local: Record<string, unknown>,
  gemini: Record<string, unknown>
): Record<string, unknown> {
  const localSlides = Array.isArray(local.slides) ? local.slides.map(asRecord) : [];
  const geminiSlides = Array.isArray(gemini.slides) ? gemini.slides.map(asRecord) : [];
  if (geminiSlides.length === 0) throw new Error('Gemini returned no slides');

  // Characters: match by exact local id first, then by name; local ids and
  // archetypes are preserved so slide references and the cast bar stay valid.
  const localChars = Array.isArray(local.characters) ? local.characters.map(asRecord) : [];
  const geminiChars = Array.isArray(gemini.characters) ? gemini.characters.map(asRecord) : [];
  const mergedChars = localChars.map((lc) => {
    const match =
      geminiChars.find((gc) => cleanStr(gc.id) === cleanStr(lc.id)) ||
      geminiChars.find(
        (gc) => cleanStr(gc.name) && cleanStr(gc.name) === cleanStr(lc.name)
      );
    if (!match) return { ...lc };
    const merged: Record<string, unknown> = { ...lc };
    for (const field of [
      'age',
      'gender',
      'faceDescription',
      'hairstyle',
      'clothing',
      'bodyProportions',
      'skinTone',
      'personality',
      'referencePrompt',
    ]) {
      const value = cleanStr(match[field], 900);
      if (value) merged[field] = value;
    }
    const costume = cleanStr(match.costume);
    if (VALID_COSTUMES.has(costume)) merged.costume = costume;
    // Archetype drives the procedural 3D actor + voice role: keep local.
    return merged;
  });
  for (const gc of geminiChars) {
    const id = cleanStr(gc.id, 80);
    const name = cleanStr(gc.name, 120);
    if (!id || !name) continue;
    if (mergedChars.some((c) => cleanStr(c.id) === id || cleanStr(c.name) === name)) continue;
    const archetype = cleanStr(gc.archetype);
    mergedChars.push({
      id,
      name,
      archetype: VALID_ARCHETYPES.has(archetype) ? archetype : 'narrator',
      age: cleanStr(gc.age) || '30 years old',
      gender: cleanStr(gc.gender) || 'Male',
      faceDescription: cleanStr(gc.faceDescription, 900),
      hairstyle: cleanStr(gc.hairstyle, 400),
      clothing: cleanStr(gc.clothing, 400),
      bodyProportions: cleanStr(gc.bodyProportions, 400),
      skinTone: cleanStr(gc.skinTone, 200) || 'warm natural Southeast Asian skin tone',
      personality: cleanStr(gc.personality, 300),
      referencePrompt: cleanStr(gc.referencePrompt, 1200),
      costume: VALID_COSTUMES.has(cleanStr(gc.costume)) ? cleanStr(gc.costume) : 'modern',
      primaryColor: '#2563EB',
      accentColor: '#F59E0B',
      hairColor: '#18181B',
    });
  }

  // Locations: Gemini + local candidates are deduped below to one per
  // distinct scene place actually used by the slides. Each Gemini
  // location is mapped to its real sceneId — by matching its id to a
  // local slide's production.locationId, by the Gemini slide that
  // references it (same sceneNumber as the local slide), or by place
  // keywords in its id/name. NEVER default to the first local scene:
  // that stamped every Gemini location as e.g. market-street and kept
  // both sets (6 locations for the 3-scene Dara script).
  const localLocations = Array.isArray(local.locations) ? local.locations.map(asRecord) : [];
  const geminiLocations = Array.isArray(gemini.locations)
    ? gemini.locations.map(asRecord)
    : [];
  const sceneIdByLocalLocationId = new Map<string, string>();
  for (const ls of localSlides) {
    const locId = cleanStr(asRecord(ls.production).locationId, 80);
    if (locId && cleanStr(ls.sceneId, 80)) {
      sceneIdByLocalLocationId.set(locId, cleanStr(ls.sceneId, 80));
    }
  }
  for (const ll of localLocations) {
    const locId = cleanStr(ll.id, 80);
    if (locId && cleanStr(ll.sceneId, 80) && !sceneIdByLocalLocationId.has(locId)) {
      sceneIdByLocalLocationId.set(locId, cleanStr(ll.sceneId, 80));
    }
  }
  const sceneIdByGeminiLocationId = new Map<string, string>();
  const sceneIdByGeminiLocationName = new Map<string, string>();
  localSlides.forEach((ls, idx) => {
    const gs =
      geminiSlides.find((g) => Number(g.sceneNumber) === idx + 1) || geminiSlides[idx];
    const localSceneId = cleanStr(ls.sceneId, 80);
    if (!gs || !localSceneId) return;
    const gsLocationId = cleanStr(gs.locationId, 80);
    if (gsLocationId && !sceneIdByGeminiLocationId.has(gsLocationId)) {
      sceneIdByGeminiLocationId.set(gsLocationId, localSceneId);
    }
    const gsLocationName = cleanStr(gs.location, 300).toLowerCase();
    if (gsLocationName && !sceneIdByGeminiLocationName.has(gsLocationName)) {
      sceneIdByGeminiLocationName.set(gsLocationName, localSceneId);
    }
  });
  const geminiLocationIds = new Set<string>();
  const candidateLocations: Array<Record<string, unknown>> = [];
  for (const gl of geminiLocations) {
    const id = cleanStr(gl.id, 80);
    const name = cleanStr(gl.name, 200);
    if (!id || !name) continue;
    geminiLocationIds.add(id);
    candidateLocations.push({
      id,
      name,
      sceneId:
        sceneIdByLocalLocationId.get(id) ||
        sceneIdByGeminiLocationId.get(id) ||
        inferSceneIdFromLocationText(`${id} ${name}`) ||
        sceneIdByGeminiLocationName.get(name.toLowerCase()) ||
        '',
      description: cleanStr(gl.description, 1200),
      visualElements: cleanStrArray(gl.visualElements, 10, 160),
      lighting: 'Cinematic natural light matching the script time of day',
      atmosphere: 'Photorealistic Cambodian detail, believable depth',
    });
  }
  for (const ll of localLocations) candidateLocations.push({ ...ll });

  // Slides: same count/order/text as local; Gemini production data merged in.
  const mergedSlides = localSlides.map((ls, idx) => {
    const gs =
      geminiSlides.find((g) => Number(g.sceneNumber) === idx + 1) || geminiSlides[idx];
    if (!gs) return { ...ls };
    const localProd = asRecord(ls.production);
    const imagePromptRaw = cleanStr(gs.imagePrompt, 2400);
    const imagePrompt = imagePromptRaw
      ? /photorealistic|real human|film still/i.test(imagePromptRaw)
        ? imagePromptRaw
        : `${imagePromptRaw} — ${HUMAN_DIRECTION}.`
      : cleanStr(localProd.imagePrompt, 2400);
    const charactersPresent = cleanStrArray(gs.charactersPresent, 8, 120);
    const production: Record<string, unknown> = {
      ...localProd,
      sceneNumber: idx + 1,
      sceneTitle: cleanStr(gs.sceneTitle, 200) || cleanStr(localProd.sceneTitle, 200),
      location: cleanStr(gs.location, 300) || cleanStr(localProd.location, 300),
      locationId: cleanStr(gs.locationId, 80) || cleanStr(localProd.locationId, 80),
      charactersPresent: charactersPresent.length
        ? charactersPresent
        : localProd.charactersPresent,
      characterActions:
        cleanStr(gs.characterActions, 900) || cleanStr(localProd.characterActions, 900),
      facialExpressions:
        cleanStr(gs.facialExpressions, 600) || cleanStr(localProd.facialExpressions, 600),
      backgroundDescription:
        cleanStr(gs.backgroundDescription, 1400) ||
        cleanStr(localProd.backgroundDescription, 1400),
      cameraAngle: cleanStr(gs.cameraAngle, 400) || cleanStr(localProd.cameraAngle, 400),
      cameraMovement:
        cleanStr(gs.cameraMovement, 300) || cleanStr(localProd.cameraMovement, 300),
      lighting: cleanStr(gs.lighting, 300) || cleanStr(localProd.lighting, 300),
      // ShotProductionSheet.soundEffects is a STRING; the Gemini schema
      // returns an array — joining here prevents the Production Studio
      // crash ("t.split is not a function", 2026-12-18 retest).
      soundEffects: cleanStrArray(gs.soundEffects, 8, 80).length
        ? cleanStrArray(gs.soundEffects, 8, 80).join(', ')
        : cleanStr(localProd.soundEffects, 300) ||
          (Array.isArray(localProd.soundEffects)
            ? cleanStrArray(localProd.soundEffects, 8, 80).join(', ')
            : ''),
      imagePrompt,
      imageToVideoPrompt:
        cleanStr(gs.imageToVideoPrompt, 1400) || cleanStr(localProd.imageToVideoPrompt, 1400),
      negativePrompt:
        cleanStr(gs.negativePrompt, 600) ||
        'cartoon, Pixar, anime, flat 2D, doll, text, subtitles, watermark, logo, deformed hands, extra fingers',
    };
    return { ...ls, production };
  });

  // Dedupe to the locations the merged slides actually use (Dara: market,
  // wooden house, school — 3, not 6), rewrite every slide's
  // production.locationId to the kept loc_<sceneId>, and normalize
  // speakers so narration never carries a character speaker.
  const { locations: mergedLocations, idMap: locationIdMap } = dedupeLocations(
    candidateLocations,
    mergedSlides
  );
  const keptLocationById = new Map(mergedLocations.map((l) => [l.id, l]));
  const finalSlides = normalizeSlideSpeakers(
    mergedSlides.map((slide) => {
      const production = asRecord(slide.production);
      const oldLocationId = cleanStr(production.locationId, 80);
      const slideSceneId = cleanStr(asRecord(slide).sceneId, 80);
      const keptId =
        locationIdMap[oldLocationId] ||
        (slideSceneId && keptLocationById.has(`loc_${slideSceneId}`)
          ? `loc_${slideSceneId}`
          : mergedLocations[0]?.id || oldLocationId);
      const kept = keptLocationById.get(keptId);
      return {
        ...slide,
        // An explicit Gemini place that clearly is a different scene
        // (school vs home) also moves the slide's background sceneId so
        // scene and location never disagree.
        ...(kept && geminiLocationIds.has(oldLocationId) && kept.sceneId
          ? { sceneId: kept.sceneId }
          : {}),
        production: {
          ...production,
          locationId: keptId,
          location: kept?.name || cleanStr(production.location, 300),
        },
      };
    }),
    mergedChars
  );

  const rawGenre = cleanStr(gemini.detectedGenre);
  const mappedGenre = GEMINI_GENRE_MAP[rawGenre] || rawGenre;
  // Local deterministic detection wins for daily-life scripts: Gemini
  // must not re-label market/grandmother/school stories as folktale.
  const localGenre = cleanStr(local.detectedGenre) || 'general';
  const slideText = localSlides.map((sl) => cleanStr(sl.text, 500)).join('\n');
  const genre =
    localGenre === 'general' || localGenre === 'education'
      ? detectStoryGenre(slideText, 'auto')
      : VALID_GENRES.has(mappedGenre)
        ? mappedGenre
        : localGenre;
  const mood = cleanStr(gemini.recommendedAmbientMood);
  return {
    ...local,
    title: cleanStr(gemini.title, 200) || local.title,
    detectedGenre: genre,
    recommendedAmbientMood: VALID_MOODS.has(mood) ? mood : local.recommendedAmbientMood,
    characters: mergedChars,
    locations: mergedLocations,
    slides: finalSlides,
    fallbackUsed: false,
    analyzer: 'gemini',
  };
}

async function enrichWithGemini(
  apiKey: string,
  script: string,
  genre: string,
  local: Record<string, unknown>,
  onStatus?: (message: string) => void
): Promise<Record<string, unknown>> {
  const localChars = Array.isArray(local.characters) ? local.characters.map(asRecord) : [];
  const localSlides = Array.isArray(local.slides) ? local.slides.map(asRecord) : [];
  const registry = localChars.map((c) => ({
    id: cleanStr(c.id),
    name: cleanStr(c.name),
    archetype: cleanStr(c.archetype),
  }));
  const beats = localSlides.map((sl, idx) => ({
    sceneNumber: idx + 1,
    text: cleanStr(sl.text, 500),
    speakerName: cleanStr(sl.speakerName, 120),
    sceneId: cleanStr(sl.sceneId, 80),
    characterAction: cleanStr(sl.characterAction, 80),
  }));
  const prompt = `You are the visual director for a Cambodian story-video studio. The script below was already split into ${beats.length} slides with a fixed character registry. Your job is ONLY the visual layer: a locked character bible and one production sheet per slide.

USER'S DIRECTION (most important): «ដូចមនុស្ស» — images must look like REAL HUMANS and the image + background must CHANGE according to the script in every scene.
- Human characters: ${HUMAN_DIRECTION}.
- Animal characters (rabbit, turtle, dog, etc.) stay realistic animals with natural fur/shell/feathers — never turn them into humans, never cartoon.
- Locked identity: each character keeps the exact same face, age, hair, skin tone, body type and clothing in EVERY slide. Write faceDescription/hairstyle/clothing as precise, repeatable English appearance text.
- Anti-repeat: every slide MUST visibly differ from the other slides — different background/location details, different action and body pose, different emotion/facial expression, and a different camera framing/composition. If the script truly stays in one place, change the camera angle, foreground props, character positions, lighting and time cues so no two frames look alike.
- Backgrounds must match the script moment, Cambodian architecture/clothing/era, and the time of day implied by the text.
- imagePrompt per slide MUST start with 'MUST SHOW:' naming every visible character (protagonist first, with appearance) and every required prop/place element from that slide's text (basket, seller, wooden house, rain, umbrella, school…); a scene whose main subject or props are missing is a failure. If a named protagonist is missing from the registry, add them FIRST in characters.
- imagePrompt per slide: one complete English prompt for a 16:9 photorealistic film still naming the locked characters with their appearance, the exact action, the emotion, the specific background, lighting, and camera framing. No text/watermark/cartoon words as positive style.

RULES:
- Return EXACTLY ${beats.length} slides, same order, sceneNumber 1..${beats.length}. Do not rewrite slide text (it is not requested).
- Use the registry character ids EXACTLY as given; you may add a character only if the script clearly has one missing from the registry.
- detectedGenre must be one of: general, education, horror, khmer-folktale, fantasy, romance, comedy, action, motivation. Everyday stories (market, family, grandmother, school run, rain, home) are 'general', NOT khmer-folktale, unless kings/temples/ogres/folktale markers appear. User-selected genre: ${genre || 'auto'} (keep it unless it is "auto").
- recommendedAmbientMood must be one of: rain-ambience, magic-sparkle, horror-wind, sunrise-birds, city-bustle, temple-bells, ocean-waves, soft-piano.
- locationId: short kebab-case English id for the place (reuse the same id only when it is truly the same place).
- cameraMovement: one short English phrase such as "slow push-in", "tracking pan following the walk", "gentle orbit", "pull-back reveal", "handheld drift".
- All descriptive fields in English (names stay as in the registry).

CHARACTER REGISTRY (fixed ids):
${JSON.stringify(registry)}

SLIDE BEATS (fixed order/text):
${JSON.stringify(beats)}

FULL SCRIPT:
${script.slice(0, 12000)}`;
  onStatus?.('Gemini កំពុងវិភាគ Script និងរៀបរូបដូចមនុស្សតាមឈុត…');
  const { text } = await generateStructuredWithResilience(
    apiKey,
    [{ text: prompt }],
    enrichmentSchema()
  );
  return mergeGeminiEnrichment(local, parseGeminiJsonObject(text));
}

/**
 * Parse a script the best available way: Gemini enrichment when a key is
 * saved, otherwise the local no-key director. Gemini failure falls back to
 * the local analysis with `fallbackNotice` (honest Khmer), never a dead end.
 */

/* ------------------------------------------------------------------ */
/* Character check (user: «Character check», 2026-12-18). Runs after   */
/* analysis, before image generation: named subjects in the script   */
/* text are compared with the registered bible; anyone missing is    */
/* auto-registered (protagonist first), and slide speaker/subject    */
/* IDs that do not resolve in THIS story (stale prior-project IDs)   */
/* are repaired. Never silently proceed with a missing protagonist.  */
/* ------------------------------------------------------------------ */
const CHECK_NAMES: Array<[string, string]> = [
  ['ដារ៉ា','male_young'],['សុខា','male_young'],['វិសាល','child'],['មាលី','female_young'],
  ['ចន្ទី','female_young'],['ស្រីមុំ','female_young'],['ភារម្យ','male_young'],['រតនា','female_young'],
  ['សុភា','female_young'],['វណ្ណា','male_young'],['ចំរើន','male_young'],['កញ្ញា','female_young'],
  ['បុប្ផា','female_young'],['សំណាង','male_young'],['ទន្សាយសុខ','child'],
  ['ជីដូន','female_old'],['ម្តាយ','female_old'],['ម្ដាយ','female_old'],
  ['ឪពុក','male_old'],['លោកតា','male_old'],['លោកគ្រូ','male_old'],['អ្នកគ្រូ','female_young'],
  ['អណ្តើកចាស់','male_old'],['ព្រះមហាក្សត្រ','king'],['ព្រះរាជធីតា','queen'],['យក្ស','monster_giant'],
  ['ខ្មោចស្រី','ghost_female'],
];

export function runCharacterCheck(
  analysis: Record<string, unknown>,
  script: string
): Record<string, unknown> {
  const characters = (Array.isArray(analysis.characters) ? analysis.characters : []).map(asRecord);
  const slides = (Array.isArray(analysis.slides) ? analysis.slides : []).map(asRecord);
  const found: Array<{ name: string; archetype: string; mentions: number; firstAt: number }> = [];
  for (const [name, archetype] of CHECK_NAMES) {
    const mentions = script.split(name).length - 1;
    if (mentions > 0) found.push({ name, archetype, mentions, firstAt: script.indexOf(name) });
  }
  // Repeated line-initial subject not in the known list (generic hero).
  const lines = script.split(/\n+/).map((l) => l.trim()).filter(Boolean);
  for (let i = 0; i < lines.length; i++) {
    for (let j = i + 1; j < lines.length; j++) {
      let k = 0;
      while (k < lines[i].length && k < lines[j].length && lines[i][k] === lines[j][k]) k++;
      const cand = lines[i].slice(0, Math.min(k, 12)).trim();
      if (cand.length >= 3 && /^[\u1780-\u17FF]+$/.test(cand) &&
          !found.some((f) => f.name === cand || f.name.includes(cand) || cand.includes(f.name)) &&
          lines.filter((l) => l.startsWith(cand)).length >= 2) {
        found.push({ name: cand, archetype: 'male_young', mentions: script.split(cand).length - 1, firstAt: script.indexOf(cand) });
      }
    }
  }
  found.sort((a, b) => b.mentions - a.mentions || a.firstAt - b.firstAt);
  const autoRegistered: string[] = [];
  for (const f of found) {
    if (!characters.some((c) => cleanStr(c.name) === f.name)) {
      const actor: Actor = { id: `char_${hashText(f.name).toString(36)}`, name: f.name, archetype: f.archetype };
      characters.push(profileForActor(actor, cleanStr(analysis.detectedGenre) || 'general'));
      autoRegistered.push(f.name);
    }
  }
  // Protagonist first: order bible by script prominence, keep extras after.
  const rank = (c: Record<string, unknown>) => {
    const idx = found.findIndex((f) => f.name === cleanStr(c.name));
    return idx >= 0 ? idx : 999;
  };
  characters.sort((a, b) => rank(a) - rank(b));
  // Repair unresolved slide IDs (stale prior-project IDs).
  const validIds = new Set(characters.map((c) => cleanStr(c.id)));
  const byName = new Map(characters.map((c) => [cleanStr(c.name), c]));
  let repaired = 0;
  const fixedSlides = slides.map((sl) => {
    const out = { ...sl };
    const primaryName = cleanStr(sl.characterName);
    const primary = byName.get(primaryName) || characters[0];
    if (cleanStr(sl.primaryCharacterId) && !validIds.has(cleanStr(sl.primaryCharacterId))) {
      out.primaryCharacterId = primary ? cleanStr(primary.id) : '';
      repaired++;
    } else if (!cleanStr(sl.primaryCharacterId) && primary && primaryName && primaryName !== 'អ្នកនិទានរឿង') {
      out.primaryCharacterId = cleanStr(primary.id);
    }
    for (const field of ['secondaryCharacterId', 'tertiaryCharacterId'] as const) {
      if (cleanStr(sl[field]) && !validIds.has(cleanStr(sl[field]))) { out[field] = ''; repaired++; }
    }
    if (cleanStr(sl.speakerCharacterId) && !validIds.has(cleanStr(sl.speakerCharacterId))) {
      out.speakerCharacterId = cleanStr(out.primaryCharacterId) || (primary ? cleanStr(primary.id) : '');
      repaired++;
    }
    return out;
  });
  const checkText =
    'ពិនិត្យតួអង្គ៖ ' +
    (found.length
      ? found.map((f) => `${f.name} ✓ (${f.mentions} ដង)`).join(' · ')
      : characters.map((c) => `${cleanStr(c.name)} ✓`).join(' · ')) +
    (autoRegistered.length ? ` — បានចុះឈ្មោះបន្ថែម៖ ${autoRegistered.join(', ')}` : '') +
    (repaired ? ` — បានជួសជុល ID ចាស់ ${repaired} កន្លែង` : '');
  return {
    ...analysis,
    characters,
    // Speaker normalization last: narration (no quote marks) is always
    // the narrator, never a character — even after the ID repair above
    // re-pointed a dangling speaker at the visible primary.
    slides: normalizeSlideSpeakers(fixedSlides, characters),
    characterCheck: { found, autoRegistered, repairedIds: repaired },
    characterCheckText: checkText,
  };
}

export async function parseScriptAuto(
  input: ParseScriptInput
): Promise<Record<string, unknown>> {
  const local = await parseScriptFree(input);
  const apiKey = (input.apiKey ?? getStoredGeminiApiKey()).trim();
  if (!apiKey) return runCharacterCheck(local, input.script.trim());
  try {
    return runCharacterCheck(await enrichWithGemini(
      apiKey,
      input.script.trim(),
      input.genre || 'auto',
      local,
      input.onStatus
    ), input.script.trim());
  } catch (err) {
    const reason =
      err instanceof BrowserAiError ? err.message : 'Gemini មិនអាចវិភាគបានទេ។';
    return runCharacterCheck({
      ...local,
      analyzer: 'local-fallback',
      fallbackNotice: `Gemini វិភាគ Script មិនបាន (${reason}) — ប្រើការវិភាគក្នុង Browser ជំនួស ហើយរូបនឹងសាក Gemini ម្តងទៀតតាមឈុត។`,
    }, input.script.trim());
  }
}

/** Regenerate one shot: Gemini fresh production sheet when a key is saved,
 * local fresh composition otherwise / on Gemini failure. */
export async function regenerateShotAuto(
  input: RegenerateShotInput
): Promise<Record<string, unknown>> {
  const apiKey = getStoredGeminiApiKey();
  if (!apiKey) return regenerateShotFree(input);
  try {
    const slide = asRecord(input.slide);
    const bible = {
      characters: Array.isArray(input.characters) ? input.characters : [],
      locations: Array.isArray(input.locations) ? input.locations : [],
    };
    const prompt = `You are re-directing ONE shot of a Cambodian story video so it looks NEW while keeping the same story moment and the same locked characters.

Direction: «ដូចមនុស្ស» — ${HUMAN_DIRECTION}. Animal characters stay realistic animals.
The new shot MUST differ from the previous attempt: different background details/angle within the script's place, different body pose/action staging, different emotion nuance, and a different camera framing. Keep every character's face, age, hair, skin tone and clothing exactly as locked in the bible.

Return one production sheet JSON object with fields: sceneNumber, sceneTitle, location, locationId, charactersPresent (names), characterActions, facialExpressions, backgroundDescription, cameraAngle, cameraMovement, lighting, soundEffects (array), imagePrompt (complete English 16:9 photorealistic film-still prompt), imageToVideoPrompt, negativePrompt.

SLIDE: ${JSON.stringify(slide).slice(0, 6000)}
CHARACTER BIBLE: ${JSON.stringify(bible).slice(0, 6000)}`;
    const { text } = await generateStructuredWithResilience(
      apiKey,
      [{ text: prompt }],
      slideEnrichmentSchema()
    );
    const production = parseGeminiJsonObject(text);
    const imagePrompt = cleanStr(production.imagePrompt, 2400);
    if (!imagePrompt) throw new Error('Gemini returned no image prompt');
    if (!/photorealistic|real human|film still/i.test(imagePrompt)) {
      production.imagePrompt = `${imagePrompt} — ${HUMAN_DIRECTION}.`;
    }
    production.sceneNumber = (input.slideIndex ?? 0) + 1;
    return { success: true, production, analyzer: 'gemini' };
  } catch (err) {
    const local = await regenerateShotFree(input);
    const reason =
      err instanceof BrowserAiError ? err.message : 'Gemini មិនអាចបង្កើតឈុតថ្មីបានទេ។';
    return {
      ...local,
      analyzer: 'local-fallback',
      notice: `Gemini បង្កើតឈុតថ្មីមិនបាន (${reason}) — ប្រើប្លង់ក្នុង Browser ជំនួស។`,
    };
  }
}

/** Visual QC: Gemini vision when a key is saved; honest manual QC otherwise.
 * Never a fake PASS. */
export async function visualQcAuto(
  input: VisualQcInput
): Promise<Record<string, unknown>> {
  const apiKey = getStoredGeminiApiKey();
  const imageDataUrl = cleanStr(input.imageBase64, 4_000_000);
  if (!apiKey || !imageDataUrl.startsWith('data:image/')) return visualQcFree(input);
  try {
    const comma = imageDataUrl.indexOf(',');
    const mimeType = imageDataUrl.slice(5, imageDataUrl.indexOf(';')) || 'image/jpeg';
    const data = imageDataUrl.slice(comma + 1);
    const prompt = `Compare this generated scene image against the intended shot. Judge: (1) characters look like real humans (or realistic animals when the character is an animal) with natural anatomy, (2) character identity/clothing matches the bible, (3) action and emotion match, (4) background/location matches the script moment, (5) no text, watermark, cartoon/Pixar style, or deformed hands/faces.
Return JSON: { "verdict": "PASS" | "RETRY" | "MANUAL", "score": 0-100, "observedScene": "short English description of what the image actually shows", "mismatches": ["English mismatch", ...], "fixPrompt": "English corrected image prompt if RETRY, else empty" }.
SCRIPT TEXT: ${cleanStr(input.scriptText, 800)}
EXPECTED LOCATION: ${cleanStr(input.expectedLocation, 300)}
EXPECTED CHARACTER: ${cleanStr(input.expectedCharacter, 200)}
EXPECTED ACTION: ${cleanStr(input.expectedAction, 300)}
VISIBLE CHARACTERS: ${JSON.stringify(input.visibleCharacters || [])}`;
    const schema = {
      type: GeminiType.OBJECT,
      properties: {
        verdict: { type: GeminiType.STRING },
        score: { type: GeminiType.INTEGER },
        observedScene: { type: GeminiType.STRING },
        mismatches: { type: GeminiType.ARRAY, items: { type: GeminiType.STRING } },
        fixPrompt: { type: GeminiType.STRING },
      },
      required: ['verdict', 'score', 'observedScene', 'mismatches'],
    };
    const { text } = await generateStructuredWithResilience(
      apiKey,
      [{ text: prompt }, { inlineData: { mimeType, data } }],
      schema
    );
    const qc = parseGeminiJsonObject(text);
    const verdictRaw = cleanStr(qc.verdict).toUpperCase();
    return {
      verdict: verdictRaw === 'PASS' || verdictRaw === 'RETRY' ? verdictRaw : 'MANUAL',
      score: Math.max(0, Math.min(100, Number(qc.score) || 0)),
      observedScene: cleanStr(qc.observedScene, 600),
      mismatches: cleanStrArray(qc.mismatches, 10, 300),
      fixPrompt: cleanStr(qc.fixPrompt, 2400),
      analyzer: 'gemini',
    };
  } catch (err) {
    const local = await visualQcFree(input);
    const reason =
      err instanceof BrowserAiError ? err.message : 'Gemini ពិនិត្យរូបមិនបានទេ។';
    return {
      ...local,
      analyzer: 'local-fallback',
      mismatches: [
        `Gemini Visual QC មិនបាន (${reason}) — ពិនិត្យដោយភ្នែកជំនួស`,
        ...cleanStrArray(local.mismatches, 5, 300),
      ],
    };
  }
}

export async function synthesizeKhmerVoice(input: {
  text: string;
  characterArchetype?: string;
}): Promise<{ audioBase64: string; mimeType: string }> {
  const { text, characterArchetype = 'narrator' } = input;
  if (typeof text !== 'string' || !text.trim()) {
    throw new BrowserAiError('សូមបញ្ចូលអត្ថបទខ្មែរសម្រាប់បង្កើតសំឡេង។', {
      status: 400,
      code: 'TTS_TEXT_REQUIRED',
    });
  }
  if (text.length > 4000) {
    throw new BrowserAiError('អត្ថបទវែងពេកសម្រាប់ស្លាយមួយ។', {
      status: 400,
      code: 'TTS_TEXT_TOO_LONG',
    });
  }

  const safeArchetype = KHMER_NEURAL_PROFILES[characterArchetype]
    ? characterArchetype
    : 'narrator';
  const { cleanText } = sanitizeTextForSsml(text);
  if (!cleanText || !SPEAKABLE_CHAR_RE.test(cleanText)) {
    throw new BrowserAiError('អត្ថបទនេះគ្មានពាក្យសម្រាប់អានជាសំឡេងទេ។', {
      status: 400,
      code: 'TTS_TEXT_UNREADABLE',
    });
  }

  const cacheKey = `gateway-edge-km::${safeArchetype}::${cleanText}`;
  const cached = khmerVoiceCache.get(cacheKey);
  if (cached) return cached;

  const profile = KHMER_NEURAL_PROFILES[safeArchetype];
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 60_000);
  try {
    const response = await fetch(KHMER_VOICE_GATEWAY_TTS_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'audio/mpeg',
      },
      body: JSON.stringify({
        text: cleanText,
        voice: profile.voice,
        rate: ratePercentToMultiplier(profile.rate),
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      const rawText = await response.text().catch(() => '');
      let detail = rawText;
      try {
        const parsed = JSON.parse(rawText) as Record<string, unknown>;
        detail = String(parsed.detail || parsed.error || rawText);
      } catch {
        // Keep the plain-text detail.
      }
      const retryAfter = Number(response.headers.get('retry-after'));
      throw new BrowserAiError(
        response.status === 429
          ? 'ម៉ាស៊ីនសំឡេងខ្មែរកំពុងទទួលសំណើច្រើនបណ្តោះអាសន្ន។ សូមរង់ចាំបន្តិច ហើយសាកល្បងម្តងទៀត។'
          : 'មិនអាចបង្កើតសំឡេងខ្មែរបានបណ្តោះអាសន្ន។ សូមពិនិត្យអ៊ីនធឺណិត ហើយសាកល្បងម្តងទៀត។',
        {
          status: response.status || 502,
          code: 'KHMER_VOICE_GATEWAY_FAILED',
          quotaType: response.status === 429 ? 'minute' : undefined,
          retryAfterSeconds:
            Number.isFinite(retryAfter) && retryAfter > 0
              ? Math.min(65, Math.ceil(retryAfter))
              : detail
                ? extractRetrySeconds(detail)
                : undefined,
        }
      );
    }

    const buffer = await response.arrayBuffer();
    if (buffer.byteLength < 100) {
      throw new BrowserAiError(
        'ម៉ាស៊ីនសំឡេងខ្មែរបានបញ្ជូនឯកសារសំឡេងទទេ។ សូមសាកល្បងម្តងទៀត។',
        { status: 502, code: 'KHMER_VOICE_EMPTY_AUDIO' }
      );
    }

    const payload = {
      audioBase64: arrayBufferToBase64(buffer),
      mimeType: response.headers.get('content-type')?.split(';')[0] || 'audio/mpeg',
    };
    if (khmerVoiceCache.size >= 60) {
      const oldestKey = khmerVoiceCache.keys().next().value;
      if (oldestKey) khmerVoiceCache.delete(oldestKey);
    }
    khmerVoiceCache.set(cacheKey, payload);
    return payload;
  } catch (err) {
    if (err instanceof BrowserAiError) throw err;
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new BrowserAiError(
        'ម៉ាស៊ីនសំឡេងខ្មែរចំណាយពេលយូរពេក។ សូមសាកល្បងម្តងទៀត។',
        { status: 408, code: 'KHMER_VOICE_TIMEOUT', cause: err }
      );
    }
    throw new BrowserAiError(
      'មិនអាចភ្ជាប់ទៅម៉ាស៊ីនសំឡេងខ្មែរបានទេ។ សូមពិនិត្យអ៊ីនធឺណិត ហើយសាកល្បងម្តងទៀត។',
      { status: 0, code: 'KHMER_VOICE_NETWORK_ERROR', cause: err }
    );
  } finally {
    window.clearTimeout(timeout);
  }
}
