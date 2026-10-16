import { useRef, useState } from 'react';
import { ChevronRight, PencilLine, TicketCheck, TrainFront } from 'lucide-react';
import type { CSSProperties, ReactNode } from 'react';
import type { Activity, DayPhoto, DayPlan, Itinerary } from '../data';
import { sanitizeTripProfile } from '../lib/tripProfile';
import { staySegments } from '../lib/staySegments';
import { bookingDayNumber, type TravelBooking } from '../lib/travelBooking';
import { JourneyBookingCard } from './JourneyBookingCard';
import { routeLineStyle } from '../lib/routeLines';
import { itineraryDateLabel } from '../lib/itineraryDate';

interface JourneyTimelineOverviewProps {
  itinerary: Itinerary;
  onSelectDay: (day: number) => void;
  /** The day number that is today, while the trip is under way. */
  todayDay?: number;
  dayPhotos?: Record<number, DayPhoto[]>;
  /** What the traveller has arranged, placed on the days it actually falls on. */
  bookings?: TravelBooking[];
  /** Opens manual booking entry. Absent in read-only contexts. */
  onManageBookings?: () => void;
  /**
   * The clock price freshness is read against.
   *
   * A prop rather than a `Date.now()` inside the render, so a test can assert
   * that a price expired without waiting for it to.
   */
  now?: number;
  /**
   * Opens the route editor. The strip is where a traveller looks at their
   * route, so it is where changing it should start from — previously the stay
   * plan was only reachable by hunting through trip settings.
   */
  onEditRoute?: () => void;
  /** Trip-level actions shown alongside Edit route. */
  actions?: ReactNode;
  /**
   * Planning tools, shown between the route and the days they act on.
   *
   * A slot rather than an import: this component describes a route and must
   * not depend on the planner. It sits here because the traveller reads the
   * route, decides the days are thin, and acts — and the card used to render
   * last on the page, below a block of markup the stylesheet hides, where
   * nothing pointed to it.
   */
  planner?: ReactNode;
}

type ActivityWithMedia = Activity & {
  imageUrl?: string;
  photoUrl?: string;
  photoThumbnailUrl?: string;
};

function dayPreview(day: DayPlan, fallbackCity: string, dayPhotos: Record<number, DayPhoto[]>) {
  const firstPlace = day.activities.find((activity) => activity.kind !== 'transport') as ActivityWithMedia | undefined;
  const userPhoto = dayPhotos[day.day]?.[0]?.dataUrl;
  const verifiedPlacePhoto = firstPlace?.photoThumbnailUrl || firstPlace?.photoUrl || firstPlace?.imageUrl;
  return {
    image: userPhoto || verifiedPlacePhoto,
    label: firstPlace?.name || day.activityCities?.[0] || day.stayCity || fallbackCity,
  };
}

const durationLabel = (day: DayPlan) => {
  const activities = day.activities.length;
  return `${activities} ${activities === 1 ? 'activity' : 'activities'}`;
};

/**
 * Bookings sorted onto the days they fall on.
 *
 * Keyed by day number rather than by stay, because a stay is derived from the
 * route and renumbers when the route is reordered. A date does not.
 *
 * Anything whose date cannot be placed — a trip with no start date, a booking
 * outside the trip's span — lands in `unplaced` rather than being dropped. A
 * traveller who typed in a flight is entitled to see it even when the itinerary
 * cannot yet say which day it belongs to.
 */
function placeBookings(itinerary: Itinerary, bookings: TravelBooking[]) {
  const tripStartDate = sanitizeTripProfile(itinerary.tripProfile)?.startDate;
  const dayCount = itinerary.days.length;
  const byDay = new Map<number, TravelBooking[]>();
  const unplaced: TravelBooking[] = [];

  for (const booking of bookings) {
    if (booking.status === 'cancelled') continue;
    const dayNumber = bookingDayNumber(booking, tripStartDate, dayCount);
    if (dayNumber === undefined) {
      unplaced.push(booking);
      continue;
    }
    const existing = byDay.get(dayNumber);
    if (existing) existing.push(booking);
    else byDay.set(dayNumber, [booking]);
  }

  return { byDay, unplaced };
}

