import { ArrowRight, MapPin, Train } from 'lucide-react';
import type { DayPlan } from '../data';
import type { DayCover } from '../hooks/useDayCovers';
import { dayPlaces, timeOrder } from '../lib/dayRoute';

/** How many stops a card lists before it says how many more there are. */
const STOPS_SHOWN = 3;

/**
 * One day on the trip's front page: its picture, its date on a sticker, its
 * name and the first few stops, so the day can be told at a glance. The whole
 * card opens the day.
 */
export function DayCard({ day, before, date, today, colour, cover, flag, onOpen }: {
  day: DayPlan;
  /** The day before it, to tell a day that moves from one that stays. */
  before: DayPlan | null;
  date: Date | undefined;
  today: boolean;
  /** The colour of the day's place. */
  colour: string;
  cover: DayCover | undefined;
  /** The day's country, on a trip that visits more than one. */
  flag?: { symbol: string; name: string };
  onOpen: () => void;
}) {
  const stops = timeOrder(day.activities).map((index) => day.activities[index]);
  const more = stops.length - STOPS_SHOWN;
  const { route, isDayTrip } = dayPlaces(day, before);
  const dateText = date
    ? date.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })
    : day.date;

  return (
    <article className="editorial-card card-press group relative w-full h-full flex md:flex-col overflow-hidden">
      <div
        className="relative w-[6.75rem] sm:w-40 md:w-full md:aspect-[16/10] shrink-0 overflow-hidden border-r-2 md:border-r-0 md:border-b-2"
        style={{ backgroundColor: colour, borderColor: 'var(--outline)' }}
      >
        {cover ? (
          <img
            src={cover.url}
            alt=""
            loading="lazy"
            decoding="async"
            className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 md:group-hover:scale-105"
          />
        ) : (
          // No picture: the place's colour, with the date large.
          <span
            aria-hidden="true"
            className="absolute inset-0 flex items-center justify-center font-display text-5xl md:text-7xl"
            style={{
              color: 'var(--accent-ink)',
              backgroundImage: 'radial-gradient(rgba(255,255,255,0.28) 1.5px, transparent 1.5px)',
              backgroundSize: '14px 14px',
            }}
          >
            {date ? date.getDate() : day.day}
          </span>
        )}
      </div>

      <div className="min-w-0 flex-1 flex flex-col p-3.5 md:p-5">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="sticker" style={today ? { backgroundColor: 'var(--accent)', color: 'var(--accent-ink)' } : undefined}>
            {today ? 'Today' : dateText || `Day ${day.day}`}
          </span>
          {(today || dateText) && (
            <span className="text-[13px] font-semibold" style={{ color: 'var(--ink-muted)' }}>Day {day.day}</span>
          )}
        </div>

        <h3 className="mt-2 font-display text-base md:text-xl leading-tight line-clamp-2" style={{ color: 'var(--ink)' }}>
          <button
            type="button"
            onClick={onOpen}
            className="text-left outline-none after:absolute after:inset-0 after:rounded-[1.1rem] focus-visible:after:ring-4 focus-visible:after:ring-[var(--accent)]"
          >
            {day.title || `Day ${day.day}`}
          </button>
        </h3>

        {stops.length > 0 ? (
          <ul className="mt-2 space-y-1 text-[13px] md:text-sm leading-snug">
            {stops.slice(0, STOPS_SHOWN).map((stop, index) => (
              <li key={`${stop.name}-${index}`} className="flex gap-2 min-w-0">
                {stop.time && (
                  <span className="w-10 shrink-0 font-semibold tabular-nums" style={{ color: 'var(--accent)' }}>{stop.time}</span>
                )}
                <span className="truncate" style={{ color: 'var(--ink)' }}>{stop.name}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-[13px] md:text-sm" style={{ color: 'var(--ink-muted)' }}>Nothing planned yet. Open it to add a stop.</p>
        )}

        <div className="mt-auto pt-2.5 md:pt-4 flex items-center justify-between gap-2 text-[13px] font-semibold" style={{ color: 'var(--ink-muted)' }}>
          <span className="inline-flex items-center gap-1.5 min-w-0">
            {route.length > 1
              ? <Train className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              : <MapPin className="w-3.5 h-3.5 shrink-0" style={{ color: colour }} aria-hidden="true" />}
            <span className="truncate">{route.length > 1 ? `${isDayTrip ? 'Day trip: ' : ''}${route.join(' → ')}` : day.city || 'No place yet'}</span>
            {flag && <span title={flag.name} aria-label={flag.name}>{flag.symbol}</span>}
          </span>
          <span className="inline-flex items-center gap-1 shrink-0" style={{ color: 'var(--ink)' }}>
            {more > 0 && `+${more} more`}
            <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
          </span>
        </div>
      </div>
    </article>
  );
}
