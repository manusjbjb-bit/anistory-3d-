// Per-scene AI stills. With a saved Gemini key (2026-12-18 user direction
// «ប្រើ key Gemini … ប្ដូររូប and background តាម script ដូចមនុស្ស») Gemini is
// PRIMARY and generates photorealistic human-like images whose image AND
// background change with every script moment. Without a key — or when
// Gemini quota/auth/model fails for a slide — the free Pollinations
// provider generates Pixar-style cartoon stills instead. Each slide gets
// its OWN image matching its exact characters, action, background and
// camera. These are still images with camera motion, not true character
// movement, and the UI labels them that way.
import { SCENE_ASSETS } from '../data/storySlides';
import type { CharacterArchetype, ProductionBible, SlideItem } from '../types/studio';
import { getStoredGeminiApiKey } from './browserAi';

export type SceneImageMode = 'gemini-human' | 'free-cartoon';
/** 'scene' = people/action slide image. 'backdrop-empty' = environment-only
 * backdrop behind animated 3D actors (no duplicate people). */
export type SceneImagePurpose = 'scene' | 'backdrop-empty';
export type SceneImageProvider = 'gemini' | 'pollinations';

export interface SceneImageResult {
  url: string;
  provider: SceneImageProvider;
  /** Khmer reason Gemini failed when this slide fell back to Free. */
  geminiError?: string;
}

export function currentSceneImageMode(): SceneImageMode {
  return getStoredGeminiApiKey() ? 'gemini-human' : 'free-cartoon';
}

// Prompt/style versions per mode. Bumping the Gemini version makes every
// existing cartoon/free slide regenerate in the human-like style once a
// key is present. User uploads are never replaced.
const SCENE_IMAGE_PROMPT_VERSION: Record<SceneImageMode, string> = {
  'gemini-human': 'gemini-human-v8-backdrop-empty',
  'free-cartoon': 'free-no-key-v7-backdrop-empty',
};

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
// Retest 2026-12-18: free fallback rendered close-up portraits with the
// environment/props invisible. Every framing is now wide/medium-wide,
// environment-dominant, explicitly anti-portrait.
const FRAMING_CYCLE = [
  'WIDE SHOT, NOT a close-up portrait: full scene visible, environment dominant, characters full upper body small in frame',
  'MEDIUM-WIDE shot, NOT a portrait: characters waist-up inside the full location, background sharp and detailed',
  'WIDE two-shot at eye level, NOT a close-up: both characters and the whole place visible',
  'WIDE low-angle cinematic shot, NOT a portrait: full bodies and environment, face small in frame',
  'WIDE high-angle shot looking into the scene, NOT a close-up: rich environment detail around the characters',
  'MEDIUM-WIDE tracking shot, NOT a portrait: action, props and background all clearly visible',
];
const WIDE_SHOT_RULE =
  'FRAMING RULE: WIDE SHOT, NOT a close-up portrait, medium-wide cinematic shot showing the action and background, full upper body visible, face small in frame — never a headshot, never blurred empty background. ';

export function slideImagePromptKey(
  slide: SlideItem,
  slideIndex: number,
  aspectRatio: string,
  bible: ProductionBible | null,
  mode: SceneImageMode = currentSceneImageMode(),
  totalSlides = 0,
  purpose: SceneImagePurpose = 'scene'
): string {
  const raw = [
    SCENE_IMAGE_PROMPT_VERSION[mode],
    mode,
    purpose,
    aspectRatio,
    buildSlideImagePrompt(slide, slideIndex, aspectRatio, bible, mode, totalSlides, purpose),
  ].join('|');
  let hash = 0;
  for (let i = 0; i < raw.length; i++) {
    hash = (hash * 31 + raw.charCodeAt(i)) | 0;
  }
  return `img_${(hash >>> 0).toString(36)}`;
}

// Animal detection must be conservative: short Khmer animal words hide
// inside unrelated words (ខ្លា in ខ្លាច "afraid", ទា in និទាន "narrator",
// ស្វា in ស្វាគមន៍ "welcome"), so only the character name / profile /
// characters-present are checked (never the full narration text), long
// animal names may carry a name suffix (ទន្សាយសុខ, អណ្តើកចាស់), and short
// ones must end at a boundary or a size/age suffix (កូនទា, ខ្លាចាស់).
const ANIMAL_TERMS: Array<{ khmer: string; english: string; subject: string; long: boolean }> = [
  { khmer: 'ទន្សាយ', english: 'rabbit|bunny', subject: 'a realistic rabbit', long: true },
  { khmer: 'អណ្តើក', english: 'turtle|tortoise', subject: 'a realistic turtle', long: true },
  { khmer: 'ក្របី', english: 'buffalo', subject: 'a realistic water buffalo', long: true },
  { khmer: 'កង្កែប', english: 'frog', subject: 'a realistic frog', long: true },
  { khmer: 'កណ្តុរ', english: 'mouse|rat', subject: 'a realistic mouse', long: true },
  { khmer: 'ឆ្កែ', english: 'dog', subject: 'a realistic dog', long: false },
  { khmer: 'ឆ្មា', english: 'cat', subject: 'a realistic cat', long: false },
  { khmer: 'ដំរី', english: 'elephant', subject: 'a realistic elephant', long: false },
  { khmer: 'ស្វា', english: 'monkey', subject: 'a realistic monkey', long: false },
  { khmer: 'ពស់', english: 'snake', subject: 'a realistic snake', long: false },
  { khmer: 'ខ្លា', english: 'tiger', subject: 'a realistic tiger', long: false },
  { khmer: 'គោ', english: 'cow|ox', subject: 'a realistic cow', long: false },
  { khmer: 'ជ្រូក', english: 'pig', subject: 'a realistic pig', long: false },
  { khmer: 'មាន់', english: 'chicken|hen|rooster', subject: 'a realistic chicken', long: false },
  { khmer: 'ទា', english: 'duck', subject: 'a realistic duck', long: false },
  { khmer: 'ត្រី', english: 'fish', subject: 'a realistic fish', long: false },
  { khmer: 'សេះ', english: 'horse', subject: 'a realistic horse', long: false },
  { khmer: 'ពពែ', english: 'goat', subject: 'a realistic goat', long: false },
];

