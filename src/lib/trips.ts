import type { Itinerary } from '../data';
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

export const createTripId = () => `trip-${crypto.randomUUID()}`;

export const createBlankItinerary = (
  id = createTripId(),
  places?: { homeCountry: string; destinationCountries: string[] },
): Itinerary => ({
  id,
  name: 'New Trip',
  cities: [],
  description: 'Start with a blank travel handbook and shape every day your way.',
  ...(places ? { homeCountry: places.homeCountry, destinationCountries: places.destinationCountries } : {}),
  days: [],
});

export const toTripSummary = (itinerary: Itinerary, updatedAt = new Date().toISOString()): TripSummary => ({
  id: itinerary.id,
  title: itinerary.name || 'Untitled trip',
  description: itinerary.description || 'A new travel handbook.',
  status: 'active',
  updatedAt,
  dayCount: itinerary.days.length,
  cityCount: itinerary.cities.length,
});

const LAST_HOME_KEY = 'last-home-country';

/** Where a new trip most likely starts: the last home picked, else the browser's region. */
export const defaultHomeCountry = () => {
  const last = localStorage.getItem(LAST_HOME_KEY);
  return last && COUNTRIES.some((country) => country.code === last) ? last : guessHomeCountry();
};

export const rememberHomeCountry = (code: string) => localStorage.setItem(LAST_HOME_KEY, code);

/** "🇲🇾 Malaysia → 🇨🇳 China" */
export const describeTripPlaces = (home: string, destinations: string[]) => {
  const away = destinations.filter((code) => code !== home);
  const start = `${countryFlag(home)} ${countryName(home)}`;
  if (away.length === 0) return `${start} · a trip at home`;
  return `${start} → ${away.map((code) => `${countryFlag(code)} ${countryName(code)}`).join(' · ')}`;
};
