import type { ActivityType, DayPlan } from '../data';
import { timeOrder } from './dayRoute';
import { knownCoordinates } from './placeCoordinates';

/** A stop, as a building in the model. */
export interface ModelStop {
  /** "3:1" is the second plan of day 3; "idea:…" is a saved idea. */
  key: string;
  name: string;
  type: ActivityType;
  coords?: [number, number];
  /** Not in the plan yet: a see-through building. */
  isIdea?: boolean;
}

/** A place the trip stays in, with everything planned there. */
export interface ModelCity {
  name: string;
  stops: ModelStop[];
}

/** A building picked out in pink, with a label. */
export interface ModelMark {
  key: string;
  no?: number;
}

/** What the model shows. The pages describe it; the engine draws it. */
export type ModelScene =
  | { kind: 'city'; city: ModelCity; marks: ModelMark[]; /** Joins the marks in order. */ route: boolean; focus: string | null; /** Seen whole, or only around its marks. */ whole: boolean }
  | { kind: 'budget'; towers: { key: string; label: string; min: number; max: number }[]; focus: string | null }
  | { kind: 'checklist'; plots: { key: string; done: boolean }[] };

export const stopKey = (day: number, index: number) => `${day}:${index}`;
export const ideaKey = (id: string) => `idea:${id}`;
export const dayOfKey = (key: string) => Number(key.split(':')[0]);

const sameName = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** The places the trip stays in, in order, each with its stops. A day trip's stops stand in the city it leaves from. */
export function modelCities(days: DayPlan[]): ModelCity[] {
  const cities: ModelCity[] = [];
  for (const day of days) {
    const name = day.city.trim() || 'Your trip';
    let city = cities.find((entry) => sameName(entry.name, name));
    if (!city) {
      city = { name, stops: [] };
      cities.push(city);
    }
    for (const [index, activity] of day.activities.entries()) {
      if (!activity.name.trim()) continue;
      city.stops.push({ key: stopKey(day.day, index), name: activity.name, type: activity.type, coords: activity.coordinates ?? knownCoordinates(activity.name) });
    }
  }
  return cities;
}

export const cityOfDay = (cities: ModelCity[], day: Pick<DayPlan, 'city'>) =>
  cities.find((city) => sameName(city.name, day.city.trim() || 'Your trip'));

/** The whole city with every stop in it. */
export const wholeCityScene = (city: ModelCity, focus: string | null = null): ModelScene => ({
  kind: 'city', city, marks: city.stops.map(({ key }) => ({ key })), route: false, focus, whole: true,
});

/** One day: its stops numbered in the order they happen, joined by a line. */
export const dayScene = (city: ModelCity, day: DayPlan, focus: string | null): ModelScene => ({
  kind: 'city',
  city,
  marks: timeOrder(day.activities)
    .filter((index) => day.activities[index].name.trim())
    .map((index, position) => ({ key: stopKey(day.day, index), no: position + 1 })),
  route: true,
  focus,
  whole: day.activities.length === 0,
});
