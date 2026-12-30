import type { ModelName } from '../components/city/models';
import type { ActivityType } from '../data';
import { realPlace, type CityMap, type MapSight } from './cityMap/format';
import { mainCity } from './capitals';
import { countryName, plainText } from './countries';
import { modelNamed } from './placeModels';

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

/* ---------- Well-known cities ---------- */

/** Name, shape, kind, latitude, longitude, and other names a stop there goes by. */
type PlaceRow = [name: string, shape: ModelName, type: ActivityType, lat: number, lng: number, also?: string];

interface FamousCity {
  name: string;
  country: string;
  /** Other names for it, or for the area it stands for. */
  also?: string[];
  places: PlaceRow[];
}

/** By country, the one most people go to first at the top. */
const FAMOUS: FamousCity[] = [
  { name: 'Tokyo', country: 'JP', also: ['東京', '东京'], places: [
    ['Tokyo Tower', 'tokyoTower', 'sight', 35.6586, 139.7454],
    ['Senso-ji', 'sensoji', 'culture', 35.7148, 139.7967, 'sensoji|asakusa'],
    ['Shibuya Crossing', 'neon', 'walk', 35.6595, 139.7005, 'shibuya'],
    ['Tokyo Skytree', 'skytree', 'sight', 35.7101, 139.8107, 'skytree'],
    ['Meiji Shrine', 'shrine', 'culture', 35.6764, 139.6993, 'meiji jingu'],
    ['Tsukiji Outer Market', 'market', 'food', 35.6655, 139.7707, 'tsukiji'],
    ['Mount Fuji', 'fuji', 'nature', 35.3606, 138.7274, 'fuji|kawaguchiko'],
  ] },
  { name: 'Kyoto', country: 'JP', also: ['京都'], places: [
    ['Fushimi Inari Shrine', 'inari', 'culture', 34.9671, 135.7727, 'fushimi inari'],
    ['Kinkaku-ji', 'kinkakuji', 'culture', 35.0394, 135.7292, 'kinkakuji|golden pavilion'],
    ['Kiyomizu-dera', 'kiyomizu', 'culture', 34.9949, 135.785, 'kiyomizu'],
    ['Arashiyama Bamboo Grove', 'bamboo', 'nature', 35.017, 135.6713, 'arashiyama|bamboo'],
    ['Gion', 'gion', 'walk', 35.0037, 135.7751],
    ['Nishiki Market', 'market', 'food', 35.005, 135.7649, 'nishiki'],
    ['Nijo Castle', 'nijo', 'culture', 35.0142, 135.7481],
    ['Ginkaku-ji', 'ginkaku', 'culture', 35.02689, 135.79837, 'ginkakuji|silver pavilion|philosopher'],
    ['Yasaka Pagoda', 'yasaka', 'walk', 34.99849, 135.77931, 'hokan ji|ninenzaka|sannenzaka'],
    ['To-ji', 'toji', 'culture', 34.98063, 135.74771, 'toji temple'],
    ['Kyoto Tower', 'kyotoTower', 'sight', 34.98755, 135.75932, 'kyoto station'],
  ] },
  { name: 'Osaka', country: 'JP', also: ['大阪'], places: [
    ['Osaka Castle', 'osakaCastle', 'culture', 34.6873, 135.5262],
    ['Dotonbori', 'dotonbori', 'food', 34.6687, 135.5013],
    ['Universal Studios', 'globePark', 'sight', 34.6654, 135.4323, 'universal studios japan|usj'],
    ['Umeda Sky Building', 'umedaSky', 'sight', 34.7053, 135.4896, 'umeda'],
    ['Tsutenkaku', 'tsutenkaku', 'walk', 34.6525, 135.5063, 'shinsekai'],
    ['Kuromon Market', 'market', 'food', 34.6653, 135.5062, 'kuromon'],
    ['Tempozan Wheel', 'wheel', 'sight', 34.656, 135.4311, 'tempozan|kaiyukan'],
    ['Abeno Harukas', 'harukas', 'sight', 34.64576, 135.514, 'harukas|tennoji'],
    ['Shitenno-ji', 'toji', 'culture', 34.65471, 135.51679, 'shitennoji'],
    ['Namba Yasaka Shrine', 'lionShrine', 'culture', 34.66148, 135.49673, 'namba yasaka|lion shrine'],
    ['Sumiyoshi Taisha', 'drumBridge', 'culture', 34.613, 135.4931, 'sumiyoshi'],
  ] },
  { name: 'Nara', country: 'JP', also: ['奈良'], places: [
    ['Todai-ji', 'todaiji', 'culture', 34.689, 135.8398, 'todaiji'],
    ['Nara Park', 'deerPark', 'nature', 34.6851, 135.843, 'deer'],
    ['Kasuga Shrine', 'redShrine', 'culture', 34.6816, 135.8484, 'kasuga'],
    ['Kofuku-ji', 'toji', 'culture', 34.6831, 135.8324, 'kofukuji'],
    ['Naramachi', 'gion', 'walk', 34.6777, 135.8299],
  ] },
  { name: 'Sapporo', country: 'JP', also: ['札幌', 'Hokkaido'], places: [
    ['Sapporo TV Tower', 'tvTower', 'sight', 43.0611, 141.3564, 'tv tower'],
    ['Odori Park', 'park', 'nature', 43.0597, 141.3463, 'odori'],
    ['Nijo Market', 'market', 'food', 43.0587, 141.3583],
    ['Susukino', 'neon', 'nightlife', 43.0554, 141.353],
    ['Mount Moiwa', 'cableMountain', 'nature', 43.0225, 141.3222, 'moiwa'],
    ['Sapporo Beer Museum', 'civic', 'culture', 43.0715, 141.369, 'beer museum'],
  ] },
  { name: 'Fukuoka', country: 'JP', also: ['福岡', 'Hakata'], places: [
    ['Fukuoka Tower', 'fukuokaTower', 'sight', 33.5933, 130.3515],
    ['Ohori Park', 'park', 'nature', 33.5862, 130.3764, 'ohori'],
    ['Canal City', 'mall', 'shop', 33.5897, 130.4112],
    ['Kushida Shrine', 'shrine', 'culture', 33.593, 130.4105, 'kushida'],
    ['Nakasu Food Stalls', 'market', 'food', 33.592, 130.406, 'nakasu|yatai'],
  ] },
  { name: 'Seoul', country: 'KR', also: ['서울', '首尔'], places: [
    ['Gyeongbokgung Palace', 'koreanPalace', 'culture', 37.5796, 126.977, 'gyeongbokgung'],
    ['N Seoul Tower', 'seoulTower', 'sight', 37.5512, 126.9882, 'seoul tower|namsan'],
    ['Bukchon Hanok Village', 'hanok', 'walk', 37.5826, 126.983, 'bukchon'],
    ['Myeongdong', 'neon', 'shop', 37.5637, 126.9838],
    ['Lotte World Tower', 'lotteTower', 'sight', 37.5126, 127.1025, 'lotte'],
    ['Gwangjang Market', 'market', 'food', 37.5701, 126.9996, 'gwangjang'],
    ['Hongdae', 'street', 'nightlife', 37.5563, 126.9236],
  ] },
  { name: 'Busan', country: 'KR', also: ['부산', '釜山'], places: [
    ['Gamcheon Culture Village', 'hillVillage', 'walk', 35.0975, 129.0106, 'gamcheon'],
    ['Haeundae Beach', 'beach', 'nature', 35.1587, 129.1604, 'haeundae'],
    ['Haedong Yonggungsa', 'seasideTemple', 'culture', 35.1884, 129.2233, 'yonggungsa'],
    ['Jagalchi Market', 'market', 'food', 35.0966, 129.0306, 'jagalchi'],
    ['Busan Tower', 'needle', 'sight', 35.1008, 129.0325],
  ] },
  { name: 'Jeju', country: 'KR', also: ['제주'], places: [
    ['Seongsan Ilchulbong', 'seaCrater', 'nature', 33.4581, 126.9425, 'seongsan|sunrise peak'],
    ['Hallasan', 'snowPeaks', 'nature', 33.3617, 126.5292],
    ['Dongmun Market', 'market', 'food', 33.5116, 126.526, 'dongmun'],
    ['Hyeopjae Beach', 'beach', 'nature', 33.394, 126.2396, 'hyeopjae'],
  ] },
  { name: 'Taipei', country: 'TW', also: ['台北', '臺北'], places: [
    ['Taipei 101', 'taipei101', 'sight', 25.034, 121.5645, '101'],
    ['Chiang Kai-shek Memorial Hall', 'memorialHall', 'culture', 25.0346, 121.5218, 'chiang kai shek|cks'],
    ['Shilin Night Market', 'market', 'food', 25.0881, 121.5242, 'shilin'],
    ['Longshan Temple', 'longshan', 'culture', 25.0372, 121.4999, 'longshan'],
    ['Ximending', 'neon', 'shop', 25.0421, 121.5081],
    ['Jiufen Old Street', 'lanternVillage', 'walk', 25.1097, 121.8443, 'jiufen'],
    ['Elephant Mountain', 'greenPeaks', 'nature', 25.0272, 121.576],
  ] },
  { name: 'Hong Kong', country: 'HK', also: ['香港', 'Kowloon'], places: [
    ['Victoria Peak', 'greenPeaks', 'sight', 22.2759, 114.1455, 'the peak|peak tram'],
    ['Tsim Sha Tsui Promenade', 'harbourClock', 'walk', 22.2937, 114.17, 'tsim sha tsui|avenue of stars|star ferry'],
    ['Temple Street Night Market', 'market', 'food', 22.3066, 114.17, 'temple street'],
    ['Tian Tan Buddha', 'tianTan', 'culture', 22.254, 113.905, 'big buddha|ngong ping'],
    ['Wong Tai Sin Temple', 'longshan', 'culture', 22.3425, 114.1937, 'wong tai sin'],
    ['Hong Kong Disneyland', 'themePark', 'sight', 22.313, 114.0413, 'disney'],
    ['Observation Wheel', 'wheel', 'sight', 22.2853, 114.1618],
  ] },
  { name: 'Macau', country: 'MO', also: ['澳门', '澳門', 'Macao'], places: [
    ['Ruins of St Paul’s', 'ruinedFacade', 'culture', 22.1976, 113.5408, 'st paul'],
    ['Senado Square', 'senadoSquare', 'walk', 22.1937, 113.5399, 'senado'],
    ['Macau Tower', 'macauTower', 'sight', 22.1797, 113.5366],
    ['A-Ma Temple', 'longshan', 'culture', 22.186, 113.5311],
    ['The Venetian', 'campanile', 'shop', 22.1484, 113.5602, 'venetian'],
  ] },
  { name: 'Shanghai', country: 'CN', also: ['上海'], places: [
    ['The Bund', 'bund', 'walk', 31.23534, 121.48763, 'bund|外滩'],
    ['Oriental Pearl Tower', 'orientalPearl', 'sight', 31.24195, 121.49526, 'oriental pearl|东方明珠'],
    ['Shanghai Tower', 'shanghaiTower', 'sight', 31.23565, 121.50125],
    ['Yu Garden', 'yuGarden', 'culture', 31.22893, 121.48798, 'yuyuan|豫园'],
    ['Nanjing Road', 'neon', 'shop', 31.23768, 121.4753, '南京路'],
    ['Shanghai Disneyland', 'themePark', 'sight', 31.14625, 121.65628, 'disney'],
    ['Jing’an Temple', 'jingAn', 'culture', 31.22521, 121.44079, 'jing an|jingan|静安寺'],
    ['Shanghai Museum', 'dingMuseum', 'culture', 31.23015, 121.47099, 'people s square|上海博物馆|人民广场'],
    ['Xintiandi', 'street', 'food', 31.22193, 121.47043, '新天地'],
    ['Zhujiajiao', 'waterTown', 'walk', 31.11634, 121.04921, 'water town|朱家角'],
  ] },
  { name: 'Beijing', country: 'CN', also: ['北京'], places: [
    ['Forbidden City', 'forbiddenCity', 'culture', 39.91594, 116.39081, 'palace museum|故宫'],
    ['Temple of Heaven', 'templeOfHeaven', 'culture', 39.8822, 116.4066, '天坛'],
    ['Great Wall', 'greatWall', 'sight', 40.43331, 116.5737, 'mutianyu|badaling|长城'],
    ['Summer Palace', 'summerPalace', 'culture', 39.99806, 116.26794, '颐和园'],
    ['Nanluoguxiang', 'hutong', 'walk', 39.93577, 116.3969, 'hutong|南锣鼓巷'],
    ['Bird’s Nest', 'birdsNest', 'sight', 39.9914, 116.39029, 'olympic park|鸟巢'],
    ['Tiananmen', 'tiananmen', 'sight', 39.90735, 116.3913, '天安门'],
    ['Lama Temple', 'lamaTemple', 'culture', 39.94557, 116.411, 'yonghe|雍和宫'],
    ['CCTV Headquarters', 'cctv', 'sight', 39.91382, 116.45738, 'cctv|中央电视台'],
    ['798 Art District', 'dongjiao', 'walk', 39.98281, 116.49048, '798'],
  ] },
  { name: 'Guangzhou', country: 'CN', also: ['广州', 'Canton'], places: [
    ['Canton Tower', 'cantonTower', 'sight', 23.10901, 113.31915, '广州塔'],
    ['Shamian Island', 'sunnySquare', 'walk', 23.10947, 113.23931, 'shamian|沙面'],
    ['Chen Clan Ancestral Hall', 'clanHall', 'culture', 23.12983, 113.24013, 'chen clan|陈家祠'],
    ['Beijing Road', 'neon', 'shop', 23.1235, 113.26386, '北京路'],
    ['Yuexiu Park', 'park', 'nature', 23.14251, 113.26041, 'yuexiu|越秀'],
    ['Sacred Heart Cathedral', 'paleCathedral', 'culture', 23.1174, 113.25473, '石室'],
  ] },
  { name: 'Shenzhen', country: 'CN', also: ['深圳'], places: [
    ['Ping An Finance Centre', 'pingAn', 'sight', 22.53641, 114.05047, 'ping an'],
    ['Lianhuashan Park', 'park', 'nature', 22.55663, 114.05324, 'lianhua|莲花山'],
    ['Huaqiangbei', 'neon', 'shop', 22.54482, 114.08154, '华强北'],
    ['OCT Harbour', 'wheel', 'walk', 22.52595, 113.983, 'oct harbor|欢乐海岸'],
    ['Nantou Ancient City', 'cityGate', 'walk', 22.54485, 113.91568, 'nantou|南头'],
    ['Sea World', 'mall', 'food', 22.48607, 113.91183, 'shekou'],
  ] },
  { name: 'Xi’an', country: 'CN', also: ['西安', 'Xian', 'Xi an'], places: [
    ['Terracotta Army', 'terracotta', 'culture', 34.3841, 109.2785, 'terracotta|兵马俑'],
    ['City Wall', 'cityGate', 'sight', 34.2531, 108.94232, '城墙'],
    ['Giant Wild Goose Pagoda', 'goosePagoda', 'culture', 34.2197, 108.9594, 'wild goose|大雁塔'],
    ['Bell Tower', 'bellTower', 'sight', 34.261, 108.9423, '钟楼'],
    ['Muslim Quarter', 'market', 'food', 34.26337, 108.93893, '回民街'],
  ] },
  { name: 'Hangzhou', country: 'CN', also: ['杭州'], places: [
    ['West Lake', 'chineseGarden', 'nature', 30.24598, 120.14313, '西湖'],
    ['Leifeng Pagoda', 'pagoda', 'culture', 30.23388, 120.14501, 'leifeng|雷峰塔'],
    ['Lingyin Temple', 'lingyin', 'culture', 30.2428, 120.0968, 'lingyin|灵隐'],
    ['Hefang Street', 'waterTown', 'walk', 30.24252, 120.16482, 'hefang|河坊街'],
    ['Longjing Tea Fields', 'tea', 'nature', 30.22187, 120.09807, 'longjing|龙井'],
  ] },
  { name: 'Singapore', country: 'SG', also: ['新加坡'], places: [
    ['Marina Bay Sands', 'marinaBay', 'sight', 1.2834, 103.8607, 'marina bay|mbs'],
    ['Gardens by the Bay', 'supertrees', 'nature', 1.2816, 103.8636, 'supertree'],
    ['Singapore Flyer', 'wheel', 'sight', 1.2893, 103.8631],
    ['Merlion Park', 'merlionPark', 'sight', 1.2868, 103.8545, 'merlion'],
    ['Chinatown', 'shophouses', 'walk', 1.2836, 103.8443],
    ['Maxwell Food Centre', 'market', 'food', 1.2803, 103.8448, 'maxwell|hawker'],
    ['Sentosa', 'beach', 'nature', 1.2494, 103.8303],
  ] },
  { name: 'Kuala Lumpur', country: 'MY', also: ['KL', '吉隆坡'], places: [
    ['Petronas Twin Towers', 'petronas', 'sight', 3.1579, 101.7116, 'petronas|klcc|twin towers'],
    ['KL Tower', 'klTower', 'sight', 3.1528, 101.7038, 'menara kl'],
    ['Batu Caves', 'batuCaves', 'culture', 3.2379, 101.684],
    ['Merdeka 118', 'merdeka118', 'sight', 3.1415, 101.7005],
    ['Jalan Alor', 'market', 'food', 3.1458, 101.7087],
    ['Petaling Street', 'shophouses', 'walk', 3.144, 101.6976],
    ['National Mosque', 'nationalMosque', 'culture', 3.1421, 101.6917, 'masjid negara'],
  ] },
  { name: 'Penang', country: 'MY', also: ['George Town', 'Georgetown', 'Pulau Pinang', '槟城'], places: [
    ['George Town Street Art', 'shophouses', 'walk', 5.4147, 100.3388, 'street art|armenian street'],
    ['Penang Hill', 'cableMountain', 'nature', 5.424, 100.269],
    ['Kek Lok Si', 'kekLokSi', 'culture', 5.3995, 100.2737],
    ['Chew Jetty', 'jetty', 'walk', 5.4125, 100.3398, 'clan jett'],
    ['Gurney Drive', 'market', 'food', 5.4386, 100.3098, 'gurney'],
    ['Khoo Kongsi', 'clanHall', 'culture', 5.4145, 100.3371],
  ] },
  { name: 'Melaka', country: 'MY', also: ['Malacca', '马六甲'], places: [
    ['Jonker Street', 'shophouses', 'food', 2.1955, 102.2465, 'jonker'],
    ['Dutch Square', 'redSquare', 'sight', 2.1944, 102.249, 'christ church|stadthuys|red square'],
    ['A Famosa', 'oldGate', 'culture', 2.1918, 102.2503],
    ['Melaka Straits Mosque', 'straitsMosque', 'culture', 2.179, 102.2488, 'straits mosque'],
  ] },
  { name: 'Langkawi', country: 'MY', also: ['兰卡威'], places: [
    ['Pantai Cenang', 'beach', 'nature', 6.292, 99.728, 'cenang'],
    ['Langkawi SkyCab', 'cableMountain', 'sight', 6.3863, 99.662, 'skycab|sky bridge|cable car'],
    ['Eagle Square', 'eagleSquare', 'sight', 6.30835, 99.85196, 'dataran lang'],
    ['Kuah', 'market', 'food', 6.323, 99.843],
  ] },
  { name: 'Kota Kinabalu', country: 'MY', also: ['KK', 'Sabah', '亚庇'], places: [
    ['Mount Kinabalu', 'graniteMountain', 'nature', 6.075, 116.558, 'kinabalu park'],
    ['City Mosque', 'blueDomeMosque', 'culture', 5.996, 116.108],
    ['Filipino Night Market', 'market', 'food', 5.981, 116.072, 'night market'],
    ['Tanjung Aru Beach', 'beach', 'nature', 5.948, 116.047, 'tanjung aru'],
  ] },
  { name: 'Bangkok', country: 'TH', also: ['曼谷', 'Krung Thep'], places: [
    ['Grand Palace', 'grandPalace', 'culture', 13.75, 100.4913],
    ['Wat Arun', 'watArun', 'culture', 13.7437, 100.4889],
    ['Wat Pho', 'lyingBuddha', 'culture', 13.7465, 100.4927],
    ['Chatuchak Market', 'market', 'shop', 13.7999, 100.5501, 'chatuchak'],
    ['ICONSIAM', 'mall', 'shop', 13.7266, 100.5101],
    ['Asiatique', 'wheel', 'nightlife', 13.7046, 100.503],
    ['Khao San Road', 'neon', 'nightlife', 13.7589, 100.4974, 'khao san|khaosan'],
  ] },
  { name: 'Chiang Mai', country: 'TH', also: ['清迈', 'Chiangmai'], places: [
    ['Doi Suthep', 'doiSuthep', 'culture', 18.8049, 98.9217],
    ['Tha Phae Gate', 'thaiGate', 'walk', 18.7877, 98.9933, 'tha phae|old city'],
    ['Wat Chedi Luang', 'thaiTemple', 'culture', 18.7869, 98.9865, 'chedi luang'],
    ['Night Bazaar', 'market', 'shop', 18.7855, 99],
    ['Nimman Road', 'cafe', 'cafe', 18.7966, 98.9673, 'nimman'],
  ] },
  { name: 'Phuket', country: 'TH', also: ['普吉', 'Patong'], places: [
    ['Patong Beach', 'beach', 'nature', 7.8965, 98.296, 'patong'],
    ['Big Buddha', 'marbleBuddha', 'culture', 7.8276, 98.3127],
    ['Phuket Old Town', 'shophouses', 'walk', 7.8847, 98.3887, 'old town'],
    ['Wat Chalong', 'thaiTemple', 'culture', 7.8468, 98.3369],
    ['Promthep Cape', 'lighthouse', 'sight', 7.763, 98.305, 'promthep'],
  ] },
  { name: 'Hanoi', country: 'VN', also: ['Hà Nội', '河内'], places: [
    ['Hoan Kiem Lake', 'park', 'walk', 21.0288, 105.8525, 'hoan kiem'],
    ['Old Quarter', 'shophouses', 'walk', 21.034, 105.85],
    ['Temple of Literature', 'literature', 'culture', 21.0293, 105.8355],
    ['Train Street', 'station', 'sight', 21.03, 105.844],
    ['Ho Chi Minh Mausoleum', 'greyMausoleum', 'culture', 21.0368, 105.8346, 'mausoleum'],
    ['Dong Xuan Market', 'market', 'food', 21.0381, 105.8497, 'dong xuan'],
  ] },
  { name: 'Ho Chi Minh City', country: 'VN', also: ['Saigon', 'HCMC', 'Sài Gòn', '胡志明'], places: [
    ['Ben Thanh Market', 'market', 'food', 10.7725, 106.698, 'ben thanh'],
    ['Notre-Dame Cathedral', 'brickCathedral', 'culture', 10.7798, 106.699, 'notre dame'],
    ['Landmark 81', 'landmark81', 'sight', 10.795, 106.7218],
    ['War Remnants Museum', 'museum', 'culture', 10.7795, 106.6921, 'war remnants'],
    ['Bui Vien Street', 'neon', 'nightlife', 10.7672, 106.6935, 'bui vien'],
  ] },
  { name: 'Da Nang', country: 'VN', also: ['Đà Nẵng', 'Danang', 'Hoi An', '岘港'], places: [
    ['Dragon Bridge', 'dragonBridge', 'sight', 16.0612, 108.227],
    ['My Khe Beach', 'beach', 'nature', 16.062, 108.247, 'my khe'],
    ['Hoi An Ancient Town', 'lanternVillage', 'walk', 15.877, 108.328, 'hoi an'],
    ['Marble Mountains', 'karst', 'nature', 16.0037, 108.2636, 'marble mountain'],
    ['Linh Ung Pagoda', 'ladyBuddha', 'culture', 16.1003, 108.2778, 'linh ung|lady buddha'],
    ['Ba Na Hills', 'themePark', 'sight', 15.995, 107.996, 'golden bridge|ba na'],
  ] },
  { name: 'Bali', country: 'ID', also: ['Ubud', 'Seminyak', 'Kuta', 'Canggu', 'Denpasar', 'Uluwatu', '巴厘岛'], places: [
    ['Tanah Lot', 'seaTemple', 'culture', -8.6212, 115.0868],
    ['Uluwatu Temple', 'baliTemple', 'culture', -8.8291, 115.0849, 'uluwatu'],
    ['Tegallalang Rice Terrace', 'rice', 'nature', -8.434, 115.2793, 'tegallalang|rice terrace'],
    ['Ubud Monkey Forest', 'park', 'nature', -8.5188, 115.2587, 'monkey forest'],
    ['Seminyak Beach', 'beach', 'nature', -8.6913, 115.157],
    ['Mount Batur', 'batur', 'nature', -8.2421, 115.3753, 'batur'],
  ] },
  { name: 'Jakarta', country: 'ID', also: ['雅加达'], places: [
    ['Monas', 'monas', 'sight', -6.1754, 106.8272, 'national monument'],
    ['Istiqlal Mosque', 'istiqlal', 'culture', -6.1702, 106.8314, 'istiqlal'],
    ['Kota Tua', 'sunnySquare', 'walk', -6.1352, 106.8133],
    ['Grand Indonesia', 'mall', 'shop', -6.1951, 106.8205],
  ] },
  { name: 'Manila', country: 'PH', also: ['Makati', '马尼拉'], places: [
    ['Intramuros', 'spanishFort', 'culture', 14.5896, 120.9747],
    ['San Agustin Church', 'paleCathedral', 'culture', 14.5889, 120.9753, 'san agustin'],
    ['Rizal Park', 'monument', 'walk', 14.5826, 120.9787, 'rizal'],
    ['Binondo', 'market', 'food', 14.6004, 120.9747, 'chinatown'],
    ['Mall of Asia', 'wheel', 'shop', 14.535, 120.982],
  ] },
  { name: 'Siem Reap', country: 'KH', also: ['Angkor', '暹粒'], places: [
    ['Angkor Wat', 'angkorWat', 'culture', 13.4125, 103.867],
    ['Bayon Temple', 'bayon', 'culture', 13.4413, 103.859, 'bayon'],
    ['Ta Prohm', 'rootTemple', 'culture', 13.435, 103.889],
    ['Pub Street', 'market', 'nightlife', 13.3546, 103.8553],
  ] },
  { name: 'Delhi', country: 'IN', also: ['New Delhi', '德里'], places: [
    ['India Gate', 'indiaGate', 'sight', 28.6129, 77.2295],
    ['Red Fort', 'redFort', 'culture', 28.6562, 77.241],
    ['Humayun’s Tomb', 'humayun', 'culture', 28.5933, 77.2507, 'humayun'],
    ['Chandni Chowk', 'market', 'food', 28.6506, 77.2303],
    ['Qutub Minar', 'qutub', 'culture', 28.5245, 77.1855, 'qutb'],
  ] },
  { name: 'Agra', country: 'IN', places: [
    ['Taj Mahal', 'tajMahal', 'sight', 27.1751, 78.0421],
    ['Agra Fort', 'redFort', 'culture', 27.1795, 78.0211],
    ['Mehtab Bagh', 'park', 'nature', 27.18, 78.0421],
    ['Kinari Bazaar', 'market', 'shop', 27.1805, 78.013, 'bazaar'],
  ] },
  { name: 'Dubai', country: 'AE', also: ['迪拜'], places: [
    ['Burj Khalifa', 'burjKhalifa', 'sight', 25.1972, 55.2744],
    ['Burj Al Arab', 'burjAlArab', 'sight', 25.1412, 55.1853],
    ['Dubai Mall', 'mall', 'shop', 25.1985, 55.2796],
    ['Palm Jumeirah', 'beach', 'nature', 25.1124, 55.139, 'the palm'],
    ['Gold Souk', 'market', 'shop', 25.2697, 55.2966, 'souk'],
    ['Dubai Frame', 'dubaiFrame', 'sight', 25.2355, 55.3003],
  ] },
  { name: 'Istanbul', country: 'TR', also: ['伊斯坦布尔'], places: [
    ['Hagia Sophia', 'hagiaSophia', 'culture', 41.0086, 28.9802, 'ayasofya'],
    ['Blue Mosque', 'blueMosque', 'culture', 41.0054, 28.9768, 'sultanahmet'],
    ['Galata Tower', 'roundTower', 'sight', 41.0256, 28.9741, 'galata'],
    ['Grand Bazaar', 'market', 'shop', 41.0107, 28.9681],
    ['Topkapi Palace', 'palace', 'culture', 41.0115, 28.9833, 'topkapi'],
    ['Bosphorus Bridge', 'bosphorus', 'sight', 41.0451, 29.0343, 'bosphorus'],
  ] },
  { name: 'London', country: 'GB', also: ['伦敦'], places: [
    ['Big Ben', 'bigBen', 'sight', 51.5007, -0.1246, 'westminster'],
    ['Tower Bridge', 'towerBridge', 'sight', 51.5055, -0.0754],
    ['London Eye', 'wheel', 'sight', 51.5033, -0.1196],
    ['St Paul’s Cathedral', 'stPauls', 'culture', 51.5138, -0.0984, 'st paul'],
    ['Buckingham Palace', 'buckingham', 'sight', 51.5014, -0.1419, 'buckingham'],
    ['British Museum', 'britishMuseum', 'culture', 51.5194, -0.127],
    ['Borough Market', 'market', 'food', 51.5055, -0.091],
  ] },
  { name: 'Edinburgh', country: 'GB', also: ['爱丁堡'], places: [
    ['Edinburgh Castle', 'cragCastle', 'culture', 55.9486, -3.1999],
    ['Royal Mile', 'greyStreet', 'walk', 55.9506, -3.1856],
    ['Arthur’s Seat', 'crag', 'nature', 55.9441, -3.1618, 'arthur'],
    ['Calton Hill', 'greekTemple', 'sight', 55.9553, -3.1826, 'calton'],
  ] },
  { name: 'Paris', country: 'FR', also: ['巴黎'], places: [
    ['Eiffel Tower', 'eiffel', 'sight', 48.8584, 2.2945, 'eiffel'],
    ['Louvre', 'louvre', 'culture', 48.8606, 2.3376],
    ['Arc de Triomphe', 'arcDeTriomphe', 'sight', 48.8738, 2.295, 'champs elysees'],
    ['Notre-Dame', 'notreDame', 'culture', 48.853, 2.3499, 'notre dame'],
    ['Sacré-Cœur', 'sacreCoeur', 'culture', 48.8867, 2.3431, 'sacre coeur|montmartre'],
    ['Le Marais', 'cafe', 'cafe', 48.859, 2.362, 'marais'],
  ] },
  { name: 'Rome', country: 'IT', also: ['Roma', '罗马'], places: [
    ['Colosseum', 'colosseum', 'culture', 41.8902, 12.4922, 'colosseo'],
    ['St Peter’s Basilica', 'stPeters', 'culture', 41.9022, 12.4539, 'st peter|vatican'],
    ['Trevi Fountain', 'trevi', 'sight', 41.9009, 12.4833, 'trevi'],
    ['Pantheon', 'pantheon', 'culture', 41.8986, 12.4769],
    ['Roman Forum', 'forum', 'culture', 41.8925, 12.4853, 'forum'],
    ['Trastevere', 'sunnySquare', 'food', 41.889, 12.467],
  ] },
  { name: 'Venice', country: 'IT', also: ['Venezia', '威尼斯'], places: [
    ['St Mark’s Square', 'campanile', 'sight', 45.4342, 12.3388, 'st mark|san marco'],
    ['Rialto Bridge', 'rialto', 'sight', 45.438, 12.3359, 'rialto'],
    ['Santa Maria della Salute', 'salute', 'culture', 45.4307, 12.3346, 'salute'],
    ['Burano', 'colourHouses', 'walk', 45.4853, 12.4167],
  ] },
  { name: 'Barcelona', country: 'ES', also: ['巴塞罗那'], places: [
    ['Sagrada Família', 'sagrada', 'culture', 41.4036, 2.1744, 'sagrada'],
    ['Park Güell', 'parkGuell', 'nature', 41.4145, 2.1527, 'guell'],
    ['La Boqueria', 'market', 'food', 41.3817, 2.1716, 'boqueria|rambla'],
    ['Barceloneta Beach', 'beach', 'nature', 41.3784, 2.1925, 'barceloneta'],
    ['Gothic Quarter', 'cathedral', 'walk', 41.3839, 2.1763, 'gothic'],
    ['Casa Batlló', 'casaBatllo', 'culture', 41.3917, 2.1649, 'batllo'],
  ] },
  { name: 'Amsterdam', country: 'NL', also: ['阿姆斯特丹'], places: [
    ['Rijksmuseum', 'civic', 'culture', 52.36, 4.8852, 'van gogh museum'],
    ['Zaanse Schans', 'windmill', 'sight', 52.474, 4.817, 'windmill'],
    ['Anne Frank House', 'canalHouses', 'culture', 52.3752, 4.884, 'anne frank|canal'],
    ['Albert Cuyp Market', 'market', 'food', 52.3559, 4.8946, 'albert cuyp'],
    ['Vondelpark', 'park', 'nature', 52.358, 4.8686],
  ] },
  { name: 'Prague', country: 'CZ', also: ['Praha', '布拉格'], places: [
    ['Prague Castle', 'palaceHill', 'culture', 50.0909, 14.4005],
    ['Charles Bridge', 'statueBridge', 'sight', 50.0865, 14.4114],
    ['Old Town Square', 'northSquare', 'walk', 50.0875, 14.4213, 'old town'],
    ['Astronomical Clock', 'townClock', 'sight', 50.087, 14.4207],
    ['Petřín Tower', 'eiffel', 'sight', 50.0835, 14.3951, 'petrin'],
  ] },
  { name: 'Athens', country: 'GR', also: ['Athína', '雅典'], places: [
    ['Acropolis', 'acropolis', 'culture', 37.9715, 23.7267, 'parthenon'],
    ['Plaka', 'whiteVillage', 'walk', 37.9727, 23.7303],
    ['Panathenaic Stadium', 'stadium', 'sight', 37.9683, 23.7411, 'panathenaic'],
    ['Monastiraki Market', 'market', 'shop', 37.9763, 23.7259, 'monastiraki'],
    ['Mount Lycabettus', 'hill', 'nature', 37.9819, 23.7431, 'lycabettus'],
  ] },
  { name: 'Zurich', country: 'CH', also: ['Zürich', 'Switzerland', '苏黎世'], places: [
    ['Grossmünster', 'church', 'culture', 47.3701, 8.544, 'grossmunster'],
    ['Lake Zurich', 'fountain', 'nature', 47.3655, 8.5425],
    ['Bahnhofstrasse', 'northSquare', 'shop', 47.3717, 8.5387],
    ['Uetliberg', 'snowPeaks', 'nature', 47.3497, 8.4914],
  ] },
  { name: 'New York', country: 'US', also: ['NYC', 'Manhattan', 'Brooklyn', '纽约'], places: [
    ['Statue of Liberty', 'statueOfLiberty', 'sight', 40.6892, -74.0445, 'liberty'],
    ['Empire State Building', 'empireState', 'sight', 40.7484, -73.9857, 'empire state'],
    ['Times Square', 'neon', 'walk', 40.758, -73.9855],
    ['Central Park', 'park', 'nature', 40.7812, -73.9665],
    ['Brooklyn Bridge', 'brooklyn', 'sight', 40.7061, -73.9969],
    ['The Met', 'greatMuseum', 'culture', 40.7794, -73.9632, 'metropolitan museum'],
  ] },
  { name: 'San Francisco', country: 'US', also: ['SF', '旧金山'], places: [
    ['Golden Gate Bridge', 'goldenGate', 'sight', 37.8199, -122.4783, 'golden gate'],
    ['Fisherman’s Wharf', 'market', 'food', 37.808, -122.4177, 'fisherman|pier 39'],
    ['Lombard Street', 'usStreet', 'walk', 37.8021, -122.4187, 'lombard'],
    ['Coit Tower', 'coitTower', 'sight', 37.8024, -122.4058, 'coit'],
    ['Chinatown', 'chinaGate', 'walk', 37.7941, -122.4078],
  ] },
  { name: 'Los Angeles', country: 'US', also: ['LA', 'Hollywood', '洛杉矶'], places: [
    ['Griffith Observatory', 'observatory', 'sight', 34.1184, -118.3004, 'griffith'],
    ['Santa Monica Pier', 'wheel', 'sight', 34.0094, -118.4973, 'santa monica'],
    ['Venice Beach', 'beach', 'nature', 33.985, -118.4695],
    ['Disneyland', 'themePark', 'sight', 33.8121, -117.919, 'disney'],
    ['Hollywood Boulevard', 'neon', 'walk', 34.1016, -118.3267, 'hollywood'],
  ] },
  { name: 'Sydney', country: 'AU', also: ['悉尼'], places: [
    ['Sydney Opera House', 'sydneyOpera', 'sight', -33.8568, 151.2153, 'opera house'],
    ['Harbour Bridge', 'steelArch', 'sight', -33.8523, 151.2108],
    ['Bondi Beach', 'beach', 'nature', -33.8915, 151.2767, 'bondi'],
    ['Sydney Tower', 'sydneyTower', 'sight', -33.8704, 151.2088],
    ['The Rocks', 'greyStreet', 'walk', -33.8599, 151.209],
    ['Royal Botanic Garden', 'park', 'nature', -33.8642, 151.2166, 'botanic'],
  ] },
  { name: 'Melbourne', country: 'AU', also: ['墨尔本'], places: [
    ['Flinders Street Station', 'domedMuseum', 'sight', -37.8183, 144.9671, 'flinders'],
    ['Queen Victoria Market', 'market', 'food', -37.8076, 144.9568, 'victoria market'],
    ['Hosier Lane', 'street', 'walk', -37.8165, 144.9691, 'hosier'],
    ['St Kilda Beach', 'beach', 'nature', -37.8679, 144.974, 'st kilda|luna park'],
    ['Royal Botanic Gardens', 'park', 'nature', -37.8304, 144.9796, 'botanic'],
  ] },
  { name: 'Auckland', country: 'NZ', also: ['奥克兰'], places: [
    ['Sky Tower', 'skyTower', 'sight', -36.8485, 174.7622],
    ['Viaduct Harbour', 'jetty', 'food', -36.843, 174.7595, 'viaduct'],
    ['Mount Eden', 'grassyCrater', 'nature', -36.8775, 174.7643],
    ['Mission Bay', 'beach', 'nature', -36.848, 174.8315],
  ] },
  { name: 'Cairo', country: 'EG', also: ['Giza', '开罗'], places: [
    ['Pyramids of Giza', 'pyramids', 'sight', 29.9792, 31.1342, 'pyramid|sphinx'],
    ['Egyptian Museum', 'redMuseum', 'culture', 30.0478, 31.2336],
    ['Khan el-Khalili', 'market', 'shop', 30.0477, 31.2623, 'khan el'],
    ['Cairo Tower', 'cairoTower', 'sight', 30.0459, 31.2243],
    ['Cairo Citadel', 'citadelMosque', 'culture', 30.0299, 31.2611, 'citadel|muhammad ali'],
  ] },
];

