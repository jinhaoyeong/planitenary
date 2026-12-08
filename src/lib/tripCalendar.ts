import type { Activity, DayPlan, Itinerary } from '../data';
import { isCountryName } from './countries';

/**
 * Days keep their date as the text people typed ("Apr 23"), with no year.
 * These helpers read those dates as real calendar days, so the app can tell
 * what is planned for today, and write new ones in the same style.
 */

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAY_MS = 24 * 60 * 60 * 1000;

const monthOf = (word: string) => MONTHS.findIndex((month) => month.toLowerCase() === word.slice(0, 3).toLowerCase());

const isRealDate = (year: number, month: number, day: number) => {
  const date = new Date(year, month, day);
  return date.getFullYear() === year && date.getMonth() === month && date.getDate() === day;
};

/** Reads "Apr 23", "23 April", "Thu, Apr 23 2027" or "2027-04-23". The year is null when the text has none. */
export function readDayDate(text: string | undefined): { year: number | null; month: number; day: number } | null {
  const value = text?.trim();
  if (!value) return null;

  const iso = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(value);
  if (iso) {
    const [year, month, day] = [Number(iso[1]), Number(iso[2]) - 1, Number(iso[3])];
    return isRealDate(year, month, day) ? { year, month, day } : null;
  }

  const yearText = /\b(\d{4})\b/.exec(value)?.[1];
  let month = -1;
  let day = -1;
  for (const word of value.replace(/\b\d{4}\b/, ' ').match(/[A-Za-z]+|\d{1,2}/g) ?? []) {
    if (/^\d+$/.test(word)) {
      if (day < 0) day = Number(word);
    } else if (month < 0 && word.length >= 3) {
      month = monthOf(word);
    }
  }
  if (month < 0 || day < 1) return null;
  const year = yearText ? Number(yearText) : null;
  return isRealDate(year ?? 2024, month, day) ? { year, month, day } : null;
}

/** "Apr 23", the way day dates are written. */
export const formatDayDate = (date: Date) => `${MONTHS[date.getMonth()]} ${date.getDate()}`;

/** "2027-04-23" in local time. */
export const toIsoDate = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

export const fromIsoDate = (iso: string | undefined): Date | null => {
  const parsed = readDayDate(iso);
  return parsed && parsed.year !== null && /^\d{4}-/.test(iso ?? '') ? new Date(parsed.year, parsed.month, parsed.day) : null;
};

export const addDays = (date: Date, count: number) => new Date(date.getFullYear(), date.getMonth(), date.getDate() + count);

/** Whole calendar days from a to b, ignoring clock changes. */
export const daysBetween = (a: Date, b: Date) =>
  Math.round((Date.UTC(b.getFullYear(), b.getMonth(), b.getDate()) - Date.UTC(a.getFullYear(), a.getMonth(), a.getDate())) / DAY_MS);

/** "Thu 23 Apr", for showing a date with its weekday. */
export const longDayDate = (date: Date) =>
  date.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });

/**
 * The calendar date of every day that has one, by day number. Dates without
 * a year take the trip's start year (else its cover year, else this year) and
 * move into the next year when the trip runs past New Year.
 */
export function tripDates(itinerary: Pick<Itinerary, 'days' | 'startDate' | 'coverYear'>, now = new Date()): Map<number, Date> {
  const startYear = fromIsoDate(itinerary.startDate)?.getFullYear()
    ?? (/^\d{4}$/.test(itinerary.coverYear?.trim() ?? '') ? Number(itinerary.coverYear) : now.getFullYear());
  const dates = new Map<number, Date>();
  let year = startYear;
  let previous: Date | null = null;
  for (const day of itinerary.days) {
    const parsed = readDayDate(day.date);
    if (!parsed) continue;
    if (parsed.year !== null) year = parsed.year;
    let date = new Date(year, parsed.month, parsed.day);
    // "Dec 31" then "Jan 1": the trip has run into the next year.
    if (parsed.year === null && previous && daysBetween(previous, date) < -180) {
      year += 1;
      date = new Date(year, parsed.month, parsed.day);
    }
    dates.set(day.day, date);
    previous = date;
  }
  return dates;
}

export interface TripMoment {
  /** undated: no day has a readable date. */
  phase: 'undated' | 'before' | 'during' | 'after';
  /** The day planned for today, if there is one. */
  today?: DayPlan;
  /** The next planned day after today, and its date. */
  next?: { day: DayPlan; date: Date };
  /** Before the trip: days until it starts. */
  daysUntil?: number;
}

