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
              {/* A tear-off calendar page: a band in the place's colour, then the day. */}
              <button
                type="button"
                data-day={day.day}
                onClick={() => onSelect(day.day)}
                aria-current={selected ? 'date' : undefined}
                aria-label={`Day ${day.day}${label ? `, ${label}` : ''}${day.city ? `, ${day.city}` : ''}`}
                className="relative block w-[4.6rem] md:w-[5.4rem] rounded-2xl overflow-hidden text-center transition-[transform,box-shadow] duration-200 active:translate-y-0.5"
                // The open day is picked up like a sticker: outlined in ink and tilted.
                style={selected
                  ? {
                      backgroundColor: 'var(--bg-elevated)',
                      border: '2px solid var(--ink)',
                      boxShadow: '0 3px 0 var(--ink)',
                      color: 'var(--ink)',
                      transform: 'rotate(-3deg) translateY(-1px)',
                    }
                  : {
                      backgroundColor: 'var(--bg-elevated)',
                      border: `1.5px solid ${today ? 'var(--accent)' : 'var(--border)'}`,
                      boxShadow: `0 3px 0 ${today ? 'color-mix(in srgb, var(--accent) 45%, var(--border))' : 'var(--border)'}`,
                      color: 'var(--ink)',
                    }}
              >
                <span
                  className="relative flex items-center justify-center h-6 md:h-7 px-1 font-display text-[10px] md:text-[11px] uppercase tracking-[0.1em] truncate"
                  style={{ backgroundColor: colourOf(day.city), color: 'var(--accent-ink)' }}
                >
                  <span aria-hidden className="absolute left-1.5 top-1/2 -translate-y-1/2 w-1 h-1 rounded-full" style={{ backgroundColor: 'var(--bg-elevated)', opacity: 0.7 }} />
                  {today ? 'Today' : label || '—'}
                  <span aria-hidden className="absolute right-1.5 top-1/2 -translate-y-1/2 w-1 h-1 rounded-full" style={{ backgroundColor: 'var(--bg-elevated)', opacity: 0.7 }} />
                </span>
                <span aria-hidden className="block pt-1.5 font-display text-[9px] uppercase tracking-[0.18em]" style={{ color: 'var(--ink-muted)' }}>Day</span>
                <span aria-hidden className="block font-display text-[1.65rem] md:text-[1.9rem] leading-none" style={{ color: selected ? 'var(--accent)' : 'var(--ink)' }}>
                  {String(day.day).padStart(2, '0')}
                </span>
                <span aria-hidden className="block px-1.5 pt-1 pb-2 text-[10px] md:text-[11px] font-bold truncate" style={{ color: 'var(--ink-muted)' }}>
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