export function JourneyTimelineOverview({
  itinerary,
  onSelectDay,
  todayDay,
  dayPhotos = {},
  onEditRoute,
  actions,
  planner,
  bookings = [],
  onManageBookings,
  now,
}: JourneyTimelineOverviewProps) {
  /**
   * The clock price freshness is read against, captured once.
   *
   * Reading `Date.now()` during render is impure — two cards in the same pass
   * could disagree about the time, and a re-render for an unrelated reason
   * would silently age every price. A state initialiser runs once, which is
   * what "as of when this screen opened" actually means.
   */
  const [openedAt] = useState(() => Date.now());
  const readAt = now ?? openedAt;
  const segments = staySegments(itinerary);
  const placed = placeBookings(itinerary, bookings);
  const [activeSegment, setActiveSegment] = useState(0);
  const segmentRefs = useRef<Array<HTMLElement | null>>([]);
  const activityCount = itinerary.days.reduce((total, day) => total + day.activities.length, 0);
  const dayDates = new Map(itinerary.days.map((day, index) => [day.day, itineraryDateLabel(itinerary, index)]));

  const focusSegment = (index: number) => {
    setActiveSegment(index);
    segmentRefs.current[index]?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="journey-itinerary-overview tt-timetable">
      {/* Open days and readiness live on the status card above; the heading
          keeps only what is the timetable's own, its count of plans. */}
      <header className="tt-timetable-head">
        <h2>Timetable</h2>
        <span className="tt-timetable-count">{activityCount} {activityCount === 1 ? 'plan' : 'plans'}</span>
      </header>

      <div className="journey-route-row tt-timetable-toolbar">
        <nav className="journey-city-tabs tt-line-jumps" aria-label="Route cities">
          {segments.map((segment, index) => (
            <button
              type="button"
              className={activeSegment === index ? 'is-active' : ''}
              aria-current={activeSegment === index ? 'location' : undefined}
              key={`${segment.city}-${index}`}
              onClick={() => focusSegment(index)}
              style={routeLineStyle(index)}
            >
              <span className="tt-roundel">{index + 1}</span>
              <strong>{segment.city}</strong>
              <small>Days {segment.days[0].day}–{segment.days[segment.days.length - 1].day}</small>
            </button>
          ))}
        </nav>
        <div className="journey-route-actions tt-timetable-actions">
          {actions}
          {onManageBookings && (
            <button type="button" className="journey-route-edit" onClick={onManageBookings}>
              <TicketCheck aria-hidden="true" />
              Bookings{bookings.length ? ` (${bookings.length})` : ''}
            </button>
          )}
          {onEditRoute && (
            <button type="button" className="journey-route-edit" onClick={onEditRoute}>
              <PencilLine aria-hidden="true" />
              Edit route
            </button>
          )}
        </div>
      </div>

      {planner}

      <div className="journey-stay-timeline tt-lines">
        <div className="tt-columns" aria-hidden="true">
          <span>Date</span><span /><span>Stop</span><span>First dep.</span><span>Plans</span><span />
        </div>
        {segments.map((segment, segmentIndex) => (
          <section
            className="journey-stay-segment tt-line"
            key={`${segment.city}-${segmentIndex}`}
            ref={(node) => { segmentRefs.current[segmentIndex] = node; }}
            style={routeLineStyle(segmentIndex)}
          >
            <header className="tt-line-head">
              <span className="tt-roundel">{segmentIndex + 1}</span>
              <h3>{segment.city}</h3>
              <span className="tt-line-length">{segment.days.length} {segment.days.length === 1 ? 'day' : 'days'}</span>
              <span className="journey-stay-dates">{segment.days[0].date} – {segment.days[segment.days.length - 1].date}</span>
            </header>

            <div className="journey-day-rows">
              {segment.days.map((day) => {
                const preview = dayPreview(day, segment.city, dayPhotos);
                const dayBookings = placed.byDay.get(day.day) || [];
                const stops = day.activities.slice(0, 3).map((activity) => activity.name).join(' · ');
                const planned = day.activities.length > 0;
                const isToday = day.day === todayDay;
                const date = dayDates.get(day.day)!;
                return (
                  <div
                    className={`journey-day-block${planned ? '' : ' is-open'}${isToday ? ' is-today' : ''}`}
                    key={day.day}
                    // Staggers the rows' arrival (timetableMotion.css), capped so a long trip does not wait.
                    style={{ '--i': Math.min(day.day - 1, 14) } as CSSProperties}
                  >
                    <button type="button" className="journey-day-row tt-stop" onClick={() => onSelectDay(day.day)} aria-current={isToday ? 'date' : undefined}>
                      <span className="tt-stop-date">
                        <strong><time dateTime={date.iso} aria-label={date.accessibleDate}>{date.date}</time></strong>
                        <small className="tt-stop-date-note">
                          {date.weekday && <span className="tt-stop-weekday">{date.weekday}</span>}
                          <span>Day {day.day}</span>
                        </small>
                      </span>
                      <span className="tt-stop-node" aria-hidden="true" />
                      <span className="tt-stop-plan">
                        {preview.image && <img className="tt-stop-photo" src={preview.image} alt="" loading="lazy" />}
                        <span className="tt-stop-text">
                          <strong>{isToday && <span className="tt-today-pill">Today</span>}{day.title || `${segment.city} day`}</strong>
                          <small>{stops || <><span>Going to</span> {preview.label} · nothing planned yet</>}</small>
                        </span>
                      </span>
                      <span className="tt-stop-dep">{day.activities[0]?.time || '—'}</span>
                      <span className="tt-stop-count">
                        {planned ? durationLabel(day) : 'Open day'}
                        {dayBookings.length > 0 && <small><TicketCheck aria-hidden="true" /> {dayBookings.length} booked</small>}
                      </span>
                      <ChevronRight className="tt-stop-go" aria-hidden="true" />
                    </button>
                    {dayBookings.length > 0 && (
                      <div className="journey-day-bookings">
                        {dayBookings.map((booking) => (
                          <JourneyBookingCard
                            key={booking.id}
                            booking={booking}
                            now={readAt}
                            onEdit={onManageBookings ? () => onManageBookings() : undefined}
                            compact
                          />
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {segmentIndex < segments.length - 1 && (
              <div className="journey-transfer-row tt-transfer" style={routeLineStyle(segmentIndex + 1)}>
                <span className="tt-transfer-node" aria-hidden="true"><TrainFront /></span>
                <span className="tt-transfer-copy">
                  <small>Change</small>
                  <strong>{segment.city} → {segments[segmentIndex + 1].city}</strong>
                </span>
                <em>Set the transfer on the last day in {segment.city}</em>
              </div>
            )}
          </section>
        ))}
      </div>

      {placed.unplaced.length > 0 && (
        <section className="journey-unplaced-bookings tt-unplaced">
          <header>
            <span className="tt-label"><TicketCheck aria-hidden="true" /> Bookings</span>
            <h3>Not yet on a day</h3>
            <p>
              These have dates outside the trip, or the trip has no start date to count from.
              Set the trip dates and they will move onto the days they belong to.
            </p>
          </header>
          <div className="journey-day-bookings">
            {placed.unplaced.map((booking) => (
              <JourneyBookingCard
                key={booking.id}
                booking={booking}
                now={readAt}
                onEdit={onManageBookings ? () => onManageBookings() : undefined}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
