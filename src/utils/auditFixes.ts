/**
 * Pure-logic audit fixes (no browser, no network, no imports from other
 * utils — safe to import from browserAi/productionQc without a cycle).
 *
 * Fixes the Dara-script audit findings:
 *  - locations duplicated (Gemini locations + local locations both kept,
 *    Gemini sceneId defaulted to the first local scene);
 *  - speaker inconsistencies (narration slide carrying a character speaker);
 *  - dangling raw character IDs after a character is deleted;
 *  - named-project persistence + Edge voice choice resolution.
 *
 * Every function is pure: inputs are never mutated, new objects/arrays are
 * returned. Slide/character inputs may be SlideItem/CharacterProfile-shaped
 * objects OR the raw Record<string, unknown> shapes used by browserAi
 * (primaryCharacterId instead of characterId, speakerCharacterId ''), so
 * both spellings are handled.
 */
import type { ProductionBible, ProjectSettings, SlideItem } from '../types/studio';

/* ------------------------------------------------------------------ */
/* Shared helpers                                                      */
/* ------------------------------------------------------------------ */

type AnyRecord = Record<string, unknown>;

function asRecord(value: unknown): AnyRecord {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as AnyRecord)
    : {};
}

function cleanStr(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function normalizeName(value: unknown): string {
  return cleanStr(value)
    .toLowerCase()
    .replace(/[\[\](){}"'«»“”‘’.,:;!?/\\|_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const KHMER_RE = /[\u1780-\u17FF]/;

/* ------------------------------------------------------------------ */
/* 1. Location dedupe                                                  */
/* ------------------------------------------------------------------ */

/** Canonical Khmer display name per known sceneId. */
export const SCENE_LOCATION_NAME_KM: Readonly<Record<string, string>> = {
  'market-street': 'ផ្សារ',
  'khmer-village': 'ផ្ទះឈើក្នុងភូមិ',
  'home-living': 'ផ្ទះ',
  'classroom-library': 'សាលារៀន',
  'city-street': 'ផ្លូវក្នុងទីក្រុង',
  'river-pond': 'បឹង/ស្ទឹង',
  'mountain-forest': 'ព្រៃភ្នំ',
  'park-garden': 'សួន',
  'temple-pagoda': 'វត្ត',
  'old-hotel': 'សណ្ឋាគារចាស់',
  'door-room-7': 'បន្ទប់លេខ ៧',
  'lobby-midnight': 'សាលសណ្ឋាគារ',
  bedroom: 'បន្ទប់ដេក',
  'kitchen-dining': 'ផ្ទះបាយ',
  'cozy-cafe': 'ហាងកាហ្វេ',
  'office-work': 'ការិយាល័យ',
  'hospital-room': 'មន្ទីរពេទ្យ',
  'ocean-sunset': 'ឆ្នេរសមុទ្រ',
  'sunrise-countryside': 'វាលស្រែ',
  'angkor-temple': 'ប្រាសាទអង្គរ',
  'royal-palace': 'ព្រះបរមរាជវាំង',
  'magic-forest': 'ព្រៃវេទមន្ត',
  'mirror-ghost': 'កញ្ចក់',
  'misty-forest': 'ព្រៃអ័ព្ទ',
};

/**
 * Strong place keywords (English + Khmer) used to recover the real sceneId
 * from a location's id/name when its sceneId is missing or was defaulted
 * to the wrong scene (the Gemini merge bug: every Gemini location carried
 * the first local sceneId). Only specific place words are "strong" —
 * generic words like house/home/forest are weak and never override an
 * explicit sceneId.
 */
const STRONG_SCENE_KEYWORDS: ReadonlyArray<readonly [string, RegExp]> = [
  ['door-room-7', /room\s*(?:no\.?\s*)?7|door-room-7|បន្ទប់លេខ\s*[៧7]/i],
  ['lobby-midnight', /hotel lobby|lobby|សាលសណ្ឋាគារ|ទទួលភ្ញៀវសណ្ឋាគារ/i],
  ['mirror-ghost', /mirror|កញ្ចក់/i],
  ['magic-forest', /magic(?:al)? forest|enchanted forest|ព្រៃវេទមន្ត/i],
  ['misty-forest', /misty forest|foggy forest|ព្រៃអ័ព្ទ/i],
  ['angkor-temple', /angkor|ប្រាសាទអង្គរ|អង្គរវត្ត/i],
  ['royal-palace', /royal palace|ព្រះបរមរាជវាំង|រាជវាំង/i],
  ['classroom-library', /classroom|school|library|សាលារៀន|ថ្នាក់រៀន|បណ្ណាល័យ/i],
  ['market-street', /market|ផ្សារ/i],
  ['kitchen-dining', /kitchen|dining|ផ្ទះបាយ/i],
  ['bedroom', /bedroom|បន្ទប់ដេក|បន្ទប់គេង/i],
  ['hospital-room', /hospital|មន្ទីរពេទ្យ/i],
  ['office-work', /office|ការិយាល័យ/i],
  ['cozy-cafe', /cafe|café|coffee shop|ហាងកាហ្វេ/i],
  ['ocean-sunset', /ocean|beach|seaside|ឆ្នេរសមុទ្រ|សមុទ្រ/i],
  ['river-pond', /river|pond|lake|បឹង|ស្ទឹង|ទន្លេ/i],
  ['temple-pagoda', /pagoda|temple|វត្ត|ព្រះវិហារ/i],
  ['old-hotel', /old hotel|hotel|សណ្ឋាគារ/i],
  ['mountain-forest', /mountain|waterfall|ព្រៃភ្នំ|ភ្នំ|ទឹកជ្រោះ/i],
  ['park-garden', /park|garden|សួន/i],
  ['city-street', /city street|city|urban street|ផ្លូវក្នុងទីក្រុង|ទីក្រុង/i],
  ['sunrise-countryside', /countryside|rice field|sunrise field|វាលស្រែ|ស្រែ/i],
  ['khmer-village', /wooden house|stilt house|village|ផ្ទះឈើ|ភូមិ/i],
];

const WEAK_SCENE_KEYWORDS: ReadonlyArray<readonly [string, RegExp]> = [
  ['home-living', /living room|home|house|ផ្ទះ/i],
  ['mountain-forest', /forest|jungle|ព្រៃ/i],
  ['city-street', /street|road|ផ្លូវ/i],
];

/**
 * Infer a sceneId from free text (a location id and/or name). The earliest
 * keyword match in the text wins, so "wooden house near the market" is the
 * wooden house. Returns '' when nothing matches.
 */
export function inferSceneIdFromLocationText(text: unknown, strongOnly = false): string {
  const haystack = cleanStr(text).replace(/[_-]+/g, ' ');
  if (!haystack) return '';
  const rules = strongOnly
    ? STRONG_SCENE_KEYWORDS
    : [...STRONG_SCENE_KEYWORDS, ...WEAK_SCENE_KEYWORDS];
  let bestScene = '';
  let bestIndex = Number.POSITIVE_INFINITY;
  for (const [sceneId, re] of rules) {
    const match = re.exec(haystack);
    if (match && match.index < bestIndex) {
      bestIndex = match.index;
      bestScene = sceneId;
    }
  }
  return bestScene;
}

export interface AuditLocation {
  id: string;
  name: string;
  sceneId: string;
  description: string;
  lighting: string;
  atmosphere: string;
  [key: string]: unknown;
}

export interface DedupeLocationsResult {
  /** One location per distinct scene place, id rewritten to loc_<sceneId>. */
  locations: AuditLocation[];
  /**
   * Every input location id (and every slide production.locationId seen)
   * mapped to the kept location id, so callers can rewrite references.
   */
  idMap: Record<string, string>;
}

interface LocationGroup {
  key: string;
  sceneId: string;
  location: AuditLocation;
  firstIndex: number;
}

function mergeLocationFields(target: AuditLocation, source: AnyRecord): void {
  // Richer (longer) descriptive text wins — Gemini descriptions survive
  // merging with the shorter local ones, and vice versa.
  for (const field of ['description', 'lighting', 'atmosphere'] as const) {
    const value = cleanStr(source[field]);
    if (value.length > cleanStr(target[field]).length) target[field] = value;
  }
  for (const [key, value] of Object.entries(source)) {
    if (key === 'id' || key === 'name' || key === 'sceneId') continue;
    if (target[key] === undefined && value !== undefined) target[key] = value;
  }
  // Prefer a Khmer name over an English one when no canonical name applies.
  const sourceName = cleanStr(source.name);
  if (
    sourceName &&
    KHMER_RE.test(sourceName) &&
    !KHMER_RE.test(target.name) &&
    !SCENE_LOCATION_NAME_KM[target.sceneId]
  ) {
    target.name = sourceName;
  }
}

/**
 * Collapse duplicate locations to one per distinct scene place.
 *
 * Grouping key: the effective sceneId when known, else the normalized
 * name. The effective sceneId is recovered from strong place keywords in
 * the location id/name first (so a Gemini location wrongly stamped with
 * the first local sceneId, e.g. market-street for the school, lands in
 * its real group), then the location's own sceneId, then weak keywords.
 * Kept locations get the canonical Khmer name for their sceneId and the
 * id `loc_<sceneId>` consistently.
 *
 * When a non-empty `slides` list is given, only locations actually used by the slides are
 * kept — via production.locationId first, else the slide sceneId —
 * ordered by first slide use. A used scene with no candidate location is
 * synthesized so every slide reference resolves to a kept location.
 */
export function dedupeLocations(
  locations: readonly unknown[],
  slides?: readonly unknown[]
): DedupeLocationsResult {
  const groups = new Map<string, LocationGroup>();
  const groupKeyByInputId = new Map<string, string>();
  const idMap: Record<string, string> = {};

  const ensureGroup = (
    key: string,
    sceneId: string,
    seed: AnyRecord,
    index: number
  ): LocationGroup => {
    let group = groups.get(key);
    if (!group) {
      const canonicalName = sceneId ? SCENE_LOCATION_NAME_KM[sceneId] : undefined;
      group = {
        key,
        sceneId,
        firstIndex: index,
        location: {
          ...seed,
          id: sceneId ? `loc_${sceneId}` : cleanStr(seed.id) || `loc_${normalizeName(seed.name).replace(/\s+/g, '-')}`,
          name: canonicalName || cleanStr(seed.name) || sceneId,
          sceneId,
          description: cleanStr(seed.description),
          lighting: cleanStr(seed.lighting),
          atmosphere: cleanStr(seed.atmosphere),
        },
      };
      groups.set(key, group);
    }
    return group;
  };

  (Array.isArray(locations) ? locations : []).forEach((raw, index) => {
    const loc = asRecord(raw);
    const inputId = cleanStr(loc.id);
    const name = cleanStr(loc.name);
    const declaredSceneId = cleanStr(loc.sceneId);
    if (!inputId && !name && !declaredSceneId) return;

    const strongScene = inferSceneIdFromLocationText(`${inputId} ${name}`, true);
    const sceneId =
      strongScene ||
      declaredSceneId ||
      inferSceneIdFromLocationText(`${inputId} ${name}`);
    const key = sceneId ? `scene:${sceneId}` : `name:${normalizeName(name) || normalizeName(inputId)}`;
    const group = ensureGroup(key, sceneId, loc, index);
    mergeLocationFields(group.location, loc);
    if (inputId) groupKeyByInputId.set(inputId, key);
  });

  let orderedGroups: LocationGroup[];
  if (Array.isArray(slides) && slides.length > 0) {
    orderedGroups = [];
    const seenKeys = new Set<string>();
    const slideLocationIds: Array<{ locationId: string; key: string }> = [];

    slides.forEach((rawSlide, slideIndex) => {
      const slide = asRecord(rawSlide);
      const production = asRecord(slide.production);
      const locationId = cleanStr(production.locationId);
      const slideSceneId = cleanStr(slide.sceneId);

      let key = locationId ? groupKeyByInputId.get(locationId) : undefined;
      if (!key && locationId) {
        // Dangling production.locationId: recover its scene from the id
        // itself (loc_<sceneId> or a keyword slug like "wooden-house").
        const fromId = locationId.startsWith('loc_')
          ? locationId.slice(4)
          : inferSceneIdFromLocationText(locationId);
        if (fromId && groups.has(`scene:${fromId}`)) key = `scene:${fromId}`;
      }
      if (!key && slideSceneId) {
        key = `scene:${slideSceneId}`;
        if (!groups.has(key)) {
          ensureGroup(key, slideSceneId, { name: cleanStr(production.location) }, slideIndex);
        }
      }
      if (!key && locationId) {
        const inferred = inferSceneIdFromLocationText(
          `${locationId} ${cleanStr(production.location)}`
        );
        key = inferred ? `scene:${inferred}` : `name:${normalizeName(production.location) || normalizeName(locationId)}`;
        if (!groups.has(key)) {
          ensureGroup(
            key,
            inferred,
            { id: locationId, name: cleanStr(production.location) },
            slideIndex
          );
        }
      }
      if (!key) return;
      if (locationId) slideLocationIds.push({ locationId, key });
      if (!seenKeys.has(key)) {
        seenKeys.add(key);
        const group = groups.get(key);
        if (group) orderedGroups.push(group);
      }
    });

    for (const { locationId, key } of slideLocationIds) {
      const group = groups.get(key);
      if (group) idMap[locationId] = group.location.id;
    }
  } else {
    orderedGroups = Array.from(groups.values()).sort((a, b) => a.firstIndex - b.firstIndex);
  }

  const keptKeys = new Set(orderedGroups.map((g) => g.key));
  for (const [inputId, key] of groupKeyByInputId) {
    if (keptKeys.has(key)) {
      const group = groups.get(key);
      if (group) idMap[inputId] = group.location.id;
    }
  }
  for (const group of orderedGroups) {
    idMap[group.location.id] = group.location.id;
  }

  return { locations: orderedGroups.map((g) => g.location), idMap };
}

/* ------------------------------------------------------------------ */
/* 2. Speaker normalization                                            */
/* ------------------------------------------------------------------ */

const QUOTE_RE = /[«»"“”]/;

/** True when the slide text contains spoken dialogue quote marks. */
export function hasDialogueQuotes(text: unknown): boolean {
  return QUOTE_RE.test(cleanStr(text));
}

function characterById(characters: readonly unknown[]): Map<string, AnyRecord> {
  const map = new Map<string, AnyRecord>();
  for (const raw of Array.isArray(characters) ? characters : []) {
    const character = asRecord(raw);
    const id = cleanStr(character.id);
    if (id && !map.has(id)) map.set(id, character);
  }
  return map;
}

function characterByName(characters: readonly unknown[]): Map<string, AnyRecord> {
  const map = new Map<string, AnyRecord>();
  for (const raw of Array.isArray(characters) ? characters : []) {
    const character = asRecord(raw);
    const name = cleanStr(character.name);
    if (name && !map.has(name)) map.set(name, character);
  }
  return map;
}

/**
 * Make every slide's speaker consistent with its text:
 *  - narration (no «»"“” quote marks) → speakerRole 'narrator',
 *    speakerCharacterId undefined, even if a character speaker was set
 *    (the Dara slide-3 grandmother bug). characterName — the visible
 *    primary — is never changed.
 *  - dialogue → the speaker must resolve in `characters`. A dangling
 *    speakerCharacterId becomes narrator (never left dangling, never
 *    silently reassigned to whoever happens to be on screen). When no
 *    speaker id was set at all, the visible primary
 *    (characterId/primaryCharacterId, then an exact characterName match)
 *    is used if it resolves; otherwise narrator.
 */
export function normalizeSlideSpeakers<T extends object>(
  slides: readonly T[],
  characters: readonly unknown[]
): T[] {
  const byId = characterById(characters);
  const byName = characterByName(characters);

  return (Array.isArray(slides) ? slides : []).map((rawSlide) => {
    const slide = { ...asRecord(rawSlide) } as AnyRecord;
    const isDialogue = hasDialogueQuotes(slide.text);
    const speakerId = cleanStr(slide.speakerCharacterId);

    if (!isDialogue) {
      slide.speakerRole = 'narrator';
      slide.speakerCharacterId = undefined;
      return slide as T;
    }

    let resolvedId = '';
    if (speakerId) {
      if (byId.has(speakerId)) resolvedId = speakerId;
    } else {
      const primaryId = cleanStr(slide.characterId) || cleanStr(slide.primaryCharacterId);
      if (primaryId && byId.has(primaryId)) {
        resolvedId = primaryId;
      } else {
        const named = byName.get(cleanStr(slide.characterName));
        if (named) resolvedId = cleanStr(named.id);
      }
    }

    const resolved = resolvedId ? byId.get(resolvedId) : undefined;
    if (!resolved || cleanStr(resolved.archetype) === 'narrator') {
      slide.speakerRole = 'narrator';
      slide.speakerCharacterId = undefined;
    } else {
      slide.speakerRole = 'character';
      slide.speakerCharacterId = resolvedId;
    }
    return slide as T;
  });
}

/* ------------------------------------------------------------------ */
/* 3. Repair slides after a character is deleted                       */
/* ------------------------------------------------------------------ */

/**
 * Clear every reference to `deletedId` from the slides so no dangling raw
 * ID survives: speaker → narrator; primary slot → narrator archetype with
 * id/appearance cleared; secondary/tertiary slots → archetype 'none' with
 * id/appearance cleared. Speaker ids that no longer resolve in the
 * remaining `characters` are also cleared to narrator. Production
 * charactersPresent entries naming the deleted id are removed.
 */
export function repairSlidesAfterCharacterDelete<T extends object>(
  slides: readonly T[],
  deletedId: string,
  characters: readonly unknown[]
): T[] {
  const deleted = cleanStr(deletedId);
  const remainingIds = new Set(
    (Array.isArray(characters) ? characters : [])
      .map((c) => cleanStr(asRecord(c).id))
      .filter((id) => id && id !== deleted)
  );

  return (Array.isArray(slides) ? slides : []).map((rawSlide) => {
    const slide = { ...asRecord(rawSlide) } as AnyRecord;
    if (!deleted) return slide as T;

    const speakerId = cleanStr(slide.speakerCharacterId);
    if (speakerId && (speakerId === deleted || !remainingIds.has(speakerId))) {
      slide.speakerCharacterId = undefined;
      slide.speakerRole = 'narrator';
    }

    const primaryId = cleanStr(slide.characterId) || cleanStr(slide.primaryCharacterId);
    const primaryAppearance = asRecord(slide.characterAppearance);
    if (primaryId === deleted) {
      if ('characterId' in slide || !('primaryCharacterId' in slide)) {
        slide.characterId = undefined;
      }
      if ('primaryCharacterId' in slide) slide.primaryCharacterId = undefined;
      slide.characterArchetype = 'narrator';
      slide.characterAppearance = undefined;
      slide.characterName = 'អ្នកនិទានរឿង';
      if ('characterAction' in slide) slide.characterAction = 'none';
    } else if (cleanStr(primaryAppearance.id) === deleted) {
      slide.characterAppearance = undefined;
    }

    for (const slot of ['secondary', 'tertiary'] as const) {
      const idField = `${slot}CharacterId`;
      const archetypeField = `${slot}Archetype`;
      const appearanceField = `${slot}Appearance`;
      const actionField = `${slot}Action`;
      const slotId = cleanStr(slide[idField]);
      const slotAppearance = asRecord(slide[appearanceField]);
      if (slotId === deleted) {
        slide[idField] = undefined;
        slide[archetypeField] = 'none';
        slide[appearanceField] = undefined;
        if (actionField in slide) slide[actionField] = 'none';
      } else if (cleanStr(slotAppearance.id) === deleted) {
        slide[appearanceField] = undefined;
      }
    }

    const production = asRecord(slide.production);
    if (Array.isArray(production.charactersPresent)) {
      const present = production.charactersPresent.filter(
        (entry) => !(typeof entry === 'string' && entry.includes(deleted))
      );
      if (present.length !== production.charactersPresent.length) {
        slide.production = { ...production, charactersPresent: present };
      }
    }

    return slide as T;
  });
}

/* ------------------------------------------------------------------ */
/* 4. Named-project store                                              */
/* ------------------------------------------------------------------ */

export const PROJECT_STORAGE_KEY = 'khmer3d_projects_v1';

/**
 * Cap on the serialized store, in characters. Browser localStorage quotas
 * are ~5 MB; staying under this keeps a save from failing mid-write and
 * leaves the previously saved projects untouched when it would overflow.
 */
export const MAX_PROJECT_STORE_CHARS = 4_500_000;

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem?(key: string): void;
}

export interface ProjectData {
  name?: string;
  title?: string;
  settings?: ProjectSettings | AnyRecord;
  slides?: SlideItem[] | unknown[];
  bible?: ProductionBible | AnyRecord | null;
  productionBible?: ProductionBible | AnyRecord | null;
  [key: string]: unknown;
}

export interface NamedProjectMeta {
  name: string;
  savedAt: string;
  title: string;
  slideCount: number;
  sizeChars: number;
}

interface StoredProjectEntry {
  name: string;
  savedAt: string;
  project: AnyRecord;
}

const QUOTA_ERROR_KM =
  'គម្រោងធំពេកសម្រាប់ការរក្សាទុកក្នុង Browser (ពេញទំហំ) — សូមលុបគម្រោងចាស់ ឬរូបភាពធំៗ រួចសាកល្បងម្តងទៀត។';

function assertProjectObject(project: unknown): AnyRecord {
  if (!project || typeof project !== 'object' || Array.isArray(project)) {
    throw new Error('ទិន្នន័យគម្រោងមិនត្រឹមត្រូវទេ។');
  }
  return project as AnyRecord;
}

/**
 * Serialize one project to JSON. Round-trip safe with deserializeProject.
 * Throws a Khmer error for non-object/circular data or data over the cap.
 */
export function serializeProject(project: unknown): string {
  const record = assertProjectObject(project);
  let json: string;
  try {
    json = JSON.stringify(record);
  } catch {
    throw new Error('មិនអាចបម្លែងគម្រោងទៅជាទិន្នន័យរក្សាទុកបានទេ។');
  }
  if (typeof json !== 'string') {
    throw new Error('មិនអាចបម្លែងគម្រោងទៅជាទិន្នន័យរក្សាទុកបានទេ។');
  }
  if (json.length > MAX_PROJECT_STORE_CHARS) throw new Error(QUOTA_ERROR_KM);
  return json;
}

/** Parse a project serialized by serializeProject. Throws Khmer on bad data. */
export function deserializeProject(serialized: string): AnyRecord {
  let parsed: unknown;
  try {
    parsed = JSON.parse(serialized);
  } catch {
    throw new Error('ទិន្នន័យគម្រោងខូច មិនអាចបើកបានទេ។');
  }
  return assertProjectObject(parsed);
}

function readStore(storage: StorageLike): Record<string, StoredProjectEntry> {
  let raw: string | null = null;
  try {
    raw = storage.getItem(PROJECT_STORAGE_KEY);
  } catch {
    return {};
  }
  if (!raw) return {};
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return {};
  }
  const store = asRecord(parsed);
  const projects = asRecord(store.projects);
  const entries: Record<string, StoredProjectEntry> = {};
  // Accept the current {version, projects:{name:entry}} shape and a plain
  // {name: project} map, so older saves still load.
  const source = Object.keys(projects).length > 0 ? projects : store;
  for (const [name, value] of Object.entries(source)) {
    if (name === 'version') continue;
    const entry = asRecord(value);
    const project = asRecord(entry.project);
    if (Object.keys(project).length > 0) {
      entries[name] = {
        name: cleanStr(entry.name) || name,
        savedAt: cleanStr(entry.savedAt),
        project,
      };
    } else if (Object.keys(entry).length > 0 && !('project' in entry)) {
      entries[name] = { name, savedAt: '', project: entry };
    }
  }
  return entries;
}

function writeStore(storage: StorageLike, entries: Record<string, StoredProjectEntry>): void {
  const json = JSON.stringify({ version: 1, projects: entries });
  if (json.length > MAX_PROJECT_STORE_CHARS) throw new Error(QUOTA_ERROR_KM);
  try {
    storage.setItem(PROJECT_STORAGE_KEY, json);
  } catch (err) {
    const quota = new Error(QUOTA_ERROR_KM) as Error & { cause?: unknown };
    quota.cause = err;
    throw quota;
  }
}

function projectMeta(entry: StoredProjectEntry): NamedProjectMeta {
  const settings = asRecord(entry.project.settings);
  return {
    name: entry.name,
    savedAt: entry.savedAt,
    title: cleanStr(entry.project.title) || cleanStr(settings.title) || entry.name,
    slideCount: Array.isArray(entry.project.slides) ? entry.project.slides.length : 0,
    sizeChars: JSON.stringify(entry.project).length,
  };
}

/** List saved named projects, most recently saved first. */
export function listNamedProjects(storage: StorageLike): NamedProjectMeta[] {
  return Object.values(readStore(storage))
    .map(projectMeta)
    .sort((a, b) => b.savedAt.localeCompare(a.savedAt) || a.name.localeCompare(b.name));
}

/**
 * Save (or overwrite) a named project. On quota overflow it throws a
 * Khmer error and the previously stored projects are left untouched.
 */
export function saveNamedProject(
  storage: StorageLike,
  name: string,
  project: unknown,
  savedAt: string = new Date().toISOString()
): NamedProjectMeta {
  const cleanName = cleanStr(name);
  if (!cleanName) throw new Error('សូមដាក់ឈ្មោះគម្រោងជាមុនសិន។');
  // Round-trip through JSON so what loads later is exactly what was saved
  // (and circular/oversize data fails here, before touching storage).
  const roundTripped = deserializeProject(serializeProject(project));
  const entries = readStore(storage);
  entries[cleanName] = { name: cleanName, savedAt, project: roundTripped };
  writeStore(storage, entries);
  return projectMeta(entries[cleanName]);
}

/** Load a named project, or null when it does not exist. */
export function loadNamedProject(storage: StorageLike, name: string): AnyRecord | null {
  const entry = readStore(storage)[cleanStr(name)];
  return entry ? deserializeProject(serializeProject(entry.project)) : null;
}

/** Delete a named project. Returns true when one was removed. */
export function deleteNamedProject(storage: StorageLike, name: string): boolean {
  const cleanName = cleanStr(name);
  const entries = readStore(storage);
  if (!entries[cleanName]) return false;
  delete entries[cleanName];
  if (Object.keys(entries).length === 0 && storage.removeItem) {
    try {
      storage.removeItem(PROJECT_STORAGE_KEY);
      return true;
    } catch {
      // Fall through to writing the empty store.
    }
  }
  writeStore(storage, entries);
  return true;
}

/* ------------------------------------------------------------------ */
/* 5. Edge voice choice                                                */
/* ------------------------------------------------------------------ */

export type EdgeVoiceName = 'km-KH-PisethNeural' | 'km-KH-SreymomNeural';
export type VoiceChoice = EdgeVoiceName | 'auto';

const FEMALE_ARCHETYPES = new Set(['female_young', 'female_old', 'queen', 'ghost_female']);
const FEMALE_NAME_HINTS = /ជីដូន|ម្តាយ|ម្ដាយ|អ្នកគ្រូ|ព្រះរាជធីតា|ខ្មោចស្រី|បងស្រី|ប្អូនស្រី/;

function isFemaleCharacter(character: AnyRecord): boolean {
  if (FEMALE_ARCHETYPES.has(cleanStr(character.archetype))) return true;
  const gender = cleanStr(character.gender).toLowerCase();
  return gender === 'female' || gender === 'f' || gender === 'ស្រី' || gender.startsWith('female');
}

/**
 * Resolve a voice choice to an actual Edge voice name. An explicit
 * Piseth/Sreymom choice is returned as-is. 'auto' picks Sreymom for a
 * female speaker (archetype or gender) and Piseth otherwise; narration
 * is always Piseth, whoever is visible on screen.
 */
export function resolveVoiceChoice(
  choice: VoiceChoice | string,
  slide: unknown,
  characters: readonly unknown[]
): EdgeVoiceName {
  if (choice === 'km-KH-PisethNeural' || choice === 'km-KH-SreymomNeural') return choice;

  const record = asRecord(slide);
  if (cleanStr(record.speakerRole) === 'narrator' || !hasDialogueQuotes(record.text)) {
    // Narration slides (explicit role, or no dialogue quotes) use Piseth.
    // A slide with no text at all but an explicit character speaker still
    // resolves by that speaker below.
    if (cleanStr(record.speakerRole) === 'narrator' || cleanStr(record.text)) {
      return 'km-KH-PisethNeural';
    }
  }

  const byId = characterById(characters);
  const speakerId =
    cleanStr(record.speakerCharacterId) ||
    cleanStr(record.characterId) ||
    cleanStr(record.primaryCharacterId);
  const speaker =
    (speakerId ? byId.get(speakerId) : undefined) ||
    characterByName(characters).get(cleanStr(record.characterName));

  if (speaker) {
    return isFemaleCharacter(speaker) ? 'km-KH-SreymomNeural' : 'km-KH-PisethNeural';
  }
  if (FEMALE_ARCHETYPES.has(cleanStr(record.characterArchetype))) {
    return 'km-KH-SreymomNeural';
  }
  if (FEMALE_NAME_HINTS.test(cleanStr(record.characterName))) {
    return 'km-KH-SreymomNeural';
  }
  return 'km-KH-PisethNeural';
}

/* ------------------------------------------------------------------ */
/* 6. Legacy / partial saved-state normalization                       */
/* ------------------------------------------------------------------ */

/**
 * Coerce any legacy JSON value to display text. Strings pass through,
 * numbers/booleans stringify, arrays of scalars join (Gemini production
 * sheets store soundEffects as an ARRAY — rendering it through a
 * string-only helper crashed Production Studio with
 * "TypeError: t.split is not a function", 2026-12-18 retest), and
 * objects/null fall back instead of crashing React as invalid children.
 */
export function legacyText(value: unknown, fallback = ''): string {
  if (typeof value === 'string') return value;
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  if (typeof value === 'boolean') return String(value);
  if (Array.isArray(value)) {
    const parts = value
      .map((entry) => legacyText(entry).trim())
      .filter(Boolean);
    return parts.length > 0 ? parts.join(', ') : fallback;
  }
  return fallback;
}

export function legacyStringArray(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value.map((entry) => legacyText(entry).trim()).filter(Boolean);
  }
  const single = legacyText(value).trim();
  return single ? [single] : [];
}

function legacyNumber(value: unknown, fallback: number): number {
  const n = typeof value === 'string' ? Number(value) : (value as number);
  return typeof n === 'number' && Number.isFinite(n) ? n : fallback;
}

function legacyBool(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback;
}

function recordList(value: unknown): AnyRecord[] {
  if (Array.isArray(value)) {
    return value.filter(
      (entry): entry is AnyRecord =>
        Boolean(entry) && typeof entry === 'object' && !Array.isArray(entry)
    );
  }
  if (value && typeof value === 'object') {
    return Object.values(value as AnyRecord).filter(
      (entry): entry is AnyRecord =>
        Boolean(entry) && typeof entry === 'object' && !Array.isArray(entry)
    );
  }
  return [];
}

const VALID_ARCHETYPES = new Set([
  'narrator', 'male_young', 'male_old', 'female_young', 'female_old',
  'child', 'king', 'queen', 'monster_giant', 'ghost_female',
]);
const VALID_COSTUMES = new Set([
  'modern', 'khmer-traditional', 'royal-khmer', 'school', 'hero-adventure',
  'fantasy-mage', 'horror-ghost', 'hotel-owner', 'hotel-boy', 'hotel-maid',
]);
const VALID_GENRES = new Set([
  'auto', 'general', 'khmer-folktale', 'education', 'motivation',
  'romance', 'fantasy', 'comedy', 'action', 'horror',
]);
const HEX_RE = /^#[0-9a-fA-F]{6}$/;

function normalizeAppearance(
  raw: unknown,
  fallback: { id: string; name: string; archetype: string }
): AnyRecord {
  const app = asRecord(raw);
  const archetype = VALID_ARCHETYPES.has(cleanStr(app.archetype))
    ? cleanStr(app.archetype)
    : fallback.archetype;
  return {
    id: cleanStr(app.id) || fallback.id,
    name: legacyText(app.name).trim() || fallback.name,
    archetype,
    costume: VALID_COSTUMES.has(cleanStr(app.costume)) ? cleanStr(app.costume) : 'modern',
    primaryColor: HEX_RE.test(cleanStr(app.primaryColor)) ? cleanStr(app.primaryColor) : '#2563EB',
    accentColor: HEX_RE.test(cleanStr(app.accentColor)) ? cleanStr(app.accentColor) : '#F59E0B',
    ...(HEX_RE.test(cleanStr(app.hairColor)) ? { hairColor: cleanStr(app.hairColor) } : {}),
  };
}

/** Normalize one character profile from any saved/imported shape. */
export function normalizeCharacterProfile(raw: unknown, index = 0): AnyRecord {
  const ch = asRecord(raw);
  const name = legacyText(ch.name).trim() || 'តួអង្គ';
  const id = cleanStr(ch.id) || `character-${index + 1}`;
  const archetype = VALID_ARCHETYPES.has(cleanStr(ch.archetype))
    ? cleanStr(ch.archetype)
    : VALID_ARCHETYPES.has(cleanStr(asRecord(ch.appearance).archetype))
      ? cleanStr(asRecord(ch.appearance).archetype)
      : 'male_young';
  return {
    id,
    name,
    archetype,
    age: legacyText(ch.age).trim(),
    gender: legacyText(ch.gender).trim(),
    faceDescription: legacyText(ch.faceDescription),
    hairstyle: legacyText(ch.hairstyle),
    clothing: legacyText(ch.clothing),
    bodyProportions: legacyText(ch.bodyProportions),
    skinTone: legacyText(ch.skinTone),
    personality: legacyText(ch.personality),
    referencePrompt: legacyText(ch.referencePrompt),
    appearance: normalizeAppearance(ch.appearance, { id, name, archetype }),
    ...(typeof ch.portraitDataUrl === 'string' && ch.portraitDataUrl
      ? { portraitDataUrl: ch.portraitDataUrl }
      : {}),
    ...(typeof ch.referenceImageUrl === 'string' && ch.referenceImageUrl
      ? { referenceImageUrl: ch.referenceImageUrl }
      : {}),
    ...(typeof ch.referenceCropIndex === 'number' && Number.isFinite(ch.referenceCropIndex)
      ? { referenceCropIndex: ch.referenceCropIndex }
      : {}),
    ...(typeof ch.lockedIdentity === 'boolean' ? { lockedIdentity: ch.lockedIdentity } : {}),
  };
}

/**
 * Normalize a production bible from localStorage / a named project / an
 * import. Returns null only when there is no bible object at all, so the
 * caller can derive one from slides. Characters/locations may be arrays
 * or id-keyed objects in legacy saves; every text field is coerced.
 */
export function normalizeProductionBible(
  raw: unknown,
  fallbackTitle = '',
  fallbackGenre = 'general'
): ProductionBible | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const bible = raw as AnyRecord;
  const genre = VALID_GENRES.has(cleanStr(bible.genre))
    ? cleanStr(bible.genre)
    : VALID_GENRES.has(fallbackGenre)
      ? fallbackGenre
      : 'general';
  return {
    title: legacyText(bible.title).trim() || fallbackTitle,
    genre: genre as ProductionBible['genre'],
    ...(legacyText(bible.sourceScript)
      ? { sourceScript: legacyText(bible.sourceScript) }
      : {}),
    ...(typeof bible.characterReferenceSheetUrl === 'string' &&
    bible.characterReferenceSheetUrl
      ? { characterReferenceSheetUrl: bible.characterReferenceSheetUrl }
      : {}),
    characters: recordList(bible.characters).map((ch, i) =>
      normalizeCharacterProfile(ch, i)
    ) as unknown as ProductionBible['characters'],
    locations: recordList(bible.locations).map((loc, i) => ({
      id: cleanStr(loc.id) || `loc_${cleanStr(loc.sceneId) || i + 1}`,
      name: legacyText(loc.name).trim() || cleanStr(loc.sceneId),
      sceneId: cleanStr(loc.sceneId),
      description: legacyText(loc.description),
      lighting: legacyText(loc.lighting),
      atmosphere: legacyText(loc.atmosphere),
    })),
    generatedAt: legacyText(bible.generatedAt) || new Date(0).toISOString(),
    ...(legacyText(bible.characterCheckText)
      ? { characterCheckText: legacyText(bible.characterCheckText) }
      : {}),
  };
}

/** Normalize one shot production sheet (soundEffects array -> string). */
export function normalizeProductionSheet(raw: unknown, index = 0): AnyRecord | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const prod = raw as AnyRecord;
  return {
    sceneNumber: legacyNumber(prod.sceneNumber, index + 1),
    sceneTitle: legacyText(prod.sceneTitle),
    location: legacyText(prod.location),
    ...(cleanStr(prod.locationId) ? { locationId: cleanStr(prod.locationId) } : {}),
    charactersPresent: legacyStringArray(prod.charactersPresent),
    characterActions: legacyText(prod.characterActions),
    facialExpressions: legacyText(prod.facialExpressions),
    backgroundDescription: legacyText(prod.backgroundDescription),
    cameraAngle: legacyText(prod.cameraAngle),
    cameraMovement: legacyText(prod.cameraMovement),
    lighting: legacyText(prod.lighting),
    soundEffects: legacyText(prod.soundEffects),
    imagePrompt: legacyText(prod.imagePrompt),
    imageToVideoPrompt: legacyText(prod.imageToVideoPrompt),
    negativePrompt: legacyText(prod.negativePrompt),
  };
}

