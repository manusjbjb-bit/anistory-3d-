import React, { useEffect, useMemo, useRef, useState } from 'react';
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
  Pencil,
  Plus,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import type {
  CharacterArchetype,
  CharacterProfile,
  CostumeStyle,
  LocationProfile,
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
import {
  legacyText,
  normalizeProductionBible,
  normalizeSlides,
} from '../utils/auditFixes';

const REF_PANEL_BG_POS: Record<number, string> = {
  0: 'bg-[position:0%_14%]',
  1: 'bg-[position:33.33%_14%]',
  2: 'bg-[position:66.66%_14%]',
  3: 'bg-[position:100%_14%]',
};

type StudioTab = 'characters' | 'locations' | 'shots' | 'qc';
const SCENE_KHMER_LABELS: Record<string, string> = {
  'market-street': 'ផ្សារ',
  'khmer-village': 'ផ្ទះឈើក្នុងភូមិខ្មែរ',
  'home-living': 'ផ្ទះ',
  'classroom-library': 'សាលារៀន',
  'angkor-temple': 'ប្រាសាទបុរាណខ្មែរ',
  'royal-palace': 'ព្រះបរមរាជវាំង',
  'magic-forest': 'ព្រៃវេទមន្ត',
  'action-arena': 'ទីលានផ្សងព្រេង',
  'temple-pagoda': 'វត្តអារាមខ្មែរ',
  'river-pond': 'ស្ទឹង និងកំពង់ទឹក',
  'mountain-forest': 'ព្រៃភ្នំ',
  bedroom: 'បន្ទប់ដេក',
  'kitchen-dining': 'ផ្ទះបាយ',
  'office-work': 'ការិយាល័យ',
  'city-street': 'ផ្លូវក្នុងទីក្រុង',
  'park-garden': 'សួនច្បារ',
  'hospital-room': 'មន្ទីរពេទ្យ',
  'sunrise-countryside': 'វាលស្រែពេលព្រឹក',
  'modern-city': 'ទីក្រុងទំនើប',
  'cozy-cafe': 'ហាងកាហ្វេ',
  'minimal-studio': 'ស្ទូឌីយោបទបង្ហាញ',
  'ocean-sunset': 'មាត់សមុទ្រ',
  'warm-aurora': 'ឆាកពន្លឺកក់ក្តៅ',
  'clean-corporate': 'ឆាកអប់រំ',
  'starry-sky': 'មេឃផ្កាយពេលរាត្រី',
  'old-hotel': 'សណ្ឋាគារចាស់',
  'lobby-midnight': 'បញ្ជរទទួលភ្ញៀវពេលយប់',
  'door-room-7': 'ទ្វារបន្ទប់លេខ ៧',
  'empty-room': 'បន្ទប់ចាស់',
  'mirror-ghost': 'កញ្ចក់ក្នុងបន្ទប់ចាស់',
  'mirror-morning': 'បន្ទប់ពេលព្រឹក',
  'storm-night': 'យប់ភ្លៀងផ្គររន្ទះ',
  'misty-forest': 'ព្រៃអ័ព្ទ',
  'blood-eclipse': 'ព្រះច័ន្ទក្រហម',
  'pitch-black': 'ភាពងងឹត',
  'misty-forest-scene': 'ព្រៃអ័ព្ទ',
  studio: 'ស្ទូឌីយោ',
};

const ARCHETYPE_OPTIONS: { value: CharacterArchetype; label: string; costume: CostumeStyle; body: string }[] = [
  { value: 'male_young', label: 'ប្រុសវ័យក្មេង', costume: 'modern', body: 'រាងធម្មតា កម្ពស់មធ្យម' },
  { value: 'female_young', label: 'ស្រីវ័យក្មេង', costume: 'modern', body: 'រាងធម្មតា កម្ពស់មធ្យម' },
  { value: 'male_old', label: 'បុរសវ័យចំណាស់', costume: 'khmer-traditional', body: 'រាងចាស់បន្តិច ខ្នងកោងបន្តិច' },
  { value: 'female_old', label: 'ស្ត្រីវ័យចំណាស់', costume: 'khmer-traditional', body: 'រាងចាស់បន្តិច ខ្នងកោងបន្តិច' },
  { value: 'child', label: 'ក្មេង', costume: 'school', body: 'រាងតូច សមស្របនឹងអាយុក្មេង' },
  { value: 'king', label: 'ស្តេច', costume: 'royal-khmer', body: 'រាងខ្ពស់ មានអំណាច' },
  { value: 'queen', label: 'ព្រះមហាក្សត្រី', costume: 'royal-khmer', body: 'រាងស្រឡូន មានអំណាច' },
  { value: 'narrator', label: 'អ្នកនិទានរឿង', costume: 'modern', body: 'រាងធម្មតា' },
  { value: 'monster_giant', label: 'យក្ស', costume: 'fantasy-mage', body: 'រាងធំខ្ពស់' },
  { value: 'ghost_female', label: 'ខ្មោចស្រី', costume: 'horror-ghost', body: 'រាងស្គម ស្លេក' },
];

const COSTUME_OPTIONS: { value: CostumeStyle; label: string }[] = [
  { value: 'modern', label: 'សម្លៀកបំពាក់ទំនើប' },
  { value: 'khmer-traditional', label: 'សម្លៀកបំពាក់ប្រពៃណីខ្មែរ' },
  { value: 'royal-khmer', label: 'សម្លៀកបំពាក់រាជវាំងខ្មែរ' },
  { value: 'school', label: 'ឯកសណ្ឋានសិស្ស' },
  { value: 'hero-adventure', label: 'សម្លៀកបំពាក់វីរបុរសផ្សងព្រេង' },
  { value: 'fantasy-mage', label: 'សម្លៀកបំពាក់វេទមន្ត' },
  { value: 'horror-ghost', label: 'សម្លៀកបំពាក់ខ្មោច' },
  { value: 'hotel-owner', label: 'សម្លៀកបំពាក់ម្ចាស់សណ្ឋាគារ' },
  { value: 'hotel-boy', label: 'ឯកសណ្ឋានបុគ្គលិកសណ្ឋាគារប្រុស' },
  { value: 'hotel-maid', label: 'ឯកសណ្ឋានបុគ្គលិកសណ្ឋាគារស្រី' },
];

const archetypeLabel = (a?: string) =>
  ARCHETYPE_OPTIONS.find((o) => o.value === a)?.label || 'តួអង្គ';

const hasKhmer = (t?: string | null) => Boolean(t && /[\u1780-\u17FF]/.test(t));
const isRawId = (t?: string | null) =>
  Boolean(
    t &&
      (/^(char|loc|story|CHAR|LOC)[_-]/i.test(t.trim()) ||
        /^[a-z]+(?:-[a-z0-9]+){1,}$/.test(t.trim()) ||
        /^#\d+\s+\S+$/.test(t.trim()))
  );
const normalizeKey = (t?: string | null) =>
  (t || '').trim().toLowerCase().replace(/^#\d+\s*/, '').replace(/[\s_-]+/g, ' ');

/** Khmer-first location name; never surfaces a raw scene/location id. */
function locationDisplayName(loc: Pick<LocationProfile, 'name' | 'sceneId'>): string {
  const rawName = legacyText(loc.name).trim().replace(/^#\d+\s*/, '');
  if (hasKhmer(rawName) && !isRawId(rawName)) return rawName;
  if (loc.sceneId && SCENE_KHMER_LABELS[loc.sceneId]) return SCENE_KHMER_LABELS[loc.sceneId];
  if (rawName && !isRawId(rawName) && rawName !== loc.sceneId) return rawName;
  return 'ទីតាំងក្នុងរឿង';
}

interface CharacterDraft {
  name: string;
  age: string;
  gender: string;
  archetype: CharacterArchetype;
  costume: CostumeStyle;
  faceDescription: string;
  hairstyle: string;
  clothing: string;
  primaryColor: string;
  accentColor: string;
}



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
  /** Existing tab ids are 'shots' | 'characters' | 'locations' | 'qc'; 'scenes' is accepted as an alias for 'shots'. */
  initialTab?: StudioTab | 'scenes';
  highlightCharacterId?: string | null;
  onUpdateBible?: (bible: ProductionBible) => void;
}

export const ProductionStudioModal: React.FC<ProductionStudioModalProps> = ({
  isOpen,
  onClose,
  title,
  genre,
  slides: rawSlides,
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
  initialTab,
  highlightCharacterId,
  onUpdateBible,
}) => {
  const [activeTab, setActiveTab] = useState<StudioTab>('shots');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [selectedShotIdx, setSelectedShotIdx] = useState<number>(0);
  const [refsAppliedFlash, setRefsAppliedFlash] = useState(false);
  const [editingCharacterId, setEditingCharacterId] = useState<string | 'new' | null>(null);
  const [draft, setDraft] = useState<CharacterDraft | null>(null);
  const [localHighlightId, setLocalHighlightId] = useState<string | null>(null);
  const characterCardRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const characterFormRef = useRef<HTMLDivElement | null>(null);
  const wasOpenRef = useRef(false);
  // Legacy saved slides may carry array/object fields (Gemini
  // production.soundEffects) — normalize before ANY render path touches
  // them, including the shots tab rendered before the tab effect runs.
  const slides = useMemo(() => normalizeSlides(rawSlides), [rawSlides]);

  // On each open: honour initialTab (or jump to characters when highlighting one).
  useEffect(() => {
    if (isOpen && !wasOpenRef.current) {
      if (initialTab) setActiveTab(initialTab === 'scenes' ? 'shots' : initialTab);
      else if (highlightCharacterId) setActiveTab('characters');
      setLocalHighlightId(highlightCharacterId ?? null);
    }
    wasOpenRef.current = isOpen;
  }, [isOpen, initialTab, highlightCharacterId]);

  // Keep highlight in sync if the parent changes it while the modal is open.
  useEffect(() => {
    if (isOpen && highlightCharacterId) setLocalHighlightId(highlightCharacterId);
  }, [isOpen, highlightCharacterId]);

  const effectiveHighlightId = localHighlightId ?? highlightCharacterId ?? null;

  useEffect(() => {
    if (editingCharacterId && draft) {
      characterFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editingCharacterId]);

  useEffect(() => {
    if (!isOpen || activeTab !== 'characters' || !effectiveHighlightId) return;
    const t = window.setTimeout(() => {
      characterCardRefs.current[effectiveHighlightId]?.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
      });
    }, 80);
    return () => window.clearTimeout(t);
  }, [isOpen, activeTab, effectiveHighlightId]);

  const effectiveBible = useMemo(() => {
    const raw = productionBible || deriveProductionBibleFromSlides(slides, title, genre);
    // Defensive normalization: a partial/legacy bible (missing arrays,
    // object-keyed characters, numeric/object text fields from an older
    // save) must never crash this modal — the cast-chip ErrorBoundary
    // dialog of 2026-12-18 (soundEffects array -> "t.split is not a
    // function" in sanitizeVisibleText).
    return (
      normalizeProductionBible(raw, title, genre) ||
      deriveProductionBibleFromSlides(slides, title, genre)
    );
  }, [productionBible, slides, title, genre]);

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
    () => slides.reduce((sum, s) => sum + (Number(s.duration) || 0), 0),
    [slides]
  );

  const characterById = useMemo(
    () => new Map(effectiveBible.characters.map((c) => [c.id, c])),
    [effectiveBible.characters]
  );

  const resolveCharacterName = (
    id?: string | null,
    fallback?: string | null
  ): string => {
    if (id && characterById.get(id)) return characterById.get(id)!.name;
    const fb = (fallback || '').trim();
    if (fb && !isRawId(fb)) return fb;
    return 'តួអង្គ';
  };

  const speakerNameForSlide = (slide: SlideItem): string => {
    if (slide.speakerRole === 'narrator') return 'អ្នកនិទានរឿង (សំឡេងតែប៉ុណ្ណោះ)';
    const speakerId =
      slide.speakerCharacterId || slide.characterId || slide.characterAppearance?.id;
    const isPrimarySpeaker = !slide.speakerCharacterId || speakerId === slide.characterId;
    return resolveCharacterName(
      speakerId,
      isPrimarySpeaker
        ? slide.characterName || slide.characterAppearance?.name
        : slide.secondaryAppearance?.name || slide.tertiaryAppearance?.name
    );
  };

  const visibleCharacterNames = (slide: SlideItem): string[] => {
    const names: string[] = [];
    const push = (id?: string, fallback?: string) => {
      if (!id && !fallback) return;
      const n = resolveCharacterName(id, fallback);
      if (!names.includes(n)) names.push(n);
    };
    if (!(slide.characterArchetype === 'narrator' && !slide.showNarratorCharacter)) {
      push(slide.characterId || slide.characterAppearance?.id, slide.characterName || slide.characterAppearance?.name);
    }
    push(slide.secondaryCharacterId || slide.secondaryAppearance?.id, slide.secondaryAppearance?.name);
    push(slide.tertiaryCharacterId || slide.tertiaryAppearance?.id, slide.tertiaryAppearance?.name);
    return names;
  };

  const locationNameForSlide = (slide: SlideItem, prodLocation?: string): string => {
    const byId = slide.production?.locationId
      ? effectiveBible.locations.find((l) => l.id === slide.production!.locationId)
      : undefined;
    if (byId) return locationDisplayName(byId);
    const byScene = effectiveBible.locations.find((l) => l.sceneId === slide.sceneId);
    if (byScene) return locationDisplayName(byScene);
    if (SCENE_KHMER_LABELS[slide.sceneId]) return SCENE_KHMER_LABELS[slide.sceneId];
    const prod = (prodLocation || slide.production?.location || '').trim().replace(/^#\d+\s*/, '');
    if (prod && !isRawId(prod)) return prod;
    return 'ទីតាំងក្នុងរឿង';
  };

  /** Replace raw ids / English UI terms in user-facing prose with Khmer names. */
  const sanitizeVisibleText = (text?: unknown): string => {
    let out = legacyText(text);
    if (!out) return '';
    const replacements: [string, string][] = [
      ...effectiveBible.characters.map((c) => [c.id, c.name] as [string, string]),
      ...effectiveBible.locations.flatMap(
        (l) =>
          [
            [l.id, locationDisplayName(l)],
            [l.sceneId, locationDisplayName(l)],
          ] as [string, string][]
      ),
      ...Object.entries(SCENE_KHMER_LABELS),
    ]
      .filter(([k]) => k && k.length > 2)
      .sort((a, b) => b[0].length - a[0].length);
    for (const [raw, label] of replacements) out = out.split(raw).join(label);
    return out
      .replace(/#\d+\s+(?=[\u1780-\u17FF])/g, '')
      .replace(/\b(?:char|loc|story|CHAR|LOC)[_-][A-Za-z0-9_-]+\b/g, 'តួអង្គ')
      .replace(/\bQC\b/g, 'ពិនិត្យគុណភាព')
      .replace(/\bPrompts?\b/g, 'អត្ថបទបញ្ជារូប')
      .replace(/\bFree\b/g, 'ឥតគិតថ្លៃ')
      .replace(/\bCharacter ID\b/g, 'តួអង្គ')
      .replace(/\bScene\b/g, 'ឈុត');
  };

  // Locations: dedupe by sceneId + normalized name, merging used scene numbers.
  const dedupedLocations = useMemo(() => {
    const map = new Map<
      string,
      { loc: LocationProfile; displayName: string; usedScenes: number[] }
    >();
    for (const loc of effectiveBible.locations) {
      const displayName = locationDisplayName(loc);
      const key = `${(loc.sceneId || '').trim().toLowerCase()}|${normalizeKey(displayName)}|${normalizeKey(loc.name)}`;
      // Primary dedupe key required by spec; fall back to display-name key so
      // '#1 market-street' and 'ផ្សារ' for the same scene collapse together.
      const looseKey = `${(loc.sceneId || '').trim().toLowerCase()}|${normalizeKey(displayName)}`;
      const existing = map.get(key) || map.get(looseKey);
      const used = slides
        .map((sl, idx) =>
          sl.sceneId === loc.sceneId ||
          sl.production?.locationId === loc.id ||
          (sl.production?.location &&
            normalizeKey(sl.production.location) === normalizeKey(loc.name))
            ? idx + 1
            : null
        )
        .filter((n): n is number => n !== null);
      if (existing) {
        existing.usedScenes = Array.from(new Set([...existing.usedScenes, ...used])).sort(
          (a, b) => a - b
        );
        // Prefer the entry carrying a Khmer description/name.
        if (!hasKhmer(existing.loc.description) && hasKhmer(loc.description)) existing.loc = loc;
      } else {
        const entry = { loc, displayName, usedScenes: used };
        map.set(key, entry);
        map.set(looseKey, entry);
      }
    }
    return Array.from(new Set(map.values()));
  }, [effectiveBible.locations, slides]);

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
        speaker: speakerNameForSlide(s),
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


  // ---- Manual character add / edit / delete (writes via onUpdateBible) ----
  const startAddCharacter = () => {
    setEditingCharacterId('new');
    setDraft({
      name: '',
      age: '',
      gender: 'ប្រុស',
      archetype: 'male_young',
      costume: 'modern',
      faceDescription: '',
      hairstyle: '',
      clothing: '',
      primaryColor: '#0f766e',
      accentColor: '#f59e0b',
    });
  };

  const startEditCharacter = (ch: CharacterProfile) => {
    setEditingCharacterId(ch.id);
    setDraft({
      name: ch.name || '',
      age: ch.age || '',
      gender: ch.gender || 'ប្រុស',
      archetype: ch.archetype || ch.appearance?.archetype || 'male_young',
      costume: ch.appearance?.costume || 'modern',
      faceDescription: ch.faceDescription || '',
      hairstyle: ch.hairstyle || '',
      clothing: ch.clothing || '',
      primaryColor: /^#[0-9a-fA-F]{6}$/.test(ch.appearance?.primaryColor || '')
        ? ch.appearance!.primaryColor
        : '#0f766e',
      accentColor: /^#[0-9a-fA-F]{6}$/.test(ch.appearance?.accentColor || '')
        ? ch.appearance!.accentColor
        : '#f59e0b',
    });
  };

  const saveCharacterDraft = () => {
    if (!draft || !onUpdateBible) return;
    const name = draft.name.trim();
    if (!name) {
      window.alert('សូមបញ្ចូលឈ្មោះតួអង្គជាមុនសិន។');
      return;
    }
    const arch = ARCHETYPE_OPTIONS.find((o) => o.value === draft.archetype);
    const existing =
      editingCharacterId && editingCharacterId !== 'new'
        ? effectiveBible.characters.find((c) => c.id === editingCharacterId)
        : undefined;
    let id = existing?.id || `story_manual_${Date.now()}`;
    if (!existing) {
      let suffix = 1;
      while (effectiveBible.characters.some((c) => c.id === id)) {
        id = `story_manual_${Date.now()}_${suffix++}`;
      }
    }
    const age = draft.age.trim() || 'មិនបានបញ្ជាក់អាយុ';
    const clothing = draft.clothing.trim() || 'សម្លៀកបំពាក់ធម្មតា';
    const profile: CharacterProfile = {
      ...(existing || ({} as CharacterProfile)),
      id,
      name,
      archetype: draft.archetype,
      age,
      gender: draft.gender.trim() || 'មិនបានបញ្ជាក់',
      faceDescription: draft.faceDescription.trim() || 'ទម្រង់មុខធម្មតា',
      hairstyle: draft.hairstyle.trim() || 'ម៉ូដសក់ធម្មតា',
      clothing,
      bodyProportions: existing?.bodyProportions || arch?.body || 'រាងធម្មតា',
      skinTone: existing?.skinTone || 'ពណ៌ស្បែកធម្មជាតិ',
      personality: existing?.personality || 'ធម្មជាតិ',
      referencePrompt:
        `3D cartoon character reference of ${name}, ${age}, ${draft.gender}, ` +
        `${draft.faceDescription.trim() || 'natural face'}, ${draft.hairstyle.trim() || 'natural hairstyle'}, ` +
        `wearing ${clothing}, consistent locked identity, same face hairstyle and clothing in every scene`,
      appearance: {
        ...(existing?.appearance || {}),
        id: existing?.appearance?.id || id,
        name,
        archetype: draft.archetype,
        costume: draft.costume,
        primaryColor: draft.primaryColor || '#0f766e',
        accentColor: draft.accentColor || '#f59e0b',
        hairColor: existing?.appearance?.hairColor,
      },
      lockedIdentity: existing?.lockedIdentity ?? true,
    };
    const characters = existing
      ? effectiveBible.characters.map((c) => (c.id === id ? profile : c))
      : [...effectiveBible.characters, profile];
    onUpdateBible({ ...effectiveBible, characters });
    setEditingCharacterId(null);
    setDraft(null);
    setLocalHighlightId(id);
    window.setTimeout(
      () =>
        characterCardRefs.current[id]?.scrollIntoView({ behavior: 'smooth', block: 'center' }),
      120
    );
  };

  const deleteCharacter = (ch: CharacterProfile) => {
    if (!onUpdateBible) return;
    if (
      !window.confirm(
        `លុបតួអង្គ «${ch.name}» មែនទេ?\nឈុតដែលធ្លាប់ប្រើតួនេះនឹងត្រូវកែដោយស្វ័យប្រវត្តិ។`
      )
    )
      return;
    onUpdateBible({
      ...effectiveBible,
      characters: effectiveBible.characters.filter((c) => c.id !== ch.id),
    });
    if (editingCharacterId === ch.id) {
      setEditingCharacterId(null);
      setDraft(null);
    }
    if (effectiveHighlightId === ch.id) setLocalHighlightId(null);
  };

  const fieldCls =
    'w-full min-w-0 min-h-[40px] rounded-lg bg-white/[0.06] border border-white/[0.1] px-3 py-2 text-sm text-white outline-none focus:border-rose-400/60';
  const fieldLabelCls = 'block text-[11px] font-medium text-zinc-400 mb-1';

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
      aria-label="ប្លង់ផលិតកម្មភាពយន្ត 3D និងពិនិត្យគុណភាព"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-2 sm:p-5"
    >
      <div className="w-full min-w-0 max-w-6xl h-[92dvh] flex flex-col bg-[#0D0D12] border border-white/[0.1] rounded-xl overflow-hidden shadow-2xl">
        {/* Clean Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 sm:px-5 py-3.5 border-b border-white/[0.08] bg-[#101016] shrink-0">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2.5">
              <Clapperboard className="w-4 h-4 text-rose-500 shrink-0" />
              <h2 className="text-sm sm:text-base font-semibold text-white truncate">
                ប្លង់ផលិតកម្ម 3D Animation · {effectiveBible.title}
              </h2>
            </div>
            <div className="flex items-center gap-2 mt-0.5 text-xs text-zinc-400 font-mono-tabular">
              <span>{effectiveBible.characters.length} តួអង្គ</span>
              <span aria-hidden="true">·</span>
              <span>{dedupedLocations.length} ទីតាំង</span>
              <span aria-hidden="true">·</span>
              <span>{slides.length} ឈុត ({totalDuration.toFixed(1)}s)</span>
              <span aria-hidden="true">·</span>
              <span className={totalPassedShots === slides.length ? 'text-emerald-400' : 'text-amber-400'}>
                ពិនិត្យគុណភាពឆ្លងកាត់ {totalPassedShots}/{slides.length}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleDownloadMarkdown}
              className="hidden sm:inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 text-xs font-medium text-zinc-200 bg-white/[0.06] hover:bg-white/[0.12] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>ទាញយក .MD</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadJson}
              className="hidden sm:inline-flex items-center gap-1.5 min-h-[40px] px-3 py-1.5 text-xs font-medium text-zinc-200 bg-white/[0.06] hover:bg-white/[0.12] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>JSON</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="បិទ"
              className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center text-zinc-400 hover:text-white rounded-lg hover:bg-white/[0.08] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Segmented Navigation Bar */}
        <div className="px-3 sm:px-5 py-2.5 border-b border-white/[0.07] bg-[#0B0B10] overflow-x-auto shrink-0">
          <div className="flex items-center gap-1 p-1 bg-white/[0.04] rounded-lg w-max max-w-none">
            {(
              [
                { id: 'shots', label: `ប្លង់ឈុត & អត្ថបទបញ្ជារូប (${slides.length})`, icon: Film },
                { id: 'characters', label: `តួអង្គ & រូបយោង 3D (${effectiveBible.characters.length})`, icon: Users },
                { id: 'locations', label: `ទីតាំង & បរិយាកាស (${dedupedLocations.length})`, icon: MapPin },
                { id: 'qc', label: `ពិនិត្យគុណភាព (${totalPassedShots}/${slides.length})`, icon: ShieldCheck },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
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
            <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-5">
              {effectiveBible.characterCheckText && (
                <div className="rounded-lg border border-emerald-500/25 bg-emerald-500/[0.06] px-4 py-2.5 text-xs text-emerald-200">
                  {sanitizeVisibleText(effectiveBible.characterCheckText)}
                </div>
              )}

              {/* Manual add / edit character */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs text-zinc-400">
                  បន្ថែម កែ ឬលុបតួអង្គដោយដៃ — ការផ្លាស់ប្តូររក្សាទុកក្នុងបញ្ជីតួអង្គភ្លាមៗ។
                </div>
                <button
                  type="button"
                  disabled={!onUpdateBible}
                  onClick={startAddCharacter}
                  className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-500 disabled:opacity-50 rounded-lg cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>បន្ថែមតួអង្គ</span>
                </button>
              </div>
              {!onUpdateBible && (
                <div className="text-[11px] text-amber-300">
                  មុខងារកែតួអង្គមិនទាន់ភ្ជាប់ទេ — សូមបើកពីអេក្រង់មេម្តងទៀត។
                </div>
              )}
              {draft && editingCharacterId && (
                <div ref={characterFormRef} className="rounded-xl bg-[#13131A] border border-rose-400/30 p-4 space-y-3">
                  <div className="text-sm font-semibold text-white">
                    {editingCharacterId === 'new' ? 'បន្ថែមតួអង្គថ្មី' : `កែតួអង្គ៖ ${draft.name || 'តួអង្គ'}`}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className={fieldLabelCls} htmlFor="prod-char-name">ឈ្មោះ *</label>
                      <input id="prod-char-name" className={fieldCls} value={draft.name}
                        onChange={(e) => setDraft({ ...draft, name: e.target.value })} placeholder="ឧ. ដារ៉ា" />
                    </div>
                    <div>
                      <label className={fieldLabelCls} htmlFor="prod-char-age">អាយុ</label>
                      <input id="prod-char-age" className={fieldCls} value={draft.age}
                        onChange={(e) => setDraft({ ...draft, age: e.target.value })} placeholder="ឧ. ៧០ ឆ្នាំ / ក្មេង ៨ ឆ្នាំ" />
                    </div>
                    <div>
                      <label className={fieldLabelCls} htmlFor="prod-char-gender">ភេទ</label>
                      <select id="prod-char-gender" className={fieldCls} value={draft.gender}
                        onChange={(e) => setDraft({ ...draft, gender: e.target.value })}>
                        {Array.from(new Set(['ប្រុស', 'ស្រី', 'ផ្សេងទៀត', draft.gender].filter(Boolean))).map((g) => (
                          <option key={g} value={g} className="bg-zinc-900">{g}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className={fieldLabelCls} htmlFor="prod-char-archetype">ប្រភេទតួអង្គ</label>
                      <select id="prod-char-archetype" className={fieldCls} value={draft.archetype}
                        onChange={(e) => {
                          const value = e.target.value as CharacterArchetype;
                          const opt = ARCHETYPE_OPTIONS.find((o) => o.value === value);
                          setDraft({ ...draft, archetype: value, costume: opt?.costume || draft.costume });
                        }}>
                        {ARCHETYPE_OPTIONS.map((o) => (
                          <option key={o.value} value={o.value} className="bg-zinc-900">{o.label}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className={fieldLabelCls} htmlFor="prod-char-face">ទម្រង់មុខ</label>
                      <input id="prod-char-face" className={fieldCls} value={draft.faceDescription}
                        onChange={(e) => setDraft({ ...draft, faceDescription: e.target.value })} placeholder="ឧ. មុខជ្រួញ សក់ស្កូវ ញញឹមស្លូត" />
                    </div>
                    <div>
                      <label className={fieldLabelCls} htmlFor="prod-char-hair">ម៉ូដសក់</label>
                      <input id="prod-char-hair" className={fieldCls} value={draft.hairstyle}
                        onChange={(e) => setDraft({ ...draft, hairstyle: e.target.value })} placeholder="ឧ. សក់ស្កូវខ្លី / សក់ខ្មៅវែងចង" />
                    </div>
                    <div>
                      <label className={fieldLabelCls} htmlFor="prod-char-clothing">សម្លៀកបំពាក់</label>
                      <input id="prod-char-clothing" className={fieldCls} value={draft.clothing}
                        onChange={(e) => setDraft({ ...draft, clothing: e.target.value })} placeholder="ឧ. អាវសំពត់ប្រពៃណីខ្មែរពណ៌ត្នោត" />
                    </div>
                    <div>
                      <label className={fieldLabelCls} htmlFor="prod-char-costume">ស្ទីលសម្លៀកបំពាក់ 3D</label>
                      <select id="prod-char-costume" className={fieldCls} value={draft.costume}
                        onChange={(e) => setDraft({ ...draft, costume: e.target.value as CostumeStyle })}>
                        {COSTUME_OPTIONS.map((o) => (
                          <option key={o.value} value={o.value} className="bg-zinc-900">{o.label}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className={fieldLabelCls} htmlFor="prod-char-primary">ពណ៌ចម្បង</label>
                      <input id="prod-char-primary" type="color" className={`${fieldCls} p-1`} value={draft.primaryColor}
                        onChange={(e) => setDraft({ ...draft, primaryColor: e.target.value })} />
                    </div>
                    <div>
                      <label className={fieldLabelCls} htmlFor="prod-char-accent">ពណ៌បន្ទាប់បន្សំ</label>
                      <input id="prod-char-accent" type="color" className={`${fieldCls} p-1`} value={draft.accentColor}
                        onChange={(e) => setDraft({ ...draft, accentColor: e.target.value })} />
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button type="button" onClick={saveCharacterDraft}
                      className="min-h-[40px] px-4 py-2 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-500 rounded-lg cursor-pointer">
                      រក្សាទុកតួអង្គ
                    </button>
                    <button type="button" onClick={() => { setEditingCharacterId(null); setDraft(null); }}
                      className="min-h-[40px] px-4 py-2 text-xs font-medium text-zinc-200 bg-white/[0.07] hover:bg-white/[0.13] rounded-lg cursor-pointer">
                      បោះបង់
                    </button>
                  </div>
                </div>
              )}

              {Boolean(effectiveBible.characterReferenceSheetUrl) && (
                <div className="rounded-xl bg-[#13131A] border border-amber-500/25 overflow-hidden">
                  <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 border-b border-white/[0.08] bg-amber-500/[0.06]">
                    <div className="flex items-center gap-2 text-xs font-semibold text-amber-200">
                      <Lock className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        រូបយោងតួអង្គ 3D មេទាំង {effectiveBible.characters.length}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[11px] text-zinc-300">
                        រក្សាមុខ សក់ និងសម្លៀកបំពាក់ឱ្យដូចគ្នាគ្រប់ឈុត — ពិនិត្យឈ្មោះ អាយុ និងសម្លៀកបំពាក់នៅក្រោមរូបនិមួយៗ
                      </span>
                      {onApplyCharacterReferences && (
                        <button
                          type="button"
                          onClick={() => {
                            onApplyCharacterReferences();
                            setRefsAppliedFlash(true);
                            setTimeout(() => setRefsAppliedFlash(false), 2400);
                          }}
                          className="min-h-[40px] inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-semibold bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 border border-amber-400/40 transition-colors cursor-pointer"
                        >
                          {refsAppliedFlash ? (
                            <>
                              <Check className="w-3 h-3 text-emerald-300" />
                              <span>បានអនុវត្តលើតួ 3D គ្រប់ឈុត!</span>
                            </>
                          ) : (
                            <>
                              <RefreshCw className="w-3 h-3" />
                              <span>អនុវត្តរូបយោងលើតួ 3D គ្រប់ឈុត</span>
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="bg-black">
                    <img
                      src={effectiveBible.characterReferenceSheetUrl}
                      alt="រូបយោងតួអង្គ 3D មេ"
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
                  មិនទាន់មានតួអង្គនៅឡើយទេ។ សូមចុច «បន្ថែមតួអង្គ» ខាងលើ ឬប្រើ «សរសេរ Script» ដើម្បីបង្កើតបញ្ជីតួអង្គស្វ័យប្រវត្តិ។
                </div>
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  {effectiveBible.characters.map((ch) => {
                    const portrait =
                      (typeof ch.portraitDataUrl === 'string' && ch.portraitDataUrl) ||
                      (typeof characterPortraits[ch.id] === 'string'
                        ? characterPortraits[ch.id]
                        : undefined);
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
                        ref={(el) => {
                          characterCardRefs.current[ch.id] = el;
                        }}
                        className={`p-4 rounded-xl bg-[#13131A] border flex flex-col sm:flex-row gap-4 min-w-0 ${
                          effectiveHighlightId === ch.id
                            ? 'border-rose-400/80 ring-2 ring-rose-500/40'
                            : 'border-white/[0.08]'
                        }`}
                      >
                        {/* Character Reference Panel + Live Rendered 3D Portrait */}
                        <div className="flex flex-col gap-2 shrink-0 w-full sm:w-36 min-w-0">
                          {hasRefCrop && (
                            <div className="w-full h-32 sm:h-32 rounded-lg overflow-hidden border border-amber-400/40 bg-[#0B0B10] relative">
                              <div
                                aria-hidden="true"
                                className="w-full h-full flex items-center justify-center text-3xl font-bold text-white"
                                style={{
                                  backgroundColor: ch.appearance?.primaryColor || '#B45309',
                                }}
                              >
                                {(ch.name || 'តួ').slice(0, 1)}
                              </div>
                              <span className="absolute bottom-1 left-1 px-1.5 py-0.5 rounded bg-black/80 text-[9px] font-medium text-amber-200">
                                រូបយោងមេ
                              </span>
                            </div>
                          )}

                          <div
                            className={`w-full ${
                              hasRefCrop ? 'h-32 sm:h-28' : 'h-40 sm:h-36'
                            } shrink-0 rounded-lg overflow-hidden border border-white/[0.1] bg-[#161A26] flex items-center justify-center relative`}
                          >
                            {portrait ? (
                              <img
                                src={portrait}
                                alt={`រូបយោង 3D របស់ ${ch.name} — ${ch.age} ${ch.gender} ${ch.clothing}`}
                                referrerPolicy="no-referrer"
                                onError={(e) => {
                                  e.currentTarget.style.display = 'none';
                                }}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <div
                                aria-hidden="true"
                                className="w-full h-full flex flex-col items-center justify-center text-center p-2 text-white"
                                style={{ backgroundColor: ch.appearance?.primaryColor || '#334155' }}
                              >
                                <span className="text-4xl font-bold leading-none">{(ch.name || '?').slice(0, 1)}</span>
                                <span className="text-[11px] mt-1.5">មិនទាន់មានរូបយោង</span>
                              </div>
                            )}
                            <span className="absolute bottom-1 left-1 px-1.5 py-0.5 rounded bg-black/75 text-[9px] font-medium text-zinc-200">
                              រូបយោង 3D
                            </span>
                          </div>
                          {/* Caption so a mismatched portrait is visible & correctable */}
                          <div className="rounded-lg bg-white/[0.04] border border-white/[0.07] px-2.5 py-2 text-[11px] leading-relaxed text-zinc-300 break-words">
                            <div className="font-semibold text-white">{ch.name}</div>
                            <div>{ch.age} · {ch.gender}</div>
                            <div>សម្លៀកបំពាក់៖ {ch.clothing}</div>
                            <div className="text-zinc-500">បើរូបមិនត្រូវនឹងអាយុ/ភេទ/សម្លៀកបំពាក់នេះ សូមចុច «កែ» ហើយបង្កើតរូបឡើងវិញ។</div>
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
                            <span className="px-2 py-0.5 rounded bg-white/[0.06] border border-white/[0.08] text-[10px] text-amber-300 shrink-0">
                              {archetypeLabel(ch.archetype)}
                            </span>
                          </div>
                          <div className="text-xs text-zinc-400">
                            {ch.age} · {ch.gender} · {ch.skinTone}
                          </div>
                          <div className="flex flex-wrap gap-2">
                            <button type="button" disabled={!onUpdateBible} onClick={() => startEditCharacter(ch)}
                              className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-zinc-100 bg-white/[0.07] hover:bg-white/[0.13] disabled:opacity-50 rounded-lg cursor-pointer">
                              <Pencil className="w-3.5 h-3.5" /><span>កែតួអង្គ</span>
                            </button>
                            <button type="button" disabled={!onUpdateBible} onClick={() => deleteCharacter(ch)}
                              className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-rose-200 bg-rose-500/10 hover:bg-rose-500/20 border border-rose-400/30 disabled:opacity-50 rounded-lg cursor-pointer">
                              <Trash2 className="w-3.5 h-3.5" /><span>លុបតួអង្គ</span>
                            </button>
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
                              ឈុតដែលតួនេះបង្ហាញ ({linkedSceneNumbers.length} ឈុត)៖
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
                                    className="min-h-[40px] px-3 py-1 rounded bg-white/[0.06] hover:bg-rose-500/25 border border-white/[0.08] text-[11px] text-zinc-200 transition-colors cursor-pointer"
                                  >
                                    ឈុត {String(sceneNum).padStart(2, '0')}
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
                                អត្ថបទបញ្ជារូបយោង 3D
                              </span>
                              <button
                                type="button"
                                onClick={() => copyText(promptKey, ch.referencePrompt)}
                                className="min-h-[40px] inline-flex items-center gap-1 px-2 text-[11px] text-rose-400 hover:text-rose-300 cursor-pointer"
                              >
                                {copiedKey === promptKey ? (
                                  <>
                                    <Check className="w-3 h-3" />
                                    <span>បានចម្លង</span>
                                  </>
                                ) : (
                                  <>
                                    <Copy className="w-3 h-3" />
                                    <span>ចម្លងអត្ថបទបញ្ជា</span>
                                  </>
                                )}
                              </button>
                            </div>
                            <p className="text-[11px] text-zinc-400 leading-relaxed line-clamp-3 break-words">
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
            <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
              {dedupedLocations.length === 0 ? (
                <div className="py-16 text-center text-sm text-zinc-400">មិនទាន់មានទីតាំងនៅឡើយទេ។</div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {dedupedLocations.map(({ loc, displayName, usedScenes }) => {
                    const originalName = (loc.name || '').trim().replace(/^#\d+\s*/, '');
                    const showOriginal =
                      originalName && originalName !== displayName && !isRawId(originalName);
                    return (
                      <div
                        key={`${loc.sceneId}|${displayName}`}
                        className="p-4 rounded-xl bg-[#13131A] border border-white/[0.08] space-y-2.5 min-w-0"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <h3 className="text-sm font-semibold text-white break-words min-w-0">
                            {displayName}
                          </h3>
                          <span className="text-[11px] text-zinc-400 shrink-0">
                            ប្រើក្នុង {usedScenes.length} ឈុត
                          </span>
                        </div>
                        {showOriginal && (
                          <div className="text-[11px] text-zinc-500 break-words">{sanitizeVisibleText(originalName)}</div>
                        )}
                        <p className="text-xs text-zinc-300 leading-relaxed break-words">
                          {sanitizeVisibleText(loc.description)}
                        </p>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 border-t border-white/[0.06] text-xs">
                          <div className="min-w-0">
                            <span className="text-zinc-500 block">ពន្លឺ និងស្រមោល</span>
                            <span className="text-zinc-200 break-words">{sanitizeVisibleText(loc.lighting)}</span>
                          </div>
                          <div className="min-w-0">
                            <span className="text-zinc-500 block">បរិយាកាស</span>
                            <span className="text-zinc-200 break-words">{sanitizeVisibleText(loc.atmosphere)}</span>
                          </div>
                        </div>
                        <div className="text-[11px] text-zinc-400 pt-1">
                          ប្រើក្នុងឈុត៖{' '}
                          {usedScenes.length > 0
                            ? usedScenes.map((n) => `ឈុត ${String(n).padStart(2, '0')}`).join(', ')
                            : 'មិនទាន់ប្រើក្នុងឈុតណាមួយ'}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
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
                      className={`w-full min-h-[40px] text-left px-4 py-3 transition-colors cursor-pointer ${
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
                          {s.duration.toFixed(1)}s · ពិនិត្យគុណភាព {qc.passCount}/{qc.totalChecks}
                        </span>
                      </div>
                      <div className="text-xs font-medium text-zinc-100 truncate mt-0.5">
                        {sanitizeVisibleText(prod.sceneTitle)}
                      </div>
                      <div className="text-[11px] text-zinc-400 truncate mt-0.5">
                        {locationNameForSlide(s, prod.location)} · អ្នកនិយាយ៖ {speakerNameForSlide(s)}
                      </div>
                      {visibleCharacterNames(s).length > 0 && (
                        <div className="text-[11px] text-amber-300/85 truncate mt-0.5">
                          តួក្នុងឈុត៖ {visibleCharacterNames(s).join(' + ')}
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Right 16-field detailed production sheet */}
              {activeShotSlide && activeShotProd && activeShotQc && (
                <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-5 min-w-0">
                  <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-white/[0.08]">
                    <div className="min-w-0">
                      <div className="text-xs text-zinc-400 font-mono-tabular">
                        ឈុត {String(activeShotProd.sceneNumber).padStart(2, '0')} · {activeShotSlide.duration.toFixed(1)}s · {locationNameForSlide(activeShotSlide, activeShotProd.location)}
                      </div>
                      <h3 className="text-base font-semibold text-white mt-0.5">
                        {sanitizeVisibleText(activeShotProd.sceneTitle)}
                      </h3>
                      <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-sky-500/15 border border-sky-400/30 text-[11px] font-medium text-sky-200">
                          <Mic className="w-3 h-3" />
                          អ្នកនិយាយ៖ {speakerNameForSlide(activeShotSlide)}
                        </span>
                        {visibleCharacterNames(activeShotSlide).map((n, i) => (
                          <span
                            key={`${n}-${i}`}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-500/15 border border-amber-400/30 text-[11px] text-amber-200"
                          >
                            {i === 0 && <Lock className="w-3 h-3" />}
                            តួទី {i + 1}៖ {n}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          onJumpToSlide(safeShotIdx);
                          onClose();
                        }}
                        className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-zinc-200 bg-white/[0.08] hover:bg-white/[0.14] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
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
                        className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-500 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                      >
                        {regeneratingSlideId === activeShotSlide.id ? (
                          <>
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            <span>កំពុងបង្កើតឡើងវិញ…</span>
                          </>
                        ) : (
                          <>
                            <RefreshCw className="w-3.5 h-3.5" />
                            <span>បង្កើតឈុតនេះឡើងវិញ (AI)</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Exact Original Dialogue */}
                  <div className="p-3.5 rounded-lg bg-[#14141C] border border-white/[0.08] space-y-1">
                    <div className="text-[11px] font-medium text-zinc-400">
                      ពាក្យសន្ទនា / អត្ថបទដើមពេញលេញ (អ្នកនិយាយ៖ {speakerNameForSlide(activeShotSlide)})
                    </div>
                    <p className="text-sm text-white leading-relaxed">
                      {activeShotSlide.text}
                    </p>
                  </div>

                  {/* Structured Production Fields Grid */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                    <div className="p-3 rounded-lg bg-[#121218] border border-white/[0.06] space-y-1">
                      <span className="text-zinc-400 block">តួអង្គក្នុងឈុត</span>
                      <span className="text-zinc-100">
                        {(visibleCharacterNames(activeShotSlide).length > 0 ? visibleCharacterNames(activeShotSlide) : activeShotProd.charactersPresent.map((n) => sanitizeVisibleText(n))).join(', ') || 'បរិយាកាសសុទ្ធ'}
                      </span>
                    </div>
                    <div className="p-3 rounded-lg bg-[#121218] border border-white/[0.06] space-y-1">
                      <span className="text-zinc-400 block">ទីតាំង</span>
                      <span className="text-zinc-100">
                        {locationNameForSlide(activeShotSlide, activeShotProd.location)}
                      </span>
                    </div>
                    <div className="p-3 rounded-lg bg-[#121218] border border-white/[0.06] space-y-1">
                      <span className="text-zinc-400 block">សកម្មភាពតួអង្គ</span>
                      <span className="text-zinc-100">{sanitizeVisibleText(activeShotProd.characterActions)}</span>
                    </div>
                    <div className="p-3 rounded-lg bg-[#121218] border border-white/[0.06] space-y-1">
                      <span className="text-zinc-400 block">ទឹកមុខ និងអារម្មណ៍</span>
                      <span className="text-zinc-100">{sanitizeVisibleText(activeShotProd.facialExpressions)}</span>
                    </div>
                    <div className="p-3 rounded-lg bg-[#121218] border border-white/[0.06] space-y-1">
                      <span className="text-zinc-400 block">មុំ និងចលនាកាមេរ៉ា</span>
                      <span className="text-zinc-100">
                        {sanitizeVisibleText(activeShotProd.cameraAngle)} · {sanitizeVisibleText(activeShotProd.cameraMovement)}
                      </span>
                    </div>
                    <div className="p-3 rounded-lg bg-[#121218] border border-white/[0.06] space-y-1">
                      <span className="text-zinc-400 block">ពន្លឺ និងសំឡេង</span>
                      <span className="text-zinc-100">
                        {sanitizeVisibleText(activeShotProd.lighting)} · {sanitizeVisibleText(activeShotProd.soundEffects)}
                      </span>
                    </div>
                    <div className="md:col-span-2 p-3 rounded-lg bg-[#121218] border border-white/[0.06] space-y-1">
                      <span className="text-zinc-400 block">បរិយាកាសផ្ទៃខាងក្រោយ</span>
                      <span className="text-zinc-100">{sanitizeVisibleText(activeShotProd.backgroundDescription)}</span>
                    </div>
                  </div>

                  {/* Image Prompt, Image-to-Video Prompt & Negative Prompt */}
                  <div className="space-y-3">
                    {(
                      [
                        {
                          key: `img-${activeShotSlide.id}`,
                          title: 'អត្ថបទបញ្ជារូបភាព (តាមសាច់រឿងឈុតនេះ)',
                          value: activeShotProd.imagePrompt,
                        },
                        {
                          key: `i2v-${activeShotSlide.id}`,
                          title: 'អត្ថបទបញ្ជាចលនាវីដេអូពីរូបភាព (ចលនា + មាត់និយាយ + កាមេរ៉ា)',
                          value: activeShotProd.imageToVideoPrompt,
                        },
                        {
                          key: `neg-${activeShotSlide.id}`,
                          title: 'អត្ថបទបញ្ជាហាម (រក្សាភាពដូចគ្នា)',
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
                            className="min-h-[40px] inline-flex items-center gap-1 px-2 text-xs text-rose-400 hover:text-rose-300 cursor-pointer shrink-0"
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
                        <p className="text-xs text-zinc-300 leading-relaxed font-mono break-words">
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
            <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-5">
              {/* Summary & Manual Visual QC Control Bar */}
              <div className="p-4 rounded-xl bg-[#13131A] border border-white/[0.08] space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-0.5">
                    <div className="text-sm font-semibold text-white">
                      ពិនិត្យគុណភាពរូបភាព 3D និងចលនាស្វ័យប្រវត្តិ
                    </div>
                    <div className="text-xs text-zinc-400 font-mono-tabular">
                      ពិនិត្យគុណភាពមូលដ្ឋាន៖ {totalPassedShots}/{slides.length} ឈុត · ពិនិត្យរូបដោយដៃ (មិនប្រើ key)៖ {Object.keys(visualQcMap).length}/{slides.length} ឈុត
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={isRunningVisualQc || regeneratingSlideId !== null}
                      onClick={() => onRunVisualQcAll(false)}
                      className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-zinc-100 bg-white/[0.08] hover:bg-white/[0.14] disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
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
                      className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-500 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                    >
                      {isRunningVisualQc ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Sparkles className="w-3.5 h-3.5" />
                      )}
                      <span>ពិនិត្យ និងជួសជុលស្វ័យប្រវត្តិ</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onGenerateAllVoices();
                        onClose();
                      }}
                      className="min-h-[40px] inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-zinc-200 bg-white/[0.06] hover:bg-white/[0.12] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                    >
                      <Mic className="w-3.5 h-3.5 text-rose-400" />
                      <span>បង្កើតសំឡេងឱ្យត្រូវនឹងឈុត</span>
                    </button>
                  </div>
                </div>

                {visualQcProgress && (
                  <div className="flex items-center gap-2.5 px-3 py-2 rounded-lg bg-sky-500/10 border border-sky-400/20 text-xs text-sky-200">
                    <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                    <span className="font-medium break-words">{sanitizeVisibleText(visualQcProgress.stage)}</span>
                  </div>
                )}

                {visualQcError && (
                  <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-rose-500/10 border border-rose-400/25 text-xs text-rose-200">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                    <span className="break-words">{sanitizeVisibleText(visualQcError)}</span>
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
                    ...(Array.isArray(visualQc?.mismatches) ? visualQc.mismatches.map((m) => legacyText(m)) : []),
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
                          <span className="text-[11px] text-zinc-500 truncate">
                            {locationNameForSlide(slide)} · អ្នកនិយាយ៖ {speakerNameForSlide(slide)}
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
                            className="min-h-[40px] inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-zinc-200 bg-white/[0.07] hover:bg-white/[0.14] disabled:opacity-50 rounded-md transition-colors whitespace-nowrap cursor-pointer"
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
                              className="min-h-[40px] inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-white bg-rose-600 hover:bg-rose-500 disabled:opacity-50 rounded-md transition-colors whitespace-nowrap cursor-pointer"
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
                              ចលនា 3D៖{' '}
                              <strong className="text-zinc-200">
                                {sanitizeVisibleText(slide.stageDirection?.primary?.customMotion?.label) || 'ចលនាតាមសាច់រឿង'}
                              </strong>
                            </span>
                          )}
                          {hasCustomProp && (
                            <span>
                              វត្ថុកាន់ 3D៖{' '}
                              <strong className="text-zinc-200">
                                {sanitizeVisibleText(slide.stageDirection?.primary?.customProp?.name)}
                              </strong>
                            </span>
                          )}
                        </div>
                      )}

                      {/* Manual inspection proof (rendered frame + notes) */}
                      {visualQc && (
                        <div className="grid grid-cols-1 md:grid-cols-[200px_minmax(0,1fr)] gap-3 p-3 rounded-lg bg-[#0B0B10] border border-white/[0.08]">
                          <div className="space-y-1.5">
                            <div className="aspect-video w-full rounded-md overflow-hidden border border-white/[0.1] bg-black">
                              <img
                                src={visualQc.snapshotUrl}
                                alt={`រូប 3D ឈុត ${report.sceneNumber} — ${locationNameForSlide(slide)}`}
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
                              <span className="text-zinc-300">{Number(visualQc.visualScore) || 0}/100</span>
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
                                    ? 'អត្តសញ្ញាណ៖ ឆ្លងកាត់'
                                    : 'អត្តសញ្ញាណ៖ មិនឆ្លងកាត់'
                                  : 'អត្តសញ្ញាណ៖ មិនទាន់ពិនិត្យ'}
                              </span>
                              <span className="text-zinc-300">{Number(visualQc.identityScore) || 0}/100</span>
                            </div>
                          </div>

                          <div className="space-y-2 text-xs">
                            <div>
                              <span className="text-zinc-500 block text-[11px]">
                                ចំណាំពិនិត្យរូប 3D (មិនប្រើ key)៖
                              </span>
                              <p className="text-zinc-200 leading-relaxed mt-0.5">
                                {sanitizeVisibleText(visualQc.observedScene)}
                              </p>
                            </div>

                            {(visualQc.actorCheck || visualQc.lipSyncCheck) && (
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[11px]">
                                {visualQc.actorCheck && (
                                  <div className="px-2 py-1 rounded bg-white/[0.03] border border-white/[0.06] text-zinc-300">
                                    <span className="text-zinc-500">ពិនិត្យតួអង្គ៖ </span>
                                    {sanitizeVisibleText(visualQc.actorCheck)}
                                  </div>
                                )}
                                {visualQc.lipSyncCheck && (
                                  <div className="px-2 py-1 rounded bg-white/[0.03] border border-white/[0.06] text-zinc-300">
                                    <span className="text-zinc-500">មាត់និយាយត្រូវសំឡេង៖ </span>
                                    {sanitizeVisibleText(visualQc.lipSyncCheck)}
                                  </div>
                                )}
                              </div>
                            )}

                            {Array.isArray(visualQc.mismatches) && visualQc.mismatches.length > 0 && (
                              <div className="space-y-1">
                                <span className="text-amber-400 block text-[11px] font-medium">
                                  ចំណុចមិនត្រូវគ្នាដែលត្រូវកែ៖
                                </span>
                                <ul className="list-disc pl-4 text-[11px] text-amber-200/90 space-y-0.5">
                                  {visualQc.mismatches.map((m, mIdx) => (
                                    <li key={mIdx} className="break-words">{sanitizeVisibleText(m)}</li>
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
                                {sanitizeVisibleText(chk.label)}
                              </span>
                            </div>
                            <p className="text-zinc-400 leading-snug break-words">{sanitizeVisibleText(chk.detail)}</p>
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
                  <span>តម្លាភាពនៃសមត្ថភាពប្រព័ន្ធ </span>
                </div>
                <ul className="text-xs text-zinc-300 space-y-1.5 leading-relaxed list-disc pl-5">
                  <li>
                    <strong className="text-white">រូបតាមសាច់រឿង + ពិនិត្យគុណភាពរូប៖</strong> មាន Gemini key = រូបដូចមនុស្សប្ដូរតាមឈុត និង Gemini ពិនិត្យរូប; គ្មាន key = រូបឥតគិតថ្លៃ និងពិនិត្យដោយភ្នែក។ បន្ថែមពីលើចលនា 3D ដែលបានកំណត់ជាមុន ប្រព័ន្ធឥឡូវមានម៉ាស៊ីន <span className="text-zinc-100">Parametric Skeletal Keyframe Animation</span> (បង្កើតចលនាឆ្អឹងថ្មីៗតាមសាច់រឿងដោយស្វ័យប្រវត្តិ) + <span className="text-zinc-100">Procedural 3D Prop Composer</span> (បង្កើតវត្ថុកាន់ថ្មីៗ) + <span className="text-zinc-100">ការពិនិត្យគុណភាពរូបដោយដៃ</span> ដែលបង្ហាញរូបភាពពិតប្រាកដឱ្យពិនិត្យ និងជួសជុល (បង្កើតឈុតថ្មី) មុនបន្តទៅឈុតបន្ទាប់។ រូបភាពមានចលនាកាមេរ៉ា មិនមែនវីដេអូតួអង្គធ្វើចលនាពិតទេ។
                  </li>
                  <li>
                    <strong className="text-white">ដែនកំណត់នៃ Three.js ធៀបនឹង AI Video Diffusion៖</strong> Three.js អាចបង្កើតពិភព 3D, វត្ថុ និងចលនាឆ្អឹងស្វ័យប្រវត្តិបានលឿន និងឥតគិតថ្លៃក្នុងកម្មវិធីរុករក ប៉ុន្តែសម្រាប់ចលនាមនុស្សកម្រិតភាពយន្តស្មុគស្មាញខ្លាំង (ដូចជាការបត់សម្លៀកបំពាក់ ឬទឹកហូរប្រាកដនិយម) ត្រូវការម៉ាស៊ីន AI Video Generation ខាងក្រៅ (ដូចជា Veo / Kling / Runway)។ ស្ទូឌីយោនេះបង្កើត <span className="text-zinc-100">អត្ថបទបញ្ជារូបភាព អត្ថបទបញ្ជាចលនាវីដេអូ និងអត្ថបទបញ្ជាហាម</span> ពេញលេញគ្រប់ឈុតរួចជាស្រេចសម្រាប់នាំទៅប្រើបន្ត។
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
