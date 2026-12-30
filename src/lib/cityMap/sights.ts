import { EXTENT, metresBetween, placeOn, type MapFrame, type MapSight, type SightKind } from './format';

/**
 * What there is to see in a city: the places around its middle that people all
 * over the world write about, the best known first, each with what it is. From
 * Wikidata, which is free to use and knows every country.
 */

interface Found {
  name: string;
  about?: string;
  /** Its article, when that is called something else. */
  title?: string;
  at: [lat: number, lng: number];
  /** In how many languages it is written about. */
  fame: number;
  types: string;
}
export type FoundSight = Omit<Found, 'types'> & { kind: SightKind };

/** The kind of place, the first that fits, and how much less than its fame it is worth a visit: people cross the world for a castle, not for a stadium. */
const KINDS: [SightKind, RegExp, number][] = [
  ['aquarium', /\baquarium/, 1], ['zoo', /\bzoo\b|zoological|safari park/, 0.9], ['themePark', /amusement park|theme park/, 1], ['wheel', /ferris wheel/, 1.1],
  ['museum', /museum|art gallery|kunsthalle/, 0.95], ['pagoda', /\bpagoda|stupa|chedi/, 1.1],
  ['castle', /castle\b|hirayamajiro|hirajiro|yamajiro|château|alcázar/, 1.15], ['fort', /\bfort\b|fortress|citadel|kremlin|bastion|city walls?|defensive wall|fortification|kasbah/, 1],
  ['gate', /city gate|town gate|gatehouse|gate tower|\bgate\b/, 0.95], ['arch', /triumphal arch|memorial arch/, 1.1], ['palace', /palace|royal residence|imperial residence/, 1.1],
  ['mosque', /mosque|\bmasjid|türbe/, 1], ['synagogue', /synagogue/, 0.85], ['shrine', /shinto shrine|jinja\b|jingū|taisha/, 1], ['hindu', /hindu temple|jain temple|mandir/, 1],
  ['temple', /buddhist|taoist temple|confucian|\btemple\b|\bwat\b|gurdwara|gompa|chinese temple/, 1], ['cathedral', /cathedral|basilica|minster/, 1.05], ['church', /church|chapel|abbey|monastery|priory|\bconvent\b/, 0.85],
  ['opera', /opera house/, 1], ['clockTower', /clock tower|bell tower|campanile/, 1], ['tower', /observation tower|television tower|radio tower|transmission tower|lookout tower|medieval tower|\btower\b/, 1],
  ['bridge', /\bbridge\b/, 0.85], ['lighthouse', /lighthouse/, 1], ['windmill', /windmill/, 1], ['fountain', /fountain/, 1], ['mausoleum', /mausoleum|\btomb\b/, 0.95],
  ['ruins', /archaeological site|\bruins\b|amphitheat|roman theat|roman baths|ancient city|hippodrome/, 0.95], ['observatory', /observatory|planetarium/, 0.9],
  ['monument', /monument|memorial|statue|obelisk|column|sculpture|cenotaph|bust\b/, 0.85],
  ['botanic', /botanical garden|botanic garden|arboretum|greenhouse/, 1], ['garden', /strolling garden|daimyō garden|chinese garden|japanese garden|\bgarden/, 0.95], ['park', /\bpark\b|promenade garden/, 0.85],
  ['square', /\bsquare\b|\bplaza\b|piazza/, 0.9], ['market', /\bmarket|bazaar|souq|souk/, 1.15], ['mall', /shopping (mall|cent)|department store|arcade/, 0.6],
  ['library', /library/, 0.55], ['townHall', /city hall|town hall|parliament|legislative building|guildhall|courthouse|government building/, 0.65],
  ['theatre', /theat|concert hall|music venue|performing arts/, 0.6], ['stadium', /stadium|arena|ballpark|velodrome|racecourse/, 0.42],
  ['waterfall', /waterfall/, 1.2], ['cave', /\bcave|grotto/, 1.1], ['beach', /\bbeach\b/, 1.1], ['hill', /\bhill\b|mountain|volcano|\bpeak\b/, 0.7], ['lake', /\blake\b|\bpond\b|lagoon/, 0.6],
  ['skyscraper', /skyscraper|high-rise/, 0.55], ['quarter', /chinatown|hanamachi|entertainment district|red-light|old town|historic(al)? (district|quarter)|shopping district|gay village|little italy/, 0.7],
  ['street', /shopping street|pedestrian (zone|street)|\bstreet\b|avenue|boulevard|promenade|boardwalk|stairway|canal\b/, 0.6],
  ['station', /railway terminal|central station|terminal station|union station|railway station building/, 0.4], ['mansion', /\bvilla\b|mansion|historic house|manor|country house|hôtel particulier/, 0.7], ['hotel', /\bhotel\b/, 0.4],
  ['sight', /tourist attraction|world heritage|landmark|cultural property|pier\b|harbou?r|cable car|funicular|gondola lift/, 0.8],
];
/** What is no longer there, or was never a place to go to. */
const GONE = /\b(former|demolished|destroyed|defunct|proposed|abandoned|lost|planned|fictional|never built|razed|extinct)\b|concentration camp|extermination|massacre|\bprison\b|penitentiary|crematori|hijack|\bflight \d|condominium|collective name|\bschool\b/i;
/** Named after an area, a stop, a race or something that happened, even where its types say otherwise. */
const NO_SPOT = /\b(subdistrict|sub-district|commandery|street circuit|sports cent(er|re)|destroyer|frigate|submarine|metro|subway|pillar of shame|(hotel|tower|building) fire|incident|disaster|collapse|bombing|explosion|shooting|the kitahama)\b/i;
const NO_PLACE = /\b(event|battle|festival|treaty|company|business|stock exchange|enterprise|organi[sz]ation|agency|championship|edition|school|university|college|academy|broadcaster|newspaper|publisher|record label|diocese|parish|commune|municipality|city|town|country|district council|constituency|hospital|embassy|ministry|orchestra|football club|club|team|route|line|network|metro station|subway station|human settlement|ward|borough|arrondissement|prefecture|province)\b/;
/** That many of one kind at most, so that a city is not all churches. */
const MOST: Partial<Record<SightKind, number>> = { museum: 5, church: 3, cathedral: 3, temple: 5, shrine: 3, park: 3, bridge: 2, skyscraper: 3, stadium: 1, station: 1, theatre: 2, monument: 3, square: 2, hotel: 1, mall: 1, library: 1, townHall: 2, lake: 1, hill: 2, street: 2, quarter: 2, mansion: 2, sight: 2, mosque: 4 };