export function animalSubjectFor(slide: SlideItem, bible: ProductionBible | null): string {
  // Only the PRIMARY subject decides animal-vs-human: a human hero with an
  // animal sidekick (or a market scene mentioning livestock) must never
  // flip the whole prompt to an animal — the 2026-12-18 test rendered a
  // goat instead of ដារ៉ា at the market.
  const primaryProfile = (bible?.characters || []).find((c) => c.id === slide.characterId);
  const haystack = `${slide.characterName || ''} ${primaryProfile ? `${primaryProfile.name} ${primaryProfile.faceDescription}` : ''}`;
  for (const term of ANIMAL_TERMS) {
    if (new RegExp(`\\b(?:${term.english})\\b`, 'i').test(haystack)) return term.subject;
    const escaped = term.khmer.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const pattern = term.long
      ? new RegExp(`(^|[\\s«»"“”'(]|កូន|មេ)${escaped}`)
      : new RegExp(
          `(^|[\\s«»"“”'(]|កូន|មេ)${escaped}(?=$|[\\s«»"“”'.,!?។:;()]|ចាស់|ធំ|តូច|ញី|ឈ្មោល)`
        );
    if (pattern.test(haystack)) return term.subject;
  }
  return '';
}

/** Strip the opposite style's direction out of director/profile text so a
 * cartoon-era production sheet cannot contaminate a human-like prompt
 * (and vice versa). */
function sanitizeStyleText(text: string, mode: SceneImageMode): string {
  if (mode === 'gemini-human') {
    return text
      .replace(/pixar\/?dreamworks/gi, 'photorealistic cinema')
      .replace(/3d cartoon( animation)?/gi, 'photorealistic')
      .replace(/cartoon/gi, 'realistic')
      .replace(/stylized 3d animated[^,.]*/gi, 'natural human proportions')
      .replace(/not live-action,?\s*/gi, '')
      .replace(/expressive (3d cartoon )?eyes/gi, 'natural expressive eyes')
      .replace(/not photorealistic/gi, 'photorealistic')
      .replace(/never (a )?real[- ]life human[^,.]*/gi, 'real human')
      .replace(/\s+/g, ' ')
      .trim();
  }
  return text
    .replace(/photo-?realistic/gi, '3D cartoon animation')
    .replace(/live-action( photo)?/gi, '3D cartoon animation')
    .trim();
}

function profileClause(
  slide: SlideItem,
  bible: ProductionBible | null,
  mode: SceneImageMode
): string {
  const ids = [slide.characterId, slide.secondaryCharacterId, slide.tertiaryCharacterId].filter(
    Boolean
  ) as string[];
  const profiles = (bible?.characters || []).filter((c) => ids.includes(c.id));
  if (profiles.length === 0) return '';
  return (
    'LOCKED CHARACTER IDENTITY (same exact face, age, hair, skin tone, body type and clothing in every scene, never redesign): ' +
    profiles
      .map((c) =>
        sanitizeStyleText(
          `${c.name} — ${c.age}, ${c.gender}, ${c.faceDescription}, ${c.hairstyle}, wearing ${c.clothing}, ${c.skinTone}, ${c.bodyProportions}`,
          mode
        )
      )
      .join('; ') +
    '.'
  );
}


// Required visible subjects/props derived from the slide text itself, so
// BOTH Gemini and the free fallback prompt lead with who/what must appear
// (2026-12-18: fallback scenes lost ដារ៉ា, the basket, rain and umbrella).
const PROP_TERMS: Array<[RegExp, string]> = [
  [/កន្ត្រកបន្លែ|កន្ត្រក/, 'a woven basket of fresh vegetables held in his hands'],
  [/អ្នកលក់/, 'a market seller facing him at the stall'],
  [/ផ្សារ/, 'colourful Cambodian market stalls with vegetables and umbrellas'],
  [/ផ្ទះឈើ/, 'inside a traditional Cambodian wooden house interior'],
  [/ភ្លៀង/, 'heavy rain falling, wet street with reflections'],
  [/ឆ័ត្រពណ៌ខៀវ/, 'a bright BLUE umbrella held overhead'],
  [/ឆ័ត្រ/, 'an umbrella held overhead'],
  [/សាលារៀន|សាលា/, 'a Cambodian school building ahead'],
  [/ផ្កាឈូក|បឹង/, 'pink lotus flowers on a pond'],
  [/ជីដូន|យាយ/, 'the elderly grandmother beside him'],
  [/ស្ទឹង|ទន្លេ/, 'a riverbank with calm water'],
  [/ព្រៃ/, 'a green forest with tall trees'],
  [/សៀវភៅ/, 'an open book in his hands'],
  [/កាហ្វេ/, 'a cup of coffee on the table'],
  [/ទ្វារ/, 'an old wooden door in front of him'],
  [/កញ្ចក់/, 'a large old mirror reflecting the room'],
];

