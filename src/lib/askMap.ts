import type { ModelName } from '../components/city/models';
import { metresBetween } from './cityMap/format';
import { frameAround } from './cityMap/frame';
import { placesIn } from './cityPlaces';
import { isBeside, isSight, kindOnMap, type MapThing } from './mapKinds';

/** Looks names up on OpenStreetMap: one question at a time, a second apart, and never the same one twice. */

/** A building as it really stands: its outline in metres from its middle, east and south by turns, and its height. */
export interface OwnShape { ring: number[]; height: number }
/** A place on the map: where it is, and as far as the map says, what it is. */
export interface FoundPlace {
  at: [number, number];
  look?: ModelName;
  own?: OwnShape;
  /** How well known it is, 0 to 1. */
  fame?: number;
  /** A sight with exactly the name that was asked for. */
  isExact?: boolean;
}

const KEPT = 'map-answers-2';
type Answers = Record<string, FoundPlace | null>;

const read = (): Answers => {
  try { return JSON.parse(localStorage.getItem(KEPT) ?? '{}') as Answers; } catch { return {}; }
};
const keep = (question: string, answer: FoundPlace | null) => {
  try {
    localStorage.removeItem('map-answers-1');
    localStorage.setItem(KEPT, JSON.stringify({ ...read(), [question]: answer }));
  } catch { /* It is asked again next time. */ }
};

/** A place as the map's own search lists it. */
export interface SearchResult {
  lat: string;
  lon: string;
  display_name: string;
  address?: { city?: string; town?: string; county?: string };
}

interface Row extends MapThing {
  lat: string;
  lon: string;
  name?: string;
  display_name?: string;
  importance?: number;
  geojson?: { type: string; coordinates: unknown };
}

let line: Promise<unknown> = Promise.resolve();
const ask = (params: Record<string, string>, choose: (rows: Row[]) => FoundPlace | null): Promise<FoundPlace | null> => {
  const question = String(new URLSearchParams(params));
  const known = read()[question];
  if (known !== undefined) return Promise.resolve(known);
  const job = line.then(async () => {
    const before = read()[question];
    if (before !== undefined) return before;
    const response = await fetch(`https://nominatim.openstreetmap.org/search?format=jsonv2&accept-language=en&${question}`);
    if (!response.ok) throw new Error(`The map did not answer (${response.status}).`);
    const answer = choose((await response.json()) as Row[]);
    keep(question, answer);
    return answer;
  });
  line = job.catch(() => undefined).then(() => new Promise((go) => { setTimeout(go, 1100); }));
  return job;
};
const spotOf = ({ lat, lon }: Row): [number, number] => [Number(lat), Number(lon)];

/** The middle of a city, or null when nobody knows where it is. */
export const cityCentre = async (name: string, country?: string): Promise<[number, number] | null> => {
  const frame = frameAround(placesIn(name).flatMap(({ coords }) => (coords ? [coords] : [])));
  if (frame) return [frame.lat, frame.lng];
  return (await ask({ limit: '6', q: name, ...(country ? { countrycodes: country.toLowerCase() } : {}) }, (rows) => {
    const [first] = rows;
    if (!first) return null;
    // The middle of a district can be a bare mountain: then the village it is named after is meant.
    const town = first.category === 'boundary' && rows.find((row) => row.category === 'place' && /^(city|town|village|hamlet|suburb)$/.test(row.type) && row.name === first.name && metresBetween(spotOf(row), spotOf(first)) < 20000);
    return { at: spotOf(town || first) };
  }))?.at ?? null;
};

/* ---------- Names ---------- */