/* ---------- Everywhere else ---------- */

/** What a place named on the map looks like, and what kind of plan it makes. */
const SIGHT_LOOKS: Record<MapSight['kind'], [ModelName, ActivityType]> = {
  sight: ['plaza', 'sight'],
  museum: ['museum', 'culture'],
  castle: ['castle', 'culture'],
  church: ['church', 'culture'],
  mosque: ['mosque', 'culture'],
  temple: ['temple', 'culture'],
  park: ['park', 'nature'],
  market: ['market', 'food'],
  station: ['station', 'travel'],
  theatre: ['theatre', 'culture'],
  stadium: ['stadium', 'sight'],
  zoo: ['zoo', 'nature'],
  viewpoint: ['lookout', 'sight'],
};

/** The places to see in a city the app has no list for: the ones its map names. */
export const placesOnMap = (map: CityMap): CityPlace[] =>
  map.sights.map(({ kind, name, x, y }) => {
    const [usual, type] = SIGHT_LOOKS[kind];
    // A name often says more than the map's own kind: a tower, a bridge, a volcano.
    const named = modelNamed(name);
    // Maps file palaces under castles, so there the name decides.
    const isTold = kind === 'sight' || kind === 'viewpoint' || kind === 'park' || (kind === 'castle' && named === 'palace');
    // Something to see that nothing says more about has no model of its own: it is shown as the building that stands there.
    const shape = (isTold ? named : undefined) ?? (kind === 'sight' ? undefined : usual);
    const words = wordsOf(name);
    return {
      id: `map-${plainText(name).replace(/ /g, '-') || name}`,
      name,
      type,
      shape,
      coords: realPlace(map, x, y),
      matches: (stop) => {
        const said = wordsOf(stop);
        if (!words.trim()) return stop.includes(name);
        return said.includes(words) || (said.trim().length > 7 && words.includes(said));
      },
    };
  });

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
    ? HAND_MADE[known].map(([placeId, placeName, type, match, coords, extra]) => ({ id: placeId, name: placeName, type, coords, ...(extra === 'shared' ? { shared: true } : extra ? { shape: extra } : {}), matches: (stop) => match.test(stop) }))
    : (famousCity(name)?.places ?? []).map(([placeName, shape, type, lat, lng, also]) => {
      const names = [placeName, ...(also?.split('|') ?? [])].map((text) => ({ words: wordsOf(text), text }));
      return {
        id: plainText(placeName).replace(/ /g, '-'),
        name: placeName,
        type,
        shape,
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
  return names.length ? names.slice(0, 6) : [mainCity(country) ?? countryName(country)];
};
