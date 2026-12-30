import type { ModelName } from '../components/city/models';
import type { Region } from '../components/city/models/regions';
import type { ActivityType } from '../data';
import { realPlace, type CityMap, type SightKind } from './cityMap/format';
import { mainCity } from './capitals';
import { countryName, plainText } from './countries';
import { FAMOUS, HAND_MADE_NOTES, type FamousCity } from './famousCities';
import { famousModel, modelNamed } from './placeModels';

/**
 * What stands in each model city before anything is planned there: the places
 * people go to see, where they really are. Well-known cities have a list of their
 * own; anywhere else gets the ones its map names. Each can be put into the plan.
 */

export interface CityPlace {
  id: string;
  name: string;
  type: ActivityType;
  /** Where it really is. */
  coords?: [number, number];
  /** Its model; the places of the two hand-made cities are named in components/city/models too. */
  shape?: ModelName;
  /** Whether a planned stop is this place. */
  matches: (stop: string) => boolean;
  /** A stop there keeps its own name ("Fly Home"), and it is not offered as something to see. */
  shared?: boolean;
  /** Why to go, in a line. */
  note?: string;
  /** What it is, in a word or two. */
  what?: string;
  /** In how many languages people write about it. */
  fame?: number;
  /** Its article on Wikipedia, where a photo of it can be had. */
  article?: string;
}

/* ---------- The hand-made cities ---------- */

type HandMadeRow = [id: string, name: string, type: ActivityType, match: RegExp, coords: [number, number], extra?: 'shared' | ModelName];