/** Not one place in particular: nothing to look up. */
const NO_PLACE = /check.?(in|out)|hotel|hostel|airbnb|breakfast|brunch|lunch|dinner|supper|snack|\brest\b|free (time|day)|arriv|depart|\bfly\b|flight|\btrain\b|\bbus\b|\btaxi\b|transfer|\bpack|stroll|return|\bhome\b/i;
/** Things to do that could be anywhere: they have a model, but no address. */
const ANYWHERE = /\b(class|workshop|lesson|picnic|massage|spa day|balloon(s|ing)?|snorkel\w*|div(e|ing)|kayak\w*|surf(ing)?|ski(ing)?|snowboard\w*|hik(e|ing)|safari|sunset|sunrise|cruise|boat (trip|ride|tour)|photo ?shoot|shopping|souvenirs?|nap|relax\w*|explore|surprise|date night|movie|karaoke|bar hop\w*|food tour|street food|walking tour|bike (ride|tour)|cycling|road trip|stargaz\w*|camping|glamping|golf|swim\w*)\b/i;
const LEAD = /^\s*(visit(ing)?|see(ing)?|go(ing)? to|explor(e|ing)|tour of|trip to|day trip to|walk (around|to|through)|drive to|(breakfast|brunch|lunch|dinner|supper|drinks|coffee|snacks?|tea|food|eat|meal) (at|in|@)|try(ing)?|the)\s+/i;
const TAIL = /\s+(day trip|visit|tour|trip|at (night|sunset|sunrise)|\(.*\))\s*$/i;
/** The place in "Dinner at Din Tai Fung" or "Visit Petra". */
export const placeIn = (name: string) => {
  let said = name.trim();
  for (let i = 0; i < 3; i += 1) said = said.replace(LEAD, '').replace(TAIL, '').trim();
  return said || name.trim();
};
export const isPlaceName = (name: string) => {
  const said = placeIn(name);
  return said.length > 2 && !NO_PLACE.test(said) && !ANYWHERE.test(said);
};

/* ---------- Places in a city ---------- */

const plain = (text: string) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
/** How much of what was asked for is in an answer's name: a lodge "at Uyuni" is not the salt flats. */
const sameness = (asked: string, row: Row) => {
  const words = plain(asked).split(/[^\p{L}\p{N}]+/u).filter((word) => word.length > 2);
  const said = plain(`${row.name ?? ''} ${(row.display_name ?? '').split(',').slice(0, 3).join(' ')}`);
  // Names in other scripts, or spelled another way, can't be compared.
  if (!words.length || !/[a-z]{3}/.test(plain(row.name ?? ''))) return 0.6;
  return words.filter((word) => said.includes(word)).length / words.length;
};

/** A building's outline, when it is one the model can show. */
const ownShape = (row: Row): OwnShape | undefined => {
  const tags = row.extratags ?? {};
  if (!row.geojson || !/Polygon$/.test(row.geojson.type) || !(tags.building || row.category === 'building')) return undefined;
  const rings = (row.geojson.type === 'Polygon' ? [row.geojson.coordinates] : row.geojson.coordinates) as [number, number][][][];
  // One made of several parts is shown by its largest.
  const outer = rings.map(([ring]) => ring).sort((a, b) => b.length - a.length)[0];
  if (!outer || outer.length < 4) return undefined;
  const [lats, lngs] = [outer.map(([, lat]) => lat), outer.map(([lng]) => lng)];
  const [lat, lng] = [(Math.min(...lats) + Math.max(...lats)) / 2, (Math.min(...lngs) + Math.max(...lngs)) / 2];
  const wide = 111320 * Math.cos((lat * Math.PI) / 180);
  const spots = outer.slice(0, -1).map(([x, y]) => [Math.round((x - lng) * wide * 10) / 10, Math.round((lat - y) * 110574 * 10) / 10]);
  const step = Math.max(1, Math.ceil(spots.length / 48));
  const ring = spots.filter((_, i) => i % step === 0);
  const reach = Math.max(...ring.map(([x, z]) => Math.hypot(x, z)));
  if (ring.length < 3 || reach < 6 || reach > 700) return undefined;
  const height = Number.parseFloat(tags.height ?? '') || Number.parseFloat(tags['building:levels'] ?? '') * 3.4 || 0;
  return { ring: ring.flat(), height: Math.round(height) };
};

