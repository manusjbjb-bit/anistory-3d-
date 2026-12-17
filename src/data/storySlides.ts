import type {
  AmbientMood,
  CameraShotType,
  CharacterActionType,
  CharacterArchetype,
  CharacterProfile,
  ProductionBible,
  ProjectSettings,
  SceneAsset,
  SlideItem,
  StoryGenre,
  VoiceName,
} from '../types/studio';

export const HOTEL_REFERENCE_SHEET_URL =
  '/assets/aistudio/file_00000000f9c48211942a63dc9b14bebb_32d93c27.png';

export const LOCKED_HOTEL_CHARACTERS: CharacterProfile[] = [
  {
    id: 'CHAR_01_HOTEL_GRANDPA',
    name: 'តា សណ្ឋាគារ',
    archetype: 'male_old',
    age: 'អាយុ ៦៨ ឆ្នាំ (ម្ចាស់សណ្ឋាគារ)',
    gender: 'Male',
    faceDescription:
      'Weathered warm-tan elderly Cambodian man, thick silver-grey eyebrows, expressive brown eyes, neat silver-grey mustache and trim goatee beard, worried wise expression, NO glasses',
    hairstyle: 'Thick swept-back silver-grey hair with subtle natural side volume',
    clothing:
      'Slate blue-grey short-sleeve mandarin-collar shirt (#6b728e) with center button placket and two lower pockets, dark charcoal trousers (#2f3136), silver wristwatch on left wrist, dark brown leather strap sandals',
    bodyProportions: 'Sturdy grounded 68-year-old 3D cartoon Pixar-style male build',
    skinTone: 'Warm tanned Southeast Asian skin tone',
    personality: 'Serious, protective, solemn, haunted by the hotel secret',
    referencePrompt:
      'LOCKED CHARACTER ID CHAR_01_HOTEL_GRANDPA (តា សណ្ឋាគារ, 68yo Cambodian hotel owner): Pixar-style 3D cartoon elderly man with thick swept-back silver-grey hair, thick silver eyebrows, neat silver mustache and goatee beard, no spectacles, wearing a slate blue-grey short-sleeve mandarin-collar button shirt with two lower pockets, silver wristwatch, dark charcoal trousers, and brown leather sandals. Maintain EXACT identical face, hair, beard, outfit, and proportions from reference sheet.',
    appearance: {
      id: 'CHAR_01_HOTEL_GRANDPA',
      name: 'តា សណ្ឋាគារ',
      archetype: 'male_old',
      costume: 'hotel-owner',
      primaryColor: '#6b728e',
      accentColor: '#2f3136',
      hairColor: '#c7cdd6',
    },
    referenceImageUrl: HOTEL_REFERENCE_SHEET_URL,
    referenceCropIndex: 0,
    lockedIdentity: true,
  },
  {
    id: 'CHAR_02_VISAL',
    name: 'វិសាល',
    archetype: 'child',
    age: 'អាយុ ១២ ឆ្នាំ (ក្មេងប្រុស)',
    gender: 'Male',
    faceDescription:
      'Expressive 12-year-old Cambodian boy with large wide warm brown eyes, soft rosy cheeks, rounded cute nose, expressive brows',
    hairstyle: 'Fluffy tousled jet-black boy hair with soft layered front bangs',
    clothing:
      'Vibrant royal-blue short-sleeve collared polo shirt (#2563eb) with button placket, dark navy-black knee-length shorts (#1e2433), crisp white crew socks, royal-blue sneakers with white soles and white laces',
    bodyProportions: 'Youthful 12-year-old 3D cartoon Pixar-style boy proportions',
    skinTone: 'Warm light-golden Southeast Asian skin tone with subtle rosy cheeks',
    personality: 'Curious, innocent, brave yet easily startled by supernatural events',
    referencePrompt:
      'LOCKED CHARACTER ID CHAR_02_VISAL (វិសាល, 12yo Cambodian boy): Pixar-style 3D cartoon boy with fluffy tousled jet-black hair, large warm brown eyes, soft rosy cheeks, wearing a bright royal-blue short-sleeve collared polo shirt, dark navy-black shorts, crisp white crew socks, and royal-blue sneakers with white soles and laces. Maintain EXACT identical face, hair, outfit, and proportions from reference sheet.',
    appearance: {
      id: 'CHAR_02_VISAL',
      name: 'វិសាល',
      archetype: 'child',
      costume: 'hotel-boy',
      primaryColor: '#2563eb',
      accentColor: '#1e2433',
      hairColor: '#16161a',
    },
    referenceImageUrl: HOTEL_REFERENCE_SHEET_URL,
    referenceCropIndex: 1,
    lockedIdentity: true,
  },
  {
    id: 'CHAR_03_HOTEL_MAID',
    name: 'អ្នកបម្រើសណ្ឋាគារ',
    archetype: 'female_young',
    age: 'អាយុ ២៣ ឆ្នាំ (ស្ត្រីបម្រើ)',
    gender: 'Female',
    faceDescription:
      'Appealing 23-year-old Cambodian young woman with large expressive dark brown eyes, delicate lashes, soft pink cheeks, slender brows',
    hairstyle:
      'Glossy dark brown-black hair tied in a high flowing wavy ponytail with a pink hair tie and soft side-parted framing bangs',
    clothing:
      'Pastel rose-pink short-sleeve hotel maid uniform dress (#e87aa4) with crisp white folded collar, white sleeve cuffs, small white chest name badge, crisp white waist apron (#f8fafc) tied with a white bow at the back, and black ballet flats',
    bodyProportions: 'Slender graceful 23-year-old 3D cartoon Pixar-style young female proportions',
    skinTone: 'Warm smooth light-tan Southeast Asian skin tone',
    personality: 'Kind, hardworking, attentive, easily frightened by Room 7',
    referencePrompt:
      'LOCKED CHARACTER ID CHAR_03_HOTEL_MAID (អ្នកបម្រើសណ្ឋាគារ, 23yo Cambodian hotel maid): Pixar-style 3D cartoon young woman with glossy dark hair in a high flowing ponytail with pink tie and side-parted bangs, wearing a pastel rose-pink short-sleeve hotel maid uniform dress with crisp white collar, white cuffs, small white chest badge, crisp white waist apron with rear bow, and black ballet flats. Maintain EXACT identical face, ponytail, uniform, and proportions from reference sheet.',
    appearance: {
      id: 'CHAR_03_HOTEL_MAID',
      name: 'អ្នកបម្រើសណ្ឋាគារ',
      archetype: 'female_young',
      costume: 'hotel-maid',
      primaryColor: '#e87aa4',
      accentColor: '#f8fafc',
      hairColor: '#1c1614',
    },
    referenceImageUrl: HOTEL_REFERENCE_SHEET_URL,
    referenceCropIndex: 2,
    lockedIdentity: true,
  },
  {
    id: 'CHAR_04_FEMALE_GHOST',
    name: 'ខ្មោចស្រី',
    archetype: 'ghost_female',
    age: 'អារក្សវិញ្ញាណ (វិញ្ញាណបន្ទប់លេខ ៧)',
    gender: 'Female',
    faceDescription:
      'Haunting pale bluish-grey spectral face with dark sunken shadowed eye sockets, bright glowing white irises, gaunt cheeks, dark bruised parted lips',
    hairstyle:
      'Long wild damp-looking cascading jet-black hair with messy strands framing her pale face and flowing past her back',
    clothing:
      'Long weathered antique off-white/ivory tattered vintage ghost gown (#d6cec2) with loose torn three-quarter sleeves, frayed shredded bottom hem, subtle grime stains, barefoot',
    bodyProportions: 'Slender eerie elongated 3D cartoon spectral female figure',
    skinTone: 'Pale cold ashen bluish-grey spectral skin (#bfc7cf)',
    personality: 'Sorrowful, terrifying, vengeful, haunting Room 7 for 20 years',
    referencePrompt:
      'LOCKED CHARACTER ID CHAR_04_FEMALE_GHOST (ខ្មោចស្រី, haunting female spirit): Cinematic 3D cartoon horror female ghost with long wild damp jet-black hair, pale ashen bluish-grey skin, dark shadowed eye sockets, bright glowing white eyes, dark lips, wearing a weathered antique off-white tattered vintage long gown with shredded hem and loose sleeves, barefoot. Maintain EXACT identical ghostly face, hair, tattered ivory dress, and proportions from reference sheet.',
    appearance: {
      id: 'CHAR_04_FEMALE_GHOST',
      name: 'ខ្មោចស្រី',
      archetype: 'ghost_female',
      costume: 'horror-ghost',
      primaryColor: '#d6cec2',
      accentColor: '#9ca3af',
      hairColor: '#0c0d10',
    },
    referenceImageUrl: HOTEL_REFERENCE_SHEET_URL,
    referenceCropIndex: 3,
    lockedIdentity: true,
  },
];

