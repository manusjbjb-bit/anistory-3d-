import {
  CHARACTER_ACTION_LABELS,
  CHARACTER_ARCHETYPES,
  HOTEL_REFERENCE_SHEET_URL,
  LOCKED_HOTEL_CHAR_MAP,
  SCENE_ASSETS,
} from '../data/storySlides';
import type {
  CharacterProfile,
  LocationProfile,
  ProductionBible,
  ShotProductionSheet,
  ShotQcCheck,
  ShotQcReport,
  SlideItem,
  StoryGenre,
  VisualQcResult,
} from '../types/studio';
import {
  dedupeLocations,
  hasDialogueQuotes,
  legacyText,
  normalizeProductionBible,
  normalizeProductionSheet,
  normalizeSlides,
} from './auditFixes';

const PLAIN_STUDIO_SCENES = new Set(['minimal-studio', 'clean-corporate', 'warm-aurora', 'pitch-black']);

const DEFAULT_NEGATIVE_PROMPT =
  'live-action human, photorealistic real person, changing face, inconsistent clothing, new random character design, deformed hands, extra limbs, plain studio background, flat 2D clip art, blurry, text overlay, watermark';

const SCENE_LABEL_MAP = new Map(SCENE_ASSETS.map((s) => [s.id, s.labelKm]));

/** Strip raw internal IDs ("ដារ៉ា [char_x1]", "char_x1") from display text. */
function displayName(raw: unknown, fallback: string): string {
  const cleaned = legacyText(raw)
    .replace(/\s*\[(?:char_|CHAR_|loc_)[^\]]*\]/g, '')
    .trim();
  if (!cleaned || /^(?:char_|CHAR_|loc_)/.test(cleaned)) return fallback;
  return cleaned;
}

function profileById(
  bible: ProductionBible | null | undefined,
  id: string | undefined
): CharacterProfile | undefined {
  if (!id) return undefined;
  const characters = Array.isArray(bible?.characters) ? bible.characters : [];
  return (
    characters.find((c) => c.id === id) ||
    (characters.some((c) => typeof c.id === 'string' && c.id.startsWith('CHAR_0'))
      ? LOCKED_HOTEL_CHAR_MAP.get(id)
      : undefined)
  );
}

/**
 * User-facing speaker name, resolved from speakerRole/speakerCharacterId.
 * Narration is always the narrator; a character speaker resolves through
 * the bible. Raw IDs never reach the display string.
 */
export function resolveSpeakerDisplayName(
  slide: SlideItem,
  bible?: ProductionBible | null
): string {
  if (slide.speakerRole === 'narrator') return 'អ្នកនិទានរឿង';
  const speaker = profileById(bible, slide.speakerCharacterId);
  if (speaker) return displayName(speaker.name, 'អ្នកនិយាយ');
  const primary = profileById(bible, slide.characterId || slide.characterAppearance?.id);
  if (primary) return displayName(primary.name, 'អ្នកនិយាយ');
  return displayName(slide.characterName, 'អ្នកនិយាយ');
}

/**
 * Ensures any slide (even manually created or older saved projects) has a complete
 * 16-field Scene Automation sheet derived cleanly from its 3D state & Locked Character IDs.
 */
