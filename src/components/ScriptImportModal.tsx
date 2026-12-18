import React, { useEffect, useRef, useState } from 'react';
import { BookOpen, Crown, FileText, Heart, Loader2, Lock, Sparkles, Trash2, Users, X } from 'lucide-react';
import {
  CHARACTER_ARCHETYPES,
  HOTEL_REFERENCE_SHEET_URL,
  LOCKED_HOTEL_CHAR_MAP,
  LOCKED_HOTEL_CHARACTERS,
  SCENE_ASSETS,
  STORY_GENRE_LABELS,
} from '../data/storySlides';
import { getStoredGeminiApiKey, parseScriptAuto, saveGeminiApiKey } from '../utils/browserAi';
import { normalizeProductionSheet } from '../utils/auditFixes';
import type {
  AmbientMood,
  CameraMotionType,
  CameraShotType,
  CharacterActionType,
  CharacterAppearance,
  CharacterArchetype,
  CharacterProfile,
  ColorGradeType,
  CostumeStyle,
  LocationProfile,
  ProductionBible,
  SfxType,
  ShotProductionSheet,
  SlideItem,
  StoryGenre,
  TextAnimationType,
} from '../types/studio';

interface ScriptImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentSlides: SlideItem[];
  /** Previous project genre — intentionally NOT inherited by the selector. */
  currentGenre?: StoryGenre;
  onImportSlides: (
    newSlides: SlideItem[],
    autoGenerateVoices: boolean,
    meta?: {
      title?: string;
      episode?: string;
      storyGenre?: StoryGenre;
      ambientMood?: AmbientMood;
      filmGrain?: boolean;
      show3DCharacters?: boolean;
      productionBible?: ProductionBible;
      analysisNotice?: string;
    }
  ) => Promise<void> | void;
}

const SAMPLE_EDUCATION_SCRIPT = `គន្លឹះ ៣ យ៉ាងដើម្បីរៀនភាសាបរទេសឱ្យឆាប់ចេះ

សួស្តីអ្នកទាំងអស់គ្នា! តើអ្នកធ្លាប់ឆ្ងល់ទេថា ហេតុអ្វីមនុស្សខ្លះអាចនិយាយភាសាថ្មីបានយ៉ាងលឿន?

ទី១៖ ការស្តាប់ និងនិយាយរៀងរាល់ថ្ងៃត្រឹម ១៥ នាទី ប្រសើរជាងការទន្ទេញមេរៀនតែមួយថ្ងៃ ៣ ម៉ោង។

សិស្សវ័យក្មេងម្នាក់សួរថា៖ «លោកគ្រូ! ចុះបើខ្ញុំខ្លាចនិយាយខុស តើគួរធ្វើដូចម្តេច?»

លោកគ្រូវ័យចំណាស់ញញឹមហើយឆ្លើយថា៖ «កុំខ្លាចកំហុសកូន! រាល់ពាក្យដែលយើងហ៊ាននិយាយចេញ គឺជាជំហានឆ្ពោះទៅរកភាពស្ទាត់ជំនាញ។»

ទី២៖ ចូរប្រើភាសានោះក្នុងជីវិតប្រចាំថ្ងៃ ដូចជាការមើលវីដេអូខ្លីៗ ឬកត់ត្រាពាក្យថ្មី ៥ ពាក្យជារៀងរាល់ព្រឹក។

ទី៣៖ រក្សាភាពអត់ធ្មត់ និងបន្តធ្វើជារៀងរាល់ថ្ងៃ។ ចាប់ផ្តើមថ្ងៃនេះ ដើម្បីអនាគតកាន់តែប្រសើររបស់អ្នក!`;

const SAMPLE_LIFE_STORY_SCRIPT = `មេរៀនជីវិតពីកាហ្វេមួយពែង

ព្រឹកថ្ងៃអាទិត្យដ៏ស្រស់ស្រាយ នៅហាងកាហ្វេតូចមួយកណ្តាលទីក្រុង សុខា កំពុងអង្គុយគិតទាំងតានតឹងចិត្ត។

នារីវ័យក្មេងឈ្មោះ លីនដា ដើរចូលមកសួរដោយសំឡេងទន់ភ្លន់៖ «សុខា ឯងនៅតែពិបាកចិត្តរឿងការងារមែនទេ?»

សុខាដកដង្ហើមធំហើយឆ្លើយ៖ «មែនហើយលីនដា... ខ្ញុំខំប្រឹងអស់ពីសមត្ថភាពហើយ តែហាក់ដូចជាមិនទាន់ឃើញផ្លែផ្កាសោះ។»

លោកតាម្នាក់ដែលអង្គុយតុក្បែរនោះញញឹម ហើយនិយាយយ៉ាងកក់ក្តៅ៖ «ចៅប្រុស គ្រាប់ពូជដែលដាំក្នុងដី ត្រូវការពេលវេលា និងពន្លឺថ្ងៃ ទើបអាចដុះជាដើមឈើធំបាន។»

ក្មេងស្រីតូចជាចៅរបស់លោកតាសើចហើយបន្ថែម៖ «ពូកុំអស់សង្ឃឹមណា! ថ្ងៃស្អែកព្រះអាទិត្យនឹងរះថ្មីម្តងទៀត!»

ពាក្យសម្តីដ៏សាមញ្ញនោះ បានធ្វើឱ្យសុខាញញឹមឡើងវិញ និងមានកម្លាំងចិត្តបន្តដំណើរទៅមុខ។`;

const SAMPLE_KHMER_FOLKTALE_SCRIPT = `រឿងព្រេងខ្មែរ៖ ព្រះរាជបុត្រា និងយក្សព្រៃវេទមន្ត

កាលពីព្រេងនាយ នៅក្បែរប្រាសាទអង្គរដ៏រុងរឿង មានព្រះមហាក្សត្រខ្មែរមួយអង្គគ្រងរាជ្យប្រកបដោយទសពិធរាជធម៌។

នៅក្នុងព្រះបរមរាជវាំង ព្រះមហាក្សត្រមានព្រះបន្ទូលទៅកាន់ព្រះរាជធីតាបុប្ផាថា៖ «បុត្រី! យក្សកំណាចនៅព្រៃវេទមន្តបានលួចកែវមណីការពារនគរយើងទៅហើយ!»

ព្រះរាជធីតាបុប្ផាសំពះគំនាប់ព្រះបិតាហើយទូលថា៖ «សូមព្រះបិតាកុំព្រួយព្រះទ័យ! បុត្រី និងកំលោះក្លាហាន សុវណ្ណ នឹងទៅដណ្តើមកែវមណីត្រឡប់មកវិញ!»

កំលោះសុវណ្ណដែលពាក់ក្រមាខ្មែរដើរចេញពីភូមិកំណើត ចូលទៅក្នុងព្រៃវេទមន្តដែលមានផ្សិតភ្លឺចែងចាំងពេញព្រៃ។

ស្រាប់តែយក្សធំកំណាចលោតចេញមកស្រែកគំរាមនៅទីលានប្រយុទ្ធ៖ «ហាហា! គ្មានមនុស្សណាហ៊ានដណ្តើមកែវមណីពីអញបានឡើយ!»

សុវណ្ណដកដាវមាសប្រយុទ្ធយ៉ាងអង់អាច ចំណែកព្រះរាជធីតាបុប្ផាប្រើដំបងវេទមន្តបញ្ចេញពន្លឺពណ៌មាស ផ្តួលយក្សកំណាចបានសម្រេច!

ទីបំផុត នគរខ្មែរក៏បានជួបតែសេចក្តីសុខសាន្ត ហើយអ្នកភូមិទាំងអស់សប្បាយរីករាយជារៀងរហូតមក។`;

