import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Clapperboard,
  Copy,
  Download,
  ExternalLink,
  Eye,
  Film,
  Info,
  Loader2,
  Lock,
  MapPin,
  Mic,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import type {
  ProductionBible,
  SlideItem,
  StoryGenre,
  VisualQcResult,
} from '../types/studio';
import {
  buildProductionMarkdown,
  deriveProductionBibleFromSlides,
  ensureShotProductionSheet,
  runAutomaticQc,
} from '../utils/productionQc';

const REF_PANEL_BG_POS: Record<number, string> = {
  0: 'bg-[position:0%_14%]',
  1: 'bg-[position:33.33%_14%]',
  2: 'bg-[position:66.66%_14%]',
  3: 'bg-[position:100%_14%]',
};

type StudioTab = 'characters' | 'locations' | 'shots' | 'qc';

interface ProductionStudioModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  genre: StoryGenre;
  slides: SlideItem[];
  productionBible: ProductionBible | null;
  characterPortraits: Record<string, string>;
  voicedSlideIds: Record<string, number>;
  storyNarrationDuration: number | null;
  regeneratingSlideId: string | null;
  visualQcMap: Record<string, VisualQcResult>;
  isRunningVisualQc: boolean;
  visualQcProgress: { current: number; total: number; stage: string } | null;
  visualQcError: string | null;
  onJumpToSlide: (index: number) => void;
  onRegenerateShot: (index: number, qcIssues: string[], customNote?: string) => Promise<void>;
  onVisualCheckSingleShot: (index: number, autoFix?: boolean) => Promise<void>;
  onRunVisualQcAll: (autoFix: boolean) => Promise<void>;
  onGenerateAllVoices: () => void;
  onApplyCharacterReferences?: () => void;
}

