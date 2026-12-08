import type { Itinerary } from '../data';
import { routeOf } from './tripCalendar';
import { isCoverAddress } from './coverPhoto';
import { COUNTRIES, countryFlag, countryName, currencyOfCountry, findCountry, guessHomeCountry } from './countries';

export type TripStatus = 'active' | 'archived';

export interface TripSummary {
  id: string;
  title: string;
  description: string;
  status: TripStatus;
  updatedAt: string;
  dayCount: number;
  cityCount: number;
  /** When the trip is, worked out from its days when they are on this device. */
  when?: string;
  /** Whether the trip is happening today. */
  live?: boolean;
  /** Places to find a cover photo of, best first. */
  coverPlaces?: string[];
  /** The cover the travellers chose, when they did. Read from the trip, not kept in the list. */
  cover?: string;
}

/** Trips saved before countries were recorded were all Malaysia → China. */
export const LEGACY_HOME_COUNTRY = 'MY';
export const LEGACY_DESTINATIONS = ['CN'];
/** Budgets saved before they recorded a currency were all in ringgit. */
export const LEGACY_BUDGET_CURRENCY = 'MYR';

export interface TripPlaces {
  home: string;
  /** Main destination first. Same as `[home]` for a trip at home. */
  destinations: string[];
}

const validCodes = (codes: unknown): string[] =>
  Array.isArray(codes)
    ? Array.from(new Set(codes.filter((code): code is string => typeof code === 'string').map((code) => code.toUpperCase()).filter((code) => findCountry(code))))
    : [];

/** Where a trip starts and goes, filling in the old Malaysia → China default. */
export function tripPlaces(itinerary: Pick<Itinerary, 'homeCountry' | 'destinationCountries'>): TripPlaces {
  const home = findCountry(itinerary.homeCountry)?.code;
  const destinations = validCodes(itinerary.destinationCountries);
  if (!home) return { home: LEGACY_HOME_COUNTRY, destinations: destinations.length ? destinations : LEGACY_DESTINATIONS };
  return { home, destinations: destinations.length ? destinations : [home] };
}

/** Places to look for a trip's cover photo of: its first city, then its main country. */
export function coverPlacesOf(itinerary: Pick<Itinerary, 'days' | 'cities' | 'homeCountry' | 'destinationCountries'>): string[] {
  const { home, destinations } = tripPlaces(itinerary);
  const firstCity = itinerary.days.find((day) => day.city.trim())?.city.trim() ?? itinerary.cities[0] ?? '';
  const mainCountry = destinations.find((code) => code !== home) ?? destinations[0];
  return [firstCity, mainCountry ? countryName(mainCountry) : ''].filter(Boolean);
}

export interface TripCurrencies {
  home: string;
  /** Destination currencies other than home, main destination's first. */
  local: string[];
}

export function tripCurrencies(itinerary: Pick<Itinerary, 'homeCountry' | 'destinationCountries'>): TripCurrencies {
  const { home, destinations } = tripPlaces(itinerary);
  const homeCurrency = currencyOfCountry(home);
  const local = Array.from(new Set(destinations.map(currencyOfCountry))).filter((code) => code !== homeCurrency);
  return { home: homeCurrency, local };
}

/** Cleans the country fields of a trip read from storage or the cloud. */
export function sanitizeTripPlaces(source: Partial<Itinerary>, fallback: Partial<Itinerary>): Pick<Itinerary, 'homeCountry' | 'destinationCountries'> {
  const home = findCountry(source.homeCountry)?.code ?? findCountry(fallback.homeCountry)?.code;
  const destinations = validCodes(source.destinationCountries);
  const fallbackDestinations = validCodes(fallback.destinationCountries);
  return {
    ...(home ? { homeCountry: home } : {}),
    ...(destinations.length ? { destinationCountries: destinations } : fallbackDestinations.length ? { destinationCountries: fallbackDestinations } : {}),
  };
}

/** The scrolling strip's words on trips made before it was left empty by default. */
export const TEMPLATE_STRIP_WORDS = ['Travel Handbook', 'Plans', 'Notes', 'Maps', 'Photos'];

/** The trip's own words for the scrolling strip on its home page; none means no strip. */
export const stripWords = (itinerary: Pick<Itinerary, 'marqueeItems'>) =>
  (itinerary.marqueeItems ?? []).filter((word) => !TEMPLATE_STRIP_WORDS.includes(word));