const SAMPLE_HORROR_SCRIPT = `រឿងខ្មោច៖ បន្ទប់លេខ ៧ — ភាគទី២៖ អាថ៌កំបាំងក្នុងកញ្ចក់

ព្រឹកឡើង លោកតាចាស់ជាម្ចាស់សណ្ឋាគារ បានហៅក្មេងប្រុសម្នាក់ឈ្មោះ វិសាល មកសួរនាំ។

លោកតានិយាយដោយសំឡេងញ័រ៖ «ចៅប្រុស! យប់មិញចៅមានឃើញបងដារ៉ាដើរចេញពីបន្ទប់លេខ៧ទេ?»

ក្មេងប្រុសតូចឆ្លើយទាំងភ័យខ្លាច៖ «អត់ទេលោកតា! ប៉ុន្តែខ្ញុំឮសំឡេងមីងម្នាក់យំនៅមុខកញ្ចក់...»

ស្រាប់តែនារីវ័យក្មេងម្នាក់ជាបុគ្គលិកសម្អាតរត់មកស្រែក៖ «លោកតា! ជួយផង! កញ្ចក់ក្នុងបន្ទប់លេខ៧មានរូបបងដារ៉ាកំពុងគោះពីខាងក្នុង!»

សំឡេងខ្មោចស្ត្រីខ្សឹបចេញពីក្នុងកញ្ចក់យ៉ាងត្រជាក់៖ «គ្មានអ្នកណាអាចចេញពីទីនេះបានទេ... ដល់វេនពួកឯងទាំងអស់គ្នាហើយ...»`;

const GENERAL_ANIMATIONS: TextAnimationType[] = [
  'fade-up',
  'typewriter',
  'zoom-cinematic',
  'slide-left',
  'blur-reveal',
];

const HORROR_ANIMATIONS: TextAnimationType[] = [
  'fade-up',
  'typewriter',
  'blur-reveal',
  'slide-left',
  'glitch-horror',
  'blood-drop',
];

const GENERAL_CAMERAS: CameraMotionType[] = [
  'zoom-in',
  'pan-right',
  'drift',
  'pan-left',
  'zoom-out',
];

const VALID_SCENES = new Set(SCENE_ASSETS.map((s) => s.id));
const VALID_ANIMATIONS = new Set<TextAnimationType>([
  'fade-up',
  'typewriter',
  'zoom-cinematic',
  'glitch-horror',
  'slide-left',
  'blur-reveal',
  'blood-drop',
]);
const VALID_CAMERAS = new Set<CameraMotionType>([
  'zoom-in',
  'zoom-out',
  'pan-left',
  'pan-right',
  'drift',
  'horror-shake',
  'static',
]);
const VALID_GRADES = new Set<ColorGradeType>([
  'natural',
  'golden-sun',
  'ocean-calm',
  'clean-studio',
  'cold-moon',
  'warm-hotel',
  'blood-crimson',
  'fog-dawn',
  'pitch-black',
]);
const VALID_SFX = new Set<SfxType>([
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
]);
const VALID_MOODS = new Set<AmbientMood>([
  'warm-calm',
  'clean-focus',
  'horror-drone',
  'none',
]);
const VALID_GENRES = new Set<StoryGenre>([
  'auto',
  'general',
  'khmer-folktale',
  'education',
  'motivation',
  'romance',
  'fantasy',
  'comedy',
  'action',
  'horror',
]);

const VALID_COSTUMES = new Set<CostumeStyle>([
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
]);

const REF_PANEL_BG_POS: Record<number, string> = {
  0: 'bg-[position:0%_14%]',
  1: 'bg-[position:33.33%_14%]',
  2: 'bg-[position:66.66%_14%]',
  3: 'bg-[position:100%_14%]',
};

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

function defaultCostumeFor(archetype: CharacterArchetype, genre: StoryGenre): CostumeStyle {
  if (archetype === 'king' || archetype === 'queen') return 'royal-khmer';
  if (archetype === 'ghost_female') return 'horror-ghost';
  if (genre === 'khmer-folktale') return 'khmer-traditional';
  if (genre === 'fantasy') return archetype === 'monster_giant' ? 'hero-adventure' : 'fantasy-mage';
  if (genre === 'action') return 'hero-adventure';
  if (genre === 'education') return 'school';
  return 'modern';
}

const VALID_ACTIONS = new Set<CharacterActionType>([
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
]);

const VALID_CAMERA_SHOTS = new Set<CameraShotType>([
  'medium',
  'closeup',
  'two-shot',
  'over-shoulder',
  'walk-in',
  'wide-stage',
]);

const AUTO_CINEMA_SHOTS: CameraShotType[] = [
  'walk-in',
  'medium',
  'closeup',
  'wide-stage',
];