export const ProductionStudioModal: React.FC<ProductionStudioModalProps> = ({
  isOpen,
  onClose,
  title,
  genre,
  slides,
  productionBible,
  characterPortraits,
  voicedSlideIds,
  storyNarrationDuration,
  regeneratingSlideId,
  visualQcMap,
  isRunningVisualQc,
  visualQcProgress,
  visualQcError,
  onJumpToSlide,
  onRegenerateShot,
  onVisualCheckSingleShot,
  onRunVisualQcAll,
  onGenerateAllVoices,
  onApplyCharacterReferences,
}) => {
  const [activeTab, setActiveTab] = useState<StudioTab>('shots');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [selectedShotIdx, setSelectedShotIdx] = useState<number>(0);
  const [refsAppliedFlash, setRefsAppliedFlash] = useState(false);

  const effectiveBible = useMemo(
    () => productionBible || deriveProductionBibleFromSlides(slides, title, genre),
    [productionBible, slides, title, genre]
  );

  const qcReports = useMemo(
    () =>
      runAutomaticQc(slides, effectiveBible, voicedSlideIds, storyNarrationDuration, visualQcMap),
    [slides, effectiveBible, voicedSlideIds, storyNarrationDuration, visualQcMap]
  );

  const totalPassedShots = useMemo(
    () => qcReports.filter((r) => r.passed).length,
    [qcReports]
  );

  const totalDuration = useMemo(
    () => slides.reduce((sum, s) => sum + s.duration, 0),
    [slides]
  );

  if (!isOpen) return null;

  const copyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey((cur) => (cur === key ? null : cur)), 1800);
    } catch {
      // Clipboard blocked in sandbox fallback
    }
  };

  const downloadFile = (filename: string, content: string, mime: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleDownloadMarkdown = () => {
    const md = buildProductionMarkdown(effectiveBible, slides, qcReports);
    downloadFile('3d-animation-production-book.md', md, 'text/markdown;charset=utf-8');
  };

  const handleDownloadJson = () => {
    const payload = {
      productionBible: effectiveBible,
      shots: slides.map((s, idx) => ({
        sceneNumber: idx + 1,
        duration: s.duration,
        sceneId: s.sceneId,
        speaker: s.characterName || '',
        fullDialogue: s.text,
        characterAction: s.characterAction,
        secondaryAction: s.secondaryAction,
        cameraShot: s.cameraShot,
        stageDirection: s.stageDirection,
        production: ensureShotProductionSheet(s, idx, effectiveBible),
        qc: qcReports[idx],
      })),
    };
    downloadFile(
      '3d-animation-production-package.json',
      JSON.stringify(payload, null, 2),
      'application/json;charset=utf-8'
    );
  };

  const safeShotIdx = Math.min(selectedShotIdx, Math.max(0, slides.length - 1));
  const activeShotSlide = slides[safeShotIdx];
  const activeShotProd = activeShotSlide
    ? ensureShotProductionSheet(activeShotSlide, safeShotIdx, effectiveBible)
    : null;
  const activeShotQc = qcReports[safeShotIdx];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="ប្លង់ផលិតកម្មភាពយន្ត 3D និង QC"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-2 sm:p-5"
    >
      <div className="w-full max-w-6xl h-[92dvh] flex flex-col bg-[#0D0D12] border border-white/[0.1] rounded-xl overflow-hidden shadow-2xl">
        {/* Clean Header */}
        <div className="flex items-center justify-between gap-4 px-5 py-3.5 border-b border-white/[0.08] bg-[#101016] shrink-0">
          <div className="min-w-0">
            <div className="flex items-center gap-2.5">
              <Clapperboard className="w-4 h-4 text-rose-500 shrink-0" />
              <h2 className="text-sm sm:text-base font-semibold text-white truncate">
                ប្លង់ផលិតកម្ម 3D Animation · {effectiveBible.title}
              </h2>
            </div>
            <div className="flex items-center gap-2 mt-0.5 text-xs text-zinc-400 font-mono-tabular">
              <span>{effectiveBible.characters.length} តួអង្គ</span>
              <span aria-hidden="true">·</span>
              <span>{effectiveBible.locations.length} ទីតាំង</span>
              <span aria-hidden="true">·</span>
              <span>{slides.length} ឈុត ({totalDuration.toFixed(1)}s)</span>
              <span aria-hidden="true">·</span>
              <span className={totalPassedShots === slides.length ? 'text-emerald-400' : 'text-amber-400'}>
                QC ឆ្លងកាត់ {totalPassedShots}/{slides.length}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleDownloadMarkdown}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-zinc-200 bg-white/[0.06] hover:bg-white/[0.12] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>ទាញយក .MD</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadJson}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-zinc-200 bg-white/[0.06] hover:bg-white/[0.12] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>JSON</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="បិទ"
              className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center text-zinc-400 hover:text-white rounded-lg hover:bg-white/[0.08] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Segmented Navigation Bar */}
        <div className="px-5 py-2.5 border-b border-white/[0.07] bg-[#0B0B10] flex items-center justify-between gap-3 overflow-x-auto shrink-0">
          <div className="flex items-center gap-1 p-1 bg-white/[0.04] rounded-lg">
            {(
              [
                { id: 'shots', label: `ប្លង់ឈុត & Prompts (${slides.length})`, icon: Film },
                { id: 'characters', label: `តួអង្គ & រូបយោង 3D (${effectiveBible.characters.length})`, icon: Users },
                { id: 'locations', label: `ទីតាំង & បរិយាកាស (${effectiveBible.locations.length})`, icon: MapPin },
                { id: 'qc', label: `ត្រួតពិនិត្យ QC (${totalPassedShots}/${slides.length})`, icon: ShieldCheck },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-white/[0.14] text-white'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Body Content */}
        <div className="flex-1 min-h-0 overflow-hidden flex flex-col">
          {/* TAB 1: CHARACTER PROFILES & 3D REFERENCE SHEETS */}
          {activeTab === 'characters' && (
            <div className="flex-1 overflow-y-auto p-5 space-y-5">
              {effectiveBible.characterCheckText && (
                <div className="rounded-lg border border-emerald-500/25 bg-emerald-500/[0.06] px-4 py-2.5 text-xs text-emerald-200">
                  {effectiveBible.characterCheckText}
                </div>
              )}
              {Boolean(effectiveBible.characterReferenceSheetUrl) && (
                <div className="rounded-xl bg-[#13131A] border border-amber-500/25 overflow-hidden">
                  <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 border-b border-white/[0.08] bg-amber-500/[0.06]">
                    <div className="flex items-center gap-2 text-xs font-semibold text-amber-200">
                      <Lock className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        រូបយោងតួអង្គ 3D មេទាំង {effectiveBible.characters.length} (Locked Character Reference Sheet)
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[11px] text-zinc-300">
                        រក្សាមុខ សក់ សម្លៀកបំពាក់ និង Character ID ដូចគ្នាគ្រប់ Scene
                      </span>
                      {onApplyCharacterReferences && (
                        <button
                          type="button"
                          onClick={() => {
                            onApplyCharacterReferences();
                            setRefsAppliedFlash(true);
                            setTimeout(() => setRefsAppliedFlash(false), 2400);
                          }}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-semibold bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 border border-amber-400/40 transition-colors cursor-pointer"
                        >
                          {refsAppliedFlash ? (
                            <>
                              <Check className="w-3 h-3 text-emerald-300" />
                              <span>បានអនុវត្តលើ 3D Rig & គ្រប់ Scene!</span>
                            </>
                          ) : (
                            <>
                              <RefreshCw className="w-3 h-3" />
                              <span>អនុវត្តរូបយោងលើ 3D Rig & គ្រប់ Scene</span>
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="bg-black">
                    <img
                      src={effectiveBible.characterReferenceSheetUrl}
                      alt="Official 4-Character 3D Reference Sheet"
                      onError={(e) => {
                        e.currentTarget.style.display = 'none';
                      }}
                      className="w-full max-h-64 object-contain mx-auto"
                    />
                  </div>
                </div>
              )}

              {effectiveBible.characters.length === 0 ? (
                <div className="py-16 text-center text-sm text-zinc-400">
                  មិនទាន់មានតួអង្គត្រូវបានកំណត់នៅឡើយទេ។ សូមប្រើ «សរសេរ Script» ដើម្បីបង្កើត Character Bible ស្វ័យប្រវត្តិ។
                </div>
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  {effectiveBible.characters.map((ch) => {
                    const portrait = ch.portraitDataUrl || characterPortraits[ch.id];
                    const promptKey = `char-ref-${ch.id}`;
                    const hasRefCrop =
                      Boolean(ch.referenceImageUrl) && typeof ch.referenceCropIndex === 'number';
                    const linkedSceneNumbers = slides
                      .map((s, sIdx) => {
                        const pId = s.characterId || s.characterAppearance?.id;
                        const sId = s.secondaryCharacterId || s.secondaryAppearance?.id;
                        const tId = s.tertiaryCharacterId || s.tertiaryAppearance?.id;
                        return pId === ch.id || sId === ch.id || tId === ch.id ? sIdx + 1 : null;
                      })
                      .filter((n): n is number => n !== null);

                    return (
                      <div
                        key={ch.id}
                        className="p-4 rounded-xl bg-[#13131A] border border-white/[0.08] flex flex-col sm:flex-row gap-4"
                      >
                        {/* Character Reference Panel + Live Rendered 3D Portrait */}
                        <div className="flex sm:flex-col gap-2 shrink-0">
                          {hasRefCrop && (
                            <div className="w-28 h-28 sm:w-32 sm:h-32 rounded-lg overflow-hidden border border-amber-400/40 bg-[#0B0B10] relative">
                              <div
                                aria-hidden="true"
                                className="w-full h-full flex items-center justify-center text-3xl font-bold text-white"
                                style={{
                                  backgroundColor: ch.appearance?.primaryColor || '#B45309',
                                }}
                              >
                                {ch.name.slice(0, 1)}
                              </div>
                              <span className="absolute bottom-1 left-1 px-1.5 py-0.5 rounded bg-black/80 text-[9px] font-medium text-amber-200">
                                Reference
                              </span>
                            </div>
                          )}

                          <div
                            className={`${
                              hasRefCrop ? 'w-28 h-28 sm:w-32 sm:h-28' : 'w-32 h-32 sm:w-36 sm:h-36'
                            } shrink-0 rounded-lg overflow-hidden border border-white/[0.1] bg-[#161A26] flex items-center justify-center relative`}
                          >
                            {portrait ? (
                              <img
                                src={portrait}
                                alt={`3D Reference ${ch.name}`}
                                referrerPolicy="no-referrer"
                                onError={(e) => {
                                  e.currentTarget.style.display = 'none';
                                }}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <div className="flex flex-col items-center justify-center text-center p-2 text-zinc-400">
                                <Users className="w-6 h-6 mb-1 text-zinc-500" />
                                <span className="text-[11px]">{ch.name}</span>
                              </div>
                            )}
                            <span className="absolute bottom-1 left-1 px-1.5 py-0.5 rounded bg-black/75 text-[9px] font-medium text-zinc-200">
                              3D Rig
                            </span>
                          </div>
                        </div>

                        {/* Character Profile Fields */}
                        <div className="flex-1 min-w-0 space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5 min-w-0">
                              {ch.lockedIdentity && (
                                <Lock className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                              )}
                              <h3 className="text-sm font-semibold text-white truncate">
                                {ch.name}
                              </h3>
                            </div>
                            <span className="px-2 py-0.5 rounded bg-white/[0.06] border border-white/[0.08] text-[10px] font-mono text-amber-300 shrink-0">
                              {ch.id}
                            </span>
                          </div>
                          <div className="text-xs text-zinc-400">
                            {ch.age} · {ch.gender} · {ch.skinTone}
                          </div>
                          <dl className="grid grid-cols-1 gap-1 text-xs text-zinc-300">
                            <div>
                              <span className="text-zinc-500">ទម្រង់មុខ៖ </span>
                              {ch.faceDescription}
                            </div>
                            <div>
                              <span className="text-zinc-500">ម៉ូដសក់៖ </span>
                              {ch.hairstyle}
                            </div>
                            <div>
                              <span className="text-zinc-500">សម្លៀកបំពាក់៖ </span>
                              {ch.clothing}
                            </div>
                            <div>
                              <span className="text-zinc-500">រូបរាង & អត្តចរិត៖ </span>
                              {ch.bodyProportions} — {ch.personality}
                            </div>
                          </dl>

                          {/* Linked Scenes for this exact Character ID */}
                          <div className="pt-1.5 space-y-1">
                            <span className="text-[11px] font-medium text-zinc-400 block">
                              ឈុតដែលបានភ្ជាប់ Character ID នេះ ({linkedSceneNumbers.length} ឈុត)៖
                            </span>
                            <div className="flex flex-wrap gap-1">
                              {linkedSceneNumbers.length > 0 ? (
                                linkedSceneNumbers.map((sceneNum) => (
                                  <button
                                    key={`${ch.id}-scene-${sceneNum}`}
                                    type="button"
                                    onClick={() => {
                                      onJumpToSlide(sceneNum - 1);
                                      onClose();
                                    }}
                                    className="px-2 py-0.5 rounded bg-white/[0.06] hover:bg-rose-500/25 border border-white/[0.08] text-[10px] font-mono text-zinc-200 transition-colors cursor-pointer"
                                  >
                                    Scene {String(sceneNum).padStart(2, '0')}
                                  </button>
                                ))
                              ) : (
                                <span className="text-[11px] text-zinc-500">មិនទាន់ភ្ជាប់ឈុត</span>
                              )}
                            </div>
                          </div>

                          <div className="pt-2 border-t border-white/[0.06] space-y-1.5">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[11px] font-medium text-zinc-400">
                                3D Reference Sheet Prompt
                              </span>
                              <button
                                type="button"
                                onClick={() => copyText(promptKey, ch.referencePrompt)}
                                className="inline-flex items-center gap-1 text-[11px] text-rose-400 hover:text-rose-300 cursor-pointer"
                              >
                                {copiedKey === promptKey ? (
                                  <>
                                    <Check className="w-3 h-3" />
                                    <span>បានចម្លង</span>
                                  </>
                                ) : (
                                  <>
                                    <Copy className="w-3 h-3" />
                                    <span>ចម្លង Prompt</span>
                                  </>
                                )}
                              </button>
                            </div>
                            <p className="text-[11px] text-zinc-400 leading-relaxed line-clamp-3">
                              {ch.referencePrompt}
                            </p>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* TAB 2: LOCATIONS & CONTINUITY */}
          {activeTab === 'locations' && (
            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {effectiveBible.locations.map((loc) => {
                  const usedScenes = slides
                    .map((s, idx) => (s.sceneId === loc.sceneId ? idx + 1 : null))
                    .filter((n): n is number => n !== null);
                  return (
                    <div
                      key={loc.id}
                      className="p-4 rounded-xl bg-[#13131A] border border-white/[0.08] space-y-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-sm font-semibold text-white truncate">
                          {loc.name}
                        </h3>
                        <span className="text-[11px] font-mono-tabular text-zinc-400 shrink-0">
                          {loc.sceneId}
                        </span>
                      </div>
                      <p className="text-xs text-zinc-300 leading-relaxed">
                        {loc.description}
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 border-t border-white/[0.06] text-xs">
                        <div>
                          <span className="text-zinc-500 block">ពន្លឺ និងស្រមោល (Lighting)</span>
                          <span className="text-zinc-200">{loc.lighting}</span>
                        </div>
                        <div>
                          <span className="text-zinc-500 block">បរិយាកាស (Atmosphere)</span>
                          <span className="text-zinc-200">{loc.atmosphere}</span>
                        </div>
                      </div>
                      <div className="text-[11px] text-zinc-400 font-mono-tabular pt-1">
                        ប្រើក្នុងឈុត៖ {usedScenes.length > 0 ? usedScenes.map((n) => `#${n}`).join(', ') : '—'}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 3: CHRONOLOGICAL SHOTS & 16-FIELD AUTOMATION PROMPTS */}
          {activeTab === 'shots' && (
            <div className="flex-1 min-h-0 flex flex-col lg:flex-row">
              {/* Left chronological shot rail */}
              <div className="w-full lg:w-72 border-b lg:border-b-0 lg:border-r border-white/[0.08] overflow-y-auto max-h-48 lg:max-h-none bg-[#0B0B10] divide-y divide-white/[0.05]">
                {slides.map((s, idx) => {
                  const prod = ensureShotProductionSheet(s, idx, effectiveBible);
                  const qc = qcReports[idx];
                  const selected = idx === safeShotIdx;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setSelectedShotIdx(idx)}
                      className={`w-full text-left px-4 py-3 transition-colors cursor-pointer ${
                        selected
                          ? 'bg-white/[0.09] text-white'
                          : 'text-zinc-300 hover:bg-white/[0.04]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-mono-tabular font-semibold text-rose-400">
                          ឈុត {String(idx + 1).padStart(2, '0')}
                        </span>
                        <span className="font-mono-tabular text-[11px] text-zinc-400">
                          {s.duration.toFixed(1)}s · QC {qc.passCount}/{qc.totalChecks}
                        </span>
                      </div>
                      <div className="text-xs font-medium text-zinc-100 truncate mt-0.5">
                        {prod.sceneTitle}
                      </div>
                      <div className="text-[11px] text-zinc-400 truncate mt-0.5">
                        {prod.location} · {s.characterName || '—'}
                      </div>
                      {(s.characterId || s.secondaryCharacterId || s.tertiaryCharacterId) && (
                        <div className="text-[9px] font-mono text-amber-300/85 truncate mt-0.5">
                          {[s.characterId, s.secondaryCharacterId, s.tertiaryCharacterId]
                            .filter(Boolean)
                            .join(' + ')}
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Right 16-field detailed production sheet */}
              {activeShotSlide && activeShotProd && activeShotQc && (
                <div className="flex-1 overflow-y-auto p-5 space-y-5">
                  <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-white/[0.08]">
                    <div className="min-w-0">
                      <div className="text-xs text-zinc-400 font-mono-tabular">
                        Scene {String(activeShotProd.sceneNumber).padStart(2, '0')} · {activeShotSlide.duration.toFixed(1)}s · {activeShotProd.location}
                      </div>
                      <h3 className="text-base font-semibold text-white mt-0.5">
                        {activeShotProd.sceneTitle}
                      </h3>
                      {(activeShotSlide.characterId ||
                        activeShotSlide.secondaryCharacterId ||
                        activeShotSlide.tertiaryCharacterId ||
                        activeShotSlide.speakerRole === 'narrator') && (
                        <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                          {activeShotSlide.speakerRole === 'narrator' && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-sky-500/15 border border-sky-400/30 text-[10px] font-medium text-sky-200">
                              <Mic className="w-2.5 h-2.5" />
                              Narrator Audio Only
                            </span>
                          )}
                          {activeShotSlide.characterId && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-500/15 border border-amber-400/30 text-[10px] font-mono text-amber-200">
                              <Lock className="w-2.5 h-2.5" />
                              {activeShotSlide.characterId}
                            </span>
                          )}
                          {activeShotSlide.secondaryCharacterId && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white/[0.06] border border-white/[0.12] text-[10px] font-mono text-zinc-200">
                              #2: {activeShotSlide.secondaryCharacterId}
                            </span>
                          )}
                          {activeShotSlide.tertiaryCharacterId && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white/[0.06] border border-white/[0.12] text-[10px] font-mono text-zinc-200">
                              #3: {activeShotSlide.tertiaryCharacterId}
                            </span>
                          )}
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          onJumpToSlide(safeShotIdx);
                          onClose();
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-zinc-200 bg-white/[0.08] hover:bg-white/[0.14] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>មើលលើឆាក 3D</span>
                      </button>

                      <button
                        type="button"
                        disabled={regeneratingSlideId !== null}
                        onClick={() =>
                          onRegenerateShot(
                            safeShotIdx,
                            activeShotQc.checks
                              .filter((c) => c.status === 'warn')
                              .map((c) => `${c.label}: ${c.detail}`)
                          )
                        }
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-500 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                      >
                        {regeneratingSlideId === activeShotSlide.id ? (
                          <>
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            <span>កំពុង Regenerate...</span>
                          </>
                        ) : (
                          <>
                            <RefreshCw className="w-3.5 h-3.5" />
                            <span>Regenerate ឈុតនេះ (AI)</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Exact Original Dialogue */}
                  <div className="p-3.5 rounded-lg bg-[#14141C] border border-white/[0.08] space-y-1">
                    <div className="text-[11px] font-medium text-zinc-400">
                      ពាក្យសន្ទនា / អត្ថបទដើមពេញលេញ (Full Dialogue — Speaker: {activeShotSlide.characterName || '—'})
                    </div>
                    <p className="text-sm text-white leading-relaxed">
                      {activeShotSlide.text}
                    </p>
                  </div>

                  {/* Structured Production Fields Grid */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                    <div className="p-3 rounded-lg bg-[#121218] border border-white/[0.06] space-y-1">
                      <span className="text-zinc-400 block">តួអង្គក្នុងឈុត (Characters Present)</span>
                      <span className="text-zinc-100">
                        {activeShotProd.charactersPresent.join(', ') || 'បរិយាកាសសុទ្ធ'}
                      </span>
                    </div>
                    <div className="p-3 rounded-lg bg-[#121218] border border-white/[0.06] space-y-1">
                      <span className="text-zinc-400 block">ទីតាំង (Location & Continuity)</span>
                      <span className="text-zinc-100">
                        {activeShotProd.location} ({activeShotSlide.sceneId})
                      </span>
                    </div>
                    <div className="p-3 rounded-lg bg-[#121218] border border-white/[0.06] space-y-1">
                      <span className="text-zinc-400 block">សកម្មភាពតួអង្គ (Character Actions)</span>
                      <span className="text-zinc-100">{activeShotProd.characterActions}</span>
                    </div>
                    <div className="p-3 rounded-lg bg-[#121218] border border-white/[0.06] space-y-1">
                      <span className="text-zinc-400 block">ទឹកមុខ និងអារម្មណ៍ (Facial Expressions)</span>
                      <span className="text-zinc-100">{activeShotProd.facialExpressions}</span>
                    </div>
                    <div className="p-3 rounded-lg bg-[#121218] border border-white/[0.06] space-y-1">
                      <span className="text-zinc-400 block">មុំ និងចលនាកាមេរ៉ា (Camera Angle & Movement)</span>
                      <span className="text-zinc-100">
                        {activeShotProd.cameraAngle} · {activeShotProd.cameraMovement}
                      </span>
                    </div>
                    <div className="p-3 rounded-lg bg-[#121218] border border-white/[0.06] space-y-1">
                      <span className="text-zinc-400 block">ពន្លឺ និងសំឡេង (Lighting & Sound Effects)</span>
                      <span className="text-zinc-100">
                        {activeShotProd.lighting} · {activeShotProd.soundEffects}
                      </span>
                    </div>
                    <div className="md:col-span-2 p-3 rounded-lg bg-[#121218] border border-white/[0.06] space-y-1">
                      <span className="text-zinc-400 block">បរិយាកាសផ្ទៃខាងក្រោយ (Background Description)</span>
                      <span className="text-zinc-100">{activeShotProd.backgroundDescription}</span>
                    </div>
                  </div>

                  {/* Image Prompt, Image-to-Video Prompt & Negative Prompt */}
                  <div className="space-y-3">
                    {(
                      [
                        {
                          key: `img-${activeShotSlide.id}`,
                          title: 'Image Generation Prompt (តាម Script ឈុតនេះ)',
                          value: activeShotProd.imagePrompt,
                        },
                        {
                          key: `i2v-${activeShotSlide.id}`,
                          title: 'Image-to-Video Animation Prompt (Motion + Lip-Sync + Camera)',
                          value: activeShotProd.imageToVideoPrompt,
                        },
                        {
                          key: `neg-${activeShotSlide.id}`,
                          title: 'Negative Prompt (Consistency Guard)',
                          value: activeShotProd.negativePrompt,
                        },
                      ] as const
                    ).map((box) => (
                      <div
                        key={box.key}
                        className="p-3.5 rounded-lg bg-[#121219] border border-white/[0.08] space-y-1.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-medium text-zinc-300">
                            {box.title}
                          </span>
                          <button
                            type="button"
                            onClick={() => copyText(box.key, box.value)}
                            className="inline-flex items-center gap-1 text-xs text-rose-400 hover:text-rose-300 cursor-pointer"
                          >
                            {copiedKey === box.key ? (
                              <>
                                <Check className="w-3.5 h-3.5" />
                                <span>បានចម្លង</span>
                              </>
                            ) : (
                              <>
                                <Copy className="w-3.5 h-3.5" />
                                <span>ចម្លង</span>
                              </>
                            )}
                          </button>
                        </div>
                        <p className="text-xs text-zinc-300 leading-relaxed font-mono">
                          {box.value}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 4: AUTOMATIC QUALITY CONTROL + MANUAL VISUAL QC (NO KEY) */}
          {activeTab === 'qc' && (
            <div className="flex-1 overflow-y-auto p-5 space-y-5">
              {/* Summary & Manual Visual QC Control Bar */}
              <div className="p-4 rounded-xl bg-[#13131A] border border-white/[0.08] space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <div className="text-sm font-semibold text-white">
                      ត្រួតពិនិត្យគុណភាពរូបភាព 3D & ចលនាស្វ័យប្រវត្តិ (Visual Quality Control)
                    </div>
                    <div className="text-xs text-zinc-400 font-mono-tabular">
                      QC មូលដ្ឋាន៖ {totalPassedShots}/{slides.length} ឈុត · ពិនិត្យរូបដោយដៃ (មិនប្រើ key)៖ {Object.keys(visualQcMap).length}/{slides.length} ឈុត
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={isRunningVisualQc || regeneratingSlideId !== null}
                      onClick={() => onRunVisualQcAll(false)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-zinc-100 bg-white/[0.08] hover:bg-white/[0.14] disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                    >
                      {isRunningVisualQc ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-sky-400" />
                      ) : (
                        <Eye className="w-3.5 h-3.5 text-sky-400" />
                      )}
                      <span>ពិនិត្យរូប 3D ដោយដៃ</span>
                    </button>
                    <button
                      type="button"
                      disabled={isRunningVisualQc || regeneratingSlideId !== null}
                      onClick={() => onRunVisualQcAll(true)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-500 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                    >
                      {isRunningVisualQc ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Sparkles className="w-3.5 h-3.5" />
                      )}
                      <span>ពិនិត្យ & ជួសជុលស្វ័យប្រវត្តិ (Auto-Fix)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onGenerateAllVoices();
                        onClose();
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-zinc-200 bg-white/[0.06] hover:bg-white/[0.12] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                    >
                      <Mic className="w-3.5 h-3.5 text-rose-400" />
                      <span>បង្កើតសំឡេង Sync</span>
                    </button>
                  </div>
                </div>

                {visualQcProgress && (
                  <div className="flex items-center gap-2.5 px-3 py-2 rounded-lg bg-sky-500/10 border border-sky-400/20 text-xs text-sky-200">
                    <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                    <span className="font-medium">{visualQcProgress.stage}</span>
                  </div>
                )}

                {visualQcError && (
                  <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-rose-500/10 border border-rose-400/25 text-xs text-rose-200">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                    <span>{visualQcError}</span>
                  </div>
                )}
              </div>

              {/* Per-shot QC & Visual Proof */}
              <div className="space-y-3">
                {qcReports.map((report, idx) => {
                  const slide = slides[idx];
                  const visualQc = visualQcMap[slide.id];
                  const warnIssues = [
                    ...report.checks
                      .filter((c) => c.status === 'warn')
                      .map((c) => `${c.label}: ${c.detail}`),
                    ...(visualQc?.mismatches || []),
                  ];
                  const hasCustomMotion = Boolean(slide.stageDirection?.primary?.customMotion);
                  const hasCustomProp = Boolean(slide.stageDirection?.primary?.customProp);

                  return (
                    <div
                      key={report.slideId}
                      className="p-4 rounded-xl bg-[#121218] border border-white/[0.07] space-y-3"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          {report.passed && (!visualQc || visualQc.matchesScript) ? (
                            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                          ) : (
                            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
                          )}
                          <span className="text-xs font-semibold text-white font-mono-tabular">
                            ឈុត {String(report.sceneNumber).padStart(2, '0')}
                          </span>
                          <span className="text-xs text-zinc-400 truncate">
                            {slide.text.slice(0, 72)}
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          <span className="text-xs font-mono-tabular text-zinc-400">
                            {report.passCount}/{report.totalChecks}
                            {visualQc ? ' · មិនទាន់ផ្ទៀងផ្ទាត់' : ''}
                          </span>
                          <button
                            type="button"
                            disabled={isRunningVisualQc || regeneratingSlideId !== null}
                            onClick={() => onVisualCheckSingleShot(idx, false)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-zinc-200 bg-white/[0.07] hover:bg-white/[0.14] disabled:opacity-50 rounded-md transition-colors whitespace-nowrap cursor-pointer"
                          >
                            <Eye className="w-3 h-3 text-sky-400" />
                            <span>ពិនិត្យរូប 3D</span>
                          </button>
                          {(!report.passed || (visualQc && !visualQc.matchesScript)) && (
                            <button
                              type="button"
                              disabled={isRunningVisualQc || regeneratingSlideId !== null}
                              onClick={() =>
                                visualQc && !visualQc.matchesScript
                                  ? onVisualCheckSingleShot(idx, true)
                                  : onRegenerateShot(idx, warnIssues, visualQc?.autoFixDirective)
                              }
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-white bg-rose-600 hover:bg-rose-500 disabled:opacity-50 rounded-md transition-colors whitespace-nowrap cursor-pointer"
                            >
                              {regeneratingSlideId === slide.id ? (
                                <Loader2 className="w-3 h-3 animate-spin" />
                              ) : (
                                <RefreshCw className="w-3 h-3" />
                              )}
                              <span>ជួសជុល & ពិនិត្យម្តងទៀត</span>
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Universal 3D Acting Engine telemetry line (when dynamic skeletal motion or procedural prop is active) */}
                      {(hasCustomMotion || hasCustomProp) && (
                        <div className="text-[11px] text-zinc-400 flex flex-wrap items-center gap-3 px-2.5 py-1.5 rounded-md bg-white/[0.03] border border-white/[0.06]">
                          {hasCustomMotion && (
                            <span>
                              Universal 3D Motion៖{' '}
                              <strong className="text-zinc-200">
                                {slide.stageDirection?.primary?.customMotion?.label || 'Dynamic Keyframe'}
                              </strong>
                            </span>
                          )}
                          {hasCustomProp && (
                            <span>
                              Procedural 3D Prop៖{' '}
                              <strong className="text-zinc-200">
                                {slide.stageDirection?.primary?.customProp?.name}
                              </strong>
                            </span>
                          )}
                        </div>
                      )}

                      {/* Manual inspection proof (rendered frame + notes) */}
                      {visualQc && (
                        <div className="grid grid-cols-1 md:grid-cols-[200px_1fr] gap-3 p-3 rounded-lg bg-[#0B0B10] border border-white/[0.08]">
                          <div className="space-y-1.5">
                            <div className="aspect-video w-full rounded-md overflow-hidden border border-white/[0.1] bg-black">
                              <img
                                src={visualQc.snapshotUrl}
                                alt={`Rendered 3D frame shot ${report.sceneNumber}`}
                                className="w-full h-full object-cover"
                              />
                            </div>
                            <div className="flex items-center justify-between text-[11px] font-mono-tabular">
                              <span
                                className={
                                  visualQc.matchesScript
                                    ? 'text-emerald-400 font-semibold'
                                    : 'text-amber-400 font-semibold'
                                }
                              >
                                {visualQc.matchesScript ? 'ឆ្លងកាត់' : 'ពិនិត្យដោយភ្នែក'}
                              </span>
                              <span className="text-zinc-300">{visualQc.visualScore}/100</span>
                            </div>
                            <div className="flex items-center justify-between text-[10px] font-mono-tabular px-2 py-1 rounded bg-white/[0.04] border border-white/[0.08]">
                              <span
                                className={
                                  visualQc.referenceChecked && visualQc.identityPassed
                                    ? 'text-emerald-300 font-medium'
                                    : 'text-amber-300 font-medium'
                                }
                              >
                                {visualQc.referenceChecked
                                  ? visualQc.identityPassed
                                    ? 'Identity: PASS'
                                    : 'Identity: FAIL'
                                  : 'Identity: UNCHECKED'}
                              </span>
                              <span className="text-zinc-300">{visualQc.identityScore}/100</span>
                            </div>
                          </div>

                          <div className="space-y-2 text-xs">
                            <div>
                              <span className="text-zinc-500 block text-[11px]">
                                ចំណាំពិនិត្យរូប 3D (មិនប្រើ key)៖
                              </span>
                              <p className="text-zinc-200 leading-relaxed mt-0.5">
                                {visualQc.observedScene}
                              </p>
                            </div>

                            {(visualQc.actorCheck || visualQc.lipSyncCheck) && (
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[11px]">
                                {visualQc.actorCheck && (
                                  <div className="px-2 py-1 rounded bg-white/[0.03] border border-white/[0.06] text-zinc-300">
                                    <span className="text-zinc-500">Actor Check៖ </span>
                                    {visualQc.actorCheck}
                                  </div>
                                )}
                                {visualQc.lipSyncCheck && (
                                  <div className="px-2 py-1 rounded bg-white/[0.03] border border-white/[0.06] text-zinc-300">
                                    <span className="text-zinc-500">Lip-Sync៖ </span>
                                    {visualQc.lipSyncCheck}
                                  </div>
                                )}
                              </div>
                            )}

                            {visualQc.mismatches.length > 0 && (
                              <div className="space-y-1">
                                <span className="text-amber-400 block text-[11px] font-medium">
                                  ចំណុចមិនត្រូវគ្នាដែលត្រូវកែ៖
                                </span>
                                <ul className="list-disc pl-4 text-[11px] text-amber-200/90 space-y-0.5">
                                  {visualQc.mismatches.map((m, mIdx) => (
                                    <li key={mIdx}>{m}</li>
                                  ))}
                                </ul>
                              </div>
                            )}
                          </div>
                        </div>
                      )}

                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                        {report.checks.map((chk) => (
                          <div
                            key={chk.key}
                            className="p-2.5 rounded-lg bg-[#0C0C11] border border-white/[0.06] text-[11px] space-y-0.5"
                          >
                            <div className="flex items-center gap-1.5 font-medium">
                              {chk.status === 'pass' ? (
                                <Check className="w-3 h-3 text-emerald-400 shrink-0" />
                              ) : (
                                <AlertTriangle className="w-3 h-3 text-amber-400 shrink-0" />
                              )}
                              <span className={chk.status === 'pass' ? 'text-zinc-200' : 'text-amber-300'}>
                                {chk.label}
                              </span>
                            </div>
                            <p className="text-zinc-400 leading-snug">{chk.detail}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Honest Platform Capabilities & Limitations Disclosure */}
              <div className="p-4 rounded-xl bg-[#11131B] border border-white/[0.1] space-y-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-zinc-100">
                  <Info className="w-4 h-4 text-sky-400 shrink-0" />
                  <span>តម្លាភាពនៃសមត្ថភាពប្រព័ន្ធ (Platform Capabilities & Limitations)</span>
                </div>
                <ul className="text-xs text-zinc-300 space-y-1.5 leading-relaxed list-disc pl-5">
                  <li>
                    <strong className="text-white">រូបតាម Script + Visual QC៖</strong> មាន Gemini key = រូបដូចមនុស្សប្ដូរតាមឈុត និង Gemini ពិនិត្យរូប; គ្មាន key = រូប Free និងពិនិត្យដោយភ្នែក។ បន្ថែមពីលើចលនា 3D ដែលបានកំណត់ជាមុន ប្រព័ន្ធឥឡូវមានម៉ាស៊ីន <span className="text-zinc-100">Parametric Skeletal Keyframe Animation</span> (បង្កើតចលនាឆ្អឹងថ្មីៗតាម Script ដោយស្វ័យប្រវត្តិ) + <span className="text-zinc-100">Procedural 3D Prop Composer</span> (បង្កើតវត្ថុកាន់ថ្មីៗ) + <span className="text-zinc-100">Manual Visual QC</span> ដែលបង្ហាញរូបភាពពិតប្រាកដឱ្យពិនិត្យ និងជួសជុល (បង្កើតឈុតថ្មី) មុនបន្តទៅឈុតបន្ទាប់។ រូបភាពមានចលនាកាមេរ៉ា មិនមែនវីដេអូតួអង្គធ្វើចលនាពិតទេ។
                  </li>
                  <li>
                    <strong className="text-white">ដែនកំណត់នៃ Three.js ធៀបនឹង AI Video Diffusion៖</strong> Three.js អាចបង្កើតពិភព 3D, វត្ថុ និងចលនាឆ្អឹងស្វ័យប្រវត្តិបានលឿន និងឥតគិតថ្លៃក្នុង Browser ប៉ុន្តែសម្រាប់ចលនាមនុស្សកម្រិតភាពយន្តស្មុគស្មាញខ្លាំង (ដូចជាការបត់សម្លៀកបំពាក់ ឬទឹកហូរប្រាកដនិយម) ត្រូវការម៉ាស៊ីន AI Video Generation ខាងក្រៅ (ដូចជា Veo / Kling / Runway)។ ស្ទូឌីយោនេះបង្កើត <span className="text-zinc-100">Image Prompt, Image-to-Video Prompt និង Negative Prompt</span> ពេញលេញគ្រប់ឈុតរួចជាស្រេចសម្រាប់នាំទៅប្រើបន្ត។
                  </li>
                </ul>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