export const LOCKED_HOTEL_CHAR_MAP = new Map<string, CharacterProfile>(
  LOCKED_HOTEL_CHARACTERS.map((c) => [c.id, c])
);

const CHAR_GRANDPA = LOCKED_HOTEL_CHARACTERS[0];
const CHAR_VISAL = LOCKED_HOTEL_CHARACTERS[1];
const CHAR_MAID = LOCKED_HOTEL_CHARACTERS[2];
const CHAR_GHOST = LOCKED_HOTEL_CHARACTERS[3];

export const DEFAULT_HOTEL_PRODUCTION_BIBLE: ProductionBible = {
  title: 'បន្ទប់លេខ ៧ — រឿងខ្មោចសណ្ឋាគារ',
  genre: 'horror',
  characterReferenceSheetUrl: HOTEL_REFERENCE_SHEET_URL,
  characters: LOCKED_HOTEL_CHARACTERS,
  locations: [
    {
      id: 'loc_old_hotel',
      name: 'សណ្ឋាគារចាស់ជាយក្រុង',
      sceneId: 'old-hotel',
      description: 'Old eerie Cambodian boutique hotel exterior at dusk with warm glowing HOTEL sign and shadowed palms.',
      lighting: 'Cold moonlit exterior with warm amber doorway spill',
      atmosphere: 'Mysterious quiet evening fog',
    },
    {
      id: 'loc_lobby_midnight',
      name: 'សាលទទួលភ្ញៀវសណ្ឋាគារ',
      sceneId: 'lobby-midnight',
      description: 'Vintage wooden hotel lobby reception desk, antique lamps, long shadows and key rack behind counter.',
      lighting: 'Warm dim tungsten hotel desk lamp with deep blue shadows',
      atmosphere: 'Quiet suspenseful late-night stillness',
    },
    {
      id: 'loc_door_room_7',
      name: 'មុខទ្វារបន្ទប់លេខ ៧',
      sceneId: 'door-room-7',
      description: 'Dim narrow vintage hotel hallway leading to the weathered wooden door marked Room 7 under a flickering ceiling bulb.',
      lighting: 'Flickering cold corridor light and dark doorway vignette',
      atmosphere: 'Tense eerie haunted corridor',
    },
    {
      id: 'loc_empty_room',
      name: 'ខាងក្នុងបន្ទប់លេខ ៧',
      sceneId: 'empty-room',
      description: 'Abandoned vintage hotel bedroom with old iron bed, dusty curtains, and a tall antique mirror.',
      lighting: 'Cold blue moonlight cutting through dusty shutters',
      atmosphere: 'Chilling empty room filled with dust motes',
    },
    {
      id: 'loc_mirror_ghost',
      name: 'មុខកញ្ចក់ខ្មោចបន្ទប់លេខ ៧',
      sceneId: 'mirror-ghost',
      description: 'Cracked tall antique mirror inside Room 7 reflecting eerie spectral mist and crimson shadow light.',
      lighting: 'Supernatural pale spectral backlight and deep horror shadows',
      atmosphere: 'Dense haunting supernatural dread',
    },
  ],
  generatedAt: '2026-12-15T00:00:00.000Z',
};

export const STORY_GENRE_LABELS: Record<StoryGenre, string> = {
  auto: 'ស្វ័យប្រវត្តិ (វិភាគតាម Script)',
  'khmer-folktale': 'រឿងព្រេងនិទានខ្មែរ / ប្រវត្តិសាស្ត្រ / ប្រពៃណី',
  general: 'ទូទៅ / ជីវិតប្រចាំថ្ងៃ',
  education: 'អប់រំ / ចំណេះដឹង / សាលារៀន',
  motivation: 'លើកទឹកចិត្ត / អាជីវកម្ម / គតិអប់រំ',
  romance: 'មនោសញ្ចេតនា / ស្នេហា / ដ្រាម៉ា',
  fantasy: 'វេទមន្ត / ទេវកថា / នគរអច្ឆរិយៈ',
  comedy: 'កំប្លែង / សប្បាយរីករាយ',
  action: 'សកម្មភាពប្រយុទ្ធ / ផ្សងព្រេង / រត់ដេញ',
  horror: 'រឿងខ្មោច / អាថ៌កំបាំង / រន្ធត់',
};

export const AMBIENT_MOOD_LABELS: Record<AmbientMood, string> = {
  'warm-calm': 'ភ្លេងកក់ក្តៅ / រ៉ូមែនទិក / រឿងព្រេងខ្មែរ',
  'clean-focus': 'ភ្លេងស្រទន់ / អប់រំ / បទបង្ហាញ',
  'horror-drone': 'ភ្លេងរន្ធត់ / រឿងខ្មោច / ប្រយុទ្ធអាថ៌កំបាំង',
  none: 'គ្មានភ្លេងផ្ទៃខាងក្រោយ',
};

export const CHARACTER_ARCHETYPES: Record<
  CharacterArchetype,
  { labelKm: string; shortKm: string; voiceName: VoiceName; style: string }
> = {
  narrator: {
    labelKm: 'អ្នកនិទានរឿង / អ្នកអត្ថាធិប្បាយ',
    shortKm: 'អ្នកនិទានរឿង',
    voiceName: 'Charon',
    style:
      'Speak fluent Khmer (Cambodian) in a clear, warm, engaging professional narrator voice with natural pacing',
  },
  male_young: {
    labelKm: 'ប្រុសវ័យក្មេង (យុវជន / ព្រះអង្គម្ចាស់)',
    shortKm: 'ប្រុសវ័យក្មេង',
    voiceName: 'Puck',
    style:
      'Speak fluent Khmer (Cambodian) in the natural voice of a 22-year-old young Cambodian man, expressive and clear',
  },
  male_old: {
    labelKm: 'បុរសវ័យចំណាស់ (លោកតា / គ្រូ / ឪពុក)',
    shortKm: 'បុរសវ័យចំណាស់',
    voiceName: 'Fenrir',
    style:
      'Speak fluent Khmer (Cambodian) in the deep, seasoned voice of a 65-year-old Cambodian grandfather or elder',
  },
  female_young: {
    labelKm: 'ស្ត្រីវ័យក្មេង (នារី / ព្រះនាង)',
    shortKm: 'ស្ត្រីវ័យក្មេង',
    voiceName: 'Zephyr',
    style:
      'Speak fluent Khmer (Cambodian) in the natural, bright, expressive voice of a 22-year-old young Cambodian woman',
  },
  female_old: {
    labelKm: 'ស្ត្រីវ័យចំណាស់ (លោកយាយ / ម្តាយ)',
    shortKm: 'ស្ត្រីវ័យចំណាស់',
    voiceName: 'Kore',
    style:
      'Speak fluent Khmer (Cambodian) in the gentle, weathered voice of a 68-year-old Cambodian grandmother',
  },
  child: {
    labelKm: 'ក្មេង / កុមារ (សំឡេងតូចស្រួច)',
    shortKm: 'ក្មេង / កុមារ',
    voiceName: 'Zephyr',
    style:
      'Speak fluent Khmer (Cambodian) in the bright, high-pitched, innocent voice of a 7-year-old Cambodian child',
  },
  king: {
    labelKm: 'ព្រះមហាក្សត្រ / ស្ដេច / មេទ័ព',
    shortKm: 'ព្រះមហាក្សត្រ',
    voiceName: 'Fenrir',
    style:
      'Speak fluent Khmer (Cambodian) in a noble, commanding, dignified royal king voice',
  },
  queen: {
    labelKm: 'ព្រះមហេសី / ព្រះនាង / ទេពធីតា',
    shortKm: 'ព្រះមហេសី',
    voiceName: 'Zephyr',
    style:
      'Speak fluent Khmer (Cambodian) in a graceful, regal, gentle royal queen or princess voice',
  },
  monster_giant: {
    labelKm: 'យក្ស / បិសាច / សត្វចម្លែក (Fantasy / Horror)',
    shortKm: 'យក្ស / បិសាច',
    voiceName: 'Fenrir',
    style:
      'Speak fluent Khmer (Cambodian) in a booming, deep, menacing giant or monster voice',
  },
  ghost_female: {
    labelKm: 'ខ្មោចស្ត្រី / វិញ្ញាណអាថ៌កំបាំង (រឿងខ្មោច)',
    shortKm: 'ខ្មោចស្ត្រី',
    voiceName: 'Kore',
    style:
      'Speak fluent Khmer (Cambodian) in a chilling, cold, ghostly female whisper-like voice full of eerie sorrow',
  },
};

