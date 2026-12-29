import { useEffect, useRef } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { DayPlan } from '../data';

const sameCity = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/**
 * The days of the trip in one swipeable row, the open one centred: each with
 * its weekday, its date and the place it's in.
 */
export function DayStrip({ days, dates, selectedDay, todayDay, onSelect }: {
  days: DayPlan[];
  /** Each day's calendar date, by day number, when it has one. */
  dates: Map<number, Date>;
  selectedDay: number;
  todayDay: number | null;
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

  const arrowClass = 'hidden md:flex w-10 h-10 shrink-0 items-center justify-center rounded-xl transition-opacity disabled:opacity-30';
  const arrowStyle = { color: 'var(--ink)', backgroundColor: 'var(--surface)' };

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
              {/* The weekday, the date large, and the place beneath. The open day is pink. */}
              <button
                type="button"
                data-day={day.day}
                onClick={() => onSelect(day.day)}
                aria-current={selected ? 'date' : undefined}
                aria-label={`Day ${day.day}${label ? `, ${label}` : ''}${day.city ? `, ${day.city}` : ''}`}
                className="flex flex-col items-center w-[4.6rem] rounded-2xl px-1 pt-2.5 pb-2 text-center transition-[transform,background-color] duration-200 active:scale-95"
                style={selected
                  ? { backgroundColor: 'var(--accent)', color: 'var(--accent-ink)' }
                  : { backgroundColor: 'var(--surface)', color: 'var(--ink)' }}
              >
                <span aria-hidden className="text-[13px] font-semibold leading-none" style={{ color: selected ? 'inherit' : today ? 'var(--accent)' : 'var(--ink-muted)' }}>
                  {today ? 'Today' : date ? date.toLocaleDateString(undefined, { weekday: 'short' }) : 'Day'}
                </span>
                <span aria-hidden className="text-2xl font-bold leading-none mt-1.5 tabular-nums" style={{ letterSpacing: '-0.03em' }}>
                  {date ? date.getDate() : day.day}
                </span>
                <span aria-hidden className="max-w-full px-0.5 mt-1.5 text-xs font-medium leading-tight truncate" style={{ color: selected ? 'inherit' : 'var(--ink-muted)' }}>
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
