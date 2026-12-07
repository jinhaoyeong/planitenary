import type { DayPlan, Itinerary } from '../data';
import { tripPlaces } from './trips';

/**
 * Which country each day of a trip is in. A day can say so itself; a trip to
 * one country needs no more; otherwise the day's city is looked up once on
 * OpenStreetMap, among the trip's own countries only, and remembered.
 */

/** The countries a trip's days can be in: the places abroad, or home for a trip at home. */
export function tripDayCountries(itinerary: Pick<Itinerary, 'homeCountry' | 'destinationCountries'>): string[] {
  const { home, destinations } = tripPlaces(itinerary);
  const abroad = destinations.filter((code) => code !== home);
  return abroad.length ? abroad : [home];
}

const GUESS_KEY = 'city-country-guesses';

/** City (lower case) and the countries it was looked up among → the country found. */
export type CityGuesses = Record<string, string>;

export const guessKey = (city: string, options: string[]) => `${city.trim().toLowerCase()}|${options.join(',')}`;

export function readCityGuesses(): CityGuesses {
  try {
    const parsed = JSON.parse(localStorage.getItem(GUESS_KEY) ?? '{}') as unknown;
    return parsed && typeof parsed === 'object' ? (parsed as CityGuesses) : {};
  } catch {
    return {};
  }
}

const saveCityGuess = (key: string, code: string) => {
  localStorage.setItem(GUESS_KEY, JSON.stringify({ ...readCityGuesses(), [key]: code }));
};

/** The day's country: set by hand, else the trip's only one, else the city's guess, else the main destination. */
export function dayCountry(day: Pick<DayPlan, 'city' | 'country'>, options: string[], guesses: CityGuesses): string {
  if (day.country && options.includes(day.country)) return day.country;
  if (options.length === 1) return options[0];
  const guess = guesses[guessKey(day.city ?? '', options)];
  return guess && options.includes(guess) ? guess : options[0];
}

/** Whether the day's country was picked by hand rather than worked out. */
export const isDayCountrySet = (day: Pick<DayPlan, 'country'>, options: string[]) =>
  Boolean(day.country && options.includes(day.country));

// OpenStreetMap's public geocoder allows one request a second.
const LOOKUP_GAP_MS = 1100;
let lookupQueue: Promise<unknown> = Promise.resolve();
const lookups = new Map<string, Promise<string | null>>();
/** Cities found nowhere among the options this session, so they are not asked again. */
const notFound = new Set<string>();

/** Looks up which of the trip's countries a city is in. Null when it is in none of them or offline. */
export function guessCityCountry(city: string, options: string[]): Promise<string | null> {
  const key = guessKey(city, options);
  const known = readCityGuesses()[key];
  if (known) return Promise.resolve(known);
  if (!city.trim() || options.length < 2 || notFound.has(key)) return Promise.resolve(null);
  const pending = lookups.get(key);
  if (pending) return pending;

  const lookup = lookupQueue.then(async () => {
    try {
      const params = new URLSearchParams({
        format: 'json',
        q: city.trim(),
        limit: '1',
        addressdetails: '1',
        countrycodes: options.map((code) => code.toLowerCase()).join(','),
      });
      const response = await fetch(`https://nominatim.openstreetmap.org/search?${params}`);
      const [hit] = response.ok ? ((await response.json()) as { address?: { country_code?: string } }[]) : [];
      const code = hit?.address?.country_code?.toUpperCase();
      if (code && options.includes(code)) {
        saveCityGuess(key, code);
        return code;
      }
      if (response.ok) notFound.add(key);
      return null;
    } catch {
      return null;
    } finally {
      lookups.delete(key);
    }
  });
  // The next lookup waits its turn; this one's answer does not.
  lookupQueue = lookup.then(() => new Promise((resolve) => window.setTimeout(resolve, LOOKUP_GAP_MS)));
  lookups.set(key, lookup);
  return lookup;
}