/** "Tokyo", "Tokyo and Seoul", "Tokyo, Seoul and Busan". */
export const listPlaces = (places: string[]) =>
  places.length <= 1 ? places.join('') : `${places.slice(0, -1).join(', ')} and ${places[places.length - 1]}`;

export const createTripId = () => `trip-${crypto.randomUUID()}`;

/** What a new trip says about itself until its days are planned. */
export const BLANK_TRIP_DESCRIPTION = 'Start with a blank travel handbook and shape every day your way.';

/** The page id of the form a trip with no days starts from, for taking people to it. */
export const PLAN_FORM_ID = 'plan-your-days';

/**
 * What a trip says about itself: its own words, or, until it has some,
 * "6 days: Tokyo → Seoul → Busan." from its days, so it stays true as days change.
 */
/** Descriptions the built-in trips used to come with, and the plain ones that replace them. */
const RETIRED_DESCRIPTIONS: Record<string, string> = {
  'Experience the 8D magic of Chongqing and the laid-back teahouse culture of Chengdu. Famous for hotpot, pandas, and stunning landscapes.':
    'Hotpot, pandas and teahouses in Chongqing and Chengdu.',
  'A journey through the heart of Cantonese culture, from the historical streets of Guangzhou to the futuristic skyline of Shenzhen. Perfect for foodies and urban explorers.':
    'Dim sum and old streets in Guangzhou, then modern Shenzhen.',
};

/** A description, with the old built-in wording swapped for the current one. */
export const currentDescription = (description: string) => RETIRED_DESCRIPTIONS[description.trim()] ?? description;

/** Whether a trip's description is one the app wrote rather than its travellers. */
export const isAutoDescription = (description: string | undefined) => {
  const text = description?.trim() ?? '';
  return !text || text === BLANK_TRIP_DESCRIPTION || text === 'Add a short description for this trip.' || /^\d+ days?: [^.]+\.$/.test(text);
};

export const tripDescription = (itinerary: Pick<Itinerary, 'description' | 'days'>) => {
  const own = currentDescription(itinerary.description ?? '').trim();
  if (own && !isAutoDescription(own)) return own;
  const count = itinerary.days.length;
  // The route in order, going back somewhere included; a trip that hops about a lot lists each place once.
  const route = routeOf(itinerary.days).map((leg) => leg.city).filter(Boolean);
  const places = route.length > 5 ? Array.from(new Set(route)) : route;
  if (count === 0 || places.length === 0) return 'No days planned yet.';
  return `${count} ${count === 1 ? 'day' : 'days'}: ${places.join(' → ')}.`;
};

export const createBlankItinerary = (
  id = createTripId(),
  places?: { homeCountry: string; destinationCountries: string[] },
): Itinerary => ({
  id,
  name: 'New Trip',
  cities: [],
  description: BLANK_TRIP_DESCRIPTION,
  ...(places ? { homeCountry: places.homeCountry, destinationCountries: places.destinationCountries } : {}),
  days: [],
});

export const toTripSummary = (itinerary: Itinerary, updatedAt = new Date().toISOString()): TripSummary => ({
  id: itinerary.id,
  title: itinerary.name || 'Untitled trip',
  description: tripDescription(itinerary),
  status: 'active',
  updatedAt,
  dayCount: itinerary.days.length,
  cityCount: itinerary.cities.length,
  coverPlaces: coverPlacesOf(itinerary),
  ...(isCoverAddress(itinerary.coverPhoto) ? { cover: itinerary.coverPhoto } : {}),
});

const LAST_HOME_KEY = 'last-home-country';

const isCountry = (code: string | null | undefined): code is string => Boolean(code && COUNTRIES.some((country) => country.code === code));

/**
 * Where a new trip most likely starts: the last home picked, else `known`
 * (such as the home of a trip already kept), else the browser's region.
 */
export const defaultHomeCountry = (known?: string) => {
  const last = localStorage.getItem(LAST_HOME_KEY);
  if (isCountry(last)) return last;
  return isCountry(known) ? known : guessHomeCountry();
};

export const rememberHomeCountry = (code: string) => localStorage.setItem(LAST_HOME_KEY, code);

/** "🇲🇾 Malaysia → 🇨🇳 China" */
export const describeTripPlaces = (home: string, destinations: string[]) => {
  const away = destinations.filter((code) => code !== home);
  const start = `${countryFlag(home)} ${countryName(home)}`;
  if (away.length === 0) return `${start} · a trip at home`;
  return `${start} → ${away.map((code) => `${countryFlag(code)} ${countryName(code)}`).join(' · ')}`;
};
