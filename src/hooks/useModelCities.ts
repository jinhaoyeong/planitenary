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
/** Answers the model has not been told yet. Each round of news has the whole city laid out again, so several come together. */
let news = new Map<string, Awaited<ReturnType<typeof placeInCity>>>();
let open = 0;
let bell = 0;
let firstNews = 0;
const LONGEST_WAIT = 8000;
const tell = () => {
  bell = 0;
  firstNews = 0;
  if (!news.size) return;
  found = new Map([...found, ...news]);
  news = new Map();
  listeners.forEach((listener) => listener());
};
/** With nothing more to come it is told at once. */
const ringBell = () => {
  if (!news.size) return;
  firstNews ||= Date.now();
  window.clearTimeout(bell);
  bell = window.setTimeout(tell, open ? Math.max(0, firstNews + LONGEST_WAIT - Date.now()) : 60);
};
const find = ({ name, city, country }: Question) => {
  const key = foundKey(name, city);
  if (asked.has(key)) return;
  asked.add(key);
  open += 1;
  placeInCity(name, city, country)
    .then((place) => { news.set(key, place); })
    // Without signal it is asked again the next time it is needed.
    .catch(() => { asked.delete(key); })
    .finally(() => {
      open -= 1;
      ringBell();
    });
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