export const VOICE_OPTIONS: Record<
  VoiceName,
  { labelKm: string; defaultStyle: string }
> = {
  Charon: {
    labelKm: 'Charon · អ្នកនិទានរឿង / ពិធីករ',
    defaultStyle: CHARACTER_ARCHETYPES.narrator.style,
  },
  Kore: {
    labelKm: 'Kore · ស្ត្រីចាស់ / អាថ៌កំបាំង',
    defaultStyle: CHARACTER_ARCHETYPES.female_old.style,
  },
  Fenrir: {
    labelKm: 'Fenrir · បុរសវ័យចំណាស់ / ស្ដេច / យក្ស',
    defaultStyle: CHARACTER_ARCHETYPES.male_old.style,
  },
  Puck: {
    labelKm: 'Puck · ប្រុសវ័យក្មេង / ក្មេង',
    defaultStyle: CHARACTER_ARCHETYPES.male_young.style,
  },
  Zephyr: {
    labelKm: 'Zephyr · ស្ត្រីវ័យក្មេង / ព្រះនាង',
    defaultStyle: CHARACTER_ARCHETYPES.female_young.style,
  },
};

export const SCENE_ASSETS: SceneAsset[] = [
  {
    id: 'khmer-village',
    labelKm: 'ភូមិខ្មែរ ផ្ទះឈើ វាលស្រែ និងស្រះឈូក',
    src: '/src/assets/images/scene_khmer_village_1797264899548.jpg',
    category: 'folktale',
  },
  {
    id: 'angkor-temple',
    labelKm: 'ប្រាសាទបុរាណខ្មែរ / អង្គរ (3D)',
    src: '',
    category: 'folktale',
    previewGradient: 'bg-gradient-to-br from-amber-900 via-orange-950 to-stone-950',
  },
  {
    id: 'royal-palace',
    labelKm: 'ព្រះបរមរាជវាំង និងបល្ល័ង្កមាស (3D)',
    src: '',
    category: 'folktale',
    previewGradient: 'bg-gradient-to-br from-yellow-800 via-rose-950 to-amber-950',
  },
  {
    id: 'magic-forest',
    labelKm: 'ព្រៃវេទមន្តភ្លឺអច្ឆរិយៈ (3D Fantasy)',
    src: '',
    category: 'folktale',
    previewGradient: 'bg-gradient-to-br from-indigo-950 via-fuchsia-950 to-teal-950',
  },
  {
    id: 'action-arena',
    labelKm: 'ភ្នំថ្ម និងទីលានផ្សងព្រេងប្រយុទ្ធ (3D Action)',
    src: '',
    category: 'folktale',
    previewGradient: 'bg-gradient-to-br from-orange-950 via-stone-900 to-red-950',
  },
  {
    id: 'temple-pagoda',
    labelKm: 'វត្តអារាមខ្មែរ និងចេតិយមាស (3D)',
    src: '',
    category: 'folktale',
    previewGradient: 'bg-gradient-to-br from-amber-800 via-red-950 to-stone-900',
  },
  {
    id: 'river-pond',
    labelKm: 'ស្ទឹង ទន្លេ និងកំពង់ទឹក (3D)',
    src: '',
    category: 'general',
    previewGradient: 'bg-gradient-to-br from-sky-800 via-teal-900 to-emerald-950',
  },
  {
    id: 'mountain-forest',
    labelKm: 'ព្រៃភ្នំ ទឹកជ្រោះ និងធម្មជាតិស្រស់បំព្រង (3D)',
    src: '',
    category: 'general',
    previewGradient: 'bg-gradient-to-br from-emerald-800 via-green-950 to-sky-950',
  },
  {
    id: 'bedroom',
    labelKm: 'បន្ទប់ដេក និងគ្រែគ្របភួយ (3D)',
    src: '',
    category: 'general',
    previewGradient: 'bg-gradient-to-br from-indigo-950 via-amber-950 to-stone-900',
  },
  {
    id: 'kitchen-dining',
    labelKm: 'ផ្ទះបាយ និងតុបាយគ្រួសារ (3D)',
    src: '',
    category: 'general',
    previewGradient: 'bg-gradient-to-br from-amber-900 via-orange-950 to-stone-900',
  },
  {
    id: 'market-street',
    labelKm: 'ផ្សារ និងផ្លូវភូមិខ្មែរ (3D)',
    src: '',
    category: 'folktale',
    previewGradient: 'bg-gradient-to-br from-rose-950 via-amber-900 to-stone-900',
  },
  {
    id: 'home-living',
    labelKm: 'ក្នុងផ្ទះ និងគ្រួសារ',
    src: '/src/assets/images/scene_home_living_1797264895246.jpg',
    category: 'general',
  },
  {
    id: 'office-work',
    labelKm: 'ការិយាល័យ និងការងារ',
    src: '/src/assets/images/scene_office_work_1797264914514.jpg',
    category: 'general',
  },
  {
    id: 'city-street',
    labelKm: 'ផ្លូវថ្នល់ទីក្រុង',
    src: '/src/assets/images/scene_city_street_1797264896894.jpg',
    category: 'general',
  },
  {
    id: 'park-garden',
    labelKm: 'សួនច្បារផ្កា និងដើមឈើ (រ៉ូមែនទិក)',
    src: '/src/assets/images/scene_park_garden_1797264898194.jpg',
    category: 'general',
  },
  {
    id: 'hospital-room',
    labelKm: 'មន្ទីរពេទ្យ / ថែទាំសុខភាព',
    src: '/src/assets/images/scene_hospital_room_1797264935525.jpg',
    category: 'general',
  },
  {
    id: 'sunrise-countryside',
    labelKm: 'វាលស្រែ និងដើមត្នោតថ្ងៃរះ',
    src: '/src/assets/images/scene_sunrise_countryside_1797261952273.jpg',
    category: 'folktale',
  },
  {
    id: 'modern-city',
    labelKm: 'ទីក្រុងទំនើបពេលល្ងាច',
    src: '/src/assets/images/scene_modern_city_night_1797261952792.jpg',
    category: 'general',
  },
  {
    id: 'cozy-cafe',
    labelKm: 'ហាងកាហ្វេកក់ក្តៅ',
    src: '/src/assets/images/scene_cozy_cafe_talk_1797261952609.jpg',
    category: 'general',
  },
  {
    id: 'minimal-studio',
    labelKm: 'ស្ទូឌីយោបទបង្ហាញ / អប់រំ',
    src: '/src/assets/images/scene_minimal_studio_bg_1797261951497.jpg',
    category: 'general',
  },
  {
    id: 'ocean-sunset',
    labelKm: 'មាត់សមុទ្រថ្ងៃលិច (រ៉ូមែនទិក)',
    src: '/src/assets/images/scene_ocean_sunset_1797261953498.jpg',
    category: 'general',
  },
  {
    id: 'classroom-library',
    labelKm: 'ថ្នាក់រៀន និងបណ្ណាល័យ',
    src: '/src/assets/images/scene_classroom_library_1797261951883.jpg',
    category: 'general',
  },
  {
    id: 'warm-aurora',
    labelKm: 'ពន្លឺកក់ក្តៅអណ្តែត (3D ឆាក)',
    src: '',
    category: 'general',
    previewGradient: 'bg-gradient-to-br from-amber-950 via-orange-950 to-stone-950',
  },
  {
    id: 'clean-corporate',
    labelKm: 'ផ្ទៃអប់រំ & អាជីវកម្ម (3D ឆាក)',
    src: '',
    category: 'general',
    previewGradient: 'bg-gradient-to-br from-slate-900 via-sky-950 to-slate-950',
  },
  {
    id: 'starry-sky',
    labelKm: 'មេឃផ្កាយពេលរាត្រី (3D ឆាក)',
    src: '',
    category: 'general',
    previewGradient: 'bg-gradient-to-b from-indigo-950 via-slate-900 to-black',
  },
  {
    id: 'old-hotel',
    labelKm: 'សណ្ឋាគារចាស់ / ផ្ទះខ្មោច',
    src: '/src/assets/images/scene_old_hotel_1797251967993.jpg',
    category: 'horror',
  },
  {
    id: 'lobby-midnight',
    labelKm: 'បញ្ជរទទួលភ្ញៀវពេលយប់',
    src: '/src/assets/images/scene_lobby_midnight_1797251968840.jpg',
    category: 'horror',
  },
  {
    id: 'door-room-7',
    labelKm: 'ទ្វារបន្ទប់លេខ ៧',
    src: '/src/assets/images/scene_door_room_seven_1797251973492.jpg',
    category: 'horror',
  },
  {
    id: 'empty-room',
    labelKm: 'បន្ទប់ចាស់ និងកញ្ចក់ធំ',
    src: '/src/assets/images/scene_empty_room_bed_1797251969153.jpg',
    category: 'horror',
  },
  {
    id: 'mirror-ghost',
    labelKm: 'ស្រមោលស្ត្រីក្នុងកញ្ចក់',
    src: '/src/assets/images/scene_mirror_ghost_1797251970263.jpg',
    category: 'horror',
  },
  {
    id: 'mirror-morning',
    labelKm: 'ព្រឹកឡើង និងស្នាមម្រាមដៃ',
    src: '/src/assets/images/scene_mirror_morning_1797251974004.jpg',
    category: 'horror',
  },
  {
    id: 'storm-night',
    labelKm: 'យប់ភ្លៀងផ្គររន្ទះ (3D)',
    src: '',
    category: 'horror',
    previewGradient: 'bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-950',
  },
  {
    id: 'misty-forest',
    labelKm: 'ព្រៃអ័ព្ទពន្លឺព្រះច័ន្ទ (3D)',
    src: '',
    category: 'horror',
    previewGradient: 'bg-gradient-to-b from-slate-800 via-teal-950 to-zinc-950',
  },
  {
    id: 'blood-eclipse',
    labelKm: 'ព្រះច័ន្ទក្រហមរន្ធត់ (3D)',
    src: '',
    category: 'horror',
    previewGradient: 'bg-gradient-to-tr from-black via-rose-950 to-red-900/80',
  },
  {
    id: 'pitch-black',
    labelKm: 'ភាពងងឹតសូន្យឈឹង',
    src: '',
    category: 'horror',
    previewGradient: 'bg-gradient-to-br from-zinc-950 to-black',
  },
];