/** Where today falls in the trip. */
export function tripMoment(itinerary: Pick<Itinerary, 'days' | 'startDate' | 'coverYear'>, now = new Date()): TripMoment {
  const dates = tripDates(itinerary, now);
  if (dates.size === 0) return { phase: 'undated' };

  const dated = itinerary.days
    .filter((day) => dates.has(day.day))
    .map((day) => ({ day, date: dates.get(day.day)!, offset: daysBetween(now, dates.get(day.day)!) }));
  const today = dated.find((entry) => entry.offset === 0)?.day;
  const upcoming = dated.filter((entry) => entry.offset > 0).sort((a, b) => a.offset - b.offset)[0];
  const started = dated.some((entry) => entry.offset <= 0);

  if (today || (started && upcoming)) {
    return { phase: 'during', today, next: upcoming ? { day: upcoming.day, date: upcoming.date } : undefined };
  }
  if (upcoming) return { phase: 'before', next: { day: upcoming.day, date: upcoming.date }, daysUntil: upcoming.offset };
  return { phase: 'after' };
}

const dateRange = (first: Date, last: Date) => {
  const short = { day: 'numeric', month: 'short' } as const;
  const withYear = { ...short, year: 'numeric' } as const;
  return daysBetween(first, last) === 0
    ? first.toLocaleDateString(undefined, withYear)
    : `${first.toLocaleDateString(undefined, short)} – ${last.toLocaleDateString(undefined, withYear)}`;
};

/** When a trip is, for its card on the trip list: "On now · day 2 of 5", "Starts in 12 days" or its dates. */
export function tripWhen(itinerary: Pick<Itinerary, 'days' | 'startDate' | 'coverYear'>, now = new Date()): { label: string; live: boolean } | null {
  const dates = [...tripDates(itinerary, now).values()];
  if (dates.length === 0) return null;
  const moment = tripMoment(itinerary, now);
  if (moment.phase === 'during') {
    return { label: moment.today ? `On now · day ${moment.today.day} of ${itinerary.days.length}` : 'On now', live: true };
  }
  if (moment.phase === 'before' && moment.daysUntil !== undefined && moment.daysUntil <= 60) {
    return { label: moment.daysUntil === 1 ? 'Starts tomorrow' : `Starts in ${moment.daysUntil} days`, live: false };
  }
  const first = dates.reduce((a, b) => (a < b ? a : b));
  const last = dates.reduce((a, b) => (a > b ? a : b));
  return { label: dateRange(first, last), live: false };
}

/** Minutes after midnight for "14:00" or "2:00 PM"; null for anything else. */
export function minutesOfDay(time: string | undefined): number | null {
  const value = time?.trim() ?? '';
  const match = /^(\d{1,2})[:.](\d{2})\s*([AaPp][Mm])?$/.exec(value);
  if (!match) return null;
  let hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (match[3]) {
    if (hours < 1 || hours > 12) return null;
    hours = (hours % 12) + (match[3].toLowerCase() === 'pm' ? 12 : 0);
  }
  if (hours > 23 || minutes > 59) return null;
  return hours * 60 + minutes;
}

/** How long a stop is assumed to last when nothing follows it. */
const LAST_STOP_MINUTES = 3 * 60;

/**
 * What is happening now on a day and what comes next, by the activities'
 * times. Indexes are into the list given; activities without a time are skipped.
 */
export function activityMoment(activities: Pick<Activity, 'time'>[], now = new Date()): { current: number | null; next: number | null } {
  const minutesNow = now.getHours() * 60 + now.getMinutes();
  const timed = activities
    .map((activity, index) => ({ index, minutes: minutesOfDay(activity.time) }))
    .filter((entry): entry is { index: number; minutes: number } => entry.minutes !== null)
    .sort((a, b) => a.minutes - b.minutes);
  const nextEntry = timed.find((entry) => entry.minutes > minutesNow);
  const started = timed.filter((entry) => entry.minutes <= minutesNow).pop();
  const current = started && (nextEntry || minutesNow - started.minutes < LAST_STOP_MINUTES) ? started.index : null;
  return { current, next: nextEntry?.index ?? null };
}