export function ensureShotProductionSheet(
  rawSlide: SlideItem,
  index: number,
  rawBible?: ProductionBible | null
): ShotProductionSheet {
  // Legacy/Gemini sheets may carry array/object fields (soundEffects was
  // an array from the Gemini merge and crashed Production Studio via
  // sanitizeVisibleText: "t.split is not a function"). Normalize first,
  // then merge the existing sheet over a generated complete sheet.
  const slide = normalizeSlides([rawSlide])[0] || rawSlide;
  const bible = rawBible ? normalizeProductionBible(rawBible) : rawBible;
  const existing = normalizeProductionSheet(slide.production, index);

  const sceneLabel = SCENE_LABEL_MAP.get(slide.sceneId) || slide.sceneId;
  const primaryId = slide.characterId || slide.characterAppearance?.id || '';
  const secondaryId = slide.secondaryCharacterId || slide.secondaryAppearance?.id || '';
  const tertiaryId = slide.tertiaryCharacterId || slide.tertiaryAppearance?.id || '';

  const isNarratorAudioOnly = slide.speakerRole === 'narrator';
  const charName =
    slide.characterName?.trim() ||
    CHARACTER_ARCHETYPES[slide.characterArchetype || 'narrator'].shortKm;
  const secArch =
    slide.secondaryArchetype && slide.secondaryArchetype !== 'none'
      ? slide.secondaryArchetype
      : null;
  const secName =
    slide.secondaryAppearance?.name ||
    (secArch ? CHARACTER_ARCHETYPES[secArch].shortKm : '');
  const tertArch =
    slide.tertiaryArchetype && slide.tertiaryArchetype !== 'none'
      ? slide.tertiaryArchetype
      : null;
  const tertName =
    slide.tertiaryAppearance?.name ||
    (tertArch ? CHARACTER_ARCHETYPES[tertArch].shortKm : '');

  const resolveProfile = (id: string, name: string) =>
    (id ? bible?.characters.find((c) => c.id === id) || (!bible || bible.characters.some((c) => c.id.startsWith('CHAR_0')) ? LOCKED_HOTEL_CHAR_MAP.get(id) : undefined) : undefined) ||
    (name ? bible?.characters.find((c) => c.name.toLowerCase() === name.toLowerCase()) : undefined);

  const pProfile = resolveProfile(primaryId, charName);
  const sProfile = resolveProfile(secondaryId, secName);
  const tProfile = resolveProfile(tertiaryId, tertName);
  const speakerProfile = slide.speakerCharacterId
    ? resolveProfile(slide.speakerCharacterId, '')
    : pProfile;

  const actionLabel =
    CHARACTER_ACTION_LABELS[slide.characterAction || 'talk'] || slide.characterAction || 'talk';
  const secActionLabel = secName
    ? CHARACTER_ACTION_LABELS[slide.secondaryAction || 'talk'] || 'reacting naturally'
    : '';
  const tertActionLabel = tertName
    ? CHARACTER_ACTION_LABELS[slide.tertiaryAction || 'talk'] || 'reacting naturally'
    : '';
  const pEmotion = slide.stageDirection?.primary?.emotion || 'expressive';
  const sEmotion = slide.stageDirection?.secondary?.emotion || 'attentive';
  const tEmotion = slide.stageDirection?.tertiary?.emotion || 'attentive';
  const timeOfDay =
    slide.stageDirection?.timeOfDay && slide.stageDirection.timeOfDay !== 'auto'
      ? slide.stageDirection.timeOfDay
      : 'night';
  const weather =
    slide.stageDirection?.weather &&
    slide.stageDirection.weather !== 'auto' &&
    slide.stageDirection.weather !== 'clear'
      ? `, ${slide.stageDirection.weather} weather particles`
      : '';

  const charactersPresent: string[] = [];
  const suppressPrimaryNarrator =
    slide.characterArchetype === 'narrator' && !slide.showNarratorCharacter;
  if (slide.characterAction !== 'none' && slide.showCharacter !== false && !suppressPrimaryNarrator) {
    charactersPresent.push(displayName(pProfile?.name || charName, charName));
  }
  if (secName && (secArch !== 'narrator' || slide.showNarratorCharacter)) {
    charactersPresent.push(displayName(sProfile?.name || secName, secName));
  }
  if (tertName && (tertArch !== 'narrator' || slide.showNarratorCharacter)) {
    charactersPresent.push(displayName(tProfile?.name || tertName, tertName));
  }

  const identityText = pProfile
    ? `[LOCKED CHARACTER ID: ${pProfile.id}] ${pProfile.name} (${pProfile.age}, ${pProfile.gender}, ${pProfile.faceDescription}, ${pProfile.hairstyle}, wearing ${pProfile.clothing}, ${pProfile.skinTone})`
    : `${charName} (consistent 3D cartoon character)`;
  const secIdentityText = sProfile
    ? ` with [LOCKED CHARACTER ID: ${sProfile.id}] ${sProfile.name} (${sProfile.age}, ${sProfile.gender}, ${sProfile.hairstyle}, wearing ${sProfile.clothing})`
    : secName
    ? ` with ${secName}`
    : '';
  const tertIdentityText = tProfile
    ? ` and [LOCKED CHARACTER ID: ${tProfile.id}] ${tProfile.name} (${tProfile.age}, ${tProfile.gender}, ${tProfile.hairstyle}, wearing ${tProfile.clothing})`
    : tertName
    ? ` and ${tertName}`
    : '';

  const characterActions = [
    !suppressPrimaryNarrator ? `${charName}: ${actionLabel}` : '',
    secName ? `${secName}: ${secActionLabel}` : '',
    tertName ? `${tertName}: ${tertActionLabel}` : '',
  ]
    .filter(Boolean)
    .join(' | ');
  const facialExpressions = [
    !suppressPrimaryNarrator ? `${charName}: ${pEmotion}` : '',
    secName ? `${secName}: ${sEmotion}` : '',
    tertName ? `${tertName}: ${tEmotion}` : '',
  ]
    .filter(Boolean)
    .join(' | ');
  const backgroundDescription = `Detailed 3D cartoon ${sceneLabel} environment (${slide.sceneId}) with natural depth, architecture, foliage, grounded shadows, and believable props${weather}.`;
  const cameraAngle = `${slide.cameraShot || 'medium'} cinematic 16:9 composition`;
  const cameraMovement = `Smooth ${slide.cameraMotion || 'zoom-in'} camera motion`;
  const lighting = `Cinematic ${timeOfDay} 3D global illumination, soft rim light, realistic shadows (${slide.colorGrade})`;
  const soundEffects =
    slide.sfx && slide.sfx !== 'none'
      ? `${slide.sfx} + matching ambient soundscape`
      : 'Natural ambient environment soundscape';

  const lipSyncDirective = isNarratorAudioOnly
    ? 'Off-screen narrator voiceover only (ZERO visible narrator model; on-screen characters keep mouths closed and perform physical acting/reactions naturally)'
    : `Only ${speakerProfile?.name || charName} performs synchronized dialogue lip-sync while other visible characters react naturally with blinking and posture`;

  const lockedIds = [pProfile?.id, sProfile?.id, tProfile?.id].filter(Boolean).join(' & ');
  const imagePrompt = `High-quality cinematic 3D cartoon animation still frame (16:9 widescreen, Pixar/DreamWorks feature film style, strict Character Reference sheet identity lock — do NOT generate a new face or outfit): ${identityText}${secIdentityText}${tertIdentityText}. Action: ${characterActions || 'Environment establishing shot'}. Facial expression: ${facialExpressions || 'Atmospheric'}. Setting: ${backgroundDescription}. Camera: ${cameraAngle}. Lighting: ${lighting}. Consistent character identity, expressive eyes, rich 3D textures.`;
  const imageToVideoPrompt = `Smooth 3D cartoon animation clip (${slide.duration.toFixed(1)}s) maintaining exact locked Character Reference appearance (${lockedIds || charName}): ${characterActions || 'Atmospheric camera motion'}. ${lipSyncDirective}. Camera: ${cameraMovement}. Soft cloth/hair secondary motion, ${lighting}${weather}.`;

  const generated: ShotProductionSheet = {
    sceneNumber: index + 1,
    sceneTitle: slide.isTitleCard
      ? `ចំណងជើង · ${slide.text.slice(0, 36)}`
      : `ឈុតទី ${index + 1} · ${isNarratorAudioOnly ? 'ការនិទានរឿង' : speakerProfile?.name || charName}`,
    location: sceneLabel,
    locationId: `loc_${slide.sceneId}`,
    charactersPresent,
    characterActions: characterActions || 'Environment establishing shot',
    facialExpressions: facialExpressions || 'Atmospheric',
    backgroundDescription,
    cameraAngle,
    cameraMovement,
    lighting,
    soundEffects,
    imagePrompt,
    imageToVideoPrompt,
    negativePrompt: DEFAULT_NEGATIVE_PROMPT,
  };
  if (!existing) return generated;
  const merged: Record<string, unknown> = { ...generated };
  for (const [key, value] of Object.entries(existing)) {
    if (key === 'charactersPresent') {
      if (Array.isArray(value) && value.length > 0) merged[key] = value;
    } else if (typeof value === 'string' && value.trim()) {
      merged[key] = value;
    }
  }
  merged.sceneNumber = index + 1;
  return merged as unknown as ShotProductionSheet;
}

