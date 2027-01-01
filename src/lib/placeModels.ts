import type { ModelName } from '../components/city/models';
import type { ActivityType } from '../data';

/** Which model stands at a place, going by what it is called and what is planned there. The models themselves load with the city. */

/** Sights known all over the world, wherever the trip that goes there is based. */
const WORLD_FAMOUS: [RegExp, ModelName][] = [
  [/disney\s*sea|ディズニーシー|迪士尼海洋/i, 'tokyoDisneySea'],
  [/(?:tokyo|東京|东京|japan)\s*(?:disney\s*land|ディズニーランド|迪士尼)|disney\s*land (?:tokyo|japan)|ディズニーランド/i, 'tokyoDisneyland'],
  [/(?:shanghai|上海)\s*(?:disney|迪士尼|迪斯尼)|disney\s*land shanghai/i, 'shanghaiDisneyland'],
  [/(?:hong\s*kong|hk|香港)\s*(?:disney|迪士尼)|disney\s*land hong\s*kong/i, 'hongKongDisneyland'],
  [/disney\s*land paris|paris disney|euro\s*disney|巴黎迪士尼/i, 'disneylandParis'],
  [/disney\s*land (?:park|california|anaheim)|(?:anaheim|california) disneyland/i, 'disneylandCalifornia'],
  [/magic kingdom/i, 'magicKingdom'],
  [/\busj\b|universal studios? (?:japan|osaka)|osaka universal|ユニバーサル・スタジオ|大阪(?:环球影城|環球影城)/i, 'universalJapan'],
  [/universal (?:studios? )?beijing|beijing universal|北京(?:环球|環球)/i, 'universalBeijing'],
  [/universal studios? singapore|singapore universal|新加坡(?:环球|環球)/i, 'universalSingapore'],
  [/universal studios? hollywood|hollywood universal|好莱坞环球影城/i, 'universalHollywood'],
  [/universal studios? (?:florida|orlando)|orlando universal studios/i, 'universalFlorida'],
  [/\bpetra\b|al.?khazneh|البتراء/i, 'petra'],
  [/machu\s?pic+h?u|huayna pic/i, 'machuPicchu'],
  [/\bmoais?\b|easter island|rapa nui|\bahu (tongariki|akivi|tahai)\b|rano raraku/i, 'moai'],
  [/tiger.?s nest|taktsang/i, 'tigersNest'],
  [/stone\s?henge/i, 'stonehenge'],
  [/\bregist[ao]n\b|bibi.?khanym/i, 'registan'],
  [/hallgr[ií]ms/i, 'basaltChurch'],
  [/neu\s?schwanstein|hohenschwangau/i, 'fairyCastle'],
  [/\batomium\b/i, 'atomium'],
  [/lalibela|bete giyorgis/i, 'rockChurch'],
  [/\buyuni\b|salt flats?|salinas grandes|bonneville salt|tuz g[öo]l/i, 'saltFlats'],
  [/borobudur/i, 'borobudur'],
  [/\bpisa\b|leaning tower/i, 'leaningTower'],
  [/mont.?saint.?michel|mont.?st.?michel/i, 'abbeyIsland'],
  [/\bpotala\b|布达拉/i, 'potala'],
  [/\b(lake )?bled\b/i, 'islandChurch'],
  [/taj mahal/i, 'tajMahal'],
  [/angkor\s?(wat|thom)\b|^angkor$|angkor archaeolog/i, 'angkorWat'],
  [/eiffel/i, 'eiffel'],
  [/statue of liberty/i, 'statueOfLiberty'],
  [/colosseum|colosseo|coliseum/i, 'colosseum'],
  [/great wall|长城|長城/i, 'greatWall'],
  [/mount fuji|mt\.? fuji|富士山/i, 'fuji'],
  [/santorini|\boia\b|mykonos/i, 'whiteVillage'],
  [/tianmen (mountain|shan)|天门山/i, 'heavenGate'],
  [/zhangjiajie|wulingyuan|avatar mountain|张家界|武陵源/i, 'pillarMountains'],
  [/\bguilin\b|yangshuo|\bli river\b|桂林|阳朔|漓江/i, 'raftRiver'],
  [/shirakawa.?go|gokayama|白川郷/i, 'gasshoVillage'],
  [/itsukushima|miyajima|厳島|宮島/i, 'itsukushima'],
  [/\bhakka\b|\btulou\b|土楼/i, 'tulou'],
  [/longmen (grottoes|caves)|yungang|mogao|龙门石窟|云冈|莫高窟/i, 'grottoes'],
  [/\bshaolin\b|少林/i, 'shaolin'],
  [/ha\s?long|phi phi|phang nga|raja ampat|el nido|coron\b/i, 'karst'],
  [/matterhorn|zermatt|jungfrau|mont blanc|everest|annapurna|torres del paine|fitz roy|kirkjufell/i, 'snowPeaks'],
  [/table mountain/i, 'cableMountain'],
  [/\b(dzong|lhakhang|goemba)\b/i, 'dzong'],
  [/nyatapola|pashupatinath|durbar square|changu narayan/i, 'tieredTemple'],
  [/boudha|bodhnath|swayambhu|\b(stupa|chorten)\b/i, 'stupa'],
  [/sigiriya|pidurangala/i, 'lionRock'],
  [/uluru|ayers rock/i, 'uluru'],
  [/grand canyon|antelope canyon|bryce|\bzion\b|cliffs of moher/i, 'canyon'],
  [/plitvice|jiuzhaigou|iguaz[uú]|igua[cç]u|niagara|gullfoss|seljaland|sk[oó]gaf|九寨沟/i, 'waterfall'],
  [/cappadocia|g[öo]reme|kapadokya/i, 'balloons'],
  [/sahara|merzouga|erg chebbi|wadi rum|sossusvlei|namib|empty quarter/i, 'dunes'],
  // Buildings everybody knows, and temples of one country that look like no others.
  [/chrysler building/i, 'chrysler'],
  [/transamerica/i, 'pyramidTower'],
  [/^(the )?shard\b|\bshard london/i, 'shard'],
  [/one world trade|freedom tower/i, 'oneWorld'],
  [/flat\s?iron building/i, 'flatiron'],
  [/\bgherkin\b|30 st\.? mary axe|torre (gl[oò]ries|agbar)/i, 'cocoonTower'],
  [/palace of fine arts/i, 'pantheon'],
  [/tower of london/i, 'castle'],
  [/ellis island/i, 'museum'],
  [/^[bm]urano( island)?$/i, 'colourHouses'],
  [/lotus temple/i, 'lotusTemple'],
  [/akshardham|birla mandir|laxminarayan|khajuraho|somnath|jagannath|konark/i, 'northTemple'],
  [/harmandir|\bguru?dwara\b|amritsar/i, 'gurdwara'],
  [/meenakshi|brihadee|mariamman/i, 'gopuram'],
  [/baksei|baphuon|banteay|\bpre rup\b|east mebon|\bta keo\b|chau say|phimai|phanom rung|koh ker|preah vihear/i, 'templeMountain'],
  [/ta prohm|beng mealea|preah khan/i, 'rootTemple'],
  [/besakih|ulun danu|taman ayun|tirta empul|^pura [a-z]/i, 'baliTemple'],
  [/garuda wisnu/i, 'monument'],
  [/temple of (olympian|hephaest|zeus|apollo|athena|poseidon|artemis|concord|saturn|portunus|hercules|vesta)/i, 'greekTemple'],
  [/\bacropolis\b(?!.*museum)|\bparthenon\b/i, 'acropolis'],
  [/cutty sark|polly woodside|\bvasa\b|nippon maru|kaiwo maru|star of india|uss constitution|hms (victory|warrior)|golden hinde?\b/i, 'tallShip'],
  [/^(uss|hms|hmas) |\bbattleship\b|aircraft carrier|museum ship/i, 'museumShip'],
  [/chew jett|clan jett|floating village|tonl[eé] sap|kampong (ayer|phluk|khleang)/i, 'jetty'],
  [/mrs\.? macquarie/i, 'lookout'],
  [/blue lagoon.*iceland|bl[aá]a l[oó]ni|pamukkale|sz[eé]chenyi|sky lagoon|m[yý]vatn/i, 'hotSpring'],
];

