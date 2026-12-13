import { useMemo } from 'react';
import { ArrowRight, Navigation, Sun } from 'lucide-react';
import type { Activity, DayPlan, Itinerary } from '../data';
import { countryFlag, countryName } from '../lib/countries';
import { googleMapsSearchUrl, packFor } from '../lib/destinationPacks';
import { activityMoment, longDayDate, timeUntil, tripMoment } from '../lib/tripCalendar';

const placeQuery = (activity: Activity, city: string) =>
  [activity.name, activity.location, city].filter(Boolean).join(' ');

function DirectionsLinks({ activity, city, country }: { activity: Activity; city: string; country: string }) {
  const query = placeQuery(activity, city);
  const localMap = packFor(country).localMap;
  const linkStyle = { backgroundColor: 'var(--surface)', color: 'var(--ink)' };
  return (
    <div className="flex flex-wrap gap-2 mt-3">
      {localMap && (
        <a href={localMap.url(query)} target="_blank" rel="noopener noreferrer" className="pill-btn pill-sm" style={linkStyle}>
          <Navigation className="w-3.5 h-3.5" /> {localMap.name}
        </a>
      )}
      <a href={googleMapsSearchUrl(query)} target="_blank" rel="noopener noreferrer" className="pill-btn pill-sm" style={linkStyle}>
        <Navigation className="w-3.5 h-3.5" /> Google Maps
      </a>
    </div>
  );
}

function StopLine({ label, activity, detail }: { label: string; activity: Activity; detail?: string | null }) {
  return (
    <div className="flex items-baseline gap-3 min-w-0">
      <span className="text-sm font-bold w-10 shrink-0" style={{ color: 'var(--accent)' }}>{label}</span>
      <span className="text-sm font-semibold tabular-nums shrink-0" style={{ color: 'var(--ink-muted)' }}>{activity.time}</span>
      <span className="min-w-0">
        <span className="font-semibold" style={{ color: 'var(--ink)' }}>{activity.name}</span>
        {detail && <span className="text-sm" style={{ color: 'var(--ink-muted)' }}> · {detail}</span>}
      </span>
    </div>
  );
}

/**
 * The top of the itinerary while travelling: what is on today, what is next
 * and how to get there. Before and after the trip, TripHome's next step shows instead.
 */
export function TodayCard({ itinerary, countryOf, showCountry, onOpenDay, now }: {
  itinerary: Itinerary;
  countryOf: (day: DayPlan) => string;
  showCountry: boolean;
  onOpenDay: (dayNumber: number) => void;
  /** The time now, kept fresh by the parent. */
  now: Date;
}) {
  const moment = useMemo(() => tripMoment(itinerary, now), [itinerary, now]);

  if (moment.phase !== 'during') return null;

  const total = itinerary.days.length;
  const place = (day: DayPlan) => `${day.city}${showCountry ? ` ${countryFlag(countryOf(day))}` : ''}`;
  const cardStyle = { boxShadow: '5px 5px 0 var(--outline)' };

  const today = moment.today;
  if (!today) {
    // Between planned days, e.g. a day left off the plan.
    if (!moment.next) return null;
    const { day, date } = moment.next;
    return (
      <section aria-label="Today" className="editorial-card p-5 md:p-7" style={cardStyle}>
        <div className="eyebrow">
          <Sun className="w-4 h-4" /> Today · {longDayDate(now)}
        </div>
        <p className="mt-2" style={{ color: 'var(--ink)' }}>Nothing is planned for today. Next up is day {day.day}, {longDayDate(date)}, in {place(day)}.</p>
        <button type="button" onClick={() => onOpenDay(day.day)} className="pill-btn pill-ghost mt-4 inline-flex items-center gap-2">
          Open day {day.day} <ArrowRight className="w-4 h-4" />
        </button>
      </section>
    );
  }

  const country = countryOf(today);
  const { current, next } = activityMoment(today.activities, now);
  const currentActivity = current !== null ? today.activities[current] : null;
  const nextActivity = next !== null ? today.activities[next] : null;
  const tomorrow = moment.next;
  const headTo = nextActivity ?? currentActivity;

  return (
    <section aria-label="Today" className="editorial-card p-5 md:p-7" style={cardStyle}>
      <div className="eyebrow">
        <Sun className="w-4 h-4" /> Today · {longDayDate(now)} · Day {today.day} of {total}
      </div>
      <h2 className="font-display text-xl md:text-3xl leading-tight mt-3" style={{ color: 'var(--ink)' }}>{today.title}</h2>
      <p className="mt-1 text-sm" style={{ color: 'var(--ink-muted)' }}>
        {today.city}{showCountry ? ` · ${countryFlag(country)} ${countryName(country)}` : ''}
      </p>

      <div className="mt-4 space-y-2">
        {today.activities.length === 0 && (
          <p className="text-sm" style={{ color: 'var(--ink-muted)' }}>Nothing planned yet. Open the day to add a few stops.</p>
        )}
        {currentActivity && <StopLine label="Now" activity={currentActivity} detail={currentActivity.location} />}
        {nextActivity && <StopLine label="Next" activity={nextActivity} detail={timeUntil(nextActivity.time, now)} />}
        {today.activities.length > 0 && !currentActivity && !nextActivity && (
          <p className="text-sm" style={{ color: 'var(--ink-muted)' }}>That’s everything planned for today.</p>
        )}
      </div>

      {headTo && <DirectionsLinks activity={headTo} city={today.city} country={country} />}

      <div className="mt-5 pt-4 flex flex-wrap items-center gap-x-4 gap-y-3" style={{ borderTop: '1px solid var(--border)' }}>
        <button type="button" onClick={() => onOpenDay(today.day)} className="pill-btn pill-primary inline-flex items-center gap-2">
          Open today’s plan <ArrowRight className="w-4 h-4" />
        </button>
        {tomorrow && (
          <button type="button" onClick={() => onOpenDay(tomorrow.day.day)} className="text-sm text-left" style={{ color: 'var(--ink-muted)' }}>
            Next: <span className="font-semibold" style={{ color: 'var(--ink)' }}>{tomorrow.day.title}</span> · {longDayDate(tomorrow.date)} · {place(tomorrow.day)}
          </button>
        )}
      </div>
    </section>
  );
}
