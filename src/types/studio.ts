export type TextAnimationType =
  | 'fade-up'
  | 'typewriter'
  | 'zoom-cinematic'
  | 'glitch-horror'
  | 'slide-left'
  | 'blur-reveal'
  | 'blood-drop';

export type CameraMotionType =
  | 'zoom-in'
  | 'zoom-out'
  | 'pan-left'
  | 'pan-right'
  | 'drift'
  | 'horror-shake'
  | 'static';

export type TransitionType =
  | 'crossfade'
  | 'dip-black'
  | 'glitch-flash'
  | 'slide-push';

export type ColorGradeType =
  | 'natural'
  | 'golden-sun'
  | 'ocean-calm'
  | 'clean-studio'
  | 'cold-moon'
  | 'warm-hotel'
  | 'blood-crimson'
  | 'fog-dawn'
  | 'pitch-black';

export type SfxType =
  | 'none'
  | 'chime'
  | 'whoosh'
  | 'pop'
  | 'knock'
  | 'phone'
  | 'creak'
  | 'sting'
  | 'heartbeat'
  | 'blackout'
  | 'whisper';

export type StoryGenre =
  | 'auto'
  | 'general'
  | 'khmer-folktale'
  | 'education'
  | 'motivation'
  | 'romance'
  | 'fantasy'
  | 'comedy'
  | 'action'
  | 'horror';

export type AmbientMood =
  | 'warm-calm'
  | 'clean-focus'
  | 'horror-drone'
  | 'none';

export type TextPosition = 'top' | 'center' | 'bottom';

export type AspectRatioMode = '16:9' | '9:16';

// 'ai3d' = per-scene AI-generated stills (Gemini human-like with a saved key,
// otherwise free Pixar-style cartoon) with action-matched camera motion;
// 'procedural3d' = built-in Three.js doll world.
export type VisualMode = 'ai3d' | 'procedural3d';

export type VoiceName = 'Charon' | 'Kore' | 'Fenrir' | 'Puck' | 'Zephyr';

export type CharacterArchetype =
  | 'narrator'
  | 'male_young'
  | 'male_old'
  | 'female_young'
  | 'female_old'
  | 'child'
  | 'king'
  | 'queen'
  | 'monster_giant'
  | 'ghost_female';

export type CostumeStyle =
  | 'modern'
  | 'khmer-traditional'
  | 'royal-khmer'
  | 'school'
  | 'hero-adventure'
  | 'fantasy-mage'
  | 'horror-ghost'
  | 'hotel-owner'
  | 'hotel-boy'
  | 'hotel-maid';

export interface CharacterAppearance {
  id: string;
  name: string;
  archetype: CharacterArchetype;
  costume: CostumeStyle;
  primaryColor: string; // Hex e.g. '#0f766e'
  accentColor: string; // Hex e.g. '#f59e0b'
  hairColor?: string; // Hex e.g. '#1a1412'
}

export type CharacterActionType =
  | 'talk'
  | 'explain'
  | 'teach'
  | 'study'
  | 'work'
  | 'drink'
  | 'eat'
  | 'cook'
  | 'sleep'
  | 'wake-up'
  | 'sweep'
  | 'farm'
  | 'play'
  | 'cry'
  | 'pray'
  | 'carry'
  | 'sit-talk'
  | 'walk'
  | 'run'
  | 'sampeah'
  | 'knock'
  | 'fight'
  | 'cast-magic'
  | 'romance'
  | 'laugh'
  | 'think'
  | 'happy'
  | 'wave'
  | 'sad'
  | 'surprised'
  | 'angry'
  | 'scared'
  | 'none';

export type CameraShotType =
  | 'medium'
  | 'closeup'
  | 'two-shot'
  | 'over-shoulder'
  | 'walk-in'
  | 'wide-stage';

export interface SceneAsset {
  id: string;
  labelKm: string;
  src: string;
  category?: 'general' | 'folktale' | 'horror';
  previewGradient?: string;
}

