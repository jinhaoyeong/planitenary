import type { DayPlan } from '../data';

/** Colours that tell places apart at a glance, in the order places first appear. */
const PLACE_COLOURS = ['#2563EB', '#D97706', '#059669', '#DB2777', '#7C3AED', '#0891B2', '#DC2626', '#65A30D'];

/** A colour for each place on the trip, the same everywhere it shows. */
export function placeColours(days: Pick<DayPlan, 'city'>[]): (city: string) => string {
  const order: string[] = [];
  days.forEach((day) => {
    const key = day.city.trim().toLowerCase();
    if (key && !order.includes(key)) order.push(key);
  });
  return (city: string) => {
    const index = order.indexOf(city.trim().toLowerCase());
    return PLACE_COLOURS[(index < 0 ? 0 : index) % PLACE_COLOURS.length];
  };
}
