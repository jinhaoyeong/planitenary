import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { Reorder, useDragControls } from 'framer-motion';
import { CalendarPlus, CornerDownLeft, GripVertical, Minus, Plus, X } from 'lucide-react';
import type { DayPlan } from '../data';
import { countryFlag, countryName } from '../lib/countries';
import {
  addDays,
  fromIsoDate,
  longDayDate,
  MAX_PLANNED_DAYS,
  planDays,
  splitPlaces,
  toIsoDate,
  type PlannedStop,
} from '../lib/tripCalendar';
import { hapticTap } from '../lib/haptics';

const DEFAULT_STOP_DAYS = 3;
const NEXT_STOP_DAYS = 2;

/** A stop on the form, with an id that stays with it as it is moved about. */
interface Stop extends PlannedStop {
  id: number;
}

let lastStopId = 0;
const newStop = (stop: PlannedStop): Stop => ({ ...stop, id: (lastStopId += 1) });

/** Stops with every box of several places split into one stop each. */
function withPlacesSplit(stops: Stop[]): Stop[] {
  return stops.flatMap((stop) => {
    const places = splitPlaces(stop.city);
    if (places.length <= 1) return [stop];
    return places.map((city, index) => (index === 0 ? { ...stop, city } : newStop({ ...stop, city, days: NEXT_STOP_DAYS })));
  });
}

/**
 * One place on the list. Its number is the handle: drag it to move the place,
 * or focus it and use the up and down arrow keys.
 */
function StopRow({ stop, number, named, movable, onMove, onDragDone, handleRef, children, footer }: {
  stop: Stop;
  number: number;
  named: boolean;
  movable: boolean;
  onMove: (by: -1 | 1) => void;
  onDragDone: () => void;
  handleRef: (element: HTMLButtonElement | null) => void;
  children: ReactNode;
  footer: ReactNode;
}) {
  const controls = useDragControls();
  const [dragging, setDragging] = useState(false);
  const badge = (
    <span
      aria-hidden
      className="w-7 h-7 shrink-0 rounded-full inline-flex items-center justify-center font-display text-sm"
      style={{ backgroundColor: named ? 'var(--accent)' : 'var(--accent-soft)', color: named ? 'var(--accent-ink)' : 'var(--accent)' }}
    >
      {number}
    </span>
  );

  return (
    <Reorder.Item
      as="li"
      value={stop.id}
      dragListener={false}
      dragControls={controls}
      onDragStart={() => {
        setDragging(true);
        hapticTap();
      }}
      onDragEnd={() => {
        setDragging(false);
        onDragDone();
      }}
      whileDrag={{ scale: 1.02 }}
      className="relative rounded-2xl p-3 space-y-2.5"
      style={{
        border: `2px solid ${dragging ? 'var(--accent)' : 'var(--outline)'}`,
        backgroundColor: 'var(--bg-elevated)',
        boxShadow: dragging ? 'var(--shadow-lift)' : 'none',
      }}
    >
      <div className="flex items-center gap-2">
        {movable ? (
          <button
            ref={handleRef}
            type="button"
            aria-label={`Place ${number}${stop.city.trim() ? `, ${stop.city.trim()}` : ''}. Drag to move it, or use the up and down arrow keys.`}
            title="Drag to move"
            onPointerDown={(event) => {
              event.preventDefault();
              controls.start(event);
            }}
            onKeyDown={(event) => {
              if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
              event.preventDefault();
              onMove(event.key === 'ArrowUp' ? -1 : 1);
            }}
            className="-ml-1.5 shrink-0 inline-flex items-center rounded-full py-1.5 pl-0.5 pr-1 cursor-grab active:cursor-grabbing select-none"
            style={{ touchAction: 'none', color: 'var(--ink-muted)' }}
          >
            <GripVertical className="w-4 h-4" />
            {badge}
          </button>
        ) : badge}
        {children}
      </div>
      {footer}
    </Reorder.Item>
  );
}

/**
 * Turns "where, for how long, from when" into days: a list of stops in
 * order, each a place and a number of days. Used to start a trip's plan and
 * to add days to the end of one.
 */
