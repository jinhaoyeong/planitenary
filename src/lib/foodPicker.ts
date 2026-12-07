/**
 * Finds dishes for the food picker. Chongqing and Chengdu keep their live
 * Baidu Baike lookups; anywhere with a destination pack spins its dish lists;
 * any other country searches Wikipedia for dishes from there. Photos and
 * short descriptions come from Wikipedia.
 */
import { countryName } from './countries';
import { packFor } from './destinationPacks';

export type FoodPickerMode = 'local' | 'must_try';

export interface FoodCandidate {
  dish: string;
  /** The Wikipedia article for a photo and summary, when they are not known yet. */
  wikiTitle?: string;
  imageUrl?: string;
  /** A one-line description. */
  vibe: string;
  /** A short paragraph about the dish. */
  extract?: string;
  source: string;
}

export const FOOD_PICKER_MODE_OPTIONS: { id: FoodPickerMode; label: string; description: string }[] = [
  { id: 'local', label: 'Local Street Picks', description: 'Authentic neighborhood favorites' },
  { id: 'must_try', label: 'City Signature Classics', description: 'Iconic dishes every first-timer should try' },
];

type BaiduBaikeCardResponse = {
  errno?: number;
  title?: string;
  desc?: string;
  abstract?: string;
  image?: string;
};

const CITY_CHINESE_NAMES: Record<string, string> = {
  chongqing: '重庆',
  chengdu: '成都',
};

const BAIDU_BAIKE_QUERY_BANK: Record<string, Record<FoodPickerMode, string[]>> = {
  chongqing: {
    local: [
      '酸辣粉', '豆花饭', '鸡杂', '江湖菜', '冰粉', '抄手', '豌杂面', '烤脑花', '梯坎面', '糍粑块', '山城汤圆', '豆花面', '蹄花汤', '烧白',
      '凉糕', '麻花', '熨斗糕', '老肉片', '苕皮', '串串香', '冷锅串串', '现炸酥肉', '烤面筋', '锅巴土豆', '三角粑', '冲冲糕', '陈麻花', '怪味胡豆', '灯影牛肉', '干锅兔'
    ],
    must_try: [
      '火锅', '小面', '辣子鸡', '酸辣粉', '毛血旺', '抄手', '万州烤鱼', '泉水鸡', '重庆凉粉', '口水鸡',
      '烤鱼', '水煮鱼', '黔江鸡杂', '陈麻婆豆腐', '回锅肉', '干煸肠头', '邮亭鲫鱼', '泡椒肥肠', '璧山兔', '尖椒鸡', '梁山鸡', '南山泉水鸡', '磁器口麻花', '过桥排骨', '歌乐山辣子鸡'
    ],
  },
  chengdu: {
    local: [
      '锅盔', '甜水面', '蛋烘糕', '叶儿粑', '钵钵鸡', '冒菜', '凉面', '三大炮', '军屯锅盔', '兔头', '肥肠粉', '糖油果子', '豆汤饭', '串串香',
      '冰粉', '烤苕皮', '伤心凉粉', '鸡丝凉面', '牛肉焦饼', '三合泥', '玻璃烧麦', '珍珠圆子', '赖汤圆', '韩包子', '红油抄手', '蒸蒸糕', '白面锅盔', '老妈兔头', '双流老妈兔头', '冷锅鱼'
    ],
    must_try: [
      '麻婆豆腐', '担担面', '钟水饺', '龙抄手', '钵钵鸡', '甜水面', '夫妻肺片', '回锅肉', '串串香', '赖汤圆',
      '水煮肉片', '宫保鸡丁', '鱼香肉丝', '青城山椒麻鸡', '粉蒸肉', '蒜泥白肉', '老妈蹄花', '张飞牛肉', '简阳羊肉汤', '冷吃兔', '红糖糍粑', '樟茶鸭', '跷脚牛肉', '冷锅串串', '李庄羊肉汤'
    ],
  },
};