/** What a place is called often says what stands there, in many languages. */
const BY_NAME: [RegExp, ModelName][] = [
  // "Church Street" is a street.
  [/\b(street|road|avenue|lane|alley|boulevard)\s*$/i, 'street'],
  // Things to do.
  [/\b(balloon(s|ing)?|montgolfi\w*)\b|热气球|熱気球/i, 'balloons'],
  [/\b(hot springs?|onsens?|thermal|thermes|spa|sauna|hammam|jjimjilbang|bath ?houses?|geysers?|massage|terme)\b|温泉|溫泉|銭湯|찜질방/i, 'hotSpring'],
  [/\b(ski(ing)?|snowboard\w*|slopes?|piste)\b|滑雪|スキー/i, 'skiSlope'],
  [/\b(camp(ing|site|ground)?|glamping|bonfire|yurt)\b|露营|キャンプ/i, 'campsite'],
  [/\b(dunes?|desert|camels?)\b|沙漠|砂丘/i, 'dunes'],
  [/\b(canyon|gorge|cliffs?|ravine)\b|峡谷|峽谷/i, 'canyon'],
  [/\b(snorkel\w*|scuba|diving|surf(ing)?|island hopping|swim\w*|reef|blue hole|coral)\b|浮潜|潜水/i, 'beach'],
  [/\b(cruise|boat|ferry|kayak\w*|canoe\w*|sail(ing)?|rafting|yacht)\b|游船|遊覧船/i, 'pier'],
  [/\b(funicular|cable ?(car|way|railway)|gondola lift|ropeway|teleferico|téléphérique|peak tram|standseilbahn)\b|索道|缆车|纜車|ロープウェイ|케이블카/i, 'funicular'],
  [/\b(hik(e|ing)|trek(king)?|trail)\b|徒步|登山|ハイキング/i, 'mountain'],
  [/\b(picnic|golf|cherry blossoms?|sakura|hanami)\b|野餐|桜|赏樱/i, 'park'],
  [/\b(sunset|sunrise|stargaz\w*|view ?point|scenic)\b|日落|日出|夕日/i, 'lookout'],
  [/\b(cooking class|food tour|tasting|izakaya|ramen|sushi|bistro|trattoria|brasserie|bbq|dim sum|tapas|restaurant|eatery|diner|noodles?)\b|餐厅|餐馆|面馆|レストラン|居酒屋|식당/i, 'restaurant'],
  [/\b(coffee|caf[eé]|bakery|patisserie|dessert|gelato|ice cream|tea ?house|boba)\b|咖啡|カフェ|喫茶|카페/i, 'cafe'],
  [/\b(rooftop bar|bar|pub|club|karaoke|ktv|cocktails?|speakeasy|brewery)\b|酒吧|卡拉/i, 'club'],
  [/universal studios|\busj\b/i, 'globePark'],
  [/theme park|disney|amusement|legoland|luna park|tivoli|prater|everland|lotte world|游乐|樂園|乐园|遊園地/i, 'themePark'],
  [/ferris|big wheel|observation wheel|摩天轮/i, 'wheel'],
  [/\b(aquarium|oceanarium|sea ?life)\b|水族|海洋馆/i, 'aquarium'],
  [/\b(zoo|safari)\b|动物园|動物園/i, 'zoo'],
  [/\b(night market|market|bazaar|souk|souq|mercado|mercato|marché|markt|pasar|chợ|cho)\b|市场|市場|夜市|시장/i, 'market'],
  [/\b(waterfalls?|falls|cascada|cascata|cachoeira|cataratas|air terjun|foss)\b|foss\b|瀑布|滝/i, 'waterfall'],
  [/\b(lighthouse|faro|phare|leuchtturm)\b|灯塔|灯台/i, 'lighthouse'],
  [/christ the redeemer|cristo/i, 'christ'],
  [/chich[eé]n|teotihuac|tikal|maya (ruins?|temples?|city|site|pyramid)|mayan|uxmal|\bpyramids?\b.*(sun|moon)/i, 'stepPyramid'],
  [/pyramid|sphinx/i, 'pyramids'],
  [/\bbuddha\b|大佛/i, 'buddha'],
  [/\b(mosque|masjid|mezquita|camii|jami)\b|清真寺|モスク/i, 'mosque'],
  [/\b(cathedral|church|basilica|chapel|minster|abbey|catedral|iglesia|cattedrale|chiesa|igreja|église|dom|kirche|gereja|duomo)\b|kirche\b|教堂|教会|성당/i, 'church'],
  [/\b(pagoda|stupa|chedi)\b|宝塔/i, 'pagoda'],
  [/^wat\s/i, 'thaiTemple'],
  [/\b(shrine|temple|monastery|wat|pura|mandir|vihara|kuil|candi)\b|寺|神社|神宮|庙|廟|절$/i, 'temple'],
  [/\b(museum|gallery|museo|musée|museu|muzium|exhibition|science cent(re|er))\b|museum\b|博物馆|博物館|美术馆|美術館|박물관/i, 'museum'],
  [/\b(castle|fort|fortress|citadel|castillo|castello|château|burg|kasbah|alcazaba|kota)\b|schloss|burg\b|城$|城堡/i, 'castle'],
  [/\b(palace|palais|palacio|palazzo|palácio|istana|alhambra|alcázar)\b|宫|宮$|궁$/i, 'palace'],
  [/\b(stadium|arena|estadio|stadio|stade|ballpark|dome)\b|体育场|球场/i, 'stadium'],
  [/\b(opera|theatre|theater|teatro|théâtre|concert hall|philharmon\w*|playhouse)\b|剧院|劇場/i, 'theatre'],
  [/\b(volcano|volcán|vulcano|crater|caldera)\b|火山/i, 'volcano'],
  [/\b(caves?|cavern|grotto|cueva|grotta|gua|hang)\b|溶洞|鍾乳洞/i, 'cave'],
  [/\b(rice terraces?|tea (fields?|plantation|garden)|vineyards?|winery)\b|梯田|茶园/i, 'terraces'],
  [/\b(beach|bay|cove|playa|plage|praia|pantai|spiaggia|island|isla|pulau)\b|海滩|海灘|ビーチ|海边/i, 'beach'],
  [/\b(mount|mountains?|mt|peak|summit|alps?|glacier|monte|berg|gunung|matterhorn|fjord)\b|雪山|(?:[^\d\s])山$|산$/i, 'mountain'],
  [/\b(hill|bukit|cerro|collina)\b/i, 'hill'],
  [/\b(ruins?|archaeolog\w*|amphitheat\w*|acropolis|agora|roman|ancient)\b|遗址|遺跡/i, 'ruins'],
  [/\b(bridge|puente|ponte|pont|brücke|jembatan|most|köprüsü)\b|brücke|大桥|桥$|橋$/i, 'bridge'],
  [/\b(lookout|viewpoint|observation deck|mirador|observatory|skydeck)\b|展望台|观景/i, 'lookout'],
  [/\btowers\b|skyscraper|high.?rises?|financial (district|centre|center)|world trade cent|\bcbd\b/i, 'highRises'],
  [/\bclock ?tower|\bjam gadang|torre del reloj|uhrturm|时计台|時計台|시계탑/i, 'clockTower'],
  [/钟楼|鐘樓|鐘楼/, 'bellTower'],
  [/\b(tower|torre|turm|menara|tour|torony)\b|タワー|타워/i, 'tower'],
  [/\b(fountain|fuente|fontana|fontaine)\b|喷泉/i, 'fountain'],
  [/\b(arch|arc|triumph\w*)\b|凯旋门/i, 'arch'],
  [/\b(monument|memorial|obelisk|statue|column|monumento|tugu)\b|纪念|記念碑/i, 'monument'],
  [/\b(library|university|college|parliament|town hall|city hall|capitol|courthouse|government|rathaus|ayuntamiento|hôtel de ville)\b|rathaus|大学|图书馆|図書館/i, 'civic'],
  [/\b(station|terminal|bahnhof|gare|estación|stazione|stesen|railway|train)\b|bahnhof|火车站|駅$|역$/i, 'station'],
  [/\b(square|plaza|piazza|platz|praça|plaça|dataran|main square)\b|platz\b|广场|広場/i, 'square'],
  [/\b(harbou?r|pier|marina|jetty|wharf|port|quay|dock|seafront|waterfront|promenade)\b|码头|港$/i, 'pier'],
  [/\b(lakes?|lagoon|laguna|lago|lac|loch|reservoir|ponds?)\b|湖$|湖畔/i, 'lake'],
  [/\b(botanic(al)? gardens?|greenhouse|conservatory|jard[ií]n bot[aá]nico|jardin botanique|flower dome)\b|植物园|植物園/i, 'glassHouse'],
  [/\b(parks?|gardens?|jard[ií]n(es)?|jardins?|giardin\w*|taman|botanic\w*|forest|woods?|reserve|parque|parc|see)\b|公园|公園|공원/i, 'park'],
  [/\b(old town|old quarter|quarter|street|st|road|avenue|alley|lane|district|village|chinatown|neighbou?rhood|calle|rue|via|strasse|straße|jalan|altstadt|medina)\b|straße|strasse|老街|古镇|路$|街$|巷$|거리/i, 'street'],
  [/\b(mall|outlets?|department store|shopping|plaza|centre commercial)\b|商场|百货/i, 'mall'],
];
/** The model a name gives away. */
export const modelNamed = (name: string) => [...WORLD_FAMOUS, ...BY_NAME].find(([words]) => words.test(name))?.[1];
export const famousModel = (name: string) => WORLD_FAMOUS.find(([words]) => words.test(name))?.[1];