export function mustShowClause(
  slide: SlideItem,
  bible: ProductionBible | null,
  animal: string
): string {
  const subjects: string[] = [];
  const name = slide.characterName?.trim();
  if (animal) subjects.push(`${animal}${name ? ` named ${name}` : ''} as the clear main subject`);
  else if (name && name !== 'អ្នកនិទានរឿង') {
    subjects.push(
      `${name}, ${ARCHETYPE_PERSON[slide.characterArchetype || 'male_young']}, as the clear main subject in the foreground`
    );
  }
  const present = slide.production?.charactersPresent || [];
  for (const other of present) {
    if (other && other !== name && !subjects.some((x) => x.includes(other))) {
      const prof = (bible?.characters || []).find((c) => c.name === other);
      subjects.push(prof ? `${other} (${ARCHETYPE_PERSON[prof.archetype] || 'a Cambodian person'})` : other);
    }
  }
  let props = PROP_TERMS.filter(([re]) => re.test(slide.text)).map(([, en]) => en);
  if (props.some((x) => x.includes('BLUE umbrella'))) props = props.filter((x) => x !== 'an umbrella held overhead');
  const profile = (bible?.characters || []).find((c) => c.id === slide.characterId);
  const clothing = profile
    ? `wearing ${profile.clothing} (main colour ${profile.appearance?.primaryColor || 'dark'})`
    : '';
  // Location/props FIRST: the free model weights early tokens most, and
  // subject-first prompts collapsed into portraits (retest 2026-12-18).
  const bits = [...props, ...subjects.map((s) => (clothing ? `${s}, ${clothing}` : s))];
  if (bits.length === 0) return WIDE_SHOT_RULE;
  return (
    WIDE_SHOT_RULE +
    `MUST SHOW THE FULL SCENE (location, props and action clearly visible, nothing substituted): ${bits.join('; ')}. ` +
    (animal ? '' : 'The main subject is a HUMAN person — never an animal, never a goat/horse/cow. ')
  );
}

