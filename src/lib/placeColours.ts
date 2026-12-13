import type { DayPlan } from '../data';
import { tripPlaceList } from './dayRoute';

/**
 * Colours that tell places apart at a glance, in the order places first appear:
 * sea, sunset, palm, sky, lilac, amber, terracotta, indigo. Deep enough to
 * read as text on white. None is pink, so a place never looks like a button.
 */
const PLACE_COLOURS = ['#0E8F8B', '#E0562F', '#2F9A5B', '#2C86C9', '#7E5BC9', '#C98A0C', '#B4582B', '#3E5BA9'];

/** A colour for each place on the trip, the same everywhere it shows. */
export function placeColours(days: Pick<DayPlan, 'day' | 'city' | 'activities'>[]): (city: string) => string {
  // Places stayed in keep their colours; places visited for the day come after.
  const order = tripPlaceList(days).map((place) => place.toLowerCase());
  return (city: string) => {
    const index = order.indexOf(city.trim().toLowerCase());
    const colour = PLACE_COLOURS[(index < 0 ? 0 : index) % PLACE_COLOURS.length];
    // Lifted towards the text colour at night (--place-lift), so it still reads on a dark page.
    return `color-mix(in srgb, ${colour} calc(100% - var(--place-lift, 0%)), var(--ink))`;
  };
}