const fetchBaiduBaikeCard = (keyword: string) => {
  return new Promise<BaiduBaikeCardResponse | null>((resolve) => {
    if (typeof window === 'undefined' || typeof document === 'undefined') {
      resolve(null);
      return;
    }

    const callbackName = `baikeCallback_${Math.random().toString(36).slice(2)}`;
    const script = document.createElement('script');
    const cleanup = () => {
      delete (window as typeof window & Record<string, unknown>)[callbackName];
      script.remove();
    };

    const timeoutId = window.setTimeout(() => {
      cleanup();
      resolve(null);
    }, 6000);

    (window as typeof window & Record<string, unknown>)[callbackName] = (payload: BaiduBaikeCardResponse) => {
      window.clearTimeout(timeoutId);
      cleanup();
      if (!payload || payload.errno) {
        resolve(null);
        return;
      }
      resolve(payload);
    };

    script.src = `https://baike.baidu.com/api/openapi/BaikeLemmaCardApi?scope=103&format=jsonp&appid=379020&bk_key=${encodeURIComponent(keyword)}&bk_length=600&callback=${callbackName}`;
    script.onerror = () => {
      window.clearTimeout(timeoutId);
      cleanup();
      resolve(null);
    };
    document.body.appendChild(script);
  });
};

export const shuffleItems = <T,>(items: T[]) => {
  const next = [...items];
  for (let index = next.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [next[index], next[swapIndex]] = [next[swapIndex], next[index]];
  }
  return next;
};

const getCityChineseLabel = (cityLabel: string) => {
  const normalized = cityLabel.trim().toLowerCase();
  const match = Object.keys(CITY_CHINESE_NAMES).find(k => normalized.includes(k) || k.includes(normalized));
  return match ? CITY_CHINESE_NAMES[match] : cityLabel;
};

const getBaiduQueryBank = (cityLabel: string, mode: FoodPickerMode) => {
  const cityKey = cityLabel.trim().toLowerCase();
  if (!cityKey) return [];
  const match = Object.keys(BAIDU_BAIKE_QUERY_BANK).find((key) => cityKey.includes(key) || key.includes(cityKey));
  return match ? BAIDU_BAIKE_QUERY_BANK[match]?.[mode] || [] : [];
};

/** Live Baidu Baike cards for Chongqing and Chengdu, topped up from the curated bank. */
async function discoverBaiduCandidates(cityLabel: string, mode: FoodPickerMode): Promise<FoodCandidate[]> {
  const cityChinese = getCityChineseLabel(cityLabel);
  const bank = getBaiduQueryBank(cityLabel, mode);
  if (bank.length === 0) return [];

  // 10 real Baidu live lookups per spin
  const baikeQueries = shuffleItems(bank).slice(0, 10);
  const baikeCards = (await Promise.all(baikeQueries.map((query) => fetchBaiduBaikeCard(`${cityChinese}${query}`))))
    .filter((card): card is BaiduBaikeCardResponse => Boolean(card?.title));

  const candidates: FoodCandidate[] = [];
  const addedTitles = new Set<string>();

  for (const card of baikeCards) {
    const dishTitle = card.title?.trim().replace(cityChinese, '') || '';
    if (!dishTitle || addedTitles.has(dishTitle)) continue;
    addedTitles.add(dishTitle);
    candidates.push({
      dish: dishTitle,
      imageUrl: card.image || undefined,
      vibe: card.desc || 'Live Baidu Baike discovery',
      extract: card.abstract,
      source: 'Live Baidu Baike',
    });
  }

  // Fill the rest with the bank so a spin never runs out
  for (const dish of bank) {
    const cleanDish = dish.replace(cityChinese, '').trim() || dish;
    if (addedTitles.has(cleanDish)) continue;
    addedTitles.add(cleanDish);
    candidates.push({
      dish: cleanDish,
      vibe: mode === 'must_try' ? 'City classic' : 'Local favorite',
      source: 'Curated discovery bank',
    });
  }

  return candidates;
}

/** "Chuan (food)" → "Chuan". */
export const dishName = (title: string) => title.replace(/\s*\([^)]*\)$/, '');

const WIKIPEDIA_TIMEOUT_MS = 6000;

async function fetchJson<T>(url: string): Promise<T | null> {
  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), WIKIPEDIA_TIMEOUT_MS);
  try {
    const response = await fetch(url, { signal: controller.signal });
    return response.ok ? ((await response.json()) as T) : null;
  } catch {
    return null;
  } finally {
    window.clearTimeout(timeoutId);
  }
}

interface WikiImage { source: string; width: number }
interface WikiSummary {
  type?: string;
  title?: string;
  description?: string;
  extract?: string;
  thumbnail?: WikiImage;
  originalimage?: WikiImage;
}

/** A photo wide enough for the card without downloading a 4000-pixel original. */
const cardImage = (page: WikiSummary) => {
  if (page.originalimage && page.originalimage.width <= 1280) return page.originalimage.source;
  return page.thumbnail?.source.replace(/\/\d+px-/, '/960px-');
};

const capitalise = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

