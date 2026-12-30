import type { ModelName } from '../components/city/models';
import type { ActivityType, DayPlan, Itinerary } from '../data';
import { isPlaceName, type FoundPlace, type OwnShape } from './askMap';
import { metresBetween } from './cityMap/format';
import { mapIdOf } from './cityMap/loadMap';
import { UNNAMED_CITY, placesIn } from './cityPlaces';
import { tripDayCountries } from './dayCountries';
import { timeOrder, timeValue } from './dayRoute';
import { knownCoordinates } from './placeCoordinates';

/** A stop, as a building in the model. */
export interface ModelStop {
  /** "3:1" is the second plan of day 3; "idea:…" is a saved idea. */
  key: string;
  name: string;
  type: ActivityType;
  coords?: [number, number];
  /** Its place is only near enough: nobody has said where it is yet. */
  isRough?: boolean;
  /** Not in the plan yet: a see-through building. */
  isIdea?: boolean;
  /** The map has been asked, and has no such name. */
  isUnknown?: boolean;
  /** What the map says it is, and its building when it is no kind the app has a model of. */
  look?: ModelName;
  own?: OwnShape;
}

/** A place the trip stays in, with everything planned there. */
export interface ModelCity {
  name: string;
  /** Its country's code, to tell two cities of one name apart. */
  country?: string;
  stops: ModelStop[];
}

/** Somewhere to put into the plan. */
export interface NewPlace {
  name: string;
  type: ActivityType;
  coords?: [number, number];
}

/** A building picked out in pink, with a label. */
export interface ModelMark {
  key: string;
  no?: number;
}

/** What the model shows. The pages describe it; the engine draws it. */
export type ModelScene =
  | { kind: 'city'; city: ModelCity; marks: ModelMark[]; /** Joins the marks in order. */ route: boolean; focus: string | null; /** Seen whole, or only around its marks. */ whole: boolean; /** How many sights that are not in the plan to point out. */ offers: number }
  | { kind: 'budget'; towers: { key: string; label: string; min: number; max: number }[]; focus: string | null }
  | { kind: 'checklist'; plots: { key: string; done: boolean }[]; /** Where the trip goes: the houses are built as they are there. */ country?: string; /** What was ticked or unticked last, here on this device: the camera goes there. */ last?: string };

export const stopKey = (day: number, index: number) => `${day}:${index}`;
export const ideaKey = (id: string) => `idea:${id}`;
export const dayOfKey = (key: string) => Number(key.split(':')[0]);

const sameName = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** Saved places this close to a well-known one are that place: the well-known one is measured. */
const SAME_PLACE = 1500;

/** What was looked up on the map for this device, by the place's and its city's name; null when the map has no such place. */
export type FoundPlaces = ReadonlyMap<string, FoundPlace | null>;
export const foundKey = (name: string, city: string) => `${name.trim().toLowerCase()}|${city.trim().toLowerCase()}`;

/** One of the places the app knows in this city, whose spot is already certain. */
export const isListed = (name: string, city: string) => placesIn(city).some((place) => place.matches(name));
/** Where something in a city really is, as far as anybody has said. */
export const whereIs = (name: string, city: string, saved?: [number, number], found?: FoundPlaces) => {
  const known = placesIn(city).find((place) => place.matches(name))?.coords ?? (/chongqing|chengdu|guangzhou|shenzhen/i.test(city) ? knownCoordinates(name) : undefined);
  if (saved && known) return metresBetween(saved, known) < SAME_PLACE ? known : saved;
  return saved ?? known ?? found?.get(foundKey(name, city))?.at;
};
/** The map can mean another place of the same name: this far from where it was put, it doesn't count. */
const SAME_SIGHT = 6000;
/** What stands at a place, as far as the map says. */
export const whatIs = (name: string, city: string, at?: [number, number], found?: FoundPlaces): Pick<ModelStop, 'look' | 'own'> => {
  const answer = found?.get(foundKey(name, city));
  if (!answer || (at && metresBetween(at, answer.at) > SAME_SIGHT)) return {};
  return { ...(answer.look ? { look: answer.look } : {}), ...(answer.own ? { own: answer.own } : {}) };
};

