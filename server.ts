import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import { MsEdgeTTS, OUTPUT_FORMAT } from 'msedge-tts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

// Standard module-scope client for text & structured JSON tasks (gemini-4-hydrogen)
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

// Dedicated module-scope TTS client using v1beta as required by Gemini 3.8 TTS
const ttsAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

const ALLOWED_VOICES = new Set(['Charon', 'Kore', 'Fenrir', 'Puck', 'Zephyr']);

// In-memory LRU cache to avoid redundant TTS API calls and protect Free Tier RPM quota
const ttsCache = new Map<string, { audioBase64: string; mimeType: string }>();
const MAX_CACHE_ENTRIES = 60;

// Cached base64 of the user's attached 4-character reference turnaround sheet for multimodal Vision QC
let cachedHotelRefSheetBase64: string | null | undefined = undefined;
function getHotelReferenceSheetBase64(): string | null {
  if (cachedHotelRefSheetBase64 !== undefined) return cachedHotelRefSheetBase64;
  try {
    const refPath = path.join(
      __dirname,
      'public',
      'assets',
      'aistudio',
      'file_00000000f9c48211942a63dc9b14bebb_32d93c27.png'
    );
    if (fs.existsSync(refPath)) {
      cachedHotelRefSheetBase64 = fs.readFileSync(refPath).toString('base64');
    } else {
      cachedHotelRefSheetBase64 = null;
    }
  } catch {
    cachedHotelRefSheetBase64 = null;
  }
  return cachedHotelRefSheetBase64;
}

const ARCHETYPE_CAST_STYLE: Record<
  string,
  { speakerGroup: 'MaleCast' | 'FemaleCast'; singleVoice: string; style: string }
> = {
  narrator: {
    speakerGroup: 'MaleCast',
    singleVoice: 'Charon',
    style:
      'Speak fluent Khmer (Cambodian) in a clear, steady, engaging professional narrator voice with natural pacing',
  },
  male_young: {
    speakerGroup: 'MaleCast',
    singleVoice: 'Puck',
    style:
      'Speak fluent Khmer (Cambodian) in the natural voice of a 22-year-old young Cambodian man, clear youthful tone',
  },
  male_old: {
    speakerGroup: 'MaleCast',
    singleVoice: 'Fenrir',
    style:
      'Speak fluent Khmer (Cambodian) in the deep, seasoned voice of a 65-year-old elderly Cambodian man',
  },
  female_young: {
    speakerGroup: 'FemaleCast',
    singleVoice: 'Zephyr',
    style:
      'Speak fluent Khmer (Cambodian) in the natural, bright, expressive voice of a 22-year-old young Cambodian woman',
  },
  female_old: {
    speakerGroup: 'FemaleCast',
    singleVoice: 'Kore',
    style:
      'Speak fluent Khmer (Cambodian) in the warm, weathered voice of a 68-year-old elderly Cambodian grandmother',
  },
  child: {
    speakerGroup: 'FemaleCast',
    singleVoice: 'Zephyr',
    style:
      'Speak fluent Khmer (Cambodian) in the bright, high-pitched, innocent voice of a 7-year-old Cambodian child',
  },
  ghost_female: {
    speakerGroup: 'FemaleCast',
    singleVoice: 'Kore',
    style:
      'Speak fluent Khmer (Cambodian) in a chilling, eerie, cold ghostly female whisper-like voice full of haunting sorrow',
  },
  king: {
    speakerGroup: 'MaleCast',
    singleVoice: 'Fenrir',
    style:
      'Speak fluent Khmer (Cambodian) in a majestic, deep, commanding royal Cambodian King voice with noble dignity',
  },
  queen: {
    speakerGroup: 'FemaleCast',
    singleVoice: 'Kore',
    style:
      'Speak fluent Khmer (Cambodian) in a graceful, gentle, regal Cambodian Queen or Princess voice full of warmth and poise',
  },
  monster_giant: {
    speakerGroup: 'MaleCast',
    singleVoice: 'Fenrir',
    style:
      'Speak fluent Khmer (Cambodian) in a booming, thunderous, intimidating giant Yaksha or monster voice',
  },
};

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

function buildCompactEdgeSsml(
  voice: string,
  lang: string,
  text: string,
  rate?: string,
  pitch?: string
): string {
  if (rate && pitch) {
    return `<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="${lang}"><voice name="${voice}"><prosody pitch="${pitch}" rate="${rate}" volume="+0%">${text}</prosody></voice></speak>`;
  }
  return `<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="${lang}"><voice name="${voice}"><prosody pitch="+0Hz" rate="+0%" volume="+0%">${text}</prosody></voice></speak>`;
}

async function synthesizeSingleEdgeAttempt(
  voice: string,
  ssml: string,
  timeoutMs: number
): Promise<Buffer> {
  const tts = new MsEdgeTTS({
    connectionTimeoutMs: 5500,
    synthesisTimeoutMs: timeoutMs,
  });
  let timer: ReturnType<typeof setTimeout> | null = null;
  try {
    const attemptPromise = (async () => {
      await tts.setMetadata(
        voice,
        OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3
      );
      const { audioStream } = tts.rawToStream(ssml);
      // Prevent Node unhandled 'error' event if close() destroys stream after timeout/race-loss
      audioStream.on('error', () => {});
      const chunks: Buffer[] = [];
      for await (const chunk of audioStream) {
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
      }
      const combined = Buffer.concat(chunks);
      if (combined.length === 0) {
        throw new Error('Empty audio buffer returned');
      }
      return combined;
    })();

    const timeoutPromise = new Promise<never>((_, reject) => {
      timer = setTimeout(() => {
        try {
          tts.close();
        } catch {
          // Ignore close errors
        }
        reject(new Error('Khmer neural TTS timed out'));
      }, timeoutMs);
    });

    const result = await Promise.race([attemptPromise, timeoutPromise]);
    if (timer) clearTimeout(timer);
    try {
      tts.close();
    } catch {
      // Ignore close errors
    }
    return result;
  } catch (err) {
    if (timer) clearTimeout(timer);
    try {
      tts.close();
    } catch {
      // Ignore close errors
    }
    throw err;
  }
}

