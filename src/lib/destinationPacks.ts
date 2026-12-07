/**
 * What changes when a trip goes somewhere: how to say hello, which plugs and
 * apps to bring, who to call, what to eat and where to look things up.
 *
 * Packs cover the places people most often fly to. Anywhere else gets the
 * general pack, which never guesses a fact it does not know: no plug type,
 * no emergency number, just honest pointers.
 *
 * Plug types and voltages follow the IEC world plugs list; emergency numbers
 * are the national ones. Dish names are English Wikipedia article titles so
 * the food picker can fetch a photo and a short description for each.
 */

export interface Phrase {
  /** What it means. */
  en: string;
  /** Written the local way. */
  local: string;
  /** How to say it, for scripts a visitor cannot read. */
  say?: string;
}

export interface EmergencyNumber {
  label: string;
  number: string;
}

export interface LocalApp {
  name: string;
  /** What it is for, in a few words. */
  use: string;
}

export interface DestinationPack {
  country: string;
  /** The language the phrases are in, e.g. "Mandarin". */
  language?: string;
  /** A note on how to use the phrases, e.g. Thai polite endings. */
  phraseNote?: string;
  /** The language tag for reading phrases aloud, e.g. "zh-CN". */
  speech?: string;
  phrases: Phrase[];
  plugs?: { types: string[]; volts: number };
  emergency?: EmergencyNumber[];
  drivesOn?: 'left' | 'right';
  tipping?: string;
  apps: LocalApp[];
  /** A good place to look up a dish or restaurant, when Google is not it. */
  foodSearch?: { name: string; url: (query: string) => string };
  /** The map app locals use, when Google Maps is weak there. */
  localMap?: { name: string; url: (query: string) => string };
  food?: {
    /** Everyday street and neighbourhood food. */
    street: string[];
    /** The dishes a first visit is known for. */
    classics: string[];
  };
}

const q = encodeURIComponent;

const rednote = { name: 'RedNote', url: (query: string) => `https://www.xiaohongshu.com/search_result?keyword=${q(query)}` };
const amap = { name: 'Amap', url: (query: string) => `https://uri.amap.com/search?keyword=${q(query)}&src=field-guide&callnative=1` };
const naverMap = { name: 'Naver Map', url: (query: string) => `https://map.naver.com/p/search/${q(query)}` };
const tabelog = { name: 'Tabelog', url: (query: string) => `https://tabelog.com/en/rstLst/?sw=${q(query)}` };

const EURO_TIPPING = 'Service is usually included; rounding up or leaving 5–10% for good service is appreciated.';

