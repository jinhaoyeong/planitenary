import { useEffect, useMemo, useSyncExternalStore } from 'react';
import type { Itinerary } from '../data';
import { placeInCity } from '../lib/askMap';
import { foundKey, modelCities, placesToFind, type FoundPlaces, type ModelCity } from '../lib/cityScenes';

/* Places found on the map, shared by every page that shows the model. */
let found: FoundPlaces = new Map();
const asked = new Set<string>();
const listeners = new Set<() => void>();
const listen = (listener: () => void) => {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
};
const find = (name: string, city: string, country?: string) => {
  const key = foundKey(name, city);
  if (asked.has(key)) return;
  asked.add(key);
  placeInCity(name, city, country)
    .then((coords) => {
      if (!coords) return;
      found = new Map(found).set(key, coords);
      listeners.forEach((listener) => listener());
    })
    // Without signal it is asked again the next time it is needed.
    .catch(() => asked.delete(key));
};

/** The trip's cities for the model. Stops typed by hand are looked up on the map, so they stand where they are. */
export const useModelCities = (itinerary: Pick<Itinerary, 'days' | 'homeCountry' | 'destinationCountries'>): ModelCity[] => {
  const places = useSyncExternalStore(listen, () => found);
  const { days, homeCountry, destinationCountries } = itinerary;
  const cities = useMemo(() => modelCities({ days, homeCountry, destinationCountries }, places), [days, homeCountry, destinationCountries, places]);
  useEffect(() => {
    // A moment after the last change, so a name half typed is not looked up.
    const wait = window.setTimeout(() => placesToFind(cities).slice(0, 25).forEach(({ name, city, country }) => find(name, city, country)), 1500);
    return () => window.clearTimeout(wait);
  }, [cities]);
  return cities;
};
