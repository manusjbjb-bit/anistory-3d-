import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Box,
  Captions,
  Clapperboard,
  Download,
  FileText,
  Film,
  FolderOpen,
  Loader2,
  Maximize2,
  Mic,
  Minimize2,
  Monitor,
  Pause,
  Play,
  RotateCcw,
  SkipBack,
  SkipForward,
  Sliders,
  Smartphone,
  Square,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { ExportVideoModal } from './components/ExportVideoModal';
import { ProductionStudioModal } from './components/ProductionStudioModal';
import { ScriptImportModal } from './components/ScriptImportModal';
import { SlideInspector } from './components/SlideInspector';
import { SlideTimeline } from './components/SlideTimeline';
import { ErrorBoundary } from './components/ErrorBoundary';
import {
  ANIMATION_LABELS,
  CHARACTER_ARCHETYPES,
  DEFAULT_HOTEL_PRODUCTION_BIBLE,
  DEFAULT_PROJECT_SETTINGS,
  INITIAL_STORY_SLIDES,
  reconcileSlidesWithCharacterReferences,
  SCENE_ASSETS,
  VOICE_OPTIONS,
} from './data/storySlides';
import type {
  AmbientMood,
  CameraMotionType,
  CameraShotType,
  CharacterActionType,
  CharacterArchetype,
  ProductionBible,
  ProjectSettings,
  SfxType,
  ShotProductionSheet,
  SlideItem,
  StageDirection,
  StoryGenre,
  VisualQcResult,
} from './types/studio';
import { HorrorAudioEngine } from './utils/audioEngine';
import { renderVideoFrame } from './utils/canvasRenderer';
import { Character3DRenderer } from './utils/character3DEngine';
import { deriveProductionBibleFromSlides } from './utils/productionQc';
import {
  BrowserAiError,
  GEMINI_KEY_CHANGED_EVENT,
  getStoredGeminiApiKey,
  regenerateShotAuto,
  synthesizeKhmerVoice,
  visualQcAuto,
} from './utils/browserAi';
import {
  dedupeLocations,
  deleteNamedProject,
  listNamedProjects,
  loadNamedProject,
  normalizeProductionBible,
  normalizeProjectSettings,
  normalizeSlideSpeakers,
  normalizeSlides,
  repairSlidesAfterCharacterDelete,
  saveNamedProject,
  type NamedProjectMeta,
} from './utils/auditFixes';
import {
  buildFreeScenePrompt,
  buildSlideImagePrompt,
  cancelPendingSceneImages,
  generateSceneImage,
  isImageQueueCancelled,
  slideImagePromptKey,
  type SceneImageMode,
  type SceneImagePurpose,
} from './utils/sceneImage';

const STORAGE_SLIDES_KEY = 'room7_video_slides_v2';
const STORAGE_SETTINGS_KEY = 'room7_video_settings_v1';
const STORAGE_BIBLE_KEY = 'room7_production_bible_v2';
const STORAGE_IMAGE_FAILED_KEY = 'khmer3d_image_failed_v1';

/** Named voice choice -> archetype whose gateway profile IS that Edge
 * voice (Piseth profiles vs Sreymom profiles in browserAi), preserving
 * age band so rate/pitch stay character-appropriate. */
function applyVoiceChoice(
  archetype: CharacterArchetype,
  choice: ProjectSettings['voiceChoice']
): CharacterArchetype {
  if (!choice || choice === 'auto') return archetype;
  const female: CharacterArchetype[] = ['female_young','female_old','queen','ghost_female','child'];
  if (choice === 'km-KH-PisethNeural') {
    if (archetype === 'female_old') return 'male_old';
    if (female.includes(archetype)) return 'male_young';
    return archetype;
  }
  if (archetype === 'male_old') return 'female_old';
  if (!female.includes(archetype)) return 'female_young';
  return archetype;
}

/** True only for the untouched bundled demo project (same slide ids/texts
 * as the seed and no generated/uploaded image yet). A fresh visitor must
 * not burn ~13 minutes of free image quota on 18 demo slides before doing
 * anything; the user's own saved/edited project is NOT a seed and still
 * fills in missing images on reopen. */
function isDefaultSeedSlides(list: SlideItem[]): boolean {
  return (
    list.length === INITIAL_STORY_SLIDES.length &&
    list.every(
      (sl, i) =>
        sl.id === INITIAL_STORY_SLIDES[i].id &&
        sl.text === INITIAL_STORY_SLIDES[i].text &&
        !sl.customImageUrl
    )
  );
}

const KHMER_DIGITS = ['០', '១', '២', '៣', '៤', '៥', '៦', '៧', '៨', '៩'];
function khmerNumber(n: number): string {
  return String(n)
    .split('')
    .map((d) => KHMER_DIGITS[Number(d)] ?? d)
    .join('');
}

function resolveSlideSpokenArchetype(
  slide: SlideItem,
  bible: ProductionBible | null
): CharacterArchetype {
  if (slide.speakerRole === 'narrator') {
    return 'narrator';
  }
  if (slide.speakerCharacterId) {
    // Current-story bible only: a stale hotel ID must not resurrect the
    // hotel cast's voice in a new story.
    const profile = bible?.characters.find((c) => c.id === slide.speakerCharacterId);
    if (profile?.archetype) return profile.archetype;
  }
  return slide.characterArchetype || 'narrator';
}

