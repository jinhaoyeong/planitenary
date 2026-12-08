import type { Activity, DayPlan } from '../data';

/**
 * Where a day goes. A day starts where the night before was spent and ends in
 * its own place (`day.city`). Plans can say which town they are in
 * (`activity.place`), and from then on the day is there, until a later plan
 * says otherwise: "Train to Nara" at 9:00 moves the day to Nara, "Train back to
 * Osaka" at 18:00 brings it back. Days without any such plans stay in their own
 * place, as they always did.
 */

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** Minutes after midnight, for putting plans in order; plans without a time go last. */
export function timeValue(time?: string): number {
  const match = time?.trim().match(/^(\d{1,2})(?:[:.h](\d{2}))?\s*([ap]\.?m\.?)?/i);
  if (!match) return Number.POSITIVE_INFINITY;
  let hours = Number(match[1]);
  const minutes = Number(match[2] ?? 0);
  const half = match[3]?.toLowerCase();
  if (half?.startsWith('p') && hours < 12) hours += 12;
  if (half?.startsWith('a') && hours === 12) hours = 0;
  if (hours > 23 || minutes > 59) return Number.POSITIVE_INFINITY;
  return hours * 60 + minutes;
}

/** Positions in `activities`, earliest first; plans at the same time keep their order. */
export function timeOrder(activities: Pick<Activity, 'time'>[]): number[] {
  return activities
    .map((activity, index) => ({ index, at: timeValue(activity.time) }))
    .sort((a, b) => a.at - b.at || a.index - b.index)
    .map((entry) => entry.index);
}

export interface DayPlaces {
  /** Where the day starts: where the night before was spent. */
  start: string;
  /** Where the day ends: its own place. */
  end: string;
  /** Every place in order, start and end included: Osaka, Nara, Osaka. */
  route: string[];
  /** The place each plan is in, by its position in the day's list. */
  placeOf: string[];
  /** Places only passed through during the day: Nara on a day trip from Osaka. */
  visits: string[];
  /** The day leaves its place for somewhere else and comes back. */
  isDayTrip: boolean;
}

export function dayPlaces(
  day: Pick<DayPlan, 'city' | 'activities'>,
  before?: Pick<DayPlan, 'city'> | null,
): DayPlaces {
  const end = day.city.trim();
  const start = before?.city.trim() || end;
  const placeOf: string[] = new Array(day.activities.length).fill(end);
  const route: string[] = start ? [start] : [];
  const add = (place: string) => {
    if (!place) return;
    if (!route.length || !same(route[route.length - 1], place)) route.push(place);
  };

  if (day.activities.some((activity) => activity.place?.trim())) {
    let here = start;
    for (const index of timeOrder(day.activities)) {
      const named = day.activities[index].place?.trim();
      if (named) here = named;
      placeOf[index] = here;
      add(here);
    }
  }
  add(end);

  const visits: string[] = [];
  route.slice(1, -1).forEach((place) => {
    if (!same(place, start) && !same(place, end) && !visits.some((seen) => same(seen, place))) visits.push(place);
  });
  return { start, end, route, placeOf, visits, isDayTrip: visits.length > 0 && same(start, end) };
}

/** The day before this one in the trip, if any. */
export const dayBefore = <T extends Pick<DayPlan, 'day'>>(days: T[], day: Pick<DayPlan, 'day'>): T | null => {
  const position = days.findIndex((entry) => entry.day === day.day);
  return position > 0 ? days[position - 1] : null;
};

/** Every place the trip goes, overnight stops first, then places visited for the day. */
export function tripPlaceList(days: Pick<DayPlan, 'day' | 'city' | 'activities'>[]): string[] {
  const places: string[] = [];
  const add = (place: string) => {
    if (place && !places.some((seen) => same(seen, place))) places.push(place);
  };
  days.forEach((day) => add(day.city.trim()));
  days.forEach((day) => dayPlaces(day, dayBefore(days, day)).visits.forEach(add));
  return places;
}

export interface DayTripPlan {
  place: string;
  /** "Train", "Bus", "Car"…: what the plans are called. */
  how: string;
  leave: string;
  /** When to head back; empty when the night is spent there instead. */
  back: string;
}

/**
 * A day with a day trip added: a plan to go there and, unless the night is
 * spent there, one to come back. Anything already planned in between now
 * happens there.
 */
export function withDayTrip<T extends Pick<DayPlan, 'city' | 'activities'>>(
  day: T,
  before: Pick<DayPlan, 'city'> | null,
  trip: DayTripPlan,
): T {
  const { start, end } = dayPlaces(day, before);
  const place = trip.place.trim();
  const going: Activity = {
    time: trip.leave,
    name: `${trip.how} to ${place}`,
    description: `Day trip from ${start}`,
    type: trip.how.toLowerCase() === 'plane' ? 'flight' : 'travel',
    location: '',
    cost: '',
    place,
  };
  const activities = [...day.activities, going];
  if (trip.back) {
    activities.push({
      time: trip.back,
      name: same(start, end) ? `${trip.how} back to ${end}` : `${trip.how} to ${end}`,
      description: '',
      type: trip.how.toLowerCase() === 'plane' ? 'flight' : 'travel',
      location: '',
      cost: '',
      place: end,
    });
  }
  const ordered = timeOrder(activities).map((index) => activities[index]);
  return { ...day, activities: ordered, ...(trip.back ? {} : { city: place }) };
}