const BY_TYPE: Record<ActivityType, ModelName> = {
  food: 'restaurant', sight: 'spot', culture: 'museum', walk: 'street', nature: 'park', travel: 'station', flight: 'airport', cafe: 'cafe', shop: 'mall', nightlife: 'club', other: 'spot',
};
/** Land and streets the map can only name roughly: there the place's own name says more. */
const LOOSE: ReadonlySet<ModelName> = new Set<ModelName>(['canyon', 'lake', 'park', 'street', 'beach', 'square', 'mountain', 'monument', 'hotel', 'mall', 'lookout']);
/**
 * What stands at a stop that isn't a known landmark: a world-famous sight, else
 * what its name or the map says it is, else the kind of plan it is. A place that
 * nobody can say anything about gets a map pin.
 */
export const modelForStop = (name: string, type: ActivityType, look?: ModelName): ModelName => {
  const famous = famousModel(name);
  if (famous) return famous;
  if (/check.?in|check.?out|hotel|hostel|airbnb|ryokan|homestay|guest\s?house|\bresort\b(?!.*\bski)|\bvilla\b|酒店|ホテル|旅館/i.test(name) && !/\bski\b/i.test(name)) return 'hotel';
  if (/hot\s?pot|chuan\s?chuan|火锅|串串|shabu/i.test(name)) return 'hotpot';
  if (type === 'flight' || /airport|\bfly\b|flight|机场|空港/i.test(name)) return 'airport';
  if (type === 'food') return /market|bazaar|hawker|street food|food (court|stall|hall)|night market|夜市|市场|市場/i.test(name) ? 'market' : /coffee|cafe|café|bakery|dessert|tea\b/i.test(name) ? 'cafe' : 'restaurant';
  if (!/^(sight|culture|walk|nature|shop|other)$/.test(type)) return BY_TYPE[type];
  const named = modelNamed(name);
  if (look && !LOOSE.has(look)) return look;
  return named ?? look ?? BY_TYPE[type];
};