const VALID_TEXT_ANIMATIONS = new Set([
  'fade-up', 'typewriter', 'zoom-cinematic', 'glitch-horror', 'slide-left',
  'blur-reveal', 'blood-drop',
]);
const VALID_CAMERA_MOTIONS = new Set([
  'zoom-in', 'zoom-out', 'pan-left', 'pan-right', 'drift', 'horror-shake', 'static',
]);
const VALID_TRANSITIONS = new Set(['crossfade', 'dip-black', 'glitch-flash', 'slide-push']);
const VALID_GRADES = new Set([
  'natural', 'golden-sun', 'ocean-calm', 'clean-studio', 'cold-moon',
  'warm-hotel', 'blood-crimson', 'fog-dawn', 'pitch-black',
]);
const VALID_ACTIONS = new Set([
  'talk', 'explain', 'teach', 'study', 'work', 'drink', 'eat', 'cook',
  'sleep', 'wake-up', 'sweep', 'farm', 'play', 'cry', 'pray', 'carry',
  'sit-talk', 'walk', 'run', 'sampeah', 'knock', 'fight', 'cast-magic',
  'romance', 'laugh', 'think', 'happy', 'wave', 'sad', 'surprised',
  'angry', 'scared', 'none',
]);

function normalizeStageDirection(raw: unknown): AnyRecord | undefined {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
  const sd = raw as AnyRecord;
  const out: AnyRecord = {};
  for (const slot of ['primary', 'secondary', 'tertiary'] as const) {
    const actor = asRecord(sd[slot]);
    if (Object.keys(actor).length === 0) continue;
    const clean: AnyRecord = {};
    for (const [key, value] of Object.entries(actor)) {
      if (key === 'customMotion' || key === 'customProp') {
        if (value && typeof value === 'object' && !Array.isArray(value)) {
          clean[key] = value;
        }
      } else if (typeof value === 'string') {
        clean[key] = value;
      }
    }
    out[slot] = clean;
  }
  for (const key of ['timeOfDay', 'weather', 'interaction'] as const) {
    if (typeof sd[key] === 'string') out[key] = sd[key];
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

/** Normalize one slide; returns null for non-object entries. */
export function normalizeSlideItem(raw: unknown, index = 0): SlideItem | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const sl = raw as AnyRecord;
  const archetype = VALID_ARCHETYPES.has(cleanStr(sl.characterArchetype))
    ? cleanStr(sl.characterArchetype)
    : 'narrator';
  const slotArchetype = (value: unknown): string =>
    cleanStr(value) === 'none' || VALID_ARCHETYPES.has(cleanStr(value))
      ? cleanStr(value)
      : 'none';
  const slotAppearance = (value: unknown, idValue: unknown): AnyRecord | undefined => {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return undefined;
    const app = value as AnyRecord;
    return normalizeAppearance(app, {
      id: cleanStr(app.id) || cleanStr(idValue) || `character-${index + 1}`,
      name: legacyText(app.name).trim() || 'តួអង្គ',
      archetype: VALID_ARCHETYPES.has(cleanStr(app.archetype))
        ? cleanStr(app.archetype)
        : 'male_young',
    });
  };
  const duration = legacyNumber(sl.duration, 5);
  const slide: AnyRecord = {
    id: cleanStr(sl.id) || `slide-${index + 1}`,
    kicker: legacyText(sl.kicker),
    text: legacyText(sl.text),
    duration: Math.min(120, Math.max(0.5, duration)),
    sceneId: cleanStr(sl.sceneId) || 'khmer-village',
    textAnimation: VALID_TEXT_ANIMATIONS.has(cleanStr(sl.textAnimation))
      ? cleanStr(sl.textAnimation)
      : 'fade-up',
    cameraMotion: VALID_CAMERA_MOTIONS.has(cleanStr(sl.cameraMotion))
      ? cleanStr(sl.cameraMotion)
      : 'zoom-in',
    transition: VALID_TRANSITIONS.has(cleanStr(sl.transition))
      ? cleanStr(sl.transition)
      : 'crossfade',
    colorGrade: VALID_GRADES.has(cleanStr(sl.colorGrade)) ? cleanStr(sl.colorGrade) : 'natural',
    sfx: cleanStr(sl.sfx) || 'none',
    speakerRole: cleanStr(sl.speakerRole) === 'character' ? 'character' : 'narrator',
    characterArchetype: archetype,
    secondaryArchetype: slotArchetype(sl.secondaryArchetype),
    tertiaryArchetype: slotArchetype(sl.tertiaryArchetype),
    characterAction: VALID_ACTIONS.has(cleanStr(sl.characterAction))
      ? cleanStr(sl.characterAction)
      : 'talk',
    textPosition: ['top', 'center', 'bottom'].includes(cleanStr(sl.textPosition))
      ? cleanStr(sl.textPosition)
      : 'bottom',
    fontSize: Math.min(2, Math.max(0.5, legacyNumber(sl.fontSize, 1))),
    textColor: legacyText(sl.textColor).trim() || '#ffffff',
  };
  const optionalStrings = [
    'subtext', 'customImageUrl', 'customImagePromptKey', 'imageErrorNote',
    'speakerCharacterId', 'characterId', 'secondaryCharacterId',
    'tertiaryCharacterId', 'characterName', 'voiceName', 'voiceStyle',
    'cameraShot',
  ] as const;
  for (const key of optionalStrings) {
    const value = legacyText(sl[key]).trim();
    if (value) slide[key] = value;
  }
  if (['humanlike', 'cartoon3d', 'user'].includes(cleanStr(sl.customImageStyle))) {
    slide.customImageStyle = cleanStr(sl.customImageStyle);
  }
  if (['gemini', 'pollinations', 'user'].includes(cleanStr(sl.imageProvider))) {
    slide.imageProvider = cleanStr(sl.imageProvider);
  }
  for (const key of ['showNarratorCharacter', 'showCharacter', 'isTitleCard', 'flickerLight'] as const) {
    if (typeof sl[key] === 'boolean') slide[key] = sl[key];
  }
  for (const key of ['secondaryAction', 'tertiaryAction'] as const) {
    if (VALID_ACTIONS.has(cleanStr(sl[key]))) slide[key] = cleanStr(sl[key]);
  }
  const primaryAppearance = slotAppearance(sl.characterAppearance, sl.characterId);
  if (primaryAppearance) slide.characterAppearance = primaryAppearance;
  const secondaryAppearance = slotAppearance(sl.secondaryAppearance, sl.secondaryCharacterId);
  if (secondaryAppearance) slide.secondaryAppearance = secondaryAppearance;
  const tertiaryAppearance = slotAppearance(sl.tertiaryAppearance, sl.tertiaryCharacterId);
  if (tertiaryAppearance) slide.tertiaryAppearance = tertiaryAppearance;
  const stageDirection = normalizeStageDirection(sl.stageDirection);
  if (stageDirection) slide.stageDirection = stageDirection;
  const production = normalizeProductionSheet(sl.production, index);
  if (production) slide.production = production;
  return slide as unknown as SlideItem;
}

/** Normalize a slide list from any saved/imported shape. */
export function normalizeSlides(raw: unknown): SlideItem[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: SlideItem[] = [];
  raw.forEach((entry, index) => {
    const slide = normalizeSlideItem(entry, index);
    if (!slide) return;
    if (seen.has(slide.id)) slide.id = `${slide.id}-${index + 1}`;
    seen.add(slide.id);
    out.push(slide);
  });
  return out;
}

/** Normalize project settings against defaults (legacy saves). */
export function normalizeProjectSettings(
  raw: unknown,
  defaults: ProjectSettings
): ProjectSettings {
  const s = asRecord(raw);
  const num = (value: unknown, fallback: number) =>
    Math.min(1, Math.max(0, legacyNumber(value, fallback)));
  return {
    ...defaults,
    title: legacyText(s.title).trim() || defaults.title,
    episode: legacyText(s.episode).trim() || defaults.episode,
    storyGenre: (VALID_GENRES.has(cleanStr(s.storyGenre))
      ? cleanStr(s.storyGenre)
      : defaults.storyGenre) as ProjectSettings['storyGenre'],
    ambientMood: (['warm-calm', 'clean-focus', 'horror-drone', 'none'].includes(
      cleanStr(s.ambientMood)
    )
      ? cleanStr(s.ambientMood)
      : defaults.ambientMood) as ProjectSettings['ambientMood'],
    aspectRatio: cleanStr(s.aspectRatio) === '9:16' ? '9:16' : '16:9',
    show3DCharacters: legacyBool(s.show3DCharacters, defaults.show3DCharacters),
    // Migration (2026-12-18 live failure): a project saved before the
    // 3D-Animation default kept loading in slide mode. Legacy saves have
    // no visualModeChosenVersion, so they migrate to animated 3D actors;
    // only an explicit toggle after this update (version >= 2) persists.
    visualMode:
      legacyNumber(s.visualModeChosenVersion, 0) >= 2 &&
      (cleanStr(s.visualMode) === 'procedural3d' || cleanStr(s.visualMode) === 'ai3d')
        ? (cleanStr(s.visualMode) as ProjectSettings['visualMode'])
        : 'procedural3d',
    visualModeChosenVersion: 2,
    visualModeExplicit:
      legacyNumber(s.visualModeChosenVersion, 0) >= 2 && legacyBool(s.visualModeExplicit, false),
    letterbox: legacyBool(s.letterbox, defaults.letterbox),
    filmGrain: legacyBool(s.filmGrain, defaults.filmGrain),
    dustParticles: legacyBool(s.dustParticles, defaults.dustParticles),
    voiceVolume: num(s.voiceVolume, defaults.voiceVolume),
    ambientDroneVolume: num(s.ambientDroneVolume, defaults.ambientDroneVolume),
    sfxVolume: num(s.sfxVolume, defaults.sfxVolume),
    customAudioVolume: num(s.customAudioVolume, defaults.customAudioVolume),
    muted: legacyBool(s.muted, defaults.muted),
    showSubtitles: legacyBool(s.showSubtitles, defaults.showSubtitles ?? true),
    voiceChoice: (['auto', 'km-KH-PisethNeural', 'km-KH-SreymomNeural'].includes(
      cleanStr(s.voiceChoice)
    )
      ? cleanStr(s.voiceChoice)
      : 'auto') as ProjectSettings['voiceChoice'],
  };
}