export const ANIMATION_LABELS: Record<SlideItem['textAnimation'], string> = {
  'fade-up': 'អក្សររសាត់ឡើង',
  typewriter: 'វាយអក្សរបង្ហាញ',
  'zoom-cinematic': 'ពង្រីកបែបភាពយន្ត',
  'glitch-horror': 'រង្គើភ័យរន្ធត់',
  'slide-left': 'រអិលចូលពីស្តាំ',
  'blur-reveal': 'ព្រិលទៅច្បាស់',
  'blood-drop': 'ពន្លឺក្រហមញ័រ',
};

export const CAMERA_LABELS: Record<SlideItem['cameraMotion'], string> = {
  'zoom-in': 'ពង្រីកចូលយឺតៗ',
  'zoom-out': 'បង្រួមចេញយឺតៗ',
  'pan-left': 'រំកិលកាមេរ៉ាទៅឆ្វេង',
  'pan-right': 'រំកិលកាមេរ៉ាទៅស្តាំ',
  drift: 'អណ្តែតយឺតៗ',
  'horror-shake': 'រង្គើកាមេរ៉ារន្ធត់',
  static: 'នៅស្ងៀម',
};

export const TRANSITION_LABELS: Record<SlideItem['transition'], string> = {
  crossfade: 'រលាយចូលគ្នា',
  'dip-black': 'ងងឹតរួចភ្លឺឡើង',
  'glitch-flash': 'ភ្លឹបភ្លែតភ័យរន្ធត់',
  'slide-push': 'រុញស្លាយប្តូរឈុត',
};

export const COLOR_GRADE_LABELS: Record<SlideItem['colorGrade'], string> = {
  natural: 'ពណ៌ធម្មជាតិច្បាស់ល្អ',
  'golden-sun': 'ពន្លឺមាសកក់ក្តៅ (រឿងព្រេង/រ៉ូមែនទិក)',
  'ocean-calm': 'ពណ៌ខៀវស្រទន់',
  'clean-studio': 'ស្ទូឌីយោទំនើប (អប់រំ/ព័ត៌មាន)',
  'fog-dawn': 'អ័ព្ទព្រឹកព្រលឹម',
  'warm-hotel': 'ភ្លើងលឿងចាស់',
  'cold-moon': 'ពន្លឺព្រះច័ន្ទត្រជាក់ (Fantasy/Horror)',
  'blood-crimson': 'ក្រហមរន្ធត់ / ប្រយុទ្ធ',
  'pitch-black': 'ងងឹតសូន្យ',
};

export const SFX_LABELS: Record<SlideItem['sfx'], string> = {
  none: 'គ្មានសំឡេងបន្ថែម',
  chime: 'សំឡេងជួងស្រទន់ (Chime)',
  whoosh: 'សំឡេងរំកិលប្តូរឈុត (Whoosh)',
  pop: 'សំឡេងផុសស្រាល (Pop)',
  phone: 'សំឡេងទូរស័ព្ទរោទ៍',
  knock: 'គោះទ្វារ «កុក... កុក...»',
  creak: 'សំឡេងបើកទ្វារចាស់',
  sting: 'សំឡេងរន្ធត់ភ្ញាក់ផ្អើល',
  heartbeat: 'សំឡេងបេះដូងលោត',
  blackout: 'សំឡេងភ្លើងរលត់',
  whisper: 'សំឡេងខ្យល់ខ្សឹប',
};

export const CHARACTER_ACTION_LABELS: Record<CharacterActionType, string> = {
  sleep: 'ដេកលើគ្រែ / គ្របភួយ / គេងលក់ (3D គ្រែ+ភួយ)',
  'wake-up': 'ភ្ញាក់ពីដេក / ក្រោកពត់ខ្លួន / ស្ងាប',
  eat: 'ញ៉ាំបាយ / ហូបអាហារ (កាន់ចានបាយ និងស្លាបព្រា)',
  cook: 'ដាំបាយ / ធ្វើម្ហូប (កាន់វែកកូរឆ្នាំង)',
  sweep: 'បោសផ្ទះ / ធ្វើការងារផ្ទះ (កាន់អំបោស)',
  farm: 'ធ្វើស្រែចម្ការ / កាប់ដី (កាន់ចបកាប់)',
  play: 'លេងទូរស័ព្ទ / ខ្ជិលលេងហ្គេម (កាន់ទូរស័ព្ទ)',
  cry: 'យំសោកសៅ / ជូតទឹកភ្នែក',
  pray: 'លុតជង្គង់សុំទោស / សំពះបួងសួង',
  carry: 'យួរកន្ត្រក / ទៅផ្សារ / កាន់អីវ៉ាន់',
  talk: 'សន្ទនាសម្ដែង (កាយវិការដៃធម្មជាតិ)',
  explain: 'ពន្យល់ / ណែនាំ',
  teach: 'បង្រៀននៅក្ដារខៀន (កាន់ដងចង្អុល)',
  study: 'អង្គុយរៀន / អានសៀវភៅលើតុ',
  work: 'អង្គុយធ្វើការ / វាយកុំព្យូទ័រ Laptop',
  drink: 'អង្គុយផឹកកាហ្វេ / ជជែកគ្នានៅតុ',
  'sit-talk': 'អង្គុយជជែកសន្ទនា (លើកៅអី/សាឡុង/បល្ល័ង្ក)',
  walk: 'ដើរឆ្លងកាត់ឈុត / ធ្វើដំណើរ',
  run: 'រត់ប្រញាប់ / ដេញតាម / ភ័យរត់',
  sampeah: 'លើកដៃសំពះគោរពបែបខ្មែរ',
  knock: 'លើកដៃគោះទ្វារ',
  fight: 'ប្រយុទ្ធកាន់ដាវ / សកម្មភាពវាយតប់ (Action)',
  'cast-magic': 'ប្រើវេទមន្ត / កាន់ដំបងវេទមន្តភ្លឺ (Fantasy)',
  romance: 'ស្នេហារ៉ូមែនទិក / សម្លឹងគ្នាដោយក្ដីស្រឡាញ់',
  laugh: 'សើចកំប្លែងសប្បាយរីករាយ (Comedy)',
  think: 'គិតពិចារណា / ឆ្ងល់',
  happy: 'សប្បាយរីករាយ / ញញឹម',
  wave: 'លើកដៃស្វាគមន៍ / ជំរាបសួរ',
  sad: 'ក្រៀមក្រំ / ព្រួយបារម្ភ',
  surprised: 'ភ្ញាក់ផ្អើល',
  angry: 'ខឹង / ម៉ឺងម៉ាត់',
  scared: 'ភ័យខ្លាច / ញ័រខ្លួន',
  none: 'ឈុតទិដ្ឋភាព 3D ពេញ (គ្មានតួអង្គ)',
};

