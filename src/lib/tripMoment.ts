/**
 * Where the traveller is in their own trip, read off the clock.
 *
 * Before they leave the useful question is "how long, and what is not ready";
 * once they are there it is "what is today, and what is next". Both are
 * answered here, from the trip's start date and the plan's own times, so the
 * same itinerary serves the weeks before and the day itself.
 *
 * Everything is pure: the caller passes today's date and the minute of the
 * day. Nothing here reads `Date.now()`, so a test can stand on any day of a
 * trip without waiting for it.
 */
import { addDays, daysBetween, isIsoDate, type IsoDate } from './dateRange';

export type TripPhase =
  /** No start date is stored, so there is nothing to count down to. */
  | { kind: 'undated' }
  | { kind: 'upcoming'; startDate: IsoDate; daysUntil: number }
  | { kind: 'active'; dayNumber: number; dayCount: number; date: IsoDate }
  | { kind: 'finished'; endDate: IsoDate; daysSince: number };

/**
 * The phase of a trip on `today`.
 *
 * The end is counted from the plan's own days rather than a stored end date:
 * day N of the itinerary is `startDate + N - 1` everywhere else in the app, and
 * "Day 7 of 11" must agree with the day the itinerary opens.
 */
export function tripPhase(startDate: string | undefined, dayCount: number, today: IsoDate): TripPhase {
  if (!startDate || !isIsoDate(startDate) || !isIsoDate(today) || dayCount < 1) return { kind: 'undated' };

  const endDate = addDays(startDate, dayCount - 1);
  if (today < startDate) {
    return { kind: 'upcoming', startDate, daysUntil: daysBetween(today, startDate) - 1 };
  }
  if (today > endDate) {
    return { kind: 'finished', endDate, daysSince: daysBetween(endDate, today) - 1 };
  }
  return { kind: 'active', dayNumber: daysBetween(startDate, today), dayCount, date: today };
}

/**
 * Minutes after midnight for a plan's time, or `null` when it has none a
 * clock can read ("Morning", "TBD", an empty field).
 *
 * Accepts the two forms the app stores: 24-hour `HH:MM` and `h:mm AM/PM`.
 */
export function minutesOfDay(time: string | undefined): number | null {
  if (!time) return null;
  const value = time.trim();
  const twelve = value.match(/^(\d{1,2}):(\d{2})\s*([AaPp][Mm])$/);
  if (twelve) {
    const hour = Number(twelve[1]);
    const minute = Number(twelve[2]);
    if (hour < 1 || hour > 12 || minute > 59) return null;
    return ((hour % 12) + (twelve[3].toUpperCase() === 'PM' ? 12 : 0)) * 60 + minute;
  }
  const twentyFour = value.match(/^(\d{1,2}):(\d{2})$/);
  if (!twentyFour) return null;
  const hour = Number(twentyFour[1]);
  const minute = Number(twentyFour[2]);
  if (hour > 23 || minute > 59) return null;
  return hour * 60 + minute;
}

export type PlanMoment = 'past' | 'now' | 'next';

/**
 * How long a plan still counts as "now" once it has started, when nothing
 * later has begun. A museum at nine is not still happening at ten at night.
 */
export const NOW_WINDOW_MINUTES = 180;

/**
 * Marks each of a day's plans against the clock, in the order given.
 *
 * The plan that started most recently is "now" (inside the window above);
 * those before it are "past"; the first one still to come is "next". A plan
 * with no readable time gets no mark, because placing it would be a guess.
 */
export function dayMoments(times: Array<string | undefined>, nowMinutes: number): Array<PlanMoment | undefined> {
  const minutes = times.map(minutesOfDay);
  const marks: Array<PlanMoment | undefined> = minutes.map(() => undefined);

  let currentIndex = -1;
  let nextIndex = -1;
  minutes.forEach((start, index) => {
    if (start === null) return;
    if (start <= nowMinutes) {
      if (currentIndex === -1 || start >= (minutes[currentIndex] ?? -1)) currentIndex = index;
    } else if (nextIndex === -1 || start < (minutes[nextIndex] ?? Infinity)) {
      nextIndex = index;
    }
  });

  minutes.forEach((start, index) => {
    if (start === null) return;
    if (start <= nowMinutes) marks[index] = 'past';
  });
  if (currentIndex !== -1 && nowMinutes - (minutes[currentIndex] ?? 0) < NOW_WINDOW_MINUTES) {
    marks[currentIndex] = 'now';
  }
  if (nextIndex !== -1) marks[nextIndex] = 'next';
  return marks;
}

/** "in 45 min", "in 1 h 20 min", "in 3 h": how far away a plan is. */
export function formatMinutesUntil(minutes: number): string {
  const total = Math.max(0, Math.round(minutes));
  if (total < 1) return 'now';
  if (total < 60) return `in ${total} min`;
  const hours = Math.floor(total / 60);
  const rest = total % 60;
  return rest === 0 ? `in ${hours} h` : `in ${hours} h ${rest} min`;
}

export interface ReadinessInput {
  /** Plans per day, in day order. */
  plansPerDay: number[];
  /** The checklist as this device last saw it; `null` when it was never opened. */
  checklist: Array<{ completed?: boolean }> | null;
  /** Bookings the traveller has entered and not cancelled. */
  bookingCount: number;
}

export interface ReadinessItem {
  id: 'days' | 'checklist' | 'bookings';
  label: string;
  detail: string;
  done: boolean;
  /** 0–1, where the item has a natural fraction. */
  progress?: number;
  /** For `days`: the first day with nothing planned, to open it directly. */
  firstOpenDay?: number;
}

/**
 * What is ready and what is not, in the order a traveller would tackle it:
 * the days themselves, then the list of things to do and pack, then what is
 * booked.
 */
export function tripReadiness({ plansPerDay, checklist, bookingCount }: ReadinessInput): ReadinessItem[] {
  const dayCount = plansPerDay.length;
  const openDayIndex = plansPerDay.findIndex((plans) => plans === 0);
  const openDays = plansPerDay.filter((plans) => plans === 0).length;
  const plannedDays = dayCount - openDays;

  const checklistTotal = checklist?.length ?? 0;
  const checklistDone = checklist?.filter((item) => item.completed).length ?? 0;

  return [
    {
      id: 'days',
      label: openDays === 0 ? 'Every day planned' : `${openDays} ${openDays === 1 ? 'day' : 'days'} still open`,
      detail: `${plannedDays}/${dayCount}`,
      done: dayCount > 0 && openDays === 0,
      progress: dayCount > 0 ? plannedDays / dayCount : 0,
      ...(openDayIndex !== -1 ? { firstOpenDay: openDayIndex + 1 } : {}),
    },
    {
      id: 'checklist',
      label: checklist === null
        ? 'Checklist not started'
        : checklistTotal > 0 && checklistDone === checklistTotal ? 'Checklist complete' : 'Checklist',
      detail: checklist === null ? '—' : `${checklistDone}/${checklistTotal}`,
      done: checklistTotal > 0 && checklistDone === checklistTotal,
      progress: checklistTotal > 0 ? checklistDone / checklistTotal : 0,
    },
    {
      id: 'bookings',
      label: bookingCount > 0 ? `${bookingCount} ${bookingCount === 1 ? 'booking' : 'bookings'} saved` : 'No bookings saved',
      detail: bookingCount > 0 ? String(bookingCount) : '—',
      done: bookingCount > 0,
    },
  ];
}
