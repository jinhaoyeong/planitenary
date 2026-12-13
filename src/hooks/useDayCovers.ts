import { useEffect, useMemo, useState } from 'react';
import type { DayPhoto, DayPlan } from '../data';
import { placePhoto, stopPhoto, type PlacePhoto } from '../lib/placePhoto';
import { timeOrder } from '../lib/dayRoute';

export interface DayCover {
  url: string;
  /** The article the photo comes from; missing when it is one of the travellers' own. */
  credit?: string;
}

/** The kinds of stop worth looking up: places with a name, not a check-in or a train. */
const SIGHTS = new Set(['sight', 'culture', 'nature']);
/** How many of a day's stops to try before making do with its city. */
const STOPS_TO_TRY = 3;

/**
 * A picture for each day: one the travellers took that day, else one of the
 * first sight on its plan that has one, else its city. The same picture never
 * shows on two days; a day left without one gets a plain coloured cover.
 */
export function useDayCovers(days: DayPlan[], ownPhotos: Record<number, DayPhoto[]>): Map<number, DayCover> {
  const wanted = useMemo(
    () => days.map((day) => ({
      day: day.day,
      city: day.city.trim(),
      stops: timeOrder(day.activities)
        .map((index) => day.activities[index])
        .filter((activity) => SIGHTS.has(activity.type))
        .slice(0, STOPS_TO_TRY)
        .map((activity) => ({ name: activity.name, city: activity.place?.trim() || day.city.trim() })),
    })),
    [days],
  );
  const key = JSON.stringify(wanted);
  const [found, setFound] = useState<{ key: string; photos: Map<number, PlacePhoto> }>({ key: '', photos: new Map() });

  useEffect(() => {
    let cancelled = false;
    const photos = new Map<number, PlacePhoto>();
    const used = new Set<string>();
    const take = (day: number, photo: PlacePhoto | null) => {
      if (!photo || used.has(photo.page)) return false;
      used.add(photo.page);
      photos.set(day, photo);
      return true;
    };
    void (async () => {
      for (const { day, city, stops } of JSON.parse(key) as typeof wanted) {
        let done = false;
        for (const stop of stops) {
          if (cancelled) return;
          done = take(day, await stopPhoto(stop.name, stop.city));
          if (done) break;
        }
        if (!done && city) done = take(day, await placePhoto(city));
        if (cancelled) return;
        // Shown as they come in, so the first days don't wait for the last.
        if (done) setFound({ key, photos: new Map(photos) });
      }
    })();
    return () => { cancelled = true; };
  }, [key]);

  return useMemo(() => {
    const covers = new Map<number, DayCover>();
    for (const day of days) {
      const own = ownPhotos[day.day]?.[0];
      const photo = found.key === key ? found.photos.get(day.day) : undefined;
      if (own) covers.set(day.day, { url: own.dataUrl });
      else if (photo) covers.set(day.day, { url: photo.url, credit: photo.page });
    }
    return covers;
  }, [days, ownPhotos, found, key]);
}