export const CAMERA_SHOT_LABELS: Record<CameraShotType, string> = {
  medium: 'មុំកាមេរ៉ាពាក់កណ្តាលខ្លួន (Medium 3/4)',
  closeup: 'មុំកាមេរ៉ាជិតមុខបែបភាពយន្ត (Close-Up)',
  'two-shot': 'ឈុតសន្ទនា ២ តួអង្គ (Two-Shot)',
  'over-shoulder': 'មុំកាមេរ៉ាឆ្លងស្មា (Over-the-Shoulder)',
  'walk-in': 'តួអង្គដើរចូលឈុត (Walk-In)',
  'wide-stage': 'មុំកាមេរ៉ាទិដ្ឋភាពធំ (Wide Shot)',
};

export const DEFAULT_PROJECT_SETTINGS: ProjectSettings = {
  title: 'រឿងខ្មោច៖ បន្ទប់លេខ ៧',
  episode: 'ភាគទី១៖ អ្នកដែលគោះទ្វារពេលយប់',
  storyGenre: 'auto',
  ambientMood: 'horror-drone',
  aspectRatio: '16:9',
  show3DCharacters: true,
  visualMode: 'ai3d',
  letterbox: true,
  filmGrain: true,
  dustParticles: true,
  voiceVolume: 1.0,
  ambientDroneVolume: 0.34,
  sfxVolume: 0.72,
  customAudioVolume: 0.85,
  muted: false,
};