const HAND_MADE: Record<'chongqing' | 'chengdu', HandMadeRow[]> = {
  chongqing: [
    ['hongya', 'Hongya Cave', 'sight', /hong\s?ya|洪崖/i, [29.56507, 106.57534]],
    ['raffles', 'Raffles City', 'shop', /raffles|来福士/i, [29.56756, 106.58313]],
    ['liziba', 'Liziba Station', 'sight', /liziba|李子坝/i, [29.55566, 106.53392]],
    ['eling', 'Eling Park', 'nature', /eling|testbed|鹅岭/i, [29.55246, 106.53204]],
    ['kuixing', 'Kuixing Building', 'sight', /kui\s?xing|魁星/i, [29.56371, 106.5699]],
    ['jiefangbei', 'Jiefangbei', 'shop', /jie\s?fang\s?bei|liberation monument|解放碑/i, [29.56011, 106.57337]],
    ['guild', 'Huguang Guild Hall', 'culture', /huguang|guild hall|湖广/i, [29.5611, 106.58338]],
    ['elephant', 'White Elephant Street', 'walk', /white elephant|白象/i, [29.55719, 106.58024]],
    ['cableway', 'Cableway', 'sight', /cable\s?way|cable car|索道/i, [29.56064, 106.57915]],
    ['shibati', 'Shibati', 'walk', /shi\s?ba\s?ti|18 steps|十八梯/i, [29.55377, 106.56962]],
    ['ciqikou', 'Ciqikou', 'walk', /ciqikou|磁器口/i, [29.58334, 106.44665]],
    ['graffiti', 'Graffiti Street', 'walk', /graffiti|huangjueping|黄桷坪/i, [29.49279, 106.5404]],
    ['teahouse', 'Tea House', 'cafe', /transportation tea|交通茶馆/i, [29.49121, 106.53944]],
    ['onetree', 'Nanshan One Tree', 'sight', /one tree|yi\s?ke\s?shu|一棵树/i, [29.54795, 106.59883], 'oneTree'],
    ['nanshan', 'Nanshan Hotpot', 'food', /nan\s?shan|南山/i, [29.49382, 106.58459]],
    ['longmenhao', 'Longmenhao', 'walk', /long\s?men\s?hao|龙门浩/i, [29.55882, 106.59121]],
    ['peoples-hall', 'People’s Hall', 'culture', /people.?s (great )?(hall|auditorium)|great hall|人民大礼堂/i, [29.56434, 106.55041], 'peoplesHall'],
    ['gorges', 'Three Gorges Museum', 'culture', /three gorges|三峡博物馆/i, [29.56489, 106.54656], 'dingMuseum'],
    ['shancheng', 'Shancheng Lane', 'walk', /shan\s?cheng|mountain city|山城巷|山城步道/i, [29.55341, 106.56292], 'shibati'],
    ['theatre', 'Grand Theatre', 'culture', /grand theat|大剧院/i, [29.57272, 106.57748], 'grandTheatre'],
    ['zoo-cq', 'Chongqing Zoo', 'nature', /chongqing zoo|重庆动物园/i, [29.50664, 106.50221], 'zoo'],
    ['airport-cq', 'Airport', 'flight', /\bCKG\b|airport|\bfly\b|flight/i, [29.72673, 106.65203], 'shared'],
  ],
  chengdu: [
    ['taikoo', 'Taikoo Li & IFS', 'shop', /taikoo|\bIFS\b|太古里/i, [30.65773, 104.07907]],
    ['west-pearl', 'West Pearl Tower', 'sight', /west pearl|panda tower|熊猫塔/i, [30.66467, 104.09206], 'pandaTower'],
    ['panda', 'Panda Base', 'nature', /panda|熊猫/i, [30.74323, 104.13293]],
    ['wenshu', 'Wenshu Monastery', 'culture', /wen\s?shu|文殊/i, [30.6779, 104.07021]],
    ['dufu', 'Du Fu Cottage', 'culture', /du\s?fu|杜甫/i, [30.66285, 104.02623]],
    ['wuhou', 'Wu Hou Shrine', 'culture', /wu\s?hou|武侯/i, [30.64784, 104.04566]],
    ['jinli', 'Jinli', 'walk', /jin\s?li\b|锦里/i, [30.64871, 104.04739]],
    ['opera', 'Sichuan Opera', 'culture', /opera|川剧/i, [30.66363, 104.04275]],
    ['park', 'People’s Park', 'nature', /people.?s park|heming|人民公园/i, [30.65972, 104.05482]],
    ['kuanzhai', 'Kuanzhai Alley', 'walk', /kuan\s?zhai|wide and narrow|宽窄/i, [30.66619, 104.05081]],
    ['yulin', 'Yulin Road', 'nightlife', /yu\s?lin|玉林/i, [30.63183, 104.05355]],
    ['leshan', 'Leshan Buddha', 'sight', /buddha|乐山大佛/i, [29.54692, 103.76931]],
    ['sanxingdui', 'Sanxingdui', 'culture', /sanxingdui|三星堆/i, [31.00371, 104.21657]],
    ['anshun', 'Anshun Bridge', 'sight', /an\s?shun|安顺廊桥/i, [30.64417, 104.08339], 'anshun'],
    ['tianfu-square', 'Tianfu Square', 'walk', /tian\s?fu square|天府广场/i, [30.65984, 104.0633], 'fountain'],
    ['jinsha', 'Jinsha Site Museum', 'culture', /jin\s?sha|金沙/i, [30.68415, 104.01032], 'museum'],
    ['qingyang', 'Qingyang Palace', 'culture', /qing\s?yang|青羊宫/i, [30.6637, 104.04004], 'qingyang'],
    ['dongjiao', 'Dongjiao Memory', 'walk', /dong\s?jiao|eastern suburb|东郊记忆/i, [30.6711, 104.12062], 'dongjiao'],
    ['airport-cd', 'Airport', 'flight', /airport|\bfly\b|flight|tianfu|shuangliu/i, [30.30355, 104.44571], 'shared'],
    ['station-cd', 'Chengdu East', 'travel', /\btrain|railway|station|return to chengdu/i, [30.6313, 104.13892], 'shared'],
  ],
};

/* ---------- Everywhere else ---------- */