/** The places the trip stays in, in order, each with its stops. A day trip's stops stand in the city it leaves from. */
export function modelCities(itinerary: Pick<Itinerary, 'days' | 'homeCountry' | 'destinationCountries'>, found?: FoundPlaces): ModelCity[] {
  const countries = tripDayCountries(itinerary);
  const cities: ModelCity[] = [];
  for (const day of itinerary.days) {
    const name = day.city.trim() || UNNAMED_CITY;
    let city = cities.find((entry) => sameName(entry.name, name));
    if (!city) {
      city = { name, country: day.country ?? (countries.length === 1 ? countries[0] : undefined), stops: [] };
      cities.push(city);
    }
    const spots = day.activities.map((activity) => whereIs(activity.name, activity.place ?? name, activity.coordinates, found));
    // One without a place of its own stands by the stop before it, or else the one after; not out at the airport.
    const order = timeOrder(day.activities);
    const anchors = order.map((index) => (/^(flight|travel)$/.test(day.activities[index].type) ? undefined : spots[index]));
    let near = anchors.find(Boolean);
    const nearby = new Map<number, [number, number] | undefined>();
    order.forEach((index, position) => {
      near = anchors[position] ?? near;
      nearby.set(index, near);
    });
    for (const [index, activity] of day.activities.entries()) {
      if (!activity.name.trim()) continue;
      city.stops.push({
        key: stopKey(day.day, index),
        name: activity.name,
        type: activity.type,
        coords: spots[index] ?? nearby.get(index),
        ...(spots[index] ? whatIs(activity.name, activity.place ?? name, spots[index], found) : { isRough: true, ...(found?.get(foundKey(activity.name, activity.place ?? name)) === null ? { isUnknown: true } : {}) }),
      });
    }
  }
  return cities;
}

/** Something to ask the map about. */
export interface Question { name: string; city: string; country?: string }
/** Whether the map could say where a place is, or what stands there, that the app doesn't know yet. */
export const isWorthAsking = ({ name, type, isRough }: Pick<ModelStop, 'name' | 'type' | 'isRough'>, city: string) =>
  city !== UNNAMED_CITY && isPlaceName(name) && !isListed(name, city) && (Boolean(isRough) || /^(sight|culture|walk|nature|shop|other)$/.test(type));
/** The stops worth asking the map about: named places nobody has put anywhere yet, and sights the app has no model of. */
export const placesToFind = (cities: ModelCity[]): Question[] =>
  cities.flatMap(({ name, country, stops }) => stops.filter((stop) => isWorthAsking(stop, name)).map((stop) => ({ name: stop.name, city: name, country })));

export const cityOfDay = (cities: ModelCity[], day: Pick<DayPlan, 'city'>) =>
  cities.find((city) => sameName(city.name, day.city.trim() || UNNAMED_CITY));

/** The whole city with every stop in it, and some of what else there is to see. */
export const wholeCityScene = (city: ModelCity, focus: string | null = null, offers = city.stops.length ? 0 : 7): ModelScene => ({
  kind: 'city', city, marks: city.stops.map(({ key }) => ({ key })), route: false, focus, whole: true, offers,
});

/** One day: its stops numbered in the order they happen, joined by a line. An empty day shows what it could hold. */
export const dayScene = (city: ModelCity, day: DayPlan, focus: string | null): ModelScene => {
  const isEmpty = !day.activities.some(({ name }) => name.trim());
  return {
    kind: 'city',
    city,
    marks: timeOrder(day.activities)
      .filter((index) => day.activities[index].name.trim())
      .map((index, position) => ({ key: stopKey(day.day, index), no: position + 1 })),
    route: true,
    focus,
    whole: isEmpty,
    offers: isEmpty ? 6 : 0,
  };
};

/* ---------- Putting a place into the plan ---------- */

const clock = (minutes: number) => `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;

/** The days with a place added to one of them: at ten when it is the first, else two hours after the last. */
export const daysWithPlace = (days: DayPlan[], dayNumber: number, { name, type, coords }: NewPlace): DayPlan[] =>
  days.map((day) => {
    if (day.day !== dayNumber) return day;
    const times = day.activities.map(({ time }) => timeValue(time)).filter(Number.isFinite);
    const time = clock(times.length ? Math.max(Math.max(...times), Math.min(21 * 60, Math.max(...times) + 120)) : 600);
    return { ...day, activities: [...day.activities, { time, name, type, description: '', ...(coords ? { coordinates: coords } : {}) }] };
  });

/** Whether a stop that was renamed is still the same place: "Hongya Cave" and "Hongya Cave at night" are, "Jiefangbei" isn't. */
export const isStillThere = (before: string, after: string) => {
  const [a, b] = [before.trim().toLowerCase(), after.trim().toLowerCase()];
  return a.includes(b) || b.includes(a) || a.split(/[^\p{L}\p{N}]+/u).some((word) => word.length > 3 && b.includes(word));
};

/** A place somebody wants to see, picked before the trip has any days. */
export interface Wish extends NewPlace { city: string }

/** Spreads the wishes over the days in their city, now that there are some. */
export const daysWithWishes = (days: DayPlan[], wishes: Wish[]): DayPlan[] => {
  let next = days;
  const used = new Map<string, number>();
  for (const wish of wishes) {
    const id = mapIdOf({ name: wish.city, stops: [] });
    const there = days.filter((day) => sameName(day.city, wish.city) || mapIdOf({ name: day.city, stops: [] }) === id);
    if (!there.length) continue;
    const turn = used.get(id) ?? 0;
    used.set(id, turn + 1);
    next = daysWithPlace(next, there[turn % there.length].day, wish);
  }
  return next;
};