const FREE_LOCATION: Record<string, string> = {
  'market-street': 'outdoor market',
  'khmer-village': 'traditional wooden house',
  'home-living': 'inside a Cambodian family home',
  'classroom-library': 'front of school building',
  'city-street': 'on a Cambodian city street',
  'park-garden': 'in a green park',
  'river-pond': 'beside a calm river',
  'mountain-forest': 'in a green forest',
  'misty-forest': 'in a misty forest',
  'sunrise-countryside': 'in rice fields at sunrise',
  'old-hotel': 'inside an old hotel',
  'lobby-midnight': 'in a dim hotel lobby at night',
  'door-room-7': 'in front of an old wooden hotel door',
  'mirror-ghost': 'in a dark room with a large old mirror',
  'temple-pagoda': 'at a Khmer pagoda',
  'angkor-temple': 'at an ancient Khmer temple',
  'ocean-sunset': 'at the seaside at sunset',
  'cozy-cafe': 'inside a small cafe',
  'office-work': 'inside an office',
  'hospital-room': 'inside a hospital room',
  bedroom: 'in a bedroom',
  'kitchen-dining': 'in a kitchen',
};
const FREE_SUBJECT: Record<CharacterArchetype, string> = {
  narrator: 'Cambodian man, male, storyteller',
  male_young: 'young Cambodian man, male',
  male_old: 'elderly Cambodian man, male, gray hair',
  female_young: 'young Cambodian woman, female, long black hair',
  female_old: 'elderly Cambodian grandmother, female',
  child: 'Cambodian boy child, short black hair',
  king: 'Cambodian king, male, golden royal clothes',
  queen: 'Cambodian queen, female, golden royal clothes',
  monster_giant: 'giant Khmer ogre',
  ghost_female: 'pale ghost woman, female, long black hair, white dress',
};
const FREE_ACTION: Record<string, string> = {
  walk: 'walking', run: 'running', talk: 'talking and smiling', laugh: 'laughing',
  explain: 'explaining with hand gestures', teach: 'teaching', study: 'reading a book',
  work: 'working', eat: 'eating', drink: 'drinking', cook: 'cooking', sleep: 'sleeping',
  sweep: 'sweeping', farm: 'working in rice field', play: 'playing', knock: 'knocking on door',
  fight: 'fighting', 'cast-magic': 'casting magic', romance: 'looking at each other',
  think: 'thinking', happy: 'smiling happily', wave: 'waving', sad: 'looking sad',
  cry: 'crying', surprised: 'looking surprised', angry: 'looking angry', scared: 'looking scared',
  sampeah: 'doing sampeah greeting', 'wake-up': 'waking up', none: '',
};
function stripKhmer(text: string): string {
  return text.replace(/[\u1780-\u17FF]+/g, ' ').replace(/\s+/g, ' ').trim();
}
function colorWord(hex?: string): string {
  if (!hex || !/^#[0-9a-fA-F]{6}$/.test(hex)) return '';
  const r = parseInt(hex.slice(1, 3), 16), g = parseInt(hex.slice(3, 5), 16), b = parseInt(hex.slice(5, 7), 16);
  if (r > 180 && g > 180 && b > 180) return 'white';
  if (r < 60 && g < 60 && b < 60) return 'black';
  if (g >= r && g >= b) return b > 100 ? 'teal' : 'green';
  if (b >= r && b >= g) return 'blue';
  if (r > 150 && g < 110) return 'red';
  if (r > 150 && g >= 110) return 'orange';
  return 'dark';
}


const BACKDROP_LOCATION: Record<string, string> = {
  'market-street': 'empty Cambodian market street with colourful stalls, vegetables, fruit crates and awnings',
  'khmer-village': 'empty traditional Cambodian wooden house interior with wooden floor, low table, bench and window light',
  'home-living': 'empty Cambodian family living room interior with sofa, wooden table and warm window light',
  'classroom-library': 'empty Cambodian schoolyard in front of a school building with classroom windows and trees',
  'city-street': 'empty Cambodian city street with shopfronts and trees',
  'park-garden': 'empty green park with paths, flowers and trees',
  'river-pond': 'empty riverbank with calm water, lotus pond and trees',
  'mountain-forest': 'empty green forest clearing with tall trees and a path',
  'misty-forest': 'empty misty forest clearing with tall trees',
  'sunrise-countryside': 'empty rice fields and village path at sunrise',
  'old-hotel': 'empty old hotel corridor with wooden doors and warm lamps',
  'lobby-midnight': 'empty dim old hotel lobby at night with reception desk and lamps',
  'door-room-7': 'empty old hotel corridor in front of a wooden door',
  'mirror-ghost': 'empty dark old room with a large antique mirror and wooden furniture',
  'temple-pagoda': 'empty Khmer pagoda courtyard with temple roofs and trees',
  'angkor-temple': 'empty ancient Khmer temple courtyard with stone towers',
  'ocean-sunset': 'empty seaside beach at sunset',
  'cozy-cafe': 'empty small cafe interior with tables and chairs',
  'office-work': 'empty office interior with desks and windows',
  'hospital-room': 'empty hospital room interior with a bed and window',
  bedroom: 'empty bedroom interior with a bed and window light',
  'kitchen-dining': 'empty Cambodian kitchen interior with stove, pots and dining table',
};

/** Environment-only location for a 3D Animation backdrop. Deliberately
 * contains no character names, actions or people: animated actors perform
 * in front of it, so a person in the backdrop reads as a duplicate. */
export function backdropLocationFor(slide: SlideItem): string {
  const text = slide.text || '';
  if (/ផ្សារ|អ្នកលក់|តូបលក់/.test(text)) return BACKDROP_LOCATION['market-street'];
  if (/ផ្ទះឈើ/.test(text) && /ក្នុង|អង្គុយ|និយាយ/.test(text)) return BACKDROP_LOCATION['khmer-village'];
  if (/សាលារៀន|ថ្នាក់រៀន/.test(text)) return BACKDROP_LOCATION['classroom-library'];
  if (/ក្នុងផ្ទះ|បន្ទប់ទទួលភ្ញៀវ/.test(text)) return BACKDROP_LOCATION['home-living'];
  return BACKDROP_LOCATION[slide.sceneId] || 'empty Cambodian village street with wooden houses and trees';
}

function backdropWeatherClause(slide: SlideItem): string {
  const text = slide.text || '';
  if (/ភ្លៀង/.test(text)) return 'heavy rain falling, wet reflective ground, grey rainy sky';
  if (/ព្រឹក/.test(text)) return 'soft morning light';
  if (/យប់|រាត្រី|ពាក់កណ្តាលយប់/.test(text)) return 'night lighting';
  if (/ល្ងាច|ថ្ងៃលិច/.test(text)) return 'warm sunset light';
  return 'natural daylight';
}

/**
 * Short English-only prompt for the free Pollinations model. The long
 * director prompt (with Khmer names like ដារ៉ា) collapsed into female
 * close-up portraits (2026-12-18 retest) — the free model follows a
 * short location + subject(gender explicit) + action + props prompt
 * far better. No Khmer script ever reaches the free provider.
 */
export function buildFreeScenePrompt(
  slide: SlideItem,
  bible: ProductionBible | null,
  mode: SceneImageMode = currentSceneImageMode(),
  purpose: SceneImagePurpose = 'scene'
): string {
  if (purpose === 'backdrop-empty') {
    const style = mode === 'gemini-human' ? 'photorealistic' : 'Pixar 3D cartoon background';
    // Keep the no-people instruction inside the short free prompt: long
    // location clauses previously truncated it away.
    const shortLocation = backdropLocationFor(slide).split(' with ')[0];
    const shortWeather = /rain/.test(backdropWeatherClause(slide))
      ? 'heavy rain, wet ground'
      : /morning/.test(backdropWeatherClause(slide))
        ? 'morning light'
        : /night/.test(backdropWeatherClause(slide))
          ? 'night light'
          : 'daylight';
    return stripKhmer(
      `wide shot, ${style}, ${shortLocation}, ${shortWeather}, empty foreground, no people, no characters, no faces, no text`
    ).slice(0, 230);
  }
  const human = mode === 'gemini-human';
  const animal = animalSubjectFor(slide, bible);
  const profile = (bible?.characters || []).find((c) => c.id === slide.characterId);
  const archetype = profile?.archetype || slide.characterArchetype || 'male_young';
  const shirt = colorWord(profile?.appearance?.primaryColor);
  const subject = animal
    ? animal
    : `${FREE_SUBJECT[archetype] || FREE_SUBJECT.male_young}${shirt ? ` in ${shirt} shirt` : ''}`;
  const hasGrandmother =
    /ជីដូន|យាយ/.test(slide.text) && archetype !== 'female_old';
  const hasSeller = /អ្នកលក់/.test(slide.text);
  const secondary = hasGrandmother
    ? ' with elderly grandmother sitting beside him'
    : slide.secondaryArchetype && slide.secondaryArchetype !== 'none'
      ? ` with ${FREE_SUBJECT[slide.secondaryArchetype]}`
      : hasSeller
        ? ' with market seller facing him'
        : '';
  let props = PROP_TERMS.filter(([re]) => re.test(slide.text)).map(([, en]) => en);
  if (props.some((x) => x.includes('BLUE umbrella'))) props = props.filter((x) => x !== 'an umbrella held overhead');
  const objectProps = props
    .filter(
      (x) => !/market stalls|wooden house interior|school building|lotus flowers|riverbank|green forest/.test(x)
    )
    .filter((x) => !(secondary && x.includes('grandmother beside')))
    .filter((x) => !(hasSeller && x.includes('market seller facing')))
    .map((x) =>
      x
        .replace('a woven basket of fresh vegetables held in his hands', 'vegetable basket in his hands')
        .replace('a market seller facing him at the stall', 'stalls and seller')
        .replace('heavy rain falling, wet street with reflections', 'heavy rain')
        .replace('a bright BLUE umbrella held overhead', 'holding blue umbrella')
        .replace('an umbrella held overhead', 'holding umbrella')
    )
    .slice(0, 3);
  const location =
    /ផ្ទះឈើ/.test(slide.text) && /ក្នុង|អង្គុយ/.test(slide.text)
      ? 'inside a wooden house'
      : FREE_LOCATION[slide.sceneId] ||
        stripKhmer(slide.production?.location || '') ||
        'Cambodia';
  const action =
    secondary && /សើច/.test(slide.text)
      ? 'both laughing'
      : FREE_ACTION[slide.characterAction || 'talk'] || '';
  const style = human ? 'photorealistic' : 'Pixar 3D cartoon animation';
  const light = /ព្រឹក/.test(slide.text) ? ', morning light' : /យប់|រាត្រី/.test(slide.text) ? ', night light' : '';
  // Short subject-early prompt (~<=210 chars): live Pollinations tests
  // 2026-12-18 — 162-char short prompt nailed the market scene, while the
  // old ~650-char MUST-SHOW prompt reproduced the female close-up bug.
  // Location-first ordering also failed (subject lost). Sana is the only
  // anonymous model; flux/turbo params are silently mapped to sana.
  const prompt =
    `wide shot, ${style}, ${secondary ? 'two people, ' : ''}${subject}${secondary}` +
    `${action ? ` ${action}` : ''}` +
    `${objectProps.length ? `, ${objectProps.join(', ')}` : ''}` +
    `${location.startsWith('inside ') ? ` ${location}` : ` in ${location}`}${light}, full body, no close-up`;
  return stripKhmer(prompt).slice(0, 230);
}

export function buildSlideImagePrompt(
  slide: SlideItem,
  slideIndex: number,
  aspectRatio: string,
  bible: ProductionBible | null,
  mode: SceneImageMode = currentSceneImageMode(),
  totalSlides = 0,
  purpose: SceneImagePurpose = 'scene'
): string {
  if (purpose === 'backdrop-empty') {
    const humanBackdrop = mode === 'gemini-human';
    return [
      humanBackdrop
        ? 'Photorealistic cinematic film background plate, shot on a cinema camera.'
        : 'High-quality cinematic 3D cartoon animation background plate, Pixar/DreamWorks feature-film render.',
      `EMPTY ENVIRONMENT ONLY: ${backdropLocationFor(slide)}.`,
      `Weather and light: ${backdropWeatherClause(slide)}.`,
      'Wide establishing shot with a clear, empty foreground and empty centre where animated 3D actors will perform.',
      'Absolutely no people, no characters, no faces, no hands, no silhouettes, no animals, no statues of people.',
      'Rich believable Cambodian architecture and set dressing, foreground-midground-background depth, lower third slightly darker and uncluttered for subtitles.',
      `Composition for ${aspectRatio} video.`,
      'Absolutely no text, no subtitles, no captions, no watermark, no logo.',
    ].join(' ');
  }
  const prod = slide.production;
  const scene = SCENE_ASSETS.find((s) => s.id === slide.sceneId);
  const archetype = slide.characterArchetype || 'narrator';
  const action =
    ACTION_DIRECTION[slide.characterAction || 'talk'] || 'acting naturally in the scene';
  const noActor = (slide.characterAction || 'talk') === 'none';
  const framing = FRAMING_CYCLE[Math.abs(slideIndex) % FRAMING_CYCLE.length];
  const human = mode === 'gemini-human';
  const animal = human ? animalSubjectFor(slide, bible) : '';
  const sceneLabel = totalSlides > 0 ? `scene ${slideIndex + 1} of ${totalSlides}` : `scene ${slideIndex + 1}`;

  const parts: string[] = human
    ? [
        animal
          ? `Photorealistic cinematic film still, shot on a cinema camera with shallow depth of field. The animal characters are ${animal} with natural fur/shell/feathers and lifelike anatomy — realistic animals, never humans, never cartoon. Any human characters are real people with natural skin texture, realistic hair, natural hands with five fingers and lifelike facial expressions.`
          : 'Photorealistic cinematic film still of real human people, shot on a cinema camera with shallow depth of field: natural skin texture with pores, realistic hair strands, natural hands with five fingers, lifelike facial expressions and body proportions. Cambodian people, clothing, architecture and era exactly as the script describes.',
        `This is ${sceneLabel} of the story — a UNIQUE moment. The image AND the background must change according to this scene's script: background/location details, action and body pose, emotion, and camera framing must all visibly differ from every other scene. Never a generic or repeated image, never the same background twice.`,
        `Required shot composition: ${framing}. Production camera note (secondary): ${prod?.cameraAngle || 'cinematic eye-level framing'}. Keep this framing visibly different from adjacent scenes.`,
      ]
    : [
        'High-quality cinematic 3D cartoon animation film still, Pixar/DreamWorks feature-film render, stylized 3D characters with expressive eyes, smooth subsurface-scattering skin, detailed hair strands, correct hands with five fingers.',
        `This is ${sceneLabel} of the story — a UNIQUE moment, different composition, camera angle and background detail from every other scene. Never a generic or repeated image.`,
        `Required shot composition: ${framing}. Production camera note (secondary): ${prod?.cameraAngle || 'cinematic eye-level framing'}. Keep this shot visibly different from adjacent scenes.`,
      ];

  const mustShow = mustShowClause(slide, bible, animal);
  if (mustShow) parts.unshift(mustShow);

  if (prod?.imagePrompt && prod.imagePrompt.trim().length > 40) {
    parts.push(sanitizeStyleText(prod.imagePrompt, mode));
  }

  if (!noActor) {
    const name = slide.characterName ? ` named ${slide.characterName}` : '';
    const secondary =
      slide.secondaryArchetype && slide.secondaryArchetype !== 'none'
        ? ` A second character is present: ${ARCHETYPE_PERSON[slide.secondaryArchetype]}, reacting naturally.`
        : '';
    const mainSubject = animal
      ? `${animal}${name} (a realistic animal, not a human, not cartoon)`
      : ARCHETYPE_PERSON[archetype] + name;
    parts.push(
      `The main character is ${mainSubject}. Show this exact visible action and body pose: ${action}.${secondary}`
    );
  } else {
    parts.push('No people in frame — an establishing shot of the place only, full of story detail.');
  }

  if (prod?.characterActions) {
    parts.push(
      `Exact action in this frame: ${sanitizeStyleText(prod.characterActions, mode)}.`
    );
  }
  if (prod?.facialExpressions) {
    parts.push(`Facial expressions: ${sanitizeStyleText(prod.facialExpressions, mode)}.`);
  }
  parts.push(
    `Background / location (must match this scene's script moment exactly and differ from other scenes, rich believable detail, foreground-midground-background depth): ${sanitizeStyleText(
      prod?.backgroundDescription || prod?.location || scene?.labelKm || slide.sceneId,
      mode
    )}.`
  );
  if (prod?.lighting) parts.push(`Lighting: ${prod.lighting}.`);
  const identity = profileClause(slide, bible, mode);
  if (identity) parts.push(identity);
  parts.push(
    `Story moment for context only, do not render any text: "${slide.text}"`,
    'Authentic Cambodian characters, clothing, architecture and era exactly as the story describes.',
    `Composition for ${aspectRatio} video, main subject clearly visible and in motion, lower third slightly darker and uncluttered for subtitles.`,
    human
      ? 'Absolutely no text, no subtitles, no captions, no watermark, no logo, no cartoon, no Pixar style, no anime, no flat 2D illustration, no doll, no deformed hands, no extra fingers, no repeated stock background.'
      : 'Absolutely no text, no subtitles, no captions, no watermark, no logo, no live-action photo, no flat 2D illustration, no anime, no primitive doll, no repeated stock background.'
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
  /** Defaults to Gemini human-like when a key is saved, else free cartoon. */
  mode?: SceneImageMode;
  /** Short English prompt for the free provider (buildFreeScenePrompt). */
  freePrompt?: string;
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
  const humanLike = /photorealistic|real human/i.test(cleaned);
  const wide =
    'WIDE SHOT of the full scene, NOT a close-up portrait, face small in frame, ' +
    'environment and props dominant and sharp. ';
  const head = humanLike
    ? 'Photorealistic cinematic film still, real human people with natural skin and hair ' +
      '(realistic animals stay animals), Cambodian setting, cinematic lighting, ' +
      'NOT cartoon, NOT Pixar, no text, no watermark. ' + wide
    : 'Pixar DreamWorks 3D cartoon animation film still, stylized 3D rendered characters, ' +
      'expressive eyes, cinematic lighting, NOT photorealistic, NOT live-action, no text, no watermark. ' + wide;
  const markers = ['FRAMING RULE', 'MUST SHOW', 'The main character is', 'Exact action', 'No people in frame', 'LOCKED CHARACTER IDENTITY'];
  let start = -1;
  for (const marker of markers) {
    const idx = cleaned.indexOf(marker);
    if (idx >= 0 && (start < 0 || idx < start)) start = idx;
  }
  let body = start >= 0 ? cleaned.slice(start) : cleaned;
  body = body.replace(/FRAMING RULE:[^.]*\. /, '');
  body = body
    .replace(/LOCKED CHARACTER IDENTITY[\s\S]*?(?=Authentic Cambodian)/, '')
    .replace('Locked characters (same exact people in every scene, never redesign):', 'Characters:')
    .replace('Exact action in this frame:', 'Action:')
    // Drop long parenthetical profile sheets; the subject noun phrase
    // before them already identifies the character for the free model.
    .replace(/\([^)]{20,}\)/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  return stripKhmer(head + body).slice(0, 650);
}


// Gemini image provider (PRIMARY when a key is saved). Model chain from
// the pre-removal implementation that worked on the user's key. The key is
// read from localStorage at job start and sent only to Google's API in the
// x-goog-api-key header — never logged, never in a URL.
// Current image models (verified 2026-12-18): gemini-2.5-flash-image was
// shut down 2026-10-02; Nano Banana 2.1 is the recommended default.
// IMPORTANT: image output is NOT on the Gemini free tier (free-tier
// quota limit is 0) — a free key gets 429 on every image model while
// text analysis works. The UI must say this plainly instead of silently
// falling back (2026-12-18 real-key test).
const GEMINI_IMAGE_MODELS = [
  'gemini-nano-banana-2.1',
  'gemini-3.1-flash-image',
  'gemini-3.1-flash-lite-image',
];

class GeminiImageError extends Error {
  category: 'quota' | 'auth' | 'model' | 'busy' | 'safety' | 'failed';
  status: number;
  model: string;
  constructor(
    category: GeminiImageError['category'],
    message: string,
    status = 0,
    model = ''
  ) {
    super(message);
    this.name = 'GeminiImageError';
    this.category = category;
    this.status = status;
    this.model = model;
  }
}

async function generateViaGemini(
  prompt: string,
  aspectRatio: string,
  signal: AbortSignal,
  onStatus?: (message: string) => void
): Promise<string> {
  const apiKey = getStoredGeminiApiKey();
  if (!apiKey) {
    throw new GeminiImageError('auth', 'គ្មាន Gemini key');
  }
  let lastError: GeminiImageError | null = null;
  for (const model of GEMINI_IMAGE_MODELS) {
    if (signal.aborted) throw new ImageQueueCancelledError();
    onStatus?.('Gemini កំពុងបង្កើតរូបដូចមនុស្សតាម Script…');
    const controller = new AbortController();
    const onOuterAbort = () => controller.abort();
    signal.addEventListener('abort', onOuterAbort, { once: true });
    const timeout = setTimeout(() => controller.abort(), 180_000);
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': apiKey,
          },
          body: JSON.stringify({
            contents: [{ role: 'user', parts: [{ text: prompt }] }],
            generationConfig: {
              responseModalities: ['IMAGE'],
              imageConfig: { aspectRatio },
            },
          }),
          signal: controller.signal,
        }
      );
      const rawText = await res.text();
      let data: Record<string, unknown> = {};
      try {
        data = JSON.parse(rawText) as Record<string, unknown>;
      } catch {
        // Non-JSON upstream body: handled by status below.
      }
      if (!res.ok) {
        const apiMessage = String(
          (data.error as Record<string, unknown> | undefined)?.message || ''
        );
        if (
          res.status === 401 ||
          res.status === 403 ||
          /API_KEY_INVALID|API key not valid|PERMISSION_DENIED/i.test(apiMessage)
        ) {
          throw new GeminiImageError('auth', `Gemini key មិនត្រឹមត្រូវ ឬគ្មានសិទ្ធិ (${res.status} · ${model})`, res.status, model);
        }
        if (res.status === 429 || /RESOURCE_EXHAUSTED|quota/i.test(apiMessage)) {
          lastError = new GeminiImageError(
            'quota',
            /limit:\s*0|free_tier/i.test(apiMessage)
              ? `Gemini រូបភាពមិនមានក្នុង Free tier ទេ (quota = 0 · 429 · ${model}) — ត្រូវការ key ដែលបើក billing/paid tier ទើបបង្កើតរូប Gemini បាន`
              : `ដែនកំណត់ Gemini រូបភាព (quota) ពេញ (429 · ${model})`,
            res.status,
            model
          );
          continue;
        }
        if (res.status === 404 || /not found|not supported/i.test(apiMessage)) {
          lastError = new GeminiImageError('model', `Gemini image model មិនមានសម្រាប់ key នេះ (${res.status} · ${model})`, res.status, model);
          continue;
        }
        if (res.status === 503 || /UNAVAILABLE|high demand|overloaded/i.test(apiMessage)) {
          lastError = new GeminiImageError('busy', `Gemini រវល់បណ្តោះអាសន្ន (${res.status} · ${model})`, res.status, model);
          continue;
        }
        lastError = new GeminiImageError('failed', `Gemini បដិសេធសំណើ (${res.status} · ${model})${apiMessage ? `: ${apiMessage.slice(0, 140)}` : ''}`, res.status, model);
        continue;
      }
      const candidates = Array.isArray(data.candidates) ? data.candidates : [];
      const parts: unknown[] = [];
      for (const cand of candidates) {
        const content = (cand as Record<string, unknown>)?.content as
          | Record<string, unknown>
          | undefined;
        if (Array.isArray(content?.parts)) parts.push(...content.parts);
      }
      for (const part of parts) {
        const inline = (part as Record<string, unknown>)?.inlineData as
          | Record<string, unknown>
          | undefined;
        const base64 = typeof inline?.data === 'string' ? inline.data : '';
        if (base64) {
          const mimeType =
            typeof inline?.mimeType === 'string' ? inline.mimeType : 'image/png';
          // Decode check inside compress: a broken payload throws instead
          // of being stored as a success.
          return await compressToDataUrl(base64, mimeType);
        }
      }
      const blockReason = String(
        (data.promptFeedback as Record<string, unknown> | undefined)?.blockReason || ''
      );
      const finishReason = String(
        (candidates[0] as Record<string, unknown> | undefined)?.finishReason || ''
      );
      lastError =
        blockReason || /SAFETY|IMAGE_SAFETY|PROHIBITED/i.test(finishReason)
          ? new GeminiImageError('safety', `Gemini ទប់រូបនេះដោយសុវត្ថិភាព (${blockReason || finishReason} · ${model})`, res.status, model)
          : new GeminiImageError('failed', `Gemini មិនបានបញ្ជូនរូបមកវិញទេ (${finishReason || 'no image part'} · ${model})`, res.status, model);
    } catch (err) {
      if (signal.aborted || isImageQueueCancelled(err)) {
        throw new ImageQueueCancelledError();
      }
      if (err instanceof GeminiImageError) {
        if (err.category === 'auth') throw err;
        lastError = err;
        continue;
      }
      lastError = new GeminiImageError(
        'busy',
        err instanceof DOMException && err.name === 'AbortError'
          ? 'Gemini ចំណាយពេលយូរពេក'
          : 'ភ្ជាប់ទៅ Gemini មិនបាន'
      );
    } finally {
      clearTimeout(timeout);
      signal.removeEventListener('abort', onOuterAbort);
    }
  }
  throw lastError || new GeminiImageError('failed', 'Gemini បង្កើតរូបមិនបាន');
}