const PACKS: Record<string, Omit<DestinationPack, 'country'>> = {
  CN: {
    language: 'Mandarin',
    phrases: [
      { en: 'Hello', local: '你好', say: 'nǐ hǎo' },
      { en: 'Thank you', local: '谢谢', say: 'xièxie' },
      { en: 'Excuse me', local: '不好意思', say: 'bù hǎo yìsi' },
      { en: 'How much is it?', local: '多少钱？', say: 'duōshao qián?' },
      { en: 'Where is the toilet?', local: '洗手间在哪里？', say: 'xǐshǒujiān zài nǎlǐ?' },
      { en: 'Not spicy, please', local: '不要辣', say: 'bú yào là' },
      { en: 'The bill, please', local: '买单', say: 'mǎidān' },
    ],
    plugs: { types: ['A', 'C', 'I'], volts: 220 },
    emergency: [
      { label: 'Police', number: '110' },
      { label: 'Ambulance', number: '120' },
      { label: 'Fire', number: '119' },
    ],
    drivesOn: 'right',
    tipping: 'Not expected.',
    apps: [
      { name: 'Alipay', use: 'pay almost everywhere' },
      { name: 'WeChat', use: 'pay and message' },
      { name: 'Didi', use: 'taxis and rides' },
      { name: 'Amap', use: 'maps and transit' },
      { name: 'Trip.com', use: 'trains and hotels' },
    ],
    foodSearch: rednote,
    localMap: amap,
    food: {
      street: ['Jianbing', 'Roujiamo', 'Chuan (food)', 'Stinky tofu', 'Tanghulu', 'Liangpi', 'Shengjian mantou', 'Scallion pancake', 'Baozi', 'Jiaozi'],
      classics: ['Peking duck', 'Xiaolongbao', 'Mapo tofu', 'Kung Pao chicken', 'Hot pot', 'Lanzhou beef noodle soup', 'Biangbiang noodles', 'Char siu', 'Dan dan noodles', 'Twice-cooked pork'],
    },
  },
  HK: {
    language: 'Cantonese',
    phrases: [
      { en: 'Hello', local: '你好', say: 'nei hou' },
      { en: 'Thank you (for a service)', local: '唔該', say: 'm goi' },
      { en: 'Excuse me', local: '唔好意思', say: 'm hou yi si' },
      { en: 'How much is it?', local: '幾多錢？', say: 'gei do chin?' },
      { en: 'The bill, please', local: '埋單', say: 'maai daan' },
    ],
    plugs: { types: ['G'], volts: 220 },
    emergency: [{ label: 'Police, ambulance, fire', number: '999' }],
    drivesOn: 'left',
    tipping: 'A 10% service charge is often added; nothing more is expected.',
    apps: [
      { name: 'Octopus', use: 'transit card and small payments' },
      { name: 'MTR Mobile', use: 'the metro' },
      { name: 'Uber', use: 'rides' },
      { name: 'OpenRice', use: 'restaurant reviews' },
    ],
    food: {
      street: ['Egg waffle', 'Curry fish ball', 'Cheung fun', 'Siu mai', 'Pineapple bun', 'Hong Kong-style milk tea', 'Hong Kong-style French toast', 'Wonton noodles'],
      classics: ['Dim sum', 'Char siu', 'Roast goose', 'Egg tart', 'Claypot rice', 'Siu mei', 'Wonton noodles', 'Beef chow fun'],
    },
  },
  TW: {
    language: 'Mandarin',
    phrases: [
      { en: 'Hello', local: '你好', say: 'nǐ hǎo' },
      { en: 'Thank you', local: '謝謝', say: 'xièxie' },
      { en: 'Excuse me', local: '不好意思', say: 'bù hǎo yìsi' },
      { en: 'How much is it?', local: '多少錢？', say: 'duōshao qián?' },
      { en: 'Where is the toilet?', local: '洗手間在哪裡？', say: 'xǐshǒujiān zài nǎlǐ?' },
      { en: 'The bill, please', local: '結帳', say: 'jiézhàng' },
    ],
    plugs: { types: ['A', 'B'], volts: 110 },
    emergency: [
      { label: 'Police', number: '110' },
      { label: 'Ambulance, fire', number: '119' },
    ],
    drivesOn: 'right',
    tipping: 'Not expected; some restaurants add a 10% service charge.',
    apps: [
      { name: 'EasyCard', use: 'transit card' },
      { name: 'Uber', use: 'rides' },
      { name: 'LINE', use: 'messaging' },
      { name: 'Google Maps', use: 'maps and transit' },
    ],
    food: {
      street: ['Stinky tofu', 'Oyster omelette', 'Gua bao', 'Taiwanese fried chicken', 'Scallion pancake', 'Bubble tea', 'Shaved ice', 'Taiwanese sausage'],
      classics: ['Taiwanese beef noodle soup', 'Minced pork rice', 'Xiaolongbao', 'Pineapple cake', 'Bubble tea', 'Three-cup chicken', 'Oyster vermicelli', 'Gua bao'],
    },
  },
  JP: {
    language: 'Japanese',
    phrases: [
      { en: 'Hello', local: 'こんにちは', say: 'konnichiwa' },
      { en: 'Thank you', local: 'ありがとうございます', say: 'arigatō gozaimasu' },
      { en: 'Excuse me', local: 'すみません', say: 'sumimasen' },
      { en: 'How much is it?', local: 'いくらですか？', say: 'ikura desu ka?' },
      { en: 'Where is the toilet?', local: 'トイレはどこですか？', say: 'toire wa doko desu ka?' },
      { en: 'The bill, please', local: 'お会計お願いします', say: 'okaikei onegaishimasu' },
    ],
    plugs: { types: ['A', 'B'], volts: 100 },
    emergency: [
      { label: 'Police', number: '110' },
      { label: 'Ambulance, fire', number: '119' },
    ],
    drivesOn: 'left',
    tipping: 'Not done, and can cause confusion.',
    apps: [
      { name: 'Suica or PASMO', use: 'transit card, also in Apple Wallet' },
      { name: 'GO', use: 'taxis' },
      { name: 'Google Maps', use: 'maps and train routes' },
      { name: 'Tabelog', use: 'restaurant ratings' },
    ],
    foodSearch: tabelog,
    food: {
      street: ['Takoyaki', 'Taiyaki', 'Yakitori', 'Onigiri', 'Karaage', 'Dango', 'Imagawayaki', 'Melonpan', 'Kushikatsu', 'Okonomiyaki'],
      classics: ['Sushi', 'Ramen', 'Tempura', 'Tonkatsu', 'Udon', 'Soba', 'Gyūdon', 'Okonomiyaki', 'Unagi', 'Kaiseki'],
    },
  },
  KR: {
    language: 'Korean',
    phrases: [
      { en: 'Hello', local: '안녕하세요', say: 'annyeonghaseyo' },
      { en: 'Thank you', local: '감사합니다', say: 'gamsahamnida' },
      { en: 'Excuse me (to call staff)', local: '저기요', say: 'jeogiyo' },
      { en: 'How much is it?', local: '얼마예요?', say: 'eolmayeyo?' },
      { en: 'Where is the toilet?', local: '화장실이 어디예요?', say: 'hwajangsiri eodiyeyo?' },
      { en: 'The bill, please', local: '계산해 주세요', say: 'gyesanhae juseyo' },
    ],
    plugs: { types: ['C', 'F'], volts: 220 },
    emergency: [
      { label: 'Police', number: '112' },
      { label: 'Ambulance, fire', number: '119' },
      { label: 'Travel hotline', number: '1330' },
    ],
    drivesOn: 'right',
    tipping: 'Not expected.',
    apps: [
      { name: 'Naver Map or KakaoMap', use: 'directions (Google Maps is limited)' },
      { name: 'Kakao T', use: 'taxis' },
      { name: 'Papago', use: 'translation' },
      { name: 'T-money', use: 'transit card' },
    ],
    foodSearch: { name: 'Naver', url: (query) => `https://search.naver.com/search.naver?query=${q(query)}` },
    localMap: naverMap,
    food: {
      street: ['Tteokbokki', 'Hotteok', 'Gimbap', 'Eomuk', 'Bungeo-ppang', 'Gyeran-ppang', 'Sundae (Korean food)', 'Korean fried chicken'],
      classics: ['Bibimbap', 'Bulgogi', 'Samgyeop-sal', 'Kimchi-jjigae', 'Japchae', 'Naengmyeon', 'Samgye-tang', 'Jajangmyeon', 'Galbi', 'Sundubu-jjigae'],
    },
  },
  TH: {
    language: 'Thai',
    phraseNote: 'End with “khrap” if you are a man or “kha” if you are a woman to sound polite.',
    phrases: [
      { en: 'Hello', local: 'สวัสดี', say: 'sawatdee' },
      { en: 'Thank you', local: 'ขอบคุณ', say: 'khop khun' },
      { en: 'Sorry / excuse me', local: 'ขอโทษ', say: 'kho thot' },
      { en: 'How much is it?', local: 'เท่าไหร่', say: 'thao rai?' },
      { en: 'Where is the toilet?', local: 'ห้องน้ำอยู่ที่ไหน', say: 'hong nam yu thi nai?' },
      { en: 'Not spicy, please', local: 'ไม่เผ็ด', say: 'mai phet' },
      { en: 'The bill, please', local: 'เช็คบิล', say: 'chek bin' },
    ],
    plugs: { types: ['A', 'B', 'C', 'O'], volts: 230 },
    emergency: [
      { label: 'Tourist police', number: '1155' },
      { label: 'Police', number: '191' },
      { label: 'Ambulance', number: '1669' },
      { label: 'Fire', number: '199' },
    ],
    drivesOn: 'left',
    tipping: 'Not expected; rounding up or a small tip is appreciated.',
    apps: [
      { name: 'Grab', use: 'rides and food' },
      { name: 'Bolt', use: 'rides' },
      { name: 'LINE MAN', use: 'food delivery' },
      { name: 'Google Maps', use: 'maps' },
    ],
    food: {
      street: ['Mu ping', 'Som tam', 'Pad thai', 'Khao man kai', 'Boat noodles', 'Mango sticky rice', 'Khanom krok', 'Phat kaphrao'],
      classics: ['Tom yum', 'Green curry', 'Massaman curry', 'Pad thai', 'Khao soi', 'Tom kha kai', 'Som tam', 'Mango sticky rice'],
    },
  },
  VN: {
    language: 'Vietnamese',
    phrases: [
      { en: 'Hello', local: 'Xin chào' },
      { en: 'Thank you', local: 'Cảm ơn' },
      { en: 'Sorry / excuse me', local: 'Xin lỗi' },
      { en: 'How much is it?', local: 'Bao nhiêu tiền?' },
      { en: 'Where is the toilet?', local: 'Nhà vệ sinh ở đâu?' },
      { en: 'The bill, please', local: 'Tính tiền' },
    ],
    plugs: { types: ['A', 'C', 'F'], volts: 220 },
    emergency: [
      { label: 'Police', number: '113' },
      { label: 'Fire', number: '114' },
      { label: 'Ambulance', number: '115' },
    ],
    drivesOn: 'right',
    tipping: 'Not expected, but appreciated.',
    apps: [
      { name: 'Grab', use: 'rides and food' },
      { name: 'Be', use: 'rides' },
      { name: 'Google Maps', use: 'maps' },
    ],
    food: {
      street: ['Bánh mì', 'Bún chả', 'Gỏi cuốn', 'Bánh xèo', 'Cơm tấm', 'Bánh cuốn', 'Vietnamese iced coffee', 'Bún riêu'],
      classics: ['Pho', 'Bún bò Huế', 'Cao lầu', 'Mì Quảng', 'Bánh mì', 'Bún chả', 'Cơm tấm', 'Bánh xèo'],
    },
  },
  SG: {
    language: 'English',
    phrases: [],
    plugs: { types: ['G'], volts: 230 },
    emergency: [
      { label: 'Police', number: '999' },
      { label: 'Ambulance, fire', number: '995' },
    ],
    drivesOn: 'left',
    tipping: 'Not expected; a 10% service charge is usually added.',
    apps: [
      { name: 'Grab', use: 'rides and food' },
      { name: 'Gojek', use: 'rides' },
      { name: 'Google Maps', use: 'maps and transit' },
    ],
    food: {
      street: ['Char kway teow', 'Satay', 'Hokkien mee', 'Roti prata', 'Chai tow kway', 'Kaya toast', 'Nasi lemak', 'Laksa'],
      classics: ['Hainanese chicken rice', 'Chilli crab', 'Laksa', 'Bak kut teh', 'Fish head curry', 'Char kway teow', 'Satay', 'Kaya toast'],
    },
  },
  MY: {
    language: 'Malay',
    phrases: [
      { en: 'Hello', local: 'Hai' },
      { en: 'Thank you', local: 'Terima kasih' },
      { en: 'Excuse me', local: 'Tumpang tanya' },
      { en: 'How much is it?', local: 'Berapa harga?' },
      { en: 'Where is the toilet?', local: 'Tandas di mana?' },
      { en: 'The bill, please', local: 'Minta bil' },
    ],
    plugs: { types: ['G'], volts: 240 },
    emergency: [{ label: 'Police, ambulance, fire', number: '999' }],
    drivesOn: 'left',
    tipping: 'Not expected; a 10% service charge is often added.',
    apps: [
      { name: 'Grab', use: 'rides and food' },
      { name: "Touch 'n Go eWallet", use: 'payments and tolls' },
      { name: 'Waze', use: 'driving' },
    ],
    food: {
      street: ['Roti canai', 'Char kway teow', 'Satay', 'Apam balik', 'Cendol', 'Curry mee', 'Teh tarik', 'Nasi lemak'],
      classics: ['Nasi lemak', 'Laksa', 'Nasi kandar', 'Rendang', 'Bak kut teh', 'Nasi kerabu', 'Hokkien mee', 'Roti canai'],
    },
  },
  ID: {
    language: 'Indonesian',
    phrases: [
      { en: 'Hello', local: 'Halo' },
      { en: 'Thank you', local: 'Terima kasih' },
      { en: 'Excuse me', local: 'Permisi' },
      { en: 'How much is it?', local: 'Berapa harganya?' },
      { en: 'Where is the toilet?', local: 'Di mana toilet?' },
      { en: 'The bill, please', local: 'Minta bonnya' },
    ],
    plugs: { types: ['C', 'F'], volts: 230 },
    emergency: [
      { label: 'Emergency', number: '112' },
      { label: 'Police', number: '110' },
      { label: 'Ambulance', number: '118' },
      { label: 'Fire', number: '113' },
    ],
    drivesOn: 'left',
    tipping: 'Not expected; small tips are appreciated.',
    apps: [
      { name: 'Gojek', use: 'rides and food' },
      { name: 'Grab', use: 'rides and food' },
      { name: 'Google Maps', use: 'maps' },
    ],
    food: {
      street: ['Bakso', 'Martabak', 'Satay', 'Gado-gado', 'Siomay', 'Pempek', 'Mie goreng', 'Ayam penyet'],
      classics: ['Nasi goreng', 'Rendang', 'Satay', 'Soto (food)', 'Nasi padang', 'Babi guling', 'Gado-gado', 'Rawon'],
    },
  },
  PH: {
    language: 'Filipino',
    phrases: [
      { en: 'Hello', local: 'Kumusta' },
      { en: 'Thank you', local: 'Salamat po' },
      { en: 'How much is it?', local: 'Magkano po?' },
      { en: 'Where is the toilet?', local: 'Saan po ang CR?' },
    ],
    plugs: { types: ['A', 'B', 'C'], volts: 220 },
    emergency: [{ label: 'Police, ambulance, fire', number: '911' }],
    drivesOn: 'right',
    tipping: 'A service charge is often included; small tips are appreciated.',
    apps: [
      { name: 'Grab', use: 'rides and food' },
      { name: 'Google Maps', use: 'maps' },
    ],
    food: {
      street: ['Isaw', 'Turon (food)', 'Lumpia', 'Fish ball', 'Kwek-kwek', 'Halo-halo', 'Taho', 'Silog'],
      classics: ['Adobo', 'Sinigang', 'Lechon', 'Sisig', 'Kare-kare', 'Pancit', 'Halo-halo', 'Bicol Express'],
    },
  },
  KH: {
    language: 'Khmer',
    phrases: [
      { en: 'Hello', local: 'ជំរាបសួរ', say: 'chom reap suor' },
      { en: 'Thank you', local: 'អរគុណ', say: 'arkun' },
      { en: 'How much is it?', local: 'ថ្លៃប៉ុន្មាន?', say: 'thlai ponman?' },
    ],
    plugs: { types: ['A', 'C', 'G'], volts: 230 },
    emergency: [
      { label: 'Police', number: '117' },
      { label: 'Fire', number: '118' },
      { label: 'Ambulance', number: '119' },
    ],
    drivesOn: 'right',
    tipping: 'Not expected, but appreciated.',
    apps: [
      { name: 'Grab', use: 'rides' },
      { name: 'PassApp', use: 'tuk-tuks and rides' },
      { name: 'Google Maps', use: 'maps' },
    ],
    food: {
      street: ['Num banh chok', 'Kuy teav', 'Bai sach chrouk', 'Num pang', 'Lort cha'],
      classics: ['Fish amok', 'Lok lak', 'Num banh chok', 'Kuy teav', 'Samlar kako', 'Bai sach chrouk'],
    },
  },
  IN: {
    language: 'Hindi',
    phrases: [
      { en: 'Hello', local: 'नमस्ते', say: 'namaste' },
      { en: 'Thank you', local: 'धन्यवाद', say: 'dhanyavaad' },
      { en: 'How much is it?', local: 'कितने का है?', say: 'kitne ka hai?' },
      { en: 'Where is the toilet?', local: 'टॉयलेट कहाँ है?', say: 'toilet kahan hai?' },
      { en: 'The bill, please', local: 'बिल दीजिए', say: 'bill dijiye' },
    ],
    plugs: { types: ['C', 'D', 'M'], volts: 230 },
    emergency: [
      { label: 'Emergency', number: '112' },
      { label: 'Ambulance', number: '108' },
    ],
    drivesOn: 'left',
    tipping: 'Around 10% in restaurants if no service charge is added.',
    apps: [
      { name: 'Uber', use: 'rides' },
      { name: 'Ola', use: 'rides' },
      { name: 'Zomato', use: 'restaurants and delivery' },
      { name: 'Google Maps', use: 'maps' },
    ],
    food: {
      street: ['Pani puri', 'Vada pav', 'Pav bhaji', 'Samosa', 'Chole bhature', 'Bhelpuri', 'Kathi roll', 'Lassi'],
      classics: ['Biryani', 'Butter chicken', 'Masala dosa', 'Rogan josh', 'Tandoori chicken', 'Dal makhani', 'Idli', 'Palak paneer'],
    },
  },
  AU: {
    language: 'English',
    phrases: [],
    plugs: { types: ['I'], volts: 230 },
    emergency: [{ label: 'Police, ambulance, fire', number: '000' }],
    drivesOn: 'left',
    tipping: 'Not expected; 10% for great service is a kind extra.',
    apps: [
      { name: 'Uber', use: 'rides' },
      { name: 'DiDi', use: 'rides' },
      { name: 'Google Maps', use: 'maps and transit' },
    ],
    food: {
      street: ['Meat pie', 'Sausage sizzle', 'Fish and chips', 'Sausage roll', 'Flat white', 'Vegemite'],
      classics: ['Meat pie', 'Pavlova', 'Lamington', 'Barramundi', 'Chicken parmigiana', 'Anzac biscuit', 'Tim Tam', 'Flat white'],
    },
  },
  NZ: {
    language: 'Māori',
    phrases: [
      { en: 'Hello', local: 'Kia ora' },
      { en: 'Thank you', local: 'Kia ora / Ngā mihi' },
    ],
    plugs: { types: ['I'], volts: 230 },
    emergency: [{ label: 'Police, ambulance, fire', number: '111' }],
    drivesOn: 'left',
    tipping: 'Not expected.',
    apps: [
      { name: 'Uber', use: 'rides' },
      { name: 'Google Maps', use: 'maps' },
    ],
    food: {
      street: ['Meat pie', 'Fish and chips', 'Hokey pokey (ice cream)', 'Whitebait fritter', 'Sausage roll'],
      classics: ['Hāngī', 'Pavlova', 'Green-lipped mussel', 'Hokey pokey (ice cream)', 'Afghan biscuit', 'Whitebait fritter'],
    },
  },
  GB: {
    language: 'English',
    phrases: [],
    plugs: { types: ['G'], volts: 230 },
    emergency: [{ label: 'Police, ambulance, fire', number: '999 or 112' }],
    drivesOn: 'left',
    tipping: '10–12.5% in restaurants if service is not already on the bill.',
    apps: [
      { name: 'Citymapper', use: 'transit' },
      { name: 'Trainline', use: 'train tickets' },
      { name: 'Uber', use: 'rides' },
    ],
    food: {
      street: ['Fish and chips', 'Cornish pasty', 'Sausage roll', 'Bacon sandwich', 'Scotch egg', 'Jacket potato'],
      classics: ['Full breakfast', 'Sunday roast', 'Fish and chips', "Shepherd's pie", 'Afternoon tea', 'Sticky toffee pudding', 'Beef Wellington', 'Chicken tikka masala'],
    },
  },
  FR: {
    language: 'French',
    phrases: [
      { en: 'Hello', local: 'Bonjour' },
      { en: 'Thank you', local: 'Merci' },
      { en: 'Excuse me', local: 'Excusez-moi' },
      { en: 'How much is it?', local: "C'est combien ?" },
      { en: 'Where is the toilet?', local: 'Où sont les toilettes ?' },
      { en: 'The bill, please', local: "L'addition, s'il vous plaît" },
    ],
    plugs: { types: ['C', 'E'], volts: 230 },
    emergency: [
      { label: 'Emergency', number: '112' },
      { label: 'Ambulance', number: '15' },
      { label: 'Police', number: '17' },
      { label: 'Fire', number: '18' },
    ],
    drivesOn: 'right',
    tipping: EURO_TIPPING,
    apps: [
      { name: 'SNCF Connect', use: 'trains' },
      { name: 'Citymapper', use: 'transit' },
      { name: 'Bolt or Uber', use: 'rides' },
    ],
    food: {
      street: ['Crêpe', 'Croissant', 'Croque monsieur', 'Baguette', 'Pain au chocolat', 'Socca', 'Jambon-beurre'],
      classics: ['Coq au vin', 'Beef bourguignon', 'Ratatouille', 'Bouillabaisse', 'Duck confit', 'Steak frites', 'Crème brûlée', 'Macaron'],
    },
  },
  DE: {
    language: 'German',
    phrases: [
      { en: 'Hello', local: 'Hallo / Guten Tag' },
      { en: 'Thank you', local: 'Danke' },
      { en: 'Excuse me', local: 'Entschuldigung' },
      { en: 'How much is it?', local: 'Wie viel kostet das?' },
      { en: 'Where is the toilet?', local: 'Wo ist die Toilette?' },
      { en: 'The bill, please', local: 'Die Rechnung, bitte' },
    ],
    plugs: { types: ['C', 'F'], volts: 230 },
    emergency: [
      { label: 'Ambulance, fire', number: '112' },
      { label: 'Police', number: '110' },
    ],
    drivesOn: 'right',
    tipping: 'Round up or add 5–10% for good service.',
    apps: [
      { name: 'DB Navigator', use: 'trains' },
      { name: 'FREENOW', use: 'taxis' },
      { name: 'Google Maps', use: 'maps and transit' },
    ],
    food: {
      street: ['Currywurst', 'Bratwurst', 'Pretzel', 'Döner kebab', 'Leberkäse', 'Fischbrötchen'],
      classics: ['Schnitzel', 'Sauerbraten', 'Schweinshaxe', 'Käsespätzle', 'Black Forest gateau', 'Rouladen', 'Maultasche', 'Currywurst'],
    },
  },
  IT: {
    language: 'Italian',
    phrases: [
      { en: 'Hello', local: 'Buongiorno / Ciao' },
      { en: 'Thank you', local: 'Grazie' },
      { en: 'Excuse me', local: 'Mi scusi' },
      { en: 'How much is it?', local: 'Quanto costa?' },
      { en: 'Where is the toilet?', local: "Dov'è il bagno?" },
      { en: 'The bill, please', local: 'Il conto, per favore' },
    ],
    plugs: { types: ['C', 'F', 'L'], volts: 230 },
    emergency: [{ label: 'Emergency', number: '112' }],
    drivesOn: 'right',
    tipping: 'A cover charge (coperto) is common; rounding up is enough.',
    apps: [
      { name: 'Trenitalia', use: 'trains' },
      { name: 'Italo', use: 'high-speed trains' },
      { name: 'FREENOW', use: 'taxis' },
    ],
    food: {
      street: ['Arancini', 'Supplì', 'Focaccia', 'Gelato', 'Panzerotti', 'Pizza al taglio', 'Cannoli'],
      classics: ['Pizza Margherita', 'Carbonara', 'Lasagne', 'Risotto', 'Cacio e pepe', 'Ossobuco', 'Tiramisu', 'Bistecca alla fiorentina'],
    },
  },
  ES: {
    language: 'Spanish',
    phrases: [
      { en: 'Hello', local: 'Hola' },
      { en: 'Thank you', local: 'Gracias' },
      { en: 'Excuse me', local: 'Perdón' },
      { en: 'How much is it?', local: '¿Cuánto cuesta?' },
      { en: 'Where is the toilet?', local: '¿Dónde está el baño?' },
      { en: 'The bill, please', local: 'La cuenta, por favor' },
    ],
    plugs: { types: ['C', 'F'], volts: 230 },
    emergency: [{ label: 'Emergency', number: '112' }],
    drivesOn: 'right',
    tipping: 'Not expected; rounding up or a few euros is appreciated.',
    apps: [
      { name: 'Renfe', use: 'trains' },
      { name: 'Cabify', use: 'rides' },
      { name: 'Uber', use: 'rides' },
    ],
    food: {
      street: ['Churros', 'Bocadillo', 'Patatas bravas', 'Croquette', 'Pincho', 'Empanada'],
      classics: ['Paella', 'Tapas', 'Spanish omelette', 'Jamón ibérico', 'Gazpacho', 'Pulpo a la gallega', 'Crema catalana', 'Churros'],
    },
  },
  CH: {
    language: 'Swiss German',
    phraseNote: 'French is spoken in the west and Italian in the south.',
    phrases: [
      { en: 'Hello', local: 'Grüezi' },
      { en: 'Thank you', local: 'Merci vielmal' },
      { en: 'Excuse me', local: 'Entschuldigung' },
      { en: 'How much is it?', local: 'Wie viel kostet das?' },
      { en: 'The bill, please', local: 'Zahlen, bitte' },
    ],
    plugs: { types: ['C', 'J'], volts: 230 },
    emergency: [
      { label: 'Emergency', number: '112' },
      { label: 'Police', number: '117' },
      { label: 'Ambulance', number: '144' },
      { label: 'Fire', number: '118' },
    ],
    drivesOn: 'right',
    tipping: 'Service is included; rounding up is a nice touch.',
    apps: [
      { name: 'SBB Mobile', use: 'trains and timetables' },
      { name: 'Google Maps', use: 'maps' },
    ],
    food: {
      street: ['Cervelat', 'Bratwurst', 'Rösti', 'Swiss chocolate', 'Birchermüesli'],
      classics: ['Cheese fondue', 'Raclette', 'Rösti', 'Zürcher Geschnetzeltes', 'Älplermagronen', 'Swiss chocolate'],
    },
  },
  NL: {
    language: 'Dutch',
    phrases: [
      { en: 'Hello', local: 'Hallo' },
      { en: 'Thank you', local: 'Dank je wel' },
      { en: 'Excuse me', local: 'Pardon' },
      { en: 'How much is it?', local: 'Hoeveel kost het?' },
      { en: 'Where is the toilet?', local: 'Waar is het toilet?' },
      { en: 'The bill, please', local: 'Mag ik de rekening?' },
    ],
    plugs: { types: ['C', 'F'], volts: 230 },
    emergency: [{ label: 'Emergency', number: '112' }],
    drivesOn: 'right',
    tipping: EURO_TIPPING,
    apps: [
      { name: 'NS', use: 'trains' },
      { name: '9292', use: 'all public transport' },
      { name: 'Uber', use: 'rides' },
    ],
    food: {
      street: ['Stroopwafel', 'Bitterballen', 'Kibbeling', 'Poffertjes', 'Soused herring', 'Frikandel'],
      classics: ['Stamppot', 'Bitterballen', 'Erwtensoep', 'Poffertjes', 'Stroopwafel', 'Dutch apple pie'],
    },
  },
  TR: {
    language: 'Turkish',
    phrases: [
      { en: 'Hello', local: 'Merhaba' },
      { en: 'Thank you', local: 'Teşekkür ederim' },
      { en: 'Excuse me', local: 'Affedersiniz' },
      { en: 'How much is it?', local: 'Ne kadar?' },
      { en: 'Where is the toilet?', local: 'Tuvalet nerede?' },
      { en: 'The bill, please', local: 'Hesap, lütfen' },
    ],
    plugs: { types: ['C', 'F'], volts: 230 },
    emergency: [{ label: 'Emergency', number: '112' }],
    drivesOn: 'right',
    tipping: 'Around 5–10% in restaurants.',
    apps: [
      { name: 'BiTaksi', use: 'taxis' },
      { name: 'Uber', use: 'taxis' },
      { name: 'Google Maps', use: 'maps' },
    ],
    food: {
      street: ['Simit', 'Döner kebab', 'Lahmacun', 'Balık ekmek', 'Kumpir', 'Midye dolma'],
      classics: ['İskender kebap', 'Baklava', 'Turkish pide', 'Menemen', 'Mantı', 'Künefe', 'Köfte', 'Turkish delight'],
    },
  },
  US: {
    language: 'English',
    phrases: [],
    plugs: { types: ['A', 'B'], volts: 120 },
    emergency: [{ label: 'Police, ambulance, fire', number: '911' }],
    drivesOn: 'right',
    tipping: '15–20% is expected in restaurants, and a few dollars for taxis and hotel staff.',
    apps: [
      { name: 'Uber', use: 'rides' },
      { name: 'Lyft', use: 'rides' },
      { name: 'Google Maps', use: 'maps and transit' },
    ],
    food: {
      street: ['Hot dog', 'New York–style pizza', 'Taco', 'Pretzel', 'Philly cheesesteak', 'Lobster roll'],
      classics: ['Hamburger', 'Pulled pork', 'Clam chowder', 'Buffalo wing', 'Macaroni and cheese', 'Fried chicken', 'Apple pie', 'Pancake'],
    },
  },
  CA: {
    language: 'English / French',
    phrases: [],
    plugs: { types: ['A', 'B'], volts: 120 },
    emergency: [{ label: 'Police, ambulance, fire', number: '911' }],
    drivesOn: 'right',
    tipping: '15–20% is expected in restaurants.',
    apps: [
      { name: 'Uber', use: 'rides' },
      { name: 'Transit', use: 'public transport' },
      { name: 'Google Maps', use: 'maps' },
    ],
    food: {
      street: ['Poutine', 'BeaverTails', 'Montreal-style bagel', 'Peameal bacon', 'Butter tart'],
      classics: ['Poutine', 'Montreal-style smoked meat', 'Butter tart', 'Nanaimo bar', 'Tourtière', 'Maple syrup'],
    },
  },
  AE: {
    language: 'Arabic',
    phraseNote: 'English is spoken almost everywhere.',
    phrases: [
      { en: 'Hello', local: 'مرحبا', say: 'marhaba' },
      { en: 'Thank you', local: 'شكرا', say: 'shukran' },
      { en: 'How much is it?', local: 'كم السعر؟', say: 'kam as-si‘r?' },
    ],
    plugs: { types: ['C', 'D', 'G'], volts: 230 },
    emergency: [
      { label: 'Police', number: '999' },
      { label: 'Ambulance', number: '998' },
      { label: 'Fire', number: '997' },
    ],
    drivesOn: 'right',
    tipping: 'A service charge is often included; about 10% if not.',
    apps: [
      { name: 'Careem', use: 'rides and food' },
      { name: 'Uber', use: 'rides' },
      { name: 'Google Maps', use: 'maps' },
    ],
    food: {
      street: ['Shawarma', 'Falafel', 'Manakish', 'Luqaimat', 'Karak chai'],
      classics: ['Kabsa', 'Hummus', 'Harees', 'Knafeh', 'Luqaimat', 'Shawarma'],
    },
  },
};

