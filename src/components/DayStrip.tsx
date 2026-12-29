import { useEffect, useRef } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { DayPlan } from '../data';

const sameCity = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/**
 * The days of the trip in one swipeable row, the open one centred. Each is a
 * little calendar page: its date on a band in the place's colour, its number,
 * and the place it's in.
 */
export function DayStrip({ days, dates, selectedDay, todayDay, colourOf, onSelect }: {
  days: DayPlan[];
  /** Each day's calendar date, by day number, when it has one. */
  dates: Map<number, Date>;
  selectedDay: number;
  todayDay: number | null;
  colourOf: (city: string) => string;
  onSelect: (day: number) => void;
}) {
  const rowRef = useRef<HTMLOListElement | null>(null);
  const index = days.findIndex((day) => day.day === selectedDay);

  // Keep the open day in view, centred, without moving the page up or down.
  useEffect(() => {
    const row = rowRef.current;
    const chip = row?.querySelector<HTMLElement>(`[data-day="${selectedDay}"]`);
    if (!row || !chip) return;
    const left = chip.offsetLeft - row.clientWidth / 2 + chip.clientWidth / 2;
    row.scrollTo({ left: Math.max(0, left), behavior: 'smooth' });
  }, [selectedDay]);

  const step = (by: number) => {
    const next = days[index + by];
    if (next) onSelect(next.day);
  };

  const arrowClass = 'glass hidden md:flex w-10 h-10 shrink-0 items-center justify-center rounded-xl transition-opacity disabled:opacity-30';
  const arrowStyle = { color: 'var(--ink)' };

  return (
    <div className="flex items-center gap-2">
      <button type="button" onClick={() => step(-1)} disabled={index <= 0} className={arrowClass} style={arrowStyle} aria-label="Previous day">
        <ChevronLeft className="w-4 h-4" />
      </button>
      <ol
        ref={rowRef}
        aria-label="Days"
        className="flex-1 flex gap-2 overflow-x-auto snap-x scroll-px-4 pt-2 pb-3 -mx-4 px-4 md:mx-0 md:px-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        style={{ maskImage: 'linear-gradient(to right, transparent, #000 1rem, #000 calc(100% - 1rem), transparent)' }}
      >
        {days.map((day, position) => {
          const selected = day.day === selectedDay;
          const today = day.day === todayDay;
          const date = dates.get(day.day);
          const moved = position > 0 && !sameCity(days[position - 1].city, day.city);
          const label = date ? date.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric' }) : day.date;
          return (
            <li key={day.day} className={moved ? 'pl-2 snap-start' : 'snap-start'}>
              {/* The weekday in the place's colour, the date large, the place beneath. Today is yellow. */}
              <button
                type="button"
                data-day={day.day}
                onClick={() => onSelect(day.day)}
                aria-current={selected ? 'date' : undefined}
                aria-label={`Day ${day.day}${label ? `, ${label}` : ''}${day.city ? `, ${day.city}` : ''}`}
                className={`relative flex flex-col items-center w-20 md:w-[5.25rem] rounded-2xl px-1 pt-2.5 pb-2 text-center transition-[transform,background-color] duration-200 active:scale-95 ${selected ? 'tone-accent' : today ? 'tone-sun' : ''}`}
                style={{
                  border: '2px solid var(--outline)',
                  ...(selected
                    ? { backgroundColor: 'var(--accent)', color: 'var(--accent-ink)', boxShadow: '3px 3px 0 var(--cast)' }
                    : today
                      ? { backgroundColor: 'var(--sun)', color: '#141014' }
                      : { backgroundColor: 'var(--surface)', color: 'var(--ink)' }),
                }}
              >
                <span
                  aria-hidden
                  className="text-xs font-bold leading-none"
                  style={{ color: selected || today ? 'inherit' : colourOf(day.city) }}
                >
                  {today ? 'Today' : date ? date.toLocaleDateString(undefined, { weekday: 'short' }) : 'Day'}
                </span>
                <span aria-hidden className="font-display text-2xl md:text-[1.7rem] leading-none mt-1.5 tabular-nums">
                  {date ? date.getDate() : day.day}
                </span>
                <span aria-hidden className="max-w-full px-0.5 mt-1.5 text-[11px] font-semibold leading-tight truncate" style={{ color: selected || today ? 'inherit' : 'var(--ink-muted)' }}>
                  {day.city || 'No place'}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
      <button type="button" onClick={() => step(1)} disabled={index >= days.length - 1} className={arrowClass} style={arrowStyle} aria-label="Next day">
        <ChevronRight className="w-4 h-4" />
      </button>
    </div>
  );
}
