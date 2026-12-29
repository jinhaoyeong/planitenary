import { ChevronRight } from 'lucide-react';
import type { DayPlan } from '../data';
import { dayPlaces, timeOrder } from '../lib/dayRoute';

/** How many stops a day names before it says how many more there are. */
const STOPS_SHOWN = 3;

/** "Hongya Cave, Raffles City, Shibati and 2 more". */
const stopsInWords = (names: string[]) => {
  const shown = names.slice(0, names.length === STOPS_SHOWN + 1 ? names.length : STOPS_SHOWN);
  const more = names.length - shown.length;
  if (more > 0) return `${shown.join(', ')} and ${more} more`;
  return shown.length > 1 ? `${shown.slice(0, -1).join(', ')} and ${shown[shown.length - 1]}` : shown.join('');
};

/**
 * One day on the trip's front page: its date, its name and where it goes, as
 * a line in a list. The whole line opens the day. A photo shows only once the
 * travellers have added one of their own.
 */
export function DayCard({ day, before, date, today, colour, photo, flag, onOpen }: {
  day: DayPlan;
  /** The day before it, to tell a day that moves from one that stays. */
  before: DayPlan | null;
  date: Date | undefined;
  today: boolean;
  /** The colour of the day's place. */
  colour: string;
  photo: string | undefined;
  /** The day's country, on a trip that visits more than one. */
  flag?: { symbol: string; name: string };
  onOpen: () => void;
}) {
  const stops = timeOrder(day.activities).map((index) => day.activities[index].name).filter((name) => name.trim());
  const { route, isDayTrip } = dayPlaces(day, before);
  const place = route.length > 1 ? `${isDayTrip ? 'Day trip: ' : ''}${route.join(' → ')}` : day.city || 'No place yet';

  return (
    <article className="group relative h-full grid grid-cols-[3.4rem_minmax(0,1fr)_auto] gap-x-3 md:gap-x-5 items-start py-4" style={{ borderBottom: '1px solid var(--border)' }}>
      <div className="leading-none" style={{ color: today ? 'var(--accent)' : 'var(--ink)' }}>
        <span className="block text-[2rem] font-bold tabular-nums" style={{ letterSpacing: '-0.04em' }}>{date ? date.getDate() : day.day}</span>
        <span className="block mt-1.5 text-sm font-medium" style={{ color: today ? 'var(--accent)' : 'var(--ink-muted)' }}>
          {today ? 'Today' : date ? date.toLocaleDateString(undefined, { weekday: 'short' }) : 'Day'}
        </span>
      </div>

      <div className="min-w-0">
        <h3 className="text-lg font-bold leading-snug line-clamp-2" style={{ color: 'var(--ink)', letterSpacing: '-0.02em' }}>
          <button
            type="button"
            onClick={onOpen}
            className="text-left outline-none after:absolute after:-inset-x-2 after:inset-y-0 after:rounded-xl focus-visible:after:ring-[3px] focus-visible:after:ring-[var(--accent)] group-hover:text-[var(--accent)] transition-colors"
          >
            {day.title || `Day ${day.day}`}
          </button>
        </h3>
        <p className="mt-0.5 text-[15px] leading-normal line-clamp-2" style={{ color: 'var(--ink-muted)' }}>
          {stops.length > 0 ? stopsInWords(stops) : 'Nothing planned yet. Open it to add a stop.'}
        </p>
        <p className="mt-1.5 flex items-center gap-1.5 text-sm font-medium" style={{ color: 'var(--ink-muted)' }}>
          <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: colour }} aria-hidden="true" />
          <span className="truncate">{place}</span>
          {flag && <span title={flag.name} aria-label={flag.name}>{flag.symbol}</span>}
        </p>
      </div>

      {photo ? (
        <img src={photo} alt="" loading="lazy" decoding="async" className="w-[4.5rem] h-[4.5rem] md:w-20 md:h-20 rounded-xl object-cover" />
      ) : (
        <ChevronRight className="w-5 h-5 mt-1.5" style={{ color: 'var(--ink-muted)' }} aria-hidden="true" />
      )}
    </article>
  );
}