interface Look {
  /** What it is called on its card. */
  what: string;
  type: ActivityType;
  /** Models for it, the one that fits best first; two of a kind in a city look different. */
  usual: ModelName[];
  there?: Partial<Record<Region, ModelName[]>>;
}

/** What a place found on the map looks like, and what kind of plan it makes. */
const SIGHT_LOOKS: Record<SightKind, Look> = {
  sight: { what: 'Sight', type: 'sight', usual: [] },
  museum: { what: 'Museum', type: 'culture', usual: ['museum', 'domedMuseum', 'greatMuseum', 'crescentMuseum', 'redMuseum'], there: { japan: ['museum', 'brickHall', 'dingMuseum', 'crescentMuseum', 'redMuseum'], china: ['museum', 'dingMuseum', 'whiteMuseum', 'crescentMuseum', 'wingHall'], korea: ['museum', 'crescentMuseum', 'dingMuseum'] } },
  castle: { what: 'Castle', type: 'culture', usual: ['castle', 'cragCastle', 'fairyCastle'], there: { japan: ['whiteCastle', 'blackCastle', 'stoneCastle'], china: ['cityGate'], korea: ['gateTower', 'koreanPalace'], india: ['castle', 'redFort'] } },
  church: { what: 'Church', type: 'culture', usual: ['church', 'paleCathedral', 'brickCathedral'] },
  mosque: { what: 'Mosque', type: 'culture', usual: ['mosque', 'citadelMosque', 'sandMosque', 'goldenMosque'], there: { china: ['chineseMosque'], tropics: ['mosque', 'goldenMosque', 'nationalMosque', 'sandMosque'], desert: ['citadelMosque', 'mosque', 'blueMosque', 'sandMosque'] } },
  temple: { what: 'Temple', type: 'culture', usual: ['temple'], there: { japan: ['temple', 'nanzenji', 'longHall', 'mapleTemple', 'zenGarden'], china: ['temple', 'longshan', 'wenshu', 'lingyin', 'lamaTemple'], tropics: ['temple', 'longshan'] } },
  park: { what: 'Park', type: 'nature', usual: ['park', 'lake'], there: { japan: ['park', 'strollGarden', 'lake'], china: ['park', 'peoplesPark', 'chineseGarden', 'lake'] } },
  market: { what: 'Market', type: 'food', usual: ['market'], there: { japan: ['arcadeStreet', 'market'] } },
  station: { what: 'Station', type: 'travel', usual: ['station'] },
  theatre: { what: 'Theatre', type: 'culture', usual: ['theatre', 'opera'], there: { china: ['theatre', 'pebbleOpera'] } },
  stadium: { what: 'Stadium', type: 'sight', usual: ['stadium'] },
  zoo: { what: 'Zoo', type: 'nature', usual: ['zoo'] },
  viewpoint: { what: 'Viewpoint', type: 'sight', usual: ['lookout'] },
  aquarium: { what: 'Aquarium', type: 'nature', usual: ['aquarium'] },
  themePark: { what: 'Theme park', type: 'sight', usual: ['themePark'] },
  wheel: { what: 'Big wheel', type: 'sight', usual: ['wheel'] },
  pagoda: { what: 'Pagoda', type: 'culture', usual: ['pagoda'], there: { china: ['pagoda', 'smallGoose'], japan: ['pagoda', 'yasaka'], india: ['stupa'] } },
  fort: { what: 'Fortress', type: 'culture', usual: ['castle', 'cragCastle'], there: { japan: ['stoneCastle'], korea: ['gateTower'], china: ['cityGate', 'guiaFort'], tropics: ['spanishFort'], latin: ['spanishFort'], pacific: ['spanishFort'], america: ['spanishFort'], india: ['redFort'] } },
  gate: { what: 'Gate', type: 'culture', usual: ['arch', 'oldGate'], there: { china: ['gateTower', 'cityGate', 'eastGate'], japan: ['nanzenji'], korea: ['gateTower'], tropics: ['oldGate'] } },
  arch: { what: 'Arch', type: 'sight', usual: ['arch'], there: { india: ['indiaGate'] } },
  palace: { what: 'Palace', type: 'culture', usual: ['palace', 'buckingham'], there: { china: ['palace', 'greatHall'], japan: ['palace', 'heianShrine'], korea: ['koreanPalace'] } },
  synagogue: { what: 'Synagogue', type: 'culture', usual: ['civic'] },
  shrine: { what: 'Shrine', type: 'culture', usual: ['temple'], there: { japan: ['shrine', 'heianShrine', 'redShrine', 'inari'] } },
  hindu: { what: 'Hindu temple', type: 'culture', usual: ['gopuram'] },
  cathedral: { what: 'Cathedral', type: 'culture', usual: ['cathedral', 'paleCathedral', 'brickCathedral'] },
  opera: { what: 'Opera house', type: 'culture', usual: ['theatre'], there: { china: ['pebbleOpera', 'eggOpera'], japan: ['grandTheatre'], korea: ['grandTheatre'] } },
  clockTower: { what: 'Clock tower', type: 'sight', usual: ['clockTower', 'townClock', 'harbourClock'], there: { japan: ['woodClock'], china: ['bellTower', 'harbourClock'] } },
  tower: { what: 'Tower', type: 'sight', usual: ['tower', 'roundTower'], there: { japan: ['tvTower', 'fukuokaTower'], china: ['tvTower', 'redTorch'] } },
  bridge: { what: 'Bridge', type: 'walk', usual: ['bridge'], there: { china: ['trussBridge'] } },
  lighthouse: { what: 'Lighthouse', type: 'sight', usual: ['lighthouse'] },
  windmill: { what: 'Windmill', type: 'sight', usual: ['windmill'] },
  fountain: { what: 'Fountain', type: 'sight', usual: ['fountain'] },
  mausoleum: { what: 'Mausoleum', type: 'culture', usual: ['greyMausoleum'], there: { china: ['sunMausoleum'], japan: ['temple'], india: ['humayun'], desert: ['sandMosque'] } },
  ruins: { what: 'Ancient site', type: 'culture', usual: ['ruins'] },
  observatory: { what: 'Observatory', type: 'culture', usual: ['observatory'] },
  monument: { what: 'Monument', type: 'sight', usual: ['monument'] },
  botanic: { what: 'Botanical garden', type: 'nature', usual: ['glassHouse'] },
  garden: { what: 'Garden', type: 'nature', usual: ['park', 'villaGarden'], there: { japan: ['strollGarden', 'zenGarden'], china: ['chineseGarden'], korea: ['chineseGarden'] } },
  square: { what: 'Square', type: 'walk', usual: ['square'] },
  mall: { what: 'Shopping centre', type: 'shop', usual: ['mall'], there: { japan: ['mall', 'arcadeStreet'] } },
  townHall: { what: 'Historic building', type: 'culture', usual: ['civic', 'capitol'], there: { japan: ['brickHall', 'civic'], china: ['greatHall', 'civic'] } },
  library: { what: 'Library', type: 'culture', usual: ['civic', 'crescentMuseum'] },
  waterfall: { what: 'Waterfall', type: 'nature', usual: ['waterfall'] },
  cave: { what: 'Cave', type: 'nature', usual: ['cave'] },
  beach: { what: 'Beach', type: 'nature', usual: ['beach'] },
  hill: { what: 'Hill', type: 'nature', usual: ['hill'], there: { china: ['hillPavilion', 'hill'] } },
  lake: { what: 'Lake', type: 'nature', usual: ['lake'] },
  skyscraper: { what: 'Skyscraper', type: 'sight', usual: ['tallGlass', 'highRises', 'office'], there: { america: ['empireState', 'tallGlass', 'highRises'] } },
  quarter: { what: 'Old quarter', type: 'walk', usual: ['street', 'shophouses'], there: { japan: ['samuraiLane', 'gion', 'lanternAlley'], china: ['hutong', 'shikumen', 'jinli'], korea: ['hanok'], north: ['street', 'canalHouses'], south: ['street', 'colourHouses'] } },
  street: { what: 'Street', type: 'walk', usual: ['street', 'shophouses'], there: { japan: ['arcadeStreet', 'neon', 'street'], china: ['kuanzhai', 'hutong', 'shikumen', 'street'] } },
  mansion: { what: 'Historic house', type: 'culture', usual: ['villaGarden', 'gloverHouse'], there: { china: ['clanHall', 'gloverHouse'], korea: ['hanok', 'gloverHouse'] } },
  hotel: { what: 'Hotel', type: 'sight', usual: ['hotel'] },
};
/** What one country builds its own way, or what is said about a place tells better than its kind: whatever fits first. */
const TOLD: { kinds: RegExp; country?: RegExp; words?: RegExp; looks: ModelName[] }[] = [
  { kinds: /^(temple|ruins|mausoleum)$/, words: /ancient greek|(greek|roman) temple/i, looks: ['greekTemple', 'ruins'] },
  { kinds: /^temple$/, words: /tibet|lhasa|gelug|sakya|kagyu|nyingma|tengyeling/i, looks: ['hillMonastery', 'goldTibet'] },
  { kinds: /^(temple|hindu|ruins)$/, country: /^KH$/, looks: ['templeMountain', 'rootTemple', 'bayon'] },
  { kinds: /^temple$/, words: /\bsikh|gurdwara/i, looks: ['gurdwara'] },
  { kinds: /^temple$/, words: /bah[aá].?[ií]/i, looks: ['lotusTemple'] },
  { kinds: /^temple$/, words: /theravada|siamese|\bthai\b/i, looks: ['thaiTemple', 'doiSuthep'] },
  { kinds: /^(temple|hindu)$/, country: /^(TH|LA|MM)$/, looks: ['thaiTemple', 'temple', 'doiSuthep'] },
  { kinds: /^(temple|hindu)$/, country: /^ID$/, words: /bali|hindu/i, looks: ['baliTemple'] },
  { kinds: /^temple$/, country: /^ID$/, looks: ['longshan', 'clanHall'] },
  { kinds: /^temple$/, country: /^IN$/, words: /buddhis|stupa/i, looks: ['stupa'] },
  { kinds: /^(temple|hindu)$/, country: /^IN$/, looks: ['northTemple', 'gopuram'] },
  { kinds: /^mosque$/, country: /^(HK|MO|TW|SG|JP|KR)$/, looks: ['mosque', 'goldenMosque'] },
  { kinds: /^(fort|castle)$/, country: /^VN$/, looks: ['cityGate'] },
  { kinds: /^gate$/, country: /^TH$/, looks: ['thaiGate'] },
  { kinds: /^(garden|park|botanic)$/, words: /chinese garden|garden of friendship/i, looks: ['chineseGarden'] },
  { kinds: /^(garden|park|botanic)$/, words: /japanese (tea )?garden/i, looks: ['strollGarden'] },
  { kinds: /^monument$/, words: /buddha/i, looks: ['buddha'] },
  { kinds: /^(museum|sight|monument)$/, words: /barque|sailing ship|clipper|tall ship|galleon|masted/i, looks: ['tallShip'] },
  { kinds: /^(museum|sight|monument)$/, words: /-class |warship|battleship|aircraft carrier|submarine|museum ship/i, looks: ['museumShip'] },
  { kinds: /^zoo$/, words: /oceanarium|aquarium/i, looks: ['aquarium'] },
  { kinds: /^sight$/, words: /funicular|cable ?(car|way)|gondola lift/i, looks: ['funicular'] },
];
/** Churches with onion domes. */
const ONION = /^(RU|UA|BY|BG|KZ|GE|MD|RS)$/;