export const INITIAL_STORY_SLIDES: SlideItem[] = [
  {
    id: 'slide-01',
    kicker: 'រឿងខ្មោចសណ្ឋាគារ · 3D CARTOON',
    text: 'បន្ទប់លេខ ៧',
    subtext: 'ភាគទី១៖ អាថ៌កំបាំងសណ្ឋាគារចាស់',
    duration: 4.5,
    sceneId: 'old-hotel',
    textAnimation: 'zoom-cinematic',
    cameraMotion: 'zoom-in',
    transition: 'dip-black',
    colorGrade: 'cold-moon',
    sfx: 'whisper',
    speakerRole: 'narrator',
    characterAction: 'none',
    cameraShot: 'wide-stage',
    showCharacter: false,
    voiceName: 'Charon',
    textPosition: 'center',
    fontSize: 1.25,
    textColor: '#F8FAFC',
    isTitleCard: true,
    flickerLight: true,
  },
  {
    id: 'slide-02',
    kicker: 'ឈុតទី ០២ · ការនិទានរឿង (Audio Only)',
    text: 'នៅសណ្ឋាគារចាស់មួយជាយក្រុង នាពេលព្រលប់ស្ងាត់ជ្រងំ វិសាល ក្មេងប្រុសអាយុ ១២ ឆ្នាំ បានមកជួយការងារ តា សណ្ឋាគារ និង អ្នកបម្រើសណ្ឋាគារ។',
    duration: 5.5,
    sceneId: 'old-hotel',
    textAnimation: 'fade-up',
    cameraMotion: 'zoom-in',
    transition: 'crossfade',
    colorGrade: 'warm-hotel',
    sfx: 'none',
    speakerRole: 'narrator',
    characterId: CHAR_GRANDPA.id,
    secondaryCharacterId: CHAR_VISAL.id,
    tertiaryCharacterId: CHAR_MAID.id,
    characterName: CHAR_GRANDPA.name,
    characterArchetype: CHAR_GRANDPA.archetype,
    characterAppearance: CHAR_GRANDPA.appearance,
    secondaryArchetype: CHAR_VISAL.archetype,
    secondaryAppearance: CHAR_VISAL.appearance,
    tertiaryArchetype: CHAR_MAID.archetype,
    tertiaryAppearance: CHAR_MAID.appearance,
    characterAction: 'think',
    secondaryAction: 'walk',
    tertiaryAction: 'talk',
    cameraShot: 'wide-stage',
    showCharacter: true,
    voiceName: 'Charon',
    textPosition: 'bottom',
    fontSize: 0.96,
    textColor: '#F4F4F5',
    flickerLight: false,
  },
  {
    id: 'slide-03',
    kicker: 'ឈុតទី ០៣ · ការនិទានរឿង (Audio Only)',
    text: 'ក្នុងសាលទទួលភ្ញៀវដ៏ស្ងប់ស្ងាត់ តា សណ្ឋាគារ បានហៅ វិសាល និង អ្នកបម្រើសណ្ឋាគារ មកស្ដាប់ការផ្ដែផ្ដាំដ៏សំខាន់មុនពេលយប់ជ្រៅ។',
    duration: 5.5,
    sceneId: 'lobby-midnight',
    textAnimation: 'fade-up',
    cameraMotion: 'pan-right',
    transition: 'crossfade',
    colorGrade: 'warm-hotel',
    sfx: 'none',
    speakerRole: 'narrator',
    characterId: CHAR_GRANDPA.id,
    secondaryCharacterId: CHAR_VISAL.id,
    tertiaryCharacterId: CHAR_MAID.id,
    characterName: CHAR_GRANDPA.name,
    characterArchetype: CHAR_GRANDPA.archetype,
    characterAppearance: CHAR_GRANDPA.appearance,
    secondaryArchetype: CHAR_VISAL.archetype,
    secondaryAppearance: CHAR_VISAL.appearance,
    tertiaryArchetype: CHAR_MAID.archetype,
    tertiaryAppearance: CHAR_MAID.appearance,
    characterAction: 'explain',
    secondaryAction: 'think',
    tertiaryAction: 'think',
    cameraShot: 'two-shot',
    showCharacter: true,
    voiceName: 'Charon',
    textPosition: 'bottom',
    fontSize: 0.96,
    textColor: '#F4F4F5',
    flickerLight: false,
  },
  {
    id: 'slide-04',
    kicker: 'ឈុតទី ០៤ · តា សណ្ឋាគារ និយាយព្រមាន',
    text: '«វិសាល! អ្នកបម្រើ! បន្ទប់ទាំងអស់អាចចូលសម្អាតបាន លើកលែងតែបន្ទប់លេខ ៧។ មិនថាឮសំឡេងអ្វីក៏ដោយ កុំបើកទ្វារឱ្យសោះ!»',
    subtext: 'តា សណ្ឋាគារ និយាយព្រមានទៅកាន់ វិសាល និង អ្នកបម្រើសណ្ឋាគារ',
    duration: 6.5,
    sceneId: 'lobby-midnight',
    textAnimation: 'typewriter',
    cameraMotion: 'pan-right',
    transition: 'crossfade',
    colorGrade: 'warm-hotel',
    sfx: 'none',
    speakerRole: 'character',
    speakerCharacterId: CHAR_GRANDPA.id,
    characterId: CHAR_GRANDPA.id,
    secondaryCharacterId: CHAR_VISAL.id,
    tertiaryCharacterId: CHAR_MAID.id,
    characterName: CHAR_GRANDPA.name,
    characterArchetype: CHAR_GRANDPA.archetype,
    characterAppearance: CHAR_GRANDPA.appearance,
    secondaryArchetype: CHAR_VISAL.archetype,
    secondaryAppearance: CHAR_VISAL.appearance,
    tertiaryArchetype: CHAR_MAID.archetype,
    tertiaryAppearance: CHAR_MAID.appearance,
    characterAction: 'angry',
    secondaryAction: 'surprised',
    tertiaryAction: 'scared',
    cameraShot: 'two-shot',
    showCharacter: true,
    voiceName: 'Fenrir',
    textPosition: 'bottom',
    fontSize: 0.95,
    textColor: '#FEF3C7',
    flickerLight: false,
  },
  {
    id: 'slide-05',
    kicker: 'ឈុតទី ០៥ · ការនិទានរឿង (Audio Only)',
    text: 'ឮការហាមឃាត់ដ៏គួរឱ្យសង្ស័យនេះ វិសាល និង អ្នកបម្រើសណ្ឋាគារ បានងាកមើលទៅច្រកផ្លូវងងឹតឆ្ពោះទៅទ្វារបន្ទប់លេខ ៧។',
    duration: 5.0,
    sceneId: 'door-room-7',
    textAnimation: 'fade-up',
    cameraMotion: 'zoom-in',
    transition: 'crossfade',
    colorGrade: 'cold-moon',
    sfx: 'none',
    speakerRole: 'narrator',
    characterId: CHAR_VISAL.id,
    secondaryCharacterId: CHAR_MAID.id,
    characterName: CHAR_VISAL.name,
    characterArchetype: CHAR_VISAL.archetype,
    characterAppearance: CHAR_VISAL.appearance,
    secondaryArchetype: CHAR_MAID.archetype,
    secondaryAppearance: CHAR_MAID.appearance,
    characterAction: 'think',
    secondaryAction: 'scared',
    cameraShot: 'two-shot',
    showCharacter: true,
    voiceName: 'Charon',
    textPosition: 'bottom',
    fontSize: 0.96,
    textColor: '#F4F4F5',
    flickerLight: false,
  },
  {
    id: 'slide-06',
    kicker: 'ឈុតទី ០៦ · វិសាល សួរលោកតា',
    text: '«ហេតុអ្វីទៅលោកតា? តើមានអ្នកណានៅក្នុងបន្ទប់លេខ ៧ មែនទេ?»',
    subtext: 'វិសាល សួរទៅកាន់ តា សណ្ឋាគារ ដោយក្ដីងឿងឆ្ងល់',
    duration: 5.0,
    sceneId: 'lobby-midnight',
    textAnimation: 'fade-up',
    cameraMotion: 'zoom-in',
    transition: 'crossfade',
    colorGrade: 'warm-hotel',
    sfx: 'none',
    speakerRole: 'character',
    speakerCharacterId: CHAR_VISAL.id,
    characterId: CHAR_VISAL.id,
    secondaryCharacterId: CHAR_GRANDPA.id,
    characterName: CHAR_VISAL.name,
    characterArchetype: CHAR_VISAL.archetype,
    characterAppearance: CHAR_VISAL.appearance,
    secondaryArchetype: CHAR_GRANDPA.archetype,
    secondaryAppearance: CHAR_GRANDPA.appearance,
    characterAction: 'surprised',
    secondaryAction: 'sad',
    cameraShot: 'two-shot',
    showCharacter: true,
    voiceName: 'Zephyr',
    textPosition: 'bottom',
    fontSize: 0.98,
    textColor: '#F4F4F5',
    flickerLight: false,
  },
  {
    id: 'slide-07',
    kicker: 'ឈុតទី ០៧ · តា សណ្ឋាគារ ពន្យល់ប្រវត្តិខ្មោច',
    text: '«ព្រោះអ្នកដែលនៅក្នុងបន្ទប់នោះ... មិនមែនជាមនុស្សទេ! នាងជាខ្មោចស្រីដែលជាប់វិញ្ញាណនៅបន្ទប់លេខ ៧ តាំងពី ២០ ឆ្នាំមុន!»',
    subtext: 'តា សណ្ឋាគារ ពន្យល់ប្រវត្តិអាថ៌កំបាំងប្រាប់ វិសាល និង អ្នកបម្រើ',
    duration: 6.5,
    sceneId: 'lobby-midnight',
    textAnimation: 'blur-reveal',
    cameraMotion: 'zoom-in',
    transition: 'dip-black',
    colorGrade: 'cold-moon',
    sfx: 'whisper',
    speakerRole: 'character',
    speakerCharacterId: CHAR_GRANDPA.id,
    characterId: CHAR_GRANDPA.id,
    secondaryCharacterId: CHAR_VISAL.id,
    tertiaryCharacterId: CHAR_MAID.id,
    characterName: CHAR_GRANDPA.name,
    characterArchetype: CHAR_GRANDPA.archetype,
    characterAppearance: CHAR_GRANDPA.appearance,
    secondaryArchetype: CHAR_VISAL.archetype,
    secondaryAppearance: CHAR_VISAL.appearance,
    tertiaryArchetype: CHAR_MAID.archetype,
    tertiaryAppearance: CHAR_MAID.appearance,
    characterAction: 'explain',
    secondaryAction: 'scared',
    tertiaryAction: 'scared',
    cameraShot: 'two-shot',
    showCharacter: true,
    voiceName: 'Fenrir',
    textPosition: 'bottom',
    fontSize: 0.95,
    textColor: '#FEF3C7',
    flickerLight: true,
  },
  {
    id: 'slide-08',
    kicker: 'ឈុតទី ០៨ · ការនិទានរឿង · អ្នកបម្រើបោសច្រកផ្លូវ',
    text: 'យប់ម៉ោង ១២ អ្នកបម្រើសណ្ឋាគារ កំពុងបោសសម្អាតច្រកផ្លូវមុខបន្ទប់លេខ ៧ ស្រាប់តែឮសំឡេងគោះទ្វារ «កុក... កុក... កុក...» យ៉ាងរន្ធត់!',
    duration: 6.0,
    sceneId: 'door-room-7',
    textAnimation: 'glitch-horror',
    cameraMotion: 'zoom-in',
    transition: 'glitch-flash',
    colorGrade: 'cold-moon',
    sfx: 'knock',
    speakerRole: 'narrator',
    characterId: CHAR_MAID.id,
    characterName: CHAR_MAID.name,
    characterArchetype: CHAR_MAID.archetype,
    characterAppearance: CHAR_MAID.appearance,
    characterAction: 'sweep',
    cameraShot: 'medium',
    showCharacter: true,
    voiceName: 'Charon',
    textPosition: 'bottom',
    fontSize: 0.95,
    textColor: '#F8FAFC',
    flickerLight: true,
    stageDirection: {
      timeOfDay: 'night',
      weather: 'clear',
      interaction: 'none',
      primary: {
        posture: 'stand',
        movement: 'still',
        armGesture: 'swing-tool',
        headGesture: 'tilt-curious',
        emotion: 'scared',
        prop: 'broom',
        vfx: 'none',
      },
    },
  },
  {
    id: 'slide-09',
    kicker: 'ឈុតទី ០៩ · ខ្មោចស្រី និយាយពីក្នុងបន្ទប់លេខ ៧',
    text: '«ជួយខ្ញុំផង... ខ្ញុំត្រូវបានគេចាក់សោនៅទីនេះ... បើកទ្វារបន្ទប់លេខ ៧ ឱ្យខ្ញុំផង...»',
    subtext: 'ខ្មោចស្រី ខ្សឹបហៅចេញពីខាងក្នុងបន្ទប់លេខ ៧',
    duration: 6.0,
    sceneId: 'door-room-7',
    textAnimation: 'blood-drop',
    cameraMotion: 'zoom-in',
    transition: 'crossfade',
    colorGrade: 'cold-moon',
    sfx: 'whisper',
    speakerRole: 'character',
    speakerCharacterId: CHAR_GHOST.id,
    characterId: CHAR_GHOST.id,
    characterName: CHAR_GHOST.name,
    characterArchetype: CHAR_GHOST.archetype,
    characterAppearance: CHAR_GHOST.appearance,
    characterAction: 'sad',
    cameraShot: 'closeup',
    showCharacter: true,
    voiceName: 'Kore',
    textPosition: 'bottom',
    fontSize: 0.98,
    textColor: '#FECDD3',
    flickerLight: true,
  },
  {
    id: 'slide-10',
    kicker: 'ឈុតទី ១០ · ការនិទានរឿង (Audio Only)',
    text: 'សំឡេងត្រជាក់ស្រៀប និងសោកសៅរបស់ខ្មោចស្រីបានបន្លឺរន្ទឺពេញច្រកផ្លូវ ធ្វើឱ្យ អ្នកបម្រើសណ្ឋាគារ និង វិសាល ញ័រខ្លួនទទ្រើក។',
    duration: 5.5,
    sceneId: 'door-room-7',
    textAnimation: 'blur-reveal',
    cameraMotion: 'drift',
    transition: 'crossfade',
    colorGrade: 'cold-moon',
    sfx: 'heartbeat',
    speakerRole: 'narrator',
    characterId: CHAR_MAID.id,
    secondaryCharacterId: CHAR_VISAL.id,
    characterName: CHAR_MAID.name,
    characterArchetype: CHAR_MAID.archetype,
    characterAppearance: CHAR_MAID.appearance,
    secondaryArchetype: CHAR_VISAL.archetype,
    secondaryAppearance: CHAR_VISAL.appearance,
    characterAction: 'scared',
    secondaryAction: 'scared',
    cameraShot: 'two-shot',
    showCharacter: true,
    voiceName: 'Charon',
    textPosition: 'bottom',
    fontSize: 0.95,
    textColor: '#F8FAFC',
    flickerLight: true,
  },
  {
    id: 'slide-11',
    kicker: 'ឈុតទី ១១ · អ្នកបម្រើសណ្ឋាគារ ស្រែកសុំជំនួយ',
    text: '«វិសាល! លោកតា! ជួយផង! ទ្វារបន្ទប់លេខ ៧ បើកដោយខ្លួនឯងហើយ ជួយពួកខ្ញុំផង!»',
    subtext: 'អ្នកបម្រើសណ្ឋាគារ ស្រែកសុំជំនួយទាំងភ័យស្លន់ស្លោ',
    duration: 5.5,
    sceneId: 'door-room-7',
    textAnimation: 'glitch-horror',
    cameraMotion: 'horror-shake',
    transition: 'glitch-flash',
    colorGrade: 'blood-crimson',
    sfx: 'sting',
    speakerRole: 'character',
    speakerCharacterId: CHAR_MAID.id,
    characterId: CHAR_MAID.id,
    secondaryCharacterId: CHAR_VISAL.id,
    characterName: CHAR_MAID.name,
    characterArchetype: CHAR_MAID.archetype,
    characterAppearance: CHAR_MAID.appearance,
    secondaryArchetype: CHAR_VISAL.archetype,
    secondaryAppearance: CHAR_VISAL.appearance,
    characterAction: 'scared',
    secondaryAction: 'surprised',
    cameraShot: 'two-shot',
    showCharacter: true,
    voiceName: 'Zephyr',
    textPosition: 'bottom',
    fontSize: 0.95,
    textColor: '#FFE4E6',
    flickerLight: true,
  },
  {
    id: 'slide-12',
    kicker: 'ឈុតទី ១២ · ការនិទានរឿង · ខ្មោចអណ្ដែតចេញពីកញ្ចក់',
    text: 'ភ្លាមនោះ ខ្មោចស្រី សក់ខ្មៅវែង ភ្នែកសភ្លឺចែងចាំង ស្លៀករ៉ូបសរហែក បានអណ្ដែតចេញពីកញ្ចក់ចាស់ នៅពីក្រោយ វិសាល និង អ្នកបម្រើសណ្ឋាគារ!',
    duration: 6.5,
    sceneId: 'mirror-ghost',
    textAnimation: 'blur-reveal',
    cameraMotion: 'zoom-in',
    transition: 'glitch-flash',
    colorGrade: 'cold-moon',
    sfx: 'sting',
    speakerRole: 'narrator',
    characterId: CHAR_GHOST.id,
    secondaryCharacterId: CHAR_VISAL.id,
    tertiaryCharacterId: CHAR_MAID.id,
    characterName: CHAR_GHOST.name,
    characterArchetype: CHAR_GHOST.archetype,
    characterAppearance: CHAR_GHOST.appearance,
    secondaryArchetype: CHAR_VISAL.archetype,
    secondaryAppearance: CHAR_VISAL.appearance,
    tertiaryArchetype: CHAR_MAID.archetype,
    tertiaryAppearance: CHAR_MAID.appearance,
    characterAction: 'angry',
    secondaryAction: 'scared',
    tertiaryAction: 'scared',
    cameraShot: 'wide-stage',
    showCharacter: true,
    voiceName: 'Charon',
    textPosition: 'bottom',
    fontSize: 0.95,
    textColor: '#FECDD3',
    flickerLight: true,
    stageDirection: {
      timeOfDay: 'night',
      weather: 'mist',
      interaction: 'mirror-haunt',
      primary: {
        posture: 'float',
        movement: 'still',
        armGesture: 'reach-out',
        headGesture: 'look-camera',
        emotion: 'angry',
        prop: 'none',
        vfx: 'magic-aura',
      },
      secondary: {
        posture: 'stand',
        movement: 'still',
        armGesture: 'cover-face',
        headGesture: 'look-partner',
        emotion: 'scared',
        prop: 'none',
        vfx: 'sweat-drop',
      },
      tertiary: {
        posture: 'stand',
        movement: 'still',
        armGesture: 'cover-face',
        headGesture: 'look-partner',
        emotion: 'scared',
        prop: 'none',
        vfx: 'sweat-drop',
      },
    },
  },
  {
    id: 'slide-13',
    kicker: 'ឈុតទី ១៣ · ខ្មោចស្រី និយាយផ្ទាល់ទៅវិសាល និងអ្នកបម្រើ',
    text: '«ហេតុអ្វីបានជាពួកឯងមកយឺតម្ល៉េះ...? ខ្ញុំរង់ចាំអស់ ២០ ឆ្នាំហើយ... ឥឡូវនេះដល់វេនពួកឯងនៅកំដរខ្ញុំហើយ!»',
    subtext: 'ខ្មោចស្រី និយាយផ្ទាល់ទៅកាន់ វិសាល និង អ្នកបម្រើសណ្ឋាគារ',
    duration: 6.5,
    sceneId: 'mirror-ghost',
    textAnimation: 'blood-drop',
    cameraMotion: 'horror-shake',
    transition: 'crossfade',
    colorGrade: 'blood-crimson',
    sfx: 'heartbeat',
    speakerRole: 'character',
    speakerCharacterId: CHAR_GHOST.id,
    characterId: CHAR_GHOST.id,
    secondaryCharacterId: CHAR_VISAL.id,
    tertiaryCharacterId: CHAR_MAID.id,
    characterName: CHAR_GHOST.name,
    characterArchetype: CHAR_GHOST.archetype,
    characterAppearance: CHAR_GHOST.appearance,
    secondaryArchetype: CHAR_VISAL.archetype,
    secondaryAppearance: CHAR_VISAL.appearance,
    tertiaryArchetype: CHAR_MAID.archetype,
    tertiaryAppearance: CHAR_MAID.appearance,
    characterAction: 'talk',
    secondaryAction: 'scared',
    tertiaryAction: 'scared',
    cameraShot: 'wide-stage',
    showCharacter: true,
    voiceName: 'Kore',
    textPosition: 'bottom',
    fontSize: 0.96,
    textColor: '#FECDD3',
    flickerLight: true,
    stageDirection: {
      timeOfDay: 'night',
      weather: 'mist',
      interaction: 'mirror-haunt',
      primary: {
        posture: 'float',
        movement: 'still',
        armGesture: 'point-at-partner',
        headGesture: 'look-camera',
        emotion: 'angry',
        prop: 'none',
        vfx: 'magic-aura',
      },
      secondary: {
        posture: 'stand',
        movement: 'still',
        armGesture: 'cover-face',
        headGesture: 'look-partner',
        emotion: 'scared',
        prop: 'none',
        vfx: 'sweat-drop',
      },
      tertiary: {
        posture: 'stand',
        movement: 'still',
        armGesture: 'cover-face',
        headGesture: 'look-partner',
        emotion: 'scared',
        prop: 'none',
        vfx: 'sweat-drop',
      },
    },
  },
  {
    id: 'slide-14',
    kicker: 'ឈុតទី ១៤ · តា សណ្ឋាគារ ស្រែកព្រមានវិសាល',
    text: '«វិសាល! កុំមើលចូលក្នុងកញ្ចក់ឱ្យសោះ! ប្រយ័ត្នវិញ្ញាណនាងទាញចូល!»',
    subtext: 'តា សណ្ឋាគារ ស្រែកព្រមានទៅកាន់ វិសាល',
    duration: 5.5,
    sceneId: 'door-room-7',
    textAnimation: 'glitch-horror',
    cameraMotion: 'horror-shake',
    transition: 'glitch-flash',
    colorGrade: 'warm-hotel',
    sfx: 'sting',
    speakerRole: 'character',
    speakerCharacterId: CHAR_GRANDPA.id,
    characterId: CHAR_GRANDPA.id,
    secondaryCharacterId: CHAR_VISAL.id,
    characterName: CHAR_GRANDPA.name,
    characterArchetype: CHAR_GRANDPA.archetype,
    characterAppearance: CHAR_GRANDPA.appearance,
    secondaryArchetype: CHAR_VISAL.archetype,
    secondaryAppearance: CHAR_VISAL.appearance,
    characterAction: 'angry',
    secondaryAction: 'scared',
    cameraShot: 'two-shot',
    showCharacter: true,
    voiceName: 'Fenrir',
    textPosition: 'bottom',
    fontSize: 0.96,
    textColor: '#FEF3C7',
    flickerLight: true,
  },
  {
    id: 'slide-15',
    kicker: 'ឈុតទី ១៥ · តា សណ្ឋាគារ ស្រែកទាំងស្លន់ស្លោ',
    text: '«រត់ចេញពីបន្ទប់លេខ ៧ ភ្លាម! រត់ទៅក្រៅឱ្យលឿនឡើង!»',
    subtext: 'តា សណ្ឋាគារ ស្រែកហៅទាំងភ័យស្លន់ស្លោ',
    duration: 5.0,
    sceneId: 'door-room-7',
    textAnimation: 'glitch-horror',
    cameraMotion: 'horror-shake',
    transition: 'crossfade',
    colorGrade: 'warm-hotel',
    sfx: 'heartbeat',
    speakerRole: 'character',
    speakerCharacterId: CHAR_GRANDPA.id,
    characterId: CHAR_GRANDPA.id,
    characterName: CHAR_GRANDPA.name,
    characterArchetype: CHAR_GRANDPA.archetype,
    characterAppearance: CHAR_GRANDPA.appearance,
    characterAction: 'scared',
    cameraShot: 'closeup',
    showCharacter: true,
    voiceName: 'Fenrir',
    textPosition: 'bottom',
    fontSize: 0.98,
    textColor: '#FEF3C7',
    flickerLight: true,
  },
  {
    id: 'slide-16',
    kicker: 'ឈុតទី ១៦ · វិសាល កាន់ដៃអ្នកបម្រើរត់គេច',
    text: 'វិសាល កាន់ដៃ អ្នកបម្រើសណ្ឋាគារ រត់ចេញពីច្រកផ្លូវបន្ទប់លេខ ៧ យ៉ាងលឿនទាំងភ័យស្លន់ស្លោ ស្របពេលភ្លើងសណ្ឋាគារញ័រភ្លឹបភ្លែត!',
    duration: 5.5,
    sceneId: 'lobby-midnight',
    textAnimation: 'slide-left',
    cameraMotion: 'pan-left',
    transition: 'dip-black',
    colorGrade: 'warm-hotel',
    sfx: 'heartbeat',
    speakerRole: 'narrator',
    characterId: CHAR_VISAL.id,
    secondaryCharacterId: CHAR_MAID.id,
    characterName: CHAR_VISAL.name,
    characterArchetype: CHAR_VISAL.archetype,
    characterAppearance: CHAR_VISAL.appearance,
    secondaryArchetype: CHAR_MAID.archetype,
    secondaryAppearance: CHAR_MAID.appearance,
    characterAction: 'run',
    secondaryAction: 'run',
    cameraShot: 'wide-stage',
    showCharacter: true,
    voiceName: 'Charon',
    textPosition: 'bottom',
    fontSize: 0.95,
    textColor: '#F8FAFC',
    flickerLight: true,
    stageDirection: {
      timeOfDay: 'night',
      weather: 'clear',
      interaction: 'hold-hands-run',
      primary: {
        posture: 'stand',
        movement: 'run-across',
        armGesture: 'natural',
        headGesture: 'look-camera',
        emotion: 'scared',
        prop: 'none',
        vfx: 'sweat-drop',
      },
      secondary: {
        posture: 'stand',
        movement: 'run-across',
        armGesture: 'natural',
        headGesture: 'look-partner',
        emotion: 'scared',
        prop: 'none',
        vfx: 'sweat-drop',
      },
    },
  },
  {
    id: 'slide-17',
    kicker: 'ឈុតទី ១៧ · ការនិទានរឿង (Audio Only)',
    text: 'ភ្លើងសណ្ឋាគារទាំងមូលបានរលត់ងងឹតសូន្យ... នៅសល់តែស្រមោលខ្មោចស្រីឈរញញឹមដ៏គួរឱ្យរន្ធត់នៅក្នុងកញ្ចក់បន្ទប់លេខ ៧។',
    duration: 5.5,
    sceneId: 'mirror-ghost',
    textAnimation: 'blur-reveal',
    cameraMotion: 'zoom-out',
    transition: 'dip-black',
    colorGrade: 'cold-moon',
    sfx: 'blackout',
    speakerRole: 'narrator',
    characterId: CHAR_GHOST.id,
    characterName: CHAR_GHOST.name,
    characterArchetype: CHAR_GHOST.archetype,
    characterAppearance: CHAR_GHOST.appearance,
    characterAction: 'sad',
    cameraShot: 'medium',
    showCharacter: true,
    voiceName: 'Charon',
    textPosition: 'bottom',
    fontSize: 0.95,
    textColor: '#FECDD3',
    flickerLight: true,
  },
  {
    id: 'slide-18',
    kicker: 'ចប់ភាគទី១',
    text: 'សូមរង់ចាំភាគទី២៖ អាថ៌កំបាំងក្នុងកញ្ចក់សណ្ឋាគារ',
    subtext: 'បន្ទប់លេខ ៧ · រឿងខ្មោច 3D Cartoon',
    duration: 5.0,
    sceneId: 'old-hotel',
    textAnimation: 'zoom-cinematic',
    cameraMotion: 'zoom-out',
    transition: 'dip-black',
    colorGrade: 'cold-moon',
    sfx: 'sting',
    speakerRole: 'narrator',
    characterAction: 'none',
    showCharacter: false,
    voiceName: 'Charon',
    textPosition: 'center',
    fontSize: 1.18,
    textColor: '#F8FAFC',
    isTitleCard: true,
    flickerLight: false,
  },
];