// Free no-key provider (primary without a key, fallback with one):
// Pollinations image API (CORS-enabled,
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

// Free provider model — chosen from anonymous live tests 2026-12-18.
const FREE_IMAGE_MODEL = 'sana';

async function generateViaPollinations(
  prompt: string,
  aspectRatio: string,
  seed: number,
  signal: AbortSignal,
  onStatus?: (message: string) => void
): Promise<string> {
  const dims =
    // Anonymous Pollinations caps output to a 768x768 area (verified
    // 2026-12-18: 1280x720 request returns 1024x576), so request the max.
    aspectRatio === '9:16'
      ? { width: 576, height: 1024 }
      : aspectRatio === '1:1'
        ? { width: 768, height: 768 }
        : { width: 1024, height: 576 };
  const url =
    `https://image.pollinations.ai/prompt/${encodeURIComponent(prompt)}` +
    `?width=${dims.width}&height=${dims.height}&seed=${seed}&model=${FREE_IMAGE_MODEL}&nologo=true&referrer=khmer3d-studio`;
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
const freeImageCache = new Map<string, SceneImageResult>();

interface FreeImageJob {
  epoch: number;
  cacheKey: string;
  prompt: string;
  freePrompt?: string;
  aspectRatio: string;
  seed: number;
  spacingMs: number;
  mode: SceneImageMode;
  onStatus?: (message: string) => void;
  resolve: (result: SceneImageResult) => void;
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
        if (job.epoch !== queueEpoch || abort.signal.aborted) {
          throw new ImageQueueCancelledError();
        }
        let result: SceneImageResult | null = null;
        let cacheable = true;
        let geminiErrorNote = '';
        // Gemini primary when this job is in human mode and a key is still
        // saved at job start. Failure falls back to the free provider for
        // this slide only; the result is NOT cached under the Gemini
        // prompt and NOT marked humanlike, so Gemini is retried on the
        // next load / regenerate.
        if (job.mode === 'gemini-human' && getStoredGeminiApiKey()) {
          try {
            const url = await generateViaGemini(
              job.prompt,
              job.aspectRatio,
              abort.signal,
              job.onStatus
            );
            result = { url, provider: 'gemini' };
          } catch (err) {
            if (abort.signal.aborted || isImageQueueCancelled(err)) {
              throw new ImageQueueCancelledError();
            }
            const reason =
              err instanceof GeminiImageError ? err.message : 'Gemini បង្កើតរូបមិនបាន';
            // Never silent: structured console log (no key) + status now,
            // and the reason rides on the result so the slide keeps a
            // visible Free badge + error note after generation finishes.
            console.warn('[Khmer3D] Gemini image failed, falling back to Free', {
              category: err instanceof GeminiImageError ? err.category : 'failed',
              status: err instanceof GeminiImageError ? err.status : 0,
              model: err instanceof GeminiImageError ? err.model : '',
              reason,
            });
            job.onStatus?.(
              `⚠️ ${reason} — ប្រើរូប Free ជំនួសឈុតនេះសិន`
            );
            geminiErrorNote = reason;
            cacheable = false;
          }
        }
        if (!result) {
          // Free-tier spacing applies only to Pollinations starts; Gemini
          // successes never impose the 45s wait.
          const waitMs = lastFreeImageStartAt + job.spacingMs - Date.now();
          if (lastFreeImageStartAt > 0 && waitMs > 0) {
            let remaining = Math.ceil(waitMs / 1000);
            while (remaining > 0) {
              if (job.epoch !== queueEpoch || abort.signal.aborted) {
                throw new ImageQueueCancelledError();
              }
              job.onStatus?.(`រូប Free៖ រង់ចាំ ${remaining} វិនាទី…`);
              await sleepInterruptible(Math.min(1000, remaining * 1000), abort.signal);
              remaining -= 1;
            }
          }
          if (job.epoch !== queueEpoch || abort.signal.aborted) {
            throw new ImageQueueCancelledError();
          }
          lastFreeImageStartAt = Date.now();
          const url = await generateViaPollinations(
            job.freePrompt || freeImagePrompt(job.prompt),
            job.aspectRatio,
            job.seed,
            abort.signal,
            job.onStatus
          );
          result = { url, provider: 'pollinations', geminiError: geminiErrorNote || undefined };
          if (job.mode === 'gemini-human') cacheable = false;
        }
        if (cacheable) {
          if (freeImageCache.size >= 40) {
            const oldestKey = freeImageCache.keys().next().value;
            if (oldestKey) freeImageCache.delete(oldestKey);
          }
          freeImageCache.set(job.cacheKey, result);
        }
        job.resolve(result);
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
): Promise<SceneImageResult> {
  const seed = Math.abs(options.seed ?? 42) % 1000000;
  const mode = options.mode ?? currentSceneImageMode();
  const cacheKey = `${mode}|${aspectRatio}|${seed}|${prompt}`;
  const cached = freeImageCache.get(cacheKey);
  if (cached) return cached;
  const epoch = queueEpoch;
  return new Promise<SceneImageResult>((resolve, reject) => {
    freeImageJobs.push({
      epoch,
      cacheKey,
      prompt,
      freePrompt: options.freePrompt,
      aspectRatio,
      seed,
      spacingMs: options.spacingMs ?? FREE_IMAGE_SPACING_MS,
      mode,
      onStatus: options.onStatus,
      resolve,
      reject,
    });
    void processFreeImageQueue();
  });
}