/** "Museum in Tokyo, Japan" says no more than its kind: only what tells more is worth a line. */
const tellingNote = (about: string | undefined, what: string) => {
  const said = about?.trim() ?? '';
  const kind = said.split(/,| in | of the | located /i)[0].toLowerCase();
  if (!said || said.length > 110 || /^(wikimedia|wikipedia|\d+$)/i.test(said) || (kind.includes(what.toLowerCase()) && said.split(' ').length < 7)) return undefined;
  return said[0].toUpperCase() + said.slice(1);
};

/** Real places that are left off the model on purpose; ordinary houses stand there instead. */
const LEFT_OUT: Partial<Record<Region, string[]>> = { china: ['Phoenix Mosque', 'Xiaotaoyuan Mosque'] };

/** What there is to see that the app has no list of: the places its map brought, the best known first. */
export const placesOnMap = (map: CityMap, region: Region, country?: string, taken: (ModelName | undefined)[] = []): CityPlace[] => {
  const used = new Map<ModelName, number>();
  for (const name of taken) if (name) used.set(name, 1);
  // A bridge without a model of its own is already there, drawn from the map where it really crosses.
  const mosques = map.sights.filter(({ kind }) => kind === 'mosque');
  return map.sights.filter((sight) => {
    const { isListed, kind, name } = sight;
    if (isListed || LEFT_OUT[region]?.includes(name) || (kind === 'bridge' && !famousModel(name))) return false;
    // The best known one is enough where they are few and far between.
    return kind !== 'mosque' || country !== 'CN' || sight === mosques[0];
  }).map(({ kind, name, x, y, about, title, fame }) => {
    const { what, type, usual, there } = SIGHT_LOOKS[kind];
    // A name often says more than the map's own kind: a tower, a bridge, a volcano. Maps file palaces under castles, so there the name decides.
    const famous = famousModel(name);
    const named = famous ?? (kind === 'sight' || kind === 'viewpoint' || (kind === 'park' && !/\b(park|gardens?)$/i.test(name)) || (kind === 'castle' && modelNamed(name) === 'palace') ? modelNamed(name) : undefined);
    const told = kind === 'sight' && about ? modelNamed(about) : undefined;
    const own = TOLD.find(({ kinds, country: where, words }) => kinds.test(kind) && (!where || (country && where.test(country))) && (!words || words.test(`${name} ${about ?? ''}`)))?.looks;
    const looks = famous ? [famous]
      : own ? own
      : named ? [named]
      : /^(church|cathedral)$/.test(kind) && country && ONION.test(country) ? ['onionCathedral' as const, ...usual]
        : kind === 'tower' && /television|observation|radio|telecom|transmi/i.test(about ?? '') ? ['tvTower' as const, 'needle' as const]
          : told ? [told] : there?.[region] ?? usual;
    // The least used so far, and of those the best one. Something nobody says more about is shown as the building that stands there.
    const shape = [...looks].sort((a, b) => (used.get(a) ?? 0) - (used.get(b) ?? 0))[0] as ModelName | undefined;
    if (shape) used.set(shape, (used.get(shape) ?? 0) + 1);
    const words = wordsOf(name);
    return {
      id: `map-${plainText(name).replace(/ /g, '-') || name}`,
      name: name[0].toUpperCase() + name.slice(1),
      type,
      shape,
      what,
      note: tellingNote(about, what),
      fame,
      article: title ?? (fame ? name : undefined),
      coords: realPlace(map, x, y),
      matches: (stop) => {
        const said = wordsOf(stop);
        if (!words.trim()) return stop.includes(name);
        return said.includes(words) || (said.trim().length > 7 && words.includes(said));
      },
    };
  });
};

