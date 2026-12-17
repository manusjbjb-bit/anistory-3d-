import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  CloudLightning,
  Copy,
  FileText,
  Film,
  LayoutGrid,
  Mic,
  Moon,
  Plus,
  Scissors,
  Sparkles,
  Sun,
  Trash2,
  Trees,
  Volume2,
} from 'lucide-react';
import { ANIMATION_LABELS, CHARACTER_ARCHETYPES, SCENE_ASSETS } from '../data/storySlides';
import type { SlideItem } from '../types/studio';

interface SlideTimelineProps {
  slides: SlideItem[];
  activeSlideIndex: number;
  voicedSlideIds: Record<string, number>;
  onSelectSlide: (index: number) => void;
  onOpenScriptEditor: () => void;
  onAddSlide: () => void;
  onSplitSlide: () => void;
  onDuplicateSlide: () => void;
  onDeleteSlide: () => void;
  onMoveSlide: (direction: -1 | 1) => void;
}

export const SlideTimeline: React.FC<SlideTimelineProps> = ({
  slides,
  activeSlideIndex,
  voicedSlideIds,
  onSelectSlide,
  onOpenScriptEditor,
  onAddSlide,
  onSplitSlide,
  onDuplicateSlide,
  onDeleteSlide,
  onMoveSlide,
}) => {
  const activeCardRef = useRef<HTMLButtonElement | null>(null);
  // Thumbnails that failed to decode fall back to a clean placeholder
  // instead of the browser's broken-image icon.
  const [failedThumbs, setFailedThumbs] = useState<Set<string>>(new Set());
  const totalDuration = slides.reduce((sum, s) => sum + s.duration, 0);

  useEffect(() => {
    activeCardRef.current?.scrollIntoView({
      behavior: 'smooth',
      inline: 'center',
      block: 'nearest',
    });
  }, [activeSlideIndex]);

  const getSceneImage = (slide: SlideItem) => {
    const url = slide.customImageUrl || '';
    if (url.startsWith('data:image/') || url.startsWith('http')) return url;
    const found = SCENE_ASSETS.find((a) => a.id === slide.sceneId);
    return found?.src || '';
  };

  return (
    <section
      aria-label="បន្ទាត់ពេលវេលាស្លាយ"
      className="border-t border-white/[0.08] bg-[#0B0B0F] flex flex-col shrink-0"
    >
      {/* Timeline Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 px-3.5 sm:px-4 py-2.5 border-b border-white/[0.06]">
        <div className="flex items-center gap-2 text-xs text-zinc-400">
          <span className="font-medium text-zinc-200">បន្ទាត់កាត់តស្លាយ</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono-tabular">{slides.length} ស្លាយ</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono-tabular">សរុប {totalDuration.toFixed(1)} វិនាទី</span>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
          <button
            type="button"
            onClick={onOpenScriptEditor}
            className="inline-flex items-center gap-1.5 px-3 min-h-[40px] sm:min-h-[32px] text-xs font-medium text-rose-200 bg-rose-600/20 hover:bg-rose-600/30 border border-rose-500/40 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <FileText className="w-3.5 h-3.5 text-rose-400" />
            <span>សរសេរ Script រឿង</span>
          </button>

          <button
            type="button"
            onClick={onAddSlide}
            className="inline-flex items-center gap-1.5 px-3 min-h-[40px] sm:min-h-[32px] text-xs font-medium text-zinc-100 bg-white/[0.06] hover:bg-white/[0.11] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>បន្ថែមស្លាយ</span>
          </button>

          <button
            type="button"
            onClick={onSplitSlide}
            className="inline-flex items-center gap-1.5 px-3 min-h-[40px] sm:min-h-[32px] text-xs font-medium text-zinc-200 hover:text-white hover:bg-white/[0.08] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            title="កាត់បំបែកស្លាយបច្ចុប្បន្នជាពីរ"
          >
            <Scissors className="w-3.5 h-3.5" />
            <span>កាត់បំបែក</span>
          </button>

          <button
            type="button"
            onClick={onDuplicateSlide}
            className="inline-flex items-center gap-1.5 px-3 min-h-[40px] sm:min-h-[32px] text-xs font-medium text-zinc-200 hover:text-white hover:bg-white/[0.08] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Copy className="w-3.5 h-3.5" />
            <span>ចម្លង</span>
          </button>

          <div className="h-4 w-px bg-white/[0.1] mx-0.5 shrink-0" />

          <button
            type="button"
            onClick={() => onMoveSlide(-1)}
            disabled={activeSlideIndex <= 0}
            aria-label="រំកិលស្លាយទៅឆ្វេង"
            className="min-h-[40px] min-w-[40px] sm:min-h-[32px] sm:min-w-[32px] inline-flex items-center justify-center text-zinc-300 hover:text-white hover:bg-white/[0.08] disabled:opacity-30 disabled:pointer-events-none rounded-md transition-colors cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => onMoveSlide(1)}
            disabled={activeSlideIndex >= slides.length - 1}
            aria-label="រំកិលស្លាយទៅស្តាំ"
            className="min-h-[40px] min-w-[40px] sm:min-h-[32px] sm:min-w-[32px] inline-flex items-center justify-center text-zinc-300 hover:text-white hover:bg-white/[0.08] disabled:opacity-30 disabled:pointer-events-none rounded-md transition-colors cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onDeleteSlide}
            disabled={slides.length <= 1}
            aria-label="លុបស្លាយ"
            className="inline-flex items-center justify-center gap-1 px-2.5 min-h-[40px] sm:min-h-[32px] text-xs font-medium text-rose-400 hover:text-rose-300 hover:bg-rose-500/10 disabled:opacity-30 disabled:pointer-events-none rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">លុប</span>
          </button>
        </div>
      </div>

      {/* Horizontal Storyboard Filmstrip */}
      <div className="flex items-stretch gap-3 px-3.5 sm:px-4 py-3 overflow-x-auto snap-x">
        {slides.map((slide, idx) => {
          const isActive = idx === activeSlideIndex;
          const thumbSrc = getSceneImage(slide);
          const widthPx = Math.max(156, Math.min(230, Math.round(slide.duration * 30)));

          return (
            <button
              key={slide.id}
              ref={isActive ? activeCardRef : undefined}
              type="button"
              onClick={() => onSelectSlide(idx)}
              style={{ minWidth: `${widthPx}px`, width: `${widthPx}px` }}
              className={`group text-left rounded-lg overflow-hidden transition-all shrink-0 border cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 ${
                isActive
                  ? 'border-rose-500 bg-[#17171D]'
                  : 'border-white/[0.08] bg-[#111116] hover:border-white/[0.2]'
              }`}
            >
              {/* Thumbnail */}
              <div className="relative h-20 w-full bg-[#050507] overflow-hidden">
                {thumbSrc && !failedThumbs.has(`${slide.id}:${thumbSrc.slice(0, 64)}`) ? (
                  <img
                    src={thumbSrc}
                    alt={slide.kicker || `ស្លាយទី ${idx + 1}`}
                    referrerPolicy="no-referrer"
                    onError={() =>
                      setFailedThumbs((prev) =>
                        new Set(prev).add(`${slide.id}:${thumbSrc.slice(0, 64)}`)
                      )
                    }
                    className="w-full h-full object-cover opacity-80 group-hover:opacity-95 transition-opacity"
                  />
                ) : (
                  <div
                    className={`w-full h-full flex items-center justify-center ${
                      SCENE_ASSETS.find((s) => s.id === slide.sceneId)?.previewGradient ||
                      'bg-gradient-to-br from-zinc-950 to-zinc-900'
                    }`}
                  >
                    {slide.sceneId === 'warm-aurora' ? (
                      <Sun className="w-5 h-5 text-amber-300/85" />
                    ) : slide.sceneId === 'clean-corporate' ? (
                      <LayoutGrid className="w-5 h-5 text-sky-300/80" />
                    ) : slide.sceneId === 'starry-sky' ? (
                      <Sparkles className="w-5 h-5 text-indigo-300/85" />
                    ) : slide.sceneId === 'storm-night' ? (
                      <CloudLightning className="w-5 h-5 text-sky-300/80" />
                    ) : slide.sceneId === 'misty-forest' ? (
                      <Trees className="w-5 h-5 text-teal-300/75" />
                    ) : slide.sceneId === 'blood-eclipse' ? (
                      <Moon className="w-5 h-5 text-rose-400/85" />
                    ) : (
                      <span className="flex flex-col items-center gap-1 text-zinc-400">
                        <Film className="w-5 h-5 text-zinc-500" />
                        <span className="text-[10px]">ឈុត {idx + 1}</span>
                      </span>
                    )}
                  </div>
                )}

                <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-transparent" />

                <div className="absolute bottom-1.5 left-2 right-2 flex items-center justify-between text-[11px] text-zinc-200">
                  <span className="font-mono-tabular font-medium">
                    {String(idx + 1).padStart(2, '0')} · {slide.duration.toFixed(1)}s
                  </span>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {slide.imageProvider && slide.imageProvider !== 'user' && (
                      <span
                        title={slide.imageErrorNote || (slide.imageProvider === 'gemini' ? 'រូប Gemini' : 'រូប Free')}
                        className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${slide.imageProvider === 'gemini' ? 'bg-sky-500/80 text-white' : 'bg-amber-500/85 text-black'}`}
                      >
                        {slide.imageProvider === 'gemini' ? 'Gemini' : 'Free'}
                      </span>
                    )}
                    {Boolean(voicedSlideIds[slide.id]) && (
                      <Mic className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    )}
                    {slide.sfx !== 'none' && (
                      <Volume2 className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                    )}
                  </div>
                </div>
              </div>

              {/* Clean Text Preview & Character Cast */}
              <div className="px-2.5 py-2 space-y-1">
                <p className="text-xs text-zinc-100 line-clamp-1 font-medium leading-snug">
                  {slide.text}
                </p>
                <p className="text-[11px] text-zinc-400 truncate">
                  {slide.characterName ||
                    CHARACTER_ARCHETYPES[slide.characterArchetype || 'narrator'].shortKm}
                  {' · '}
                  <span className="text-zinc-500">
                    {ANIMATION_LABELS[slide.textAnimation]}
                  </span>
                </p>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
};