const kindOf = ({ types, about = '', name }: Found): [SightKind, number] | null => {
  if (GONE.test(about) || GONE.test(types) || /^Historic |Monuments of|World Heritage/i.test(name) || NO_SPOT.test(name)) return null;
  const kinds = types.split('; ');
  const said = kinds.filter((type) => !NO_PLACE.test(type) || /museum|temple|church/.test(type)).join('; ').toLowerCase();
  const found = KINDS.find(([, words]) => words.test(said));
  // Its own types come first; what is only told in words has to be a place by its types too.
  const [kind, , worth] = found ?? (NO_PLACE.test(types) && !/building|structure|attraction/.test(types) ? undefined : KINDS.find(([, words]) => words.test(`${about} ${name}`.toLowerCase()))) ?? [];
  if (!kind || worth === undefined) return null;
  // Named after what it was built like, but gone to for something else.
  if (kind === 'temple' && /\bchurch\b/i.test(name)) return ['church', 0.85];
  if (kind === 'church' && /buddhis|tibetan|gelug|\bhermitage\b.*lhasa/i.test(`${about} ${types}`)) return ['temple', 1];
  if (/\bstation$/i.test(name) && kind !== 'museum') return kind === 'station' || /terminus|terminal|central station/i.test(`${about} ${types}`) ? ['station', 0.4] : null;
  if (kind === 'museum' && /\bhill$/i.test(name)) return ['ruins', 0.95];
  if (kind === 'museum' && /^castel(lo)?\b|\bcastle\b/i.test(name)) return ['castle', 1.1];
  // An office block that calls itself a plaza.
  if (kind === 'square' && /\bplaza\b/i.test(name) && /building|architectural structure/i.test(`${about} ${types}`) && !/\bsquare\b|open space|\bpark\b/i.test(`${about} ${types}`)) return ['skyscraper', 0.4];
  if (/^(tower|square)$/.test(kind) && /residential|apartment|condominium|\boffice\b|commercial building/i.test(`${about} ${types}`) && !/mixed-use/i.test(about)) return /residential|apartment|condominium/i.test(`${about} ${types}`) ? null : ['skyscraper', 0.55];
  if (kind === 'temple' && /latter.day/i.test(`${about} ${types}`)) return ['church', worth * 0.4];
  if (kind === 'palace' && /\bgardens?\b|gyoen/i.test(name)) return ['garden', 0.95];
  if (/^(clockTower|tower|square|monument|skyscraper|sight)$/.test(kind) && /skyscraper|high-rise|office building/.test(types)) return /residential|apartment|condominium/i.test(`${about} ${types}`) ? null : ['skyscraper', 0.55];
  // Mostly known for something else that is only run from there.
  const isMixed = kinds.some((type) => NO_PLACE.test(type));
  return [kind, worth * (isMixed ? 0.7 : 1)];
};

