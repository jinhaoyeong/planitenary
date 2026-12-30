import { Fragment, useState } from 'react';
import { ArrowRight, Check } from 'lucide-react';
import type { DayPlan } from '../data';
import { longDayDate, routeOf } from '../lib/tripCalendar';
import { placeColours } from '../lib/placeColours';
import { dayBefore, dayPlaces } from '../lib/dayRoute';
import { listPlaces } from '../lib/trips';

const NEW_PLACE = '__new-place__';

/** Places a stretch of days goes to for the day: Nara from Osaka. */
function dayTripsOf(days: DayPlan[], start: number, count: number) {
  const places: string[] = [];
  days.slice(start, start + count).forEach((day) => {
    dayPlaces(day, dayBefore(days, day)).visits.forEach((place) => {
      if (!places.some((seen) => seen.toLowerCase() === place.toLowerCase())) places.push(place);
    });
  });
  return places;
}

/**
 * The trip in a line: "6 days: 3 in Osaka → 1 in Kyoto → 2 in Osaka", each
 * stretch opening its first day, or "6 days in Osaka" when it stays put.
 */
export function RouteSentence({ days, places, onOpenDay }: {
  days: DayPlan[];
  /** The trip's places, for a trip that stays in one. */
  places: string[];
  onOpenDay: (dayNumber: number) => void;
}) {
  const colourOf = placeColours(days);
  const legs = routeOf(days);
  const length = `${days.length} ${days.length === 1 ? 'day' : 'days'}`;

  if (legs.length < 2 && dayTripsOf(days, 0, days.length).length === 0) {
    return <>{length} in <span className="font-semibold" style={{ color: 'var(--ink)' }}>{listPlaces(places)}</span>.</>;
  }
  return (
    <>
      {length}:{' '}
      {legs.map((leg, index) => (
        // Each arrow stays with the place it leads to, so a line never ends on one.
        <Fragment key={`${leg.city}-${leg.start}`}>
          {index > 0 && ' '}
          <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
            {index > 0 && <ArrowRight className="w-3.5 h-3.5 shrink-0" aria-hidden />}
            <button
              type="button"
              onClick={() => onOpenDay(days[leg.start].day)}
              className="inline-flex items-center gap-1 min-h-9 rounded-full hover:underline decoration-2 underline-offset-4"
              title={`Days ${days[leg.start].day}–${days[leg.start + leg.count - 1].day}`}
            >
              <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: colourOf(leg.city) }} aria-hidden />
              <span>
                {leg.count} in <span className="font-semibold" style={{ color: 'var(--ink)' }}>{leg.city || 'no place yet'}</span>
              </span>
              {dayTripsOf(days, leg.start, leg.count).map((place) => (
                <span key={place} className="font-semibold" style={{ color: colourOf(place) }} title={`Day trip to ${place}`}>
                  + {place}
                </span>
              ))}
            </button>
          </span>
        </Fragment>
      ))}
    </>
  );
}

/**
 * Every day with the place it's in, changed with one tap so the trip can go
 * back and forth as it likes. Shown while editing the plan.
 */
export function RouteEditor({ days, dates, places, onSetPlace }: {
  days: DayPlan[];
  /** Each day's calendar date, by day number, when it has one. */
  dates: Map<number, Date>;
  /** The places to choose from, in trip order. */
  places: string[];
  onSetPlace: (index: number, place: string) => void;
}) {
  const [typingFor, setTypingFor] = useState<number | null>(null);
  const [typed, setTyped] = useState('');
  const colourOf = placeColours(days);

  const choices = Array.from(new Set(places.map((place) => place.trim()).filter(Boolean)));

  const finishTyping = (index: number) => {
    if (typed.trim()) onSetPlace(index, typed.trim());
    setTypingFor(null);
    setTyped('');
  };

  return (
    <section className="max-w-7xl mx-auto rounded-3xl border p-4 md:p-5" style={{ borderColor: 'var(--outline)', backgroundColor: 'var(--bg-elevated)' }}>
      <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
        <h3 className="text-sm font-bold" style={{ color: 'var(--ink)' }}>Where you are each day</h3>
        <p className="text-xs" style={{ color: 'var(--ink-muted)' }}>
          Change any day’s place. Going back somewhere is fine. Day titles you haven’t written yourself follow along.
        </p>
      </div>
      <ol className="flex gap-2 overflow-x-auto pb-1 -mx-1 px-1 snap-x">
        {days.map((day, index) => {
          const date = dates.get(day.day);
          const moved = index > 0 && days[index - 1].city.trim().toLowerCase() !== day.city.trim().toLowerCase();
          return (
            <li
              key={day.day}
              className="snap-start shrink-0 w-[8.5rem] rounded-2xl border p-2.5"
              style={{ borderColor: 'var(--outline)', borderTop: `3px solid ${colourOf(day.city)}` }}
            >
              <div className="text-xs font-bold" style={{ color: 'var(--ink)' }}>Day {day.day}</div>
              <div className="text-[11px] mb-2" style={{ color: 'var(--ink-muted)' }}>
                {date ? longDayDate(date) : day.date || 'No date'}
                {moved && <span className="ml-1 font-semibold" style={{ color: 'var(--accent)' }}>· moving</span>}
              </div>
              {typingFor === index ? (
                <form
                  className="flex items-center gap-1"
                  onSubmit={(event) => {
                    event.preventDefault();
                    finishTyping(index);
                  }}
                >
                  <input
                    autoFocus
                    value={typed}
                    onChange={(event) => setTyped(event.target.value)}
                    onBlur={() => finishTyping(index)}
                    placeholder="Place"
                    aria-label={`New place for day ${day.day}`}
                    className="editorial-input is-compact w-full min-w-0"
                  />
                  <button type="submit" aria-label="Use this place" className="p-1 shrink-0" style={{ color: 'var(--accent)' }}>
                    <Check className="w-4 h-4" />
                  </button>
                </form>
              ) : (
                <select
                  value={day.city.trim()}
                  aria-label={`Place for day ${day.day}`}
                  onChange={(event) => {
                    if (event.target.value === NEW_PLACE) {
                      setTyped('');
                      setTypingFor(index);
                    } else {
                      onSetPlace(index, event.target.value);
                    }
                  }}
                  className="editorial-select is-compact w-full"
                >
                  {!choices.includes(day.city.trim()) && <option value={day.city.trim()}>{day.city.trim() || 'Choose…'}</option>}
                  {choices.map((place) => (
                    <option key={place} value={place}>{place}</option>
                  ))}
                  <option value={NEW_PLACE}>Somewhere else…</option>
                </select>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
