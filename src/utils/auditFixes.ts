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
