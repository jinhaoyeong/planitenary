import {
  BusFront,
  CarFront,
  Footprints,
  PlaneTakeoff,
  TrainFront,
  type LucideIcon,
} from 'lucide-react';
import type { Itinerary } from '../data';
import { describeStayDates } from '../lib/cityStays';
import { sanitizeTripProfile } from '../lib/tripProfile';
import { routeLineStyle } from '../lib/routeLines';
import '../timetableItinerary.css';

interface JourneyContextBarProps {
  itinerary: Itinerary;
}

const formatDateRange = (start?: string, end?: string) => {
  if (!start && !end) return undefined;
  const formatter = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short' });
  const safeDate = (value?: string) => value ? new Date(`${value}T12:00:00`) : null;
  const from = safeDate(start);
  const to = safeDate(end);
  if (from && to) return `${formatter.format(from)} – ${formatter.format(to)}`;
  return formatter.format((from || to)!);
};

/**
 * The front of the timetable: what the trip is called, when it runs, and the
 * route drawn as a line through every city it stops at.
 */
export function JourneyContextBar({ itinerary }: JourneyContextBarProps) {
  const profile = sanitizeTripProfile(itinerary.tripProfile);
  const dayCount = profile?.dayCount || itinerary.days.length;
  let nextDay = 1;
  const routeStops = profile?.cityStays?.length
    ? profile.cityStays.map((stay) => {
      const leg = { startDay: nextDay, endDay: nextDay + stay.days - 1 };
      nextDay += stay.days;
      return {
        city: stay.city,
        dates: describeStayDates(leg, profile.startDate),
      };
    })
    : (itinerary.cities.length ? itinerary.cities : ['Destination']).map((city) => {
      const cityDays = itinerary.days.filter((day) => day.city === city);
      const firstDate = cityDays[0]?.date;
      const lastDate = cityDays.at(-1)?.date;
      return {
        city,
        dates: firstDate && lastDate
          ? (firstDate === lastDate ? firstDate : `${firstDate} – ${lastDate}`)
          : `${cityDays.length || 1} ${cityDays.length === 1 ? 'day' : 'days'}`,
      };
    });

  // A trip planned before dates were recorded still has dated days; the span
  // reads from those rather than claiming the trip has no dates at all.
  const firstDayDate = itinerary.days[0]?.date;
  const lastDayDate = itinerary.days.at(-1)?.date;
  const dateRange = formatDateRange(profile?.startDate, profile?.endDate)
    ?? (firstDayDate && lastDayDate ? (firstDayDate === lastDayDate ? firstDayDate : `${firstDayDate} – ${lastDayDate}`) : 'Dates not set');

  const transport = profile?.transport || [];
  // Without a saved way of travelling, a mode icon would only be a guess
  // (it used to claim every leg was walked), so the line draws without one.
  const knowsTransport = transport.length > 0;
  const localMode: { label: string; icon: LucideIcon } = transport.includes('train')
    ? { label: 'Train', icon: TrainFront }
    : transport.includes('public-transport')
      ? { label: 'Transit', icon: BusFront }
      : transport.includes('car')
        ? { label: 'Drive', icon: CarFront }
        : { label: 'Walk', icon: Footprints };
  const arrivalMode: { label: string; icon: LucideIcon } = transport.includes('plane')
    ? { label: 'Fly', icon: PlaneTakeoff }
    : localMode;

  return (
    <section className="journey-context-bar tt-masthead" aria-label="Current trip overview">
      <div className="tt-masthead-top">
        <div className="tt-masthead-title">
          <span className="tt-label">Route card</span>
          <h1>{itinerary.name || routeStops.map((stop) => stop.city).join(' · ')}</h1>
        </div>
        <dl className="tt-masthead-facts">
          <div><dt>Runs</dt><dd>{dateRange}</dd></div>
          <div><dt>{dayCount === 1 ? 'Day' : 'Days'}</dt><dd>{dayCount || '—'}</dd></div>
          <div><dt>{routeStops.length === 1 ? 'Stop' : 'Stops'}</dt><dd>{routeStops.length}</dd></div>
        </dl>
      </div>

      <ol className="journey-route-strip tt-line-map" aria-label="Trip route">
        {routeStops.map((stop, index) => {
          const mode = index === 0 ? arrivalMode : localMode;
          const ModeIcon = mode.icon;
          return (
            <li className="journey-route-leg tt-line-leg" key={`${stop.city}-${index}`} style={routeLineStyle(index)}>
              {knowsTransport && (
                <span className="journey-route-mode tt-line-mode" title={mode.label} aria-label={mode.label}>
                  <ModeIcon aria-hidden="true" />
                </span>
              )}
              <span className="tt-line-track" aria-hidden="true" />
              <div className="journey-route-stop tt-line-stop">
                <span className="tt-roundel">{index + 1}</span>
                <span className="journey-route-stop-copy">
                  <strong>{stop.city}</strong>
                  <small>{stop.dates}</small>
                </span>
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
