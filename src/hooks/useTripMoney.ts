import { useCallback, useMemo } from 'react';
import type { CurrencyCode, ExchangeRates } from '../lib/currency';
import { convertCurrency, currencyLabels, formatAmount, rateBetween } from '../lib/currency';
import { tripCurrencies, tripPlaces } from '../lib/trips';
import { countryFlag, currencyOfCountry } from '../lib/countries';
import type { Itinerary } from '../data';
import { useCurrency } from '../contexts/CurrencyContext';

export interface TripMoney {
  /** The travellers' own currency. */
  home: CurrencyCode;
  /** The main destination's currency (same as home for a trip at home). */
  local: CurrencyCode;
  /** Currencies the wallet can show: home first, then each destination's. */
  options: CurrencyCode[];
  /** The one amounts are shown in right now. */
  display: CurrencyCode;
  setDisplay: (code: CurrencyCode) => void;
  rates: ExchangeRates;
  refreshRates: () => Promise<void>;
  /** A short sign for a currency that stays clear next to the trip's others. */
  label: (code: CurrencyCode) => string;
  /** The flag of the trip country that uses this currency. */
  flag: (code: CurrencyCode) => string;
  /** Converts between any two currencies; 0 when there is no rate. */
  convert: (amount: number, from: CurrencyCode, to?: CurrencyCode) => number;
  /** Rounded, grouped amount in `code` (no sign). */
  amount: (value: number, code?: CurrencyCode, decimals?: number) => string;
}

/**
 * Money for one trip: which currencies it deals in, which one is showing,
 * and conversion between them at today's rate.
 */
export function useTripMoney(itinerary: Pick<Itinerary, 'homeCountry' | 'destinationCountries'>, extraCurrencies: CurrencyCode[] = []): TripMoney {
  const { rates, refreshRates, preferredCurrency, setPreferredCurrency } = useCurrency();
  const { home, local: locals } = tripCurrencies(itinerary);
  const places = tripPlaces(itinerary);
  const flagFor = (code: CurrencyCode) => {
    const country = [places.home, ...places.destinations].find((place) => currencyOfCountry(place) === code);
    return country ? countryFlag(country) : '💱';
  };

  const options = useMemo(
    () => [home, ...locals.filter((code) => rateBetween(home, code, rates) !== null)],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [home, locals.join(','), rates],
  );
  const display = preferredCurrency && options.includes(preferredCurrency) ? preferredCurrency : home;
  const extraKey = extraCurrencies.join(',');
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const labels = useMemo(() => currencyLabels([...options, ...extraCurrencies]), [options, extraKey]);

  const convert = useCallback(
    (value: number, from: CurrencyCode, to: CurrencyCode = display) => convertCurrency(value, from, to, rates) ?? 0,
    [display, rates],
  );

  return {
    home,
    local: locals[0] ?? home,
    options,
    display,
    setDisplay: setPreferredCurrency,
    rates,
    refreshRates,
    label: (code) => labels[code] ?? code,
    flag: flagFor,
    convert,
    amount: (value, code = display, decimals = 0) => formatAmount(value, code, decimals),
  };
}
