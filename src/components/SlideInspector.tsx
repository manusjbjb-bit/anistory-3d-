import React, { useRef, useState } from 'react';
import {
  Box,
  CloudLightning,
  Crown,
  Film,
  Flame,
  ImagePlus,
  Landmark,
  LayoutGrid,
  Loader2,
  Lock,
  Mic,
  Moon,
  Music,
  Play,
  Sliders,
  Sparkles,
  Square,
  Sun,
  Trash2,
  Trees,
  Type,
  Volume2,
  Wand2,
} from 'lucide-react';
import {
  AMBIENT_MOOD_LABELS,
  ANIMATION_LABELS,
  CAMERA_LABELS,
  CAMERA_SHOT_LABELS,
  CHARACTER_ACTION_LABELS,
  CHARACTER_ARCHETYPES,
  COLOR_GRADE_LABELS,
  LOCKED_HOTEL_CHARACTERS,
  SCENE_ASSETS,
  SFX_LABELS,
  TRANSITION_LABELS,
} from '../data/storySlides';
import type {
  AmbientMood,
  CameraMotionType,
  CameraShotType,
  CharacterActionType,
  CharacterArchetype,
  ColorGradeType,
  ProjectSettings,
  SfxType,
  SlideItem,
  TextAnimationType,
  TextPosition,
  TransitionType,
} from '../types/studio';

type InspectorTab = 'text' | 'motion' | 'audio';

interface SlideInspectorProps {
  slide: SlideItem;
  slideIndex: number;
  totalSlides: number;
  settings: ProjectSettings;
  customAudioName: string | null;
  slideVoiceDuration: number | null;
  storyNarrationDuration: number | null;
  voicedCount: number;
  voiceQueueProgress: { current: number; total: number } | null;
  isGeneratingSlideVoice: boolean;
  isGeneratingStoryVoice: boolean;
  retryCountdown: number | null;
  voiceError: string | null;
  onUpdateSlide: (patch: Partial<SlideItem>) => void;
  onUpdateSettings: (patch: Partial<ProjectSettings>) => void;
  onReplaySlide: () => void;
  onPreviewSfx: (sfx: SfxType) => void;
  onGenerateSlideVoice: () => void;
  onGenerateFullStoryVoice: () => void;
  onCancelVoiceQueue: () => void;
  onClearStoryNarration: () => void;
  onPreviewSlideVoice: () => void;
  onClearSlideVoice: () => void;
  onUploadCustomAudio: (file: File) => void;
  onRemoveCustomAudio: () => void;
}

const COLOR_SWATCHES = [
  { hex: '#F8FAFC', label: 'សភ្លឺ' },
  { hex: '#FEF3C7', label: 'លឿងចាស់' },
  { hex: '#FDA4AF', label: 'ក្រហមខ្ចី' },
  { hex: '#E11D48', label: 'ក្រហមឈាម' },
  { hex: '#BAE6FD', label: 'ខៀវត្រជាក់' },
];

const REF_PANEL_BG_POS: Record<number, string> = {
  0: 'bg-[position:0%_14%]',
  1: 'bg-[position:33.33%_14%]',
  2: 'bg-[position:66.66%_14%]',
  3: 'bg-[position:100%_14%]',
};

