import type { DayPlan, Itinerary } from '../data';
import { sanitizeTripProfile } from './tripProfile';

/**
 * The trip read as a route: consecutive days in the same city form one stop.
 * Shared by the timetable overview and the day view, which colours each day
 * with its stop's line.
 */

export interface StaySegment {
  city: string;
  days: DayPlan[];
}

export function resolvedDayCity(itinerary: Itinerary, index: number): string {
  const profile = sanitizeTripProfile(itinerary.tripProfile);
  const profileRoute = profile?.cityStays?.flatMap((stay) =>
    Array.from({ length: Math.max(0, stay.days) }, () => stay.city),
  ) ?? [];
  const routeCities = profile?.cityStays?.length
    ? profile.cityStays.map((stay) => stay.city)
    : itinerary.cities;
  const evenlyDistributedCity = routeCities.length
    ? routeCities[Math.min(routeCities.length - 1, Math.floor((index * routeCities.length) / Math.max(1, itinerary.days.length)))]
    : '';
  const day = itinerary.days[index];
  return day?.stayCity?.trim()
    || day?.city?.trim()
    || profileRoute[index]
    || profileRoute[profileRoute.length - 1]
    || evenlyDistributedCity
    || 'Trip day';
}

export function staySegments(itinerary: Itinerary): StaySegment[] {
  const profile = sanitizeTripProfile(itinerary.tripProfile);
  const profileRoute = profile?.cityStays?.flatMap((stay) =>
    Array.from({ length: Math.max(0, stay.days) }, () => stay.city),
  ) ?? [];
  const routeCities = profile?.cityStays?.length
    ? profile.cityStays.map((stay) => stay.city)
    : itinerary.cities;
  const evenlyDistributedRoute = itinerary.days.map((_, index) => {
    if (!routeCities.length) return '';
    const cityIndex = Math.min(
      routeCities.length - 1,
      Math.floor((index * routeCities.length) / Math.max(1, itinerary.days.length)),
    );
    return routeCities[cityIndex];
  });

  return itinerary.days.reduce<StaySegment[]>((segments, day, index) => {
    // A saved day remains authoritative. Older trips sometimes predate the
    // stay-city field, so presentation falls back to the traveller's stored
    // city-stay plan before using an even route preview as a last resort.
    const city = day.stayCity?.trim()
      || day.city?.trim()
      || profileRoute[index]
      || profileRoute[profileRoute.length - 1]
      || evenlyDistributedRoute[index]
      || resolvedDayCity(itinerary, index);
    const last = segments[segments.length - 1];
    if (last?.city === city) last.days.push(day);
    else segments.push({ city, days: [day] });
    return segments;
  }, []);
}

/** Each day's stop on the route, counted from 0, so a day carries its city's line colour. */
export function stopIndexByDay(itinerary: Itinerary): Map<number, number> {
  const byDay = new Map<number, number>();
  staySegments(itinerary).forEach((segment, index) => {
    segment.days.forEach((day) => byDay.set(day.day, index));
  });
  return byDay;
}

