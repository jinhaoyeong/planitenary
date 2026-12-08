import { useState } from 'react';
import { ArrowRight, Check } from 'lucide-react';
import type { DayPlan } from '../data';
import { longDayDate, routeOf } from '../lib/tripCalendar';
import { placeColours } from '../lib/placeColours';
import { dayBefore, dayPlaces } from '../lib/dayRoute';

const NEW_PLACE = '__new-place__';

/**
 * Where the trip goes. Normally the stretches in order (Chongqing 3 → Chengdu 4
 * → Chongqing 2); while editing, every day with the place it's in, changed
 * with one tap so the trip can go back and forth as it likes.
 */
export function RouteEditor({ days, dates, places, editing, onSetPlace, onOpenDay }: {
  days: DayPlan[];
  /** Each day's calendar date, by day number, when it has one. */
  dates: Map<number, Date>;
  /** The places to choose from, in trip order. */
  places: string[];
  editing: boolean;
  onSetPlace: (index: number, place: string) => void;
  onOpenDay: (dayNumber: number) => void;
}) {
  const [typingFor, setTypingFor] = useState<number | null>(null);
  const [typed, setTyped] = useState('');
  const colourOf = placeColours(days);
  const legs = routeOf(days);
  /** Places each stretch goes to for the day: Nara from Osaka. */
  const dayTripsOf = (start: number, count: number) => {
    const places: string[] = [];
    days.slice(start, start + count).forEach((day) => {
      dayPlaces(day, dayBefore(days, day)).visits.forEach((place) => {
        if (!places.some((seen) => seen.toLowerCase() === place.toLowerCase())) places.push(place);
      });
    });
    return places;
  };

  if (!editing) {
    if (legs.length < 2 && dayTripsOf(0, days.length).length === 0) return null;
    return (
      <nav aria-label="Route" className="max-w-4xl mx-auto">
        <ol className="flex flex-wrap items-center justify-center gap-x-1.5 gap-y-2">
          {legs.map((leg, index) => (
            <li key={`${leg.city}-${leg.start}`} className="flex items-center gap-1.5">
              {index > 0 && <ArrowRight className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--ink-muted)' }} aria-hidden />}
              <button
                type="button"
                onClick={() => onOpenDay(days[leg.start].day)}
                className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold"
                style={{ borderColor: 'var(--border)', color: 'var(--ink)', backgroundColor: 'var(--bg-elevated)' }}
                title={`Days ${days[leg.start].day}–${days[leg.start + leg.count - 1].day}`}
              >
                <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: colourOf(leg.city) }} aria-hidden />
                {leg.city || 'No place yet'}
                <span style={{ color: 'var(--ink-muted)' }}>{leg.count} {leg.count === 1 ? 'day' : 'days'}</span>
                {dayTripsOf(leg.start, leg.count).map((place) => (
                  <span key={place} className="inline-flex items-center gap-1" style={{ color: colourOf(place) }} title={`Day trip to ${place}`}>
                    + {place}
                  </span>
                ))}
              </button>
            </li>
          ))}
        </ol>
      </nav>
    );
  }

  const choices = Array.from(new Set(places.map((place) => place.trim()).filter(Boolean)));

  const finishTyping = (index: number) => {
    if (typed.trim()) onSetPlace(index, typed.trim());
    setTypingFor(null);
    setTyped('');
  };

  return (
    <section className="max-w-7xl mx-auto rounded-3xl border p-4 md:p-5" style={{ borderColor: 'var(--border)', backgroundColor: 'var(--bg-elevated)' }}>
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
              style={{ borderColor: 'var(--border)', borderTop: `3px solid ${colourOf(day.city)}` }}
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