export type ActorPosture =
  | 'auto'
  | 'stand'
  | 'sit'
  | 'lie-bed'
  | 'lie-ground'
  | 'kneel'
  | 'crouch'
  | 'jump'
  | 'float';

export type ActorMovement =
  | 'auto'
  | 'still'
  | 'walk-in'
  | 'walk-across'
  | 'run-across'
  | 'approach-partner'
  | 'step-back'
  | 'fall-down'
  | 'pace'
  | 'dance'
  | 'tremble';

export type ArmGestureType =
  | 'auto'
  | 'natural'
  | 'point-at-partner'
  | 'cross-arms'
  | 'hands-on-hips'
  | 'reach-out'
  | 'hug'
  | 'give-item'
  | 'cover-face'
  | 'head-hold'
  | 'cheer'
  | 'push-away'
  | 'wave'
  | 'stretch-up'
  | 'sampeah'
  | 'swing-tool';

export type HeadGestureType =
  | 'auto'
  | 'look-camera'
  | 'look-partner'
  | 'nod'
  | 'shake-no'
  | 'look-down'
  | 'look-up'
  | 'tilt-curious'
  | 'sleep-rest';

export type EmotionType =
  | 'auto'
  | 'neutral'
  | 'happy'
  | 'laugh'
  | 'sad'
  | 'cry'
  | 'angry'
  | 'scared'
  | 'surprised'
  | 'love'
  | 'sleepy'
  | 'tired'
  | 'proud'
  | 'pain';

export type DynamicPropType =
  | 'auto'
  | 'none'
  | 'blanket-bed'
  | 'phone'
  | 'rice-bowl'
  | 'cooking-ladle'
  | 'cooking-pot'
  | 'kettle'
  | 'broom'
  | 'hoe'
  | 'basket'
  | 'sword'
  | 'magic-staff'
  | 'book'
  | 'coffee-cup'
  | 'pointer-stick'
  | 'flower-bouquet'
  | 'gift-box'
  | 'money-bag'
  | 'water-bucket'
  | 'umbrella'
  | 'lantern'
  | 'medicine-bottle'
  | 'letter'
  | 'guitar'
  | 'fishing-rod'
  | 'trophy'
  | 'axe'
  | 'flashlight'
  | 'ball';

export type CartoonVfxType =
  | 'auto'
  | 'none'
  | 'zzz'
  | 'tears'
  | 'hearts'
  | 'anger-mark'
  | 'sweat-drop'
  | 'sparkles'
  | 'question-mark'
  | 'exclamation'
  | 'music-notes'
  | 'magic-aura'
  | 'fire-sparks';

export type TimeOfDayType = 'auto' | 'morning' | 'noon' | 'sunset' | 'night';

export type WeatherFxType =
  | 'auto'
  | 'clear'
  | 'rain'
  | 'petals'
  | 'fireflies'
  | 'snow'
  | 'mist';

export type StageInteractionType =
  | 'none'
  | 'face-each-other'
  | 'side-by-side'
  | 'hug'
  | 'chase'
  | 'confront'
  | 'comfort-fallen'
  | 'wake-sleeper'
  | 'give-receive'
  | 'battle-clash'
  | 'hold-hands-run'
  | 'mirror-haunt';

/**
 * Parametric skeletal keyframe pose in radians so the Universal 3D Acting Engine
 * can perform ANY brand-new human activity authored dynamically from the script.
 */
export interface CustomPoseFrame {
  spinePitch?: number; // -0.5 (lean back) to +0.75 (lean forward)
  spineYaw?: number; // -0.6 to +0.6
  spineRoll?: number; // -0.4 to +0.4
  headPitch?: number; // -0.4 (look up) to +0.5 (look down)
  headYaw?: number; // -0.7 to +0.7
  leftShoulderX?: number; // -2.5 (raised high) to +0.6 (back)
  leftShoulderZ?: number; // -0.5 (across chest) to +1.2 (out left)
  leftElbowX?: number; // -2.1 (bent tight) to 0 (straight)
  rightShoulderX?: number; // -2.5 (raised high) to +0.6 (back)
  rightShoulderZ?: number; // -1.2 (out right) to +0.5 (across chest)
  rightElbowX?: number; // -2.1 (bent tight) to 0 (straight)
  hipOffsetY?: number; // -0.35 (crouch) to +0.25 (hop)
}

