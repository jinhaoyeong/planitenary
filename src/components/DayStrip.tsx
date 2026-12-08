import { useEffect, useRef } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { DayPlan } from '../data';

const sameCity = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/**
 * The days of the trip in one swipeable row, the open one centred. Each shows
 * its date, its number and the place it's in, coloured like the route.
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

  const arrowClass = 'hidden md:flex w-9 h-9 shrink-0 items-center justify-center rounded-full transition-opacity disabled:opacity-30';
  const arrowStyle = { border: '1.5px solid var(--border)', boxShadow: '0 3px 0 var(--border)', color: 'var(--ink)', backgroundColor: 'var(--bg-elevated)' };

  return (
    <div className="flex items-center gap-2">
      <button type="button" onClick={() => step(-1)} disabled={index <= 0} className={arrowClass} style={arrowStyle} aria-label="Previous day">
        <ChevronLeft className="w-4 h-4" />
      </button>
      <ol
        ref={rowRef}
        aria-label="Days"
        className="flex-1 flex gap-2 overflow-x-auto snap-x scroll-px-4 pt-1 pb-2 -mx-4 px-4 md:mx-0 md:px-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        style={{ maskImage: 'linear-gradient(to right, transparent, #000 1rem, #000 calc(100% - 1rem), transparent)' }}
      >
        {days.map((day, position) => {
          const selected = day.day === selectedDay;
          const today = day.day === todayDay;
          const date = dates.get(day.day);
          const moved = position > 0 && !sameCity(days[position - 1].city, day.city);
          return (
            <li key={day.day} className={moved ? 'pl-2 snap-start' : 'snap-start'}>
              <button
                type="button"
                data-day={day.day}
                onClick={() => onSelect(day.day)}
                aria-current={selected ? 'date' : undefined}
                className="w-[5.25rem] md:w-[6.25rem] rounded-2xl px-2.5 py-2 text-left transition-[transform,box-shadow] active:translate-y-0.5"
                // Like the buttons: a solid edge underneath, the open day in the accent.
                style={selected
                  ? {
                      backgroundColor: 'var(--accent)',
                      border: '1.5px solid var(--accent)',
                      color: 'var(--accent-ink)',
                      boxShadow: '0 3px 0 color-mix(in srgb, var(--accent) 60%, #2a0a00)',
                    }
                  : {
                      backgroundColor: 'var(--bg-elevated)',
                      border: `1.5px solid ${today ? 'var(--accent)' : 'var(--border)'}`,
                      color: 'var(--ink)',
                      boxShadow: '0 3px 0 var(--border)',
                    }}
              >
                <span
                  className="block font-display text-[10px] uppercase tracking-[0.12em] truncate"
                  style={{ color: selected ? 'inherit' : today ? 'var(--accent)' : 'var(--ink-muted)', opacity: selected ? 0.85 : 1 }}
                >
                  {today ? 'Today' : date ? date.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric' }) : day.date || '—'}
                </span>
                <span className="block font-display text-base md:text-lg leading-tight mt-0.5">Day {day.day}</span>
                <span className="flex items-center gap-1 mt-1 text-[11px] font-semibold truncate" style={{ opacity: selected ? 0.9 : 1, color: selected ? 'inherit' : 'var(--ink-muted)' }}>
                  <span
                    className="w-1.5 h-1.5 rounded-full shrink-0"
                    style={{ backgroundColor: selected ? 'currentColor' : colourOf(day.city) }}
                    aria-hidden
                  />
                  <span className="truncate">{day.city || 'No place'}</span>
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