/** "in 45 min", "in 2 h 10 min". */
export function timeUntil(time: string | undefined, now = new Date()): string | null {
  const minutes = minutesOfDay(time);
  if (minutes === null) return null;
  const gap = minutes - (now.getHours() * 60 + now.getMinutes());
  if (gap <= 0) return null;
  if (gap < 60) return `in ${gap} min`;
  const rest = gap % 60;
  return `in ${Math.floor(gap / 60)} h${rest ? ` ${rest} min` : ''}`;
}

/** One stop on a trip being planned: a place and how many days are spent there. */
export interface PlannedStop {
  city: string;
  days: number;
  /** The stop's country, on a trip to several. */
  country?: string;
}

export const MAX_PLANNED_DAYS = 60;

/**
 * Several places typed into one box, as separate stops: "Osaka, Kyoto",
 * "Osaka → Kyoto → Osaka" or "Osaka and Nara". A country named after a city
 * ("Kyoto, Japan") is dropped, since the trip already knows its country, and
 * a country's own name ("Trinidad and Tobago") stays whole.
 */
export function splitPlaces(text: string): string[] {
  const whole = text.trim();
  if (!whole) return [];
  if (isCountryName(whole)) return [whole];
  const parts = whole
    .split(/\s*(?:[,;→\n]|->|=>)\s*|\s+(?:and|then|&)\s+/i)
    .map((part) => part.trim())
    .filter(Boolean);
  const places = parts.length > 1 && parts.some((part) => !isCountryName(part))
    ? parts.filter((part) => !isCountryName(part))
    : parts;
  // The same place twice in a row is one stay.
  return places.filter((place, index) => index === 0 || place.toLowerCase() !== places[index - 1].toLowerCase());
}

/**
 * New days for a list of stops, numbered after the trip's last day and dated
 * from `start` when given. Titles are left empty for `withStarterTitles` to
 * fill in once the days are in place, since they depend on the days around them.
 */
export function planDays(stops: PlannedStop[], firstNumber: number, start: Date | null): DayPlan[] {
  const days: DayPlan[] = [];
  stops.forEach((stop) => {
    const city = stop.city.trim();
    for (let n = 0; n < stop.days; n += 1) {
      const index = days.length;
      days.push({
        day: firstNumber + index,
        date: start ? formatDayDate(addDays(start, index)) : '',
        city,
        ...(stop.country ? { country: stop.country } : {}),
        title: '',
        activities: [],
      });
    }
  });
  return days;
}

/* ─── Days as slots ───
 * A day's number and date are a place in the calendar; its plan (city,
 * title, activities) is what happens there. Moving, adding or removing days
 * moves plans between dates, so dates stay in order and photos, which are
 * filed by day number, stay with the date they were taken on. */

type Plan = Omit<DayPlan, 'day' | 'date' | 'photos'>;

const planOf = (day: DayPlan): Plan => {
  const { day: _day, date: _date, photos: _photos, ...plan } = day;
  void _day; void _date; void _photos;
  return plan;
};

const fillSlots = (slots: DayPlan[], plans: Plan[]): DayPlan[] =>
  slots.map((slot, index) => ({
    ...plans[index],
    day: slot.day,
    date: slot.date,
    ...(slot.photos ? { photos: slot.photos } : {}),
  }));

/** The plan at `from` moved to `to`; every date keeps its place. */
export function movePlan(days: DayPlan[], from: number, to: number): DayPlan[] {
  if (from === to || from < 0 || to < 0 || from >= days.length || to >= days.length) return days;
  const plans = days.map(planOf);
  const [moved] = plans.splice(from, 1);
  plans.splice(to, 0, moved);
  return fillSlots(days, plans);
}

/**
 * A blank day straight after `index`, in the same place. The plans after it
 * move one date later and the trip gains a day at the end.
 */
export function insertDayAfter(days: DayPlan[], index: number, itinerary: Pick<Itinerary, 'days' | 'startDate' | 'coverYear'>): DayPlan[] {
  const source = days[index];
  if (!source) return days;
  const plans = days.map(planOf);
  plans.splice(index + 1, 0, { city: source.city, ...(source.country ? { country: source.country } : {}), title: '', activities: [] });
  const next = dayAfterTrip({ ...itinerary, days });
  const lastSlot: DayPlan = { day: days.length + 1, date: next ? formatDayDate(next) : '', city: '', title: '', activities: [] };
  return fillSlots([...days, lastSlot], plans);
}