/**
 * Synthesizes a fallback ProductionBible from current slides when a project was loaded
 * without running the AI Master Script parser yet.
 */
export function deriveProductionBibleFromSlides(
  rawSlides: SlideItem[],
  title: string,
  genre: StoryGenre
): ProductionBible {
  const slides = normalizeSlides(rawSlides);
  const charMap = new Map<string, CharacterProfile>();
  const locMap = new Map<string, LocationProfile>();
  let usesLockedSheet = false;

  const registerChar = (
    idCandidate: string | undefined,
    arch: SlideItem['characterArchetype'],
    nameCandidate: string | undefined,
    appearanceCandidate: SlideItem['characterAppearance'],
    allowNarrator = false
  ) => {
    const safeArch = arch || 'narrator';
    if (safeArch === 'narrator' && !allowNarrator) return;

    const resolvedId = idCandidate || appearanceCandidate?.id;
    if (resolvedId && LOCKED_HOTEL_CHAR_MAP.has(resolvedId)) {
      const locked = LOCKED_HOTEL_CHAR_MAP.get(resolvedId)!;
      charMap.set(locked.id, locked);
      usesLockedSheet = true;
      return;
    }
    const name = legacyText(nameCandidate).trim() || CHARACTER_ARCHETYPES[safeArch].shortKm;
    const id = resolvedId || `char_${safeArch}_${name.toLowerCase()}`;
    if (charMap.has(id)) return;

    const isFemale =
      safeArch === 'female_young' ||
      safeArch === 'female_old' ||
      safeArch === 'queen' ||
      safeArch === 'ghost_female';
    const appearance = appearanceCandidate || {
      id,
      name,
      archetype: safeArch,
      costume: genre === 'khmer-folktale' ? 'khmer-traditional' : 'modern',
      primaryColor: '#2563EB',
      accentColor: '#F59E0B',
    };
    charMap.set(id, {
      id,
      name,
      archetype: safeArch,
      age:
        safeArch === 'child'
          ? '12 years old'
          : safeArch === 'female_old' || safeArch === 'male_old'
          ? '65 years old'
          : '23 years old',
      gender: isFemale ? 'Female' : 'Male',
      faceDescription: 'Expressive 3D cartoon eyes, soft cheeks, clean brows',
      hairstyle: isFemale ? 'Stylized dark hair' : 'Short neat dark hair',
      clothing: `${appearance.costume} 3D outfit (${appearance.primaryColor} / ${appearance.accentColor})`,
      bodyProportions:
        safeArch === 'child' ? 'Stylized child 3D proportions' : 'Balanced 3D animated film proportions',
      skinTone: 'Warm natural Southeast Asian skin tone',
      personality: 'Expressive and emotionally clear',
      referencePrompt: `High-quality 3D cartoon character turnaround sheet of ${name}, ${appearance.costume} outfit, Pixar/DreamWorks animation quality, locked consistent face and hair`,
      appearance,
    });
  };

  for (const s of slides) {
    const allowNarr = Boolean(s.showNarratorCharacter);
    if (s.characterAction !== 'none') {
      registerChar(s.characterId, s.characterArchetype, s.characterName, s.characterAppearance, allowNarr);
    }
    if (s.secondaryArchetype && s.secondaryArchetype !== 'none') {
      registerChar(
        s.secondaryCharacterId,
        s.secondaryArchetype,
        s.secondaryAppearance?.name,
        s.secondaryAppearance,
        allowNarr
      );
    }
    if (s.tertiaryArchetype && s.tertiaryArchetype !== 'none') {
      registerChar(
        s.tertiaryCharacterId,
        s.tertiaryArchetype,
        s.tertiaryAppearance?.name,
        s.tertiaryAppearance,
        allowNarr
      );
    }

    if (s.sceneId && !locMap.has(s.sceneId)) {
      locMap.set(s.sceneId, {
        id: `loc_${s.sceneId}`,
        name: SCENE_LABEL_MAP.get(s.sceneId) || s.sceneId,
        sceneId: s.sceneId,
        description:
          s.production?.backgroundDescription ||
          `Detailed cinematic 3D cartoon environment (${SCENE_LABEL_MAP.get(s.sceneId) || s.sceneId}) with natural depth and lighting.`,
        lighting: s.production?.lighting || `Natural 3D global illumination (${s.colorGrade})`,
        atmosphere:
          s.stageDirection?.weather && s.stageDirection.weather !== 'auto'
            ? s.stageDirection.weather
            : 'Clear cinematic depth',
      });
    }
  }

  return {
    title,
    genre,
    ...(usesLockedSheet ? { characterReferenceSheetUrl: HOTEL_REFERENCE_SHEET_URL } : {}),
    characters: Array.from(charMap.values()),
    // One location per distinct scene place actually used, Khmer names.
    locations: dedupeLocations(Array.from(locMap.values()), slides).locations,
    generatedAt: new Date().toISOString(),
  };
}