/** What the map knows about the places the app has listed itself. */
export const withFacts = (places: CityPlace[], map: CityMap): CityPlace[] => {
  const facts = new Map(map.sights.filter(({ isListed }) => isListed).map((sight) => [sight.name, sight]));
  return places.map((place) => {
    const sight = facts.get(place.name);
    if (!sight) return place;
    return { ...place, fame: sight.fame, article: sight.title ?? sight.name, note: place.note ?? tellingNote(sight.about, SIGHT_LOOKS[sight.kind].what) };
  });
};

/* ---------- Looking things up ---------- */

/** The hand-made model a place has, if any. */
export const handMadeCity = (name: string): 'chongqing' | 'chengdu' | null => {
  if (/chong\s?qing|重庆/i.test(name)) return 'chongqing';
  if (/cheng\s?du|成都/i.test(name)) return 'chengdu';
  return null;
};

const wordsOf = (text: string) => ` ${plainText(text)} `;
const CITY_NAMES = FAMOUS.map((city) => ({
  city,
  words: [city.name, ...(city.also ?? [])].map(wordsOf).filter((words) => words.trim()),
  others: (city.also ?? []).filter((name) => !plainText(name)),
}));

/** The well-known city a place's name means: "Tokyo", "Central Tokyo", "東京". */
const famousCity = (name: string): FamousCity | undefined => {
  const words = wordsOf(name);
  if (!name.trim()) return undefined;
  return (CITY_NAMES.find((entry) => entry.words.some((known) => words === known))
    ?? CITY_NAMES.find((entry) => entry.words.some((known) => known.trim().length > 2 && words.includes(known)) || entry.others.some((known) => name.includes(known))))?.city;
};