export function DayPlanner({ mode, firstDayNumber, defaultStart, firstCities, knownPlaces = [], countries, defaultCountry, onPlan, onPlacesTyped, onCancel }: {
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
  /** Hears which places are on the form, a moment after they were typed. */
  onPlacesTyped?: (places: string[]) => void;
  onCancel?: () => void;
}) {
  const id = useId();
  const [start, setStart] = useState(defaultStart ? toIsoDate(defaultStart) : '');
  const firstCountry = defaultCountry && countries.includes(defaultCountry) ? defaultCountry : countries[0];
  const [stops, setStops] = useState<Stop[]>(() => {
    const cities = firstCities.filter(Boolean).slice(0, 6);
    return cities.length
      ? cities.map((city) => newStop({ city, days: cities.length > 2 ? 2 : DEFAULT_STOP_DAYS, country: firstCountry }))
      : [newStop({ city: '', days: DEFAULT_STOP_DAYS, country: firstCountry })];
  });
  const [problem, setProblem] = useState('');
  /** Said to screen readers when a place moves. */
  const [moved, setMoved] = useState('');
  const placeInputs = useRef<(HTMLInputElement | null)[]>([]);
  const handles = useRef(new Map<number, HTMLButtonElement>());
  /** A place box to move the cursor to once the stops just changed are on the page. */
  const focusAfterChange = useRef<number | null>(null);
  /** The stop whose handle keeps the focus once it has been moved with the keys. */
  const handleAfterChange = useRef<number | null>(null);

  useEffect(() => {
    if (focusAfterChange.current !== null) {
      placeInputs.current[focusAfterChange.current]?.focus();
      focusAfterChange.current = null;
    }
    if (handleAfterChange.current !== null) {
      handles.current.get(handleAfterChange.current)?.focus();
      handleAfterChange.current = null;
    }
  }, [stops]);

  const typed = JSON.stringify(stops.flatMap((stop) => splitPlaces(stop.city)));
  useEffect(() => {
    if (!onPlacesTyped) return;
    const wait = window.setTimeout(() => onPlacesTyped(JSON.parse(typed) as string[]), 700);
    return () => window.clearTimeout(wait);
  }, [typed, onPlacesTyped]);

  // Rows left empty are skipped, so they never hold the plan up.
  const named = stops.filter((stop) => stop.city.trim());
  const total = named.reduce((sum, stop) => sum + stop.days, 0);
  const startDate = fromIsoDate(start);
  const room = MAX_PLANNED_DAYS - total;

  const length = `${total} ${total === 1 ? 'day' : 'days'}`;
  const summary = total === 0
    ? 'No places yet'
    : startDate ? `${length} · ${longDayDate(startDate)} to ${longDayDate(addDays(startDate, total - 1))}` : length;

  const update = (index: number, change: Partial<PlannedStop>) => {
    setProblem('');
    setStops((current) => current.map((stop, position) => (position === index ? { ...stop, ...change } : stop)));
  };

  const sayWhere = (list: Stop[], id: number) => {
    const position = list.findIndex((stop) => stop.id === id);
    const place = list[position]?.city.trim() || 'The empty place';
    setMoved(`${place} is now place ${position + 1} of ${list.length}.`);
  };

  /** Moves a stop one place up or down the list, keeping the keyboard on it. */
  const move = (index: number, by: -1 | 1) => {
    const target = index + by;
    if (target < 0 || target >= stops.length) return;
    const next = [...stops];
    [next[index], next[target]] = [next[target], next[index]];
    handleAfterChange.current = stops[index].id;
    setStops(next);
    sayWhere(next, stops[index].id);
  };

  /** The stops in the order they were dragged into. */
  const reorder = (ids: number[]) =>
    setStops((current) => {
      const next = ids.map((stopId) => current.find((stop) => stop.id === stopId)).filter((stop): stop is Stop => Boolean(stop));
      return next.length === current.length ? next : current;
    });

  /** Splits a box that holds several places into a stop each; says how many stops it became. */
  const settlePlace = (index: number) => {
    const places = splitPlaces(stops[index]?.city ?? '');
    if (places.length > 1) {
      setStops((current) => [...current.slice(0, index), ...withPlacesSplit([current[index]]), ...current.slice(index + 1)]);
    }
    return Math.max(1, places.length);
  };

  /** A stop in a place: a return to one already in the trip, or an empty one to type in. */
  const addStop = (city = '') => {
    setProblem('');
    const last = stops[stops.length - 1];
    // An empty last row is used rather than a second one added below it.
    if (last && !last.city.trim()) {
      if (city) {
        const sameCountry = stops.find((stop) => stop.city.trim().toLowerCase() === city.toLowerCase())?.country;
        update(stops.length - 1, { city, country: sameCountry ?? last.country });
      } else {
        placeInputs.current[stops.length - 1]?.focus();
      }
      return;
    }
    const sameCountry = city ? stops.find((stop) => stop.city.trim().toLowerCase() === city.toLowerCase())?.country : undefined;
    if (!city) focusAfterChange.current = stops.length;
    setStops((current) => [...current, newStop({ city, days: Math.max(1, Math.min(NEXT_STOP_DAYS, room)), country: sameCountry ?? last?.country ?? countries[0] })]);
  };

  // Places that can be added again in one tap: the trip's and the ones listed here, except where the plan ends.
  const lastPlace = named[named.length - 1]?.city.trim().toLowerCase();
  const listedHere = new Set(named.map((stop) => stop.city.trim().toLowerCase()));
  const quickPlaces = Array.from(new Map(
    [...knownPlaces, ...named.map((stop) => stop.city)]
      .map((place) => place.trim())
      .filter(Boolean)
      .map((place) => [place.toLowerCase(), place] as const),
  ).values()).filter((place) => place.toLowerCase() !== lastPlace).slice(0, 6);

  const route = named.map((stop) => `${stop.city.trim()} ${stop.days}`).join(' → ');

  const submit = () => {
    const ready = withPlacesSplit(stops)
      .map((stop) => ({ ...stop, city: stop.city.trim() }))
      .filter((stop) => stop.city);
    if (ready.length === 0) {
      setProblem(mode === 'start' ? 'Type where you’re going first.' : 'Type where the new days are.');
      placeInputs.current[0]?.focus();
      return;
    }
    const days = ready.reduce((sum, stop) => sum + stop.days, 0);
    if (days > MAX_PLANNED_DAYS) {
      setProblem(`That’s ${days} days. Plan up to ${MAX_PLANNED_DAYS} at a time.`);
      return;
    }
    // A trip to one country needs no country on each day.
    const cleaned = ready.map((stop) => ({ ...stop, country: countries.length > 1 ? stop.country : undefined }));
    onPlan(planDays(cleaned, firstDayNumber, startDate), startDate ? toIsoDate(startDate) : null);
  };

  const label = 'text-xs font-bold uppercase tracking-wider';
  const muted = { color: 'var(--ink-muted)' };
  const stepper = 'w-10 h-10 rounded-full inline-flex items-center justify-center disabled:opacity-40';
  const stepperStyle = { border: '1px solid var(--outline)', color: 'var(--ink)', backgroundColor: 'var(--bg-elevated)' };

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
      className="space-y-6"
    >
      <fieldset className="space-y-3">
        <legend className="w-full flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
          <span className={label} style={muted}>{mode === 'start' ? 'Places, in the order you’ll go' : 'Where'}</span>
          {stops.length > 1 && (
            <span className="inline-flex items-center gap-1 text-xs" style={muted}>
              <GripVertical className="w-3.5 h-3.5" aria-hidden /> Drag the numbers to reorder
            </span>
          )}
        </legend>
        <Reorder.Group as="ol" axis="y" values={stops.map((stop) => stop.id)} onReorder={reorder} className="space-y-2.5">
          {stops.map((stop, index) => (
            <StopRow
              key={stop.id}
              stop={stop}
              number={index + 1}
              named={Boolean(stop.city.trim())}
              movable={stops.length > 1}
              onMove={(by) => move(index, by)}
              onDragDone={() => sayWhere(stops, stop.id)}
              handleRef={(element) => {
                if (element) handles.current.set(stop.id, element);
                else handles.current.delete(stop.id);
              }}
              footer={(
                <div className="flex flex-wrap items-center justify-between gap-2 pl-9">
                  {countries.length > 1 ? (
                    <select
                      aria-label={`Place ${index + 1} country`}
                      value={stop.country ?? countries[0]}
                      onChange={(event) => update(index, { country: event.target.value })}
                      className="editorial-select is-compact !w-auto"
                    >
                      {countries.map((code) => (
                        <option key={code} value={code}>{countryFlag(code)} {countryName(code)}</option>
                      ))}
                    </select>
                  ) : (
                    <span className="text-xs font-semibold" style={muted}>Days here</span>
                  )}
                  <div className="flex items-center gap-2" role="group" aria-label={`Days in place ${index + 1}`}>
                    <button type="button" onClick={() => update(index, { days: Math.max(1, stop.days - 1) })} disabled={stop.days <= 1} aria-label="One day fewer" className={stepper} style={stepperStyle}>
                      <Minus className="w-4 h-4" />
                    </button>
                    <span className="min-w-[4.25rem] text-center text-sm font-bold tabular-nums" style={{ color: 'var(--ink)' }} aria-live="polite">
                      {stop.days} {stop.days === 1 ? 'day' : 'days'}
                    </span>
                    <button type="button" onClick={() => update(index, { days: stop.days + 1 })} disabled={room <= 0} aria-label="One day more" className={stepper} style={stepperStyle}>
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}
            >
              <input
                ref={(element) => { placeInputs.current[index] = element; }}
                aria-label={`Place ${index + 1}`}
                value={stop.city}
                onChange={(event) => update(index, { city: event.target.value })}
                onBlur={() => settlePlace(index)}
                onKeyDown={(event) => {
                  if (event.key !== 'Enter') return;
                  // Return goes on to the next box; only the button makes the days.
                  event.preventDefault();
                  const became = settlePlace(index);
                  const next = index + became;
                  if (next >= stops.length + became - 1) event.currentTarget.blur();
                  else if (became > 1) focusAfterChange.current = next;
                  else placeInputs.current[next]?.focus();
                }}
                enterKeyHint={index < stops.length - 1 ? 'next' : 'done'}
                autoComplete="off"
                placeholder={index === 0 ? 'A city or area, e.g. Tokyo' : 'Next place'}
                className="editorial-input flex-1 min-w-0"
                autoFocus={mode === 'add' && index === 0}
              />
              {stops.length > 1 && (
                <button
                  type="button"
                  onClick={() => setStops((current) => current.filter((entry) => entry.id !== stop.id))}
                  aria-label={`Remove place ${index + 1}`}
                  className="p-1.5 -mr-1 shrink-0"
                  style={muted}
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </StopRow>
          ))}
        </Reorder.Group>
        <p className="sr-only" aria-live="polite">{moved}</p>
        {room > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={() => addStop()} className="pill-btn pill-sm pill-soft">
              <Plus className="w-4 h-4" /> Add another place
            </button>
            {quickPlaces.map((place) => (
              <button
                key={place}
                type="button"
                onClick={() => addStop(place)}
                className="inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold"
                style={{ border: '1px solid var(--outline)', color: 'var(--ink)' }}
              >
                {listedHere.has(place.toLowerCase()) ? <CornerDownLeft className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                {listedHere.has(place.toLowerCase()) ? `Back to ${place}` : place}
              </button>
            ))}
          </div>
        )}
      </fieldset>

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

      <div className="flex flex-wrap items-center justify-between gap-3 pt-1" style={{ borderTop: '1.5px dashed var(--border)', paddingTop: '1rem' }}>
        <div className="min-w-0">
          <p className="text-sm font-bold" style={{ color: 'var(--ink)' }}>{summary}</p>
          {named.length > 1 && <p className="text-xs mt-0.5 truncate" style={muted}>{route}</p>}
        </div>
        <div className="flex items-center gap-2">
          {onCancel && (
            <button type="button" onClick={onCancel} className="pill-btn pill-soft">Cancel</button>
          )}
          <button type="submit" className="pill-btn pill-primary inline-flex items-center gap-2" aria-describedby={problem ? `${id}-problem` : undefined}>
            <CalendarPlus className="w-4 h-4" />
            {total === 0
              ? (mode === 'start' ? 'Make my days' : 'Add days')
              : mode === 'start' ? `Make ${total} ${total === 1 ? 'day' : 'days'}` : `Add ${total} ${total === 1 ? 'day' : 'days'}`}
          </button>
        </div>
        {problem && (
          <p id={`${id}-problem`} role="alert" className="w-full text-sm font-semibold" style={{ color: 'var(--accent)' }}>{problem}</p>
        )}
      </div>
    </form>
  );
}