export interface CustomMotionTrack {
  label?: string;
  cycleSpeed?: number; // Hz-like angular speed (1.2 to 6.5)
  poseA: CustomPoseFrame;
  poseB: CustomPoseFrame;
}

export interface CustomPropPart {
  shape: 'box' | 'cylinder' | 'sphere' | 'cone' | 'torus';
  pos: [number, number, number];
  scale: [number, number, number];
  rot?: [number, number, number];
  color: string; // Hex e.g. '#94a3b8'
  metalness?: number;
  roughness?: number;
  emissive?: string;
}

export interface CustomPropBlueprint {
  name: string;
  attachTo: 'right-hand' | 'left-hand' | 'both-hands';
  hasSteam?: boolean;
  parts: CustomPropPart[];
}

export interface VisualQcResult {
  slideId: string;
  sceneNumber: number;
  matchesScript: boolean;
  visualScore: number; // 0-100
  identityPassed: boolean;
  identityScore: number; // 0-100
  referenceChecked: boolean;
  lipSyncCheck?: string;
  actorCheck?: string;
  observedScene: string;
  mismatches: string[];
  autoFixDirective: string;
  snapshotUrl: string;
  checkedAt: string;
}

export interface ActorChoreography {
  posture?: ActorPosture;
  movement?: ActorMovement;
  armGesture?: ArmGestureType;
  headGesture?: HeadGestureType;
  emotion?: EmotionType;
  prop?: DynamicPropType;
  vfx?: CartoonVfxType;
  customMotion?: CustomMotionTrack;
  customProp?: CustomPropBlueprint;
}

export interface StageDirection {
  primary?: ActorChoreography;
  secondary?: ActorChoreography;
  tertiary?: ActorChoreography;
  timeOfDay?: TimeOfDayType;
  weather?: WeatherFxType;
  interaction?: StageInteractionType;
}

export interface CharacterProfile {
  id: string;
  name: string;
  archetype: CharacterArchetype;
  age: string;
  gender: string;
  faceDescription: string;
  hairstyle: string;
  clothing: string;
  bodyProportions: string;
  skinTone: string;
  personality: string;
  referencePrompt: string;
  appearance: CharacterAppearance;
  portraitDataUrl?: string;
  referenceImageUrl?: string;
  referenceCropIndex?: number; // 0..3 panel index on 4-character reference turnaround sheet
  lockedIdentity?: boolean;
}

export interface LocationProfile {
  id: string;
  name: string;
  sceneId: string;
  description: string;
  lighting: string;
  atmosphere: string;
}

export interface ShotProductionSheet {
  sceneNumber: number;
  sceneTitle: string;
  location: string;
  locationId?: string;
  charactersPresent: string[];
  characterActions: string;
  facialExpressions: string;
  backgroundDescription: string;
  cameraAngle: string;
  cameraMovement: string;
  lighting: string;
  soundEffects: string;
  imagePrompt: string;
  imageToVideoPrompt: string;
  negativePrompt: string;
}

export interface ProductionBible {
  title: string;
  genre: StoryGenre;
  sourceScript?: string;
  characterReferenceSheetUrl?: string;
  characters: CharacterProfile[];
  locations: LocationProfile[];
  generatedAt: string;
  characterCheckText?: string;
}

export type QcCheckStatus = 'pass' | 'warn';

export interface ShotQcCheck {
  key:
    | 'characterIdentity'
    | 'speakerLipSync'
    | 'backgroundContinuity'
    | 'animationMovement'
    | 'voiceSync'
    | 'promptCompleteness';
  label: string;
  status: QcCheckStatus;
  detail: string;
}