/**
 * Automatic Quality Control Gate running all 6 Master Prompt checks on every shot:
 * 1. Real Character Identity Verification (NEVER passes solely because Character ID exists in metadata)
 * 2. Correct Dialogue Speaker, Audio-Only Narrator Rule & Lip-Sync Target
 * 3. Background / Location Continuity (no plain studio unless requested)
 * 4. Animation Movement & Physical Acting
 * 5. Voice & Lip-Sync Sync Status
 * 6. Visual Quality & Prompt Completeness (Image / I2V / Negative Prompts)
 */
export function runAutomaticQc(
  rawSlides: SlideItem[],
  rawBible: ProductionBible | null,
  voicedSlideIds: Record<string, number>,
  storyNarrationDuration: number | null,
  visualQcMap?: Record<string, VisualQcResult>
): ShotQcReport[] {
  const slides = normalizeSlides(rawSlides);
  const bible = rawBible ? normalizeProductionBible(rawBible) : rawBible;
  const studioRequested = Boolean(bible?.sourceScript && /ស្ទូឌីយោ|studio/i.test(bible.sourceScript));
  // Location checks run against deduped locations (one per scene place
  // actually used), so a bible carrying Gemini+local duplicates does not
  // confuse continuity or display.
  const deduped = dedupeLocations(bible?.locations ?? [], slides);
  const dedupedLocationById = new Map(deduped.locations.map((l) => [l.id, l]));

  return slides.map((slide, idx) => {
    const prod = ensureShotProductionSheet(slide, idx, bible);
    const visualQc = visualQcMap?.[slide.id];
    const checks: ShotQcCheck[] = [];

    // 1. Real Character Identity Verification (Compares actual rendered 3D frame vs Reference Sheet!)
    const boundIds = [
      slide.characterId || slide.characterAppearance?.id,
      slide.secondaryCharacterId || slide.secondaryAppearance?.id,
      slide.tertiaryCharacterId || slide.tertiaryAppearance?.id,
    ].filter((id): id is string => Boolean(id));

    const isEnvironmentOnlyShot =
      Boolean(slide.isTitleCard) ||
      slide.characterAction === 'none' ||
      slide.showCharacter === false ||
      (slide.characterArchetype === 'narrator' &&
        !slide.showNarratorCharacter &&
        (!slide.secondaryArchetype || slide.secondaryArchetype === 'none') &&
        (!slide.tertiaryArchetype || slide.tertiaryArchetype === 'none'));

    if (isEnvironmentOnlyShot) {
      checks.push({
        key: 'characterIdentity',
        label: 'អត្តសញ្ញាណតួអង្គ 3D (Visual Identity)',
        status: 'pass',
        detail: 'ឈុតចំណងជើង ឬបរិយាកាសសុទ្ធ (មិនមានតួអង្គ 3D លើអេក្រង់)',
      });
    } else if (visualQc?.referenceChecked && visualQc.identityPassed) {
      const boundNames = boundIds
        .map((id) => profileById(bible, id)?.name)
        .filter((name): name is string => Boolean(name))
        .map((name) => displayName(name, 'តួអង្គ'));
      checks.push({
        key: 'characterIdentity',
        label: 'អត្តសញ្ញាណតួអង្គ 3D (Visual Identity)',
        status: 'pass',
        detail: `បានផ្ទៀងផ្ទាត់រូប 3D (${Number(visualQc.identityScore) || 0}/100) · ${boundNames.join(' + ') || displayName(slide.characterName, 'តួអង្គ')}`,
      });
    } else if (visualQc?.referenceChecked && !visualQc.identityPassed) {
      checks.push({
        key: 'characterIdentity',
        label: 'អត្តសញ្ញាណតួអង្គ 3D (Visual Identity)',
        status: 'warn',
        detail: `រកឃើញភាពខុសពីរូបយោង (${Number(visualQc.identityScore) || 0}/100) · ត្រូវជួសជុល 3D Rig ឬ Regenerate`,
      });
    } else {
      checks.push({
        key: 'characterIdentity',
        label: 'អត្តសញ្ញាណតួអង្គ 3D (Visual Identity)',
        status: 'warn',
        detail:
          boundIds.length > 0
            ? `បានភ្ជាប់តួអង្គ (${boundIds
                .map((id) => displayName(profileById(bible, id)?.name, 'តួអង្គ'))
                .join(' + ')}) ប៉ុន្តែមិនទាន់ពិនិត្យរូប 3D ពិតប្រាកដទេ — ចុច «ពិនិត្យរូប 3D ដោយដៃ»`
            : 'មិនទាន់ភ្ជាប់តួអង្គ និងមិនទាន់ពិនិត្យរូប 3D ទេ — សូមអនុវត្តរូបយោងថ្មី',
      });
    }

    // 2. Correct Dialogue Speaker, Audio-Only Narrator Guard & Lip-Sync Target
    const hasDialogue = slide.text.trim().length > 0;
    const unwantedVisibleNarrator =
      !slide.isTitleCard &&
      slide.characterAction !== 'none' &&
      slide.showCharacter !== false &&
      slide.characterArchetype === 'narrator' &&
      Boolean(slide.showNarratorCharacter) === false &&
      slide.speakerRole !== 'narrator';

    const speakerProfile = profileById(bible, slide.speakerCharacterId);
    const speakerName = resolveSpeakerDisplayName(slide, bible);
    const quotedDialogue = hasDialogueQuotes(slide.text);
    // A speaker id that resolves nowhere in a non-empty bible is dangling
    // (e.g. its character was deleted) — warn by name, never by raw ID.
    const danglingSpeaker = Boolean(
      slide.speakerCharacterId &&
        bible &&
        bible.characters.length > 0 &&
        !speakerProfile
    );

    if (slide.speakerRole === 'narrator') {
      const narratorOk = hasDialogue && !quotedDialogue && !slide.speakerCharacterId;
      checks.push({
        key: 'speakerLipSync',
        label: 'អ្នកនិយាយ និង Lip-Sync',
        status: narratorOk ? 'pass' : 'warn',
        detail: !hasDialogue
          ? 'មិនមានអត្ថបទនិទានរឿងក្នុងឈុតនេះ'
          : quotedDialogue
            ? 'អត្ថបទមានសញ្ញាសម្រង់ «» ប៉ុន្តែអ្នកនិយាយត្រូវបានកំណត់ជាអ្នកនិទានរឿង — សូមជ្រើសតួអង្គអ្នកនិយាយ'
            : slide.speakerCharacterId
              ? `ការនិទានរឿងដោយ «${speakerName}» ប៉ុន្តែនៅមានតួអង្គអ្នកនិយាយជាប់ — គួរលុបចេញ`
              : 'ការនិទានរឿង (Audio Only) — គ្មានតួអង្គអ្នកនិទានរឿង 3D និងតួអង្គលើឆាកមិនធ្វើ Lip-Sync ទេ',
      });
    } else {
      const narrationWithCharacterSpeaker = hasDialogue && !quotedDialogue && !slide.isTitleCard;
      const speakerOk =
        hasDialogue && !unwantedVisibleNarrator && !danglingSpeaker && !narrationWithCharacterSpeaker;
      checks.push({
        key: 'speakerLipSync',
        label: 'អ្នកនិយាយ និង Lip-Sync',
        status: speakerOk ? 'pass' : 'warn',
        detail: speakerOk
          ? `មានតែ «${speakerName}» ប៉ុណ្ណោះដែលធ្វើ Lip-Sync`
          : narrationWithCharacterSpeaker
            ? `អត្ថបទគ្មានសញ្ញាសម្រង់ «» ជាការនិទានរឿង ប៉ុន្តែអ្នកនិយាយគឺ «${speakerName}» — គួរដូរទៅអ្នកនិទានរឿង`
            : danglingSpeaker
              ? `អ្នកនិយាយ «${speakerName}» មិនមានក្នុងបញ្ជីតួអង្គទេ — សូមជ្រើសអ្នកនិយាយឡើងវិញ`
              : 'តួអង្គអ្នកនិយាយមិនទាន់កំណត់ត្រឹមត្រូវ (កំពុងចង្អុលទៅអ្នកនិទានរឿង) — សូមជ្រើសអ្នកនិយាយ',
      });
    }

    // 3. Background Continuity (no plain studio on story scenes unless requested)
    const isPlainStudioViolation =
      !slide.isTitleCard && !studioRequested && PLAIN_STUDIO_SCENES.has(slide.sceneId);
    const keptLocation =
      dedupedLocationById.get(deduped.idMap[prod.locationId || ''] || '') ||
      dedupedLocationById.get(`loc_${slide.sceneId}`);
    const locationName = displayName(
      keptLocation?.name || prod.location,
      SCENE_LABEL_MAP.get(slide.sceneId) || 'បរិយាកាសរឿង'
    );
    checks.push({
      key: 'backgroundContinuity',
      label: 'បរិយាកាស និងភាពបន្ត (Background)',
      status: isPlainStudioViolation ? 'warn' : 'pass',
      detail: isPlainStudioViolation
        ? 'ប្រើផ្ទៃ Studio ទទេលើឈុតសាច់រឿង — គួរដូរទៅបរិយាកាសពិត'
        : `បរិយាកាស 3D ពិត៖ ${locationName}`,
    });

    // 4. Animation Movement & Physical Acting
    const hasActiveChoreo =
      slide.isTitleCard ||
      Boolean(
        slide.stageDirection?.primary &&
          (slide.stageDirection.primary.posture !== 'auto' ||
            slide.stageDirection.primary.armGesture !== 'auto' ||
            slide.stageDirection.primary.movement !== 'auto')
      ) ||
      Boolean(slide.characterAction && slide.characterAction !== 'none');
    checks.push({
      key: 'animationMovement',
      label: 'ចលនាសម្ដែង 3D (Movement)',
      status: hasActiveChoreo ? 'pass' : 'warn',
      detail: hasActiveChoreo
        ? `${prod.characterActions.slice(0, 72)}`
        : 'កាយវិការ 3D នៅសាមញ្ញពេក — អាច Regenerate បន្ថែមចលនាសម្ដែង',
    });

    // 5. Voice & Lip-Sync Audio Readiness
    const hasVoice =
      Boolean(voicedSlideIds[slide.id]) || storyNarrationDuration !== null;
    checks.push({
      key: 'voiceSync',
      label: 'សំឡេងនិយាយ Sync ជាមួយមាត់',
      status: hasVoice ? 'pass' : 'warn',
      detail: hasVoice
        ? `សំឡេងខ្មែររួចរាល់ (${(voicedSlideIds[slide.id] ?? slide.duration).toFixed(1)}s)`
        : 'មិនទាន់បង្កើតសំឡេងនិយាយសម្រាប់ឈុតនេះនៅឡើយទេ',
    });

    // 6. Visual Quality & Prompt Completeness
    const promptsComplete =
      Boolean(slide.production?.imagePrompt && slide.production.imagePrompt.length >= 30) &&
      Boolean(slide.production?.imageToVideoPrompt && slide.production.imageToVideoPrompt.length >= 20) &&
      Boolean(slide.production?.negativePrompt);
    checks.push({
      key: 'promptCompleteness',
      label: 'Image & I2V Prompts 3D Cartoon',
      status: promptsComplete ? 'pass' : 'warn',
      detail: promptsComplete
        ? 'មាន Image Prompt, Image-to-Video Prompt & Negative Prompt ពេញលេញ'
        : 'ប្រើ Prompt ស្វ័យប្រវត្តិមូលដ្ឋាន — ចុច Regenerate ដើម្បីបាន Prompt លម្អិតពី AI',
    });

    const passCount = checks.filter((c) => c.status === 'pass').length;
    return {
      slideId: slide.id,
      sceneNumber: idx + 1,
      passed: passCount === checks.length,
      passCount,
      totalChecks: checks.length,
      checks,
    };
  });
}