export const ScriptImportModal: React.FC<ScriptImportModalProps> = ({
  isOpen,
  onClose,
  currentSlides,
  onImportSlides,
}) => {
  const [rawScript, setRawScript] = useState('');
  const [selectedGenre, setSelectedGenre] = useState<StoryGenre>('auto');
  // A NEW script defaults to «ស្វ័យប្រវត្តិ» — never inherit the previous
  // project's detected genre (2026-12-18 retest: selector stayed on
  // «រឿងព្រេងនិទាន» from the prior project). Only an explicit user choice
  // (selector or sample chip) this session is kept across modal opens.
  const genreChosenRef = useRef(false);
  const chooseGenre = (genre: StoryGenre) => {
    genreChosenRef.current = true;
    setSelectedGenre(genre);
  };
  const [autoGenerateVoice, setAutoGenerateVoice] = useState(true);
  const [enable3DCharacters, setEnable3DCharacters] = useState(true);
  const [lockHotelReferenceCast, setLockHotelReferenceCast] = useState(false);
  const [statusStep, setStatusStep] = useState<'idle' | 'parsing' | 'voicing'>('idle');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  // Gemini key: stored ONLY in this browser's localStorage, sent only to
  // Google's Gemini API. Empty = free mode. Never logged or committed.
  const [geminiApiKey, setGeminiApiKey] = useState<string>(() => getStoredGeminiApiKey());
  const [parseStatus, setParseStatus] = useState<string | null>(null);
  const hasGeminiKey = geminiApiKey.trim().length > 0;

  useEffect(() => {
    if (isOpen) {
      const combined = currentSlides
        .map((s) => (s.subtext?.trim() ? `${s.text}\n${s.subtext}` : s.text))
        .join('\n\n');
      setRawScript(combined);
      setErrorMsg(null);
      setStatusStep('idle');
      setParseStatus(null);
      setGeminiApiKey(getStoredGeminiApiKey());
      // Locked hotel cast is opt-in per script, never inherited from a
      // previous modal session (2026-12-18 character-definition check).
      setLockHotelReferenceCast(false);
      if (!genreChosenRef.current) setSelectedGenre('auto');
    }
  }, [isOpen, currentSlides]);

  if (!isOpen) return null;

  const paragraphCount = rawScript
    .split(/\n+/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0).length;

  const isBusy = statusStep !== 'idle';

  // 1-Click Universal AI Auto Cast & Generate (works for ANY genre + Multi-Voice Khmer TTS)
  const handleAutoCastGenerate = async () => {
    if (!rawScript.trim() || isBusy) return;
    setErrorMsg(null);
    setStatusStep('parsing');
    setParseStatus(
      hasGeminiKey
        ? 'Gemini កំពុងវិភាគ Script និងរៀបរូបដូចមនុស្សតាមឈុត…'
        : 'កំពុងវិភាគ Script ក្នុង Browser (ឥតគិតថ្លៃ)…'
    );
    // Persist the key before parsing so image generation uses the same one.
    saveGeminiApiKey(geminiApiKey);
    // The locked 4-character hotel cast may ONLY apply to the hotel ghost
    // story itself — never to a fresh user script (ដារ៉ា test, 2026-12-18).
    const effectiveLockHotelCast =
      lockHotelReferenceCast &&
      /សណ្ឋាគារ|បន្ទប់លេខ\s*៧|បន្ទប់លេខ7|វិសាល|ខ្មោចស្រី/.test(rawScript);

    try {
      const data = await parseScriptAuto({
        script: rawScript.trim(),
        genre: selectedGenre,
        lockedCharacters: effectiveLockHotelCast ? LOCKED_HOTEL_CHARACTERS : [],
        apiKey: geminiApiKey,
        onStatus: setParseStatus,
      });

      const rawSlides = Array.isArray(data.slides) ? data.slides : [];
      if (rawSlides.length === 0) {
        throw new Error('រកមិនឃើញឈុតរឿងក្នុង Script ទេ។');
      }

      const detectedGenre: StoryGenre =
        typeof data.detectedGenre === 'string' && VALID_GENRES.has(data.detectedGenre as StoryGenre)
          ? (data.detectedGenre as StoryGenre)
          : selectedGenre === 'auto'
          ? 'general'
          : selectedGenre;

      const isHorror = detectedGenre === 'horror';

      const recommendedMood: AmbientMood =
        typeof data.recommendedAmbientMood === 'string' &&
        VALID_MOODS.has(data.recommendedAmbientMood as AmbientMood)
          ? (data.recommendedAmbientMood as AmbientMood)
          : isHorror
          ? 'horror-drone'
          : detectedGenre === 'education'
          ? 'clean-focus'
          : 'warm-calm';

      const isFolktaleOrFantasy =
        detectedGenre === 'khmer-folktale' ||
        detectedGenre === 'fantasy' ||
        detectedGenre === 'action';
      const folktaleScenePool = SCENE_ASSETS.filter((s) => s.category === 'folktale');
      const generalScenePool = SCENE_ASSETS.filter((s) => s.category === 'general');
      const horrorScenePool = SCENE_ASSETS.filter(
        (s) => s.category === 'horror' && s.id !== 'pitch-black'
      );
      const fallbackPool = isHorror
        ? horrorScenePool
        : isFolktaleOrFantasy && folktaleScenePool.length > 0
        ? folktaleScenePool
        : generalScenePool;

      // Build strict Character Bible maps + rich Character Profiles so every character keeps the exact same face/outfit across all slides
      // Fresh per-story identity (2026-12-18 «ប្រហែលវានៅជាប់ id» check):
      // parser IDs are deterministic hashes of the name, so ជីដូន had the
      // SAME id in the rabbit project and the Dara project. Scope every
      // non-locked character id to this Auto Generate run so no bible,
      // speaker, rig or image-cache entry from a prior project can collide.
      const storyScope = Date.now().toString(36);
      const characterBibleById = new Map<string, CharacterAppearance>();
      const characterBibleByName = new Map<string, CharacterAppearance>();
      const characterProfiles: CharacterProfile[] = [];
      const rawCharacters = Array.isArray(data.characters) ? data.characters : [];
      for (const rawChar of rawCharacters) {
        if (!rawChar || typeof rawChar !== 'object') continue;
        const c = rawChar as Record<string, unknown>;
        const id = typeof c.id === 'string' && c.id.trim() ? c.id.trim() : '';
        const name = typeof c.name === 'string' && c.name.trim() ? c.name.trim() : '';
        if (!id && !name) continue;
        let archKey: CharacterArchetype =
          typeof c.archetype === 'string' && c.archetype in CHARACTER_ARCHETYPES
            ? (c.archetype as CharacterArchetype)
            : 'narrator';
        if (!isHorror && archKey === 'ghost_female') {
          archKey = 'female_young';
        }
        let costume: CostumeStyle =
          typeof c.costume === 'string' && VALID_COSTUMES.has(c.costume as CostumeStyle)
            ? (c.costume as CostumeStyle)
            : defaultCostumeFor(archKey, detectedGenre);
        if (!isHorror && costume === 'horror-ghost') {
          costume = defaultCostumeFor(archKey, detectedGenre);
        }
        const primaryColor =
          typeof c.primaryColor === 'string' && HEX_COLOR_RE.test(c.primaryColor.trim())
            ? c.primaryColor.trim()
            : '#2563EB';
        const accentColor =
          typeof c.accentColor === 'string' && HEX_COLOR_RE.test(c.accentColor.trim())
            ? c.accentColor.trim()
            : '#F59E0B';
        const hairColor =
          typeof c.hairColor === 'string' && HEX_COLOR_RE.test(c.hairColor.trim())
            ? c.hairColor.trim()
            : undefined;
        // Hotel reference IDs may still appear from older saved projects.
        // Only honor them when the user explicitly enables the hotel reference cast.
        const lockedProfile =
          effectiveLockHotelCast && id ? LOCKED_HOTEL_CHAR_MAP.get(id) : undefined;
        const isReservedHotelId = Boolean(id && LOCKED_HOTEL_CHAR_MAP.has(id));
        const effectiveCharacterId = lockedProfile
          ? id
          : `story_${storyScope}_${characterProfiles.length + 1}_${(id || `char_${name}`).replace(/[^A-Za-z0-9_]+/g, '_')}`;
        void isReservedHotelId;
        const appearance: CharacterAppearance = lockedProfile
          ? { ...lockedProfile.appearance }
          : {
              id: effectiveCharacterId,
              name: name || CHARACTER_ARCHETYPES[archKey].shortKm,
              archetype: archKey,
              costume,
              primaryColor,
              accentColor,
              hairColor,
            };
        if (archKey === 'narrator' || id.toLowerCase() === 'char_narrator') {
          continue;
        }
        if (id) characterBibleById.set(id, appearance);
        characterBibleById.set(appearance.id, appearance);
        if (name) characterBibleByName.set(name.toLowerCase(), appearance);

        characterProfiles.push(
          lockedProfile
            ? { ...lockedProfile }
            : {
                id: appearance.id,
                name: appearance.name,
                archetype: archKey,
                age: typeof c.age === 'string' && c.age.trim() ? c.age.trim() : '20 years old',
                gender: typeof c.gender === 'string' && c.gender.trim() ? c.gender.trim() : 'Male',
                faceDescription:
                  typeof c.faceDescription === 'string' && c.faceDescription.trim()
                    ? c.faceDescription.trim()
                    : hasGeminiKey
                      ? 'Natural human face, expressive brown eyes, clean brows, realistic skin'
                      : 'Expressive 3D cartoon eyes, soft rounded cheeks, clean brows',
                hairstyle:
                  typeof c.hairstyle === 'string' && c.hairstyle.trim()
                    ? c.hairstyle.trim()
                    : hasGeminiKey ? 'Natural dark hair with realistic strands' : 'Stylized 3D cartoon dark hair',
                clothing:
                  typeof c.clothing === 'string' && c.clothing.trim()
                    ? c.clothing.trim()
                    : hasGeminiKey ? `${costume} everyday clothing` : `${costume} 3D cartoon outfit`,
                bodyProportions:
                  typeof c.bodyProportions === 'string' && c.bodyProportions.trim()
                    ? c.bodyProportions.trim()
                    : hasGeminiKey
                      ? 'Natural human body proportions'
                      : 'Balanced stylized 3D animated feature-film proportions',
                skinTone:
                  typeof c.skinTone === 'string' && c.skinTone.trim()
                    ? c.skinTone.trim()
                    : 'Warm natural Southeast Asian skin tone',
                personality:
                  typeof c.personality === 'string' && c.personality.trim()
                    ? c.personality.trim()
                    : 'Expressive, grounded, emotionally clear',
                referencePrompt:
                  typeof c.referencePrompt === 'string' && c.referencePrompt.trim()
                    ? c.referencePrompt.trim()
                    : hasGeminiKey
                      ? `Photorealistic character reference photo of ${appearance.name}, real human, natural skin and hair, plain background, no text`
                      : `High-quality 3D cartoon character turnaround sheet of ${appearance.name}, Pixar/DreamWorks animation quality`,
                appearance,
              }
        );
      }

      const locationProfiles: LocationProfile[] = [];
      const rawLocations = Array.isArray(data.locations) ? data.locations : [];
      for (const rawLoc of rawLocations) {
        if (!rawLoc || typeof rawLoc !== 'object') continue;
        const loc = rawLoc as Record<string, unknown>;
        const sceneIdVal = typeof loc.sceneId === 'string' ? loc.sceneId.trim() : '';
        if (!sceneIdVal) continue;
        locationProfiles.push({
          id: typeof loc.id === 'string' && loc.id.trim() ? loc.id.trim() : `loc_${sceneIdVal}`,
          name: typeof loc.name === 'string' && loc.name.trim() ? loc.name.trim() : sceneIdVal,
          sceneId: sceneIdVal,
          description:
            typeof loc.description === 'string' && loc.description.trim()
              ? loc.description.trim()
              : `Detailed cinematic environment (${sceneIdVal})`,
          lighting:
            typeof loc.lighting === 'string' && loc.lighting.trim()
              ? loc.lighting.trim()
              : 'Cinematic natural lighting and shadows',
          atmosphere:
            typeof loc.atmosphere === 'string' && loc.atmosphere.trim()
              ? loc.atmosphere.trim()
              : 'Cinematic depth and warm atmosphere',
        });
      }

      const timestamp = Date.now();
      const mappedSlides: SlideItem[] = rawSlides.map(
        (item: Record<string, unknown>, idx: number) => {
          const primaryId =
            typeof item.primaryCharacterId === 'string' ? item.primaryCharacterId.trim() : '';
          const secondaryId =
            typeof item.secondaryCharacterId === 'string' ? item.secondaryCharacterId.trim() : '';
          const tertiaryId =
            typeof item.tertiaryCharacterId === 'string' ? item.tertiaryCharacterId.trim() : '';
          const rawSpeakerRole = item.speakerRole === 'narrator' || item.speakerRole === 'character'
            ? item.speakerRole
            : /[«»"“”]/.test(String(item.text || ''))
            ? 'character'
            : 'narrator';
          const rawSpeakerId =
            typeof item.speakerCharacterId === 'string' ? item.speakerCharacterId.trim() : '';

          const rawName =
            typeof item.characterName === 'string' ? item.characterName.trim() : '';

          const matchedPrimary =
            (primaryId ? characterBibleById.get(primaryId) : undefined) ||
            (rawName ? characterBibleByName.get(rawName.toLowerCase()) : undefined);

          let archetypeKey: CharacterArchetype =
            matchedPrimary?.archetype ||
            (typeof item.characterArchetype === 'string' &&
            item.characterArchetype in CHARACTER_ARCHETYPES
              ? (item.characterArchetype as CharacterArchetype)
              : 'narrator');
          if (!isHorror && archetypeKey === 'ghost_female') {
            archetypeKey = 'female_young';
          }
          const arch = CHARACTER_ARCHETYPES[archetypeKey];

          const text = String(item.text || '').trim();
          const subtext = typeof item.subtext === 'string' ? item.subtext.trim() : '';
          const charName = rawName || matchedPrimary?.name || arch.shortKm;
          const kicker = '';

          // Ensure consistent appearance even if a character wasn't listed in characters[]
          let characterAppearance = matchedPrimary;
          if (!characterAppearance && archetypeKey !== 'narrator') {
            const synthKey = charName.toLowerCase();
            characterAppearance = characterBibleByName.get(synthKey);
            if (!characterAppearance) {
              characterAppearance = {
                id: primaryId || `auto_char_${characterBibleByName.size + 1}`,
                name: charName,
                archetype: archetypeKey,
                costume: defaultCostumeFor(archetypeKey, detectedGenre),
                primaryColor:
                  archetypeKey === 'king' || archetypeKey === 'queen'
                    ? '#9F1239'
                    : archetypeKey === 'monster_giant'
                    ? '#166534'
                    : '#2563EB',
                accentColor: '#F59E0B',
              };
              characterBibleByName.set(synthKey, characterAppearance);
            }
          }

          const rawScene = String(item.sceneId || '');
          const productionHint =
            item.production && typeof item.production === 'object'
              ? (item.production as Record<string, unknown>)
              : {};
          const storyContext = [
            String(item.text || ''),
            String(productionHint.backgroundDescription || ''),
            String(productionHint.location || ''),
          ].join(' ');
          // Treat explicit location/action words as stronger than a stale or generic
          // sceneId returned by an older model prompt.
          const inferredScene =
            /ផ្ទះបាយ|ចម្អិន|ដាំបាយ|រៀបចំម្ហូប|ឆ្នាំង|ចង្ក្រាន/.test(storyContext)
              ? 'kitchen-dining'
              : /ផ្សារ|តូបលក់|អ្នកលក់|ទិញបន្លែ|លក់បន្លែ/.test(storyContext)
              ? 'market-street'
              : /ថ្នាក់រៀន|សាលារៀន|ក្តារខៀន|លោកគ្រូ|អ្នកគ្រូ/.test(storyContext)
              ? 'classroom-library'
              : /វត្ត|ព្រះវិហារ|ព្រះសង្ឃ/.test(storyContext)
              ? 'temple-pagoda'
              : /ទន្លេ|ស្ទឹង|បឹង|ច្រាំងទឹក/.test(storyContext)
              ? 'river-pond'
              : /ព្រៃ|ភ្នំ|ទឹកជ្រោះ/.test(storyContext)
              ? 'mountain-forest'
              : /ប្រាសាទ|អង្គរ/.test(storyContext)
              ? 'angkor-temple'
              : /សួនផ្កា|សួនច្បារ/.test(storyContext)
              ? 'park-garden'
              : /ក្នុងផ្ទះ/.test(storyContext)
              ? 'home-living'
              : /ភូមិ|វាលស្រែ|ផ្ទះឈើ|មុខផ្ទះ/.test(storyContext)
              ? 'khmer-village'
              : '';
          const sceneId = inferredScene && VALID_SCENES.has(inferredScene)
            ? inferredScene
            : VALID_SCENES.has(rawScene)
            ? rawScene
            : fallbackPool[idx % fallbackPool.length].id;

          let textAnimation: TextAnimationType = VALID_ANIMATIONS.has(
            item.textAnimation as TextAnimationType
          )
            ? (item.textAnimation as TextAnimationType)
            : GENERAL_ANIMATIONS[idx % GENERAL_ANIMATIONS.length];
          if (!isHorror && (textAnimation === 'glitch-horror' || textAnimation === 'blood-drop')) {
            textAnimation = GENERAL_ANIMATIONS[idx % GENERAL_ANIMATIONS.length];
          }

          let cameraMotion: CameraMotionType = VALID_CAMERAS.has(
            item.cameraMotion as CameraMotionType
          )
            ? (item.cameraMotion as CameraMotionType)
            : GENERAL_CAMERAS[idx % GENERAL_CAMERAS.length];
          if (!isHorror && cameraMotion === 'horror-shake') {
            cameraMotion = 'zoom-in';
          }

          const defaultGrade: ColorGradeType = isHorror
            ? 'cold-moon'
            : detectedGenre === 'education'
            ? 'clean-studio'
            : detectedGenre === 'romance' ||
              detectedGenre === 'motivation' ||
              detectedGenre === 'khmer-folktale'
            ? 'golden-sun'
            : 'natural';

          let colorGrade: ColorGradeType = VALID_GRADES.has(item.colorGrade as ColorGradeType)
            ? (item.colorGrade as ColorGradeType)
            : defaultGrade;
          if (!isHorror && (colorGrade === 'blood-crimson' || colorGrade === 'pitch-black')) {
            colorGrade = defaultGrade;
          }

          let sfx: SfxType = VALID_SFX.has(item.sfx as SfxType)
            ? (item.sfx as SfxType)
            : 'none';
          if (
            !isHorror &&
            (sfx === 'sting' || sfx === 'whisper' || sfx === 'blackout' || sfx === 'creak')
          ) {
            sfx = 'none';
          }

          const isTitleCard = Boolean(item.isTitleCard);
          const estimatedSeconds = Math.max(
            3.2,
            Math.min(8.5, Number((2.2 + text.length * 0.048).toFixed(1)))
          );

          const tailoredVoiceStyle =
            typeof item.voiceStyle === 'string' && item.voiceStyle.trim()
              ? item.voiceStyle.trim()
              : rawSpeakerRole === 'narrator'
              ? CHARACTER_ARCHETYPES.narrator.style
              : arch.style;

          const rawAction = item.characterAction as CharacterActionType;
          const characterAction: CharacterActionType = VALID_ACTIONS.has(rawAction)
            ? rawAction
            : isTitleCard
            ? 'none'
            : archetypeKey === 'narrator'
            ? 'none'
            : 'talk';

          const rawSecAction = item.secondaryAction as CharacterActionType;
          const secondaryAction: CharacterActionType | undefined =
            rawSecAction && VALID_ACTIONS.has(rawSecAction) ? rawSecAction : undefined;

          const rawTertAction = item.tertiaryAction as CharacterActionType;
          const tertiaryAction: CharacterActionType | undefined =
            rawTertAction && VALID_ACTIONS.has(rawTertAction) ? rawTertAction : undefined;

          const stageDirection =
            item.stageDirection && typeof item.stageDirection === 'object'
              ? (item.stageDirection as SlideItem['stageDirection'])
              : undefined;

          const matchedSecondary = secondaryId ? characterBibleById.get(secondaryId) : undefined;
          let secondaryArchetype: CharacterArchetype | 'none' =
            matchedSecondary?.archetype ||
            (typeof item.secondaryArchetype === 'string' &&
            item.secondaryArchetype in CHARACTER_ARCHETYPES
              ? (item.secondaryArchetype as CharacterArchetype)
              : 'none');
          if (!isHorror && secondaryArchetype === 'ghost_female') {
            secondaryArchetype = 'female_young';
          }

          const matchedTertiary = tertiaryId ? characterBibleById.get(tertiaryId) : undefined;
          let tertiaryArchetype: CharacterArchetype | 'none' =
            matchedTertiary?.archetype ||
            (typeof item.tertiaryArchetype === 'string' &&
            item.tertiaryArchetype in CHARACTER_ARCHETYPES
              ? (item.tertiaryArchetype as CharacterArchetype)
              : 'none');
          if (!isHorror && tertiaryArchetype === 'ghost_female') {
            tertiaryArchetype = 'female_young';
          }

          const rawShot = item.cameraShot as CameraShotType;
          let cameraShot: CameraShotType = VALID_CAMERA_SHOTS.has(rawShot)
            ? rawShot
            : secondaryArchetype !== 'none'
            ? idx % 2 === 0
              ? 'two-shot'
              : 'over-shoulder'
            : AUTO_CINEMA_SHOTS[idx % AUTO_CINEMA_SHOTS.length];

          if (
            (cameraShot === 'two-shot' || cameraShot === 'over-shoulder') &&
            secondaryArchetype === 'none'
          ) {
            cameraShot = idx % 2 === 0 ? 'medium' : 'closeup';
          }

          const production = normalizeProductionSheet(
            item.production,
            idx
          ) as ShotProductionSheet | undefined;

          const resolvedSpeakerId =
            rawSpeakerRole === 'narrator'
              ? undefined
              : rawSpeakerId || characterAppearance?.id;
          const speakerAppearance = resolvedSpeakerId
            ? characterBibleById.get(resolvedSpeakerId)
            : undefined;
          const voiceArch =
            rawSpeakerRole === 'narrator'
              ? CHARACTER_ARCHETYPES.narrator
              : speakerAppearance
              ? CHARACTER_ARCHETYPES[speakerAppearance.archetype]
              : arch;

          return {
            id: `auto-${timestamp}-${idx}`,
            kicker,
            text,
            subtext: subtext || undefined,
            duration: estimatedSeconds,
            sceneId,
            textAnimation,
            cameraMotion,
            transition: isTitleCard
              ? 'dip-black'
              : isHorror && (sfx === 'knock' || sfx === 'sting')
              ? 'glitch-flash'
              : 'crossfade',
            colorGrade,
            sfx,
            speakerRole: isTitleCard ? 'narrator' : rawSpeakerRole,
            speakerCharacterId: isTitleCard ? undefined : speakerAppearance?.id || resolvedSpeakerId,
            characterId: characterAppearance?.id,
            secondaryCharacterId: matchedSecondary?.id,
            tertiaryCharacterId: matchedTertiary?.id,
            characterName: charName,
            characterArchetype: archetypeKey,
            characterAppearance,
            secondaryArchetype,
            secondaryAppearance: matchedSecondary,
            tertiaryArchetype,
            tertiaryAppearance: matchedTertiary,
            characterAction,
            secondaryAction,
            tertiaryAction,
            stageDirection,
            production,
            cameraShot,
            showCharacter: !isTitleCard && characterAction !== 'none' && archetypeKey !== 'narrator',
            voiceName: voiceArch.voiceName,
            voiceStyle: tailoredVoiceStyle,
            textPosition: isTitleCard ? 'center' : 'bottom',
            fontSize: isTitleCard ? 1.15 : 0.96,
            textColor:
              isHorror && archetypeKey === 'ghost_female'
                ? '#FECDD3'
                : archetypeKey === 'king' || archetypeKey === 'queen' || archetypeKey === 'male_old'
                ? '#FEF3C7'
                : '#F4F4F5',
            isTitleCard,
            flickerLight: isHorror && (archetypeKey === 'ghost_female' || sfx === 'knock'),
          };
        }
      );

      const projectTitle =
        typeof data.title === 'string' && data.title.trim()
          ? data.title.trim()
          : mappedSlides[0]?.text.slice(0, 48) || 'គម្រោងវីដេអូថ្មី';

      const usesLockedSheet =
        effectiveLockHotelCast &&
        characterProfiles.some((ch) => Boolean(ch.lockedIdentity || ch.referenceImageUrl));

      const productionBible: ProductionBible = {
        title: projectTitle,
        genre: detectedGenre,
        sourceScript: rawScript.trim(),
        characters: characterProfiles,
        locations: locationProfiles,
        characterReferenceSheetUrl: usesLockedSheet ? HOTEL_REFERENCE_SHEET_URL : undefined,
        generatedAt: new Date().toISOString(),
        characterCheckText: typeof data.characterCheckText === 'string' ? data.characterCheckText : undefined,
      };

      setStatusStep('idle');
      onClose();

      void onImportSlides(mappedSlides, autoGenerateVoice, {
        title: projectTitle,
        episode: STORY_GENRE_LABELS[detectedGenre],
        storyGenre: detectedGenre,
        ambientMood: recommendedMood,
        filmGrain: isHorror,
        show3DCharacters: enable3DCharacters,
        productionBible,
        analysisNotice:
          typeof data.fallbackNotice === 'string' && data.fallbackNotice.trim()
            ? data.fallbackNotice.trim()
            : undefined,
      });
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : 'មានបញ្ហាក្នុងការបង្កើតវីដេអូស្វ័យប្រវត្តិ។'
      );
      setStatusStep('idle');
    }
  };

  // Offline quick paragraph split fallback (respects selected genre!)
  const handleQuickManualSplit = async () => {
    if (isBusy) return;
    const paragraphs = rawScript
      .split(/\n+/)
      .map((line) => line.trim())
      .filter((line) => line.length > 0);

    if (paragraphs.length === 0) return;

    const isHorror = selectedGenre === 'horror';
    const isFolktaleOrFantasy =
      selectedGenre === 'khmer-folktale' ||
      selectedGenre === 'fantasy' ||
      selectedGenre === 'action';
    const scenePool = SCENE_ASSETS.filter((s) =>
      isHorror
        ? s.category === 'horror' && s.id !== 'pitch-black'
        : isFolktaleOrFantasy
        ? s.category === 'folktale'
        : s.category === 'general'
    );
    const animPool = isHorror ? HORROR_ANIMATIONS : GENERAL_ANIMATIONS;
    const defaultGrade: ColorGradeType = isHorror
      ? 'cold-moon'
      : selectedGenre === 'education'
      ? 'clean-studio'
      : selectedGenre === 'romance' ||
        selectedGenre === 'motivation' ||
        selectedGenre === 'khmer-folktale'
      ? 'golden-sun'
      : 'natural';

    const generated: SlideItem[] = paragraphs.map((text, idx) => {
      const isFirst = idx === 0;
      const estimatedSeconds = Math.max(
        3.5,
        Math.min(8.0, Number((2.2 + text.length * 0.045).toFixed(1)))
      );

      return {
        id: `custom-${Date.now()}-${idx}`,
        kicker: '',
        text,
        duration: estimatedSeconds,
        sceneId: scenePool[idx % scenePool.length].id,
        textAnimation: isFirst
          ? 'zoom-cinematic'
          : animPool[idx % animPool.length],
        cameraMotion: GENERAL_CAMERAS[idx % GENERAL_CAMERAS.length],
        transition: isFirst ? 'dip-black' : 'crossfade',
        colorGrade: defaultGrade,
        sfx: isFirst && !isHorror ? 'chime' : 'none',
        characterName: 'អ្នកនិទានរឿង',
        characterArchetype: 'narrator',
        secondaryArchetype: 'none',
        characterAction: isFirst ? 'walk' : idx % 3 === 1 ? 'explain' : 'talk',
        cameraShot: AUTO_CINEMA_SHOTS[idx % AUTO_CINEMA_SHOTS.length],
        showCharacter: true,
        voiceName: 'Charon',
        voiceStyle: CHARACTER_ARCHETYPES.narrator.style,
        textPosition: 'bottom',
        fontSize: isFirst ? 1.15 : 0.98,
        textColor: '#F4F4F5',
        isTitleCard: isFirst,
        flickerLight: false,
      };
    });

    await onImportSlides(generated, false, {
      title: paragraphs[0].slice(0, 48),
      episode: STORY_GENRE_LABELS[selectedGenre === 'auto' ? 'general' : selectedGenre],
      storyGenre: selectedGenre === 'auto' ? 'general' : selectedGenre,
      ambientMood: isHorror
        ? 'horror-drone'
        : selectedGenre === 'education'
        ? 'clean-focus'
        : 'warm-calm',
      filmGrain: isHorror,
      show3DCharacters: enable3DCharacters,
    });
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="សរសេរ Script វីដេអូ"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm p-0 sm:p-4"
    >
      <div className="w-full max-w-2xl max-h-[92dvh] flex flex-col bg-[#111116] border border-white/[0.1] rounded-t-2xl sm:rounded-xl overflow-hidden shadow-2xl">
        <div className="flex items-center justify-between gap-2 px-4 sm:px-6 py-3.5 sm:py-4 border-b border-white/[0.08] shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <FileText className="w-5 h-5 text-rose-500 shrink-0" />
            <h2 className="text-sm sm:text-base font-semibold text-white truncate">
              សរសេរ Script · បង្កើតវីដេអូ និងសំឡេងស្វ័យប្រវត្តិ
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isBusy}
            aria-label="បិទ"
            className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center text-zinc-400 hover:text-white disabled:opacity-40 rounded-md hover:bg-white/[0.08] cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-4 space-y-4">
          {/* Genre selector + Quick sample buttons */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-zinc-400">
                ប្រភេទវីដេអូ / បរិយាកាស (Genre)
              </label>
              <select
                value={selectedGenre}
                disabled={isBusy}
                onChange={(e) => chooseGenre(e.target.value as StoryGenre)}
                className="w-full px-3 min-h-[42px] text-xs text-zinc-100 bg-[#0A0A0E] border border-white/[0.12] rounded-lg focus:outline-none focus:border-rose-500 cursor-pointer"
              >
                {(Object.keys(STORY_GENRE_LABELS) as StoryGenre[]).map((g) => (
                  <option key={g} value={g} className="bg-[#111116]">
                    {STORY_GENRE_LABELS[g]}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-wrap items-center justify-start sm:justify-end gap-1.5">
              <button
                type="button"
                disabled={isBusy}
                onClick={() => {
                  chooseGenre('khmer-folktale');
                  setRawScript(SAMPLE_KHMER_FOLKTALE_SCRIPT);
                }}
                className="inline-flex items-center gap-1 px-2.5 min-h-[36px] text-[11px] font-medium text-zinc-200 bg-white/[0.06] hover:bg-white/[0.12] disabled:opacity-40 rounded-md transition-colors cursor-pointer whitespace-nowrap"
              >
                <Crown className="w-3 h-3 text-amber-400" />
                <span>រឿងព្រេងខ្មែរ</span>
              </button>
              <button
                type="button"
                disabled={isBusy}
                onClick={() => {
                  chooseGenre('education');
                  setRawScript(SAMPLE_EDUCATION_SCRIPT);
                }}
                className="inline-flex items-center gap-1 px-2.5 min-h-[36px] text-[11px] font-medium text-zinc-200 bg-white/[0.06] hover:bg-white/[0.12] disabled:opacity-40 rounded-md transition-colors cursor-pointer whitespace-nowrap"
              >
                <BookOpen className="w-3 h-3 text-sky-400" />
                <span>អប់រំ</span>
              </button>
              <button
                type="button"
                disabled={isBusy}
                onClick={() => {
                  chooseGenre('romance');
                  setRawScript(SAMPLE_LIFE_STORY_SCRIPT);
                }}
                className="inline-flex items-center gap-1 px-2.5 min-h-[36px] text-[11px] font-medium text-zinc-200 bg-white/[0.06] hover:bg-white/[0.12] disabled:opacity-40 rounded-md transition-colors cursor-pointer whitespace-nowrap"
              >
                <Heart className="w-3 h-3 text-pink-400" />
                <span>ស្នេហា / ជីវិត</span>
              </button>
              <button
                type="button"
                disabled={isBusy}
                onClick={() => {
                  chooseGenre('horror');
                  setRawScript(SAMPLE_HORROR_SCRIPT);
                }}
                className="inline-flex items-center gap-1 px-2.5 min-h-[36px] text-[11px] font-medium text-zinc-200 bg-white/[0.06] hover:bg-white/[0.12] disabled:opacity-40 rounded-md transition-colors cursor-pointer whitespace-nowrap"
              >
                <Users className="w-3 h-3 text-rose-400" />
                <span>រឿងខ្មោច</span>
              </button>
              <button
                type="button"
                disabled={isBusy}
                onClick={() => {
                  setRawScript('');
                  genreChosenRef.current = false;
                  setSelectedGenre('auto');
                }}
                title="សម្អាតអត្ថបទ"
                className="inline-flex items-center justify-center min-h-[36px] min-w-[36px] text-zinc-400 hover:text-rose-300 bg-white/[0.04] hover:bg-white/[0.08] disabled:opacity-40 rounded-md transition-colors cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <p className="text-xs text-zinc-400 leading-relaxed">
            ប្រើបានគ្រប់ប្រភេទ Script — ចុច{' '}
            <span className="text-zinc-100 font-semibold">Auto Generate</span>{' '}
            ដើម្បីបង្កើតរូបភាពតាមឈុត (រូប និង Background ប្ដូរតាម Script) និងសំឡេងខ្មែរតាមតួអង្គស្វ័យប្រវត្តិ។
            រូបភាពមានចលនាកាមេរ៉ា (Zoom/Pan តាមសកម្មភាព) មិនមែនវីដេអូតួអង្គធ្វើចលនាពិតទេ។
          </p>

          <div
            className={`rounded-lg border px-3.5 py-3 space-y-2 ${
              hasGeminiKey
                ? 'border-sky-500/30 bg-sky-500/[0.07]'
                : 'border-emerald-500/30 bg-emerald-500/[0.07]'
            }`}
          >
            <div
              className={`flex items-center gap-2 text-xs font-semibold ${
                hasGeminiKey ? 'text-sky-300' : 'text-emerald-300'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              {hasGeminiKey
                ? 'Gemini · រូបដូចមនុស្ស (ប្ដូររូប និង Background តាម Script)'
                : 'ឥតគិតថ្លៃ · មិនប្រើ key'}
            </div>
            <label className="block space-y-1">
              <span className="text-[11px] font-medium text-zinc-300">
                Gemini API Key (ដាក់នៅទីនេះ — រក្សាទុកតែក្នុងទូរស័ព្ទ/Browser នេះប៉ុណ្ណោះ)
              </span>
              <span className="flex items-center gap-2">
                <input
                  type="password"
                  autoComplete="off"
                  disabled={isBusy}
                  value={geminiApiKey}
                  onChange={(e) => setGeminiApiKey(e.target.value)}
                  onBlur={() => saveGeminiApiKey(geminiApiKey)}
                  placeholder="បិទភ្ជាប់ Gemini API Key នៅទីនេះ (ទទេ = ឥតគិតថ្លៃ)"
                  className="flex-1 min-w-0 px-3 py-2 text-sm text-zinc-100 bg-[#0A0A0E] border border-white/[0.12] rounded-lg focus:outline-none focus:border-sky-500 disabled:opacity-60"
                />
                {hasGeminiKey && (
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => {
                      setGeminiApiKey('');
                      saveGeminiApiKey('');
                    }}
                    className="shrink-0 px-2.5 py-2 text-[11px] font-medium text-zinc-300 border border-white/[0.12] rounded-lg hover:bg-white/[0.06] disabled:opacity-40 cursor-pointer"
                  >
                    លុប Key
                  </button>
                )}
              </span>
            </label>
            <p className="text-[11px] leading-relaxed text-zinc-400">
              {hasGeminiKey
                ? 'មាន Key៖ Gemini វិភាគ Script ហើយបង្កើតរូបដូចមនុស្សពិត ដែលរូប សកម្មភាព អារម្មណ៍ Background និងកាមេរ៉ាប្ដូរគ្រប់ឈុតតាម Script (តួអង្គរក្សាមុខ/សម្លៀកបំពាក់ដដែល)។ ប្រើ quota ប្រហែល 1 រូបក្នុងមួយឈុត + ការវិភាគ Script។ ចំណាំ៖ រូបភាព Gemini មិនមានក្នុង Free tier ទេ (quota = 0) — key ឥតគិតថ្លៃវិភាគ Script បាន តែបង្កើតរូបមិនបាន ហើយឈុតនោះនឹងប្រើរូបឥតគិតថ្លៃជំនួសដោយបង្ហាញមូលហេតុច្បាស់។ ត្រូវការ key ដែលបើក billing/paid tier ទើបបានរូប Gemini ពិត។'
                : 'គ្មាន Key៖ ប្រើរបៀបឥតគិតថ្លៃ — វិភាគ Script ក្នុង Browser និងបង្កើតរូបគំនូរជីវចល 3D ឥតគិតថ្លៃម្តងមួយឈុត (ប្រហែល 45 វិនាទីក្នុងមួយរូប) គុណភាពទាបជាង និងយឺតជាង។ ដាក់ Key ខាងលើដើម្បីបានរូបដូចមនុស្ស។'}{' '}
              សំឡេងខ្មែរ Piseth/Sreymom ដូចមុន។
            </p>
            {parseStatus && statusStep === 'parsing' && (
              <p className="text-[11px] leading-relaxed text-sky-200">{parseStatus}</p>
            )}
          </div>

          <textarea
            rows={7}
            disabled={isBusy}
            value={rawScript}
            onChange={(e) => setRawScript(e.target.value)}
            placeholder="សរសេរ ឬបិទភ្ជាប់ Script វីដេអូប្រភេទណាក៏បាននៅទីនេះ..."
            className="w-full p-3.5 text-sm leading-relaxed text-zinc-100 bg-[#0A0A0E] border border-white/[0.12] rounded-lg focus:outline-none focus:border-rose-500 resize-y disabled:opacity-60"
          />

          <div className="space-y-2.5">
            {/សណ្ឋាគារ|បន្ទប់លេខ\s*៧|បន្ទប់លេខ7|វិសាល|ខ្មោចស្រី/.test(rawScript) && (
            <div className="rounded-lg border border-amber-500/25 bg-amber-500/[0.06] p-3 space-y-2.5">
              <label className="flex items-start gap-2.5 text-xs text-amber-100 cursor-pointer select-none">
                <input
                  type="checkbox"
                  disabled={isBusy}
                  checked={lockHotelReferenceCast}
                  onChange={(e) => setLockHotelReferenceCast(e.target.checked)}
                  className="accent-amber-500 w-4 h-4 shrink-0 mt-0.5"
                />
                <span className="leading-relaxed">
                  <span className="inline-flex items-center gap-1 font-semibold text-amber-200">
                    <Lock className="w-3.5 h-3.5" />
                    ចាក់សោតួអង្គយោងទាំង ៤ (Character Reference Lock)
                  </span>{' '}
                  — ប្រើ Character ID ថេរសម្រាប់រឿងខ្មោចសណ្ឋាគារ ដើម្បីរក្សាមុខ សក់ និងសម្លៀកបំពាក់ដូចគ្នាគ្រប់ Scene
                </span>
              </label>

              {lockHotelReferenceCast && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {LOCKED_HOTEL_CHARACTERS.map((ch) => (
                    <div
                      key={ch.id}
                      className="flex items-center gap-2 rounded-md border border-white/[0.08] bg-[#0B0B10] p-1.5"
                    >
                      <div
                        aria-hidden="true"
                        className="w-9 h-9 rounded-md shrink-0 border border-white/10 flex items-center justify-center text-sm font-bold text-white"
                        style={{ backgroundColor: ch.appearance?.primaryColor || '#B45309' }}
                      >
                        {ch.name.slice(0, 1)}
                      </div>
                      <div className="min-w-0">
                        <div className="text-[11px] font-semibold text-zinc-100 truncate">
                          {ch.name}
                        </div>
                        <div className="text-[10px] text-amber-300/90 truncate">
                          {CHARACTER_ARCHETYPES[ch.archetype]?.shortKm || 'តួអង្គ'}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
            )}

            <label className="flex items-center gap-2.5 text-xs text-zinc-200 cursor-pointer select-none py-0.5">
              <input
                type="checkbox"
                disabled={isBusy}
                checked={enable3DCharacters}
                onChange={(e) => setEnable3DCharacters(e.target.checked)}
                className="accent-rose-600 w-4 h-4 shrink-0"
              />
              <span>
                3D Animation · តួធ្វើចលនា (default — តួអង្គ 3D សម្ដែងតាមឈុតលើផ្ទៃខាងក្រោយ)
              </span>
            </label>

            <label className="flex items-center gap-2.5 text-xs text-zinc-300 cursor-pointer select-none py-0.5">
              <input
                type="checkbox"
                disabled={isBusy}
                checked={autoGenerateVoice}
                onChange={(e) => setAutoGenerateVoice(e.target.checked)}
                className="accent-rose-600 w-4 h-4 shrink-0"
              />
              <span>
                បង្កើតសំឡេងនិយាយខ្មែរតាមតួអង្គ (ស្រី/ប្រុស/ក្មេង/ចាស់) Sync ស្លាយស្វ័យប្រវត្តិ
              </span>
            </label>
          </div>

          {errorMsg && (
            <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-xs text-rose-200 leading-relaxed">
              {errorMsg}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2.5 px-4 sm:px-6 py-3.5 sm:py-4 pb-safe border-t border-white/[0.08] bg-[#0B0B0F] shrink-0">
          <button
            type="button"
            onClick={handleQuickManualSplit}
            disabled={paragraphCount === 0 || isBusy}
            className="px-3 min-h-[44px] sm:min-h-[38px] text-xs font-medium text-zinc-400 hover:text-zinc-100 disabled:opacity-40 rounded-lg hover:bg-white/[0.06] transition-colors cursor-pointer"
          >
            បំបែកធម្មតា ({paragraphCount})
          </button>

          <div className="flex items-center gap-2 flex-1 sm:flex-none justify-end">
            <button
              type="button"
              onClick={onClose}
              disabled={isBusy}
              className="hidden sm:inline-flex items-center px-4 min-h-[38px] text-xs font-medium text-zinc-300 hover:text-white disabled:opacity-40 rounded-lg hover:bg-white/[0.06] cursor-pointer"
            >
              បោះបង់
            </button>

            <button
              type="button"
              onClick={handleAutoCastGenerate}
              disabled={!rawScript.trim() || isBusy}
              className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-4 min-h-[44px] sm:min-h-[38px] text-xs font-semibold text-white bg-rose-600 hover:bg-rose-500 disabled:opacity-50 rounded-lg transition-colors cursor-pointer"
            >
              {statusStep === 'parsing' ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>{hasGeminiKey ? 'Gemini កំពុងវិភាគ Script...' : 'កំពុងវិភាគ Script (ឥតគិតថ្លៃ)...'}</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  <span>Auto Generate (រូបតាម Script + សំឡេង)</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
