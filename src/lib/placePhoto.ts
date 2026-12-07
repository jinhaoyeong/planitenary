/**
 * A photo of a place for a trip's cover, from the place's Wikipedia article.
 * Found once and remembered on this device, so the cover shows offline too
 * once the browser has the image.
 */

export interface PlacePhoto {
  /** The image, sized for a cover. */
  url: string;
  /** The article the photo comes from, for the credit link. */
  page: string;
  title: string;
}

interface WikiImage { source: string; width: number }
interface WikiSummary {
  type?: string;
  title?: string;
  thumbnail?: WikiImage;
  originalimage?: WikiImage;
  content_urls?: { desktop?: { page?: string } };
}

const CACHE_KEY = 'place-photos';
const COVER_WIDTH = 1280;

type Cache = Record<string, PlacePhoto | null>;

const readCache = (): Cache => {
  try {
    const parsed = JSON.parse(localStorage.getItem(CACHE_KEY) || '{}') as unknown;
    return parsed && typeof parsed === 'object' ? (parsed as Cache) : {};
  } catch {
    return {};
  }
};

const remember = (key: string, photo: PlacePhoto | null) => {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify({ ...readCache(), [key]: photo }));
  } catch {
    // Storage full: the photo is simply looked up again next time.
  }
};

/** Map and flag drawings make poor covers; only photographs are used. */
const isPhotograph = (source: string) => /\.(jpe?g|webp)$/i.test(source.split('?')[0]);

const coverImage = (page: WikiSummary): string | null => {
  const original = page.originalimage;
  if (!original || !isPhotograph(original.source)) return null;
  if (original.width <= COVER_WIDTH) return original.source;
  return page.thumbnail?.source.replace(/\/\d+px-/, `/${COVER_WIDTH}px-`) ?? original.source;
};

const lookups = new Map<string, Promise<PlacePhoto | null>>();

/** The lead photo of a place's article, or null when it has none or cannot be reached. */
export function placePhoto(place: string): Promise<PlacePhoto | null> {
  const key = place.trim().toLowerCase();
  if (!key) return Promise.resolve(null);
  const cache = readCache();
  if (key in cache) return Promise.resolve(cache[key]);
  const pending = lookups.get(key);
  if (pending) return pending;

  const lookup = fetch(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(place.trim().replace(/ /g, '_'))}`)
    .then(async (response) => {
      if (response.status === 404) {
        remember(key, null);
        return null;
      }
      if (!response.ok) return null;
      const page = (await response.json()) as WikiSummary;
      const url = page.type === 'standard' ? coverImage(page) : null;
      const photo = url
        ? { url, page: page.content_urls?.desktop?.page ?? `https://en.wikipedia.org/wiki/${encodeURIComponent(place)}`, title: page.title ?? place }
        : null;
      remember(key, photo);
      return photo;
    })
    // Offline or blocked: try again another time.
    .catch(() => null)
    .finally(() => lookups.delete(key));
  lookups.set(key, lookup);
  return lookup;
}

/** The first of these places that has a photo. */
export async function firstPlacePhoto(places: string[]): Promise<PlacePhoto | null> {
  for (const place of places) {
    const photo = await placePhoto(place);
    if (photo) return photo;
  }
  return null;
}