const query = ([lat, lng]: [number, number], km: number, least: number) => `SELECT ?i ?n ?c ?name ?about ?art (GROUP_CONCAT(DISTINCT ?tl;separator="; ") AS ?types) WITH {
SELECT ?i ?n ?c WHERE {
SERVICE wikibase:around { ?i wdt:P625 ?c. bd:serviceParam wikibase:center "Point(${lng.toFixed(3)} ${lat.toFixed(3)})"^^geo:wktLiteral; wikibase:radius "${km.toFixed(1)}". }
hint:Prior hint:runFirst true.
?i wikibase:sitelinks ?n. FILTER(?n>=${least}) } ORDER BY DESC(?n) LIMIT 600 } AS %near WHERE { INCLUDE %near.
?i rdfs:label ?name. FILTER(lang(?name)="en")
?i wdt:P31 ?t. ?t rdfs:label ?tl. FILTER(lang(?tl)="en")
FILTER NOT EXISTS { ?i wdt:P576 ?gone }
OPTIONAL { ?i schema:description ?about. FILTER(lang(?about)="en") }
OPTIONAL { ?art schema:about ?i; schema:isPartOf <https://en.wikipedia.org/>. } } GROUP BY ?i ?n ?c ?name ?about ?art`;
/** Where to ask for the sights in a square of the map: all of them in a small place, the ones known in a few languages in a well-known city. */
export const sightsAddress = ({ lat, lng, half }: MapFrame, least = 1) => address([lat, lng], Math.min(40, (half / 1000) * 1.3), least);
const address = (at: [number, number], km: number, least: number) => `https://query.wikidata.org/sparql?format=json&query=${encodeURIComponent(query(at, km, least))}`;