/** The plan at `index` taken out. The plans after it move one date earlier and the trip's last date goes. */
export function removeDayAt(days: DayPlan[], index: number): DayPlan[] {
  if (index < 0 || index >= days.length || days.length <= 1) return days;
  const plans = days.map(planOf);
  plans.splice(index, 1);
  return fillSlots(days.slice(0, -1), plans);
}

/** The day at `index` spent in `city` instead. */
export function setDayCity(days: DayPlan[], index: number, city: string, country?: string): DayPlan[] {
  const name = city.trim();
  if (!name || !days[index]) return days;
  return days.map((day, position) => {
    if (position !== index) return day;
    const { country: _old, ...rest } = day;
    void _old;
    return { ...rest, city: name, ...(country ? { country } : {}) };
  });
}

/* ─── Starter titles ─── */

const STARTER_TITLES = [/^Arrive in .+$/, /^On to .+$/, /^Back to .+$/, /^Last day in .+$/, /^.+, day \d+$/];

/** Whether a title is one the app wrote, rather than one somebody typed. */
export const isStarterTitle = (title: string | undefined) =>
  !title?.trim() || STARTER_TITLES.some((pattern) => pattern.test(title.trim()));

/**
 * The days with the app's own titles brought in line with where each day is:
 * "Arrive in Chongqing", "Chongqing, day 2", "On to Chengdu", "Back to
 * Chongqing", "Last day in Chongqing". Titles somebody wrote are kept.
 */
export function withStarterTitles(days: DayPlan[]): DayPlan[] {
  const seen = new Map<string, number>();
  return days.map((day, index) => {
    const city = day.city.trim();
    const key = city.toLowerCase();
    const daysHereSoFar = (seen.get(key) ?? 0) + 1;
    const previous = index > 0 ? days[index - 1].city.trim().toLowerCase() : null;
    const visitedBefore = (seen.get(key) ?? 0) > 0;
    seen.set(key, daysHereSoFar);
    if (!isStarterTitle(day.title) || !city) return day;

    const moved = previous !== null && previous !== key;
    const title = index === 0
      ? `Arrive in ${city}`
      : moved
        ? `${visitedBefore ? 'Back to' : 'On to'} ${city}`
        : index === days.length - 1
          ? `Last day in ${city}`
          : `${city}, day ${daysHereSoFar}`;
    return title === day.title ? day : { ...day, title };
  });
}

/** One stretch of days in the same place, for showing the route. */
export interface RouteLeg {
  city: string;
  /** Index of the stretch's first day. */
  start: number;
  count: number;
}

/** The trip as stretches of consecutive days in one place: Chongqing 3, Chengdu 4, Chongqing 2. */
export function routeOf(days: Pick<DayPlan, 'city'>[]): RouteLeg[] {
  const legs: RouteLeg[] = [];
  days.forEach((day, index) => {
    const city = day.city.trim();
    const last = legs[legs.length - 1];
    if (last && last.city.toLowerCase() === city.toLowerCase()) last.count += 1;
    else legs.push({ city, start: index, count: 1 });
  });
  return legs;
}

/**
 * The trip with a new list of days. Keeps the city list and the home page's
 * day count in step, unless that count was written by hand.
 */
export function withDays<T extends Itinerary>(itinerary: T, days: DayPlan[]): T {
  const cities = Array.from(new Set([...itinerary.cities, ...days.map((day) => day.city.trim()).filter(Boolean)]))
    .filter((city) => days.some((day) => day.city.trim() === city) || !itinerary.days.some((day) => day.city.trim() === city));
  const badgeWasCount = !itinerary.heroDayBadge || itinerary.heroDayBadge.trim() === String(itinerary.days.length);
  return {
    ...itinerary,
    cities,
    days,
    ...(badgeWasCount ? { heroDayBadge: String(days.length) } : {}),
  };
}

/** The date after the trip's last dated day, for adding days at the end. */
export function dayAfterTrip(itinerary: Pick<Itinerary, 'days' | 'startDate' | 'coverYear'>): Date | null {
  const dates = tripDates(itinerary);
  const last = [...itinerary.days].reverse().find((day) => dates.has(day.day));
  if (!last) return null;
  const lastIndex = itinerary.days.indexOf(last);
  return addDays(dates.get(last.day)!, itinerary.days.length - lastIndex);
}
