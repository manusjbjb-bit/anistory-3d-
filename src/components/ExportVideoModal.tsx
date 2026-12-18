import React, { useEffect, useRef, useState } from 'react';
import { CheckCircle2, Download, Film, X } from 'lucide-react';
import type { AspectRatioMode, ProjectSettings, SlideItem } from '../types/studio';
import type { HorrorAudioEngine } from '../utils/audioEngine';
import { renderVideoFrame } from '../utils/canvasRenderer';
import type { Character3DRenderer } from '../utils/character3DEngine';

interface ExportVideoModalProps {
  isOpen: boolean;
  onClose: () => void;
  slides: SlideItem[];
  settings: ProjectSettings;
  images: Map<string, HTMLImageElement>;
  audioEngine: HorrorAudioEngine;
  character3D?: Character3DRenderer | null;
}

export const ExportVideoModal: React.FC<ExportVideoModalProps> = ({
  isOpen,
  onClose,
  slides,
  settings,
  images,
  audioEngine,
  character3D,
}) => {
  const [exportAspect, setExportAspect] = useState<AspectRatioMode>(settings.aspectRatio);
  const [includeAudio, setIncludeAudio] = useState(true);
  const [status, setStatus] = useState<'idle' | 'rendering' | 'done' | 'error'>('idle');
  const [progress, setProgress] = useState(0);
  const [currentSlideIdx, setCurrentSlideIdx] = useState(0);
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null);
  const [downloadExt, setDownloadExt] = useState('webm');
  const [errorMsg, setErrorMsg] = useState('');

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const cancelRef = useRef(false);
  const recorderRef = useRef<MediaRecorder | null>(null);

  useEffect(() => {
    setExportAspect(settings.aspectRatio);
  }, [settings.aspectRatio]);

  useEffect(() => {
    return () => {
      cancelRef.current = true;
      if (downloadUrl) {
        URL.revokeObjectURL(downloadUrl);
      }
    };
  }, [downloadUrl]);

  if (!isOpen) return null;

  const totalDuration = slides.reduce((acc, s) => acc + s.duration, 0);

  const handleClose = () => {
    cancelRef.current = true;
    if (recorderRef.current && recorderRef.current.state === 'recording') {
      recorderRef.current.stop();
    }
    audioEngine.stopStoryNarration();
    audioEngine.stopSlideVoice();
    audioEngine.stopAmbientDrone();
    audioEngine.stopCustomAudio();
    setStatus('idle');
    setProgress(0);
    onClose();
  };

  const startExport = () => {
    const canvas = canvasRef.current;
    if (!canvas || slides.length === 0) return;

    if (downloadUrl) {
      URL.revokeObjectURL(downloadUrl);
      setDownloadUrl(null);
    }

    cancelRef.current = false;
    setStatus('rendering');
    setProgress(0);
    setErrorMsg('');

    const width = exportAspect === '16:9' ? 1280 : 720;
    const height = exportAspect === '16:9' ? 720 : 1280;
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      setStatus('error');
      setErrorMsg('មិនអាចចាប់ផ្តើមម៉ាស៊ីនគូរវីដេអូបានទេ។');
      return;
    }

    try {
      const videoStream = canvas.captureStream(30);
      const tracks: MediaStreamTrack[] = [...videoStream.getVideoTracks()];

      if (includeAudio && !settings.muted) {
        audioEngine.setVolumes({
          muted: false,
          voiceVolume: settings.voiceVolume,
          ambientDroneVolume: settings.ambientDroneVolume,
          sfxVolume: settings.sfxVolume,
          customAudioVolume: settings.customAudioVolume,
        });
        const audioStream = audioEngine.getCaptureStream();
        if (audioStream) {
          audioStream.getAudioTracks().forEach((track) => tracks.push(track));
        }
        audioEngine.startAmbientDrone(settings.ambientMood);
        audioEngine.startStoryNarration(0);
        audioEngine.startCustomAudio(0);
      }

      const combinedStream = new MediaStream(tracks);
      const mimeCandidates = [
        'video/webm;codecs=vp9,opus',
        'video/webm;codecs=vp8,opus',
        'video/webm',
        'video/mp4',
      ];
      const chosenMime =
        mimeCandidates.find((m) => typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(m)) ||
        '';

      const ext = chosenMime.includes('mp4') ? 'mp4' : 'webm';
      setDownloadExt(ext);

      const recorder = chosenMime
        ? new MediaRecorder(combinedStream, {
            mimeType: chosenMime,
            videoBitsPerSecond: 4_500_000,
          })
        : new MediaRecorder(combinedStream);

      recorderRef.current = recorder;
      const chunks: BlobPart[] = [];

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          chunks.push(ev.data);
        }
      };

      recorder.onstop = () => {
        audioEngine.stopStoryNarration();
        audioEngine.stopSlideVoice();
        audioEngine.stopAmbientDrone();
        audioEngine.stopCustomAudio();
        if (cancelRef.current) return;
        const blob = new Blob(chunks, { type: chosenMime || 'video/webm' });
        const url = URL.createObjectURL(blob);
        setDownloadUrl(url);
        setProgress(100);
        setStatus('done');
      };

      recorder.start(250);

      // Compute slide start times
      const slideStarts: number[] = [];
      let accum = 0;
      for (const s of slides) {
        slideStarts.push(accum);
        accum += s.duration;
      }

      let lastTriggeredSlide = -1;
      const startTimeMs = performance.now();
      const exportSettings: ProjectSettings = {
        ...settings,
        aspectRatio: exportAspect,
      };

      const renderLoop = (nowMs: number) => {
        if (cancelRef.current) return;

        const elapsed = (nowMs - startTimeMs) / 1000;
        if (elapsed >= totalDuration) {
          if (recorder.state === 'recording') {
            recorder.stop();
          }
          return;
        }

        // Locate current slide
        let idx = 0;
        for (let i = 0; i < slides.length; i++) {
          if (elapsed >= slideStarts[i]) {
            idx = i;
          } else {
            break;
          }
        }

        const slide = slides[idx];
        const prevSlide = idx > 0 ? slides[idx - 1] : null;
        const slideElapsed = elapsed - slideStarts[idx];

        if (idx !== lastTriggeredSlide) {
          lastTriggeredSlide = idx;
          setCurrentSlideIdx(idx);
          if (includeAudio && !settings.muted) {
            if (!audioEngine.hasStoryNarration()) {
              audioEngine.playSlideVoice(slide.id, 0);
            }
            if (slide.sfx !== 'none') {
              audioEngine.triggerSfx(slide.sfx);
            }
          }
        }

        renderVideoFrame({
          ctx,
          width,
          height,
          slide,
          prevSlide,
          slideIndex: idx,
          slideElapsed,
          globalTime: elapsed,
          images,
          settings: exportSettings,
          character3D,
          isSpeaking: true,
          voiceEnergy: includeAudio ? audioEngine.getVoiceEnergy() : 0,
        });

        setProgress(Math.min(99, Math.round((elapsed / Math.max(0.1, totalDuration)) * 100)));
        requestAnimationFrame(renderLoop);
      };

      requestAnimationFrame(renderLoop);
    } catch {
      audioEngine.stopStoryNarration();
      audioEngine.stopSlideVoice();
      audioEngine.stopAmbientDrone();
      audioEngine.stopCustomAudio();
      setStatus('error');
      setErrorMsg('កម្មវិធីរុករកនេះមិនគាំទ្រការថតវីដេអូ MediaRecorder ទេ។');
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="នាំចេញវីដេអូ"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm p-0 sm:p-4"
    >
      <div className="w-full max-w-xl max-h-[92dvh] flex flex-col bg-[#111116] border border-white/[0.1] rounded-t-2xl sm:rounded-xl overflow-hidden shadow-2xl">
        {/* Modal Header */}
        <div className="flex items-center justify-between px-4 sm:px-6 py-3.5 sm:py-4 border-b border-white/[0.08] shrink-0">
          <div className="flex items-center gap-2.5">
            <Film className="w-5 h-5 text-rose-500" />
            <h2 className="text-base font-semibold text-white">នាំចេញវីដេអូពេញលេញ</h2>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="បិទ"
            className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center text-zinc-400 hover:text-white rounded-md hover:bg-white/[0.08] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-4 sm:py-5 space-y-5">
          {status === 'idle' && (
            <>
              <p className="text-sm text-zinc-300 leading-relaxed">
                ប្រព័ន្ធនឹងថត 3D Animation (តួធ្វើចលនា) អក្សរ និងសំឡេងនិយាយទាំង {slides.length} ឈុត — តាមរបៀបដែលកំពុងបង្ហាញលើឆាក
                (ប្រវែងសរុប {totalDuration.toFixed(1)} វិនាទី) ទៅជាឯកសារវីដេអូដែលអាចទាញយកភ្លាមៗ។
              </p>

              <div className="space-y-2">
                <span className="block text-xs font-medium text-zinc-400">
                  ទំហំអេក្រង់វីដេអូ
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setExportAspect('16:9')}
                    className={`p-3.5 rounded-lg border text-left transition-colors cursor-pointer ${
                      exportAspect === '16:9'
                        ? 'border-rose-500 bg-rose-500/10 text-white'
                        : 'border-white/[0.08] bg-[#17171E] text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    <p className="text-sm font-medium">16:9 ផ្តេក (1280×720)</p>
                    <p className="text-xs text-zinc-400 mt-0.5">ស័ក្តិសមសម្រាប់ YouTube / Facebook</p>
                  </button>
                  <button
                    type="button"
                    onClick={() => setExportAspect('9:16')}
                    className={`p-3.5 rounded-lg border text-left transition-colors cursor-pointer ${
                      exportAspect === '9:16'
                        ? 'border-rose-500 bg-rose-500/10 text-white'
                        : 'border-white/[0.08] bg-[#17171E] text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    <p className="text-sm font-medium">9:16 បញ្ឈរ (720×1280)</p>
                    <p className="text-xs text-zinc-400 mt-0.5">ស័ក្តិសមសម្រាប់ TikTok / Reels</p>
                  </button>
                </div>
              </div>

              <label className="flex items-center gap-2.5 text-sm text-zinc-300 cursor-pointer py-1">
                <input
                  type="checkbox"
                  checked={includeAudio}
                  onChange={(e) => setIncludeAudio(e.target.checked)}
                  className="accent-rose-600 w-4 h-4 shrink-0"
                />
                <span>រួមបញ្ចូលសំឡេងនិយាយខ្មែរ ភ្លេងបរិយាកាស និង SFX ក្នុងវីដេអូ</span>
              </label>
            </>
          )}

          {/* Live Rendering Canvas Preview */}
          <div className={status === 'rendering' ? 'block space-y-4' : 'hidden'}>
            <div className="w-full rounded-lg overflow-hidden bg-black border border-white/[0.08] flex items-center justify-center max-h-60">
              <canvas
                ref={canvasRef}
                className="max-h-60 w-auto h-auto object-contain"
              />
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs text-zinc-300">
                <span>
                  កំពុងថតវីដេអូ · ស្លាយទី {currentSlideIdx + 1}/{slides.length}
                </span>
                <span className="font-mono-tabular font-medium text-rose-400">
                  {progress}%
                </span>
              </div>
              <div className="h-2 w-full bg-white/[0.08] rounded-full overflow-hidden">
                <div
                  className="h-full bg-rose-600 transition-all duration-150"
                  style={{ width: `${progress}%` }}
                />
              </div>
              <p className="text-xs text-zinc-500">
                សូមរក្សាផ្ទាំងនេះឱ្យបើករហូតដល់ការបង្កើតវីដេអូបានបញ្ចប់ ១០០%។
              </p>
            </div>
          </div>

          {status === 'done' && downloadUrl && (
            <div className="py-4 text-center space-y-4">
              <CheckCircle2 className="w-11 h-11 text-emerald-400 mx-auto" />
              <div className="space-y-1">
                <h3 className="text-base font-semibold text-white">
                  បង្កើតវីដេអូបានសម្រេច!
                </h3>
                <p className="text-xs text-zinc-400">
                  វីដេអូ «{settings.title}» ({exportAspect}) រួចរាល់សម្រាប់ទាញយកហើយ។
                </p>
              </div>
              <a
                href={downloadUrl}
                download={`khmer-studio-video-${exportAspect.replace(':', 'x')}.${downloadExt}`}
                className="inline-flex items-center justify-center gap-2 px-5 min-h-[44px] text-sm font-medium text-white bg-rose-600 hover:bg-rose-500 rounded-lg transition-colors"
              >
                <Download className="w-4 h-4" />
                <span>ទាញយកឯកសារវីដេអូ (.{downloadExt})</span>
              </a>
            </div>
          )}

          {status === 'error' && (
            <div className="p-4 rounded-lg bg-rose-500/10 border border-rose-500/30 text-sm text-rose-200">
              {errorMsg}
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="flex items-center justify-end gap-3 px-4 sm:px-6 py-3.5 sm:py-4 pb-safe border-t border-white/[0.08] bg-[#0B0B0F] shrink-0">
          <button
            type="button"
            onClick={handleClose}
            className="px-4 min-h-[44px] sm:min-h-[38px] text-xs font-medium text-zinc-300 hover:text-white rounded-lg hover:bg-white/[0.06] transition-colors cursor-pointer"
          >
            {status === 'rendering' ? 'បោះបង់' : 'បិទ'}
          </button>

          {status === 'idle' && (
            <button
              type="button"
              onClick={startExport}
              className="inline-flex items-center justify-center gap-2 px-5 min-h-[44px] sm:min-h-[38px] text-xs font-medium text-white bg-rose-600 hover:bg-rose-500 rounded-lg transition-colors cursor-pointer"
            >
              <Film className="w-3.5 h-3.5" />
              <span>ចាប់ផ្តើមបង្កើតវីដេអូ</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
