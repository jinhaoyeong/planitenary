import { useEffect, useState } from 'react';
import { firstPlacePhoto, type PlacePhoto } from '../lib/placePhoto';

/** A cover photo for the first of these places that has one; null while looking or when none does. */
export function usePlacePhoto(places: string[]): PlacePhoto | null {
  const key = places.map((place) => place.trim()).filter(Boolean).join('|');
  const [found, setFound] = useState<{ key: string; photo: PlacePhoto | null }>({ key: '', photo: null });

  useEffect(() => {
    if (!key) return;
    let cancelled = false;
    void firstPlacePhoto(key.split('|')).then((photo) => {
      if (!cancelled) setFound({ key, photo });
    });
    return () => { cancelled = true; };
  }, [key]);

  return found.key === key ? found.photo : null;
}