async function synthesizeKhmerNeural(
  text: string,
  archetype: string
): Promise<{ audioBase64: string; mimeType: string }> {
  const { cleanText, isKhmer } = sanitizeTextForSsml(text);
  if (!cleanText || !SPEAKABLE_CHAR_RE.test(cleanText)) {
    throw new Error('No speakable text after sanitization');
  }

  const profile = KHMER_NEURAL_PROFILES[archetype] || KHMER_NEURAL_PROFILES.narrator;
  const isFemaleVoice = profile.voice.includes('Sreymom');
  const primaryVoice = isKhmer
    ? profile.voice
    : isFemaleVoice
    ? 'en-US-AriaNeural'
    : 'en-US-AndrewNeural';
  const alternateVoice = isKhmer
    ? isFemaleVoice
      ? 'km-KH-PisethNeural'
      : 'km-KH-SreymomNeural'
    : isFemaleVoice
    ? 'en-US-AndrewNeural'
    : 'en-US-AriaNeural';
  const lang = isKhmer ? 'km-KH' : 'en-US';
  const ATTEMPT_TIMEOUT_MS = 8500;
  const MAX_ROUNDS = 4;

  let lastErr: unknown = null;
  for (let round = 0; round < MAX_ROUNDS; round++) {
    const useVoice = round === MAX_ROUNDS - 1 ? alternateVoice : primaryVoice;
    const useProsody = round < 2;
    const ssmlPrimary = buildCompactEdgeSsml(
      useVoice,
      lang,
      cleanText,
      useProsody ? profile.rate : undefined,
      useProsody ? profile.pitch : undefined
    );
    const ssmlNeutral = buildCompactEdgeSsml(useVoice, lang, cleanText);

    try {
      // Race 2 parallel Edge WebSocket connections so random Edge node drops (~30%) never stall or fail the slide
      const combined = await Promise.any([
        synthesizeSingleEdgeAttempt(useVoice, ssmlPrimary, ATTEMPT_TIMEOUT_MS),
        synthesizeSingleEdgeAttempt(
          useVoice,
          round === 0 ? ssmlPrimary : ssmlNeutral,
          ATTEMPT_TIMEOUT_MS
        ),
      ]);

      if (combined.length > 0) {
        return {
          audioBase64: combined.toString('base64'),
          mimeType: 'audio/mpeg',
        };
      }
    } catch (err) {
      lastErr =
        err instanceof AggregateError && err.errors.length > 0
          ? err.errors[0]
          : err;
      const delayMs = 200 + round * 250;
      await new Promise((r) => setTimeout(r, delayMs));
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error('Khmer neural TTS failed');
}

function extractRetrySeconds(rawMessage: string): number {
  const retryMatch =
    rawMessage.match(/Please retry in\s+([0-9.]+)s/i) ||
    rawMessage.match(/"retryDelay"\s*:\s*"([0-9.]+)s"/i);
  if (retryMatch) {
    const parsed = Number(retryMatch[1]);
    if (Number.isFinite(parsed) && parsed > 0) {
      return Math.min(65, Math.ceil(parsed) + 1);
    }
  }
  return 20;
}

function handleApiError(res: express.Response, err: unknown, fallbackKm: string) {
  const rawMessage = err instanceof Error ? err.message : String(err ?? '');
  const statusCode =
    typeof (err as { status?: number })?.status === 'number'
      ? (err as { status: number }).status
      : rawMessage.includes('429') || rawMessage.includes('RESOURCE_EXHAUSTED')
      ? 429
      : rawMessage.includes('403') || rawMessage.includes('PERMISSION_DENIED')
      ? 403
      : 500;

  if (statusCode === 429) {
    const isDailyLimit =
      /PerDay|requests per day|24528s|\d+h\d+m/i.test(rawMessage);
    if (isDailyLimit) {
      res.status(429).json({
        code: 429,
        quotaType: 'daily',
        retryAfterSeconds: 0,
        error:
          'ដែនកំណត់បង្កើតសំឡេង AI ប្រចាំថ្ងៃលើ Free Tier (១០ ដង/ថ្ងៃ) បានពេញហើយ។ សូមភ្ជាប់ API Key បង់ប្រាក់ក្នុង Settings > Secrets ឬចុចបើក «សំឡេង Khmer លើទូរស័ព្ទ» ខាងក្រោមដើម្បីស្តាប់ភ្លាមៗ។',
      });
      return;
    }

    const retryAfterSeconds = extractRetrySeconds(rawMessage);
    res.status(429).json({
      code: 429,
      quotaType: 'minute',
      retryAfterSeconds,
      error: `ដែនកំណត់បង្កើតសំឡេងប្រចាំនាទីពេញបណ្តោះអាសន្ន។ សូមរង់ចាំ ${retryAfterSeconds} វិនាទី ឬជ្រើសរើស API Key បង់ប្រាក់ក្នុង Settings > Secrets។`,
    });
    return;
  }

  if (statusCode === 403 || rawMessage.includes('API_KEY_INVALID')) {
    res.status(403).json({
      code: 403,
      error: 'API Key មិនត្រឹមត្រូវ ឬគ្មានសិទ្ធិប្រើប្រាស់។ សូមពិនិត្យក្នុង Settings > Secrets។',
    });
    return;
  }

  if (statusCode === 503 || rawMessage.includes('503') || rawMessage.includes('UNAVAILABLE')) {
    res.status(503).json({
      code: 503,
      error:
        'ម៉ាស៊ីន AI កំពុងមានអ្នកប្រើប្រាស់ច្រើនបណ្តោះអាសន្ន។ សូមរង់ចាំ ២-៣ វិនាទី ហើយចុចសាកល្បងម្តងទៀត។',
    });
    return;
  }

  console.error('Gemini API error:', rawMessage);
  res.status(500).json({ code: 500, error: fallbackKm });
}

// Resilient structured JSON helper: automatically retries transient 503/500/429 spikes across gemini-4-hydrogen & gemini-3.5-flash-lite
async function generateStructuredWithResilience(
  contents: unknown,
  responseSchema: Record<string, unknown>,
  preferThinking = true,
  fallbackSchema?: Record<string, unknown>
) {
  const attempts: Array<{ model: string; thinking: boolean; delayMs: number; useLean?: boolean }> = [
    { model: 'gemini-4-hydrogen', thinking: preferThinking, delayMs: 0 },
    { model: 'gemini-3.5-flash-lite', thinking: false, delayMs: 450, useLean: Boolean(fallbackSchema) },
    { model: 'gemini-4-hydrogen', thinking: false, delayMs: 1200, useLean: Boolean(fallbackSchema) },
    { model: 'gemini-3.5-flash-lite', thinking: false, delayMs: 2200, useLean: Boolean(fallbackSchema) },
    { model: 'gemini-4-hydrogen', thinking: false, delayMs: 3200, useLean: Boolean(fallbackSchema) },
  ];

  let activeSchema = responseSchema;
  let lastErr: unknown = null;
  for (const step of attempts) {
    if (step.delayMs > 0) {
      await new Promise((r) => setTimeout(r, step.delayMs));
    }
    const schemaToUse = step.useLean && fallbackSchema ? fallbackSchema : activeSchema;
    try {
      return await ai.models.generateContent({
        model: step.model,
        contents: contents as never,
        config: {
          ...(step.thinking ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } } : {}),
          responseMimeType: 'application/json',
          responseSchema: schemaToUse,
        },
      });
    } catch (err: unknown) {
      lastErr = err;
      const msg = err instanceof Error ? err.message : String(err);
      console.warn(`Gemini attempt (${step.model}) failed:`, msg.slice(0, 220));
      if (msg.includes('API_KEY_INVALID') || msg.includes('PERMISSION_DENIED')) {
        throw err;
      }
      if (
        (msg.includes('INVALID_ARGUMENT') || msg.includes('too many states') || msg.includes('400')) &&
        fallbackSchema &&
        activeSchema !== fallbackSchema
      ) {
        console.warn('Switching to lean fallback responseSchema due to schema state budget.');
        activeSchema = fallbackSchema;
      }
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error('Gemini unavailable after retries');
}

// Deterministic Khmer 3D Script Director fallback: guarantees Auto Generate NEVER fails during transient Gemini 503 spikes
function buildDeterministicKhmerScriptFallback(
  script: string,
  requestedGenre: string,
  lockedChars: Array<Record<string, unknown>>
) {
  const rawLines = script
    .split(/\n+/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0)
    .slice(0, 28);
  const fullText = rawLines.join('\n');

  const detectedGenre =
    requestedGenre && requestedGenre !== 'auto'
      ? requestedGenre
      : /ខ្មោច|វិញ្ញាណ|បន្ទប់លេខ|សណ្ឋាគារ|កញ្ចក់|អាថ៌កំបាំង|រន្ធត់/.test(fullText)
      ? 'horror'
      : /ព្រះមហាក្សត្រ|ព្រះរាជ|ប្រាសាទ|អង្គរ|យក្ស|រឿងព្រេង|ភូមិ/.test(fullText)
      ? 'khmer-folktale'
      : /មេរៀន|សាលារៀន|លោកគ្រូ|អ្នកគ្រូ|សិស្ស|រៀន|គន្លឹះ/.test(fullText)
      ? 'education'
      : /ស្នេហា|ស្រឡាញ់|គូស្នេហ៍|កាហ្វេ/.test(fullText)
      ? 'romance'
      : 'general';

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

  const detectActorsInLine = (line: string) => {
    const found: Array<{ id: string; name: string; archetype: string }> = [];
    const pushUnique = (item: { id: string; name: string; archetype: string }) => {
      if (!found.some((f) => f.id === item.id)) found.push(item);
    };

    const g1 = lockedById.get('CHAR_01_HOTEL_GRANDPA');
    const g2 = lockedById.get('CHAR_02_VISAL');
    const g3 = lockedById.get('CHAR_03_HOTEL_MAID');
    const g4 = lockedById.get('CHAR_04_FEMALE_GHOST');

    if (/តា\s*សណ្ឋាគារ|ម្ចាស់សណ្ឋាគារ|លោកតាចាស់|លោកតា/.test(line)) {
      pushUnique({
        id: g1 ? String(g1.id) : 'char_grandpa',
        name: g1 ? String(g1.name) : 'លោកតា',
        archetype: 'male_old',
      });
    }
    if (/វិសាល|ក្មេងប្រុស/.test(line)) {
      pushUnique({
        id: g2 ? String(g2.id) : 'char_visal',
        name: g2 ? String(g2.name) : 'វិសាល',
        archetype: 'child',
      });
    }
    if (/អ្នកបម្រើ|ស្ត្រីបម្រើ|បុគ្គលិកសម្អាត/.test(line)) {
      pushUnique({
        id: g3 ? String(g3.id) : 'char_maid',
        name: g3 ? String(g3.name) : 'អ្នកបម្រើសណ្ឋាគារ',
        archetype: 'female_young',
      });
    }
    if (/ខ្មោចស្រី|ខ្មោចស្ត្រី|ខ្មោច|វិញ្ញាណ|អារក្សវិញ្ញាណ|ស្ត្រីក្នុងកញ្ចក់/.test(line)) {
      pushUnique({
        id: g4 ? String(g4.id) : 'char_ghost',
        name: g4 ? String(g4.name) : 'ខ្មោចស្រី',
        archetype: 'ghost_female',
      });
    }
    if (found.length === 0) {
      if (/ម្តាយ|ម្ដាយ|ម៉ែ|យាយ/.test(line)) {
        pushUnique({ id: 'char_mother', name: 'ម្តាយ', archetype: 'female_old' });
      }
      if (/ឪពុក|ប៉ា/.test(line)) {
        pushUnique({ id: 'char_father', name: 'ឪពុក', archetype: 'male_old' });
      }
      if (/សុខ/.test(line)) {
        pushUnique({ id: 'char_sok', name: 'សុខ', archetype: 'male_young' });
      }
      if (/ព្រះមហាក្សត្រ|ស្តេច|ស្ដេច/.test(line)) {
        pushUnique({ id: 'char_king', name: 'ព្រះមហាក្សត្រ', archetype: 'king' });
      }
      if (/ព្រះរាជធីតា|ម្ចាស់ក្សត្រី|ព្រះមហាក្សត្រី/.test(line)) {
        pushUnique({ id: 'char_queen', name: 'ព្រះរាជធីតា', archetype: 'queen' });
      }
      if (/យក្ស|បិសាច/.test(line)) {
        pushUnique({ id: 'char_giant', name: 'យក្ស', archetype: 'monster_giant' });
      }
    }
    return found;
  };

  const detectSceneId = (line: string, prevScene: string) => {
    if (/កញ្ចក់/.test(line)) return isHorror ? 'mirror-ghost' : 'bedroom';
    if (/ទ្វារ|បន្ទប់លេខ\s*៧|បន្ទប់លេខ7|គោះទ្វារ/.test(line)) return 'door-room-7';
    if (/សាលសណ្ឋាគារ|តុទទួលភ្ញៀវ|ពាក់កណ្តាលយប់/.test(line)) return 'lobby-midnight';
    if (/សណ្ឋាគារ/.test(line)) return 'old-hotel';
    if (/ផ្ទះបាយ|ដាំបាយ|ចម្អិន|ឆ្នាំង|ធ្វើម្ហូប|តុបាយ/.test(line)) return 'kitchen-dining';
    if (/បន្ទប់ដេក|គ្រែ|ដេក|ភួយ|ភ្ញាក់/.test(line)) return 'bedroom';
    if (/ផ្សារ|លក់ដូរ/.test(line)) return 'market-street';
    if (/វត្ត|ព្រះវិហារ/.test(line)) return 'temple-pagoda';
    if (/ស្ទឹង|ទន្លេ|បឹង/.test(line)) return 'river-pond';
    if (/ព្រៃភ្នំ|ទឹកជ្រោះ/.test(line)) return 'mountain-forest';
    if (/ប្រាសាទ|អង្គរ/.test(line)) return 'angkor-temple';
    if (/ព្រះបរមរាជវាំង|រាជវាំង/.test(line)) return 'royal-palace';
    if (/សាលារៀន|ថ្នាក់រៀន|បណ្ណាល័យ/.test(line)) return 'classroom-library';
    if (/កាហ្វេ/.test(line)) return 'cozy-cafe';
    if (/សួន|ផ្កា/.test(line)) return 'park-garden';
    if (/ភូមិ|ស្រែ/.test(line)) return 'khmer-village';
    return prevScene || (isHorror ? 'old-hotel' : 'khmer-village');
  };

  const detectActionAndEmotion = (line: string, arch: string) => {
    if (/ដេក|គ្របភួយ|លង់លក់/.test(line)) return { action: 'sleep', posture: 'lie-bed', emotion: 'sleepy', prop: 'blanket-bed' };
    if (/ដាំបាយ|ចម្អិន|ឆ្នាំង|ធ្វើម្ហូប/.test(line)) return { action: 'cook', posture: 'stand', emotion: 'happy', prop: 'cooking-pot' };
    if (/រត់|ប្រញាប់/.test(line)) return { action: 'run', posture: 'stand', emotion: isHorror ? 'scared' : 'surprised', prop: 'none' };
    if (/ស្រែក|ភ័យ|ញ័រ|រន្ធត់|ជួយផង/.test(line)) return { action: 'scared', posture: 'stand', emotion: 'scared', prop: 'none' };
    if (/ខឹង|ស្តីបន្ទោស|ជេរ/.test(line)) return { action: 'angry', posture: 'stand', emotion: 'angry', prop: 'none' };
    if (/យំ|ទឹកភ្នែក/.test(line)) return { action: 'cry', posture: 'stand', emotion: 'cry', prop: 'none' };
    if (/គោះទ្វារ|គោះ/.test(line)) return { action: 'knock', posture: 'stand', emotion: 'surprised', prop: 'none' };
    if (/សំពះ/.test(line)) return { action: 'sampeah', posture: 'stand', emotion: 'happy', prop: 'none' };
    if (/ប្រយុទ្ធ|ដាវ/.test(line)) return { action: 'fight', posture: 'stand', emotion: 'angry', prop: 'sword' };
    if (arch === 'ghost_female') return { action: 'scared', posture: 'float', emotion: 'angry', prop: 'none' };
    return { action: 'talk', posture: 'stand', emotion: isHorror ? 'scared' : 'neutral', prop: 'none' };
  };

  const charRegistry = new Map<string, Record<string, unknown>>();
  for (const lc of lockedChars) {
    if (typeof lc.id === 'string') {
      const appObj = (lc.appearance && typeof lc.appearance === 'object' ? lc.appearance : lc) as Record<string, unknown>;
      charRegistry.set(lc.id, {
        ...lc,
        archetype: String(lc.archetype || appObj.archetype || 'narrator'),
        costume: String(appObj.costume || lc.costume || 'modern'),
        primaryColor: String(appObj.primaryColor || '#2563EB'),
        accentColor: String(appObj.accentColor || '#F59E0B'),
        hairColor: String(appObj.hairColor || '#16161a'),
      });
    }
  }

  let currentScene = isHorror ? 'old-hotel' : 'khmer-village';
  let lastSpeaker: { id: string; name: string; archetype: string } | null = null;
  const slides = rawLines.map((line, idx) => {
    const isTitle = idx === 0 && rawLines.length > 1 && line.length <= 58 && !/[«»""៖]/.test(line);
    currentScene = detectSceneId(line, currentScene);
    const actors = detectActorsInLine(line);
    const hasSpokenQuote = /[«»"“”]/.test(line);
    const beforeQuote = hasSpokenQuote ? line.split(/[«"“]/)[0] || '' : '';

    // Determine dialogue speaker separately from visible acting characters
    let speakerRole: 'character' | 'narrator' = hasSpokenQuote ? 'character' : 'narrator';
    let speakerActor: { id: string; name: string; archetype: string } | null = null;

    if (hasSpokenQuote) {
      const preActors = detectActorsInLine(beforeQuote);
      speakerActor = preActors[0] || actors[0] || lastSpeaker;
      if (speakerActor) {
        lastSpeaker = speakerActor;
      } else {
        speakerRole = 'narrator';
      }
    }

    const visibleActors = actors.filter((a) => a.archetype !== 'narrator');
    if (speakerActor && !visibleActors.some((a) => a.id === speakerActor!.id)) {
      visibleActors.unshift(speakerActor);
    }

    const primary = visibleActors[0] || null;
    const secondary = visibleActors[1] || null;
    const tertiary = visibleActors[2] || null;

    for (const actor of [primary, secondary, tertiary]) {
      if (actor && actor.archetype !== 'narrator' && !charRegistry.has(actor.id)) {
        charRegistry.set(actor.id, {
          id: actor.id,
          name: actor.name,
          archetype: actor.archetype,
          costume: isHorror && actor.archetype === 'ghost_female' ? 'horror-ghost' : 'modern',
          primaryColor: '#2563EB',
          accentColor: '#F59E0B',
          hairColor: '#18181B',
        });
      }
    }

    const act = detectActionAndEmotion(line, primary?.archetype || 'narrator');
    const isMirrorHaunt = /កញ្ចក់/.test(line) && /ខ្មោច|អណ្ដែត|វិញ្ញាណ/.test(line);
    const isHoldHandsRun = /កាន់ដៃ/.test(line) && /រត់/.test(line);
    const hasPartner = Boolean(secondary);
    const hasThree = Boolean(secondary && tertiary);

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
      secondaryAction: hasPartner ? (isHoldHandsRun ? 'run' : isHorror ? 'scared' : 'talk') : 'none',
      tertiaryAction: hasThree ? (isHorror ? 'scared' : 'talk') : 'none',
      stageDirection: {
        primary: {
          posture: isMirrorHaunt && primary?.archetype === 'ghost_female' ? 'float' : act.posture,
          movement: act.action === 'run' || isHoldHandsRun ? 'run-across' : 'still',
          armGesture: hasPartner ? 'point-at-partner' : 'natural',
          headGesture: hasPartner ? 'look-partner' : 'look-camera',
          emotion: act.emotion,
          prop: /បោស|សម្អាត/.test(line) ? 'broom' : act.prop,
          vfx: act.action === 'sleep' ? 'zzz' : act.action === 'cry' ? 'tears' : 'none',
        },
        ...(hasPartner
          ? {
              secondary: {
                posture: 'stand',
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
        timeOfDay: isHorror ? 'night' : 'morning',
        weather: isHorror ? 'mist' : 'clear',
        interaction: isMirrorHaunt
          ? 'mirror-haunt'
          : isHoldHandsRun
          ? 'hold-hands-run'
          : hasPartner
          ? 'face-each-other'
          : 'none',
      },
      cameraShot: isTitle
        ? 'wide-stage'
        : isMirrorHaunt || isHoldHandsRun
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
      cameraMotion: isHorror && act.action === 'scared' ? 'horror-shake' : idx % 2 === 0 ? 'zoom-in' : 'pan-right',
      colorGrade: isHorror ? (primary?.archetype === 'ghost_female' ? 'cold-moon' : 'warm-hotel') : 'natural',
      sfx: isHorror
        ? /គោះ/.test(line)
          ? 'knock'
          : primary.archetype === 'ghost_female'
          ? 'whisper'
          : act.action === 'scared'
          ? 'sting'
          : 'none'
        : 'none',
      isTitleCard: isTitle,
      production: {
        sceneNumber: idx + 1,
        sceneTitle: `ឈុតទី ${idx + 1}: ${isTitle ? line.slice(0, 32) : primary?.name || 'ឈុតរឿង'}`,
      },
    };
  });

  return {
    title: rawLines[0]?.slice(0, 48) || 'គម្រោងវីដេអូថ្មី',
    detectedGenre,
    recommendedAmbientMood,
    characters: Array.from(charRegistry.values()),
    locations: [],
    slides,
    fallbackUsed: true,
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '4mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  // 0. Free Unlimited Khmer Neural TTS (Male Piseth / Female Sreymom + 10 character profiles + automatic Gemini TTS failover)
  app.post('/api/tts-khmer-free', async (req, res) => {
    try {
      const { text, characterArchetype = 'narrator' } = req.body ?? {};
      if (typeof text !== 'string' || !text.trim()) {
        res.status(400).json({ error: 'សូមបញ្ចូលអត្ថបទខ្មែរសម្រាប់បង្កើតសំឡេង។' });
        return;
      }
      if (text.length > 4000) {
        res.status(400).json({ error: 'អត្ថបទវែងពេកសម្រាប់ស្លាយមួយ។' });
        return;
      }

      const safeArchetype =
        typeof characterArchetype === 'string' && KHMER_NEURAL_PROFILES[characterArchetype]
          ? characterArchetype
          : 'narrator';

      const cacheKey = `edge-km::${safeArchetype}::${text.trim()}`;
      const cached = ttsCache.get(cacheKey);
      if (cached) {
        res.json({ ...cached, cached: true });
        return;
      }

      let payload: { audioBase64: string; mimeType: string };
      try {
        payload = await synthesizeKhmerNeural(text, safeArchetype);
      } catch (edgeErr: unknown) {
        // Resilient automatic failover to Gemini Flash Lite TTS if Edge WebSocket drops all retries
        if (process.env.GEMINI_API_KEY) {
          const archMeta = ARCHETYPE_CAST_STYLE[safeArchetype] || ARCHETYPE_CAST_STYLE.narrator;
          const fallbackRes = await ttsAi.models.generateContent({
            model: 'gemini-3.8-flash-lite-tts',
            contents: [
              {
                role: 'user',
                parts: [
                  {
                    text: text.trim(),
                    speechMetadata: { style: archMeta.style },
                  },
                ],
              },
            ],
            config: {
              responseModalities: ['AUDIO'],
              speechConfig: {
                voiceConfig: {
                  prebuiltVoiceConfig: { voiceName: archMeta.singleVoice },
                },
              },
            },
          });
          const inlineData = fallbackRes.candidates?.[0]?.content?.parts?.[0]?.inlineData;
          if (!inlineData?.data) {
            throw edgeErr;
          }
          payload = {
            audioBase64: inlineData.data,
            mimeType: inlineData.mimeType || 'audio/wav',
          };
        } else {
          throw edgeErr;
        }
      }

      if (ttsCache.size >= MAX_CACHE_ENTRIES) {
        const oldestKey = ttsCache.keys().next().value;
        if (oldestKey) ttsCache.delete(oldestKey);
      }
      ttsCache.set(cacheKey, payload);

      res.json(payload);
    } catch (err: unknown) {
      console.warn(
        'Khmer Neural TTS unavailable after retries:',
        err instanceof Error ? err.message : String(err)
      );
      res.status(502).json({
        error: 'មិនអាចបង្កើតសំឡេងខ្មែរ Neural បានបណ្តោះអាសន្ន។ សូមសាកល្បងម្តងទៀត។',
      });
    }
  });

  // 1. Universal Khmer Script Analyzer -> works for ANY genre (general, education, motivation, romance, comedy, horror)
  app.post('/api/parse-script', async (req, res) => {
    try {
      const { script, genre = 'auto', lockedCharacters = [] } = req.body ?? {};
      if (typeof script !== 'string' || !script.trim()) {
        res.status(400).json({ error: 'សូមបញ្ចូលអត្ថបទ Script រឿងជាមុនសិន។' });
        return;
      }

      if (!process.env.GEMINI_API_KEY) {
        res.status(500).json({
          error:
            'មិនទាន់មាន GEMINI_API_KEY ទេ។ សូមពិនិត្យ API Key នៅក្នុង Settings > Secrets។',
        });
        return;
      }

      const normalizedLockedChars: Array<Record<string, unknown>> = Array.isArray(lockedCharacters)
        ? lockedCharacters.filter(
            (c): c is Record<string, unknown> =>
              Boolean(c && typeof c === 'object' && typeof (c as Record<string, unknown>).id === 'string')
          )
        : [];

      const lockedCastSection =
        normalizedLockedChars.length > 0
          ? `\nLOCKED CHARACTER REFERENCE REGISTRY (MANDATORY — NEVER INVENT NEW CHARACTERS OR CHANGE FACES/HAIR/OUTFITS FOR THESE ROLES):
Whenever the script mentions any of these characters (or their roles), you MUST reuse their EXACT "id", "name", "archetype", "costume", "hairstyle", "clothing", "primaryColor", "accentColor", and "hairColor" in "characters[]", on EVERY slide's "primaryCharacterId" / "secondaryCharacterId", and inside every "production.imagePrompt":
${normalizedLockedChars
  .map((c) => {
    const appObj = (c.appearance && typeof c.appearance === 'object' ? c.appearance : c) as Record<string, unknown>;
    return `- ID="${String(c.id)}" | Name="${String(c.name)}" | Archetype="${String(c.archetype || appObj.archetype || 'narrator')}" | Costume="${String(appObj.costume || c.costume || 'modern')}" | Hair="${String(c.hairstyle || '')}" | Clothing="${String(c.clothing || '')}" | Colors=(${String(appObj.primaryColor || '#2563EB')}, ${String(appObj.accentColor || '#F59E0B')}, hair=${String(appObj.hairColor || '#16161a')})`;
  })
  .join('\n')}
CRITICAL: Preserve these exact Character IDs across ALL scenes. Never create duplicate IDs or invent new outfits for locked characters!\n`
          : '';

      const genreGuidance =
        typeof genre === 'string' && genre !== 'auto'
          ? `User explicitly selected story genre: "${genre}". Adapt ALL 3D cartoon characters, costumes, environments, actions, lighting, colorGrade, sfx, voiceStyle, and recommendedAmbientMood to this genre.`
          : 'Auto-detect the story genre accurately after reading the ENTIRE script: "khmer-folktale" (Cambodian legend, village folktale, Angkor temple, Khmer king/queen/yaksha), "horror" (ghost, haunted house, scary mystery, monsters), "romance" (love story, couple, emotional drama), "education" (school, teacher, student, lesson, facts), "fantasy" (magic kingdom, wizards, giants, enchanted forest), "comedy" (funny, humorous, lighthearted), "action" (adventure, chase, battle, hero fight), "motivation" (inspiration, business, quotes), or "general" (everyday life story).';

      const parsePrompt = `You are a Professional 3D Animation Film Director, Script Supervisor, Character Designer, Environment Designer, Cinematographer, and AI Animation Automation Engineer.
Read the ENTIRE user script carefully BEFORE designing characters, locations, or dividing scenes, and produce a complete, coherent, chronological 16:9 HIGH-QUALITY 3D CARTOON ANIMATION production package (NEVER real-life human video style).

${genreGuidance}
${lockedCastSection}
CRITICAL MASTER PRODUCTION RULES:
1. ZERO-OMISSION CHRONOLOGICAL SCRIPT FIDELITY:
   - NEVER summarize or skip ANY part of the original script.
   - NEVER invent new dialogue unless explicitly requested.
   - NEVER change the story sequence and NEVER omit any character.
   - EVERY slide's 3D location, visible characters, physical action, facial expression, and prompts MUST directly match what is actually written in that beat of the script.
   - If the script is in Khmer, keep ALL "text", "title", and "characterName" values in pure Khmer script (NEVER mix Thai or English into Khmer names) and preserve authentic Cambodian cultural context!
   - Split into separate shots whenever the speaking character, acting subject, or location changes so each shot has exact single-speaker lip-sync and voice (1 to 3 shots for short single-sentence prompts without inventing dialogue; up to 28 shots for full stories; include every single line of the script).
   - EXPLICIT TITLE CARD RULE ("isTitleCard"): Set "isTitleCard": true ONLY when a slide is genuinely a standalone story title or chapter heading line. If the script begins directly with a story scene, narration, or dialogue, set "isTitleCard": false even on Slide 1!

2. CHARACTER PROFILES & STRICT IDENTITY LOCK ("characters" array):
   - First, identify EVERY character in the script and create a complete Character Profile ONCE in "characters[]" with a stable unique "id" (e.g. "char_sok", "char_mother").
   - Fill EVERY profile field: "age", "gender", "faceDescription", "hairstyle", "clothing", "bodyProportions", "skinTone", "personality", and a detailed 3D cartoon "referencePrompt" (character turnaround / reference sheet prompt in high-quality Pixar/DreamWorks 3D cartoon style) plus "archetype", "costume", "primaryColor", "accentColor", "hairColor".
   - Every character MUST maintain the EXACT same face, hairstyle, clothing, body proportions, and skin color across ALL scenes. Reuse their exact "id" in every scene!
   - ONLY the speaking character performs dialogue lip-sync; all other characters present react naturally.
   - STRICT GENDER & AGE MATCHING:
     * ម្តាយ / ម្ដាយ / ម៉ែ / យាយ / មីង -> MUST be "female_old" (NEVER male!)
     * ឪពុក / ប៉ា / លោកតា / ពូ -> MUST be "male_old" (NEVER female!)
     * កូនប្រុស / កំលោះ / យុវជន / សុខ (boy/young man) -> "male_young" or "child"
     * កូនស្រី / នារី / បងស្រី / ប្អូនស្រី -> "female_young" or "child"
   - CRITICAL AUDIO-ONLY NARRATOR RULE (NO 5TH VISIBLE NARRATOR CHARACTER!):
     * The narrator is an AUDIO-ONLY narration role by default. NEVER add a "narrator" character into "characters[]" and NEVER spawn a visible 3D narrator character on screen!
     * Strictly separate THREE concepts on every slide:
       A. "speakerRole" ("character" | "narrator") & "speakerCharacterId": WHO SPEAKS the audio/dialogue. For pure narration lines (no character dialogue in quotes), set "speakerRole": "narrator" and "speakerCharacterId": "" — so ONLY the audio narrator speaks and NO visible 3D character lip-syncs! For dialogue lines, set "speakerRole": "character" and "speakerCharacterId" to the EXACT speaking character's ID!
       B. Visible characters ("primaryCharacterId", "secondaryCharacterId", "tertiaryCharacterId"): WHO APPEARS in the shot (up to 3 visible characters, e.g. Grandpa + Visal + Maid in group scenes, or Ghost + Visal + Maid in mirror-haunt scenes!).
       C. Physical actor & actions ("characterAction", "secondaryAction", "tertiaryAction"): WHO PERFORMS the described physical action (e.g. Maid sweeping while audio narration describes knocking!).
   - CRITICAL SLEEPER vs CALLER RULE:
     * When a narrative sentence says "ម្តាយចូលទៅដាស់សុខដែលកំពុងដេកគ្របភួយ" (Mom goes to wake Sok who is sleeping under a blanket), set "speakerRole": "narrator", "primaryCharacterId" to **Sok** (the sleeper) with "characterAction": "sleep", "sceneId": "bedroom", and "secondaryCharacterId" to **Mom** (standing beside his bed!).
     * When the NEXT sentence is Mom's spoken quote «សុខ! ក្រោកឡើង កុំដេកគ្របភួយទៀត!», set "speakerRole": "character", "speakerCharacterId" to **Mom**, "primaryCharacterId" to **Mom** with "characterAction": "angry", "secondaryCharacterId" to **Sok**, and "sceneId": "bedroom"!
   - CRITICAL MULTI-CHARACTER DIALOGUE RULE: Whenever 2 or 3 characters are present in a scene, bind ALL of them using "primaryCharacterId", "secondaryCharacterId", and (if 3 characters) "tertiaryCharacterId" with their EXACT matching IDs from "characters[]"!
   - STRICT ID CONSISTENCY: Reuse the EXACT SAME "characters[].id" every single time that character appears so their face, hair, costume, and colors NEVER change from Scene 1 to the final scene!
   - Archetypes:
     * "narrator": Audio-only role (NEVER create a visible 3D narrator character unless explicitly requested)
     * "king": King / Prince / Royal Male Leader (wears golden Khmer Mokot crown when costume is "royal-khmer")
     * "queen": Queen / Princess / Royal Lady (wears golden Khmer Mokot crown + Sbey sash when costume is "royal-khmer")
     * "monster_giant": Giant / Yaksha (យក្ស) / Monster / Ogre (large muscular horned 3D cartoon creature)
     * "male_young": Young man / teenage boy / hero / student
     * "male_old": Elderly man / father / grandfather / teacher / sage / village elder
     * "female_young": Young woman / girl / heroine / student
     * "female_old": Elderly woman / mother / grandmother
     * "child": Small child (boy or girl)
     * "ghost_female": Female ghost / haunting spirit (ONLY in horror stories!)
   - Costumes ("costume"):
     * "royal-khmer": Cambodian royal silk, golden crown (Mokot), Sorangkor gold collar & diagonal Sbey sash — use for Khmer kings, queens, princes, princesses, and royal fantasy!
     * "khmer-traditional": Authentic Cambodian village attire with checkered Khmer Krama scarf (ក្រមា) or traditional Sampot/Sbey — use for Khmer folktales & Cambodian village/family stories!
     * "school": Crisp school uniform / teacher blazer — use for educational & classroom stories!
     * "hero-adventure": Action tunic with flowing hero cape & golden belt — use for action & adventure heroes!
     * "fantasy-mage": Enchanted robe with mystical cape & glowing crystal emblem — use for wizards, gods, fairies, fantasy casters!
     * "horror-ghost": Eerie tattered ghostly robe — ONLY for ghosts/spirits in horror!
     * "modern": Clean modern everyday 3D cartoon outfit — for contemporary romance, comedy, office, café, modern home daily life.

3. STRICT 3D ENVIRONMENT MATCHING TO STORY LOCATIONS ("sceneId"):
   Match EVERY slide's 3D world strictly to the exact room or place mentioned or implied in that scene (NEVER put a sleeping character in a living room or outdoors when they are in bed!):
   - HOME & DAILY LIFE 3D WORLDS:
     * "bedroom": បន្ទប់ដេក / គ្រែដេក / ដេកគ្របភួយ / ភ្ញាក់ពីដេក — Cozy 3D bedroom with wooden bed, mattress, pillow, blanket, bedside lamp, alarm clock & sunlit morning window! ALWAYS use "bedroom" whenever a character is sleeping in bed, covered with a blanket, or waking up!
     * "kitchen-dining": ផ្ទះបាយ / តុបាយ / ដាំបាយ / ធ្វើម្ហូប / ញ៉ាំបាយ — 3D kitchen & family dining table with stove, steaming cooking pot, dining chairs & rice bowls! ALWAYS use "kitchen-dining" for cooking or eating meals!
     * "home-living": បន្ទប់ទទួលភ្ញៀវ / ក្នុងផ្ទះ — Warm family living room with sofa, coffee table & lamp (for indoor family talks, sweeping house, playing phone on sofa)
     * "market-street": ផ្សារ / លក់ដូរ / ទិញម្ហូប / ផ្លូវភូមិ — Lively Cambodian market stalls with colorful awnings & fruit baskets!
   - KHMER FOLKTALE, VILLAGE, NATURE, FANTASY & ACTION 3D WORLDS:
     * "khmer-village": ភូមិខ្មែរ / ផ្ទះឈើខ្មែរ / ស្រែចម្ការ / ធ្វើស្រែ — Traditional Cambodian wooden stilt house, lotus pond, golden rice paddies & palm trees
     * "temple-pagoda": វត្តអារាម / ព្រះវិហារ / ចេតិយ — Traditional Cambodian Buddhist pagoda courtyard with tiered crimson-gold roof & golden stupa
     * "river-pond": ស្ទឹង / ទន្លេ / បឹង / កំពង់ទឹក / ស្ទូចត្រី — Shimmering blue river with wooden pier, moored sampan boat, lotus flowers & palms
     * "mountain-forest": ព្រៃភ្នំ / ទឹកជ្រោះ / ព្រៃធម្មជាតិ / កាប់អុស — Sunlit green tropical mountain jungle trail with cliff, waterfall & shade trees (non-horror!)
     * "angkor-temple": ប្រាសាទអង្គរ / ប្រាសាទបុរាណ — Ancient Cambodian Angkor sandstone temple spires, Naga balustrades, causeway & sugar palms
     * "royal-palace": ព្រះបរមរាជវាំង / រាជបល្ល័ង្ក — Grand gilded Khmer Royal Palace throne hall with pointed golden throne dais & crimson-gold carpet
     * "sunrise-countryside": វាលស្រែពេលព្រឹក / ជនបទ — Golden Cambodian rice fields & palm horizon at sunrise
     * "magic-forest": ព្រៃវេទមន្ត / ព្រៃអាថ៌កំបាំង — Enchanted bioluminescent fantasy forest with giant glowing mushrooms, floating fireflies & crystals
     * "action-arena": ទីលានប្រយុទ្ធ / ជ្រលងថ្ម — Dramatic rocky canyon stone battle ring with blazing fire braziers for duels & epic battles
   - EDUCATION, ROMANCE, COMEDY & CITY 3D WORLDS:
     * "classroom-library": សាលារៀន / ថ្នាក់រៀន / បណ្ណាល័យ — School classroom with chalkboard, student desks & bookshelves
     * "park-garden": សួនស្នេហា / សួនច្បារ — Romantic blossoming park garden with pink flower arch, falling petals, bench & pond
     * "ocean-sunset": ឆ្នេរសមុទ្រ / ថ្ងៃលិច — Golden beach & ocean sunset waves
     * "cozy-cafe": ហាងកាហ្វេ — Cozy café with round wooden tables & steaming coffee cups
     * "office-work": ការិយាល័យ / កន្លែងធ្វើការ — Modern office desk with glowing laptop
     * "city-street": ផ្លូវទីក្រុង / ដើរតាមផ្លូវ — Lively tree-lined city street with sidewalk & shops
     * "hospital-room": មន្ទីរពេទ្យ / គ្លីនិក — Bright hospital clinic room
     * "minimal-studio": ស្ទូឌីយោពន្យល់ / ព័ត៌មាន — Clean bright explainer stage
     * "modern-city": ទីក្រុងពេលយប់ — Evening urban twilight skyline
     * "warm-aurora", "clean-corporate", "starry-sky": Stylized 3D scenic backdrops for pure title cards, dreams & closing quotes
   - HORROR & HAUNTED 3D WORLDS (ONLY when the script is horror/ghost/dark suspense!):
     * "old-hotel" (សណ្ឋាគារចាស់/ផ្ទះខ្មោច), "lobby-midnight" (សាលសណ្ឋាគារពាក់កណ្តាលយប់), "door-room-7" (មុខទ្វារបន្ទប់ខ្មោច), "empty-room" (បន្ទប់ខ្មោចទទេស្ងាត់), "mirror-ghost" (កញ្ចក់ខ្មោច), "mirror-morning" (បន្ទប់កញ្ចក់ពេលព្រឹក), "storm-night" (យប់ព្យុះរន្ទះ), "misty-forest" (ព្រៃងងឹតមានអ័ព្ទ), "blood-eclipse" (ចន្ទគ្រាសឈាម), "pitch-black" (ងងឹតសូន្យ).

4. UNIVERSAL 3D CHOREOGRAPHY FOR BOTH ACTORS, DYNAMIC PROPS, VFX & WEATHER ("characterAction", "secondaryAction", "stageDirection"):
   CRITICAL: Our 3D engine can animate ANY physical story event, object, posture, emotion, weather, time of day, and two-character interaction!
   - ALWAYS choreograph BOTH "primary" AND "secondary" actors whenever 2 characters appear!
     * Example 1 ("Mom yells angrily at Sok who is still sleeping under blanket"):
       primary = Mom ("angry", posture="stand", armGesture="point-at-partner", emotion="angry", vfx="anger-mark"),
       secondary = Sok ("sleep", posture="lie-bed", emotion="sleepy", vfx="zzz"),
       interaction = "wake-sleeper", sceneId = "bedroom", timeOfDay = "morning"!
     * Example 2 ("Mom collapses sick on market street, Sok kneels crying beside her"):
       primary = Sok ("pray", posture="kneel", armGesture="reach-out", emotion="cry", vfx="tears"),
       secondary = Mom ("sad", posture="lie-ground", emotion="pain", vfx="sweat-drop"),
       interaction = "comfort-fallen", sceneId = "market-street"!
     * Example 3 ("Boy gives flower bouquet to Girl under falling petals at sunset"):
       primary = Boy ("romance", armGesture="give-item", prop="flower-bouquet", emotion="love", vfx="hearts"),
       secondary = Girl ("happy", armGesture="reach-out", emotion="happy", vfx="sparkles"),
       interaction = "give-receive", timeOfDay = "sunset", weather = "petals"!
     * Example 4 ("Sok cooks rice standing in the kitchen holding a cooking pot"):
       sceneId = "kitchen-dining", characterAction = "cook", primary.posture = "stand", primary.prop = "cooking-pot", primary.emotion = "happy", primary.headGesture = "look-down"!
     * Example 5 ("Woodcutter chops wood with axe in mountain forest", "Fisherman fishes by river", "Girl holds umbrella in rain at night", "Boy plays guitar singing", "Student lifts trophy cheering", "Explorer shines flashlight in dark forest"):
       Pick the EXACT matching "prop" ("cooking-pot", "kettle", "axe", "fishing-rod", "umbrella", "guitar", "trophy", "flashlight", "flower-bouquet", "gift-box", "money-bag", "water-bucket", "lantern", "medicine-bottle", "letter", "ball", "phone", "rice-bowl", "cooking-ladle", "broom", "hoe", "basket", "sword", "magic-staff", "book", "coffee-cup", "pointer-stick") and "weather" ("rain", "petals", "fireflies", "snow", "mist", "clear") and "timeOfDay" ("morning", "noon", "sunset", "night")!
     * UNIVERSAL 3D ACTING ENGINE ("customMotion" & "customProp"):
       Whenever the script describes a specific human action NOT covered cleanly by the built-in presets (e.g. rowing a boat, pouring tea, painting, lifting weights, hammering, playing chess, clapping, sewing, or stirring a pot), populate "stageDirection.primary.customMotion" with smooth rhythmic skeletal keyframe joint angles in radians ("poseA" <-> "poseB", "cycleSpeed" 1.5-5.5) so our Three.js character rig performs the exact scripted human movement dynamically!
       Whenever the script mentions a specific handheld object NOT in the built-in props (e.g. paintbrush, teapot, violin, hammer, scroll, cake, camera), populate "stageDirection.primary.customProp" with 2-6 simple 3D primitive parts ("box", "cylinder", "sphere", "cone", "torus" with hex color, pos, scale) so our procedural 3D composer builds that exact prop in the character's hand!
   - "characterAction" / "secondaryAction":
     "sleep", "wake-up", "eat", "cook", "sweep", "farm", "play", "cry", "pray", "carry", "fight", "cast-magic", "romance", "laugh", "sampeah", "teach", "study", "work", "drink", "sit-talk", "walk", "run", "knock", "think", "wave", "explain", "talk", "happy", "sad", "surprised", "angry", "scared", "none".
   - "cameraShot": "wide-stage", "walk-in", "two-shot", "over-shoulder", "medium", "closeup" — vary shots like a real animated film!
   - REAL ENVIRONMENT CONTINUITY RULE: Define every unique location ONCE in the top-level "locations[]" array and maintain strict location continuity between connected scenes. NEVER use "minimal-studio" or plain studio backdrops for narrative story scenes unless the script explicitly requests a studio!
   - 5. SCENE AUTOMATION & PRODUCTION PROMPTS ("production" object on EVERY slide):
     For EVERY slide generate a complete "production" object containing:
     * "sceneNumber": 1-based integer matching chronological order.
     * "sceneTitle": concise descriptive shot title in the script language.
     * "location": exact location name matching "locations[].name".
     * "locationId": matching "locations[].id".
     * "charactersPresent": array of character names visibly present in this shot.
     * "characterActions": detailed description of primary AND secondary character physical actions & gestures.
     * "facialExpressions": exact facial expressions for each visible character.
     * "backgroundDescription": detailed believable 3D environment description with architectural/nature details, depth, and props.
     * "cameraAngle": cinematic camera framing (e.g. "Medium two-shot eye level", "Low-angle dramatic close-up").
     * "cameraMovement": smooth cinematic camera movement (e.g. "Slow dolly push-in", "Gentle lateral tracking pan").
     * "lighting": cinematic 3D lighting, shadows, and atmospheric mood matching time of day.
     * "soundEffects": concrete foley SFX + ambient soundscape cue.
     * "imagePrompt": rich English 16:9 3D cartoon animation still-frame prompt explicitly citing the character's locked face/hair/clothing/skin tone from the Character Profile, exact action, facial expression, believable detailed environment, lighting, shadows, and camera angle — ALWAYS "High-quality cinematic 3D cartoon animation, Pixar/DreamWorks film render, 16:9 widescreen".
     * "imageToVideoPrompt": rich English image-to-video motion prompt specifying smooth natural 3D body animation, speaking character lip-sync only, natural partner reactions, blinking, cloth/hair secondary motion, environmental particles/weather, and exact camera movement.
     * "negativePrompt": strict negative prompt ("live-action human, photorealistic real person, changing face, inconsistent clothing, deformed hands, extra limbs, plain studio background, flat 2D clip art, watermark, blurry, text overlay").
   - NON-HORROR SAFETY: Never use "glitch-horror", "blood-drop", "horror-shake", "blood-crimson", "sting", or "whisper" on non-horror genres.
   - Always return "" for "kicker" and "subtext".
   - Always write a concise English "voiceStyle" beginning with "Speak fluent Khmer (Cambodian) ..." (or matching the script's language if non-Khmer).

Script:
${script.trim()}`;

      const ACTION_ENUM = [
        'talk',
        'explain',
        'teach',
        'study',
        'work',
        'drink',
        'sit-talk',
        'walk',
        'run',
        'sampeah',
        'knock',
        'think',
        'happy',
        'wave',
        'sad',
        'surprised',
        'angry',
        'scared',
        'fight',
        'cast-magic',
        'romance',
        'laugh',
        'sleep',
        'wake-up',
        'eat',
        'cook',
        'sweep',
        'farm',
        'play',
        'cry',
        'pray',
        'carry',
        'none',
      ];

      const ACTOR_CHOREO_SCHEMA = {
        type: Type.OBJECT,
        properties: {
          posture: {
            type: Type.STRING,
            enum: ['auto', 'stand', 'sit', 'lie-bed', 'lie-ground', 'kneel', 'crouch', 'jump', 'float'],
          },
          movement: {
            type: Type.STRING,
            enum: [
              'auto',
              'still',
              'walk-in',
              'walk-across',
              'run-across',
              'approach-partner',
              'step-back',
              'fall-down',
              'pace',
              'dance',
              'tremble',
            ],
          },
          armGesture: {
            type: Type.STRING,
            enum: [
              'auto',
              'natural',
              'point-at-partner',
              'cross-arms',
              'hands-on-hips',
              'reach-out',
              'hug',
              'give-item',
              'cover-face',
              'head-hold',
              'cheer',
              'push-away',
              'wave',
              'stretch-up',
              'sampeah',
              'swing-tool',
            ],
          },
          headGesture: {
            type: Type.STRING,
            enum: [
              'auto',
              'look-camera',
              'look-partner',
              'nod',
              'shake-no',
              'look-down',
              'look-up',
              'tilt-curious',
              'sleep-rest',
            ],
          },
          emotion: {
            type: Type.STRING,
            enum: [
              'auto',
              'neutral',
              'happy',
              'laugh',
              'sad',
              'cry',
              'angry',
              'scared',
              'surprised',
              'love',
              'sleepy',
              'tired',
              'proud',
              'pain',
            ],
          },
          prop: {
            type: Type.STRING,
            enum: [
              'auto',
              'none',
              'blanket-bed',
              'phone',
              'rice-bowl',
              'cooking-ladle',
              'cooking-pot',
              'kettle',
              'broom',
              'hoe',
              'basket',
              'sword',
              'magic-staff',
              'book',
              'coffee-cup',
              'pointer-stick',
              'flower-bouquet',
              'gift-box',
              'money-bag',
              'water-bucket',
              'umbrella',
              'lantern',
              'medicine-bottle',
              'letter',
              'guitar',
              'fishing-rod',
              'trophy',
              'axe',
              'flashlight',
              'ball',
            ],
          },
          vfx: {
            type: Type.STRING,
            enum: [
              'auto',
              'none',
              'zzz',
              'tears',
              'hearts',
              'anger-mark',
              'sweat-drop',
              'sparkles',
              'question-mark',
              'exclamation',
              'music-notes',
              'magic-aura',
              'fire-sparks',
            ],
          },
        },
        required: ['posture', 'movement', 'armGesture', 'headGesture', 'emotion', 'prop', 'vfx'],
      };

      const COMPACT_POSE_SCHEMA = {
        type: Type.OBJECT,
        properties: {
          spinePitch: { type: Type.NUMBER },
          headPitch: { type: Type.NUMBER },
          leftShoulderX: { type: Type.NUMBER },
          leftElbowX: { type: Type.NUMBER },
          rightShoulderX: { type: Type.NUMBER },
          rightElbowX: { type: Type.NUMBER },
        },
      };

      const PRIMARY_CHOREO_SCHEMA = {
        type: Type.OBJECT,
        properties: {
          ...ACTOR_CHOREO_SCHEMA.properties,
          customMotion: {
            type: Type.OBJECT,
            description: 'Optional dynamic skeletal keyframe animation (poseA <-> poseB in radians) for novel scripted human actions',
            properties: {
              label: { type: Type.STRING },
              cycleSpeed: { type: Type.NUMBER },
              poseA: COMPACT_POSE_SCHEMA,
              poseB: COMPACT_POSE_SCHEMA,
            },
            required: ['poseA', 'poseB'],
          },
          customProp: {
            type: Type.OBJECT,
            description: 'Optional dynamic procedural 3D handheld prop blueprint for objects not in built-in props',
            properties: {
              name: { type: Type.STRING },
              attachTo: { type: Type.STRING, enum: ['right-hand', 'left-hand', 'both-hands'] },
              hasSteam: { type: Type.BOOLEAN },
              parts: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    shape: { type: Type.STRING, enum: ['box', 'cylinder', 'sphere', 'cone', 'torus'] },
                    pos: { type: Type.ARRAY, items: { type: Type.NUMBER } },
                    scale: { type: Type.ARRAY, items: { type: Type.NUMBER } },
                    color: { type: Type.STRING },
                  },
                  required: ['shape', 'pos', 'scale', 'color'],
                },
              },
            },
            required: ['name', 'attachTo', 'parts'],
          },
        },
        required: ['posture', 'movement', 'armGesture', 'headGesture', 'emotion', 'prop', 'vfx'],
      };

      const parseSchema = {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING, description: 'Short story title in the script language' },
          detectedGenre: {
            type: Type.STRING,
            enum: [
              'general',
              'khmer-folktale',
              'education',
              'motivation',
              'romance',
              'fantasy',
              'comedy',
              'action',
              'horror',
            ],
          },
          recommendedAmbientMood: {
            type: Type.STRING,
            enum: ['warm-calm', 'clean-focus', 'horror-drone', 'none'],
          },
          characters: {
            type: Type.ARRAY,
            description: 'Consistent 3D Character Bible defining every character profile once for the entire movie',
            items: {
              type: Type.OBJECT,
              properties: {
                id: { type: Type.STRING, description: 'Stable unique ID e.g. char_sok, char_mother' },
                name: { type: Type.STRING, description: 'Character display name in script language' },
                age: { type: Type.STRING, description: 'Exact age/age group e.g. 16 years old teenage boy, 52 years old mother' },
                gender: { type: Type.STRING, description: 'Male / Female' },
                faceDescription: { type: Type.STRING, description: 'Consistent 3D cartoon facial features (eyes, brows, nose, cheeks)' },
                hairstyle: { type: Type.STRING, description: 'Locked hairstyle and hair color' },
                clothing: { type: Type.STRING, description: 'Locked outfit and cultural garments preserved across scenes' },
                bodyProportions: { type: Type.STRING, description: '3D cartoon body build and height proportions' },
                skinTone: { type: Type.STRING, description: 'Consistent skin tone description' },
                personality: { type: Type.STRING, description: 'Key personality traits driving expressions and posture' },
                referencePrompt: { type: Type.STRING, description: 'High-quality 3D cartoon character reference sheet prompt (front & 3/4 turnaround, locked identity)' },
                archetype: {
                  type: Type.STRING,
                  enum: [
                    'narrator',
                    'male_young',
                    'male_old',
                    'female_young',
                    'female_old',
                    'child',
                    'ghost_female',
                    'king',
                    'queen',
                    'monster_giant',
                  ],
                },
                costume: {
                  type: Type.STRING,
                  enum: [
                    'modern',
                    'khmer-traditional',
                    'royal-khmer',
                    'school',
                    'hero-adventure',
                    'fantasy-mage',
                    'horror-ghost',
                    'hotel-owner',
                    'hotel-boy',
                    'hotel-maid',
                  ],
                },
                primaryColor: { type: Type.STRING, description: 'Hex color for main outfit e.g. #B91C1C' },
                accentColor: { type: Type.STRING, description: 'Hex color for trim/sash/gold e.g. #F59E0B' },
                hairColor: { type: Type.STRING, description: 'Hex color for hair e.g. #18181B' },
              },
              required: [
                'id',
                'name',
                'age',
                'gender',
                'faceDescription',
                'hairstyle',
                'clothing',
                'bodyProportions',
                'skinTone',
                'personality',
                'referencePrompt',
                'archetype',
                'costume',
                'primaryColor',
                'accentColor',
              ],
            },
          },
          locations: {
            type: Type.ARRAY,
            description: 'Consistent believable 3D environment/location bible shared across connected scenes (no plain studio unless requested)',
            items: {
              type: Type.OBJECT,
              properties: {
                id: { type: Type.STRING, description: 'Stable location ID e.g. loc_sok_bedroom, loc_village_market' },
                name: { type: Type.STRING, description: 'Location name' },
                sceneId: { type: Type.STRING, description: 'Matching 3D world sceneId' },
                description: { type: Type.STRING, description: 'Detailed realistic 3D cartoon architectural & environmental details' },
                lighting: { type: Type.STRING, description: 'Natural lighting, sun/moon direction, and shadows' },
                atmosphere: { type: Type.STRING, description: 'Weather, depth, ambient particles, and color mood' },
              },
              required: ['id', 'name', 'sceneId', 'description', 'lighting', 'atmosphere'],
            },
          },
          slides: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                kicker: {
                  type: Type.STRING,
                  description: 'Always return empty string ""',
                },
                text: {
                  type: Type.STRING,
                  description: 'Exact spoken narration or dialogue line in original script language',
                },
                subtext: {
                  type: Type.STRING,
                  description: 'Always empty string ""',
                },
                speakerRole: {
                  type: Type.STRING,
                  enum: ['character', 'narrator'],
                  description: 'Use "narrator" for audio-only narration (zero actor lip-sync) or "character" when a visible character speaks dialogue.',
                },
                speakerCharacterId: {
                  type: Type.STRING,
                  description: 'Exact id from characters[] of the ONLY character who speaks & lip-syncs this line, or "" when speakerRole is "narrator".',
                },
                primaryCharacterId: {
                  type: Type.STRING,
                  description: 'Matching id from characters[] for the primary visible acting character, or ""',
                },
                secondaryCharacterId: {
                  type: Type.STRING,
                  description: 'Matching id from characters[] for the 2nd visible character present in scene, or ""',
                },
                tertiaryCharacterId: {
                  type: Type.STRING,
                  description: 'Matching id from characters[] for the 3rd visible character present in scene (e.g. group shots), or ""',
                },
                characterName: {
                  type: Type.STRING,
                  description: 'Main visible character name in the script language (pure Khmer if Khmer script)',
                },
                characterArchetype: {
                  type: Type.STRING,
                  enum: [
                    'narrator',
                    'male_young',
                    'male_old',
                    'female_young',
                    'female_old',
                    'child',
                    'ghost_female',
                    'king',
                    'queen',
                    'monster_giant',
                  ],
                },
                secondaryArchetype: {
                  type: Type.STRING,
                  enum: [
                    'none',
                    'narrator',
                    'male_young',
                    'male_old',
                    'female_young',
                    'female_old',
                    'child',
                    'ghost_female',
                    'king',
                    'queen',
                    'monster_giant',
                  ],
                },
                tertiaryArchetype: {
                  type: Type.STRING,
                  enum: [
                    'none',
                    'male_young',
                    'male_old',
                    'female_young',
                    'female_old',
                    'child',
                    'ghost_female',
                    'king',
                    'queen',
                    'monster_giant',
                  ],
                },
                characterAction: {
                  type: Type.STRING,
                  enum: ACTION_ENUM,
                },
                secondaryAction: {
                  type: Type.STRING,
                  enum: ACTION_ENUM,
                  description: 'Physical action performed by the secondary character (e.g. sleep while Mom scolds, sad/collapsed while Sok cries, fight during duel)',
                },
                tertiaryAction: {
                  type: Type.STRING,
                  enum: ACTION_ENUM,
                  description: 'Physical action performed by the tertiary character when 3 actors are visible',
                },
                stageDirection: {
                  type: Type.OBJECT,
                  description: 'Universal procedural 3D choreography directing postures, movements, gestures, emotions, props, VFX, time of day, weather, and multi-actor interaction',
                  properties: {
                    primary: PRIMARY_CHOREO_SCHEMA,
                    secondary: ACTOR_CHOREO_SCHEMA,
                    tertiary: ACTOR_CHOREO_SCHEMA,
                    timeOfDay: {
                      type: Type.STRING,
                      enum: ['auto', 'morning', 'noon', 'sunset', 'night'],
                    },
                    weather: {
                      type: Type.STRING,
                      enum: ['auto', 'clear', 'rain', 'petals', 'fireflies', 'snow', 'mist'],
                    },
                    interaction: {
                      type: Type.STRING,
                      enum: [
                        'none',
                        'face-each-other',
                        'side-by-side',
                        'hug',
                        'chase',
                        'confront',
                        'comfort-fallen',
                        'wake-sleeper',
                        'give-receive',
                        'battle-clash',
                      ],
                    },
                  },
                  required: ['primary', 'timeOfDay', 'weather', 'interaction'],
                },
                cameraShot: {
                  type: Type.STRING,
                  enum: [
                    'medium',
                    'closeup',
                    'two-shot',
                    'over-shoulder',
                    'walk-in',
                    'wide-stage',
                  ],
                },
                voiceStyle: {
                  type: Type.STRING,
                  description: 'Concise English vocal direction matching character age, gender, and emotion',
                },
                sceneId: {
                  type: Type.STRING,
                  enum: [
                    'bedroom',
                    'kitchen-dining',
                    'market-street',
                    'temple-pagoda',
                    'river-pond',
                    'mountain-forest',
                    'angkor-temple',
                    'royal-palace',
                    'magic-forest',
                    'action-arena',
                    'home-living',
                    'khmer-village',
                    'sunrise-countryside',
                    'office-work',
                    'city-street',
                    'park-garden',
                    'hospital-room',
                    'cozy-cafe',
                    'classroom-library',
                    'minimal-studio',
                    'ocean-sunset',
                    'modern-city',
                    'warm-aurora',
                    'clean-corporate',
                    'starry-sky',
                    'old-hotel',
                    'lobby-midnight',
                    'door-room-7',
                    'empty-room',
                    'mirror-ghost',
                    'mirror-morning',
                    'storm-night',
                    'misty-forest',
                    'blood-eclipse',
                    'pitch-black',
                  ],
                },
                textAnimation: {
                  type: Type.STRING,
                  enum: [
                    'fade-up',
                    'typewriter',
                    'zoom-cinematic',
                    'glitch-horror',
                    'slide-left',
                    'blur-reveal',
                    'blood-drop',
                  ],
                },
                cameraMotion: {
                  type: Type.STRING,
                  enum: [
                    'zoom-in',
                    'zoom-out',
                    'pan-left',
                    'pan-right',
                    'drift',
                    'horror-shake',
                    'static',
                  ],
                },
                colorGrade: {
                  type: Type.STRING,
                  enum: [
                    'natural',
                    'golden-sun',
                    'ocean-calm',
                    'clean-studio',
                    'cold-moon',
                    'warm-hotel',
                    'blood-crimson',
                    'fog-dawn',
                    'pitch-black',
                  ],
                },
                sfx: {
                  type: Type.STRING,
                  enum: [
                    'none',
                    'chime',
                    'whoosh',
                    'pop',
                    'knock',
                    'phone',
                    'creak',
                    'sting',
                    'heartbeat',
                    'blackout',
                    'whisper',
                  ],
                },
                isTitleCard: {
                  type: Type.BOOLEAN,
                  description:
                    'True ONLY if this slide is a standalone story title or chapter heading; false for story action or dialogue even on Slide 1',
                },
                production: {
                  type: Type.OBJECT,
                  description: 'Complete Scene Automation sheet with prompts and direction for this exact shot',
                  properties: {
                    sceneNumber: { type: Type.INTEGER },
                    sceneTitle: { type: Type.STRING },
                    location: { type: Type.STRING },
                    locationId: { type: Type.STRING },
                    charactersPresent: {
                      type: Type.ARRAY,
                      items: { type: Type.STRING },
                    },
                    characterActions: { type: Type.STRING },
                    facialExpressions: { type: Type.STRING },
                    backgroundDescription: { type: Type.STRING },
                    cameraAngle: { type: Type.STRING },
                    cameraMovement: { type: Type.STRING },
                    lighting: { type: Type.STRING },
                    soundEffects: { type: Type.STRING },
                    imagePrompt: { type: Type.STRING },
                    imageToVideoPrompt: { type: Type.STRING },
                    negativePrompt: { type: Type.STRING },
                  },
                  required: [
                    'sceneNumber',
                    'sceneTitle',
                    'location',
                    'charactersPresent',
                    'characterActions',
                    'facialExpressions',
                    'backgroundDescription',
                    'cameraAngle',
                    'cameraMovement',
                    'lighting',
                    'soundEffects',
                    'imagePrompt',
                    'imageToVideoPrompt',
                    'negativePrompt',
                  ],
                },
              },
              required: [
                'kicker',
                'text',
                'primaryCharacterId',
                'secondaryCharacterId',
                'characterName',
                'characterArchetype',
                'secondaryArchetype',
                'characterAction',
                'secondaryAction',
                'stageDirection',
                'cameraShot',
                'voiceStyle',
                'sceneId',
                'textAnimation',
                'cameraMotion',
                'colorGrade',
                'sfx',
                'isTitleCard',
                'production',
              ],
            },
          },
        },
        required: ['detectedGenre', 'recommendedAmbientMood', 'characters', 'locations', 'slides'],
      };

      const leanParseSchema = {
        ...parseSchema,
        properties: {
          ...parseSchema.properties,
          slides: {
            ...parseSchema.properties.slides,
            items: {
              ...parseSchema.properties.slides.items,
              properties: {
                ...parseSchema.properties.slides.items.properties,
                stageDirection: {
                  ...parseSchema.properties.slides.items.properties.stageDirection,
                  properties: {
                    ...parseSchema.properties.slides.items.properties.stageDirection.properties,
                    primary: ACTOR_CHOREO_SCHEMA,
                    secondary: ACTOR_CHOREO_SCHEMA,
                  },
                },
              },
            },
          },
        },
      };

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      let parsed: any = null;
      try {
        const response = await generateStructuredWithResilience(
          parsePrompt,
          parseSchema,
          true,
          leanParseSchema
        );

        const rawText = (response.text ?? '{}').trim();
        const cleanedJson = rawText
          .replace(/^```(?:json)?\s*/i, '')
          .replace(/\s*```$/i, '')
          .trim();
        parsed = JSON.parse(cleanedJson);
      } catch (aiErr: unknown) {
        const errMsg = aiErr instanceof Error ? aiErr.message : String(aiErr ?? '');
        if (errMsg.includes('API_KEY_INVALID') || errMsg.includes('PERMISSION_DENIED')) {
          throw aiErr;
        }
        console.warn(
          'Gemini /api/parse-script temporarily busy after retries; engaging deterministic Khmer 3D Script Director fallback:',
          errMsg.slice(0, 200)
        );
        parsed = buildDeterministicKhmerScriptFallback(
          script.trim(),
          typeof genre === 'string' ? genre : 'auto',
          normalizedLockedChars
        );
      }

      if (!parsed || !Array.isArray(parsed.slides) || parsed.slides.length === 0) {
        parsed = buildDeterministicKhmerScriptFallback(
          script.trim(),
          typeof genre === 'string' ? genre : 'auto',
          normalizedLockedChars
        );
      }

      // Deterministic Khmer story-choreography verification pass:
      // guarantees accurate genders, physical actions for BOTH actors, props, weather, time of day, and 3D environments!
      const isHorrorStory = parsed.detectedGenre === 'horror';
      const fixKhmerArchetype = (name: string, current: string): string => {
        const n = (name || '').trim();
        if (!n) return current;
        if (/ព្រះមហាក្សត្រី|ម្ចាស់ក្សត្រី|ព្រះរាជធីតា|ព្រះមាតា/.test(n)) return 'queen';
        if (/ព្រះមហាក្សត្រ|ស្តេច|ស្ដេច|ព្រះបិតា|ព្រះរាជបុត្រា/.test(n)) return 'king';
        if (/យក្ស|បិសាច/.test(n)) return 'monster_giant';
        if (/ខ្មោច/.test(n) && isHorrorStory) return 'ghost_female';
        if (/ម្តាយ|ម្ដាយ|ម៉ែ|យាយ|មីង|អ៊ំស្រី/.test(n)) return 'female_old';
        if (/ឪពុក|ប៉ា|លោកតា|ពូ|អ៊ំប្រុស/.test(n)) return 'male_old';
        if (/អ្នកគ្រូ|កញ្ញា|បងស្រី|ប្អូនស្រី|កូនស្រី|ប្រពន្ធ|នារី|នាង/.test(n)) {
          if (current === 'male_young' || current === 'male_old' || current === 'king' || current === 'narrator') {
            return 'female_young';
          }
        }
        if (/លោកគ្រូ/.test(n) && (current === 'female_young' || current === 'female_old' || current === 'queen')) {
          return 'male_old';
        }
        if (/បងប្រុស|ប្អូនប្រុស|កូនប្រុស|កំលោះ|បុរស|ប្តី|ប្ដី/.test(n)) {
          if (current === 'female_young' || current === 'female_old' || current === 'queen' || current === 'narrator') {
            return 'male_young';
          }
        }
        if (/ក្មេងប្រុស|ក្មេងស្រី|កូនតូច|ចៅប្រុស|ចៅស្រី/.test(n)) return 'child';
        return current;
      };

      const charMap = new Map<string, { id: string; name: string; archetype: string }>();
      if (Array.isArray(parsed.characters)) {
        for (const ch of parsed.characters) {
          if (!ch || typeof ch !== 'object') continue;
          const fixedArch = fixKhmerArchetype(String(ch.name || ''), String(ch.archetype || 'narrator'));
          ch.archetype = fixedArch;
          if (typeof ch.id === 'string' && ch.id.trim()) {
            charMap.set(ch.id.trim(), {
              id: ch.id.trim(),
              name: String(ch.name || ''),
              archetype: fixedArch,
            });
          }
        }
      }

      const GENERIC_ACTIONS = new Set(['talk', 'explain', 'sit-talk', 'think', 'happy', 'sad', 'wave']);
      const GENERIC_INDOOR_SCENES = new Set(['home-living', 'minimal-studio', 'warm-aurora', 'clean-corporate', 'khmer-village', 'city-street']);

      for (const slide of parsed.slides) {
        if (!slide || typeof slide !== 'object') continue;
        const fullText = String(slide.text || '').trim();
        if (!fullText || slide.isTitleCard) continue;

        if (!slide.stageDirection || typeof slide.stageDirection !== 'object') {
          slide.stageDirection = {
            primary: { posture: 'auto', movement: 'auto', armGesture: 'auto', headGesture: 'auto', emotion: 'auto', prop: 'auto', vfx: 'auto' },
            secondary: { posture: 'auto', movement: 'auto', armGesture: 'auto', headGesture: 'auto', emotion: 'auto', prop: 'auto', vfx: 'auto' },
            timeOfDay: 'auto',
            weather: 'auto',
            interaction: 'none',
          };
        }
        if (!slide.stageDirection.primary) {
          slide.stageDirection.primary = { posture: 'auto', movement: 'auto', armGesture: 'auto', headGesture: 'auto', emotion: 'auto', prop: 'auto', vfx: 'auto' };
        }
        if (!slide.stageDirection.secondary) {
          slide.stageDirection.secondary = { posture: 'auto', movement: 'auto', armGesture: 'auto', headGesture: 'auto', emotion: 'auto', prop: 'auto', vfx: 'auto' };
        }
        const sd = slide.stageDirection;

        // Remove any auto-generated visible narrator profile from characters[]
        if (Array.isArray(parsed.characters)) {
          parsed.characters = parsed.characters.filter((c: Record<string, unknown>) => {
            const arch = String(c?.archetype || '');
            const cid = String(c?.id || '').toLowerCase();
            return arch !== 'narrator' && cid !== 'char_narrator' && cid !== 'narrator';
          });
        }

        // Sync archetype with Character Bible & Khmer gender/age rules
        const pId = typeof slide.primaryCharacterId === 'string' ? slide.primaryCharacterId.trim() : '';
        const sId = typeof slide.secondaryCharacterId === 'string' ? slide.secondaryCharacterId.trim() : '';
        const tId = typeof slide.tertiaryCharacterId === 'string' ? slide.tertiaryCharacterId.trim() : '';
        const pChar = pId ? charMap.get(pId) : undefined;
        const sChar = sId ? charMap.get(sId) : undefined;
        const tChar = tId ? charMap.get(tId) : undefined;

        if (pChar) {
          slide.characterArchetype = pChar.archetype;
          if (!slide.characterName) slide.characterName = pChar.name;
        } else {
          slide.characterArchetype = fixKhmerArchetype(String(slide.characterName || ''), String(slide.characterArchetype || 'narrator'));
        }
        if (sChar) {
          slide.secondaryArchetype = sChar.archetype;
        }
        if (tChar) {
          slide.tertiaryArchetype = tChar.archetype;
        }

        // Enforce audio-only narrator role vs character speaker role
        const hasLineQuotes = /[«»"“”]/.test(fullText);
        if (slide.speakerRole !== 'character' && slide.speakerRole !== 'narrator') {
          slide.speakerRole = hasLineQuotes ? 'character' : 'narrator';
        }
        if (slide.speakerRole === 'narrator') {
          slide.speakerCharacterId = '';
        } else if (!slide.speakerCharacterId && pChar) {
          slide.speakerCharacterId = pChar.id;
        }

        // Replace generic narrator with the actual character mentioned in the narration (keep audio-only speakerRole!)
        if (slide.characterArchetype === 'narrator' && charMap.size > 0) {
          for (const ch of charMap.values()) {
            if (ch.archetype !== 'narrator' && ch.name && ch.name.length >= 2 && fullText.includes(ch.name)) {
              slide.primaryCharacterId = ch.id;
              slide.characterName = ch.name;
              slide.characterArchetype = ch.archetype;
              break;
            }
          }
        }

        // Time of day & Weather detection from Khmer text
        if (sd.weather === 'auto' || sd.weather === 'clear') {
          if (/ភ្លៀង|មេឃភ្លៀង|ព្យុះភ្លៀង/.test(fullText)) sd.weather = 'rain';
          else if (/ព្រិល/.test(fullText)) sd.weather = 'snow';
          else if (/អំពិលអំពែក/.test(fullText)) sd.weather = 'fireflies';
          else if (/ផ្ការោយ|ស្រទាប់ផ្កា/.test(fullText)) sd.weather = 'petals';
        }
        if (sd.timeOfDay === 'auto') {
          if (/យប់|ពាក់កណ្តាលយប់|រាត្រី/.test(fullText)) sd.timeOfDay = 'night';
          else if (/ល្ងាច|ថ្ងៃលិច|ព្រលប់/.test(fullText)) sd.timeOfDay = 'sunset';
          else if (/ព្រឹក|ព្រលឹម|ថ្ងៃរះ/.test(fullText)) sd.timeOfDay = 'morning';
        }

        // Separate stage narration (outside quotes) from spoken dialogue (inside «...» or "...")
        const hasQuotes = /[«»"“”]/.test(fullText);
        const outsideQuotes = fullText
          .replace(/«[^»]*»/g, ' ')
          .replace(/"[^"]*"/g, ' ')
          .replace(/“[^”]*”/g, ' ')
          .trim();
        const actionText = hasQuotes ? outsideQuotes : fullText;
        const currentAction = String(slide.characterAction || 'talk');
        const currentScene = String(slide.sceneId || 'home-living');
        const isElderSpeakingQuote =
          hasQuotes &&
          (slide.characterArchetype === 'female_old' || slide.characterArchetype === 'male_old') &&
          !/ដេក|គេង/.test(outsideQuotes);

        // Environmental keyword verification for new 3D worlds
        if (!isHorrorStory) {
          if (/ស្ទឹង|ទន្លេ|បឹង|កំពង់ទឹក|ស្ទូចត្រី/.test(fullText) && GENERIC_INDOOR_SCENES.has(currentScene)) {
            slide.sceneId = 'river-pond';
          } else if (/វត្ត|ព្រះវិហារ|ចេតិយ|លោកសង្ឃ/.test(fullText) && GENERIC_INDOOR_SCENES.has(currentScene)) {
            slide.sceneId = 'temple-pagoda';
          } else if (/ព្រៃភ្នំ|ទឹកជ្រោះ|កាប់អុស|ចូលព្រៃ/.test(fullText) && GENERIC_INDOOR_SCENES.has(currentScene)) {
            slide.sceneId = 'mountain-forest';
          }
        }

        // Dynamic prop auto-bind when mentioned in narration
        if (!sd.primary.prop || sd.primary.prop === 'auto' || sd.primary.prop === 'none') {
          if (/ឆ្នាំងបាយ|កាន់ឆ្នាំង|ឆ្នាំង|ដាំបាយ|ចម្អិន/.test(actionText)) sd.primary.prop = 'cooking-pot';
          else if (/កំសៀវ|ដាំទឹក|ចាក់តែ/.test(actionText)) sd.primary.prop = 'kettle';
          else if (/ឆ័ត្រ/.test(actionText)) sd.primary.prop = 'umbrella';
          else if (/ចង្កៀង|គោម/.test(actionText)) sd.primary.prop = 'lantern';
          else if (/ពិល/.test(actionText)) sd.primary.prop = 'flashlight';
          else if (/ពូថៅ|កាប់អុស/.test(actionText)) sd.primary.prop = 'axe';
          else if (/ស្ទូចត្រី|សន្ទូច/.test(actionText)) sd.primary.prop = 'fishing-rod';
          else if (/ហ្គីតា|ច្រៀង/.test(actionText)) sd.primary.prop = 'guitar';
          else if (/បាច់ផ្កា|ជូនផ្កា|កាន់ផ្កា/.test(actionText)) sd.primary.prop = 'flower-bouquet';
          else if (/កាដូ|អំណោយ/.test(actionText)) sd.primary.prop = 'gift-box';
          else if (/ថង់លុយ|កាបូបលុយ|ប្រាក់/.test(actionText)) sd.primary.prop = 'money-bag';
          else if (/ដងទឹក|ធុងទឹក/.test(actionText)) sd.primary.prop = 'water-bucket';
          else if (/ថ្នាំពេទ្យ|ដបថ្នាំ/.test(actionText)) sd.primary.prop = 'medicine-bottle';
          else if (/សំបុត្រ/.test(actionText)) sd.primary.prop = 'letter';
          else if (/ពានរង្វាន់/.test(actionText)) sd.primary.prop = 'trophy';
          else if (/បាល់|ទាត់បាល់/.test(actionText)) sd.primary.prop = 'ball';
        }

        // 1. SLEEPING UNDER BLANKET / MOM SCOLDING SLEEPER IN BED
        const mentionsSleepingAct =
          /ដេកគ្របភួយ|គេងគ្របភួយ|គ្របភួយ|ដេកលក់|គេងលក់|ដេកខ្ជិល|គេងខ្ជិល|ដេកលើគ្រែ|គេងលើគ្រែ|កំពុងដេក|កំពុងគេង|សំងំដេក|សំងំគេង|នៅតែដេក|នៅតែគេង|ដេកមិនព្រមក្រោក|គេងមិនព្រមក្រោក|ដេកស្រមុក/.test(
            actionText
          );
        const mentionsExplicitOtherPlace =
          /បន្ទប់ទទួលភ្ញៀវ|ផ្ទះបាយ|តុបាយ|សាលារៀន|ថ្នាក់រៀន|ផ្សារ|វាលស្រែ|ចម្ការ|ហាងកាហ្វេ|ការិយាល័យ|មន្ទីរពេទ្យ|សួនច្បារ/.test(
            fullText
          );
        const mentionsBedroomContext =
          mentionsSleepingAct ||
          (!mentionsExplicitOtherPlace &&
            /គ្របភួយ|លើគ្រែ|បន្ទប់ដេក|ក្រោកពីដេក|ភ្ញាក់ពីដេក|ដាស់.*ដេក|កុំដេក/.test(fullText));

        if (!isHorrorStory && mentionsBedroomContext && GENERIC_INDOOR_SCENES.has(currentScene)) {
          slide.sceneId = 'bedroom';
        }

        const isParentScoldingSleeper =
          (slide.characterArchetype === 'female_old' || slide.characterArchetype === 'male_old') &&
          Boolean(sChar) &&
          (sd.interaction === 'wake-sleeper' ||
            sd.secondary.posture === 'lie-bed' ||
            /ដាស់|កុំដេក|គ្របភួយ|ដេកដល់ណា|ក្រោកឡើង/.test(fullText)) &&
          !/ម្តាយ(?:កំពុង)?ដេក|ម្ដាយ(?:កំពុង)?ដេក|ម៉ែ(?:កំពុង)?ដេក/.test(fullText);

        if (isParentScoldingSleeper) {
          // Mom/Dad scolding Sok while Sok is STILL lying under the 3D blanket in bed!
          slide.characterAction = 'angry';
          slide.secondaryAction = 'sleep';
          sd.interaction = 'wake-sleeper';
          sd.primary.posture = 'stand';
          if (sd.primary.movement === 'fall-down') sd.primary.movement = 'still';
          sd.primary.armGesture = 'point-at-partner';
          sd.primary.emotion = 'angry';
          sd.primary.prop = 'none';
          sd.primary.vfx = 'anger-mark';
          sd.secondary.posture = 'lie-bed';
          sd.secondary.emotion = 'sleepy';
          sd.secondary.prop = 'blanket-bed';
          sd.secondary.vfx = 'zzz';
          if (!isHorrorStory) slide.sceneId = 'bedroom';
          continue;
        }

        if (mentionsSleepingAct && !isElderSpeakingQuote && sd.secondary.posture !== 'lie-bed') {
          slide.characterAction = 'sleep';
          sd.primary.posture = 'lie-bed';
          sd.primary.emotion = 'sleepy';
          sd.primary.prop = 'blanket-bed';
          sd.primary.vfx = 'zzz';
          if (!isHorrorStory) slide.sceneId = 'bedroom';
          continue;
        }

        // 2. COLLAPSE / FAINT / FALL SICK ON GROUND (+ RESCUER KNEELING BESIDE!)
        if (/ឈឺដួល|ដួលសន្លប់|សន្លប់|ដួលលើផ្លូវ|ដួលទៅលើដី/.test(actionText)) {
          if (sChar && /ឃើញ.*ឈឺ|យំ|លុតជង្គង់|ជួយ/.test(actionText)) {
            sd.interaction = 'comfort-fallen';
            sd.primary.posture = 'kneel';
            sd.primary.emotion = 'cry';
            sd.primary.vfx = 'tears';
            sd.secondary.posture = 'lie-ground';
            sd.secondary.emotion = 'pain';
            sd.secondary.vfx = 'sweat-drop';
          } else {
            sd.primary.posture = 'lie-ground';
            sd.primary.movement = 'fall-down';
            sd.primary.emotion = 'pain';
            sd.primary.vfx = 'sweat-drop';
          }
          continue;
        }

        // 3. HUGGING
        if (/ឱប|អោប/.test(actionText) && sChar) {
          sd.interaction = 'hug';
          sd.primary.armGesture = 'hug';
          sd.secondary.armGesture = 'hug';
          continue;
        }

        // 4. WAKING UP / STRETCHING
        if (/ភ្ញាក់ពីដេក|ក្រោកពីដេក|ក្រោកអង្គុយ|ពត់ខ្លួន|ស្ងាប|ញីភ្នែក/.test(actionText)) {
          if (GENERIC_ACTIONS.has(currentAction) || currentAction === 'sleep') {
            slide.characterAction = 'wake-up';
          }
          if (!isHorrorStory && GENERIC_INDOOR_SCENES.has(String(slide.sceneId))) {
            slide.sceneId = 'bedroom';
          }
          continue;
        }

        // 5. EATING MEALS
        if (/ញ៉ាំបាយ|ហូបបាយ|ស៊ីបាយ|ពិសាបាយ|ទទួលទានអាហារ|ញ៉ាំអាហារ|ហូបអាហារ|អង្គុយញ៉ាំ|អង្គុយហូប/.test(actionText)) {
          if (GENERIC_ACTIONS.has(currentAction)) {
            slide.characterAction = 'eat';
          }
          if (!isHorrorStory && (GENERIC_INDOOR_SCENES.has(String(slide.sceneId)) || slide.sceneId === 'bedroom')) {
            slide.sceneId = 'kitchen-dining';
          }
          continue;
        }

        // 6. COOKING / HOLDING COOKING POT STANDING IN KITCHEN
        if (/ដាំបាយ|ធ្វើម្ហូប|ចម្អិន|ស្លម្ហូប|ដាំស្ល|ឆាម្ហូប|កាន់ឆ្នាំង|ឆ្នាំងបាយ/.test(actionText)) {
          if (GENERIC_ACTIONS.has(currentAction) || currentAction === 'work' || currentAction === 'carry') {
            slide.characterAction = 'cook';
          }
          sd.primary.posture = 'stand';
          if (!sd.primary.prop || sd.primary.prop === 'auto' || sd.primary.prop === 'none' || sd.primary.prop === 'cooking-ladle') {
            sd.primary.prop = /កំសៀវ/.test(fullText) ? 'kettle' : 'cooking-pot';
          }
          if (!sd.primary.customMotion) {
            sd.primary.customMotion = {
              label: 'កាន់ឆ្នាំង និងកូរចម្អិនបាយ',
              cycleSpeed: 3.6,
              poseA: {
                spinePitch: 0.08,
                spineYaw: -0.05,
                headPitch: 0.16,
                leftShoulderX: -0.78,
                leftShoulderZ: -0.12,
                leftElbowX: -1.16,
                rightShoulderX: -1.08,
                rightShoulderZ: 0.04,
                rightElbowX: -0.92,
              },
              poseB: {
                spinePitch: 0.12,
                spineYaw: 0.06,
                headPitch: 0.2,
                leftShoulderX: -0.76,
                leftShoulderZ: -0.1,
                leftElbowX: -1.14,
                rightShoulderX: -0.86,
                rightShoulderZ: 0.24,
                rightElbowX: -0.72,
              },
            };
          }
          if (!isHorrorStory) {
            slide.sceneId = 'kitchen-dining';
          }
          continue;
        }
        if (/ផ្ទះបាយ/.test(actionText) && !isHorrorStory && GENERIC_INDOOR_SCENES.has(String(slide.sceneId))) {
          slide.sceneId = 'kitchen-dining';
        }

        // 7. SWEEPING
        if (/បោសផ្ទះ|បោសសម្អាត|បោសដី|បោសសំរាម|កាន់អំបោស/.test(actionText)) {
          if (GENERIC_ACTIONS.has(currentAction)) {
            slide.characterAction = 'sweep';
          }
          continue;
        }

        // 8. FARMING / RICE FIELD
        if (/ធ្វើស្រែ|កាប់ដី|ជីកដី|ដាំដំណាំ|ដាំបន្លែ|ធ្វើចម្ការ|ដកស្មៅ|ស្រោចដំណាំ|កាន់ចប/.test(actionText)) {
          if (GENERIC_ACTIONS.has(currentAction) || currentAction === 'work') {
            slide.characterAction = 'farm';
          }
          if (!isHorrorStory && (slide.sceneId === 'home-living' || slide.sceneId === 'minimal-studio' || slide.sceneId === 'bedroom')) {
            slide.sceneId = 'khmer-village';
          }
          continue;
        }

        // 9. PLAYING SMARTPHONE / GAMES LAZILY
        if (/លេងទូរស័ព្ទ|លេងហ្គេម|មើលទូរស័ព្ទ|ចុចទូរស័ព្ទ/.test(actionText)) {
          if (GENERIC_ACTIONS.has(currentAction)) {
            slide.characterAction = 'play';
          }
          continue;
        }

        // 10. KNEELING / APOLOGIZING / PRAYING
        if (/លុតជង្គង់|សំពះសុំទោស|សុំទោសម្តាយ|សុំទោសម្ដាយ|សុំទោសឪពុក|បួងសួង|បន់ស្រន់/.test(actionText)) {
          if (GENERIC_ACTIONS.has(currentAction) || currentAction === 'sampeah') {
            slide.characterAction = 'pray';
          }
          sd.primary.posture = 'kneel';
          if (/យំ|ទឹកភ្នែក/.test(actionText)) {
            sd.primary.emotion = 'cry';
            sd.primary.vfx = 'tears';
          }
          continue;
        }

        // 11. CRYING
        if (/យំសោក|ស្រក់ទឹកភ្នែក|ទឹកភ្នែកហូរ|កំពុងយំ|យំ/.test(actionText)) {
          if (GENERIC_ACTIONS.has(currentAction)) {
            slide.characterAction = 'cry';
          }
          sd.primary.emotion = 'cry';
          sd.primary.vfx = 'tears';
          continue;
        }

        // 12. MARKET / CARRYING BASKET
        if (/ទៅផ្សារ|នៅផ្សារ|ទិញម្ហូប|ទិញអីវ៉ាន់|យួរកន្ត្រក|លក់ដូរ/.test(actionText)) {
          if (!isHorrorStory && (slide.sceneId === 'home-living' || slide.sceneId === 'city-street' || slide.sceneId === 'minimal-studio')) {
            slide.sceneId = 'market-street';
          }
          if (GENERIC_ACTIONS.has(currentAction) || currentAction === 'walk') {
            slide.characterAction = 'carry';
          }
          continue;
        }

        // 13. ANGRY SCOLDING
        if (/ខឹង|ស្រែកដាក់|ស្តីបន្ទោស|ស្ដីបន្ទោស|ជេរ|មុខក្រញូវ/.test(actionText) && GENERIC_ACTIONS.has(currentAction)) {
          slide.characterAction = 'angry';
          sd.primary.emotion = 'angry';
          sd.primary.vfx = 'anger-mark';
        }
      }

      // Deterministic Master Production & Continuity Completion Pass:
      // Ensures no plain studio background sneaks into story scenes, every character/location profile is complete,
      // and every shot has complete Image, Image-to-Video, and Negative Prompts locked to character identity.
      const DEFAULT_NEGATIVE_PROMPT =
        'live-action human, photorealistic real person, changing face, inconsistent clothing, extra limbs, deformed hands, plain empty studio backdrop, flat 2D clip art, blurry, low quality, text overlay, watermark';
      const studioExplicitlyRequested = /ស្ទូឌីយោ|studio/i.test(script);
      const fallbackRealWorldScene =
        parsed.detectedGenre === 'horror'
          ? 'old-hotel'
          : parsed.detectedGenre === 'education'
          ? 'classroom-library'
          : parsed.detectedGenre === 'khmer-folktale'
          ? 'khmer-village'
          : parsed.detectedGenre === 'fantasy'
          ? 'magic-forest'
          : parsed.detectedGenre === 'romance'
          ? 'park-garden'
          : 'home-living';

      if (!Array.isArray(parsed.locations)) {
        parsed.locations = [];
      }
      const locationBySceneId = new Map<string, Record<string, unknown>>();
      for (const loc of parsed.locations) {
        if (loc && typeof loc === 'object' && typeof loc.sceneId === 'string') {
          locationBySceneId.set(loc.sceneId, loc);
        }
      }

      // Fill missing Character Profile metadata cleanly
      const charProfileById = new Map<string, Record<string, unknown>>();
      if (Array.isArray(parsed.characters)) {
        for (const ch of parsed.characters) {
          if (!ch || typeof ch !== 'object') continue;
          const arch = String(ch.archetype || 'narrator');
          const cName = String(ch.name || 'Character');
          if (!ch.age) {
            ch.age =
              arch === 'child'
                ? '8 years old'
                : arch === 'female_old' || arch === 'male_old'
                ? '55 years old'
                : '20 years old';
          }
          if (!ch.gender) {
            ch.gender =
              arch === 'female_young' || arch === 'female_old' || arch === 'queen' || arch === 'ghost_female'
                ? 'Female'
                : 'Male';
          }
          if (!ch.skinTone) ch.skinTone = 'Warm natural Southeast Asian skin tone';
          if (!ch.hairstyle) ch.hairstyle = arch === 'female_old' ? 'Neat dark bun with subtle silver streaks' : 'Stylized 3D cartoon dark hair';
          if (!ch.clothing) ch.clothing = `${String(ch.costume || 'modern')} 3D cartoon outfit (${String(ch.primaryColor || '#2563EB')} & ${String(ch.accentColor || '#F59E0B')})`;
          if (!ch.faceDescription) ch.faceDescription = 'Expressive large 3D cartoon eyes, soft rounded cheeks, clean eyebrows, warm appealing Pixar-style facial structure';
          if (!ch.bodyProportions) ch.bodyProportions = arch === 'child' ? 'Compact stylized child proportions' : 'Balanced stylized animated feature-film proportions';
          if (!ch.personality) ch.personality = 'Expressive, grounded, emotionally clear';
          if (!ch.referencePrompt) {
            ch.referencePrompt = `High-quality 3D cartoon character reference turnaround sheet of ${cName} (${ch.age}, ${ch.gender}), ${ch.faceDescription}, ${ch.hairstyle}, wearing ${ch.clothing}, ${ch.skinTone}, ${ch.bodyProportions}, front and three-quarter view, Pixar/DreamWorks animation studio render, soft rim lighting, consistent character design`;
          }
          if (typeof ch.id === 'string') charProfileById.set(ch.id, ch);
        }
      }

      let lastRealWorldScene = fallbackRealWorldScene;
      for (let i = 0; i < parsed.slides.length; i++) {
        const slide = parsed.slides[i];
        if (!slide || typeof slide !== 'object') continue;

        if (
          !slide.isTitleCard &&
          !studioExplicitlyRequested &&
          (slide.sceneId === 'minimal-studio' || slide.sceneId === 'clean-corporate' || slide.sceneId === 'warm-aurora')
        ) {
          slide.sceneId = lastRealWorldScene;
        } else if (
          slide.sceneId &&
          slide.sceneId !== 'minimal-studio' &&
          slide.sceneId !== 'clean-corporate' &&
          slide.sceneId !== 'warm-aurora'
        ) {
          lastRealWorldScene = String(slide.sceneId);
        }

        if (!locationBySceneId.has(String(slide.sceneId))) {
          const autoLoc = {
            id: `loc_${String(slide.sceneId)}`,
            name: String(slide.production?.location || slide.sceneId),
            sceneId: String(slide.sceneId),
            description: String(
              slide.production?.backgroundDescription ||
                `Detailed cinematic 3D cartoon environment (${slide.sceneId}) with natural depth, architecture, foliage, and believable props.`
            ),
            lighting: String(slide.production?.lighting || `Natural ${slide.stageDirection?.timeOfDay || 'daylight'} 3D global illumination with soft grounded shadows`),
            atmosphere: String(slide.stageDirection?.weather && slide.stageDirection.weather !== 'auto' ? slide.stageDirection.weather : 'Cinematic warm depth and clear atmosphere'),
          };
          parsed.locations.push(autoLoc);
          locationBySceneId.set(String(slide.sceneId), autoLoc);
        }

        const pProf = slide.primaryCharacterId ? charProfileById.get(String(slide.primaryCharacterId)) : undefined;
        const sProf = slide.secondaryCharacterId ? charProfileById.get(String(slide.secondaryCharacterId)) : undefined;
        const locObj = locationBySceneId.get(String(slide.sceneId));

        if (!slide.production || typeof slide.production !== 'object') {
          slide.production = {};
        }
        const prod = slide.production;
        prod.sceneNumber = i + 1;
        if (!prod.sceneTitle) {
          prod.sceneTitle = `ឈុតទី ${i + 1}: ${String(slide.characterName || 'សាច់រឿង')}`;
        }
        if (!prod.location) prod.location = String(locObj?.name || slide.sceneId);
        if (!prod.locationId) prod.locationId = String(locObj?.id || `loc_${slide.sceneId}`);
        if (!Array.isArray(prod.charactersPresent) || prod.charactersPresent.length === 0) {
          const present: string[] = [];
          if (slide.characterName && slide.characterAction !== 'none') present.push(String(slide.characterName));
          if (sProf?.name && slide.secondaryArchetype && slide.secondaryArchetype !== 'none') {
            present.push(String(sProf.name));
          }
          prod.charactersPresent = present;
        }
        if (!prod.characterActions) {
          prod.characterActions = `${String(slide.characterName || 'Main character')} performs ${String(slide.characterAction || 'talk')}${
            sProf?.name ? `; ${String(sProf.name)} reacts (${String(slide.secondaryAction || 'listen')})` : ''
          }`;
        }
        if (!prod.facialExpressions) {
          prod.facialExpressions = `${String(slide.characterName || 'Speaker')}: ${String(slide.stageDirection?.primary?.emotion || 'expressive')}${
            sProf?.name ? `; ${String(sProf.name)}: ${String(slide.stageDirection?.secondary?.emotion || 'reactive')}` : ''
          }`;
        }
        if (!prod.backgroundDescription) {
          prod.backgroundDescription = String(
            locObj?.description || `Rich cinematic 3D cartoon ${slide.sceneId} environment with realistic lighting and props.`
          );
        }
        if (!prod.cameraAngle) prod.cameraAngle = `${String(slide.cameraShot || 'medium')} cinematic 16:9 shot`;
        if (!prod.cameraMovement) prod.cameraMovement = `Smooth ${String(slide.cameraMotion || 'zoom-in')} camera motion`;
        if (!prod.lighting) prod.lighting = String(locObj?.lighting || 'Cinematic 3D directional lighting with warm rim light and grounded shadows');
        if (!prod.soundEffects) prod.soundEffects = slide.sfx && slide.sfx !== 'none' ? `${slide.sfx} + natural room/outdoor ambience` : 'Natural ambient environment soundscape';

        const identityClause = [
          pProf
            ? `${String(pProf.name)} (${String(pProf.age)}, ${String(pProf.gender)}, ${String(pProf.faceDescription)}, ${String(pProf.hairstyle)}, wearing ${String(pProf.clothing)})`
            : String(slide.characterName || '3D cartoon character'),
          sProf
            ? `and ${String(sProf.name)} (${String(sProf.age)}, ${String(sProf.gender)}, ${String(sProf.hairstyle)}, wearing ${String(sProf.clothing)})`
            : '',
        ]
          .filter(Boolean)
          .join(' ');

        if (!prod.imagePrompt || String(prod.imagePrompt).length < 40) {
          prod.imagePrompt = `High-quality cinematic 3D cartoon animation still frame (16:9 widescreen, Pixar/DreamWorks quality): ${identityClause}. Action: ${prod.characterActions}. Facial expressions: ${prod.facialExpressions}. Environment: ${prod.backgroundDescription}. Camera: ${prod.cameraAngle}. Lighting: ${prod.lighting}. Detailed 3D textures, expressive eyes, natural shadows, consistent character identity.`;
        }
        if (!prod.imageToVideoPrompt || String(prod.imageToVideoPrompt).length < 30) {
          prod.imageToVideoPrompt = `Smooth 3D cartoon animation clip: ${prod.characterActions}. Only ${String(slide.characterName || 'the speaking character')} performs synchronized dialogue lip-sync while ${sProf?.name ? `${String(sProf.name)} reacts naturally with blinking and subtle body language` : 'blinking and moving expressively'}. Camera executes ${prod.cameraMovement}. Natural cloth/hair physics, ${prod.lighting}, subtle ambient environmental motion.`;
        }
        if (!prod.negativePrompt) {
          prod.negativePrompt = DEFAULT_NEGATIVE_PROMPT;
        }
      }

      // Deterministic Locked Character Reference enforcement pass:
      // Pins matched characters across characters[] and every slide so AI can NEVER drift face/hair/costume/ID!
      if (normalizedLockedChars.length > 0) {
        const lockedById = new Map<string, Record<string, unknown>>();
        for (const lc of normalizedLockedChars) {
          lockedById.set(String(lc.id).trim(), lc);
        }

        const resolveLockedChar = (
          idCandidate?: unknown,
          nameCandidate?: unknown,
          archCandidate?: unknown
        ): Record<string, unknown> | undefined => {
          const idStr = typeof idCandidate === 'string' ? idCandidate.trim() : '';
          if (idStr && lockedById.has(idStr)) return lockedById.get(idStr);
          const nameStr = typeof nameCandidate === 'string' ? nameCandidate.trim() : '';
          const archStr = typeof archCandidate === 'string' ? archCandidate.trim() : '';
          for (const lc of normalizedLockedChars) {
            const lcName = String(lc.name || '').trim();
            if (nameStr && lcName && (nameStr === lcName || nameStr.includes(lcName) || lcName.includes(nameStr))) {
              return lc;
            }
          }
          if (nameStr) {
            if (/តា\s*សណ្ឋាគារ|ម្ចាស់សណ្ឋាគារ|លោកតាចាស់|លោកតា/.test(nameStr) && lockedById.has('CHAR_01_HOTEL_GRANDPA')) {
              return lockedById.get('CHAR_01_HOTEL_GRANDPA');
            }
            if (/វិសាល|ក្មេងប្រុស/.test(nameStr) && lockedById.has('CHAR_02_VISAL')) {
              return lockedById.get('CHAR_02_VISAL');
            }
            if (/អ្នកបម្រើ|ស្ត្រីបម្រើ|បុគ្គលិកសម្អាត/.test(nameStr) && lockedById.has('CHAR_03_HOTEL_MAID')) {
              return lockedById.get('CHAR_03_HOTEL_MAID');
            }
            if (/ខ្មោចស្រី|ខ្មោចស្ត្រី|ខ្មោច|វិញ្ញាណ|អារក្សវិញ្ញាណ|ស្ត្រីក្នុងកញ្ចក់/.test(nameStr) && lockedById.has('CHAR_04_FEMALE_GHOST')) {
              return lockedById.get('CHAR_04_FEMALE_GHOST');
            }
          }
          if (archStr === 'ghost_female' && lockedById.has('CHAR_04_FEMALE_GHOST')) {
            return lockedById.get('CHAR_04_FEMALE_GHOST');
          }
          return undefined;
        };

        const toCharacterPayload = (lc: Record<string, unknown>) => {
          const appObj = (lc.appearance && typeof lc.appearance === 'object' ? lc.appearance : lc) as Record<string, unknown>;
          return {
            id: String(lc.id),
            name: String(lc.name || ''),
            age: String(lc.age || ''),
            gender: String(lc.gender || ''),
            faceDescription: String(lc.faceDescription || ''),
            hairstyle: String(lc.hairstyle || ''),
            clothing: String(lc.clothing || ''),
            bodyProportions: String(lc.bodyProportions || ''),
            skinTone: String(lc.skinTone || ''),
            personality: String(lc.personality || ''),
            referencePrompt: String(lc.referencePrompt || ''),
            archetype: String(lc.archetype || appObj.archetype || 'narrator'),
            costume: String(appObj.costume || lc.costume || 'modern'),
            primaryColor: String(appObj.primaryColor || '#2563EB'),
            accentColor: String(appObj.accentColor || '#F59E0B'),
            hairColor: String(appObj.hairColor || '#16161a'),
            referenceImageUrl: lc.referenceImageUrl,
            referenceCropIndex: lc.referenceCropIndex,
            lockedIdentity: true,
          };
        };

        const usedLockedIds = new Set<string>();
        const rewrittenChars: Array<Record<string, unknown>> = [];
        const seenCharIds = new Set<string>();
        const aiIdToLockedChar = new Map<string, Record<string, unknown>>();

        if (Array.isArray(parsed.characters)) {
          for (const ch of parsed.characters) {
            if (!ch || typeof ch !== 'object') continue;
            const lockedMatch = resolveLockedChar(ch.id, ch.name, ch.archetype);
            if (lockedMatch) {
              const lid = String(lockedMatch.id);
              if (typeof ch.id === 'string' && ch.id.trim()) {
                aiIdToLockedChar.set(ch.id.trim(), lockedMatch);
              }
              usedLockedIds.add(lid);
              if (!seenCharIds.has(lid)) {
                rewrittenChars.push(toCharacterPayload(lockedMatch));
                seenCharIds.add(lid);
              }
            } else {
              const cid = String(ch.id || `char_${rewrittenChars.length + 1}`);
              if (!seenCharIds.has(cid)) {
                rewrittenChars.push(ch);
                seenCharIds.add(cid);
              }
            }
          }
        }

        for (const slide of parsed.slides) {
          if (!slide || typeof slide !== 'object') continue;
          const pLocked =
            (typeof slide.primaryCharacterId === 'string' && aiIdToLockedChar.get(slide.primaryCharacterId.trim())) ||
            resolveLockedChar(slide.primaryCharacterId, slide.characterName, slide.characterArchetype);
          if (pLocked) {
            const lid = String(pLocked.id);
            const pArch = String(pLocked.archetype || (pLocked.appearance as Record<string, unknown> | undefined)?.archetype || slide.characterArchetype);
            slide.primaryCharacterId = lid;
            slide.characterName = String(pLocked.name || slide.characterName);
            slide.characterArchetype = pArch;
            usedLockedIds.add(lid);
            if (!seenCharIds.has(lid)) {
              rewrittenChars.push(toCharacterPayload(pLocked));
              seenCharIds.add(lid);
            }
          }

          if (slide.secondaryCharacterId || (slide.secondaryArchetype && slide.secondaryArchetype !== 'none')) {
            const secCandidateName =
              Array.isArray(slide.production?.charactersPresent) && slide.production.charactersPresent.length > 1
                ? slide.production.charactersPresent.find((nm: unknown) => String(nm) !== String(slide.characterName))
                : '';
            const sLocked =
              (typeof slide.secondaryCharacterId === 'string' && aiIdToLockedChar.get(slide.secondaryCharacterId.trim())) ||
              resolveLockedChar(slide.secondaryCharacterId, secCandidateName, slide.secondaryArchetype);
            if (sLocked && String(sLocked.id) !== String(slide.primaryCharacterId)) {
              const sid = String(sLocked.id);
              const sArch = String(sLocked.archetype || (sLocked.appearance as Record<string, unknown> | undefined)?.archetype || slide.secondaryArchetype);
              slide.secondaryCharacterId = sid;
              slide.secondaryArchetype = sArch;
              usedLockedIds.add(sid);
              if (!seenCharIds.has(sid)) {
                rewrittenChars.push(toCharacterPayload(sLocked));
                seenCharIds.add(sid);
              }
            }
          }

          if (slide.tertiaryCharacterId || (slide.tertiaryArchetype && slide.tertiaryArchetype !== 'none')) {
            const tertCandidateName =
              Array.isArray(slide.production?.charactersPresent) && slide.production.charactersPresent.length > 2
                ? slide.production.charactersPresent[2]
                : '';
            const tLocked =
              (typeof slide.tertiaryCharacterId === 'string' && aiIdToLockedChar.get(slide.tertiaryCharacterId.trim())) ||
              resolveLockedChar(slide.tertiaryCharacterId, tertCandidateName, slide.tertiaryArchetype);
            if (
              tLocked &&
              String(tLocked.id) !== String(slide.primaryCharacterId) &&
              String(tLocked.id) !== String(slide.secondaryCharacterId)
            ) {
              const tid = String(tLocked.id);
              const tArch = String(tLocked.archetype || (tLocked.appearance as Record<string, unknown> | undefined)?.archetype || slide.tertiaryArchetype);
              slide.tertiaryCharacterId = tid;
              slide.tertiaryArchetype = tArch;
              usedLockedIds.add(tid);
              if (!seenCharIds.has(tid)) {
                rewrittenChars.push(toCharacterPayload(tLocked));
                seenCharIds.add(tid);
              }
            }
          }

          // Remap speakerCharacterId into canonical locked Character ID (or clear for narrator audio-only)
          if (slide.speakerRole === 'narrator') {
            slide.speakerCharacterId = '';
          } else if (typeof slide.speakerCharacterId === 'string' && slide.speakerCharacterId.trim()) {
            const spkLocked =
              aiIdToLockedChar.get(slide.speakerCharacterId.trim()) ||
              resolveLockedChar(slide.speakerCharacterId, slide.characterName, slide.characterArchetype);
            if (spkLocked) {
              slide.speakerCharacterId = String(spkLocked.id);
            }
          } else if (slide.primaryCharacterId) {
            slide.speakerCharacterId = String(slide.primaryCharacterId);
          }

          // Special cinematic interaction detection (Scene 12/13 mirror-haunt & Scene 16 hold-hands-run)
          const slideText = `${String(slide.text || '')} ${String(slide.subtext || '')}`;
          if (slide.stageDirection && typeof slide.stageDirection === 'object') {
            if (/កាន់ដៃ.*រត់|រត់.*កាន់ដៃ|កាន់ដៃគ្នារត់/.test(slideText)) {
              slide.stageDirection.interaction = 'hold-hands-run';
            } else if (/កញ្ចក់/.test(slideText) && /ខ្មោច|វិញ្ញាណ|អណ្ដែត/.test(slideText)) {
              slide.stageDirection.interaction = 'mirror-haunt';
            }
          }

          const boundTag = [
            slide.primaryCharacterId && lockedById.has(String(slide.primaryCharacterId)) ? String(slide.primaryCharacterId) : '',
            slide.secondaryCharacterId && lockedById.has(String(slide.secondaryCharacterId)) ? String(slide.secondaryCharacterId) : '',
            slide.tertiaryCharacterId && lockedById.has(String(slide.tertiaryCharacterId)) ? String(slide.tertiaryCharacterId) : '',
          ]
            .filter(Boolean)
            .join(', ');

          if (boundTag && slide.production && typeof slide.production === 'object') {
            const existingImgPrompt = String(slide.production.imagePrompt || '');
            if (!existingImgPrompt.includes('LOCKED CHARACTER ID')) {
              slide.production.imagePrompt = `[LOCKED CHARACTER ID: ${boundTag} — strictly match attached Character Reference sheet face, hair, clothing & proportions] ${existingImgPrompt}`;
            }
          }
        }

        // Always keep all 4 locked reference characters available at the top of the Character Bible when any locked ID was used
        if (usedLockedIds.size > 0) {
          for (const lc of normalizedLockedChars) {
            const lid = String(lc.id);
            if (!seenCharIds.has(lid)) {
              rewrittenChars.push(toCharacterPayload(lc));
              seenCharIds.add(lid);
            }
          }
        }
        parsed.characters = rewrittenChars;
      }

      res.json(parsed);
    } catch (err: unknown) {
      handleApiError(res, err, 'មានបញ្ហាក្នុងការវិភាគ Script និងបែងចែកតួអង្គ។');
    }
  });

  // 1B. Automatic Quality Control Single-Shot Regenerator (fixes any scene failing QC while locking Character Bible & location continuity)
  app.post('/api/regenerate-shot', async (req, res) => {
    try {
      const {
        slide,
        slideIndex = 0,
        totalSlides = 1,
        characters = [],
        locations = [],
        prevSceneId = '',
        nextSceneId = '',
        qcIssues = [],
        customNote = '',
        genre = 'general',
      } = req.body ?? {};

      if (!slide || typeof slide !== 'object' || typeof slide.text !== 'string') {
        res.status(400).json({ error: 'ទិន្នន័យឈុតមិនត្រឹមត្រូវទេ។' });
        return;
      }
      if (!process.env.GEMINI_API_KEY) {
        res.status(500).json({
          error: 'មិនទាន់មាន GEMINI_API_KEY ទេ។ សូមពិនិត្យ API Key នៅក្នុង Settings > Secrets។',
        });
        return;
      }

      const regenPrompt = `You are a Senior 3D Animation Film Director & Quality Control Supervisor.
Regenerate and improve Shot #${Number(slideIndex) + 1} of ${Number(totalSlides)} for a "${genre}" 3D cartoon animated film.

LOCKED ORIGINAL DIALOGUE / NARRATION (DO NOT ALTER OR SUMMARIZE):
"${slide.text}"

LOCKED CHARACTER BIBLE (preserve EXACT character IDs, faces, hair, clothing, skin tone):
${JSON.stringify(characters, null, 2)}

LOCATION BIBLE (preserve continuity; prevSceneId="${prevSceneId}", nextSceneId="${nextSceneId}"; NO plain studio backgrounds unless requested):
${JSON.stringify(locations, null, 2)}

CURRENT SHOT STATE:
${JSON.stringify({
  sceneId: slide.sceneId,
  characterName: slide.characterName,
  characterArchetype: slide.characterArchetype,
  secondaryArchetype: slide.secondaryArchetype,
  characterAction: slide.characterAction,
  secondaryAction: slide.secondaryAction,
  cameraShot: slide.cameraShot,
  stageDirection: slide.stageDirection,
})}

QUALITY CONTROL ISSUES TO FIX:
${Array.isArray(qcIssues) && qcIssues.length > 0 ? qcIssues.join('\n- ') : 'Upgrade visual quality, physical acting, camera composition, and Image / Image-to-Video prompts.'}
${customNote ? `\nDIRECTOR NOTE: ${customNote}` : ''}

Return a strictly upgraded JSON object fixing ALL issues while preserving exact character identity, speaker lip-sync accuracy, realistic believable environment continuity, and high-quality 3D cartoon animation style.`;

      const REGEN_ACTION_ENUM = [
        'talk', 'explain', 'teach', 'study', 'work', 'drink', 'sit-talk', 'walk', 'run',
        'sampeah', 'knock', 'think', 'happy', 'wave', 'sad', 'surprised', 'angry', 'scared',
        'fight', 'cast-magic', 'romance', 'laugh', 'sleep', 'wake-up', 'eat', 'cook', 'sweep',
        'farm', 'play', 'cry', 'pray', 'carry', 'none',
      ];
      const REGEN_CHOREO_SCHEMA = {
        type: Type.OBJECT,
        properties: {
          posture: {
            type: Type.STRING,
            enum: ['auto', 'stand', 'sit', 'lie-bed', 'lie-ground', 'kneel', 'crouch', 'jump', 'float'],
          },
          movement: {
            type: Type.STRING,
            enum: ['auto', 'still', 'walk-in', 'walk-across', 'run-across', 'approach-partner', 'step-back', 'fall-down', 'pace', 'dance', 'tremble'],
          },
          armGesture: {
            type: Type.STRING,
            enum: ['auto', 'natural', 'point-at-partner', 'cross-arms', 'hands-on-hips', 'reach-out', 'hug', 'give-item', 'cover-face', 'head-hold', 'cheer', 'push-away', 'wave', 'stretch-up', 'sampeah', 'swing-tool'],
          },
          headGesture: {
            type: Type.STRING,
            enum: ['auto', 'look-camera', 'look-partner', 'nod', 'shake-no', 'look-down', 'look-up', 'tilt-curious', 'sleep-rest'],
          },
          emotion: {
            type: Type.STRING,
            enum: ['auto', 'neutral', 'happy', 'laugh', 'sad', 'cry', 'angry', 'scared', 'surprised', 'love', 'sleepy', 'tired', 'proud', 'pain'],
          },
          prop: {
            type: Type.STRING,
            enum: ['auto', 'none', 'blanket-bed', 'phone', 'rice-bowl', 'cooking-ladle', 'cooking-pot', 'kettle', 'broom', 'hoe', 'basket', 'sword', 'magic-staff', 'book', 'coffee-cup', 'pointer-stick', 'flower-bouquet', 'gift-box', 'money-bag', 'water-bucket', 'umbrella', 'lantern', 'medicine-bottle', 'letter', 'guitar', 'fishing-rod', 'trophy', 'axe', 'flashlight', 'ball'],
          },
          vfx: {
            type: Type.STRING,
            enum: ['auto', 'none', 'zzz', 'tears', 'hearts', 'anger-mark', 'sweat-drop', 'sparkles', 'question-mark', 'exclamation', 'music-notes', 'magic-aura', 'fire-sparks'],
          },
        },
        required: ['posture', 'movement', 'armGesture', 'headGesture', 'emotion', 'prop', 'vfx'],
      };

      const REGEN_POSE_SCHEMA = {
        type: Type.OBJECT,
        properties: {
          spinePitch: { type: Type.NUMBER },
          headPitch: { type: Type.NUMBER },
          leftShoulderX: { type: Type.NUMBER },
          leftElbowX: { type: Type.NUMBER },
          rightShoulderX: { type: Type.NUMBER },
          rightElbowX: { type: Type.NUMBER },
        },
      };

      const REGEN_PRIMARY_CHOREO_SCHEMA = {
        type: Type.OBJECT,
        properties: {
          ...REGEN_CHOREO_SCHEMA.properties,
          customMotion: {
            type: Type.OBJECT,
            properties: {
              label: { type: Type.STRING },
              cycleSpeed: { type: Type.NUMBER },
              poseA: REGEN_POSE_SCHEMA,
              poseB: REGEN_POSE_SCHEMA,
            },
            required: ['poseA', 'poseB'],
          },
          customProp: {
            type: Type.OBJECT,
            properties: {
              name: { type: Type.STRING },
              attachTo: { type: Type.STRING, enum: ['right-hand', 'left-hand', 'both-hands'] },
              hasSteam: { type: Type.BOOLEAN },
              parts: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    shape: { type: Type.STRING, enum: ['box', 'cylinder', 'sphere', 'cone', 'torus'] },
                    pos: { type: Type.ARRAY, items: { type: Type.NUMBER } },
                    scale: { type: Type.ARRAY, items: { type: Type.NUMBER } },
                    color: { type: Type.STRING },
                  },
                  required: ['shape', 'pos', 'scale', 'color'],
                },
              },
            },
            required: ['name', 'attachTo', 'parts'],
          },
        },
        required: ['posture', 'movement', 'armGesture', 'headGesture', 'emotion', 'prop', 'vfx'],
      };

      const regenSchema = {
        type: Type.OBJECT,
        properties: {
          sceneId: {
            type: Type.STRING,
            enum: [
              'bedroom', 'kitchen-dining', 'market-street', 'temple-pagoda', 'river-pond',
              'mountain-forest', 'angkor-temple', 'royal-palace', 'magic-forest', 'action-arena',
              'home-living', 'khmer-village', 'sunrise-countryside', 'office-work', 'city-street',
              'park-garden', 'hospital-room', 'cozy-cafe', 'classroom-library', 'ocean-sunset',
              'modern-city', 'old-hotel', 'lobby-midnight', 'door-room-7', 'empty-room',
              'mirror-ghost', 'mirror-morning', 'storm-night', 'misty-forest', 'blood-eclipse',
            ],
          },
          characterAction: { type: Type.STRING, enum: REGEN_ACTION_ENUM },
          secondaryAction: { type: Type.STRING, enum: REGEN_ACTION_ENUM },
          cameraShot: {
            type: Type.STRING,
            enum: ['medium', 'closeup', 'two-shot', 'over-shoulder', 'walk-in', 'wide-stage'],
          },
          cameraMotion: {
            type: Type.STRING,
            enum: ['zoom-in', 'zoom-out', 'pan-left', 'pan-right', 'drift', 'horror-shake', 'static'],
          },
          stageDirection: {
            type: Type.OBJECT,
            properties: {
              primary: REGEN_PRIMARY_CHOREO_SCHEMA,
              secondary: REGEN_CHOREO_SCHEMA,
              timeOfDay: { type: Type.STRING, enum: ['auto', 'morning', 'noon', 'sunset', 'night'] },
              weather: { type: Type.STRING, enum: ['auto', 'clear', 'rain', 'petals', 'fireflies', 'snow', 'mist'] },
              interaction: {
                type: Type.STRING,
                enum: ['none', 'face-each-other', 'side-by-side', 'hug', 'chase', 'confront', 'comfort-fallen', 'wake-sleeper', 'give-receive', 'battle-clash'],
              },
            },
            required: ['primary', 'secondary', 'timeOfDay', 'weather', 'interaction'],
          },
          production: {
            type: Type.OBJECT,
            properties: {
              sceneNumber: { type: Type.INTEGER },
              sceneTitle: { type: Type.STRING },
              location: { type: Type.STRING },
              locationId: { type: Type.STRING },
              charactersPresent: { type: Type.ARRAY, items: { type: Type.STRING } },
              characterActions: { type: Type.STRING },
              facialExpressions: { type: Type.STRING },
              backgroundDescription: { type: Type.STRING },
              cameraAngle: { type: Type.STRING },
              cameraMovement: { type: Type.STRING },
              lighting: { type: Type.STRING },
              soundEffects: { type: Type.STRING },
              imagePrompt: { type: Type.STRING },
              imageToVideoPrompt: { type: Type.STRING },
              negativePrompt: { type: Type.STRING },
            },
            required: [
              'sceneNumber',
              'sceneTitle',
              'location',
              'charactersPresent',
              'characterActions',
              'facialExpressions',
              'backgroundDescription',
              'cameraAngle',
              'cameraMovement',
              'lighting',
              'soundEffects',
              'imagePrompt',
              'imageToVideoPrompt',
              'negativePrompt',
            ],
          },
        },
        required: ['sceneId', 'characterAction', 'secondaryAction', 'cameraShot', 'cameraMotion', 'stageDirection', 'production'],
      };

      const response = await generateStructuredWithResilience(regenPrompt, regenSchema, true);

      const raw = (response.text ?? '{}').trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
      const regenerated = JSON.parse(raw);
      if (regenerated.production) {
        regenerated.production.sceneNumber = Number(slideIndex) + 1;
      }
      res.json(regenerated);
    } catch (err: unknown) {
      handleApiError(res, err, 'មិនអាចបង្កើតឈុតនេះឡើងវិញបានទេ។');
    }
  });

  // 1C. REAL MULTIMODAL VISUAL QUALITY CONTROL (Gemini Vision inspects the ACTUAL rendered 3D JPEG frame vs reference sheet & script — NEVER fakes a PASS!)
  app.post('/api/visual-qc', async (req, res) => {
    try {
      const {
        imageBase64,
        scriptText = '',
        expectedLocation = '',
        expectedCharacter = '',
        expectedAction = '',
        expectedProp = '',
        sceneNumber = 1,
        characterId = '',
        speakerRole = 'character',
        speakerCharacterId = '',
        visibleCharacters = [],
        useCharacterReference = false,
      } = req.body ?? {};

      if (typeof imageBase64 !== 'string' || imageBase64.trim().length < 20) {
        res.status(400).json({ error: 'គ្មានរូបភាព 3D សម្រាប់ត្រួតពិនិត្យទេ។' });
        return;
      }
      if (!process.env.GEMINI_API_KEY) {
        res.status(500).json({
          error: 'មិនទាន់មាន GEMINI_API_KEY ទេ។ សូមពិនិត្យ API Key នៅក្នុង Settings > Secrets។',
        });
        return;
      }

      const stripped = imageBase64.replace(/^data:image\/[a-zA-Z0-9+.-]+;base64,/, '').trim();
      if (stripped.length > 5_500_000) {
        res.status(400).json({ error: 'ទំហំរូបភាពធំពេកសម្រាប់ត្រួតពិនិត្យ។' });
        return;
      }
      const mimeMatch = imageBase64.match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,/);
      const mimeType = mimeMatch ? mimeMatch[1] : 'image/jpeg';

      const visibleList = Array.isArray(visibleCharacters) ? visibleCharacters.map(String) : [];
      const needsHotelRef =
        Boolean(useCharacterReference) ||
        String(characterId).startsWith('CHAR_0') ||
        visibleList.some((v) => v.includes('CHAR_0'));

      const refSheetBase64 = needsHotelRef ? getHotelReferenceSheetBase64() : null;

      const refCheckBlock = refSheetBase64
        ? `\n5. STRICT CHARACTER REFERENCE IDENTITY CHECK (MANDATORY):
The FIRST image attached is the OFFICIAL 4-panel Character Reference Sheet:
- Panel 1 (CHAR_01_HOTEL_GRANDPA): 68yo Cambodian grandfather, silver-grey swept-back hair, grey moustache & goatee, NO glasses, slate blue-grey short-sleeve mandarin shirt, dark trousers, brown sandals.
- Panel 2 (CHAR_02_VISAL): 12yo Cambodian boy, fluffy black hair, large brown eyes, royal-blue polo shirt, dark shorts, white socks, blue sneakers.
- Panel 3 (CHAR_03_HOTEL_MAID): 23yo Cambodian woman, high black ponytail with pink hair tie, pink hotel maid uniform dress with white collar & white apron, black flats.
- Panel 4 (CHAR_04_FEMALE_GHOST): pale bluish-grey skin, long wild black hair, glowing white eyes, tattered antique ivory-white gown, barefoot.
Compare the ACTUAL 3D characters rendered in the SECOND image pixel-by-pixel against their locked reference panels. Check face, hairstyle, clothing colors/cut, proportions, and confirm NO unwanted 5th narrator character replaced the real cast!`
        : '';

      const visionPrompt = `You are a Strict 3D Cartoon Animation Visual Quality Control & Character Identity Supervisor.
Inspect the ${refSheetBase64 ? 'SECOND attached image (the ACTUAL rendered 3D cartoon animation frame' : 'ACTUAL rendered 3D cartoon animation frame'} for Shot #${Number(sceneNumber)}${refSheetBase64 ? ')' : ''} and honestly verify whether the visible 3D pixels match BOTH the script AND the Character Reference Sheet. NEVER rubber-stamp or fabricate a pass!

SCRIPT LINE:
"${String(scriptText).trim()}"

EXPECTED DIRECTION:
- Location / 3D Environment: ${String(expectedLocation || 'match script')}
- Primary Character: ${String(expectedCharacter || 'match script')}${characterId ? ` (Locked Character ID: ${String(characterId)})` : ''}
- Visible Cast Expected: ${visibleList.length > 0 ? visibleList.join(', ') : String(expectedCharacter || 'match script')}
- Speaker Role: ${String(speakerRole)} ${speakerCharacterId ? `(ONLY ${String(speakerCharacterId)} should speak/lip-sync)` : '(Audio-only narration — NO actor should lip-sync and NO visible narrator character should appear)'}
- Expected Action / Posture: ${String(expectedAction || 'match script')}
- Expected Handheld Object / Prop: ${String(expectedProp || 'match script')}

CHECK STRICTLY FROM THE PIXELS YOU SEE:
1. Environment: Does the 3D background match the scripted place?
2. Character Identity vs Reference Sheet: Do hairstyle, face, clothing, colors, and proportions match the locked reference sheet (and NOT an old generic character)?
3. Visible Cast & Physical Actor: Are the right characters visibly present and performing the scripted action (and is there NO unnecessary 5th narrator character)?
4. Speaker & Framing: Are the characters clearly framed without severe clipping or blank screen?${refCheckBlock}

Return JSON:
- "matchesScript": true ONLY if visualScore >= 75 AND identityPassed is true AND posture, cast, and location match the script.
- "visualScore": integer from 0 to 100.
- "identityPassed": true ONLY if the rendered 3D characters visually match the locked Character Reference Sheet (hair, clothing, proportions, identity).
- "identityScore": integer from 0 to 100 measuring visual fidelity to the Character Reference Sheet.
- "lipSyncCheck": concise Khmer note verifying speaker role vs visible characters.
- "actorCheck": concise Khmer note verifying visible cast & physical actor match the script.
- "observedScene": concise 1-2 sentence Khmer summary of what you ACTUALLY see in this rendered 3D frame.
- "mismatches": array of concise Khmer mismatch items (empty array [] only if genuinely accurate).
- "autoFixDirective": actionable fix instruction if mismatches exist, otherwise "".`;

      const visualQcSchema = {
        type: Type.OBJECT,
        properties: {
          matchesScript: { type: Type.BOOLEAN },
          visualScore: { type: Type.INTEGER },
          identityPassed: { type: Type.BOOLEAN },
          identityScore: { type: Type.INTEGER },
          lipSyncCheck: { type: Type.STRING },
          actorCheck: { type: Type.STRING },
          observedScene: { type: Type.STRING },
          mismatches: { type: Type.ARRAY, items: { type: Type.STRING } },
          autoFixDirective: { type: Type.STRING },
        },
        required: [
          'matchesScript',
          'visualScore',
          'identityPassed',
          'identityScore',
          'lipSyncCheck',
          'actorCheck',
          'observedScene',
          'mismatches',
          'autoFixDirective',
        ],
      };

      const contents = [
        ...(refSheetBase64
          ? [
              {
                inlineData: {
                  mimeType: 'image/png',
                  data: refSheetBase64,
                },
              },
            ]
          : []),
        {
          inlineData: {
            mimeType,
            data: stripped,
          },
        },
        { text: visionPrompt },
      ];

      try {
        const response = await generateStructuredWithResilience(contents, visualQcSchema, true);

        const raw = (response.text ?? '{}')
          .trim()
          .replace(/^```(?:json)?\s*/i, '')
          .replace(/\s*```$/i, '')
          .trim();
        const verdict = JSON.parse(raw);
        const identityScore = Math.max(0, Math.min(100, Number(verdict.identityScore) || 0));
        const visualScore = Math.max(0, Math.min(100, Number(verdict.visualScore) || 0));
        const identityPassed = Boolean(verdict.identityPassed) && identityScore >= 70;
        const matchesScript = Boolean(verdict.matchesScript) && identityPassed && visualScore >= 75;

        res.json({
          matchesScript,
          visualScore,
          identityPassed,
          identityScore,
          referenceChecked: Boolean(refSheetBase64),
          lipSyncCheck: String(verdict.lipSyncCheck || ''),
          actorCheck: String(verdict.actorCheck || ''),
          observedScene: String(verdict.observedScene || ''),
          mismatches: Array.isArray(verdict.mismatches) ? verdict.mismatches.map(String) : [],
          autoFixDirective: String(verdict.autoFixDirective || ''),
        });
      } catch (visionErr: unknown) {
        const errMsg = visionErr instanceof Error ? visionErr.message : String(visionErr ?? '');
        if (errMsg.includes('API_KEY_INVALID') || errMsg.includes('PERMISSION_DENIED')) {
          throw visionErr;
        }
        // NEVER fake a PASS when Gemini Vision is temporarily busy/unavailable!
        console.warn('Gemini /api/visual-qc temporarily unavailable — returning honest unverified status (NOT PASS):', errMsg.slice(0, 180));
        res.json({
          matchesScript: false,
          visualScore: 0,
          identityPassed: false,
          identityScore: 0,
          referenceChecked: false,
          lipSyncCheck: 'មិនទាន់អាចផ្ទៀងផ្ទាត់ដោយ AI Vision បានទេ (សេវាកំពុងរវល់)',
          actorCheck: 'មិនទាន់បានពិនិត្យភីកសែលពិត',
          observedScene: `មិនអាចផ្ទៀងផ្ទាត់រូបភាព 3D ឈុត #${Number(sceneNumber)} ដោយ AI Vision បានទេនៅពេលនេះ។ ប្រព័ន្ធមិនដាក់ PASS ក្លែងក្លាយឡើយ — សូមចុចសាកល្បងម្តងទៀត។`,
          mismatches: ['AI Vision មិនអាចពិនិត្យភីកសែលរូបភាពបានបណ្តោះអាសន្ន (មិនទាន់ PASS ទេ)'],
          autoFixDirective: '',
        });
      }
    } catch (err: unknown) {
      handleApiError(res, err, 'មិនអាចត្រួតពិនិត្យរូបភាព 3D ដោយ AI Vision បានទេ។');
    }
  });

  // 2. Single-request Multi-Character Cast TTS using gemini-3.8-flash-tts (Male + Female + Young + Old + Child + Ghost in ONE API call!)
  app.post('/api/tts-cast', async (req, res) => {
    try {
      const { segments } = req.body ?? {};
      if (!Array.isArray(segments) || segments.length === 0) {
        res.status(400).json({ error: 'គ្មានអត្ថបទសម្រាប់បង្កើតសំឡេងតួអង្គទេ។' });
        return;
      }

      if (!process.env.GEMINI_API_KEY) {
        res.status(500).json({
          error:
            'មិនទាន់មាន GEMINI_API_KEY ទេ។ សូមពិនិត្យ API Key នៅក្នុង Settings > Secrets។',
        });
        return;
      }

      const normalized = segments
        .filter((s) => s && typeof s.text === 'string' && s.text.trim().length > 0)
        .slice(0, 35)
        .map((s) => {
          const archetype =
            typeof s.characterArchetype === 'string' && ARCHETYPE_CAST_STYLE[s.characterArchetype]
              ? s.characterArchetype
              : 'narrator';
          const meta = ARCHETYPE_CAST_STYLE[archetype];
          return {
            text: String(s.text).trim(),
            archetype,
            speakerGroup: meta.speakerGroup,
            singleVoice: meta.singleVoice,
            style: typeof s.voiceStyle === 'string' && s.voiceStyle.trim() ? s.voiceStyle.trim() : meta.style,
          };
        });

      if (normalized.length === 0) {
        res.status(400).json({ error: 'គ្មានអត្ថបទសម្រាប់បង្កើតសំឡេងតួអង្គទេ។' });
        return;
      }

      const cacheKey = `cast::${JSON.stringify(normalized)}`;
      const cached = ttsCache.get(cacheKey);
      if (cached) {
        res.json({ ...cached, cached: true });
        return;
      }

      const hasMale = normalized.some((s) => s.speakerGroup === 'MaleCast');
      const hasFemale = normalized.some((s) => s.speakerGroup === 'FemaleCast');
      const useDualSpeaker = hasMale && hasFemale;

      const callFlashTtsCast = async () => {
        if (useDualSpeaker) {
          const parts = normalized.map((seg) => ({
            text: `${seg.speakerGroup}: ${seg.text}`,
            speechMetadata: {
              speaker: seg.speakerGroup,
              style: seg.style,
            },
          }));

          return ttsAi.models.generateContent({
            model: 'gemini-3.8-flash-tts',
            contents: [{ role: 'user', parts }],
            config: {
              responseModalities: ['AUDIO'],
              speechConfig: {
                multiSpeakerVoiceConfig: {
                  speakerVoiceConfigs: [
                    {
                      speaker: 'MaleCast',
                      voiceConfig: {
                        prebuiltVoiceConfig: { voiceName: 'Charon' },
                      },
                    },
                    {
                      speaker: 'FemaleCast',
                      voiceConfig: {
                        prebuiltVoiceConfig: { voiceName: 'Kore' },
                      },
                    },
                  ],
                },
              },
            },
          });
        }

        const primaryVoice = normalized[0].singleVoice;
        const parts = normalized.map((seg) => ({
          text: seg.text,
          speechMetadata: {
            style: seg.style,
          },
        }));

        return ttsAi.models.generateContent({
          model: 'gemini-3.8-flash-tts',
          contents: [{ role: 'user', parts }],
          config: {
            responseModalities: ['AUDIO'],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: { voiceName: primaryVoice },
              },
            },
          },
        });
      };

      const callLiteTtsFallback = async () => {
        const primaryVoice = normalized[0].singleVoice;
        const combinedText = normalized.map((seg) => seg.text).join(' ។ ');
        return ttsAi.models.generateContent({
          model: 'gemini-3.8-flash-lite-tts',
          contents: [
            {
              role: 'user',
              parts: [
                {
                  text: combinedText,
                  speechMetadata: {
                    style:
                      'Speak fluent Khmer (Cambodian) clearly and expressively, shifting vocal tone naturally between characters and narration',
                  },
                },
              ],
            },
          ],
          config: {
            responseModalities: ['AUDIO'],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: { voiceName: primaryVoice },
              },
            },
          },
        });
      };

      let response;
      try {
        response = await callFlashTtsCast();
      } catch (primaryErr: unknown) {
        const msg = primaryErr instanceof Error ? primaryErr.message : String(primaryErr ?? '');
        const status = (primaryErr as { status?: number })?.status;
        if (status === 429 || msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED')) {
          // Automatic failover to gemini-3.8-flash-lite-tts (independent Free Tier daily/minute bucket)
          response = await callLiteTtsFallback();
        } else {
          throw primaryErr;
        }
      }

      const inlineData = response.candidates?.[0]?.content?.parts?.[0]?.inlineData;
      const base64Audio = inlineData?.data;

      if (!base64Audio) {
        res.status(502).json({
          error: 'មិនទទួលបានទិន្នន័យសំឡេងពីម៉ូដែលទេ សូមសាកល្បងម្តងទៀត។',
        });
        return;
      }

      const payload = {
        audioBase64: base64Audio,
        mimeType: inlineData?.mimeType || 'audio/wav',
      };

      if (ttsCache.size >= MAX_CACHE_ENTRIES) {
        const oldestKey = ttsCache.keys().next().value;
        if (oldestKey) ttsCache.delete(oldestKey);
      }
      ttsCache.set(cacheKey, payload);

      res.json(payload);
    } catch (err: unknown) {
      handleApiError(res, err, 'មានបញ្ហាក្នុងការបង្កើតសំឡេងតួអង្គស្វ័យប្រវត្តិ។');
    }
  });

  // 3. Single-slide TTS route (fast individual slide regeneration)
  app.post('/api/tts', async (req, res) => {
    try {
      const { text, voiceName = 'Charon', style, characterArchetype } = req.body ?? {};

      if (typeof text !== 'string' || !text.trim()) {
        res.status(400).json({ error: 'សូមបញ្ចូលអត្ថបទខ្មែរសម្រាប់បង្កើតសំឡេង។' });
        return;
      }

      if (text.length > 8000) {
        res.status(400).json({ error: 'អត្ថបទវែងពេកសម្រាប់ការបង្កើតសំឡេងក្នុងមួយលើក។' });
        return;
      }

      if (!process.env.GEMINI_API_KEY) {
        res.status(500).json({
          error:
            'មិនទាន់មាន GEMINI_API_KEY ទេ។ សូមពិនិត្យ API Key នៅក្នុង Settings > Secrets។',
        });
        return;
      }

      const archetypeMeta =
        typeof characterArchetype === 'string' && ARCHETYPE_CAST_STYLE[characterArchetype]
          ? ARCHETYPE_CAST_STYLE[characterArchetype]
          : null;

      const safeVoice = ALLOWED_VOICES.has(voiceName)
        ? voiceName
        : archetypeMeta?.singleVoice || 'Charon';

      const speechStyle =
        typeof style === 'string' && style.trim()
          ? style.trim()
          : archetypeMeta?.style ||
            'Speak naturally in fluent Khmer (Cambodian), clear expressive storyteller narrator';

      const cacheKey = `${safeVoice}::${speechStyle}::${text.trim()}`;
      const cached = ttsCache.get(cacheKey);
      if (cached) {
        res.json({ ...cached, cached: true });
        return;
      }

      const generateWithModel = async (modelName: string) =>
        ttsAi.models.generateContent({
          model: modelName,
          contents: [
            {
              role: 'user',
              parts: [
                {
                  text: text.trim(),
                  speechMetadata: {
                    style: speechStyle,
                  },
                },
              ],
            },
          ],
          config: {
            responseModalities: ['AUDIO'],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: { voiceName: safeVoice },
              },
            },
          },
        });

      let response;
      try {
        response = await generateWithModel('gemini-3.8-flash-lite-tts');
      } catch (primaryErr: unknown) {
        const msg = primaryErr instanceof Error ? primaryErr.message : String(primaryErr ?? '');
        const status = (primaryErr as { status?: number })?.status;
        if (status === 429 || msg.includes('429') || msg.includes('RESOURCE_EXHAUSTED')) {
          // Automatic failover to gemini-3.8-flash-tts (independent Free Tier RPM bucket)
          response = await generateWithModel('gemini-3.8-flash-tts');
        } else {
          throw primaryErr;
        }
      }

      const inlineData = response.candidates?.[0]?.content?.parts?.[0]?.inlineData;
      const base64Audio = inlineData?.data;

      if (!base64Audio) {
        res.status(502).json({
          error: 'មិនទទួលបានទិន្នន័យសំឡេងពីម៉ូដែលទេ សូមសាកល្បងម្តងទៀត។',
        });
        return;
      }

      const payload = {
        audioBase64: base64Audio,
        mimeType: inlineData?.mimeType || 'audio/wav',
      };

      if (ttsCache.size >= MAX_CACHE_ENTRIES) {
        const oldestKey = ttsCache.keys().next().value;
        if (oldestKey) ttsCache.delete(oldestKey);
      }
      ttsCache.set(cacheKey, payload);

      res.json(payload);
    } catch (err: unknown) {
      handleApiError(res, err, 'មានបញ្ហាក្នុងការបង្កើតសំឡេងនិយាយខ្មែរ។ សូមសាកល្បងម្តងទៀត។');
    }
  });

  // Ensure any unknown /api/* route or Express error returns JSON instead of HTML <!doctype ...>
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'រកមិនឃើញសេវាកម្ម API នេះទេ។' });
  });

  app.use(
    (
      err: unknown,
      req: express.Request,
      res: express.Response,
      next: express.NextFunction
    ) => {
      if (req.path.startsWith('/api')) {
        console.error('Unhandled /api error:', err);
        res.status(500).json({
          error: 'ម៉ាស៊ីនមេមានបញ្ហាបណ្តោះអាសន្ន សូមព្យាយាមម្តងទៀត។',
        });
        return;
      }
      next(err);
    }
  );

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
