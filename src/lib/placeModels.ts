import type { ModelName } from '../components/city/models';
import type { ActivityType } from '../data';

/** Which model stands at a place, going by what it is called and what is planned there. The models themselves load with the city. */

/** What a place is called often says what stands there, in many languages. */
const BY_NAME: [RegExp, ModelName][] = [
  [/universal studios|\busj\b/i, 'globePark'],
  [/theme park|disney|amusement|legoland|luna park|tivoli|prater|everland|lotte world|游乐|樂園|乐园|遊園地/i, 'themePark'],
  [/ferris|big wheel|observation wheel|摩天轮/i, 'wheel'],
  [/\b(zoo|safari|aquarium|oceanarium)\b|动物园|動物園|水族/i, 'zoo'],
  [/\b(night market|market|bazaar|souk|souq|mercado|mercato|marché|markt|pasar|chợ|cho)\b|市场|市場|夜市|시장/i, 'market'],
  [/\b(waterfalls?|falls|cascada|cascata|cachoeira|cataratas|air terjun|foss)\b|foss\b|瀑布|滝/i, 'waterfall'],
  [/\b(lighthouse|faro|phare|leuchtturm)\b|灯塔|灯台/i, 'lighthouse'],
  [/christ the redeemer|cristo/i, 'christ'],
  [/chich[eé]n|teotihuac|tikal|maya\b|mayan|uxmal|\bpyramids?\b.*(sun|moon)/i, 'stepPyramid'],
  [/pyramid|sphinx/i, 'pyramids'],
  [/\bbuddha\b|大佛/i, 'buddha'],
  [/\b(mosque|masjid|mezquita|camii|jami)\b|清真寺|モスク/i, 'mosque'],
  [/\b(cathedral|church|basilica|chapel|minster|abbey|catedral|iglesia|cattedrale|chiesa|igreja|église|dom|kirche|gereja|duomo)\b|kirche\b|教堂|教会|성당/i, 'church'],
  [/\b(pagoda|stupa|chedi)\b|宝塔/i, 'pagoda'],
  [/\b(shrine|temple|monastery|wat|pura|mandir|vihara|kuil|candi)\b|寺|神社|神宮|庙|廟|절$/i, 'temple'],
  [/\b(museum|gallery|museo|musée|museu|muzium|exhibition|science cent(re|er))\b|museum\b|博物馆|博物館|美术馆|美術館|박물관/i, 'museum'],
  [/\b(castle|fort|fortress|citadel|castillo|castello|château|burg|kasbah|alcazaba|kota)\b|schloss|burg\b|城$|城堡/i, 'castle'],
  [/\b(palace|palais|palacio|palazzo|palácio|istana|alhambra|alcázar)\b|宫|宮$|궁$/i, 'palace'],
  [/\b(stadium|arena|estadio|stadio|stade|ballpark|dome)\b|体育场|球场/i, 'stadium'],
  [/\b(opera|theatre|theater|teatro|théâtre|concert hall|philharmon\w*|playhouse)\b|剧院|劇場/i, 'theatre'],
  [/\b(volcano|volcán|vulcano|crater|caldera)\b|火山/i, 'volcano'],
  [/\b(caves?|cavern|grotto|cueva|grotta|gua|hang)\b|溶洞|鍾乳洞/i, 'cave'],
  [/\b(rice terraces?|tea (fields?|plantation|garden)|vineyards?|winery)\b|梯田|茶园/i, 'terraces'],
  [/\b(beach|bay|cove|playa|plage|praia|pantai|spiaggia|island|isla|pulau|lagoon)\b|海滩|海灘|ビーチ|海边/i, 'beach'],
  [/\b(mount|mountains?|mt|peak|summit|alps?|glacier|monte|berg|gunung|matterhorn|fjord)\b|雪山|(?:[^\d\s])山$|산$/i, 'mountain'],
  [/\b(hill|bukit|cerro|collina)\b/i, 'hill'],
  [/\b(ruins?|archaeolog\w*|amphitheat\w*|acropolis|agora|roman|ancient)\b|遗址|遺跡/i, 'ruins'],
  [/\b(bridge|puente|ponte|pont|brücke|jembatan|most|köprüsü)\b|brücke|大桥|桥$|橋$/i, 'bridge'],
  [/\b(lookout|viewpoint|observation deck|mirador|observatory|skydeck)\b|展望台|观景/i, 'lookout'],
  [/\b(tower|torre|turm|menara|tour|torony)\b|タワー|타워/i, 'tower'],
  [/\b(fountain|fuente|fontana|fontaine)\b|喷泉/i, 'fountain'],
  [/\b(arch|arc|triumph\w*)\b|凯旋门/i, 'arch'],
  [/\b(monument|memorial|obelisk|statue|column|monumento|tugu)\b|纪念|記念碑/i, 'monument'],
  [/\b(library|university|college|parliament|town hall|city hall|capitol|courthouse|government|rathaus|ayuntamiento|hôtel de ville)\b|rathaus|大学|图书馆|図書館/i, 'civic'],
  [/\b(station|terminal|bahnhof|gare|estación|stazione|stesen|railway|train)\b|bahnhof|火车站|駅$|역$/i, 'station'],
  [/\b(square|plaza|piazza|platz|praça|plaça|dataran|main square)\b|platz\b|广场|広場/i, 'square'],
  [/\b(harbou?r|pier|marina|jetty|wharf|port|quay|dock|seafront|waterfront|promenade)\b|码头|港$/i, 'jetty'],
  [/\b(parks?|gardens?|jard[ií]n(es)?|jardins?|giardin\w*|taman|botanic\w*|forest|woods?|lake|lago|lac|pond|reserve|parque|parc|see)\b|公园|公園|湖$|공원/i, 'park'],
  [/\b(old town|old quarter|quarter|street|st|road|avenue|alley|lane|district|village|chinatown|neighbou?rhood|calle|rue|via|strasse|straße|jalan|altstadt|medina)\b|straße|strasse|老街|古镇|路$|街$|巷$|거리/i, 'street'],
  [/\b(mall|outlets?|department store|shopping|plaza|centre commercial)\b|商场|百货/i, 'mall'],
];
/** The model a name gives away. */
export const modelNamed = (name: string) => BY_NAME.find(([words]) => words.test(name))?.[1];

const BY_TYPE: Record<ActivityType, ModelName> = {
  food: 'restaurant', sight: 'plaza', culture: 'museum', walk: 'street', nature: 'park', travel: 'station', flight: 'airport', cafe: 'cafe', shop: 'mall', nightlife: 'club', other: 'office',
};
/** What stands at a stop that isn't a known landmark. */
export const modelForStop = (name: string, type: ActivityType): ModelName => {
  if (/check.?in|check.?out|hotel|hostel|airbnb|ryokan|homestay|guest\s?house|resort|\bvilla\b|酒店|ホテル|旅館/i.test(name)) return 'hotel';
  if (/hot\s?pot|chuan\s?chuan|火锅|串串|shabu/i.test(name)) return 'hotpot';
  if (type === 'flight' || /airport|\bfly\b|flight|机场|空港/i.test(name)) return 'airport';
  if (/^(sight|culture|walk|nature|shop|other)$/.test(type)) return modelNamed(name) ?? BY_TYPE[type];
  if (type === 'food') return /market|bazaar|hawker|street food|food (court|stall|hall)|night market|夜市|市场|市場/i.test(name) ? 'market' : /coffee|cafe|café|bakery|dessert|tea\b/i.test(name) ? 'cafe' : 'restaurant';
  return BY_TYPE[type];
};