const KIND_OF_PLAN: Partial<Record<ActivityType, ModelName[]>> = {
  culture: ['museum', 'church', 'temple', 'mosque', 'pagoda', 'castle', 'palace', 'theatre', 'ruins', 'buddha', 'petra', 'machuPicchu', 'tigersNest', 'registan', 'borobudur', 'potala', 'dzong', 'tieredTemple', 'stupa', 'rockChurch', 'basaltChurch', 'fairyCastle', 'itsukushima', 'tulou', 'grottoes', 'shaolin', 'lotusTemple', 'northTemple', 'gurdwara', 'gopuram', 'templeMountain', 'rootTemple', 'baliTemple', 'thaiTemple', 'greekTemple', 'acropolis', 'chineseMosque', 'hillMonastery', 'museumShip', 'tallShip'],
  nature: ['park', 'lake', 'beach', 'mountain', 'canyon', 'waterfall', 'volcano', 'cave', 'karst', 'dunes', 'campsite', 'hotSpring', 'zoo', 'aquarium', 'glassHouse', 'pillarMountains', 'raftRiver', 'heavenGate', 'crag', 'lionRock', 'uluru', 'snowPeaks', 'saltFlats', 'terraces'],
  food: ['restaurant', 'hotpot'], cafe: ['cafe'], nightlife: ['club'], shop: ['mall', 'market'], walk: ['street', 'square'],
};
/** The kind of plan a place makes, for one saved without saying: a museum is culture, a lake is nature. */
export const typeForLook = (look: ModelName): ActivityType => {
  const [type] = Object.entries(KIND_OF_PLAN).find(([, looks]) => looks.includes(look)) ?? [];
  return (type as ActivityType | undefined) ?? (look === 'spot' ? 'other' : 'sight');
};
