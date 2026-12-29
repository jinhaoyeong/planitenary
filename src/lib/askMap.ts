import { metresBetween } from './cityMap/format';
import { frameAround } from './cityMap/frame';
import { placesIn } from './cityPlaces';

/** Looks names up on OpenStreetMap: one question at a time, a second apart, and never the same one twice. */
const KEPT = 'map-answers-1';
type Answers = Record<string, [number, number] | null>;

const read = (): Answers => {
  try { return JSON.parse(localStorage.getItem(KEPT) ?? '{}') as Answers; } catch { return {}; }
};
const keep = (question: string, answer: [number, number] | null) => {
  try { localStorage.setItem(KEPT, JSON.stringify({ ...read(), [question]: answer })); } catch { /* It is asked again next time. */ }
};

let line: Promise<unknown> = Promise.resolve();
const ask = (question: string): Promise<[number, number] | null> => {
  const known = read()[question];
  if (known !== undefined) return Promise.resolve(known);
  const job = line.then(async () => {
    const before = read()[question];
    if (before !== undefined) return before;
    const response = await fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=1&${question}`);
    if (!response.ok) throw new Error(`The map did not answer (${response.status}).`);
    const [first] = (await response.json()) as { lat: string; lon: string }[];
    const answer: [number, number] | null = first ? [Number(first.lat), Number(first.lon)] : null;
    keep(question, answer);
    return answer;
  });
  line = job.catch(() => undefined).then(() => new Promise((go) => { setTimeout(go, 1100); }));
  return job;
};

/** The middle of a city, or null when nobody knows where it is. */
export const cityCentre = async (name: string, country?: string): Promise<[number, number] | null> => {
  const frame = frameAround(placesIn(name).flatMap(({ coords }) => (coords ? [coords] : [])));
  if (frame) return [frame.lat, frame.lng];
  return ask(String(new URLSearchParams({ q: name, ...(country ? { countrycodes: country.toLowerCase() } : {}) })));
};

/** Not one place in particular: nothing to look up. */
const NO_PLACE = /check.?(in|out)|hotel|hostel|airbnb|breakfast|brunch|lunch|dinner|supper|snack|\brest\b|free (time|day)|arriv|depart|\bfly\b|flight|\btrain\b|\bbus\b|\btaxi\b|transfer|\bpack|stroll|return|\bhome\b/i;
export const isPlaceName = (name: string) => name.trim().length > 2 && !NO_PLACE.test(name);

const FARTHEST = 60000;
/** Where a place in a city is, or null when the map has no such name near it. */
export const placeInCity = async (name: string, city: string, country?: string): Promise<[number, number] | null> => {
  const centre = await cityCentre(city, country);
  if (!centre) return null;
  const [lat, lng] = centre;
  const answer = await ask(String(new URLSearchParams({ q: name.trim(), viewbox: [lng - 0.5, lat + 0.4, lng + 0.5, lat - 0.4].map((value) => value.toFixed(2)).join(), bounded: '1' })));
  return answer && metresBetween(answer, centre) < FARTHEST ? answer : null;
};