function formatTimecode(seconds: number): string {
  const safe = Math.max(0, seconds);
  const mins = Math.floor(safe / 60);
  const secs = Math.floor(safe % 60);
  const tenths = Math.floor((safe % 1) * 10);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${tenths}`;
}

export default function App() {
  const [slides, setSlides] = useState<SlideItem[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_SLIDES_KEY);
      if (saved) {
        const parsed = normalizeSlides(JSON.parse(saved));
        if (parsed.length > 0) {
          // Seamlessly upgrade older 13-slide default Room 7 cache to the repaired 18-scene locked-cast version
          // while NEVER deleting or overwriting any custom user script!
          const isLegacyDefaultRoom7 =
            parsed.length === 13 &&
            parsed[0]?.id === 'slide-01' &&
            parsed[12]?.id === 'slide-13' &&
            parsed.some((s) => /បន្ទប់លេខ\s*៧/.test(s.text || ''));
          if (isLegacyDefaultRoom7) {
            return INITIAL_STORY_SLIDES;
          }
          return reconcileSlidesWithCharacterReferences(parsed, null);
        }
      }
    } catch {
      // Fallback to default story
    }
    return INITIAL_STORY_SLIDES;
  });

  const [settings, setSettings] = useState<ProjectSettings>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_SETTINGS_KEY);
      if (saved) {
        return normalizeProjectSettings(JSON.parse(saved), DEFAULT_PROJECT_SETTINGS);
      }
    } catch {
      // Fallback to defaults
    }
    return DEFAULT_PROJECT_SETTINGS;
  });

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [cinemaMode, setCinemaMode] = useState(false);
  const [mobilePanel, setMobilePanel] = useState<'timeline' | 'inspector'>('timeline');
  const [showExportModal, setShowExportModal] = useState(false);
  const [showScriptModal, setShowScriptModal] = useState(false);
  const [showProductionModal, setShowProductionModal] = useState(false);
  const [productionInitialTab, setProductionInitialTab] = useState<'scenes' | 'characters' | 'locations' | 'qc'>('scenes');
  const [highlightCharacterId, setHighlightCharacterId] = useState<string | null>(null);
  const [showProjectsModal, setShowProjectsModal] = useState(false);
  const [savedProjects, setSavedProjects] = useState<NamedProjectMeta[]>(() => listNamedProjects(localStorage));
  const [imageRetryNeeded, setImageRetryNeeded] = useState<string | null>(() => {
    try {
      const failed = localStorage.getItem(STORAGE_IMAGE_FAILED_KEY);
      const allHaveImages =
        slides.length > 0 && slides.every((s) => Boolean(s.customImageUrl));
      if (failed && !allHaveImages && failed === slides.map((s) => s.id).join(',')) {
        return 'រូបខ្លះបង្កើតមិនបានលើកមុន ឬម៉ាស៊ីនរូបរវល់ — ចុច «សាកម្តងទៀត» ដើម្បីបន្ត (មិនដំណើរការស្វ័យប្រវត្តិពេលបើកឡើងវិញទេ)';
      }
    } catch { /* ignore */ }
    return null;
  });
  const [regeneratingImageSlideId, setRegeneratingImageSlideId] = useState<string | null>(null);
  const portraitKeyRef = useRef<Record<string, string>>({});
  const [productionBible, setProductionBible] = useState<ProductionBible | null>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_BIBLE_KEY);
      if (saved) {
        const normalized = normalizeProductionBible(JSON.parse(saved));
        if (normalized) return normalized;
        if (localStorage.getItem(STORAGE_SLIDES_KEY)) return null;
      }
      // Saved slides without a saved bible = a user story: derive its cast
      // from the slides, never substitute the hotel cast. The hotel bible
      // is only for the untouched demo seed (no saved slides either).
      if (localStorage.getItem(STORAGE_SLIDES_KEY)) return null;
    } catch {
      // Ignore
    }
    return DEFAULT_HOTEL_PRODUCTION_BIBLE;
  });
  const [characterPortraits, setCharacterPortraits] = useState<Record<string, string>>({});
  const [regeneratingSlideId, setRegeneratingSlideId] = useState<string | null>(null);
  const [visualQcMap, setVisualQcMap] = useState<Record<string, VisualQcResult>>({});
  const [isRunningVisualQc, setIsRunningVisualQc] = useState(false);
  const [visualQcProgress, setVisualQcProgress] = useState<{
    current: number;
    total: number;
    stage: string;
  } | null>(null);
  const [visualQcError, setVisualQcError] = useState<string | null>(null);
  const [customAudioName, setCustomAudioName] = useState<string | null>(null);
  const [assetVersion, setAssetVersion] = useState(0);
  const [voicedSlideIds, setVoicedSlideIds] = useState<Record<string, number>>({});
  const [storyNarrationDuration, setStoryNarrationDuration] = useState<number | null>(null);
  const [generatingSlideId, setGeneratingSlideId] = useState<string | null>(null);
  const [isGeneratingStoryVoice, setIsGeneratingStoryVoice] = useState(false);
  const [voiceQueueProgress, setVoiceQueueProgress] = useState<{
    current: number;
    total: number;
  } | null>(null);
  const [retryCountdown, setRetryCountdown] = useState<number | null>(null);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [isDailyQuotaError, setIsDailyQuotaError] = useState(false);
  const [useDeviceVoice, setUseDeviceVoice] = useState(false);
  const [autoImageStatus, setAutoImageStatus] = useState<string | null>(null);
  // Gemini mode is active only while a key is saved in this browser's
  // localStorage. Track presence (never the key value) for the badge and
  // for choosing human-like vs free-cartoon image generation.
  const [hasGeminiKey, setHasGeminiKey] = useState<boolean>(
    () => getStoredGeminiApiKey().length > 0
  );
  const [analysisNotice, setAnalysisNotice] = useState<string | null>(null);
  const prevHasGeminiKeyRef = useRef(hasGeminiKey);
  // Free-image auto-generation is armed by a user action (Auto Generate /
  // regenerate) or by reopening the user's own saved project — never by
  // merely loading the bundled demo seed.
  // Generation is armed ONLY by an explicit user action (Auto Generate,
  // per-slide regenerate, QC fix, «សាកម្តងទៀត»). Reloading/reopening a
  // project — even with missing/stale images or a prompt-version bump —
  // must never auto-generate (2026-12-18 retest: reload silently replaced
  // scene images despite the sticky-failure banner). Stale slides are
  // marked «ត្រូវបង្កើតឡើងវិញ» in the banner instead.
  const [autoImageArmed, setAutoImageArmed] = useState<boolean>(false);
  const [autoImageRetryTick, setAutoImageRetryTick] = useState(0);
  const autoImageRunningRef = useRef(false);
  const autoImageSessionRef = useRef<Set<string>>(new Set());
  const autoImageEpochRef = useRef(0);
  const autoImageRetryTimerRef = useRef<number | null>(null);
  // User explicitly picked a visual mode this session (toggle tap). New
  // Auto Generate defaults to animated 3D unless this is set.
  const visualModeChosenRef = useRef(false);

  // Saving/removing the key in the Script modal updates the mode badge at
  // once. Adding a key is a user action, so existing slides regenerate in
  // the human-like Gemini style; removing it returns to free mode. The
  // untouched demo seed still never auto-generates on page load.
  useEffect(() => {
    const sync = () => setHasGeminiKey(getStoredGeminiApiKey().length > 0);
    window.addEventListener(GEMINI_KEY_CHANGED_EVENT, sync);
    window.addEventListener('storage', sync);
    window.addEventListener('focus', sync);
    return () => {
      window.removeEventListener(GEMINI_KEY_CHANGED_EVENT, sync);
      window.removeEventListener('storage', sync);
      window.removeEventListener('focus', sync);
    };
  }, []);

  useEffect(() => {
    if (prevHasGeminiKeyRef.current === hasGeminiKey) return;
    prevHasGeminiKeyRef.current = hasGeminiKey;
    autoImageSessionRef.current.clear();
    // Adding/removing a key changes the desired style, but generation
    // still waits for the user's tap — mark slides for regeneration.
    setImageRetryNeeded(
      'រូបខ្លះត្រូវបង្កើតឡើងវិញតាមរបៀបថ្មី — ចុច «សាកម្តងទៀត» ដើម្បីបង្កើត (មិនដំណើរការស្វ័យប្រវត្តិទេ)'
    );
  }, [hasGeminiKey]);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const imagesRef = useRef<Map<string, HTMLImageElement>>(new Map());
  const audioEngineRef = useRef<HorrorAudioEngine | null>(null);
  if (!audioEngineRef.current) {
    audioEngineRef.current = new HorrorAudioEngine();
  }
  const character3DRef = useRef<Character3DRenderer | null>(null);
  if (!character3DRef.current) {
    character3DRef.current = new Character3DRenderer();
  }

  const currentTimeRef = useRef(0);
  const isPlayingRef = useRef(false);
  const lastTriggeredSlideRef = useRef(-1);
  const singleSlideReplayEndRef = useRef<number | null>(null);
  const playbackAnchorWallMsRef = useRef(0);
  const playbackAnchorOffsetRef = useRef(0);
  const voiceQueueCancelRef = useRef(false);
  const useDeviceVoiceRef = useRef(false);

  // Save state to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_SLIDES_KEY, JSON.stringify(slides));
    } catch {
      // Ignore quota errors (e.g., very large custom base64 images)
    }
  }, [slides]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_SETTINGS_KEY, JSON.stringify(settings));
    } catch {
      // Ignore
    }
  }, [settings]);

  useEffect(() => {
    try {
      if (productionBible) {
        localStorage.setItem(STORAGE_BIBLE_KEY, JSON.stringify(productionBible));
      } else {
        localStorage.removeItem(STORAGE_BIBLE_KEY);
      }
    } catch {
      // Ignore storage quota issues
    }
  }, [productionBible]);

  // Render live 3D Character Reference Portraits straight from Three.js whenever Production Studio opens
  useEffect(() => {
    if (!showProductionModal) return;
    const renderer = character3DRef.current;
    if (!renderer) return;
    const activeBible =
      productionBible ||
      deriveProductionBibleFromSlides(slides, settings.title, settings.storyGenre);
    const nextPortraits: Record<string, string> = {};
    for (const ch of activeBible.characters || []) {
      if (!ch || !ch.id) continue;
      try {
        const pKey = `${ch.archetype}|${ch.age}|${ch.gender}|${ch.clothing}|${ch.appearance?.primaryColor || ''}|${ch.appearance?.costume || ''}`;
        if (!characterPortraits[ch.id] || portraitKeyRef.current[ch.id] !== pKey) {
          const imgUrl = renderer.renderCharacterPortrait(ch.archetype || 'male_young', ch.appearance, 320);
          if (imgUrl) { nextPortraits[ch.id] = imgUrl; portraitKeyRef.current[ch.id] = pKey; }
        }
      } catch (err) {
        // A portrait render failure must never crash the modal/app.
        console.warn('[Khmer3D] character portrait failed', ch.id, err);
      }
    }
    if (Object.keys(nextPortraits).length > 0) {
      setCharacterPortraits((prev) => ({ ...prev, ...nextPortraits }));
      setAssetVersion((v) => v + 1);
    }
  }, [showProductionModal, productionBible, slides, settings.title, settings.storyGenre, characterPortraits]);

  // Compute slide start offsets and total duration
  const { slideStarts, totalDuration } = useMemo(() => {
    const starts: number[] = [];
    let acc = 0;
    for (const s of slides) {
      starts.push(acc);
      acc += s.duration;
    }
    return { slideStarts: starts, totalDuration: Math.max(0.1, acc) };
  }, [slides]);

  // Locate active slide index from currentTime
  const activeSlideIndex = useMemo(() => {
    let idx = 0;
    for (let i = 0; i < slides.length; i++) {
      if (currentTime >= slideStarts[i] - 0.001) {
        idx = i;
      } else {
        break;
      }
    }
    return Math.min(idx, Math.max(0, slides.length - 1));
  }, [currentTime, slideStarts, slides.length]);

  const activeSlide = slides[activeSlideIndex] || slides[0];

  // Main-character bar follows the CURRENT project's bible (new parse
  // replaces the old cast); manual-split projects without a bible fall
  // back to the distinct character names on the slides themselves.
  const mainCharacters = useMemo(() => {
    if (productionBible?.characters?.length) return productionBible.characters;
    const seen = new Map<string, { id: string; name: string; appearance?: { primaryColor?: string } }>();
    for (const sl of slides) {
      const name = sl.characterName?.trim();
      if (name && name !== 'អ្នកនិទានរឿង' && !seen.has(name)) {
        seen.set(name, { id: sl.characterId || name, name });
      }
    }
    return [...seen.values()];
  }, [productionBible, slides]);

  // One-time repair of already-saved projects (audit): narration slides
  // must not keep a character speaker (e.g. grandmother on Dara's rain
  // slide), and duplicated locations collapse to the used places.
  const repairedSavedRef = useRef(false);
  useEffect(() => {
    if (repairedSavedRef.current) return;
    repairedSavedRef.current = true;
    setSlides((prev) => normalizeSlideSpeakers(prev, productionBible?.characters || []));
    setProductionBible((prev) =>
      prev ? { ...prev, locations: dedupeLocations(prev.locations || [], slides).locations } : prev
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sync audio volumes
  useEffect(() => {
    audioEngineRef.current?.setVolumes({
      muted: settings.muted,
      voiceVolume: settings.voiceVolume,
      ambientDroneVolume: settings.ambientDroneVolume,
      sfxVolume: settings.sfxVolume,
      customAudioVolume: settings.customAudioVolume,
    });
  }, [
    settings.muted,
    settings.voiceVolume,
    settings.ambientDroneVolume,
    settings.sfxVolume,
    settings.customAudioVolume,
  ]);

  // Live-switch ambient music mood if changed while playing
  useEffect(() => {
    if (isPlayingRef.current) {
      audioEngineRef.current?.startAmbientDrone(settings.ambientMood);
    }
  }, [settings.ambientMood]);

  // Preload built-in scene assets + custom slide images + web fonts
  useEffect(() => {
    const map = imagesRef.current;

    const loadImg = (key: string, src: string) => {
      if (!src || map.has(key)) return;
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        map.set(key, img);
        setAssetVersion((v) => v + 1);
      };
      img.src = src;
    };

    for (const scene of SCENE_ASSETS) {
      if (scene.src) loadImg(scene.id, scene.src);
    }

    for (const s of slides) {
      if (s.customImageUrl) loadImg(s.customImageUrl, s.customImageUrl);
    }
  }, [slides]);

  // Automatic per-scene AI images: with a saved Gemini key every slide gets
  // a photorealistic human-like image whose image AND background change
  // with its script moment («ដូចមនុស្ស»); without a key the free provider
  // generates cartoon stills sequentially at ~45s per image. Still images
  // with action-matched camera motion — not true character movement.
  // User uploads are never replaced.
  //
  // Fixed 2026-12-17 after the live test found the old loop kept counting
  // "/18" for the demo project after a new 3-slide story replaced it and
  // no image ever appeared:
  //  - generation only runs when armed (user action or the user's own
  //    saved project), never for the untouched demo seed on page load;
  //  - each run captures an epoch; replacing the project bumps the epoch
  //    and cancels the queue, so stale work stops immediately and the
  //    counter only ever reflects the current project's queue (e.g. 1/3);
  //  - failures surface an honest status and retry automatically.
  useEffect(() => {
    if (!autoImageArmed) return;
    // Backdrop images generate in BOTH modes: slide mode shows them full
    // frame, 3D Animation mode composites animated actors over them.
    if (autoImageRunningRef.current) return;
    const epoch = autoImageEpochRef.current;
    const imageMode: SceneImageMode = hasGeminiKey ? 'gemini-human' : 'free-cartoon';
    // 3D Animation mode: backdrop must be EMPTY environment (actors are in
    // front); slide mode keeps people/action in the image.
    const imagePurpose: SceneImagePurpose =
      (settings.visualMode || 'procedural3d') === 'procedural3d' ? 'backdrop-empty' : 'scene';
    const desiredStyle = hasGeminiKey ? 'humanlike' : 'cartoon3d';
    const pending = slides
      .map((sl, idx) => ({
        sl,
        idx,
        key: slideImagePromptKey(
          sl,
          idx,
          settings.aspectRatio,
          productionBible,
          imageMode,
          slides.length,
          imagePurpose
        ),
      }))
      .filter(
        ({ sl, key }) =>
          sl.sceneId !== 'pitch-black' &&
          sl.customImageStyle !== 'user' &&
          !autoImageSessionRef.current.has(`${sl.id}:${key}`) &&
          (!sl.customImageUrl ||
            sl.customImageStyle !== desiredStyle ||
            sl.customImagePromptKey !== key)
      );
    if (pending.length === 0) return;
    autoImageRunningRef.current = true;
    // One-shot: consuming the arm here means later slide edits/reloads
    // cannot restart generation without a fresh user tap.
    setAutoImageArmed(false);
    void (async () => {
      let failures = 0;
      let lastGeminiError = '';
      try {
        for (let i = 0; i < pending.length; i++) {
          if (epoch !== autoImageEpochRef.current) return; // project replaced
          const { sl, idx, key } = pending[i];
          autoImageSessionRef.current.add(`${sl.id}:${key}`);
          setAutoImageStatus(
            hasGeminiKey
              ? `Gemini កំពុងបង្កើតរូបផ្ទៃខាងក្រោយ ${i + 1}/${pending.length} (ឈុត ${idx + 1}) · តួ 3D ធ្វើចលនាពីមុខ`
              : `កំពុងបង្កើតរូបផ្ទៃខាងក្រោយឥតគិតថ្លៃ ${i + 1}/${pending.length} (ឈុត ${idx + 1}) · ប្រហែល 45 វិនាទី/រូប`
          );
          try {
            const prompt = buildSlideImagePrompt(
              sl,
              idx,
              settings.aspectRatio,
              productionBible,
              imageMode,
              slides.length,
              imagePurpose
            );
            // Seed fixed per main character (not per slide) so the free
            // model keeps the same person across scenes.
            let seed = 42;
            const seedBasis = imagePurpose === 'backdrop-empty' ? sl.sceneId || 'backdrop' : sl.characterId || sl.characterName || 'story';
            for (let c = 0; c < seedBasis.length; c++) seed = (seed * 31 + seedBasis.charCodeAt(c)) | 0;
            const result = await generateSceneImage(prompt, settings.aspectRatio, {
              seed,
              mode: imageMode,
              freePrompt: buildFreeScenePrompt(sl, productionBible, imageMode, imagePurpose),
              onStatus: (msg) => {
                if (epoch === autoImageEpochRef.current) {
                  setAutoImageStatus(`${msg} (${i + 1}/${pending.length} ឈុត ${idx + 1})`);
                }
              },
            });
            if (epoch !== autoImageEpochRef.current) return;
            if (result.geminiError) lastGeminiError = result.geminiError;
            if (!result.url.startsWith('data:image/')) {
              throw new Error('image provider returned a non-image result');
            }
            // Mark the ACTUAL provider's style: a Pollinations fallback in
            // Gemini mode stays 'cartoon3d' (desired-style mismatch), so
            // Gemini is retried on next load/regenerate instead of the
            // fallback being accepted as human-like.
            setSlides((prev) =>
              prev.map((cur) =>
                cur.id === sl.id && cur.customImageStyle !== 'user'
                  ? {
                      ...cur,
                      customImageUrl: result.url,
                      customImageStyle:
                        result.provider === 'gemini'
                          ? ('humanlike' as const)
                          : ('cartoon3d' as const),
                      customImagePromptKey: key,
                      imageProvider: result.provider,
                      imageErrorNote: result.geminiError,
                    }
                  : cur
              )
            );
          } catch (err) {
            if (isImageQueueCancelled(err) || epoch !== autoImageEpochRef.current) return;
            failures += 1;
            // Allow this slide to retry in the automatic retry pass.
            autoImageSessionRef.current.delete(`${sl.id}:${key}`);
            setAutoImageStatus(
              `បង្កើតរូបឈុត ${idx + 1} មិនបាន (${err instanceof Error ? err.message : 'provider error'}) — នឹងសាកម្តងទៀតដោយស្វ័យប្រវត្តិ`
            );
          }
        }
      } finally {
        autoImageRunningRef.current = false;
        if (epoch === autoImageEpochRef.current) {
          // A Gemini failure that fell back to a completed Free image is
          // NOT a failed generation: the quota reason stays in the status
          // banner + per-slide badge, but the «សាកម្តងទៀត» retry banner
          // must clear once every slide has an image (2026-12-18 retest:
          // banner persisted after all 3 fallback images completed).
          if (failures > 0) {
            try {
              localStorage.setItem(
                STORAGE_IMAGE_FAILED_KEY,
                slides.map((s) => s.id).join(',')
              );
            } catch { /* ignore */ }
            setImageRetryNeeded(
              'បង្កើតរូបខ្លះមិនបាន ឬម៉ាស៊ីនរូបរវល់ — ចុច «សាកម្តងទៀត» ដើម្បីបន្ត (មិនដំណើរការស្វ័យប្រវត្តិពេលបើកឡើងវិញទេ)'
            );
          } else {
            try { localStorage.removeItem(STORAGE_IMAGE_FAILED_KEY); } catch { /* ignore */ }
            setImageRetryNeeded(null);
          }
          if (failures > 0) {
            if (autoImageRetryTimerRef.current) {
              window.clearTimeout(autoImageRetryTimerRef.current);
            }
            // One delayed retry pass only; after that the sticky
            // «សាកម្តងទៀត» button owns resuming (no infinite loop).
            if (!autoImageSessionRef.current.has('__retry_pass_done__')) {
              autoImageSessionRef.current.add('__retry_pass_done__');
              autoImageRetryTimerRef.current = window.setTimeout(() => {
                autoImageRetryTimerRef.current = null;
                setAutoImageArmed(true);
                setAutoImageRetryTick((t) => t + 1);
              }, 90_000);
            }
          } else if (lastGeminiError) {
            // Keep the Gemini failure visible after Free fallback finishes
            // (2026-12-18: silent fallback hid a free-tier quota=0).
            setAutoImageStatus(`⚠️ ${lastGeminiError} — ឈុតខ្លះប្រើរូបឥតគិតថ្លៃជំនួស (មើលសញ្ញា «ឥតគិតថ្លៃ» លើស្លាយ)`);
          } else {
            setAutoImageStatus(null);
          }
        }
      }
    })();
  }, [
    slides,
    settings.visualMode,
    settings.aspectRatio,
    productionBible,
    showScriptModal,
    autoImageArmed,
    autoImageRetryTick,
    hasGeminiKey,
  ]);

  // On load / project open: if slides are missing images or their prompt
  // version/style is stale, SAY so («ត្រូវបង្កើតឡើងវិញ») — never generate
  // until the user taps «សាកម្តងទៀត» / regenerate / Auto Generate.
  const staleCheckRef = useRef<string>('');
  useEffect(() => {
    if (autoImageArmed || autoImageRunningRef.current) return;
    if (isDefaultSeedSlides(slides)) return;
    const imageMode: SceneImageMode = hasGeminiKey ? 'gemini-human' : 'free-cartoon';
    const imagePurpose: SceneImagePurpose =
      (settings.visualMode || 'procedural3d') === 'procedural3d' ? 'backdrop-empty' : 'scene';
    const desiredStyle = hasGeminiKey ? 'humanlike' : 'cartoon3d';
    void desiredStyle;
    const stale = slides.filter((sl, idx) =>
      sl.sceneId !== 'pitch-black' &&
      sl.customImageStyle !== 'user' &&
      (!sl.customImageUrl ||
        sl.customImagePromptKey !==
          slideImagePromptKey(sl, idx, settings.aspectRatio, productionBible, imageMode, slides.length, imagePurpose))
    ).length;
    const signature = `${slides.map((s) => s.id).join(',')}|${imageMode}|${imagePurpose}|${stale}`;
    if (stale > 0 && staleCheckRef.current !== signature) {
      staleCheckRef.current = signature;
      setImageRetryNeeded((prev) =>
        prev ||
        `រូប ${stale} ឈុតត្រូវបង្កើតឡើងវិញ — ចុច «សាកម្តងទៀត» ដើម្បីបង្កើត (មិនដំណើរការស្វ័យប្រវត្តិពេលបើកឡើងវិញទេ)`
      );
    } else if (stale === 0) {
      // Every slide has a current image: any leftover failure/stale
      // banner is obsolete and must clear.
      staleCheckRef.current = signature;
      setImageRetryNeeded(null);
      try { localStorage.removeItem(STORAGE_IMAGE_FAILED_KEY); } catch { /* ignore */ }
    }
  }, [slides, settings.aspectRatio, settings.visualMode, productionBible, hasGeminiKey, autoImageArmed]);

  useEffect(() => {
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => {
        setAssetVersion((v) => v + 1);
      });
    }
  }, []);

  // Keep refs synced
  useEffect(() => {
    isPlayingRef.current = isPlaying;
  }, [isPlaying]);

  useEffect(() => {
    currentTimeRef.current = currentTime;
  }, [currentTime]);

  // Unlock Android/iOS Web AudioContext on the very first touch or click
  useEffect(() => {
    const unlockAudio = () => {
      audioEngineRef.current?.ensureContext();
    };
    window.addEventListener('pointerdown', unlockAudio, { once: true, passive: true });
    window.addEventListener('touchstart', unlockAudio, { once: true, passive: true });
    return () => {
      window.removeEventListener('pointerdown', unlockAudio);
      window.removeEventListener('touchstart', unlockAudio);
    };
  }, []);

  const stopPlayback = useCallback(() => {
    setIsPlaying(false);
    isPlayingRef.current = false;
    singleSlideReplayEndRef.current = null;
    audioEngineRef.current?.stopStoryNarration();
    audioEngineRef.current?.stopSlideVoice();
    audioEngineRef.current?.stopDeviceKhmer();
    audioEngineRef.current?.stopAmbientDrone();
    audioEngineRef.current?.stopCustomAudio();
  }, []);

  const startPlayback = useCallback(
    (fromTime?: number) => {
      const targetTime =
        typeof fromTime === 'number'
          ? fromTime
          : currentTimeRef.current >= totalDuration - 0.15
          ? 0
          : currentTimeRef.current;

      currentTimeRef.current = targetTime;
      playbackAnchorOffsetRef.current = targetTime;
      playbackAnchorWallMsRef.current = performance.now();
      setCurrentTime(targetTime);
      singleSlideReplayEndRef.current = null;
      lastTriggeredSlideRef.current = -1;

      audioEngineRef.current?.startAmbientDrone(settings.ambientMood);
      audioEngineRef.current?.startStoryNarration(targetTime);
      audioEngineRef.current?.startCustomAudio(targetTime);

      setIsPlaying(true);
      isPlayingRef.current = true;
    },
    [settings.ambientMood, totalDuration]
  );

  const togglePlay = useCallback(() => {
    if (isPlayingRef.current) {
      stopPlayback();
    } else {
      startPlayback();
    }
  }, [startPlayback, stopPlayback]);

  // Jump to specific slide
  const jumpToSlide = useCallback(
    (index: number, autoReplaySingle = false) => {
      const safeIdx = Math.max(0, Math.min(slides.length - 1, index));
      const targetStart = slideStarts[safeIdx] ?? 0;

      if (autoReplaySingle) {
        currentTimeRef.current = targetStart;
        playbackAnchorOffsetRef.current = targetStart;
        playbackAnchorWallMsRef.current = performance.now();
        setCurrentTime(targetStart);
        lastTriggeredSlideRef.current = -1;
        singleSlideReplayEndRef.current = targetStart + slides[safeIdx].duration - 0.05;
        audioEngineRef.current?.startAmbientDrone(settings.ambientMood);
        audioEngineRef.current?.startStoryNarration(targetStart);
        setIsPlaying(true);
        isPlayingRef.current = true;
      } else {
        // Show mid-settled frame (1.4s into slide) when selecting while paused so text is clearly visible for editing
        const previewOffset = isPlayingRef.current
          ? targetStart
          : targetStart + Math.min(1.4, slides[safeIdx].duration * 0.45);
        currentTimeRef.current = previewOffset;
        playbackAnchorOffsetRef.current = previewOffset;
        playbackAnchorWallMsRef.current = performance.now();
        setCurrentTime(previewOffset);
        lastTriggeredSlideRef.current = safeIdx;
        if (isPlayingRef.current) {
          if (audioEngineRef.current?.hasStoryNarration()) {
            audioEngineRef.current?.startStoryNarration(previewOffset);
          } else {
            audioEngineRef.current?.playSlideVoice(slides[safeIdx].id, 0);
          }
          audioEngineRef.current?.startCustomAudio(previewOffset);
        }
      }
    },
    [settings.ambientMood, slideStarts, slides]
  );

  // Helper to draw a single frame at any exact timeline timestamp
  const drawFrameAt = useCallback(
    (timeSec: number, previewAnimSec = 0): number => {
      const canvas = canvasRef.current;
      if (!canvas || slides.length === 0) return 0;

      const targetW = settings.aspectRatio === '16:9' ? 1280 : 720;
      const targetH = settings.aspectRatio === '16:9' ? 720 : 1280;
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      const ctx = canvas.getContext('2d');
      if (!ctx) return 0;

      let idx = 0;
      for (let i = 0; i < slides.length; i++) {
        if (timeSec >= slideStarts[i] - 0.001) {
          idx = i;
        } else {
          break;
        }
      }
      idx = Math.min(idx, slides.length - 1);

      const slide = slides[idx];
      const prevSlide = idx > 0 ? slides[idx - 1] : null;
      const slideElapsed = Math.max(0, timeSec - slideStarts[idx]);

      if (isPlayingRef.current && idx !== lastTriggeredSlideRef.current) {
        lastTriggeredSlideRef.current = idx;
        const engine = audioEngineRef.current;
        if (engine) {
          if (!engine.hasStoryNarration()) {
            if (engine.hasSlideVoice(slide.id)) {
              engine.stopDeviceKhmer();
              engine.playSlideVoice(slide.id, slideElapsed);
            } else if (useDeviceVoiceRef.current) {
              const spoken = slide.subtext?.trim()
                ? `${slide.text.trim()}។ ${slide.subtext.trim()}`
                : slide.text.trim();
              engine.speakDeviceKhmerSlide(
                spoken,
                resolveSlideSpokenArchetype(slide, productionBible)
              );
            }
          }
          if (slide.sfx !== 'none') {
            engine.triggerSfx(slide.sfx);
          }
        }
      }

      const liveVoiceEnergy = isPlayingRef.current
        ? audioEngineRef.current?.getVoiceEnergy() ?? 0
        : 0;

      // Paused 3D Animation preview: actors keep performing (walk cycle,
      // gestures, breathing) by looping the slide's animation clock while
      // the timeline itself stays paused.
      // Paused preview runs faster than real time so walk/gesture motion
      // is unmistakable within one second (2026-12-18: screenshots 1s
      // apart looked identical in scenes 1-2).
      const previewClock = previewAnimSec * 1.75;
      const animElapsed =
        previewAnimSec > 0
          ? (slideElapsed + previewClock) % Math.max(0.5, slide.duration)
          : slideElapsed;
      renderVideoFrame({
        ctx,
        width: targetW,
        height: targetH,
        slide,
        prevSlide,
        slideIndex: idx,
        slideElapsed: animElapsed,
        globalTime: timeSec + previewClock,
        images: imagesRef.current,
        settings,
        character3D: character3DRef.current,
        isSpeaking: isPlayingRef.current,
        voiceEnergy: liveVoiceEnergy,
        paused: !isPlayingRef.current,
      });

      return idx;
    },
    [productionBible, settings, slideStarts, slides, useDeviceVoice]
  );

  // Effect A: Paused render. In 3D Animation mode the stage stays ALIVE
  // (actors perform on a looping preview clock, ~30fps, paused when the
  // tab is hidden or a modal is open); image-slide mode draws one frame.
  useEffect(() => {
    if (isPlaying) return;
    const animated =
      (settings.visualMode || 'procedural3d') === 'procedural3d' &&
      !showScriptModal &&
      !showProductionModal &&
      !showExportModal &&
      !showProjectsModal;
    if (!animated) {
      drawFrameAt(currentTimeRef.current);
      return;
    }
    let rafId = 0;
    let lastDrawMs = 0;
    const startMs = performance.now();
    const tick = (nowMs: number) => {
      if (document.visibilityState === 'visible' && nowMs - lastDrawMs >= 33) {
        lastDrawMs = nowMs;
        drawFrameAt(currentTimeRef.current, (nowMs - startMs) / 1000);
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [
    isPlaying,
    currentTime,
    assetVersion,
    drawFrameAt,
    settings.visualMode,
    showScriptModal,
    showProductionModal,
    showExportModal,
    showProjectsModal,
  ]);

  // Effect B: Uninterrupted 60fps wall-clock playback loop (NEVER restarts on currentTime ticks!)
  useEffect(() => {
    if (!isPlaying) return;

    let rafId = 0;
    let lastUiSyncMs = 0;
    let lastUiSlideIdx = -1;

    // Anchor wall clock if newly started
    if (playbackAnchorWallMsRef.current === 0) {
      playbackAnchorWallMsRef.current = performance.now();
      playbackAnchorOffsetRef.current = currentTimeRef.current;
    }

    const tick = (nowMs: number) => {
      if (!isPlayingRef.current) return;

      const nextTime =
        playbackAnchorOffsetRef.current +
        (nowMs - playbackAnchorWallMsRef.current) / 1000;
      const singleEnd = singleSlideReplayEndRef.current;

      if (singleEnd !== null && nextTime >= singleEnd) {
        currentTimeRef.current = singleEnd;
        drawFrameAt(singleEnd);
        setCurrentTime(singleEnd);
        stopPlayback();
        return;
      }

      if (nextTime >= totalDuration) {
        currentTimeRef.current = totalDuration;
        drawFrameAt(totalDuration);
        setCurrentTime(totalDuration);
        stopPlayback();
        return;
      }

      currentTimeRef.current = nextTime;
      const renderedSlideIdx = drawFrameAt(nextTime);

      // Sync React scrubber/timeline UI cleanly at ~15fps or immediately on slide change
      if (renderedSlideIdx !== lastUiSlideIdx || nowMs - lastUiSyncMs >= 66) {
        lastUiSlideIdx = renderedSlideIdx;
        lastUiSyncMs = nowMs;
        setCurrentTime(nextTime);
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [isPlaying, totalDuration, drawFrameAt, stopPlayback]);

  // Cleanup audio and 3D WebGL renderer on unmount
  useEffect(() => {
    return () => {
      audioEngineRef.current?.stopStoryNarration();
      audioEngineRef.current?.stopSlideVoice();
      audioEngineRef.current?.stopDeviceKhmer();
      audioEngineRef.current?.stopAmbientDrone();
      audioEngineRef.current?.stopCustomAudio();
      character3DRef.current?.dispose();
      character3DRef.current = null;
    };
  }, []);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (showExportModal || showScriptModal || showProductionModal) return;

      if (e.code === 'Space') {
        e.preventDefault();
        togglePlay();
      } else if (e.code === 'ArrowRight') {
        e.preventDefault();
        jumpToSlide(activeSlideIndex + 1);
      } else if (e.code === 'ArrowLeft') {
        e.preventDefault();
        jumpToSlide(activeSlideIndex - 1);
      } else if (e.code === 'Escape' && cinemaMode) {
        setCinemaMode(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeSlideIndex, cinemaMode, jumpToSlide, showExportModal, showProductionModal, showScriptModal, togglePlay]);

  // Slide editing handlers
  const handleUpdateSlide = (patch: Partial<SlideItem>) => {
    setSlides((prev) =>
      prev.map((s, idx) => (idx === activeSlideIndex ? { ...s, ...patch } : s))
    );
  };

  const handleUpdateSettings = (patch: Partial<ProjectSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  };

  const handleAddSlide = () => {
    const newSlide: SlideItem = {
      id: `slide-${Date.now()}`,
      kicker: '',
      text: 'សរសេរអត្ថបទរឿងថ្មីរបស់អ្នកនៅទីនេះ...',
      duration: 5.0,
      sceneId: activeSlide?.sceneId || 'sunrise-countryside',
      textAnimation: 'fade-up',
      cameraMotion: 'zoom-in',
      transition: 'crossfade',
      colorGrade: activeSlide?.colorGrade || 'natural',
      sfx: 'none',
      characterName: 'អ្នកនិទានរឿង',
      characterArchetype: 'narrator',
      characterAction: 'talk',
      showCharacter: true,
      textPosition: 'bottom',
      fontSize: 1.0,
      textColor: '#F4F4F5',
      flickerLight: false,
    };

    const insertAt = activeSlideIndex + 1;
    const nextSlides = [
      ...slides.slice(0, insertAt),
      newSlide,
      ...slides.slice(insertAt),
    ];
    setSlides(nextSlides);

    // Move playhead to new slide
    const newStart = nextSlides
      .slice(0, insertAt)
      .reduce((sum, s) => sum + s.duration, 0);
    currentTimeRef.current = newStart + 1.2;
    setCurrentTime(newStart + 1.2);
  };

  const handleSplitSlide = () => {
    const target = slides[activeSlideIndex];
    if (!target) return;

    const halfDur = Math.max(2.0, Number((target.duration / 2).toFixed(1)));
    const textMid = Math.floor(target.text.length / 2);
    const spaceIdx = target.text.indexOf(' ', textMid);
    const splitPos = spaceIdx > 0 ? spaceIdx : textMid;

    const partA = target.text.slice(0, splitPos).trim() || target.text;
    const partB = target.text.slice(splitPos).trim() || target.text;

    const firstHalf: SlideItem = {
      ...target,
      duration: halfDur,
      text: partA,
    };
    const secondHalf: SlideItem = {
      ...target,
      id: `slide-split-${Date.now()}`,
      duration: halfDur,
      text: partB,
      sfx: 'none',
    };

    const nextSlides = [
      ...slides.slice(0, activeSlideIndex),
      firstHalf,
      secondHalf,
      ...slides.slice(activeSlideIndex + 1),
    ];
    setSlides(nextSlides);
  };

  const handleDuplicateSlide = () => {
    const target = slides[activeSlideIndex];
    if (!target) return;

    const clone: SlideItem = {
      ...target,
      id: `slide-copy-${Date.now()}`,
    };
    const insertAt = activeSlideIndex + 1;
    const nextSlides = [
      ...slides.slice(0, insertAt),
      clone,
      ...slides.slice(insertAt),
    ];
    setSlides(nextSlides);

    const newStart = nextSlides
      .slice(0, insertAt)
      .reduce((sum, s) => sum + s.duration, 0);
    currentTimeRef.current = newStart + 1.2;
    setCurrentTime(newStart + 1.2);
  };

  const handleDeleteSlide = () => {
    if (slides.length <= 1) return;
    stopPlayback();
    const nextSlides = slides.filter((_, idx) => idx !== activeSlideIndex);
    setSlides(nextSlides);
    const nextIdx = Math.max(0, activeSlideIndex - 1);
    const newStart = nextSlides
      .slice(0, nextIdx)
      .reduce((sum, s) => sum + s.duration, 0);
    currentTimeRef.current = newStart + 1.0;
    setCurrentTime(newStart + 1.0);
  };

  const handleMoveSlide = (direction: -1 | 1) => {
    const targetIdx = activeSlideIndex + direction;
    if (targetIdx < 0 || targetIdx >= slides.length) return;
    const nextSlides = [...slides];
    const [moved] = nextSlides.splice(activeSlideIndex, 1);
    nextSlides.splice(targetIdx, 0, moved);
    setSlides(nextSlides);

    const newStart = nextSlides
      .slice(0, targetIdx)
      .reduce((sum, s) => sum + s.duration, 0);
    currentTimeRef.current = newStart + 1.0;
    setCurrentTime(newStart + 1.0);
  };

  const handleResetStory = () => {
    if (!window.confirm('កំណត់ឡើងវិញនឹងលុបគម្រោងបច្ចុប្បន្ន ហើយត្រឡប់ទៅរឿងគំរូ «បន្ទប់លេខ ៧»។ បន្តឬ?')) return;
    stopPlayback();
    character3DRef.current?.clearRigCache();
    setSlides(INITIAL_STORY_SLIDES);
    setSettings(DEFAULT_PROJECT_SETTINGS);
    setProductionBible(DEFAULT_HOTEL_PRODUCTION_BIBLE);
    setCharacterPortraits({});
    setVisualQcMap({});
    setVisualQcError(null);
    setAssetVersion((v) => v + 1);
    currentTimeRef.current = 0;
    setCurrentTime(0);
    localStorage.removeItem(STORAGE_SLIDES_KEY);
    localStorage.removeItem(STORAGE_SETTINGS_KEY);
    localStorage.removeItem(STORAGE_BIBLE_KEY);
  };

  /**
   * Actual Character Replacement (Requirement #5):
   * Applies active Character References / Locked IDs across all existing scenes WITHOUT deleting scripts,
   * purges stale 3D rigs from the Three.js scene graph, and refreshes portraits, previews, and exports.
   */
  const handleApplyCharacterReferences = useCallback(() => {
    const activeBible =
      productionBible ||
      deriveProductionBibleFromSlides(slides, settings.title, settings.storyGenre);
    character3DRef.current?.clearRigCache();
    setSlides((prev) => reconcileSlidesWithCharacterReferences(prev, activeBible));
    setCharacterPortraits({});
    setVisualQcMap({});
    setVisualQcError(null);
    setAssetVersion((v) => v + 1);
  }, [productionBible]);

  const handlePreviewSfx = (sfx: SfxType) => {
    audioEngineRef.current?.triggerSfx(sfx);
  };

  const handleUploadCustomAudio = async (file: File) => {
    try {
      await audioEngineRef.current?.loadCustomAudioFile(file);
      setCustomAudioName(file.name);
    } catch {
      setCustomAudioName(null);
    }
  };

  const handleRemoveCustomAudio = () => {
    audioEngineRef.current?.clearCustomAudio();
    setCustomAudioName(null);
  };

  const refreshProjects = () => setSavedProjects(listNamedProjects(localStorage));
  const handleSaveProject = () => {
    const name = window.prompt('ឈ្មោះគម្រោង៖', settings.title || 'គម្រោងថ្មី');
    if (!name?.trim()) return;
    try {
      saveNamedProject(localStorage, name.trim(), { slides, settings, bible: productionBible });
      refreshProjects();
    } catch (err) {
      window.alert(err instanceof Error ? err.message : 'រក្សាទុកគម្រោងមិនបាន។');
    }
  };
  const handleOpenProject = (meta: NamedProjectMeta) => {
    const proj = loadNamedProject(localStorage, meta.name) as
      | { slides?: SlideItem[]; settings?: ProjectSettings; bible?: ProductionBible | null }
      | null;
    if (!proj?.slides?.length) { window.alert('បើកគម្រោងនេះមិនបានទេ។'); return; }
    stopPlayback();
    autoImageEpochRef.current += 1;
    cancelPendingSceneImages();
    autoImageSessionRef.current.clear();
    const openedSlides = normalizeSlides(proj.slides);
    if (openedSlides.length === 0) { window.alert('បើកគម្រោងនេះមិនបានទេ។'); return; }
    const normalizedBible = proj.bible ? normalizeProductionBible(proj.bible) : null;
    const bible = normalizedBible
      ? { ...normalizedBible, locations: dedupeLocations(normalizedBible.locations || [], openedSlides).locations }
      : null;
    setSlides(normalizeSlideSpeakers(openedSlides, bible?.characters || []));
    setSettings(normalizeProjectSettings(proj.settings || {}, DEFAULT_PROJECT_SETTINGS));
    setProductionBible(bible);
    setCharacterPortraits({});
    portraitKeyRef.current = {};
    setVoicedSlideIds({});
    setVisualQcMap({});
    setImageRetryNeeded(null);
    setAutoImageArmed(false); // reopening never auto-generates; banner marks stale slides
    currentTimeRef.current = 0;
    setCurrentTime(0);
    setShowProjectsModal(false);
  };
  const handleDeleteProject = (meta: NamedProjectMeta) => {
    if (!window.confirm(`លុបគម្រោង «${meta.name}» ឬ?`)) return;
    deleteNamedProject(localStorage, meta.name);
    refreshProjects();
  };

  /** Per-slide regenerate (audit item 9c): current mode, honest badge/error. */
  const handleRegenerateSlideImage = async (index: number) => {
    const sl = slides[index];
    if (!sl || regeneratingImageSlideId) return;
    if (sl.customImageStyle === 'user' && !window.confirm('ឈុតនេះជារូបដែលបងផ្ទុកឡើង — បង្កើតរូបថ្មីជំនួសឬ?')) return;
    const epoch = autoImageEpochRef.current;
    const imageMode: SceneImageMode = hasGeminiKey ? 'gemini-human' : 'free-cartoon';
    const imagePurpose: SceneImagePurpose =
      (settings.visualMode || 'procedural3d') === 'procedural3d' ? 'backdrop-empty' : 'scene';
    const key = slideImagePromptKey(sl, index, settings.aspectRatio, productionBible, imageMode, slides.length, imagePurpose);
    setRegeneratingImageSlideId(sl.id);
    setAutoImageArmed(true);
    setImageRetryNeeded(null);
    try { localStorage.removeItem(STORAGE_IMAGE_FAILED_KEY); } catch { /* ignore */ }
    setAutoImageStatus(hasGeminiKey ? 'Gemini កំពុងបង្កើតរូបឈុតនេះឡើងវិញ…' : 'កំពុងបង្កើតរូបឥតគិតថ្លៃឈុតនេះឡើងវិញ…');
    try {
      const prompt = buildSlideImagePrompt(sl, index, settings.aspectRatio, productionBible, imageMode, slides.length, imagePurpose);
      let seed = Date.now() % 100000;
      for (let c = 0; c < key.length; c++) seed = (seed * 31 + key.charCodeAt(c)) | 0;
      const result = await generateSceneImage(prompt, settings.aspectRatio, {
        seed,
        mode: imageMode,
        freePrompt: buildFreeScenePrompt(sl, productionBible, imageMode, imagePurpose),
        onStatus: (msg) => { if (epoch === autoImageEpochRef.current) setAutoImageStatus(msg); },
      });
      if (epoch !== autoImageEpochRef.current) return;
      setSlides((prev) => prev.map((cur) => cur.id === sl.id ? {
        ...cur,
        customImageUrl: result.url,
        customImageStyle: result.provider === 'gemini' ? ('humanlike' as const) : ('cartoon3d' as const),
        customImagePromptKey: key,
        imageProvider: result.provider,
        imageErrorNote: result.geminiError,
      } : cur));
      setAutoImageStatus(result.geminiError ? `⚠️ ${result.geminiError} — ឈុតនេះប្រើរូបឥតគិតថ្លៃជំនួស` : null);
    } catch (err) {
      if (!isImageQueueCancelled(err)) {
        setAutoImageStatus(`បង្កើតរូបឈុត ${index + 1} ឡើងវិញមិនបាន៖ ${err instanceof Error ? err.message : 'មានបញ្ហា'}`);
        setImageRetryNeeded('ចុច «សាកម្តងទៀត» ឬប៊ូតុងបង្កើតរូបឈុតនេះឡើងវិញ។');
      }
    } finally {
      setRegeneratingImageSlideId(null);
    }
  };

  /** Character CRUD from Production Studio writes the same bible; slide
   * references to deleted characters are repaired, never left dangling. */
  const handleUpdateBible = (rawNext: ProductionBible) => {
    const next = normalizeProductionBible(rawNext) || rawNext;
    const validIds = new Set(next.characters.map((c) => c.id));
    const removedIds = (productionBible?.characters || [])
      .map((c) => c.id)
      .filter((id) => !validIds.has(id));
    setProductionBible({ ...next, locations: dedupeLocations(next.locations || [], slides).locations });
    setSlides((prev) => {
      let repaired = prev;
      for (const rid of removedIds) {
        repaired = repairSlidesAfterCharacterDelete(repaired, rid, next.characters);
      }
      return repaired.map((sl) => {
      const out = { ...sl };
      const byId = (id?: string) => next.characters.find((c) => c.id === id);
      if (out.speakerCharacterId && !validIds.has(out.speakerCharacterId)) {
        out.speakerRole = 'narrator';
        out.speakerCharacterId = undefined;
      }
      if (out.characterId && !validIds.has(out.characterId)) {
        out.characterId = undefined;
        out.characterAppearance = undefined;
        out.characterName = 'អ្នកនិទានរឿង';
        out.characterArchetype = 'narrator';
      } else if (out.characterId) {
        const prof = byId(out.characterId);
        if (prof) { out.characterName = prof.name; out.characterArchetype = prof.archetype; out.characterAppearance = prof.appearance; }
      }
      if (out.secondaryCharacterId && !validIds.has(out.secondaryCharacterId)) {
        out.secondaryCharacterId = undefined; out.secondaryAppearance = undefined; out.secondaryArchetype = 'none';
      } else if (out.secondaryCharacterId) {
        const prof = byId(out.secondaryCharacterId);
        if (prof) { out.secondaryArchetype = prof.archetype; out.secondaryAppearance = prof.appearance; }
      }
      if (out.tertiaryCharacterId && !validIds.has(out.tertiaryCharacterId)) {
        out.tertiaryCharacterId = undefined; out.tertiaryAppearance = undefined; out.tertiaryArchetype = 'none';
      } else if (out.tertiaryCharacterId) {
        const prof = byId(out.tertiaryCharacterId);
        if (prof) { out.tertiaryArchetype = prof.archetype; out.tertiaryAppearance = prof.appearance; }
      }
        return out;
      });
    });
    character3DRef.current?.clearRigCache();
  };

  const handleOpenExport = () => {
    stopPlayback();
    setShowExportModal(true);
  };

  // Browser-direct Khmer voice gateway helper with the same resilient
  // per-slide retry/queue behavior previously used for the server endpoint.
  const requestKhmerVoiceWithRetry = useCallback(
    async (payload: { text: string; characterArchetype: string }, maxRetries = 3) => {
      const attempt = async (): Promise<{
        ok: boolean;
        status: number;
        isTransient: boolean;
        data: Record<string, unknown>;
      }> => {
        try {
          const data = await synthesizeKhmerVoice(payload);
          return {
            ok: true,
            status: 200,
            isTransient: false,
            data: { ...data },
          };
        } catch (err) {
          if (err instanceof BrowserAiError) {
            return {
              ok: false,
              status: err.status,
              isTransient: err.status === 0 || err.status >= 500 || err.status === 408,
              data: {
                error: err.message,
                quotaType: err.quotaType,
                retryAfterSeconds: err.retryAfterSeconds,
              },
            };
          }
          return {
            ok: false,
            status: 0,
            isTransient: true,
            data: {
              error: 'ការភ្ជាប់អ៊ីនធឺណិតរំខានបណ្តោះអាសន្ន សូមព្យាយាមម្តងទៀត។',
            },
          };
        }
      };

      let result = await attempt();
      let retryAttempt = 0;

      while (!result.ok && retryAttempt < maxRetries) {
        if (voiceQueueCancelRef.current) {
          throw new Error('__CANCELLED__');
        }

        const isMinuteRateLimit =
          result.status === 429 && result.data?.quotaType !== 'daily';

        if (!result.isTransient && !isMinuteRateLimit) {
          break;
        }

        retryAttempt += 1;

        if (isMinuteRateLimit) {
          const rawWait =
            typeof result.data?.retryAfterSeconds === 'number'
              ? result.data.retryAfterSeconds
              : 16;
          if (rawWait <= 0 || rawWait > 45) break;
          const waitSec = Math.max(3, Math.min(45, Math.ceil(rawWait)));

          for (let remaining = waitSec; remaining > 0; remaining--) {
            if (voiceQueueCancelRef.current) {
              setRetryCountdown(null);
              throw new Error('__CANCELLED__');
            }
            setRetryCountdown(remaining);
            await new Promise((resolve) => setTimeout(resolve, 1000));
          }
          setRetryCountdown(null);
        } else {
          // Transient 5xx / HTML gateway timeout / network drop -> fast automatic backoff retry
          const backoffMs = 900 * retryAttempt;
          await new Promise((resolve) => setTimeout(resolve, backoffMs));
        }

        if (voiceQueueCancelRef.current) {
          throw new Error('__CANCELLED__');
        }
        result = await attempt();
      }

      if (!result.ok || typeof result.data?.audioBase64 !== 'string') {
        const errMsg =
          typeof result.data?.error === 'string' && result.data.error.trim()
            ? result.data.error
            : 'ម៉ាស៊ីនបង្កើតសំឡេងរវល់បណ្តោះអាសន្ន សូមព្យាយាមម្តងទៀត។';
        const err = new Error(errMsg) as Error & { quotaType?: string };
        if (typeof result.data?.quotaType === 'string') {
          err.quotaType = result.data.quotaType;
        }
        throw err;
      }

      return {
        audioBase64: result.data.audioBase64,
        mimeType:
          typeof result.data.mimeType === 'string' ? result.data.mimeType : 'audio/mpeg',
      };
    },
    []
  );

  const handleCancelVoiceQueue = useCallback(() => {
    voiceQueueCancelRef.current = true;
    setRetryCountdown(null);
  }, []);

  // Per-slide Khmer Neural Cast via the browser-direct voice gateway (character profiles, exact slide sync, resilient queue)
  const generateMultiCharacterVoiceForSlides = useCallback(
    async (targetSlides: SlideItem[]) => {
      const engine = audioEngineRef.current;
      if (!engine || targetSlides.length === 0) return;

      engine.ensureContext();
      stopPlayback();
      voiceQueueCancelRef.current = false;
      setVoiceError(null);
      setIsDailyQuotaError(false);
      setIsGeneratingStoryVoice(true);
      setVoiceQueueProgress({ current: 1, total: targetSlides.length });

      // Clear any previous full-track narration so each slide plays its own exact-synced character audio
      engine.clearStoryNarration();
      setStoryNarrationDuration(null);
      useDeviceVoiceRef.current = false;
      setUseDeviceVoice(false);

      let completedCount = 0;
      let failedCount = 0;

      try {
        for (let i = 0; i < targetSlides.length; i++) {
          if (voiceQueueCancelRef.current) break;

          const slide = targetSlides[i];
          setVoiceQueueProgress({ current: i + 1, total: targetSlides.length });

          const archetype = applyVoiceChoice(resolveSlideSpokenArchetype(slide, productionBible), settings.voiceChoice);
          const spokenText = slide.subtext?.trim()
            ? `${slide.text.trim()}។ ${slide.subtext.trim()}`
            : slide.text.trim();

          if (!spokenText) continue;

          try {
            const data = await requestKhmerVoiceWithRetry(
              {
                text: spokenText,
                characterArchetype: archetype,
              },
              3
            );

            if (voiceQueueCancelRef.current) break;

            const durationSec = await engine.setSlideVoiceBase64(slide.id, data.audioBase64);
            const exactDuration = Math.max(1.8, Number((durationSec + 0.35).toFixed(2)));

            setVoicedSlideIds((prev) => ({ ...prev, [slide.id]: durationSec }));
            setSlides((prev) =>
              prev.map((s) => (s.id === slide.id ? { ...s, duration: exactDuration } : s))
            );
            completedCount += 1;
          } catch (slideErr: unknown) {
            if (slideErr instanceof Error && slideErr.message === '__CANCELLED__') {
              throw slideErr;
            }
            failedCount += 1;
          }
        }

        const wasCancelled = voiceQueueCancelRef.current;
        setIsGeneratingStoryVoice(false);
        setVoiceQueueProgress(null);
        setRetryCountdown(null);

        if (!wasCancelled && failedCount > 0) {
          setVoiceError(
            completedCount > 0
              ? `បង្កើតសំឡេងបាន ${completedCount}/${targetSlides.length} ស្លាយ (មាន ${failedCount} ស្លាយរវល់បណ្តោះអាសន្ន — ចុចស្លាយនោះដើម្បីបង្កើតបន្ថែមបាន)។`
              : 'ម៉ាស៊ីនបង្កើតសំឡេងរវល់បណ្តោះអាសន្ន សូមព្យាយាមម្តងទៀត ឬបើកសំឡេង Khmer លើទូរស័ព្ទ។'
          );
        }

        if (!wasCancelled && completedCount > 0) {
          startPlayback(0);
        }
      } catch (err: unknown) {
        const isCancelled = err instanceof Error && err.message === '__CANCELLED__';
        if (!isCancelled) {
          const quotaType = (err as { quotaType?: string })?.quotaType;
          setIsDailyQuotaError(quotaType === 'daily');
          setVoiceError(
            err instanceof Error
              ? err.message
              : 'មានបញ្ហាក្នុងការបង្កើតសំឡេងតួអង្គខ្មែរ។'
          );
        }
        setIsGeneratingStoryVoice(false);
        setVoiceQueueProgress(null);
        setRetryCountdown(null);
      }
    },
    [productionBible, requestKhmerVoiceWithRetry, startPlayback, stopPlayback]
  );

  const handleGenerateFullStoryVoice = async () => {
    if (generatingSlideId || isGeneratingStoryVoice || slides.length === 0) return;
    await generateMultiCharacterVoiceForSlides(slides);
  };

  const handleImportSlides = async (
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
  ) => {
    stopPlayback();
    setAnalysisNotice(meta?.analysisNotice || null);
    voiceQueueCancelRef.current = true;
    audioEngineRef.current?.clearStoryNarration();
    character3DRef.current?.clearRigCache();
    // New story replaces the project: abandon every queued/in-flight free
    // image for the old project so the new story's first slide gets the
    // next slot and the counter reflects only the new queue.
    autoImageEpochRef.current += 1;
    cancelPendingSceneImages();
    autoImageSessionRef.current.clear();
    if (autoImageRetryTimerRef.current) {
      window.clearTimeout(autoImageRetryTimerRef.current);
      autoImageRetryTimerRef.current = null;
    }
    setAutoImageStatus(null);
    setAutoImageArmed(true);
    // A new imported story must never inherit the bundled hotel cast. Only reconcile
    // against a Production Bible explicitly returned for this story.
    const normalizedNewSlides = normalizeSlides(newSlides);
    const rawBible = meta?.productionBible
      ? normalizeProductionBible(meta.productionBible)
      : null;
    const targetBible = rawBible
      ? { ...rawBible, locations: dedupeLocations(rawBible.locations || [], normalizedNewSlides).locations }
      : null;
    const reconciledSlides = normalizeSlideSpeakers(
      reconcileSlidesWithCharacterReferences(normalizedNewSlides, targetBible),
      targetBible?.characters || []
    );
    setStoryNarrationDuration(null);
    setSlides(reconciledSlides);
    setVoicedSlideIds({});
    setCharacterPortraits({});
    setVisualQcMap({});
    setVisualQcError(null);
    setProductionBible(targetBible);
    setAssetVersion((v) => v + 1);
    currentTimeRef.current = 0;
    setCurrentTime(0);
    setMobilePanel('timeline');

    if (meta) {
      setSettings((prev) => ({
        ...prev,
        ...(meta.title ? { title: meta.title } : {}),
        ...(typeof meta.episode === 'string' ? { episode: meta.episode } : {}),
        ...(meta.storyGenre ? { storyGenre: meta.storyGenre } : {}),
        ...(meta.ambientMood ? { ambientMood: meta.ambientMood } : {}),
        ...(typeof meta.filmGrain === 'boolean' ? { filmGrain: meta.filmGrain } : {}),
        ...(typeof meta.show3DCharacters === 'boolean'
          ? { show3DCharacters: meta.show3DCharacters }
          : {}),
        // New story = 3D Animation by default (user: slide images are not
        // 3D animation); only an explicit toggle after the migration
        // update keeps the human-like image-slide mode.
        visualMode:
          visualModeChosenRef.current || prev.visualModeExplicit
            ? prev.visualMode || 'procedural3d'
            : 'procedural3d',
        visualModeChosenVersion: 2,
        visualModeExplicit: Boolean(visualModeChosenRef.current || prev.visualModeExplicit),
        show3DCharacters: true,
      }));
    }

    if (autoGenerateVoices && newSlides.length > 0) {
      void generateMultiCharacterVoiceForSlides(newSlides);
    }
  };

  // Capture an actual rendered 3D JPEG frame of any slide for live Multimodal Visual QC
  const captureSlideSnapshot = useCallback(
    (index: number, overrideSlide?: SlideItem): string | null => {
      const slide = overrideSlide || slides[index];
      if (!slide) return null;
      const offscreen = document.createElement('canvas');
      offscreen.width = 640;
      offscreen.height = 360;
      const ctx = offscreen.getContext('2d');
      if (!ctx) return null;

      const sampleElapsed = Math.min(1.6, Math.max(0.6, slide.duration * 0.45));
      renderVideoFrame({
        ctx,
        width: 640,
        height: 360,
        slide,
        prevSlide: null,
        slideIndex: index,
        slideElapsed: sampleElapsed,
        globalTime: sampleElapsed + index * 2.1,
        images: imagesRef.current,
        settings: { ...settings, aspectRatio: '16:9', show3DCharacters: true },
        character3D: character3DRef.current,
        isSpeaking: true,
        voiceEnergy: 0.45,
      });
      return offscreen.toDataURL('image/jpeg', 0.8);
    },
    [settings, slides]
  );

  // Automatic QC Single-Shot AI Regenerator (fixes any shot while preserving Character Bible & dialogue!)
  const handleRegenerateShot = useCallback(
    async (
      index: number,
      qcIssues: string[],
      customNote = ''
    ): Promise<SlideItem | null> => {
      const target = slides[index];
      if (!target || regeneratingSlideId) return null;
      setRegeneratingSlideId(target.id);
      // Regenerating a shot is a user action: arm image generation so
      // the re-directed slide gets its new image even on the demo seed.
      setAutoImageArmed(true);
      try {
        const activeBible =
          productionBible ||
          deriveProductionBibleFromSlides(slides, settings.title, settings.storyGenre);
        const data = (await regenerateShotAuto({
          slide: target as unknown as Record<string, unknown> & { text: string },
          slideIndex: index,
          totalSlides: slides.length,
          characters: activeBible.characters,
          locations: activeBible.locations,
          prevSceneId: slides[index - 1]?.sceneId || '',
          nextSceneId: slides[index + 1]?.sceneId || '',
          qcIssues,
          customNote,
          genre: settings.storyGenre,
        })) as {
          sceneId?: string;
          characterAction?: CharacterActionType;
          secondaryAction?: CharacterActionType;
          cameraShot?: CameraShotType;
          cameraMotion?: CameraMotionType;
          stageDirection?: StageDirection;
          production?: ShotProductionSheet;
          notice?: string;
        };
        if (data.notice) setAnalysisNotice(data.notice);
        const updatedSlide: SlideItem = {
          ...target,
          ...(data.sceneId && SCENE_ASSETS.some((sc) => sc.id === data.sceneId)
            ? { sceneId: data.sceneId }
            : {}),
          ...(data.characterAction ? { characterAction: data.characterAction } : {}),
          ...(data.secondaryAction ? { secondaryAction: data.secondaryAction } : {}),
          ...(data.cameraShot ? { cameraShot: data.cameraShot } : {}),
          ...(data.cameraMotion ? { cameraMotion: data.cameraMotion } : {}),
          ...(data.stageDirection ? { stageDirection: data.stageDirection } : {}),
          ...(data.production ? { production: data.production } : {}),
        };
        const normalizedUpdated = normalizeSlides([updatedSlide])[0] || updatedSlide;
        setSlides((prev) => prev.map((s, i) => (i === index ? normalizedUpdated : s)));
        setAssetVersion((v) => v + 1);
        setVisualQcError(null);
        return normalizedUpdated;
      } catch (err) {
        setVisualQcError(
          err instanceof Error
            ? err.message
            : 'មិនអាចបង្កើតឈុតនេះឡើងវិញបានទេ។ សូមសាកល្បងម្តងទៀត។'
        );
        return null;
      } finally {
        setRegeneratingSlideId(null);
      }
    },
    [productionBible, regeneratingSlideId, settings.storyGenre, settings.title, slides]
  );

  // Capture a slide frame for visual QC: Gemini vision with a saved key,
  // honest manual QC without one — never a fake PASS either way.
  const inspectShotVisually = useCallback(
    async (index: number, slideToInspect: SlideItem): Promise<VisualQcResult | null> => {
      const snapshotUrl = captureSlideSnapshot(index, slideToInspect);
      if (!snapshotUrl) return null;

      const boundPrimaryId =
        slideToInspect.characterId || slideToInspect.characterAppearance?.id || '';
      const boundSecondaryId =
        slideToInspect.secondaryCharacterId || slideToInspect.secondaryAppearance?.id || '';
      const boundTertiaryId =
        slideToInspect.tertiaryCharacterId || slideToInspect.tertiaryAppearance?.id || '';
      const characterIds = [boundPrimaryId, boundSecondaryId, boundTertiaryId].filter(Boolean);
      const visibleCharacters = [
        slideToInspect.characterName || slideToInspect.characterArchetype || '',
        slideToInspect.secondaryAppearance?.name ||
          (slideToInspect.secondaryArchetype && slideToInspect.secondaryArchetype !== 'none'
            ? slideToInspect.secondaryArchetype
            : ''),
        slideToInspect.tertiaryAppearance?.name ||
          (slideToInspect.tertiaryArchetype && slideToInspect.tertiaryArchetype !== 'none'
            ? slideToInspect.tertiaryArchetype
            : ''),
      ].filter(Boolean);

      const data = (await visualQcAuto({
        imageBase64: snapshotUrl,
        scriptText: slideToInspect.text,
        expectedLocation: slideToInspect.production?.location || slideToInspect.sceneId,
        expectedCharacter: slideToInspect.characterName || slideToInspect.characterArchetype || '',
        expectedAction: `${slideToInspect.characterAction || 'talk'} / posture=${
          slideToInspect.stageDirection?.primary?.posture || 'auto'
        }`,
        expectedProp:
          slideToInspect.stageDirection?.primary?.customProp?.name ||
          slideToInspect.stageDirection?.primary?.prop ||
          'auto',
        sceneNumber: index + 1,
        characterId: boundPrimaryId,
        characterIds,
        visibleCharacters,
        speakerRole: slideToInspect.speakerRole || 'character',
        speakerCharacterId: slideToInspect.speakerCharacterId || boundPrimaryId,
        useCharacterReference: characterIds.some((id) => id.startsWith('CHAR_0')),
      })) as {
        matchesScript?: boolean;
        visualScore?: number;
        identityPassed?: boolean;
        identityScore?: number;
        referenceChecked?: boolean;
        lipSyncCheck?: string;
        actorCheck?: string;
        observedScene?: string;
        mismatches?: string[];
        autoFixDirective?: string;
        error?: string;
      };
      const result: VisualQcResult = {
        slideId: slideToInspect.id,
        sceneNumber: index + 1,
        matchesScript: Boolean(data.matchesScript),
        visualScore: typeof data.visualScore === 'number' ? data.visualScore : 0,
        identityPassed: Boolean(data.identityPassed),
        identityScore: typeof data.identityScore === 'number' ? data.identityScore : 0,
        referenceChecked: Boolean(data.referenceChecked),
        lipSyncCheck: data.lipSyncCheck || '',
        actorCheck: data.actorCheck || '',
        observedScene: data.observedScene || '',
        mismatches: Array.isArray(data.mismatches) ? data.mismatches : [],
        autoFixDirective: data.autoFixDirective || '',
        snapshotUrl,
        checkedAt: new Date().toISOString(),
      };
      setVisualQcMap((prev) => ({ ...prev, [slideToInspect.id]: result }));
      return result;
    },
    [captureSlideSnapshot]
  );

  const handleVisualCheckSingleShot = useCallback(
    async (index: number, autoFix = false) => {
      const target = slides[index];
      if (!target || isRunningVisualQc) return;
      setVisualQcError(null);
      setIsRunningVisualQc(true);
      setVisualQcProgress({
        current: index + 1,
        total: slides.length,
        stage: `កំពុងពិនិត្យរូប 3D ឈុត #${index + 1}...`,
      });
      try {
        const verdict = await inspectShotVisually(index, target);
        if (verdict && autoFix && !verdict.matchesScript) {
          setVisualQcProgress({
            current: index + 1,
            total: slides.length,
            stage: `កំពុងជួសជុល 3D ឈុត #${index + 1} ស្វ័យប្រវត្តិ...`,
          });
          const fixedSlide = await handleRegenerateShot(
            index,
            verdict.mismatches,
            verdict.autoFixDirective
          );
          if (fixedSlide) {
            setVisualQcProgress({
              current: index + 1,
              total: slides.length,
              stage: `កំពុងពិនិត្យរូប 3D ឈុត #${index + 1} ម្តងទៀត...`,
            });
            await inspectShotVisually(index, fixedSlide);
          }
        }
      } catch (err: unknown) {
        setVisualQcError(
          err instanceof Error ? err.message : 'មានបញ្ហាក្នុងការត្រួតពិនិត្យរូបភាព 3D។'
        );
      } finally {
        setIsRunningVisualQc(false);
        setVisualQcProgress(null);
      }
    },
    [handleRegenerateShot, inspectShotVisually, isRunningVisualQc, slides]
  );

  const handleRunVisualQcAll = useCallback(
    async (autoFix: boolean) => {
      if (isRunningVisualQc || slides.length === 0) return;
      setVisualQcError(null);
      setIsRunningVisualQc(true);
      try {
        for (let i = 0; i < slides.length; i++) {
          const slide = slides[i];
          if (slide.isTitleCard) continue;
          setVisualQcProgress({
            current: i + 1,
            total: slides.length,
            stage: `កំពុងពិនិត្យរូប 3D ឈុត ${i + 1}/${slides.length}...`,
          });
          const verdict = await inspectShotVisually(i, slide);
          if (verdict && autoFix && !verdict.matchesScript) {
            setVisualQcProgress({
              current: i + 1,
              total: slides.length,
              stage: `កំពុងជួសជុលឈុត #${i + 1} មុនបន្តទៅឈុតបន្ទាប់...`,
            });
            const fixedSlide = await handleRegenerateShot(
              i,
              verdict.mismatches,
              verdict.autoFixDirective
            );
            if (fixedSlide) {
              setVisualQcProgress({
                current: i + 1,
                total: slides.length,
                stage: `ពិនិត្យបញ្ជាក់ឈុត #${i + 1} ក្រោយជួសជុល...`,
              });
              await inspectShotVisually(i, fixedSlide);
            }
          }
        }
      } catch (err: unknown) {
        setVisualQcError(
          err instanceof Error ? err.message : 'មានបញ្ហាក្នុងការត្រួតពិនិត្យរូបភាព 3D។'
        );
      } finally {
        setIsRunningVisualQc(false);
        setVisualQcProgress(null);
      }
    },
    [handleRegenerateShot, inspectShotVisually, isRunningVisualQc, slides]
  );

  const handleClearStoryNarration = () => {
    audioEngineRef.current?.clearStoryNarration();
    setStoryNarrationDuration(null);
  };

  const handleGenerateActiveSlideVoice = async () => {
    if (!activeSlide || generatingSlideId || isGeneratingStoryVoice) return;
    const engine = audioEngineRef.current;
    if (!engine) return;

    engine.ensureContext();
    voiceQueueCancelRef.current = false;
    setVoiceError(null);
    setIsDailyQuotaError(false);
    setGeneratingSlideId(activeSlide.id);
    try {
      const archetype = applyVoiceChoice(resolveSlideSpokenArchetype(activeSlide, productionBible), settings.voiceChoice);
      const spokenText = activeSlide.subtext?.trim()
        ? `${activeSlide.text.trim()}។ ${activeSlide.subtext.trim()}`
        : activeSlide.text.trim();

      const data = await requestKhmerVoiceWithRetry(
        {
          text: spokenText,
          characterArchetype: archetype,
        },
        1
      );

      const durationSec = await engine.setSlideVoiceBase64(activeSlide.id, data.audioBase64);
      setVoicedSlideIds((prev) => ({ ...prev, [activeSlide.id]: durationSec }));

      if (storyNarrationDuration !== null) {
        engine.clearStoryNarration();
        setStoryNarrationDuration(null);
      }

      const exactDuration = Math.max(1.8, Number((durationSec + 0.35).toFixed(2)));
      setSlides((prev) =>
        prev.map((s) =>
          s.id === activeSlide.id ? { ...s, duration: exactDuration } : s
        )
      );

      engine.playSlideVoice(activeSlide.id, 0);
    } catch (err: unknown) {
      const isCancelled = err instanceof Error && err.message === '__CANCELLED__';
      if (!isCancelled) {
        const quotaType = (err as { quotaType?: string })?.quotaType;
        setIsDailyQuotaError(quotaType === 'daily');
        setVoiceError(
          err instanceof Error
            ? err.message
            : 'មានបញ្ហាក្នុងការបង្កើតសំឡេងនិយាយខ្មែរ។'
        );
      }
    } finally {
      setGeneratingSlideId(null);
      setRetryCountdown(null);
    }
  };

  const handlePreviewActiveSlideVoice = () => {
    if (!activeSlide) return;
    audioEngineRef.current?.playSlideVoice(activeSlide.id, 0);
  };

  const handleClearActiveSlideVoice = () => {
    if (!activeSlide) return;
    audioEngineRef.current?.clearSlideVoice(activeSlide.id);
    setVoicedSlideIds((prev) => {
      const next = { ...prev };
      delete next[activeSlide.id];
      return next;
    });
  };

  const voicedCount = useMemo(
    () => slides.filter((s) => Boolean(voicedSlideIds[s.id])).length,
    [slides, voicedSlideIds]
  );

  const allSlidesVoiced = slides.length > 0 && voicedCount === slides.length;

  return (
    <div className="min-h-dvh lg:h-screen flex flex-col bg-[#070709] text-zinc-100 lg:overflow-hidden">
      {/* Strict 3-Zone Top Navigation Bar (Compact <= 52px on Android/Mobile) */}
      <header className="flex items-center justify-between gap-4 px-3.5 py-2 lg:px-6 lg:py-3.5 border-b border-white/[0.08] bg-[#0A0A0E] shrink-0">
        {/* Zone 1: Single-line Brand Wordmark */}
        <a
          href="#studio"
          onClick={(e) => {
            e.preventDefault();
            setCinemaMode(false);
          }}
          className="font-display text-sm sm:text-base lg:text-lg font-bold tracking-tight text-white whitespace-nowrap shrink min-w-0 truncate"
        >
          ស្ទូឌីយោវីដេអូខ្មែរ
        </a>
        <button
          type="button"
          onClick={() => setShowScriptModal(true)}
          aria-label="របៀបបង្កើតរូប៖ ចុចដើម្បីបញ្ចូល ឬកែ Gemini key ក្នុងផ្ទាំង Script"
          className={`inline-flex items-center gap-1 px-2 py-1 rounded-full border text-[10px] sm:text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
            hasGeminiKey
              ? 'bg-sky-500/15 border-sky-400/40 text-sky-300'
              : 'bg-emerald-500/15 border-emerald-400/40 text-emerald-300'
          }`}
        >
          {hasGeminiKey ? 'Gemini · រូបដូចមនុស្ស' : 'ឥតគិតថ្លៃ · មិនប្រើ key'}
        </button>

        {/* Zone 2: Concise single-line navigation links (Desktop) */}
        <nav
          aria-label="ម៉ឺនុយចម្បង"
          className="hidden lg:flex items-center gap-7 text-sm font-medium text-zinc-400"
        >
          <button
            type="button"
            onClick={() => setCinemaMode(false)}
            className={`transition-colors whitespace-nowrap shrink-0 cursor-pointer pb-0.5 ${
              !cinemaMode
                ? 'text-white border-b border-rose-500'
                : 'hover:text-zinc-100'
            }`}
          >
            ស្ទូឌីយោកាត់ត
          </button>
          <button
            type="button"
            onClick={() => setCinemaMode(true)}
            className={`transition-colors whitespace-nowrap shrink-0 cursor-pointer pb-0.5 ${
              cinemaMode
                ? 'text-white border-b border-rose-500'
                : 'hover:text-zinc-100'
            }`}
          >
            មើលពេញអេក្រង់
          </button>
          <button
            type="button"
            onClick={() => setShowScriptModal(true)}
            className="hover:text-zinc-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            សរសេរ Script
          </button>
          <button
            type="button"
            onClick={() => {
              stopPlayback();
              setProductionInitialTab('scenes');
              setHighlightCharacterId(null);
              setShowProductionModal(true);
            }}
            className="hover:text-zinc-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            ប្លង់ផលិតកម្ម & ពិនិត្យគុណភាព
          </button>
          <button
            type="button"
            onClick={handleResetStory}
            className="hover:text-zinc-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            កំណត់ឡើងវិញ
          </button>
        </nav>

        {/* Zone 3: Single Primary Action */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setShowProjectsModal(true)}
            aria-label="គម្រោងដែលបានរក្សាទុក"
            className="inline-flex items-center gap-1.5 px-2.5 min-h-[44px] lg:min-h-[38px] text-xs font-medium text-zinc-200 bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.1] rounded-lg whitespace-nowrap cursor-pointer"
          >
            <FolderOpen className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">គម្រោង</span>
          </button>
          <button
            type="button"
            onClick={handleOpenExport}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[38px] lg:min-h-0 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-500 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>នាំចេញវីដេអូ</span>
          </button>
        </div>
      </header>

      {analysisNotice && (
        <div className="flex items-start gap-2 px-3.5 py-2 bg-amber-500/10 border-b border-amber-400/30 text-amber-200 text-xs leading-relaxed shrink-0">
          <span className="flex-1">{analysisNotice}</span>
          <button
            type="button"
            onClick={() => setAnalysisNotice(null)}
            aria-label="បិទសារជូនដំណឹង"
            className="shrink-0 px-1.5 py-0.5 rounded border border-amber-400/40 text-amber-200 cursor-pointer"
          >
            បិទ
          </button>
        </div>
      )}

      {imageRetryNeeded && (
        <div className="flex flex-wrap items-center gap-2 px-3.5 py-2 bg-amber-500/10 border-b border-amber-400/30 text-amber-200 text-xs shrink-0">
          <span className="flex-1 min-w-[200px]">{imageRetryNeeded}</span>
          <button
            type="button"
            onClick={() => {
              try { localStorage.removeItem(STORAGE_IMAGE_FAILED_KEY); } catch { /* ignore */ }
              autoImageSessionRef.current.clear();
              setImageRetryNeeded(null);
              setAutoImageArmed(true);
              setAutoImageRetryTick((x) => x + 1);
            }}
            className="px-3 min-h-[40px] rounded-md bg-amber-500/25 border border-amber-400/50 font-semibold cursor-pointer"
          >
            សាកម្តងទៀត
          </button>
        </div>
      )}

      {/* Main Studio Workspace */}
      <main id="studio" className="flex-1 flex flex-col lg:flex-row min-h-0 pb-[64px] lg:pb-0">
        {/* Left/Center Video Preview Stage + Transport + Timeline */}
        <div className="flex-1 flex flex-col min-w-0 min-h-0">
          {/* Canvas Cinema Viewport */}
          <div className="flex-1 bg-[#050507] flex flex-col items-center justify-center p-2.5 sm:p-5 lg:p-6 min-h-[210px] sm:min-h-[280px] relative overflow-hidden">
            {/* Subtle Unboxed Metadata Header above Player */}
            <div className="w-full max-w-4xl flex items-center justify-between gap-3 mb-2 sm:mb-2.5 text-xs text-zinc-400">
              <div className="flex items-center gap-2 min-w-0 truncate">
                <span className="text-zinc-200 font-medium truncate">
                  {settings.title}
                </span>
                <span aria-hidden="true" className="hidden sm:inline">·</span>
                <span className="truncate hidden sm:inline">{settings.episode}</span>
              </div>
              <div className="flex items-center gap-2 shrink-0 text-zinc-400">
                {autoImageStatus && (
                  <span className="inline-flex items-center gap-1.5 text-amber-300">
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span className="truncate max-w-[46vw]">{autoImageStatus}</span>
                  </span>
                )}
                <span className="font-mono-tabular">
                  ស្លាយ {String(activeSlideIndex + 1).padStart(2, '0')}/{String(slides.length).padStart(2, '0')}
                </span>
                <span aria-hidden="true" className="hidden sm:inline">·</span>
                <span className="hidden sm:inline">
                  {ANIMATION_LABELS[activeSlide.textAnimation]}
                </span>
              </div>
            </div>

            {/* Main-character quick reference bar (current project cast) */}
            {mainCharacters.length > 0 && (
              <div className="w-full max-w-4xl flex flex-wrap items-center justify-between gap-x-2 gap-y-1 mb-2 px-3 py-1.5 rounded-lg bg-white/[0.03] border border-white/[0.08]">
                <div className="flex flex-wrap items-center gap-1.5 text-xs text-amber-300 font-medium min-w-0">
                  <span className="inline-block w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
                  <span>តួអង្គមេទាំង {khmerNumber(mainCharacters.length)}៖</span>
                  {productionBible?.characterCheckText && (
                    <span className="text-emerald-300 font-normal">{productionBible.characterCheckText}</span>
                  )}
                </div>
                <div className="flex items-center gap-2 overflow-x-auto py-0.5">
                  {mainCharacters.map((ch) => (
                    <button
                      key={ch.id}
                      type="button"
                      onClick={() => {
                        stopPlayback();
                        setProductionInitialTab('characters');
                        setHighlightCharacterId(ch.id);
                        setShowProductionModal(true);
                      }}
                      className="flex items-center gap-1.5 px-2 py-1 rounded bg-black/50 hover:bg-black/80 border border-white/[0.1] text-xs text-zinc-200 transition-colors cursor-pointer shrink-0"
                      title={`ចុចដើម្បីមើលប្រវត្តិរូប ${ch.name}`}
                    >
                      <span
                        aria-hidden="true"
                        className="w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold text-white shrink-0"
                        style={{
                          backgroundColor:
                            ('appearance' in ch && ch.appearance?.primaryColor) || '#B45309',
                        }}
                      >
                        {(ch.name || 'តួ').slice(0, 1)}
                      </span>
                      <span className="truncate">{ch.name}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Interactive Canvas Stage */}
            <div
              onClick={togglePlay}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter') togglePlay();
              }}
              aria-label={isPlaying ? 'ផ្អាកវីដេអូ' : 'ចាក់វីដេអូ'}
              className={`relative rounded-lg overflow-hidden border border-white/[0.1] bg-black shadow-2xl cursor-pointer group flex items-center justify-center ${
                settings.aspectRatio === '16:9'
                  ? cinemaMode
                    ? 'w-full max-w-6xl aspect-video'
                    : 'w-full max-w-[820px] aspect-video'
                  : cinemaMode
                  ? 'h-[62vh] sm:h-[66vh] aspect-[9/16]'
                  : 'h-[36vh] sm:h-[42vh] lg:h-[46vh] aspect-[9/16]'
              }`}
            >
              <canvas
                ref={canvasRef}
                className="w-full h-full object-contain block"
              />

              {/* Subtle center play affordance when paused */}
              {!isPlaying && (
                <div className="absolute inset-0 flex items-center justify-center bg-black/15 opacity-0 group-hover:opacity-100 transition-opacity duration-200 pointer-events-none">
                  <div className="w-14 h-14 rounded-full bg-black/75 border border-white/20 flex items-center justify-center text-white">
                    <Play className="w-6 h-6 ml-0.5" />
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Playback & Scrubbing Transport Bar */}
          <div className="px-3 sm:px-6 py-2.5 sm:py-3 bg-[#0C0C10] border-t border-white/[0.08] space-y-2 shrink-0">
            {/* Timeline Scrubber */}
            <div className="flex items-center gap-2.5 sm:gap-3">
              <span className="font-mono-tabular text-xs text-zinc-300 w-12 shrink-0">
                {formatTimecode(currentTime)}
              </span>

              <input
                type="range"
                aria-label="រំកិលពេលវេលាវីដេអូ"
                min={0}
                max={totalDuration}
                step={0.05}
                value={Math.min(currentTime, totalDuration)}
                onChange={(e) => {
                  const val = parseFloat(e.target.value);
                  currentTimeRef.current = val;
                  playbackAnchorOffsetRef.current = val;
                  playbackAnchorWallMsRef.current = performance.now();
                  setCurrentTime(val);
                  if (isPlayingRef.current) {
                    if (audioEngineRef.current?.hasStoryNarration()) {
                      audioEngineRef.current?.startStoryNarration(val);
                    } else {
                      audioEngineRef.current?.stopSlideVoice();
                      lastTriggeredSlideRef.current = -1;
                    }
                    audioEngineRef.current?.startCustomAudio(val);
                  }
                }}
                className="flex-1 h-2 cursor-pointer"
              />

              <span className="font-mono-tabular text-xs text-zinc-500 w-12 text-right shrink-0">
                {formatTimecode(totalDuration)}
              </span>
            </div>

            {voiceError && (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 px-3 py-2.5 text-xs text-rose-200 bg-rose-500/10 border border-rose-500/25 rounded-lg">
                <span className="leading-relaxed">{voiceError}</span>
                <div className="flex items-center gap-2 shrink-0">
                  {isDailyQuotaError && (
                    <button
                      type="button"
                      onClick={() => {
                        useDeviceVoiceRef.current = true;
                        setUseDeviceVoice(true);
                        setVoiceError(null);
                        setIsDailyQuotaError(false);
                        startPlayback(0);
                      }}
                      className="px-3 min-h-[36px] text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded-md transition-colors whitespace-nowrap cursor-pointer"
                    >
                      បើកសំឡេង Khmer លើទូរស័ព្ទឥឡូវនេះ
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setVoiceError(null);
                      setIsDailyQuotaError(false);
                    }}
                    className="text-rose-300 hover:text-white min-h-[36px] px-2 shrink-0 cursor-pointer"
                  >
                    បិទ
                  </button>
                </div>
              </div>
            )}

            {/* Playback Buttons & Format Controls (44px+ Android Touch Targets) */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={togglePlay}
                  className="inline-flex items-center justify-center gap-2 px-4 min-h-[44px] sm:min-h-[36px] text-xs font-semibold text-white bg-rose-600 hover:bg-rose-500 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {isPlaying ? (
                    <>
                      <Pause className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                      <span>ផ្អាក</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-4 h-4 sm:w-3.5 sm:h-3.5" />
                      <span>ចាក់វីដេអូ</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => jumpToSlide(activeSlideIndex - 1)}
                  disabled={activeSlideIndex <= 0}
                  aria-label="ស្លាយមុន"
                  className="min-h-[44px] min-w-[44px] sm:min-h-[36px] sm:min-w-[36px] inline-flex items-center justify-center text-zinc-300 hover:text-white hover:bg-white/[0.08] disabled:opacity-30 rounded-lg transition-colors cursor-pointer"
                >
                  <SkipBack className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={() => jumpToSlide(activeSlideIndex + 1)}
                  disabled={activeSlideIndex >= slides.length - 1}
                  aria-label="ស្លាយបន្ទាប់"
                  className="min-h-[44px] min-w-[44px] sm:min-h-[36px] sm:min-w-[36px] inline-flex items-center justify-center text-zinc-300 hover:text-white hover:bg-white/[0.08] disabled:opacity-30 rounded-lg transition-colors cursor-pointer"
                >
                  <SkipForward className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={() => startPlayback(0)}
                  aria-label="ចាក់ពីដើមឡើងវិញ"
                  title="ចាក់ពីដើមឡើងវិញ"
                  className="min-h-[44px] min-w-[44px] sm:min-h-[36px] sm:min-w-[36px] inline-flex items-center justify-center text-zinc-300 hover:text-white hover:bg-white/[0.08] rounded-lg transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>

                <div className="h-5 w-px bg-white/[0.1] mx-1 hidden sm:block" />

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleGenerateFullStoryVoice}
                    disabled={isGeneratingStoryVoice || Boolean(generatingSlideId)}
                    className="inline-flex items-center gap-1.5 px-3 min-h-[44px] sm:min-h-[36px] text-xs font-medium text-zinc-100 bg-white/[0.08] hover:bg-white/[0.14] disabled:opacity-75 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {isGeneratingStoryVoice ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-rose-400" />
                        <span className="font-mono-tabular">
                          {`សំឡេង ${voiceQueueProgress?.current ?? 1}/${voiceQueueProgress?.total ?? slides.length}...`}
                        </span>
                      </>
                    ) : allSlidesVoiced ? (
                      <>
                        <Mic className="w-3.5 h-3.5 text-emerald-400" />
                        <span className="font-mono-tabular">
                          មានសំឡេងគ្រប់ ({voicedCount}/{slides.length})
                        </span>
                      </>
                    ) : voicedCount > 0 ? (
                      <>
                        <Mic className="w-3.5 h-3.5 text-amber-400" />
                        <span className="font-mono-tabular">
                          សំឡេង ({voicedCount}/{slides.length})
                        </span>
                      </>
                    ) : (
                      <>
                        <Mic className="w-3.5 h-3.5 text-rose-400" />
                        <span>បង្កើតសំឡេងខ្មែរ</span>
                      </>
                    )}
                  </button>

                  {isGeneratingStoryVoice && (
                    <button
                      type="button"
                      onClick={handleCancelVoiceQueue}
                      aria-label="បញ្ឈប់ការបង្កើតសំឡេង"
                      className="inline-flex items-center gap-1 px-2.5 min-h-[44px] sm:min-h-[36px] text-xs font-medium text-rose-300 bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Square className="w-3 h-3 fill-current" />
                      <span>បញ្ឈប់</span>
                    </button>
                  )}

                  {!storyNarrationDuration && !allSlidesVoiced && (
                    <button
                      type="button"
                      onClick={() => {
                        const next = !useDeviceVoice;
                        useDeviceVoiceRef.current = next;
                        setUseDeviceVoice(next);
                        if (!next) {
                          audioEngineRef.current?.stopDeviceKhmer();
                        } else if (activeSlide) {
                          const spoken = activeSlide.subtext?.trim()
                            ? `${activeSlide.text.trim()}។ ${activeSlide.subtext.trim()}`
                            : activeSlide.text.trim();
                          audioEngineRef.current?.speakDeviceKhmerSlide(
                            spoken,
                            activeSlide.characterArchetype || 'narrator'
                          );
                        }
                      }}
                      className={`inline-flex items-center gap-1.5 px-3 min-h-[44px] sm:min-h-[36px] text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        useDeviceVoice
                          ? 'text-emerald-200 bg-emerald-600/20 border-emerald-500/50'
                          : 'text-zinc-300 bg-white/[0.04] hover:bg-white/[0.1] border-white/[0.1]'
                      }`}
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                      <span>
                        {useDeviceVoice ? 'សំឡេងទូរស័ព្ទ៖ បើក' : 'សំឡេង Khmer ទូរស័ព្ទ'}
                      </span>
                    </button>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                {/* Subtitle on/off */}
                <button
                  type="button"
                  onClick={() => handleUpdateSettings({ showSubtitles: settings.showSubtitles === false })}
                  aria-label={settings.showSubtitles === false ? 'បើកអក្សររត់' : 'បិទអក្សររត់'}
                  className={`inline-flex items-center gap-1.5 px-2.5 min-h-[44px] sm:min-h-[36px] text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${settings.showSubtitles === false ? 'bg-white/[0.04] border-white/[0.1] text-zinc-400' : 'bg-rose-600/20 border-rose-500/50 text-rose-200'}`}
                >
                  <Captions className="w-3.5 h-3.5" />
                  <span>អក្សររត់{settings.showSubtitles === false ? '៖ បិទ' : '៖ បើក'}</span>
                </button>

                {/* Visual mode: DEFAULT 3D Animation (actors move) vs image slide */}
                <button
                  type="button"
                  onClick={() => {
                    visualModeChosenRef.current = true;
                    handleUpdateSettings({
                      visualMode:
                        (settings.visualMode || 'procedural3d') === 'procedural3d'
                          ? 'ai3d'
                          : 'procedural3d',
                      // Explicit post-migration choice: persists on reload
                      // and project reopen (legacy saves migrate instead).
                      visualModeChosenVersion: 2,
                      visualModeExplicit: true,
                      show3DCharacters: true,
                    });
                  }}
                  aria-label="ប្តូររវាង 3D Animation តួធ្វើចលនា និងរូបដូចមនុស្ស (slide)"
                  title="3D Animation = តួអង្គធ្វើចលនាពិត · រូបដូចមនុស្ស = រូបភាព slide + ចលនាកាមេរ៉ា"
                  className={`inline-flex items-center gap-1.5 px-2.5 min-h-[38px] sm:min-h-[34px] text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    (settings.visualMode || 'procedural3d') === 'procedural3d'
                      ? 'bg-emerald-600/25 border-emerald-500/60 text-emerald-100'
                      : 'bg-rose-600/20 border-rose-500/50 text-rose-200'
                  }`}
                >
                  <Box className="w-3.5 h-3.5" />
                  <span>
                    {(settings.visualMode || 'procedural3d') === 'procedural3d'
                      ? '3D Animation · តួធ្វើចលនា'
                      : hasGeminiKey
                        ? 'រូបដូចមនុស្ស (slide)'
                        : 'រូប AI ឥតគិតថ្លៃ (slide)'}
                  </span>
                </button>

                {/* Aspect Ratio Segmented Control */}
                <div className="flex items-center p-0.5 bg-white/[0.05] rounded-lg border border-white/[0.08]">
                  <button
                    type="button"
                    onClick={() => handleUpdateSettings({ aspectRatio: '16:9' })}
                    className={`inline-flex items-center gap-1.5 px-2.5 min-h-[38px] sm:min-h-[32px] text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                      settings.aspectRatio === '16:9'
                        ? 'bg-white/[0.14] text-white'
                        : 'text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    <Monitor className="w-3.5 h-3.5" />
                    <span>16:9</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleUpdateSettings({ aspectRatio: '9:16' })}
                    className={`inline-flex items-center gap-1.5 px-2.5 min-h-[38px] sm:min-h-[32px] text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                      settings.aspectRatio === '9:16'
                        ? 'bg-white/[0.14] text-white'
                        : 'text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    <Smartphone className="w-3.5 h-3.5" />
                    <span>9:16</span>
                  </button>
                </div>

                {/* Mute Toggle */}
                <button
                  type="button"
                  onClick={() => handleUpdateSettings({ muted: !settings.muted })}
                  aria-label={settings.muted ? 'បើកសំឡេង' : 'បិទសំឡេង'}
                  className="min-h-[44px] min-w-[44px] sm:min-h-[36px] sm:min-w-[36px] inline-flex items-center justify-center text-zinc-300 hover:text-white hover:bg-white/[0.08] rounded-lg transition-colors cursor-pointer"
                >
                  {settings.muted ? (
                    <VolumeX className="w-4 h-4 text-rose-400" />
                  ) : (
                    <Volume2 className="w-4 h-4" />
                  )}
                </button>

                {/* Cinema Fullscreen Toggle */}
                <button
                  type="button"
                  onClick={() => setCinemaMode((v) => !v)}
                  aria-label={cinemaMode ? 'ត្រឡប់ទៅផ្ទាំងកាត់ត' : 'មើលពេញអេក្រង់'}
                  className="min-h-[44px] min-w-[44px] sm:min-h-[36px] sm:min-w-[36px] inline-flex items-center justify-center text-zinc-300 hover:text-white hover:bg-white/[0.08] rounded-lg transition-colors cursor-pointer"
                >
                  {cinemaMode ? (
                    <Minimize2 className="w-4 h-4" />
                  ) : (
                    <Maximize2 className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>
          </div>

          {/* Bottom Storyboard Timeline (Hidden in Cinema Mode; toggled on Mobile) */}
          {!cinemaMode && (
            <div className={mobilePanel === 'timeline' ? 'block' : 'hidden lg:block'}>
              <SlideTimeline
                slides={slides}
                activeSlideIndex={activeSlideIndex}
                voicedSlideIds={voicedSlideIds}
                onSelectSlide={(idx) => jumpToSlide(idx, false)}
                onAddSlide={handleAddSlide}
                onSplitSlide={handleSplitSlide}
                onDuplicateSlide={handleDuplicateSlide}
                onDeleteSlide={handleDeleteSlide}
                onMoveSlide={handleMoveSlide}
              />
            </div>
          )}
        </div>

        {/* Right Slide Inspector Panel (Hidden in Cinema Mode; toggled on Mobile) */}
        {!cinemaMode && activeSlide && (
          <div
            className={
              mobilePanel === 'inspector'
                ? 'block lg:h-full lg:shrink-0'
                : 'hidden lg:block lg:h-full lg:shrink-0'
            }
          >
            <SlideInspector
              slide={activeSlide}
              slideIndex={activeSlideIndex}
              totalSlides={slides.length}
              settings={settings}
              customAudioName={customAudioName}
              slideVoiceDuration={voicedSlideIds[activeSlide.id] ?? null}
              storyNarrationDuration={storyNarrationDuration}
              voicedCount={voicedCount}
              voiceQueueProgress={voiceQueueProgress}
              isGeneratingSlideVoice={generatingSlideId === activeSlide.id}
              isGeneratingStoryVoice={isGeneratingStoryVoice}
              retryCountdown={retryCountdown}
              voiceError={voiceError}
              onUpdateSlide={handleUpdateSlide}
              onUpdateSettings={handleUpdateSettings}
              onReplaySlide={() => jumpToSlide(activeSlideIndex, true)}
              onPreviewSfx={handlePreviewSfx}
              onGenerateSlideVoice={handleGenerateActiveSlideVoice}
              onGenerateFullStoryVoice={handleGenerateFullStoryVoice}
              onCancelVoiceQueue={handleCancelVoiceQueue}
              onClearStoryNarration={handleClearStoryNarration}
              onPreviewSlideVoice={handlePreviewActiveSlideVoice}
              onClearSlideVoice={handleClearActiveSlideVoice}
              onUploadCustomAudio={handleUploadCustomAudio}
              onRemoveCustomAudio={handleRemoveCustomAudio}
              characters={productionBible?.characters || []}
              onRegenerateSlideImage={() => void handleRegenerateSlideImage(activeSlideIndex)}
              isRegeneratingImage={regeneratingImageSlideId === activeSlide.id}
              imageProviderLabel={activeSlide.imageProvider === 'gemini' ? 'Gemini' : activeSlide.imageProvider === 'pollinations' ? 'ឥតគិតថ្លៃ' : undefined}
              voiceChoice={settings.voiceChoice || 'auto'}
              onVoiceChoiceChange={(v) => handleUpdateSettings({ voiceChoice: v as ProjectSettings['voiceChoice'] })}
            />
          </div>
        )}
      </main>

      {/* Fixed Android / Mobile Bottom Tab Bar (Thumb-Zone Navigation, <= 58px height) */}
      <nav
        aria-label="ម៉ឺនុយទូរស័ព្ទ"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#0A0A0E]/95 backdrop-blur-md border-t border-white/[0.08] pb-safe"
      >
        <div className="grid grid-cols-4 h-[58px]">
          <button
            type="button"
            onClick={() => {
              setCinemaMode(false);
              setMobilePanel('timeline');
            }}
            className={`flex flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors cursor-pointer ${
              !cinemaMode && mobilePanel === 'timeline'
                ? 'text-rose-400'
                : 'text-zinc-400 active:text-zinc-100'
            }`}
          >
            <Film className="w-5 h-5" />
            <span>ស្លាយ</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setCinemaMode(false);
              setMobilePanel('inspector');
            }}
            className={`flex flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors cursor-pointer ${
              !cinemaMode && mobilePanel === 'inspector'
                ? 'text-rose-400'
                : 'text-zinc-400 active:text-zinc-100'
            }`}
          >
            <Sliders className="w-5 h-5" />
            <span>កែឈុត</span>
          </button>

          <button
            type="button"
            onClick={() => setShowScriptModal(true)}
            className="flex flex-col items-center justify-center gap-1 text-[11px] font-medium text-zinc-400 active:text-zinc-100 transition-colors cursor-pointer"
          >
            <FileText className="w-5 h-5 text-rose-400/90" />
            <span>Script</span>
          </button>

          <button
            type="button"
            onClick={handleOpenExport}
            className="flex flex-col items-center justify-center gap-1 text-[11px] font-medium text-zinc-400 active:text-zinc-100 transition-colors cursor-pointer"
          >
            <Download className="w-5 h-5" />
            <span>នាំចេញ</span>
          </button>
        </div>
      </nav>

      {showProjectsModal && (
        <div role="dialog" aria-modal="true" aria-label="គម្រោងដែលបានរក្សាទុក" className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 p-0 sm:p-4">
          <div className="w-full max-w-lg max-h-[88dvh] flex flex-col bg-[#111116] border border-white/[0.1] rounded-t-2xl sm:rounded-xl overflow-hidden">
            <div className="flex items-center justify-between px-4 py-3.5 border-b border-white/[0.08]">
              <h2 className="text-sm font-semibold text-white">គម្រោងរបស់ខ្ញុំ</h2>
              <button type="button" onClick={() => setShowProjectsModal(false)} aria-label="បិទ" className="min-h-[40px] min-w-[40px] text-zinc-300 cursor-pointer">✕</button>
            </div>
            <div className="px-4 py-3 space-y-3 overflow-y-auto">
              <p className="text-xs text-zinc-400 leading-relaxed">គម្រោងបច្ចុប្បន្នត្រូវបានរក្សាទុកស្វ័យប្រវត្តិក្នុង Browser នេះ។ ចុច «រក្សាទុកគម្រោងនេះ» ដើម្បីទុកច្បាប់ចម្លងមានឈ្មោះ។</p>
              <button type="button" onClick={handleSaveProject} className="w-full min-h-[44px] rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold cursor-pointer">រក្សាទុកគម្រោងនេះ</button>
              {savedProjects.length === 0 ? (
                <p className="text-xs text-zinc-500 py-4 text-center">មិនទាន់មានគម្រោងដែលបានរក្សាទុកទេ។</p>
              ) : savedProjects.map((proj) => (
                <div key={proj.name} className="flex items-center gap-2 rounded-lg border border-white/[0.08] bg-white/[0.03] px-3 py-2.5">
                  <div className="flex-1 min-w-0">
                    <div className="text-xs font-semibold text-zinc-100 truncate">{proj.name}</div>
                    <div className="text-[11px] text-zinc-500">{proj.slideCount} ស្លាយ · {new Date(proj.savedAt).toLocaleString('km-KH')}</div>
                  </div>
                  <button type="button" onClick={() => handleOpenProject(proj)} className="px-3 min-h-[40px] rounded-md bg-white/[0.08] hover:bg-white/[0.14] text-xs font-medium cursor-pointer">បើក</button>
                  <button type="button" onClick={() => handleDeleteProject(proj)} className="px-3 min-h-[40px] rounded-md bg-rose-500/15 text-rose-300 text-xs font-medium cursor-pointer">លុប</button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Modals */}
      {audioEngineRef.current && (
        <ErrorBoundary label="នាំចេញវីដេអូ" onClose={() => setShowExportModal(false)} resetKey={showExportModal}>
        <ExportVideoModal
          isOpen={showExportModal}
          onClose={() => setShowExportModal(false)}
          slides={slides}
          settings={settings}
          images={imagesRef.current}
          audioEngine={audioEngineRef.current}
          character3D={character3DRef.current}
        />
        </ErrorBoundary>
      )}

      <ErrorBoundary label="សរសេរ Script" onClose={() => setShowScriptModal(false)} resetKey={showScriptModal}>
      <ScriptImportModal
        isOpen={showScriptModal}
        onClose={() => setShowScriptModal(false)}
        currentSlides={slides}
        currentGenre={settings.storyGenre}
        onImportSlides={handleImportSlides}
      />
      </ErrorBoundary>

      <ErrorBoundary label="ប្លង់ផលិតកម្ម" onClose={() => setShowProductionModal(false)} resetKey={showProductionModal}>
      <ProductionStudioModal
        isOpen={showProductionModal}
        onClose={() => setShowProductionModal(false)}
        title={settings.title}
        genre={settings.storyGenre}
        slides={slides}
        productionBible={productionBible}
        characterPortraits={characterPortraits}
        voicedSlideIds={voicedSlideIds}
        storyNarrationDuration={storyNarrationDuration}
        regeneratingSlideId={regeneratingSlideId}
        visualQcMap={visualQcMap}
        isRunningVisualQc={isRunningVisualQc}
        visualQcProgress={visualQcProgress}
        visualQcError={visualQcError}
        onJumpToSlide={(idx) => jumpToSlide(idx, false)}
        onRegenerateShot={async (idx, issues, customNote) => {
          await handleRegenerateShot(idx, issues, customNote);
        }}
        onVisualCheckSingleShot={handleVisualCheckSingleShot}
        onRunVisualQcAll={handleRunVisualQcAll}
        onGenerateAllVoices={handleGenerateFullStoryVoice}
        onApplyCharacterReferences={handleApplyCharacterReferences}
        initialTab={productionInitialTab}
        highlightCharacterId={highlightCharacterId}
        onUpdateBible={handleUpdateBible}
      />
      </ErrorBoundary>
    </div>
  );
}
