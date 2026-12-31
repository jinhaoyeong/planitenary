import type { Itinerary } from '../data';

/** Older copies of the same trip need identical IDs before they first sync.
 * New records get unique IDs even when added at the same position offline. */
export function identifyPlans(trip: Itinerary, legacy = false): Itinerary {
  const id = (key: string) => legacy ? key : crypto.randomUUID();
  return {
    ...trip,
    days: trip.days.map((day, i) => ({
      ...day,
      id: day.id || id(`day-${i}`),
      activities: day.activities.map((stop, j) => ({
        ...stop,
        id: stop.id || id(`stop-${i}-${j}`),
      })),
    })),
  };
}

/** An empty time is intentional. Invalid text needs correction before moving an idea. */
export function ideaTime(input: string): string | null {
  if (!input.trim()) return '';
  const match = /^(\d{1,2})(?::(\d{2}))?\s*(am|pm)?$/i.exec(input.trim());
  if (!match) return null;
  let hour = Number(match[1]);
  const minutes = match[2] ?? '00';
  if (match[3]) {
    if (hour < 1 || hour > 12) return null;
    hour = hour % 12 + (match[3].toLowerCase() === 'pm' ? 12 : 0);
  }
  if (hour > 23 || Number(minutes) > 59) return null;
  return String(hour).padStart(2, '0') + ':' + minutes;
}
