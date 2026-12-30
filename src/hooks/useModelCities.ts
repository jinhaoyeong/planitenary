import { useEffect, useMemo, useSyncExternalStore } from 'react';
import type { Itinerary } from '../data';
import { placeInCity } from '../lib/askMap';
import { foundKey, modelCities, placesToFind, type FoundPlaces, type ModelCity, type Question } from '../lib/cityScenes';

/* Places found on the map, shared by every page that shows the model. */
let found: FoundPlaces = new Map();
const asked = new Set<string>();
const listeners = new Set<() => void>();
const listen = (listener: () => void) => {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
};
const find = ({ name, city, country }: Question) => {
  const key = foundKey(name, city);
  if (asked.has(key)) return;
  asked.add(key);
  placeInCity(name, city, country)
    .then((place) => {
      found = new Map(found).set(key, place);
      listeners.forEach((listener) => listener());
    })
    // Without signal it is asked again the next time it is needed.
    .catch(() => asked.delete(key));
};

/** What the map has said so far. The questions are asked a moment after the last change, so a name half typed is not looked up. */
export const useFoundPlaces = (questions: Question[]): FoundPlaces => {
  const places = useSyncExternalStore(listen, () => found);
  const waiting = JSON.stringify(questions.slice(0, 40));
  useEffect(() => {
    const ask = () => (JSON.parse(waiting) as Question[]).forEach(find);
    const wait = window.setTimeout(ask, 1500);
    window.addEventListener('online', ask);
    return () => {
      window.clearTimeout(wait);
      window.removeEventListener('online', ask);
    };
  }, [waiting]);
  return places;
};

/** The trip's cities for the model. Stops typed by hand are looked up on the map, so they stand where they are and look like what they are. */
export const useModelCities = (itinerary: Pick<Itinerary, 'days' | 'homeCountry' | 'destinationCountries'>): ModelCity[] => {
  const { days, homeCountry, destinationCountries } = itinerary;
  // What to ask depends only on the plan itself, not on earlier answers.
  const questions = useMemo(() => placesToFind(modelCities({ days, homeCountry, destinationCountries })), [days, homeCountry, destinationCountries]);
  const places = useFoundPlaces(questions);
  return useMemo(() => modelCities({ days, homeCountry, destinationCountries }, places), [days, homeCountry, destinationCountries, places]);
};