export interface ShotQcReport {
  slideId: string;
  sceneNumber: number;
  passed: boolean;
  passCount: number;
  totalChecks: number;
  checks: ShotQcCheck[];
}

export type SpeakerRole = 'character' | 'narrator';

export interface SlideItem {
  id: string;
  kicker: string;
  text: string;
  subtext?: string;
  duration: number; // seconds
  sceneId: string;
  customImageUrl?: string;
  // 'humanlike' = Gemini photorealistic scene image; 'cartoon3d' = free
  // Pollinations cartoon image; 'user' = uploaded (never auto-replace).
  customImageStyle?: 'humanlike' | 'cartoon3d' | 'user';
  // Hash of the prompt the AI image was generated from; mismatch = stale.
  customImagePromptKey?: string;
  /** Which provider actually made the current AI image. */
  imageProvider?: 'gemini' | 'pollinations' | 'user';
  /** Khmer Gemini failure reason kept visible on Free-fallback slides. */
  imageErrorNote?: string;
  textAnimation: TextAnimationType;
  cameraMotion: CameraMotionType;
  transition: TransitionType;
  colorGrade: ColorGradeType;
  sfx: SfxType;
  /** Audio-only narrator role vs on-screen character dialogue speaker. Default: 'character' */
  speakerRole?: SpeakerRole;
  /** Explicit Character ID of who speaks & lip-syncs (independent of visible actors in slots 1/2/3). */
  speakerCharacterId?: string;
  /** Explicit opt-in only: narrator is audio-only by default and NEVER spawns a 5th 3D character unless true. */
  showNarratorCharacter?: boolean;
  characterId?: string;
  secondaryCharacterId?: string;
  tertiaryCharacterId?: string;
  characterName?: string;
  characterArchetype?: CharacterArchetype;
  characterAppearance?: CharacterAppearance;
  secondaryArchetype?: CharacterArchetype | 'none';
  secondaryAppearance?: CharacterAppearance;
  tertiaryArchetype?: CharacterArchetype | 'none';
  tertiaryAppearance?: CharacterAppearance;
  characterAction?: CharacterActionType;
  secondaryAction?: CharacterActionType;
  tertiaryAction?: CharacterActionType;
  stageDirection?: StageDirection;
  production?: ShotProductionSheet;
  cameraShot?: CameraShotType;
  showCharacter?: boolean;
  voiceName?: VoiceName;
  voiceStyle?: string;
  textPosition: TextPosition;
  fontSize: number; // relative scale 0.75 to 1.45
  textColor: string;
  isTitleCard?: boolean;
  flickerLight?: boolean;
}

export interface ProjectSettings {
  title: string;
  episode: string;
  storyGenre: StoryGenre;
  ambientMood: AmbientMood;
  aspectRatio: AspectRatioMode;
  show3DCharacters: boolean;
  visualMode?: VisualMode;
  /** Version of the visual-mode default the saved choice belongs to.
   * Legacy saves (no version) migrate to 3D Animation on load. */
  visualModeChosenVersion?: number;
  /** True only when the user explicitly tapped the visual-mode toggle
   * after the 3D-Animation-default update; that choice persists. */
  visualModeExplicit?: boolean;
  letterbox: boolean;
  filmGrain: boolean;
  dustParticles: boolean;
  voiceVolume: number; // 0 to 1
  ambientDroneVolume: number; // 0 to 1
  sfxVolume: number; // 0 to 1
  customAudioVolume: number; // 0 to 1
  muted: boolean;
  /** Player subtitle (slide typography) on/off. Default on. */
  showSubtitles?: boolean;
  /** Named Edge voice choice; 'auto' follows speaker archetype. */
  voiceChoice?: 'auto' | 'km-KH-PisethNeural' | 'km-KH-SreymomNeural';
}