const summaries = new Map<string, Promise<Partial<FoodCandidate> | null>>();

/** Photo, one-liner and paragraph for a dish's Wikipedia article. Failures are retried on a later spin. */
export function wikipediaDish(title: string): Promise<Partial<FoodCandidate> | null> {
  const cached = summaries.get(title);
  if (cached) return cached;
  const request = fetchJson<WikiSummary>(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title.replace(/ /g, '_'))}`)
    .then((page) => (page?.type === 'standard'
      ? {
          imageUrl: cardImage(page),
          vibe: page.description ? capitalise(page.description) : undefined,
          extract: page.extract,
        }
      : null));
  summaries.set(title, request);
  void request.then((result) => { if (!result) summaries.delete(title); });
  return request;
}

interface WikiSearchResponse {
  query?: { pages?: Record<string, { title: string; index?: number; description?: string; thumbnail?: WikiImage }> };
}

const searches = new Map<string, Promise<FoodCandidate[]>>();

/** Dishes Wikipedia says come from a country, for places without a pack. */
function searchWikipediaDishes(country: string): Promise<FoodCandidate[]> {
  const cached = searches.get(country);
  if (cached) return cached;
  const name = countryName(country);
  const search = async (query: string) => {
    const params = new URLSearchParams({
      action: 'query',
      format: 'json',
      origin: '*',
      generator: 'search',
      gsrsearch: query,
      gsrnamespace: '0',
      gsrlimit: '30',
      prop: 'pageimages|description',
      piprop: 'thumbnail',
      pithumbsize: '960',
    });
    const data = await fetchJson<WikiSearchResponse>(`https://en.wikipedia.org/w/api.php?${params}`);
    return Object.values(data?.query?.pages ?? {}).sort((a, b) => (a.index ?? 0) - (b.index ?? 0));
  };
  const request = (async () => {
    // Dishes whose food infobox names the country; a looser search if that finds too few,
    // kept to dishes described as from there ("Kenya" → "Kenyan") when any are.
    let pages = await search(`insource:"country = ${name}" hastemplate:"Infobox food"`);
    if (pages.length < 5) {
      const loose = await search(`${name} dish hastemplate:"Infobox food"`);
      const stem = name.toLowerCase().slice(0, Math.max(4, name.length - 2));
      const fromThere = loose.filter((page) => `${page.title} ${page.description ?? ''}`.toLowerCase().includes(stem));
      pages = [...pages, ...(fromThere.length >= 3 ? fromThere : loose)];
    }
    const seen = new Set<string>();
    return pages
      .filter((page) => !/cuisine/i.test(page.title) && !seen.has(page.title) && Boolean(seen.add(page.title)))
      .map((page) => ({
        dish: dishName(page.title),
        wikiTitle: page.title,
        imageUrl: page.thumbnail?.source,
        vibe: page.description ? capitalise(page.description) : `Food from ${name}`,
        source: 'Wikipedia',
      }));
  })();
  searches.set(country, request);
  void request.then((result) => { if (result.length === 0) searches.delete(country); });
  return request;
}

/** Whether the city gets live Baidu Baike lookups. */
export const hasBaiduBank = (cityLabel: string) => getBaiduQueryBank(cityLabel, 'local').length > 0;

/** Every dish the picker could land on for this city, country and style. */
export async function discoverFoodCandidates(cityLabel: string, mode: FoodPickerMode, country: string): Promise<FoodCandidate[]> {
  if (country === 'CN') {
    const baidu = await discoverBaiduCandidates(cityLabel, mode);
    if (baidu.length) return baidu;
  }
  const food = packFor(country).food;
  if (food) {
    const name = countryName(country);
    return (mode === 'must_try' ? food.classics : food.street).map((title) => ({
      dish: dishName(title),
      wikiTitle: title,
      vibe: mode === 'must_try' ? `A ${name} classic` : `Street food in ${name}`,
      source: 'Wikipedia',
    }));
  }
  return searchWikipediaDishes(country);
}

/** Fills in a photo and description from Wikipedia when the candidate has none yet. */
export async function completeFoodCandidate(candidate: FoodCandidate): Promise<FoodCandidate> {
  if (!candidate.wikiTitle || (candidate.imageUrl && candidate.extract)) return candidate;
  const details = await wikipediaDish(candidate.wikiTitle);
  if (!details) return candidate;
  return {
    ...candidate,
    imageUrl: candidate.imageUrl ?? details.imageUrl,
    vibe: details.vibe ?? candidate.vibe,
    extract: details.extract ?? candidate.extract,
  };
}