/** The file with the city's piece of the map, for the ones that come with the app. */
export const cityFile = (name: string): string | null => {
  const known = handMadeCity(name) ?? famousCity(name)?.name;
  return known ? plainText(known).replace(/ /g, '-') : null;
};

/** The file with the ground around a place far from its city. */
export const groundFile = (city: string, placeId: string): string | undefined => {
  const file = cityFile(city);
  return file ? `${file}--${placeId}` : undefined;
};

/** Every city that comes with the app. */
export const famousCityNames = () => ['Chongqing', 'Chengdu', ...FAMOUS.map((city) => city.name)];

const cached = new Map<string, CityPlace[]>();

/** The places to see in a city that comes with the app, planned or not. */
export const placesIn = (name: string): CityPlace[] => {
  const id = cityFile(name);
  if (!id) return [];
  const before = cached.get(id);
  if (before) return before;
  const known = handMadeCity(name);
  const places: CityPlace[] = known
    ? HAND_MADE[known].map(([placeId, placeName, type, match, coords, extra]) => ({ id: placeId, name: placeName, type, coords, ...(extra === 'shared' ? { shared: true } : extra ? { shape: extra } : {}), note: HAND_MADE_NOTES[placeName], matches: (stop) => match.test(stop) }))
    : (famousCity(name)?.places ?? []).map(([placeName, shape, type, lat, lng, also, note]) => {
      const names = [placeName, ...(also ? also.split('|') : [])].map((text) => ({ words: wordsOf(text), text }));
      return {
        id: plainText(placeName).replace(/ /g, '-'),
        name: placeName,
        type,
        shape,
        note,
        coords: [lat, lng] as [number, number],
        matches: (stop: string) => {
          const words = wordsOf(stop);
          return names.some((entry) => (entry.words.trim() ? words.includes(entry.words) || (entry.words.trim().length > 5 && words.includes(entry.words.trimEnd())) : stop.includes(entry.text)));
        },
      };
    });
  cached.set(id, places);
  return places;
};

/** What the model calls a place that has no name yet. */
export const UNNAMED_CITY = 'Your trip';

/** Cities to show for a country before a trip says where in it, best known first; the capital when none are known. */
export const wellKnownCities = (country: string): string[] => {
  const names = FAMOUS.filter((city) => city.country === country).map((city) => city.name);
  if (country === 'CN') names.splice(2, 0, 'Chongqing', 'Chengdu');
  return names.length ? names.slice(0, 12) : [mainCity(country) ?? countryName(country)];
};