/** In Iceland a lagoon is a hot spring, unless it lies under a glacier. */
const lookIn = (country: string | undefined, name: string): ModelName | undefined => (country?.toUpperCase() === 'IS' && /lagoon|geothermal|\bbaths?\b/i.test(name) && !/glacier|j[oö]kuls/i.test(name) ? 'hotSpring' : undefined);

const choose = (asked: string, country: string | undefined, isAllowed: (row: Row) => boolean) => (rows: Row[]): FoundPlace | null => {
  const worth = (row: Row) => (row.importance ?? 0) + sameness(asked, row) * 0.6 + (kindOnMap(row) ? (/^(place|highway)$/.test(row.category) ? 0.1 : 0.3) : 0) + (isSight(row) ? 0.2 : 0) + (row.extratags?.building ? 0.1 : 0) - (isBeside(row) ? 0.8 : 0);
  const [best] = rows.filter((row) => sameness(asked, row) >= 0.5 && isAllowed(row)).sort((a, b) => worth(b) - worth(a));
  if (!best) return null;
  const look = isBeside(best) ? undefined : lookIn(country, asked) ?? kindOnMap(best);
  const own = look ? undefined : ownShape(best);
  const bare = (text: string) => plain(text).replace(/^the /, '').trim();
  return {
    at: spotOf(best),
    ...(look ? { look } : {}),
    ...(own ? { own } : {}),
    fame: Math.round((best.importance ?? 0) * 100) / 100,
    ...(isSight(best) && !isBeside(best) && bare(best.name ?? '') === bare(asked) ? { isExact: true } : {}),
  };
};

/** Around a city this far; sights further out in the same country are found as well. */
const FARTHEST = 60000;
/** Where a place in a city is and what it is, or null when the map has no such name. */
export const placeInCity = async (name: string, city: string, country?: string): Promise<FoundPlace | null> => {
  const centre = await cityCentre(city, country);
  if (!centre) return null;
  const [lat, lng] = centre;
  const said = placeIn(name);
  const asking = { q: said, limit: '6', extratags: '1', polygon_geojson: '1', polygon_threshold: '0.00003' };
  const near = await ask(
    { ...asking, viewbox: [lng - 0.5, lat + 0.4, lng + 0.5, lat - 0.4].map((value) => value.toFixed(2)).join(), bounded: '1' },
    choose(said, country, (row) => metresBetween(spotOf(row), centre) < FARTHEST),
  );
  if (!country || near?.isExact) return near;
  // "Machu Picchu" from Cusco, "Petra" from Amman: a known sight further out, rather than a street or a school named after it.
  const wide = await ask({ ...asking, countrycodes: country.toLowerCase() }, choose(said, country, (row) => isSight(row) && !isBeside(row) && ((row.importance ?? 0) > 0.12 || sameness(said, row) === 1)));
  if (!wide || !near) return wide ?? near;
  const more = (wide.fame ?? 0) - (near.fame ?? 0);
  return more > (wide.isExact ? 0 : 0.15) ? wide : near;
};

/* ---------- Links ---------- */

/** The spot a map link points at: Google Maps, Apple Maps and most others write it out. */
export const spotInLink = (link: string): [number, number] | undefined => {
  let text = link;
  try { text = decodeURIComponent(link); } catch { /* As it is, then. */ }
  if (!/map|geo:|goo\.gl|osm\.org/i.test(text)) return undefined;
  const number = '(-?\\d{1,3}\\.\\d{3,})';
  const match = text.match(new RegExp(`!3d${number}!4d${number}`)) ?? text.match(new RegExp(`[?&#](?:q|query|ll|sll|center|destination|daddr)=(?:loc:)?${number},\\s*${number}`)) ?? text.match(new RegExp(`@${number},${number}`)) ?? text.match(new RegExp(`geo:${number},${number}`)) ?? text.match(new RegExp(`#map=\\d+/${number}/${number}`));
  const [lat, lng] = match ? [Number(match[1]), Number(match[2])] : [NaN, NaN];
  return Math.abs(lat) <= 85 && Math.abs(lng) <= 180 ? [lat, lng] : undefined;
};