/**
 * Reconciles every slide's bound Character IDs and CharacterAppearances against the active
 * ProductionBible / Locked Character Reference list WITHOUT altering any user script text.
 * Guarantees no stale or old character appearances persist in slides or localStorage.
 */
export function reconcileSlidesWithCharacterReferences(
  slides: SlideItem[],
  bible?: ProductionBible | null
): SlideItem[] {
  const catalog = new Map<string, CharacterProfile>();
  LOCKED_HOTEL_CHARACTERS.forEach((c) => catalog.set(c.id, c));
  bible?.characters?.forEach((c) => {
    if (c.id) catalog.set(c.id, c);
  });

  const findByHint = (
    id?: string,
    name?: string,
    archetype?: CharacterArchetype
  ): CharacterProfile | undefined => {
    if (id && catalog.has(id)) return catalog.get(id);
    const n = (name || '').toLowerCase();
    if (
      n.includes('តា') ||
      n.includes('grandpa') ||
      n.includes('owner') ||
      n.includes('គ្រូ') ||
      n.includes('teacher') ||
      n.includes('លោកតា') ||
      archetype === 'male_old' ||
      archetype === 'male_young'
    ) {
      return catalog.get('CHAR_01_HOTEL_GRANDPA');
    }
    if (
      n.includes('វិសាល') ||
      n.includes('visal') ||
      n.includes('សិស្ស') ||
      n.includes('student') ||
      n.includes('boy') ||
      n.includes('child') ||
      archetype === 'child'
    ) {
      return catalog.get('CHAR_02_VISAL');
    }
    if (
      n.includes('អ្នកបម្រើ') ||
      n.includes('maid') ||
      n.includes('ស្ត្រី') ||
      n.includes('woman') ||
      n.includes('mom') ||
      archetype === 'female_young' ||
      archetype === 'female_old'
    ) {
      return catalog.get('CHAR_03_HOTEL_MAID');
    }
    if (
      n.includes('ខ្មោច') ||
      n.includes('វិញ្ញាណ') ||
      n.includes('ghost') ||
      n.includes('spirit') ||
      archetype === 'ghost_female' ||
      archetype === 'monster_giant'
    ) {
      return catalog.get('CHAR_04_FEMALE_GHOST');
    }
    return catalog.get('CHAR_01_HOTEL_GRANDPA');
  };

  return slides.map((slide) => {
    const next: SlideItem = { ...slide };
    const pMatch = findByHint(
      slide.characterId || slide.characterAppearance?.id,
      slide.characterName || slide.characterAppearance?.name,
      slide.characterArchetype
    );
    if (pMatch) {
      next.characterId = pMatch.id;
      next.characterName = pMatch.name;
      next.characterArchetype = pMatch.archetype;
      next.characterAppearance = { ...pMatch.appearance, id: pMatch.id, name: pMatch.name };
    }

    const sMatch = findByHint(
      slide.secondaryCharacterId || slide.secondaryAppearance?.id,
      slide.secondaryAppearance?.name,
      slide.secondaryArchetype !== 'none' ? slide.secondaryArchetype : undefined
    );
    if (sMatch && slide.secondaryArchetype && slide.secondaryArchetype !== 'none') {
      next.secondaryCharacterId = sMatch.id;
      next.secondaryArchetype = sMatch.archetype;
      next.secondaryAppearance = { ...sMatch.appearance, id: sMatch.id, name: sMatch.name };
    }

    const tMatch = findByHint(
      slide.tertiaryCharacterId || slide.tertiaryAppearance?.id,
      slide.tertiaryAppearance?.name,
      slide.tertiaryArchetype !== 'none' ? slide.tertiaryArchetype : undefined
    );
    if (tMatch && slide.tertiaryArchetype && slide.tertiaryArchetype !== 'none') {
      next.tertiaryCharacterId = tMatch.id;
      next.tertiaryArchetype = tMatch.archetype;
      next.tertiaryAppearance = { ...tMatch.appearance, id: tMatch.id, name: tMatch.name };
    }

    // Never leave an unnecessary visible narrator model unless explicitly requested
    if (
      next.characterArchetype === 'narrator' &&
      !next.showNarratorCharacter &&
      next.speakerRole !== 'character'
    ) {
      next.speakerRole = 'narrator';
    }

    return next;
  });
}