const GENERAL_APPS: LocalApp[] = [
  { name: 'Google Maps', use: 'download offline maps before you go' },
  { name: 'Google Translate', use: 'download the offline language pack' },
];

/** Language tags for the phrases, so a phone can read them aloud. */
const SPEECH: Record<string, string> = {
  CN: 'zh-CN', HK: 'zh-HK', TW: 'zh-TW', JP: 'ja-JP', KR: 'ko-KR', TH: 'th-TH', VN: 'vi-VN',
  MY: 'ms-MY', ID: 'id-ID', PH: 'fil-PH', KH: 'km-KH', IN: 'hi-IN', NZ: 'mi-NZ',
  FR: 'fr-FR', DE: 'de-DE', IT: 'it-IT', ES: 'es-ES', CH: 'de-CH', NL: 'nl-NL', TR: 'tr-TR', AE: 'ar-AE',
};

/** The pack for a country, or a general one that knows only what is safe to say. */
export function packFor(country: string): DestinationPack {
  const code = country.toUpperCase();
  const pack = PACKS[code];
  if (pack) return { country, speech: SPEECH[code], ...pack };
  return { country, phrases: [], apps: GENERAL_APPS };
}

export const hasPack = (country: string) => Boolean(PACKS[country.toUpperCase()]);

