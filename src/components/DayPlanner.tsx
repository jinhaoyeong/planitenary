import { useId, useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, CalendarPlus, Minus, Plus, X } from 'lucide-react';
import type { DayPlan } from '../data';
import { countryFlag, countryName } from '../lib/countries';
import {
  addDays,
  fromIsoDate,
  longDayDate,
  MAX_PLANNED_DAYS,
  planDays,
  toIsoDate,
  type PlannedStop,
} from '../lib/tripCalendar';

const DEFAULT_STOP_DAYS = 3;

/**
 * Turns "where, from when, for how long" into days: a list of stops in order,
 * each a place and a number of days. Used to start a trip's plan and to add
 * days to the end of one.
 */
export function DayPlanner({ mode, firstDayNumber, defaultStart, firstCities, knownPlaces = [], countries, defaultCountry, onPlan, onCancel }: {
  /** start: the trip has no days yet. add: days go after the last one. */
  mode: 'start' | 'add';
  firstDayNumber: number;
  /** The date the new days start from, if known. */
  defaultStart: Date | null;
  /** Places to fill the first stops with, e.g. the trip's cities. */
  firstCities: string[];
  /** Places already in the trip, offered as one-tap stops so going back somewhere is easy. */
  knownPlaces?: string[];
  /** The countries days can be in; a choice is shown when there are several. */
  countries: string[];
  /** The country new stops start in, e.g. the last day's. */
  defaultCountry?: string;
  onPlan: (days: DayPlan[], startDate: string | null) => void;
  onCancel?: () => void;
}) {
  const id = useId();
  const [start, setStart] = useState(defaultStart ? toIsoDate(defaultStart) : '');
  const firstCountry = defaultCountry && countries.includes(defaultCountry) ? defaultCountry : countries[0];
  const [stops, setStops] = useState<PlannedStop[]>(() => {
    const cities = firstCities.filter(Boolean).slice(0, 6);
    return cities.length
      ? cities.map((city) => ({ city, days: cities.length > 2 ? 2 : DEFAULT_STOP_DAYS, country: firstCountry }))
      : [{ city: '', days: DEFAULT_STOP_DAYS, country: firstCountry }];
  });

  const total = stops.reduce((sum, stop) => sum + stop.days, 0);
  const startDate = fromIsoDate(start);
  const ready = stops.every((stop) => stop.city.trim()) && total > 0 && total <= MAX_PLANNED_DAYS;
  const room = MAX_PLANNED_DAYS - total;

  const summary = useMemo(() => {
    const days = `${total} ${total === 1 ? 'day' : 'days'}`;
    if (!startDate || total === 0) return days;
    return `${days} · ${longDayDate(startDate)} to ${longDayDate(addDays(startDate, total - 1))}`;
  }, [startDate, total]);

  const update = (index: number, change: Partial<PlannedStop>) =>
    setStops((current) => current.map((stop, position) => (position === index ? { ...stop, ...change } : stop)));

  const move = (index: number, by: -1 | 1) =>
    setStops((current) => {
      const target = index + by;
      if (target < 0 || target >= current.length) return current;
      const next = [...current];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });

  /** A stop in a place: a new one when empty, or a return to one already in the trip. */
  const addStop = (city = '') =>
    setStops((current) => {
      const lastCountry = current[current.length - 1]?.country ?? countries[0];
      const sameCountry = city ? current.find((stop) => stop.city.trim().toLowerCase() === city.toLowerCase())?.country : undefined;
      const last = current[current.length - 1];
      // An empty last stop is filled in rather than left behind.
      if (city && last && !last.city.trim()) {
        return current.map((stop, index) => (index === current.length - 1 ? { ...stop, city, country: sameCountry ?? stop.country } : stop));
      }
      return [...current, { city, days: Math.min(2, room), country: sameCountry ?? lastCountry }];
    });

  // Places that can be added again in one tap: the trip's and the ones listed here, except where the plan ends.
  const lastPlace = stops[stops.length - 1]?.city.trim().toLowerCase();
  const quickPlaces = Array.from(new Map(
    [...knownPlaces, ...stops.map((stop) => stop.city)]
      .map((place) => place.trim())
      .filter(Boolean)
      .map((place) => [place.toLowerCase(), place] as const),
  ).values()).filter((place) => place.toLowerCase() !== lastPlace).slice(0, 6);

  const known = Array.from(new Set([...knownPlaces, ...stops.map((stop) => stop.city)].map((place) => place.trim()).filter(Boolean)));
  const example = known.length >= 2 ? known.slice(0, 2) : ['Tokyo', 'Kyoto'];

  const route = stops.filter((stop) => stop.city.trim()).map((stop) => `${stop.city.trim()} ${stop.days}`).join(' → ');

  const submit = () => {
    if (!ready) return;
    const cleaned = stops.map((stop) => ({
      ...stop,
      city: stop.city.trim(),
      // A trip to one country needs no country on each day.
      country: countries.length > 1 ? stop.country : undefined,
    }));
    onPlan(planDays(cleaned, firstDayNumber, startDate), startDate ? toIsoDate(startDate) : null);
  };

  const label = 'text-xs font-bold uppercase tracking-wider';
  const muted = { color: 'var(--ink-muted)' };

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
      className="space-y-5"
    >
      <div className="space-y-2">
        <label htmlFor={`${id}-start`} className={label} style={muted}>
          {mode === 'start' ? 'First day' : 'The new days start on'}
        </label>
        <input
          id={`${id}-start`}
          type="date"
          value={start}
          onChange={(event) => setStart(event.target.value)}
          className="editorial-input"
        />
        <p className="text-xs" style={muted}>
          {mode === 'start' ? 'Not sure yet? Leave it empty and add dates later.' : 'Picked from the day after your last one.'}
        </p>
      </div>

      <fieldset className="space-y-3">
        <legend className={label} style={muted}>{mode === 'start' ? 'Where you’re going, in order' : 'Where'}</legend>
        <p className="text-xs" style={muted}>
          Add a place again to go back to it, e.g. {example[0]} → {example[1]} → {example[0]}.
        </p>
        {stops.map((stop, index) => (
          <div key={index} className="rounded-2xl border p-3 space-y-2" style={{ borderColor: 'var(--border)' }}>
            <div className="flex items-center gap-2">
              <input
                aria-label={`Stop ${index + 1} place`}
                value={stop.city}
                onChange={(event) => update(index, { city: event.target.value })}
                placeholder={index === 0 ? 'City or area, e.g. Tokyo' : 'Next place'}
                className="editorial-input flex-1"
                autoFocus={mode === 'add' && index === 0}
              />
              {stops.length > 1 && (
                <div className="flex items-center shrink-0">
                  <button
                    type="button"
                    onClick={() => move(index, -1)}
                    disabled={index === 0}
                    aria-label={`Move stop ${index + 1} earlier`}
                    className="p-2 disabled:opacity-30"
                    style={muted}
                  >
                    <ArrowUp className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => move(index, 1)}
                    disabled={index === stops.length - 1}
                    aria-label={`Move stop ${index + 1} later`}
                    className="p-2 disabled:opacity-30"
                    style={muted}
                  >
                    <ArrowDown className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setStops((current) => current.filter((_, position) => position !== index))}
                    aria-label={`Remove stop ${index + 1}`}
                    className="p-2"
                    style={muted}
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              {countries.length > 1 ? (
                <select
                  aria-label={`Stop ${index + 1} country`}
                  value={stop.country ?? countries[0]}
                  onChange={(event) => update(index, { country: event.target.value })}
                  className="editorial-select is-compact !w-auto"
                >
                  {countries.map((code) => (
                    <option key={code} value={code}>{countryFlag(code)} {countryName(code)}</option>
                  ))}
                </select>
              ) : <span />}
              <div className="flex items-center gap-2" role="group" aria-label={`Days in stop ${index + 1}`}>
                <button
                  type="button"
                  onClick={() => update(index, { days: Math.max(1, stop.days - 1) })}
                  disabled={stop.days <= 1}
                  aria-label="One day fewer"
                  className="w-9 h-9 rounded-full border inline-flex items-center justify-center disabled:opacity-40"
                  style={{ borderColor: 'var(--border)', color: 'var(--ink)' }}
                >
                  <Minus className="w-4 h-4" />
                </button>
                <span className="min-w-[4.5rem] text-center text-sm font-semibold tabular-nums" style={{ color: 'var(--ink)' }} aria-live="polite">
                  {stop.days} {stop.days === 1 ? 'day' : 'days'}
                </span>
                <button
                  type="button"
                  onClick={() => update(index, { days: stop.days + 1 })}
                  disabled={room <= 0}
                  aria-label="One day more"
                  className="w-9 h-9 rounded-full border inline-flex items-center justify-center disabled:opacity-40"
                  style={{ borderColor: 'var(--border)', color: 'var(--ink)' }}
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        ))}
        {room > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            {quickPlaces.map((place) => (
              <button
                key={place}
                type="button"
                onClick={() => addStop(place)}
                className="inline-flex items-center gap-1 rounded-full border px-3 py-1.5 text-xs font-semibold"
                style={{ borderColor: 'var(--border)', color: 'var(--ink)' }}
              >
                <Plus className="w-3.5 h-3.5" /> {place}
              </button>
            ))}
            <button
              type="button"
              onClick={() => addStop()}
              className="inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold"
              style={{ color: 'var(--accent)', backgroundColor: 'var(--accent-soft)' }}
            >
              <Plus className="w-3.5 h-3.5" /> New place
            </button>
          </div>
        )}
      </fieldset>

      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <div className="min-w-0">
          <p className="text-sm font-semibold" style={{ color: 'var(--ink)' }}>{summary}</p>
          {stops.length > 1 && route && <p className="text-xs mt-0.5 truncate" style={muted}>{route}</p>}
        </div>
        <div className="flex items-center gap-2">
          {onCancel && (
            <button type="button" onClick={onCancel} className="pill-btn pill-soft">Cancel</button>
          )}
          <button type="submit" disabled={!ready} className="pill-btn pill-primary inline-flex items-center gap-2 disabled:opacity-50">
            <CalendarPlus className="w-4 h-4" />
            {mode === 'start' ? `Make ${total} ${total === 1 ? 'day' : 'days'}` : `Add ${total} ${total === 1 ? 'day' : 'days'}`}
          </button>
        </div>
      </div>
    </form>
  );
}