/**
 * Generates a complete, chronological Markdown Production Book containing:
 * Character Profiles, Location Continuity Guide, every 16-field Scene Automation Shot,
 * Image Prompts, Image-to-Video Prompts, Negative Prompts, and QC Audit Summary.
 */
export function buildProductionMarkdown(
  rawBible: ProductionBible,
  rawSlides: SlideItem[],
  qcReports: ShotQcReport[]
): string {
  const bible = normalizeProductionBible(rawBible) || rawBible;
  const slides = normalizeSlides(rawSlides);
  const lines: string[] = [];
  lines.push(`# 3D CARTOON ANIMATION PRODUCTION BOOK: ${bible.title}`);
  lines.push(`- **Genre**: ${bible.genre}`);
  lines.push(`- **Total Shots**: ${slides.length}`);
  lines.push(
    `- **Total Estimated Runtime**: ${slides.reduce((acc, s) => acc + s.duration, 0).toFixed(1)}s`
  );
  lines.push(`- **Generated**: ${new Date(bible.generatedAt).toLocaleString()}`);
  lines.push('');

  lines.push('## 1. CHARACTER BIBLE & CONSISTENCY PROFILES');
  if (bible.characters.length === 0) {
    lines.push('_No recurring named characters defined._');
  } else {
    for (const ch of bible.characters) {
      lines.push(`### ${ch.name} (\`${ch.id}\`)`);
      lines.push(`- **Age / Gender**: ${ch.age} · ${ch.gender}`);
      lines.push(`- **Face**: ${ch.faceDescription}`);
      lines.push(`- **Hairstyle**: ${ch.hairstyle}`);
      lines.push(`- **Clothing**: ${ch.clothing}`);
      lines.push(`- **Body Proportions**: ${ch.bodyProportions}`);
      lines.push(`- **Skin Tone**: ${ch.skinTone}`);
      lines.push(`- **Personality**: ${ch.personality}`);
      lines.push(`- **3D Reference Sheet Prompt**: ${ch.referencePrompt}`);
      lines.push('');
    }
  }

  lines.push('## 2. LOCATIONS & ENVIRONMENT CONTINUITY');
  const deduped = dedupeLocations(bible.locations, slides);
  const dedupedLocationById = new Map(deduped.locations.map((l) => [l.id, l]));
  for (const loc of deduped.locations) {
    lines.push(`### ${displayName(loc.name, 'ទីតាំងរឿង')}`);
    lines.push(`- **Description**: ${loc.description}`);
    lines.push(`- **Lighting**: ${loc.lighting}`);
    lines.push(`- **Atmosphere**: ${loc.atmosphere}`);
    lines.push('');
  }

  lines.push('## 3. CHRONOLOGICAL SCENE & SHOT AUTOMATION');
  slides.forEach((slide, idx) => {
    const prod = ensureShotProductionSheet(slide, idx, bible);
    const qc = qcReports[idx];
    const speakerLabel =
      slide.speakerRole === 'narrator'
        ? 'Narrator (Audio-Only Voiceover — No visible 3D narrator)'
        : resolveSpeakerDisplayName(slide, bible);
    const keptLocation =
      dedupedLocationById.get(deduped.idMap[prod.locationId || ''] || '') ||
      dedupedLocationById.get(`loc_${slide.sceneId}`);
    lines.push(`### Scene ${prod.sceneNumber}: ${prod.sceneTitle}`);
    lines.push(`- **Duration**: ${slide.duration.toFixed(1)}s`);
    lines.push(
      `- **Location**: ${displayName(keptLocation?.name || prod.location, 'ទីតាំងរឿង')}`
    );
    lines.push(
      `- **Characters Present**: ${
        prod.charactersPresent.map((name) => displayName(name, 'តួអង្គ')).join(', ') ||
        'Environment Only'
      }`
    );
    lines.push(`- **Speaker (Lip-Sync Target)**: ${speakerLabel}`);
    lines.push(`- **Character Actions**: ${prod.characterActions}`);
    lines.push(`- **Facial Expressions**: ${prod.facialExpressions}`);
    lines.push(`- **Full Dialogue**: ${slide.text}`);
    lines.push(`- **Background Description**: ${prod.backgroundDescription}`);
    lines.push(`- **Camera Angle**: ${prod.cameraAngle}`);
    lines.push(`- **Camera Movement**: ${prod.cameraMovement}`);
    lines.push(`- **Lighting**: ${prod.lighting}`);
    lines.push(`- **Sound Effects**: ${prod.soundEffects}`);
    lines.push(`- **Image Generation Prompt**: ${prod.imagePrompt}`);
    lines.push(`- **Image-to-Video Prompt**: ${prod.imageToVideoPrompt}`);
    lines.push(`- **Negative Prompt**: ${prod.negativePrompt}`);
    if (qc) {
      lines.push(`- **Automatic QC**: ${qc.passCount}/${qc.totalChecks} checks passed`);
    }
    lines.push('');
  });

  lines.push('## 4. PLATFORM CAPABILITIES & HONEST LIMITATION DISCLOSURE');
  lines.push(
    '- **Completed Live In-App (Free)**: Full chronological script parsing, Character Bible & real-time Three.js 3D Character Reference Portraits, Location Continuity mapping, Real-Time 3D WebGL Cartoon Animation with lip-sync, gestures, lighting & weather, Khmer Multi-Voice Neural TTS, Background Music & SFX, Automatic QC + Manual Visual Check (no API key) + Single-Shot Regeneration, and final WebM/MP4 Video Export.'
  );
  lines.push(
    '- **External / Optional Pipeline**: Cloud diffusion raster video generation (e.g. external Veo/Runway/Kling I2V video synthesis) requires a separate paid external video diffusion platform. All shot-by-shot Image Prompts, Image-to-Video Prompts, and Negative Prompts are exported above ready for direct use in any external pipeline if desired.'
  );

  return lines.join('\n');
}