/** Every country with a full pack. */
export const PACKED_COUNTRIES = Object.keys(PACKS);

/** A web search link for a place: the destination's own map where Google is weak. */
export const googleMapsSearchUrl = (query: string) => `https://www.google.com/maps/search/?api=1&query=${q(query)}`;

export interface PlugAdvice {
  /** "fits" — your plugs work; "some" — some do; "adapter" — bring one; "unknown". */
  fit: 'fits' | 'some' | 'adapter' | 'unknown';
  /** Home is 100–127 V and away is 220–240 V, or the other way round. */
  voltageDiffers: boolean;
}

/**
 * Sockets that take a plug besides its own type: flat two-pin A plugs go in
 * B sockets, the thin two-pin C "Europlug" goes in most round-pin sockets, and
 * today's E/F hybrid plugs fit both French and German sockets.
 */
const PLUG_ALSO_FITS: Record<string, string[]> = {
  A: ['B'],
  C: ['E', 'F', 'H', 'J', 'K', 'L', 'N'],
  E: ['F'],
  F: ['E'],
};

const plugFits = (plug: string, sockets: string[]) =>
  sockets.includes(plug) || (PLUG_ALSO_FITS[plug] ?? []).some((socket) => sockets.includes(socket));

/** Whether plugs from home work at the destination. */
export function plugAdvice(home: string, away: string): PlugAdvice {
  const from = packFor(home).plugs;
  const to = packFor(away).plugs;
  if (!from || !to) return { fit: 'unknown', voltageDiffers: false };
  const fitting = from.types.filter((plug) => plugFits(plug, to.types));
  const fit = fitting.length === from.types.length ? 'fits' : fitting.length > 0 ? 'some' : 'adapter';
  const band = (volts: number) => (volts < 150 ? 'low' : 'high');
  return { fit, voltageDiffers: band(from.volts) !== band(to.volts) };
}
