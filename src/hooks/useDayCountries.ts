import { useCallback, useEffect, useMemo, useState } from 'react';
import type { DayPlan, Itinerary } from '../data';
import {
  dayCountry,
  guessCityCountry,
  guessKey,
  isDayCountrySet,
  readCityGuesses,
  tripDayCountries,
} from '../lib/dayCountries';

/**
 * Each day's country for a trip. On a trip to several countries, days that
 * do not say theirs are worked out from their city in the background.
 */
export function useDayCountries(itinerary: Pick<Itinerary, 'homeCountry' | 'destinationCountries' | 'days'>) {
  const optionsKey = tripDayCountries(itinerary).join(',');
  const options = useMemo(() => optionsKey.split(','), [optionsKey]);
  const [guesses, setGuesses] = useState(readCityGuesses);

  const unknownCities = options.length < 2
    ? ''
    : Array.from(new Set(
      itinerary.days
        .filter((day) => !isDayCountrySet(day, options) && day.city?.trim())
        .map((day) => day.city.trim()),
    ))
      .filter((city) => !guesses[guessKey(city, options)])
      .join('\n');

  useEffect(() => {
    if (!unknownCities) return;
    let cancelled = false;
    for (const city of unknownCities.split('\n')) {
      void guessCityCountry(city, options).then((code) => {
        if (code && !cancelled) setGuesses(readCityGuesses());
      });
    }
    return () => { cancelled = true; };
  }, [unknownCities, options]);

  const countryOf = useCallback(
    (day: Pick<DayPlan, 'city' | 'country'>) => dayCountry(day, options, guesses),
    [options, guesses],
  );

  return { options, countryOf, isMultiCountry: options.length > 1 };
}