export const SlideInspector: React.FC<SlideInspectorProps> = ({
  slide,
  slideIndex,
  totalSlides,
  settings,
  customAudioName,
  slideVoiceDuration,
  storyNarrationDuration,
  voicedCount,
  voiceQueueProgress,
  isGeneratingSlideVoice,
  isGeneratingStoryVoice,
  retryCountdown,
  voiceError,
  onUpdateSlide,
  onUpdateSettings,
  onReplaySlide,
  onPreviewSfx,
  onGenerateSlideVoice,
  onGenerateFullStoryVoice,
  onCancelVoiceQueue,
  onClearStoryNarration,
  onPreviewSlideVoice,
  onClearSlideVoice,
  onUploadCustomAudio,
  onRemoveCustomAudio,
}) => {
  const [activeTab, setActiveTab] = useState<InspectorTab>('text');
  const [sceneFilter, setSceneFilter] = useState<'all' | 'folktale' | 'general' | 'horror'>('all');
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const audioInputRef = useRef<HTMLInputElement | null>(null);

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onUpdateSlide({ customImageUrl: reader.result, customImageStyle: 'user', customImagePromptKey: undefined });
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleAudioUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    onUploadCustomAudio(file);
    e.target.value = '';
  };

  return (
    <aside
      aria-label="ឧបករណ៍កែសម្រួលស្លាយ"
      className="w-full lg:w-[376px] xl:w-[404px] border-t lg:border-t-0 lg:border-l border-white/[0.08] bg-[#0C0C10] flex flex-col shrink-0 lg:h-full lg:overflow-hidden"
    >
      {/* Inspector Header + Segmented Tabs */}
      <div className="px-4 sm:px-5 pt-3.5 pb-3 border-b border-white/[0.06] space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs text-zinc-400">
            <span className="text-sm font-semibold text-zinc-100">
              កែសម្រួលស្លាយទី {String(slideIndex + 1).padStart(2, '0')}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-tabular">{slide.duration.toFixed(1)} វិនាទី</span>
          </div>

          <button
            type="button"
            onClick={onReplaySlide}
            className="inline-flex items-center gap-1.5 min-h-[38px] px-2 text-xs font-medium text-rose-400 hover:text-rose-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Play className="w-3.5 h-3.5" />
            <span>មើលចលនា</span>
          </button>
        </div>

        <div className="grid grid-cols-3 gap-1 p-1 bg-white/[0.04] rounded-lg">
          <button
            type="button"
            onClick={() => setActiveTab('text')}
            className={`flex items-center justify-center gap-1.5 min-h-[42px] sm:min-h-[36px] px-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'text'
                ? 'bg-white/[0.12] text-white'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Type className="w-3.5 h-3.5 shrink-0" />
            <span>អត្ថបទ</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('motion')}
            className={`flex items-center justify-center gap-1.5 min-h-[42px] sm:min-h-[36px] px-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'motion'
                ? 'bg-white/[0.12] text-white'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Sliders className="w-3.5 h-3.5 shrink-0" />
            <span>ចលនា និងឈុត</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('audio')}
            className={`flex items-center justify-center gap-1.5 min-h-[42px] sm:min-h-[36px] px-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'audio'
                ? 'bg-white/[0.12] text-white'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Volume2 className="w-3.5 h-3.5 shrink-0" />
            <span>សំឡេង</span>
          </button>
        </div>
      </div>

      {/* Scrollable Inspector Content */}
      <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
        {activeTab === 'text' && (
          <>
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-zinc-400">
                អត្ថបទស្លាយសំខាន់ (Subtitle)
              </label>
              <textarea
                rows={4}
                value={slide.text}
                onChange={(e) => onUpdateSlide({ text: e.target.value })}
                placeholder="បញ្ចូលអត្ថបទរឿងខ្មែរនៅទីនេះ..."
                className="w-full px-3 py-2.5 text-sm leading-relaxed text-zinc-100 bg-[#14141A] border border-white/[0.1] rounded-lg focus:outline-none focus:border-rose-500 transition-colors resize-none"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-zinc-400">
                អត្ថបទបន្ទាប់បន្សំ (ស្រេចចិត្ត)
              </label>
              <input
                type="text"
                value={slide.subtext || ''}
                onChange={(e) => onUpdateSlide({ subtext: e.target.value })}
                placeholder="បន្ថែមបន្ទាត់រងនៅខាងក្រោម..."
                className="w-full px-3 py-2 text-sm text-zinc-100 bg-[#14141A] border border-white/[0.1] rounded-lg focus:outline-none focus:border-rose-500 transition-colors"
              />
            </div>

            <div className="h-px bg-white/[0.06]" />

            {/* Position & Style */}
            <div className="space-y-2">
              <span className="block text-xs font-medium text-zinc-400">
                ទីតាំងអក្សរលើវីដេអូ
              </span>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    ['top', 'ផ្នែកលើ'],
                    ['center', 'កណ្តាល'],
                    ['bottom', 'ផ្នែកក្រោម'],
                  ] as [TextPosition, string][]
                ).map(([pos, label]) => (
                  <button
                    key={pos}
                    type="button"
                    onClick={() => onUpdateSlide({ textPosition: pos })}
                    className={`py-2 text-xs font-medium rounded-md border transition-colors cursor-pointer ${
                      slide.textPosition === pos
                        ? 'bg-rose-600/20 border-rose-500/70 text-rose-200'
                        : 'bg-[#14141A] border-white/[0.08] text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {/* Font Size */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-zinc-400 font-medium">ទំហំអក្សរ</span>
                <span className="font-mono-tabular text-zinc-300">
                  {Math.round(slide.fontSize * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0.75}
                max={1.45}
                step={0.05}
                value={slide.fontSize}
                onChange={(e) => onUpdateSlide({ fontSize: parseFloat(e.target.value) })}
                className="w-full cursor-pointer"
              />
            </div>

            {/* Text Color & Title Card Toggle */}
            <div className="flex items-center justify-between gap-4">
              <div className="space-y-2">
                <span className="block text-xs font-medium text-zinc-400">ពណ៌អក្សរ</span>
                <div className="flex items-center gap-2">
                  {COLOR_SWATCHES.map((swatch) => (
                    <button
                      key={swatch.hex}
                      type="button"
                      title={swatch.label}
                      aria-label={swatch.label}
                      onClick={() => onUpdateSlide({ textColor: swatch.hex })}
                      className={`w-6 h-6 rounded-full border-2 transition-transform cursor-pointer ${
                        slide.textColor === swatch.hex
                          ? 'border-rose-500 scale-110'
                          : 'border-white/20 hover:scale-105'
                      }`}
                      style={{ backgroundColor: swatch.hex }}
                    />
                  ))}
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs text-zinc-300 cursor-pointer select-none pt-5">
                <input
                  type="checkbox"
                  checked={Boolean(slide.isTitleCard)}
                  onChange={(e) => onUpdateSlide({ isTitleCard: e.target.checked })}
                  className="rounded border-white/20 bg-[#14141A] accent-rose-600 w-4 h-4"
                />
                <span>ពុម្ពចំណងជើង</span>
              </label>
            </div>
          </>
        )}

        {activeTab === 'motion' && (
          <>
            {/* 3D Animated Character Controls */}
            <div className="p-3.5 rounded-lg bg-[#14141A] border border-white/[0.08] space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Box className="w-4 h-4 text-rose-400 shrink-0" />
                  <span className="text-xs font-semibold text-zinc-100">
                    តួអង្គ 3D Animation
                  </span>
                </div>
                <label className="flex items-center gap-2 text-xs text-zinc-300 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={
                      settings.show3DCharacters &&
                      (slide.showCharacter !== undefined
                        ? slide.showCharacter
                        : !slide.isTitleCard) &&
                      slide.characterAction !== 'none'
                    }
                    onChange={(e) => {
                      const next = e.target.checked;
                      if (next && !settings.show3DCharacters) {
                        onUpdateSettings({ show3DCharacters: true });
                      }
                      onUpdateSlide({
                        showCharacter: next,
                        characterAction:
                          next && slide.characterAction === 'none'
                            ? 'talk'
                            : slide.characterAction || 'talk',
                      });
                    }}
                    className="accent-rose-600 w-4 h-4"
                  />
                  <span>បង្ហាញក្នុងស្លាយនេះ</span>
                </label>
              </div>

              {/* Locked Character Reference Quick Picker (4 Hotel Cast IDs) */}
              <div className="space-y-1.5 pt-0.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-300">
                    <Lock className="w-3 h-3" />
                    តួអង្គយោងទាំង ៤ (Locked Character ID)
                  </span>
                  {(slide.characterId || slide.characterAppearance?.id) && (
                    <span className="text-[10px] font-mono text-zinc-400 truncate max-w-[140px]">
                      {slide.characterId || slide.characterAppearance?.id}
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-1.5">
                  {LOCKED_HOTEL_CHARACTERS.map((charProfile) => {
                    const activeId = slide.characterId || slide.characterAppearance?.id;
                    const isSelected = activeId === charProfile.id;
                    const meta = CHARACTER_ARCHETYPES[charProfile.archetype];
                    return (
                      <button
                        key={charProfile.id}
                        type="button"
                        onClick={() => {
                          if (!settings.show3DCharacters) {
                            onUpdateSettings({ show3DCharacters: true });
                          }
                          onUpdateSlide({
                            characterId: charProfile.id,
                            characterName: charProfile.name,
                            characterArchetype: charProfile.archetype,
                            characterAppearance: { ...charProfile.appearance },
                            voiceName: meta.voiceName,
                            voiceStyle: meta.style,
                            showCharacter: true,
                          });
                        }}
                        className={`flex items-center gap-2 p-1.5 rounded-lg border text-left transition-colors cursor-pointer ${
                          isSelected
                            ? 'border-amber-400/80 bg-amber-500/15 text-white'
                            : 'border-white/[0.08] bg-[#0C0C10] text-zinc-300 hover:border-white/[0.22]'
                        }`}
                      >
                        <div
                          aria-hidden="true"
                          className="w-9 h-9 rounded-md shrink-0 border border-white/10 flex items-center justify-center text-sm font-bold text-white"
                          style={{ backgroundColor: charProfile.appearance?.primaryColor || '#B45309' }}
                        >
                          {charProfile.name.slice(0, 1)}
                        </div>
                        <div className="min-w-0">
                          <div className="text-[11px] font-semibold truncate">
                            {charProfile.name}
                          </div>
                          <div className="text-[9px] font-mono text-amber-300/85 truncate">
                            {charProfile.id.replace('CHAR_', 'ID_')}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2.5">
                <div className="space-y-1">
                  <label className="block text-[11px] text-zinc-400">
                    រូបរាងតួអង្គ 3D (ភេទ និងវ័យ)
                  </label>
                  <select
                    value={slide.characterArchetype || 'narrator'}
                    onChange={(e) => {
                      const nextKey = e.target.value as CharacterArchetype;
                      const meta = CHARACTER_ARCHETYPES[nextKey];
                      onUpdateSlide({
                        characterId: undefined,
                        characterArchetype: nextKey,
                        characterAppearance: undefined,
                        voiceName: meta.voiceName,
                        voiceStyle: meta.style,
                        showCharacter: true,
                      });
                    }}
                    className="w-full px-2.5 py-2 text-xs text-zinc-100 bg-[#0C0C10] border border-white/[0.1] rounded-lg focus:outline-none focus:border-rose-500 cursor-pointer"
                  >
                    {(Object.keys(CHARACTER_ARCHETYPES) as CharacterArchetype[]).map((key) => (
                      <option key={key} value={key} className="bg-[#14141A]">
                        {CHARACTER_ARCHETYPES[key].labelKm}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="block text-[11px] text-zinc-400">
                    កាយវិការ និងអារម្មណ៍តួអង្គ 3D
                  </label>
                  <select
                    value={slide.characterAction || 'talk'}
                    onChange={(e) => {
                      const nextAction = e.target.value as CharacterActionType;
                      onUpdateSlide({
                        characterAction: nextAction,
                        showCharacter: nextAction !== 'none',
                      });
                      if (nextAction !== 'none') onReplaySlide();
                    }}
                    className="w-full px-2.5 py-2 text-xs text-zinc-100 bg-[#0C0C10] border border-white/[0.1] rounded-lg focus:outline-none focus:border-rose-500 cursor-pointer"
                  >
                    {(Object.keys(CHARACTER_ACTION_LABELS) as CharacterActionType[]).map(
                      (actionKey) => (
                        <option key={actionKey} value={actionKey} className="bg-[#14141A]">
                          {CHARACTER_ACTION_LABELS[actionKey]}
                        </option>
                      )
                    )}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="block text-[11px] text-zinc-400">
                    មុំកាមេរ៉ាបែបភាពយន្ត (Camera Shot)
                  </label>
                  <select
                    value={slide.cameraShot || 'medium'}
                    onChange={(e) => {
                      const nextShot = e.target.value as CameraShotType;
                      const needsPartner =
                        (nextShot === 'two-shot' || nextShot === 'over-shoulder') &&
                        (!slide.secondaryArchetype || slide.secondaryArchetype === 'none');
                      onUpdateSlide({
                        cameraShot: nextShot,
                        showCharacter: true,
                        ...(needsPartner
                          ? {
                              secondaryArchetype:
                                slide.characterArchetype === 'female_young'
                                  ? 'male_young'
                                  : 'female_young',
                            }
                          : {}),
                      });
                      onReplaySlide();
                    }}
                    className="w-full px-2.5 py-2 text-xs text-zinc-100 bg-[#0C0C10] border border-white/[0.1] rounded-lg focus:outline-none focus:border-rose-500 cursor-pointer"
                  >
                    {(Object.keys(CAMERA_SHOT_LABELS) as CameraShotType[]).map((shotKey) => (
                      <option key={shotKey} value={shotKey} className="bg-[#14141A]">
                        {CAMERA_SHOT_LABELS[shotKey]}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label className="block text-[11px] text-zinc-400">
                      តួអង្គទី២ រួមសម្ដែង (សម្រាប់ឈុតសន្ទនា ២នាក់)
                    </label>
                    {(slide.secondaryCharacterId || slide.secondaryAppearance?.id) && (
                      <span className="text-[10px] font-mono text-amber-300/80 truncate max-w-[120px]">
                        {slide.secondaryCharacterId || slide.secondaryAppearance?.id}
                      </span>
                    )}
                  </div>
                  <div className="grid grid-cols-4 gap-1">
                    {LOCKED_HOTEL_CHARACTERS.map((charProfile) => {
                      const activeSecId = slide.secondaryCharacterId || slide.secondaryAppearance?.id;
                      const isSelected = activeSecId === charProfile.id;
                      return (
                        <button
                          key={`sec-${charProfile.id}`}
                          type="button"
                          title={`ភ្ជាប់ ${charProfile.name} (${charProfile.id}) ជាតួអង្គទី២`}
                          onClick={() => {
                            const autoTwoShot =
                              slide.cameraShot !== 'two-shot' && slide.cameraShot !== 'over-shoulder';
                            onUpdateSlide({
                              secondaryCharacterId: charProfile.id,
                              secondaryArchetype: charProfile.archetype,
                              secondaryAppearance: { ...charProfile.appearance },
                              ...(autoTwoShot ? { cameraShot: 'two-shot' } : {}),
                              showCharacter: true,
                            });
                            onReplaySlide();
                          }}
                          className={`px-1.5 py-1 rounded border text-[10px] truncate transition-colors cursor-pointer ${
                            isSelected
                              ? 'border-amber-400/80 bg-amber-500/15 text-amber-100 font-medium'
                              : 'border-white/[0.08] bg-[#0C0C10] text-zinc-400 hover:text-zinc-200'
                          }`}
                        >
                          {charProfile.name}
                        </button>
                      );
                    })}
                  </div>
                  <select
                    value={slide.secondaryArchetype || 'none'}
                    onChange={(e) => {
                      const nextPartner = e.target.value as CharacterArchetype | 'none';
                      const autoTwoShot =
                        nextPartner !== 'none' &&
                        slide.cameraShot !== 'two-shot' &&
                        slide.cameraShot !== 'over-shoulder';
                      onUpdateSlide({
                        secondaryCharacterId: undefined,
                        secondaryArchetype: nextPartner,
                        secondaryAppearance: undefined,
                        ...(autoTwoShot ? { cameraShot: 'two-shot' } : {}),
                        showCharacter: true,
                      });
                      onReplaySlide();
                    }}
                    className="w-full px-2.5 py-2 text-xs text-zinc-100 bg-[#0C0C10] border border-white/[0.1] rounded-lg focus:outline-none focus:border-rose-500 cursor-pointer"
                  >
                    <option value="none" className="bg-[#14141A]">
                      គ្មាន (សម្ដែងតែម្នាក់)
                    </option>
                    {(Object.keys(CHARACTER_ARCHETYPES) as CharacterArchetype[]).map((key) => (
                      <option key={key} value={key} className="bg-[#14141A]">
                        {CHARACTER_ARCHETYPES[key].labelKm}
                      </option>
                    ))}
                  </select>
                </div>

                {/* 3rd Visible Character Quick Picker (3-Actor Scenes e.g. Scenes 04, 07, 12, 13) */}
                <div className="space-y-1.5 pt-1 border-t border-white/[0.06]">
                  <div className="flex items-center justify-between gap-2">
                    <label className="block text-[11px] text-zinc-400">
                      តួអង្គទី៣ រួមឈុត (Group Scene 3 នាក់)
                    </label>
                    {(slide.tertiaryCharacterId || slide.tertiaryArchetype) &&
                      slide.tertiaryArchetype !== 'none' && (
                        <button
                          type="button"
                          onClick={() => {
                            onUpdateSlide({
                              tertiaryCharacterId: undefined,
                              tertiaryArchetype: 'none',
                              tertiaryAppearance: undefined,
                              tertiaryAction: undefined,
                            });
                            onReplaySlide();
                          }}
                          className="text-[10px] text-rose-400 hover:text-rose-300 cursor-pointer"
                        >
                          ដកចេញ
                        </button>
                      )}
                  </div>
                  <div className="grid grid-cols-4 gap-1">
                    {LOCKED_HOTEL_CHARACTERS.map((charProfile) => {
                      const activeTertId =
                        slide.tertiaryCharacterId || slide.tertiaryAppearance?.id;
                      const isSelected = activeTertId === charProfile.id;
                      return (
                        <button
                          key={`tert-${charProfile.id}`}
                          type="button"
                          title={`ភ្ជាប់ ${charProfile.name} (${charProfile.id}) ជាតួអង្គទី៣`}
                          onClick={() => {
                            onUpdateSlide({
                              tertiaryCharacterId: charProfile.id,
                              tertiaryArchetype: charProfile.archetype,
                              tertiaryAppearance: { ...charProfile.appearance },
                              tertiaryAction: slide.tertiaryAction || 'talk',
                              cameraShot: 'wide-stage',
                              showCharacter: true,
                            });
                            onReplaySlide();
                          }}
                          className={`px-1.5 py-1 rounded border text-[10px] truncate transition-colors cursor-pointer ${
                            isSelected
                              ? 'border-amber-400/80 bg-amber-500/15 text-amber-100 font-medium'
                              : 'border-white/[0.08] bg-[#0C0C10] text-zinc-400 hover:text-zinc-200'
                          }`}
                        >
                          {charProfile.name}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Speaker vs Visible Actor Separation & Audio-Only Narrator Rule */}
                <div className="space-y-2 pt-2 border-t border-white/[0.06]">
                  <span className="block text-[11px] font-medium text-zinc-300">
                    តួនាទីសំឡេងនិយាយ & Lip-Sync
                  </span>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateSlide({
                          speakerRole: 'character',
                          speakerCharacterId:
                            slide.speakerCharacterId ||
                            slide.characterId ||
                            slide.characterAppearance?.id,
                        })
                      }
                      className={`py-1.5 px-2 text-[11px] font-medium rounded-md border transition-colors cursor-pointer ${
                        slide.speakerRole !== 'narrator'
                          ? 'bg-rose-600/20 border-rose-500/70 text-rose-200'
                          : 'bg-[#0C0C10] border-white/[0.08] text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      តួអង្គនិយាយ (Lip-Sync)
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateSlide({
                          speakerRole: 'narrator',
                          speakerCharacterId: undefined,
                        })
                      }
                      className={`py-1.5 px-2 text-[11px] font-medium rounded-md border transition-colors cursor-pointer ${
                        slide.speakerRole === 'narrator'
                          ? 'bg-sky-500/20 border-sky-400/70 text-sky-200'
                          : 'bg-[#0C0C10] border-white/[0.08] text-zinc-400 hover:text-zinc-200'
                      }`}
                    >
                      និទានរឿង (Audio Only)
                    </button>
                  </div>

                  {slide.speakerRole !== 'narrator' && (
                    <div className="space-y-1">
                      <label className="block text-[10px] text-zinc-400">
                        ជ្រើសតួអង្គដែលនិយាយ Lip-Sync ក្នុងឈុតនេះ
                      </label>
                      <select
                        value={
                          slide.speakerCharacterId ||
                          slide.characterId ||
                          slide.characterAppearance?.id ||
                          ''
                        }
                        onChange={(e) =>
                          onUpdateSlide({
                            speakerRole: 'character',
                            speakerCharacterId: e.target.value || undefined,
                          })
                        }
                        className="w-full px-2.5 py-1.5 text-xs text-zinc-100 bg-[#0C0C10] border border-white/[0.1] rounded-lg focus:outline-none focus:border-rose-500 cursor-pointer"
                      >
                        <option value="" className="bg-[#14141A]">
                          តួអង្គទី១ ({slide.characterName || 'Primary'})
                        </option>
                        {LOCKED_HOTEL_CHARACTERS.map((ch) => (
                          <option key={`spk-${ch.id}`} value={ch.id} className="bg-[#14141A]">
                            {ch.name} ({ch.id})
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  <label className="flex items-center gap-2 text-[11px] text-zinc-400 cursor-pointer select-none pt-0.5">
                    <input
                      type="checkbox"
                      checked={Boolean(slide.showNarratorCharacter)}
                      onChange={(e) =>
                        onUpdateSlide({ showNarratorCharacter: e.target.checked })
                      }
                      className="accent-rose-600 w-3.5 h-3.5"
                    />
                    <span>បង្ហាញតួអង្គអ្នកនិទានរឿង 3D (បិទតាមលំនាំដើម)</span>
                  </label>
                </div>
              </div>
            </div>

            {/* Duration Slider */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-zinc-400 font-medium">រយៈពេលបង្ហាញស្លាយ</span>
                <span className="font-mono-tabular text-zinc-200 font-medium">
                  {slide.duration.toFixed(1)} វិនាទី
                </span>
              </div>
              <input
                type="range"
                min={2.0}
                max={12.0}
                step={0.5}
                value={slide.duration}
                onChange={(e) => onUpdateSlide({ duration: parseFloat(e.target.value) })}
                className="w-full cursor-pointer"
              />
            </div>

            {/* Text Animation Selector */}
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-zinc-400">
                ចលនា Animation អក្សរ
              </label>
              <select
                value={slide.textAnimation}
                onChange={(e) => {
                  onUpdateSlide({ textAnimation: e.target.value as TextAnimationType });
                  onReplaySlide();
                }}
                className="w-full px-3 py-2 text-sm text-zinc-100 bg-[#14141A] border border-white/[0.1] rounded-lg focus:outline-none focus:border-rose-500 cursor-pointer"
              >
                {(Object.keys(ANIMATION_LABELS) as TextAnimationType[]).map((key) => (
                  <option key={key} value={key} className="bg-[#14141A]">
                    {ANIMATION_LABELS[key]}
                  </option>
                ))}
              </select>
            </div>

            {/* Camera Motion & Transition */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-zinc-400">
                  ចលនាកាមេរ៉ា
                </label>
                <select
                  value={slide.cameraMotion}
                  onChange={(e) =>
                    onUpdateSlide({ cameraMotion: e.target.value as CameraMotionType })
                  }
                  className="w-full px-2.5 py-2 text-xs text-zinc-100 bg-[#14141A] border border-white/[0.1] rounded-lg focus:outline-none focus:border-rose-500 cursor-pointer"
                >
                  {(Object.keys(CAMERA_LABELS) as CameraMotionType[]).map((key) => (
                    <option key={key} value={key} className="bg-[#14141A]">
                      {CAMERA_LABELS[key]}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-zinc-400">
                  របៀបប្តូរឈុត
                </label>
                <select
                  value={slide.transition}
                  onChange={(e) =>
                    onUpdateSlide({ transition: e.target.value as TransitionType })
                  }
                  className="w-full px-2.5 py-2 text-xs text-zinc-100 bg-[#14141A] border border-white/[0.1] rounded-lg focus:outline-none focus:border-rose-500 cursor-pointer"
                >
                  {(Object.keys(TRANSITION_LABELS) as TransitionType[]).map((key) => (
                    <option key={key} value={key} className="bg-[#14141A]">
                      {TRANSITION_LABELS[key]}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Color Grade & Flicker */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-zinc-400">
                  ពណ៌បែបភាពយន្ត
                </label>
                <select
                  value={slide.colorGrade}
                  onChange={(e) =>
                    onUpdateSlide({ colorGrade: e.target.value as ColorGradeType })
                  }
                  className="w-full px-2.5 py-2 text-xs text-zinc-100 bg-[#14141A] border border-white/[0.1] rounded-lg focus:outline-none focus:border-rose-500 cursor-pointer"
                >
                  {(Object.keys(COLOR_GRADE_LABELS) as ColorGradeType[]).map((key) => (
                    <option key={key} value={key} className="bg-[#14141A]">
                      {COLOR_GRADE_LABELS[key]}
                    </option>
                  ))}
                </select>
              </div>

              <label className="flex items-center gap-2 py-2 text-xs text-zinc-300 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={Boolean(slide.flickerLight)}
                  onChange={(e) => onUpdateSlide({ flickerLight: e.target.checked })}
                  className="accent-rose-600 w-4 h-4"
                />
                <span>ភ្លើងភ្លឹបភ្លែត</span>
              </label>
            </div>

            <div className="h-px bg-white/[0.06]" />

            {/* Background Scene Picker */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-zinc-400">
                  ជ្រើសរើសរូបភាពផ្ទៃខាងក្រោយ
                </span>
                <button
                  type="button"
                  onClick={() => imageInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-rose-400 hover:text-rose-300 cursor-pointer"
                >
                  <ImagePlus className="w-3.5 h-3.5" />
                  <span>បញ្ចូលរូបថ្មី</span>
                </button>
                <input
                  ref={imageInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleImageUpload}
                  className="hidden"
                />
              </div>

              <div className="flex items-center gap-1 p-0.5 bg-white/[0.04] border border-white/[0.08] rounded-lg">
                {(
                  [
                    { id: 'all', label: 'ទាំងអស់' },
                    { id: 'folktale', label: 'រឿងព្រេង / 3D' },
                    { id: 'general', label: 'ទូទៅ' },
                    { id: 'horror', label: 'រឿងខ្មោច' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSceneFilter(item.id)}
                    className={`flex-1 py-1.5 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                      sceneFilter === item.id
                        ? 'bg-white/[0.14] text-white'
                        : 'text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-2">
                {SCENE_ASSETS.filter(
                  (scene) => sceneFilter === 'all' || scene.category === sceneFilter
                ).map((scene) => {
                  const selected = !slide.customImageUrl && slide.sceneId === scene.id;
                  return (
                    <button
                      key={scene.id}
                      type="button"
                      onClick={() =>
                        onUpdateSlide({ sceneId: scene.id, customImageUrl: undefined, customImageStyle: undefined, customImagePromptKey: undefined })
                      }
                      className={`group relative rounded-lg overflow-hidden border text-left transition-all cursor-pointer ${
                        selected
                          ? 'border-rose-500 ring-1 ring-rose-500/40'
                          : 'border-white/[0.08] hover:border-white/[0.22]'
                      }`}
                    >
                      <div className="h-16 w-full bg-[#060608]">
                        {scene.src ? (
                          <img
                            src={scene.src}
                            alt={scene.labelKm}
                            referrerPolicy="no-referrer"
                            onError={(e) => {
                              e.currentTarget.style.display = 'none';
                            }}
                            className="w-full h-full object-cover opacity-80 group-hover:opacity-100 transition-opacity"
                          />
                        ) : (
                          <div
                            className={`w-full h-full flex items-center justify-center ${
                              scene.previewGradient || 'bg-[#060608]'
                            }`}
                          >
                            {scene.id === 'angkor-temple' ? (
                              <Landmark className="w-5 h-5 text-amber-300/90" />
                            ) : scene.id === 'royal-palace' ? (
                              <Crown className="w-5 h-5 text-yellow-300/90" />
                            ) : scene.id === 'magic-forest' ? (
                              <Wand2 className="w-5 h-5 text-cyan-300/90" />
                            ) : scene.id === 'action-arena' ? (
                              <Flame className="w-5 h-5 text-orange-400/90" />
                            ) : scene.id === 'warm-aurora' ? (
                              <Sun className="w-5 h-5 text-amber-300/85" />
                            ) : scene.id === 'clean-corporate' ? (
                              <LayoutGrid className="w-5 h-5 text-sky-300/80" />
                            ) : scene.id === 'starry-sky' ? (
                              <Sparkles className="w-5 h-5 text-indigo-300/85" />
                            ) : scene.id === 'storm-night' ? (
                              <CloudLightning className="w-5 h-5 text-sky-300/85" />
                            ) : scene.id === 'misty-forest' ? (
                              <Trees className="w-5 h-5 text-teal-300/80" />
                            ) : scene.id === 'blood-eclipse' ? (
                              <Moon className="w-5 h-5 text-rose-400/90" />
                            ) : (
                              <Film className="w-4 h-4 text-zinc-700" />
                            )}
                          </div>
                        )}
                      </div>
                      <div className="px-2 py-1.5 bg-[#121217]">
                        <p className="text-[11px] text-zinc-200 truncate">{scene.labelKm}</p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </>
        )}

        {activeTab === 'audio' && (
          <>
            {/* Khmer Spoken Narration (Edge Piseth/Sreymom) */}
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-zinc-200">
                  សំឡេងនិយាយជាភាសាខ្មែរ (Voiceover)
                </span>
                <span className="font-mono-tabular text-[11px] text-zinc-400">
                  {storyNarrationDuration
                    ? `ពេញរឿង · ${storyNarrationDuration.toFixed(1)}s`
                    : `${voicedCount}/${totalSlides} ស្លាយ`}
                </span>
              </div>

              <div className="space-y-2.5">
                <div className="space-y-1">
                  <label className="block text-xs text-zinc-400">
                    ភេទ និងវ័យតួអង្គ (បែងចែកសំឡេងស្វ័យប្រវត្តិ)
                  </label>
                  <select
                    value={slide.characterArchetype || 'narrator'}
                    onChange={(e) => {
                      const nextKey = e.target.value as CharacterArchetype;
                      const meta = CHARACTER_ARCHETYPES[nextKey];
                      onUpdateSlide({
                        characterArchetype: nextKey,
                        voiceName: meta.voiceName,
                        voiceStyle: meta.style,
                      });
                    }}
                    className="w-full px-3 py-2 text-xs text-zinc-100 bg-[#14141A] border border-white/[0.1] rounded-lg focus:outline-none focus:border-rose-500 cursor-pointer"
                  >
                    {(Object.keys(CHARACTER_ARCHETYPES) as CharacterArchetype[]).map((key) => (
                      <option key={key} value={key} className="bg-[#14141A]">
                        {CHARACTER_ARCHETYPES[key].labelKm}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="block text-xs text-zinc-400">
                    ឈ្មោះតួអង្គក្នុងស្លាយនេះ
                  </label>
                  <input
                    type="text"
                    value={slide.characterName || ''}
                    onChange={(e) => onUpdateSlide({ characterName: e.target.value })}
                    placeholder="ឧ. អ្នកនិទានរឿង, គ្រូបង្រៀន, សុខា, លោកតា"
                    className="w-full px-3 py-1.5 text-xs text-zinc-100 bg-[#14141A] border border-white/[0.1] rounded-lg focus:outline-none focus:border-rose-500"
                  />
                </div>
              </div>

              {/* Primary Per-Slide 5-Voice Multi-Character Exact-Sync Auto-Queue */}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onGenerateFullStoryVoice}
                  disabled={isGeneratingSlideVoice || isGeneratingStoryVoice}
                  className="flex-1 min-h-[44px] py-2.5 px-3 text-xs font-medium text-white bg-rose-600 hover:bg-rose-500 disabled:opacity-65 rounded-lg transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  {isGeneratingStoryVoice ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                      <span className="font-mono-tabular">
                        {retryCountdown
                          ? `រង់ចាំ ${retryCountdown}s · ស្លាយ ${voiceQueueProgress?.current ?? 1}/${voiceQueueProgress?.total ?? totalSlides}`
                          : `កំពុងបង្កើតសំឡេង ${voiceQueueProgress?.current ?? 1}/${voiceQueueProgress?.total ?? totalSlides}...`}
                      </span>
                    </>
                  ) : (
                    <>
                      <Mic className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        {voicedCount >= totalSlides && totalSlides > 0
                          ? 'បង្កើតសំឡេងតួអង្គគ្រប់ស្លាយឡើងវិញ'
                          : 'បង្កើតសំឡេងតួអង្គគ្រប់ស្លាយ (Sync 100%)'}
                      </span>
                    </>
                  )}
                </button>

                {isGeneratingStoryVoice ? (
                  <button
                    type="button"
                    onClick={onCancelVoiceQueue}
                    aria-label="បញ្ឈប់ការបង្កើតសំឡេង"
                    title="បញ្ឈប់"
                    className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center text-rose-300 bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 rounded-lg transition-colors cursor-pointer"
                  >
                    <Square className="w-3.5 h-3.5 fill-current" />
                  </button>
                ) : (
                  storyNarrationDuration !== null && (
                    <button
                      type="button"
                      onClick={onClearStoryNarration}
                      aria-label="លុបសំឡេងពេញរឿង"
                      title="លុបសំឡេងពេញរឿង"
                      className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center text-zinc-400 hover:text-rose-400 bg-white/[0.06] hover:bg-white/[0.1] rounded-lg transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )
                )}
              </div>

              {/* Single-slide override generation */}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onGenerateSlideVoice}
                  disabled={isGeneratingSlideVoice || isGeneratingStoryVoice}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-zinc-200 bg-white/[0.06] hover:bg-white/[0.11] disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                >
                  {isGeneratingSlideVoice ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-rose-400" />
                      <span>
                        {retryCountdown
                          ? `រង់ចាំ (${retryCountdown}s)...`
                          : 'កំពុងបង្កើតស្លាយនេះ...'}
                      </span>
                    </>
                  ) : (
                    <>
                      <Mic className="w-3.5 h-3.5 text-rose-400" />
                      <span>
                        {slideVoiceDuration ? 'ប្តូរសំឡេងស្លាយនេះ' : 'បង្កើតសំឡេងតែស្លាយនេះ'}
                      </span>
                    </>
                  )}
                </button>

                {slideVoiceDuration !== null && (
                  <>
                    <button
                      type="button"
                      onClick={onPreviewSlideVoice}
                      className="px-3 py-2 text-xs font-medium text-zinc-100 bg-white/[0.08] hover:bg-white/[0.14] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      ស្តាប់ ({slideVoiceDuration.toFixed(1)}s)
                    </button>
                    <button
                      type="button"
                      onClick={onClearSlideVoice}
                      aria-label="លុបសំឡេងស្លាយនេះ"
                      className="p-2 text-zinc-400 hover:text-rose-400 hover:bg-white/[0.06] rounded-lg transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </>
                )}
              </div>

              {voiceError && (
                <p className="text-xs text-rose-300 bg-rose-500/10 border border-rose-500/30 rounded-lg p-2.5 leading-relaxed">
                  {voiceError}
                </p>
              )}

              <div className="space-y-1.5 pt-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-zinc-400 font-medium">កម្រិតសំឡេងនិយាយខ្មែរ</span>
                  <span className="font-mono-tabular text-zinc-300">
                    {Math.round(settings.voiceVolume * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={settings.voiceVolume}
                  onChange={(e) =>
                    onUpdateSettings({ voiceVolume: parseFloat(e.target.value) })
                  }
                  className="w-full cursor-pointer"
                />
              </div>
            </div>

            <div className="h-px bg-white/[0.06]" />

            {/* Per-slide SFX */}
            <div className="space-y-2">
              <label className="block text-xs font-medium text-zinc-400">
                សំឡេងបែបផែនប្រចាំស្លាយ (SFX)
              </label>
              <div className="flex items-center gap-2">
                <select
                  value={slide.sfx}
                  onChange={(e) => onUpdateSlide({ sfx: e.target.value as SfxType })}
                  className="flex-1 px-3 py-2 text-sm text-zinc-100 bg-[#14141A] border border-white/[0.1] rounded-lg focus:outline-none focus:border-rose-500 cursor-pointer"
                >
                  {(Object.keys(SFX_LABELS) as SfxType[]).map((key) => (
                    <option key={key} value={key} className="bg-[#14141A]">
                      {SFX_LABELS[key]}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => onPreviewSfx(slide.sfx)}
                  disabled={slide.sfx === 'none'}
                  className="px-3 py-2 text-xs font-medium text-zinc-100 bg-white/[0.08] hover:bg-white/[0.14] disabled:opacity-35 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  សាកស្តាប់
                </button>
              </div>
            </div>

            <div className="h-px bg-white/[0.06]" />

            {/* Global Mix Controls */}
            <div className="space-y-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-zinc-400">
                  បរិយាកាសភ្លេងផ្ទៃខាងក្រោយ (Ambient Mood)
                </label>
                <select
                  value={settings.ambientMood || 'warm-calm'}
                  onChange={(e) =>
                    onUpdateSettings({ ambientMood: e.target.value as AmbientMood })
                  }
                  className="w-full px-3 py-2 text-xs text-zinc-100 bg-[#14141A] border border-white/[0.1] rounded-lg focus:outline-none focus:border-rose-500 cursor-pointer"
                >
                  {(Object.keys(AMBIENT_MOOD_LABELS) as AmbientMood[]).map((moodKey) => (
                    <option key={moodKey} value={moodKey} className="bg-[#14141A]">
                      {AMBIENT_MOOD_LABELS[moodKey]}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-zinc-400 font-medium">
                    កម្រិតភ្លេងផ្ទៃខាងក្រោយ (Ambient)
                  </span>
                  <span className="font-mono-tabular text-zinc-300">
                    {Math.round(settings.ambientDroneVolume * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={settings.ambientDroneVolume}
                  onChange={(e) =>
                    onUpdateSettings({ ambientDroneVolume: parseFloat(e.target.value) })
                  }
                  className="w-full cursor-pointer"
                />
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-zinc-400 font-medium">កម្រិតសំឡេង SFX</span>
                  <span className="font-mono-tabular text-zinc-300">
                    {Math.round(settings.sfxVolume * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={settings.sfxVolume}
                  onChange={(e) =>
                    onUpdateSettings({ sfxVolume: parseFloat(e.target.value) })
                  }
                  className="w-full cursor-pointer"
                />
              </div>
            </div>

            <div className="h-px bg-white/[0.06]" />

            {/* Custom Narration / Background Track Upload */}
            <div className="space-y-2.5">
              <span className="block text-xs font-medium text-zinc-400">
                សំឡេងអានរឿង ឬភ្លេងផ្ទាល់ខ្លួន (MP3 / WAV)
              </span>

              {customAudioName ? (
                <div className="space-y-3 p-3 rounded-lg bg-[#14141A] border border-white/[0.08]">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <Music className="w-4 h-4 text-rose-400 shrink-0" />
                      <span className="text-xs text-zinc-200 truncate">
                        {customAudioName}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={onRemoveCustomAudio}
                      aria-label="ដកសំឡេងចេញ"
                      className="p-1 text-zinc-400 hover:text-rose-400 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[11px] text-zinc-400">
                      <span>កម្រិតសំឡេងផ្ទាល់ខ្លួន</span>
                      <span className="font-mono-tabular">
                        {Math.round(settings.customAudioVolume * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      value={settings.customAudioVolume}
                      onChange={(e) =>
                        onUpdateSettings({
                          customAudioVolume: parseFloat(e.target.value),
                        })
                      }
                      className="w-full cursor-pointer"
                    />
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => audioInputRef.current?.click()}
                  className="w-full py-3 px-4 rounded-lg border border-dashed border-white/[0.15] hover:border-rose-500/60 bg-[#121217] text-xs font-medium text-zinc-300 hover:text-white flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <Music className="w-4 h-4 text-zinc-400" />
                  <span>បញ្ចូលឯកសារសំឡេង MP3 / WAV</span>
                </button>
              )}

              <input
                ref={audioInputRef}
                type="file"
                accept="audio/*"
                onChange={handleAudioUpload}
                className="hidden"
              />
            </div>

            <div className="h-px bg-white/[0.06]" />

            {/* Global Film Atmosphere Toggles */}
            <div className="space-y-2.5">
              <span className="block text-xs font-medium text-zinc-400">
                បរិយាកាសភាពយន្តសរុប
              </span>
              <div className="space-y-2">
                <label className="flex items-center justify-between text-xs text-zinc-300 cursor-pointer">
                  <span>គ្រាប់ហ្វីលចាស់ (Film Grain)</span>
                  <input
                    type="checkbox"
                    checked={settings.filmGrain}
                    onChange={(e) => onUpdateSettings({ filmGrain: e.target.checked })}
                    className="accent-rose-600 w-4 h-4"
                  />
                </label>
                <label className="flex items-center justify-between text-xs text-zinc-300 cursor-pointer">
                  <span>ធូលីអណ្តែតក្នុងខ្យល់</span>
                  <input
                    type="checkbox"
                    checked={settings.dustParticles}
                    onChange={(e) => onUpdateSettings({ dustParticles: e.target.checked })}
                    className="accent-rose-600 w-4 h-4"
                  />
                </label>
                <label className="flex items-center justify-between text-xs text-zinc-300 cursor-pointer">
                  <span>របារខ្មៅភាពយន្ត (Letterbox 16:9)</span>
                  <input
                    type="checkbox"
                    checked={settings.letterbox}
                    onChange={(e) => onUpdateSettings({ letterbox: e.target.checked })}
                    className="accent-rose-600 w-4 h-4"
                  />
                </label>
              </div>
            </div>
          </>
        )}
      </div>
    </aside>
  );
};