type Cell = { value: string } | undefined;
/** The places in an answer, as they come. */
export const readSights = (answer: unknown): FoundSight[] => {
  const rows = (answer as { results?: { bindings?: Record<string, Cell>[] } }).results?.bindings ?? [];
  const best = new Map<string, FoundSight & { worth: number }>();
  for (const row of rows) {
    const [, lng, lat] = /Point\(([-\d.]+) ([-\d.]+)\)/.exec(row.c?.value ?? '') ?? [];
    const name = row.name?.value.replace(/ \(.*\)$/, '').replace(/,[^,]+$/, '').trim() ?? '';
    if (!lat || !lng || !name || name.length > 46) continue;
    const place: Found = { name, about: row.about?.value, at: [Number(lat), Number(lng)], fame: Number(row.n?.value ?? 0), types: row.types?.value ?? '' };
    const [kind, worth] = kindOf(place) ?? [];
    if (!kind || !worth) continue;
    const title = row.art ? decodeURIComponent(row.art.value.split('/wiki/')[1] ?? '').replace(/_/g, ' ') : undefined;
    const id = row.i?.value ?? name;
    if (!best.has(id)) best.set(id, { name, about: place.about, at: place.at, fame: place.fame, kind, ...(title && title !== name ? { title } : {}), worth: (place.fame + 3) * worth });
  }
  return [...best.values()].sort((a, b) => b.worth - a.worth).map(({ name, about, title, at, fame, kind }) => ({ name, about, title, at, fame, kind }));
};

const plain = (text: string) => text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
/**
 * The sights to stand in a city's square: the best known, a few of each kind,
 * with room between them. `listed` are the ones the app knows by itself: they
 * come first and only take over what is said about them.
 */
export const chooseSights = (found: FoundSight[], frame: MapFrame, listed: { name: string; coords?: [number, number]; matches: (name: string) => boolean }[] = [], most = 24): MapSight[] => {
  const place = placeOn(frame);
  const edge = EXTENT * 0.02;
  const room = Math.max(260, (frame.half * 2) / 32);
  const chosen: MapSight[] = [];
  const taken: { at: [number, number]; name: string }[] = [];
  const same = new Set<FoundSight>();
  for (const { name, coords, matches } of listed) {
    if (!coords) continue;
    const near = found.filter((sight) => !same.has(sight) && metresBetween(sight.at, coords) < 2600 && (matches(sight.name) || plain(sight.name) === plain(name)));
    const best = near.sort((a, b) => metresBetween(a.at, coords) / 300 - Math.log(a.fame + 1) - (metresBetween(b.at, coords) / 300 - Math.log(b.fame + 1)))[0];
    taken.push({ at: coords, name });
    if (!best) continue;
    same.add(best);
    const [x, y] = place(coords);
    chosen.push({ kind: best.kind, name, x: Math.round(x), y: Math.round(y), about: best.about, title: best.title ?? best.name, fame: best.fame, isListed: true });
  }
  const counts = new Map<SightKind, number>();
  for (const sight of found) {
    if (taken.length >= most) break;
    if (same.has(sight) || listed.some(({ matches }) => matches(sight.name))) continue;
    const [x, y] = place(sight.at);
    if (x < edge || y < edge || x > EXTENT - edge || y > EXTENT - edge) continue;
    const count = counts.get(sight.kind) ?? 0;
    if (count >= (MOST[sight.kind] ?? 3)) continue;
    const words = plain(sight.name);
    if (taken.some((other) => metresBetween(other.at, sight.at) < room || plain(other.name) === words)) continue;
    counts.set(sight.kind, count + 1);
    taken.push({ at: sight.at, name: sight.name });
    chosen.push({ kind: sight.kind, name: sight.name, x: Math.round(x), y: Math.round(y), about: sight.about, title: sight.title, fame: sight.fame });
  }
  return chosen;
};

/** Adds what only the map itself names, where there is room left. */
export const fillSights = (chosen: MapSight[], named: MapSight[], frame: MapFrame, most = 16): MapSight[] => {
  const room = (Math.max(260, (frame.half * 2) / 32) / (frame.half * 2)) * EXTENT;
  const all = [...chosen];
  for (const sight of named) {
    if (all.length >= most) break;
    if (all.some((other) => Math.hypot(other.x - sight.x, other.y - sight.y) < room || plain(other.name) === plain(sight.name))) continue;
    all.push(sight);
  }
  return all;
};
