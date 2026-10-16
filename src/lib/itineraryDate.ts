import type { Itinerary } from '../data';
import { isIsoDate, toLocalDate } from './dateRange';
import { resolveDayDate } from './itineraryEditing';

/** Calendar labels share the trip's actual year; undated legacy plans stay undated. */
export function itineraryDateLabel(itinerary: Pick<Itinerary, 'days' | 'tripProfile'>, dayIndex: number) {
  const stored = itinerary.days[dayIndex]?.date ?? '';
  if (!itinerary.days[dayIndex]) return { date: stored };
  const iso = resolveDayDate(itinerary, dayIndex);
  if (!isIsoDate(iso)) return { date: stored };

  // Parse and format in local calendar time together. Parsing a bare ISO date
  // as UTC would show the previous weekday for travellers west of Greenwich.
  const date = toLocalDate(iso);
  return {
    iso,
    date: date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
    weekday: date.toLocaleDateString('en-US', { weekday: 'short' }),
    fullWeekday: date.toLocaleDateString('en-US', { weekday: 'long' }),
    accessibleDate: date.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }),
  };
}
