import { cityCentre } from '../askMap';
import { cityFile, wellKnownCities, UNNAMED_CITY } from '../cityPlaces';
import type { ModelCity } from '../cityScenes';
import { countryName, plainText } from '../countries';
import { metresBetween, packCityMap, unpackCityMap, type CityMap, type MapFrame, VERSION } from './format';
import { GROUND_DETAIL, groundAround } from './frame';
import type { MapDetail, MapSources } from './readMap';
import { chooseSights, fillSights, readSights, sightsAddress } from './sights';

/** OpenStreetMap as vector tiles, free to use and without a key. The address names each week's edition. */
export const MAP_TILES = 'https://tiles.openfreemap.org/planet';
/** Heights of the land all over the world, as pictures. */
export const GROUND_TILES = 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png';

const at = (url: string, z: number, x: number, y: number) => url.replace('{z}', String(z)).replace('{x}', String(x)).replace('{y}', String(y));

let edition: Promise<string> | null = null;
const tileUrl = () => {
  edition ??= fetch(MAP_TILES).then(async (response) => {
    if (!response.ok) throw new Error(`The map did not answer (${response.status}).`);
    return ((await response.json()) as { tiles: string[] }).tiles[0];
  });
  edition.catch(() => { edition = null; });
  return edition;
};

const sources: MapSources = {
  tile: async (z, x, y) => {
    const response = await fetch(at(await tileUrl(), z, x, y));
    if (response.status === 404 || response.status === 204) return null;
    if (!response.ok) throw new Error(`The map did not answer (${response.status}).`);
    return new Uint8Array(await response.arrayBuffer());
  },
  ground: async (z, x, y) => {
    const response = await fetch(at(GROUND_TILES, z, x, y));
    if (!response.ok) return null;
    // As they are: a colour changed even slightly would be a hill.
    const picture = await createImageBitmap(await response.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const pen = canvas.getContext('2d', { willReadFrequently: true });
    if (!pen) return null;
    pen.drawImage(picture, 0, 0);
    picture.close();
    return { pixels: pen.getImageData(0, 0, 256, 256).data, channels: 4 };
  },
};

/** Maps read on this device, for the next time and for when there is no signal. */
const SHELF = 'city-maps-5';
/** Said on a kept map that came with what people write about its sights, and by which rules they were chosen. */
const HAS_SIGHTS = 'X-Sights';
const SIGHT_RULES = '2';
/** Goes up when the files that come with the app say something new, while they are read the same way. */
const FILES = 2;
const shelfName = ({ lat, lng, half }: MapFrame) => `/cities/${lat.toFixed(4)},${lng.toFixed(4)},${half}.bin`;

const loading = new Map<string, Promise<CityMap>>();
const once = (key: string, load: () => Promise<CityMap>) => {
  const before = loading.get(key);
  if (before) return before;
  const job = load();
  loading.set(key, job);
  // It can be asked for again after it failed; the engine keeps what it built.
  job.then(() => loading.delete(key), () => loading.delete(key));
  return job;
};

/** A well-known city, which comes with the app. */
const loadKnownCity = (file: string) => once(file, async () => {
  // The version is in the address, so that a phone never opens a kept file it can no longer read, or that knows less.
  const response = await fetch(`/cities/${file}.bin?v=${VERSION}.${FILES}`);
  if (!response.ok) throw new Error(`The model of ${file} is missing (${response.status}).`);
  return unpackCityMap(new Uint8Array(await response.arrayBuffer()));
});

/** What people write about in a place; nothing when that can't be asked now, and then the map's own names have to do. */
const sightsAround = async (frame: MapFrame) => {
  try {
    const response = await fetch(sightsAddress(frame), { signal: AbortSignal.timeout(9000) });
    if (!response.ok) return null;
    return chooseSights(readSights(await response.json()), frame, [], 20);
  } catch {
    return null;
  }
};

/** Any other place, read from the open map and then kept. */
const loadPlace = (frame: MapFrame, detail: MapDetail = { fine: 1500, most: 8000, wantsSights: true }): Promise<CityMap> => {
  const name = shelfName(frame);
  return once(name, async () => {
    const shelf = 'caches' in window ? await caches.open(SHELF).catch(() => null) : null;
    // What older versions kept has other roads, or knows less about its sights.
    if (shelf) for (const old of ['city-maps-2', 'city-maps-3', 'city-maps-4']) void caches.delete(old).catch(() => {});
    const kept = await shelf?.match(name);
    const found = detail.wantsSights && kept?.headers.get(HAS_SIGHTS) !== SIGHT_RULES ? sightsAround(frame) : Promise.resolve(null);
    const keep = (map: CityMap, isWhole: boolean) => shelf?.put(name, new Response(new Blob([packCityMap(map) as BlobPart]), isWhole ? { headers: { [HAS_SIGHTS]: SIGHT_RULES } } : {})).catch(() => undefined);
    const withSights = (map: CityMap, sights: Awaited<typeof found>): CityMap => (sights ? { ...map, sights: fillSights(sights, map.sights.filter(({ fame }) => !fame), frame) } : map);
    if (kept) {
      try {
        const map = unpackCityMap(new Uint8Array(await kept.arrayBuffer()));
        const sights = await found;
        if (!sights) return map;
        const whole = withSights(map, sights);
        await keep(whole, true);
        return whole;
      } catch { /* Saved by an older version of the app: read it again. */ }
    }
    const { readCityMap } = await import('./readMap');
    const [plainMap, sights] = await Promise.all([readCityMap(frame, sources, detail), found]);
    const map = withSights(plainMap, sights);
    await keep(map, Boolean(sights) || !detail.wantsSights);
    return map;
  });
};

/** The real ground around a place far from its city; the places the app knows come with theirs. */
export const loadGround = async (coords: [number, number], name: string, file?: string): Promise<CityMap> => {
  if (file) {
    try {
      return await loadKnownCity(file);
    } catch { /* Not among the files: the open map has it too. */ }
  }
  return loadPlace(groundAround(coords, name), GROUND_DETAIL);
};

/** Nobody knows where this is, so there is no map of it. */
export class NowhereError extends Error {}

/** The city to look for: a trip that only has a country yet shows the country's best-known one. */
const nameFor = ({ name, country }: ModelCity) =>
  (country && (name === UNNAMED_CITY || plainText(name) === plainText(countryName(country))) ? wellKnownCities(country)[0] : name);

/** Half the width of the model, wider in steps for stops further out. */
const STEPS = [4500, 6500, 9000];
const stepFor = ({ stops }: ModelCity) => {
  const places = stops.flatMap(({ coords, isRough }) => (coords && !isRough ? [coords] : []));
  const middle = (values: number[]) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];
  if (!places.length) return STEPS[0];
  const heart: [number, number] = [middle(places.map(([lat]) => lat)), middle(places.map(([, lng]) => lng))];
  const reach = Math.max(0, ...places.map((place) => metresBetween(place, heart)).filter((distance) => distance < 12000));
  return STEPS.find((step) => reach < step * 0.85) ?? STEPS[STEPS.length - 1];
};

/** Which map a city stands on: the same for as long as nothing moves it. */
export const mapIdOf = (city: ModelCity): string => {
  const name = nameFor(city);
  return cityFile(name) ?? `${plainText(name) || name.trim()}|${city.country ?? ''}|${stepFor(city)}`;
};

/** The real map under a city: the one that comes with the app, or read there and then. */
export const loadCityMap = async (city: ModelCity): Promise<CityMap> => {
  const name = nameFor(city);
  const file = cityFile(name);
  if (file) return loadKnownCity(file);
  const centre = name === UNNAMED_CITY ? null : await cityCentre(name, city.country);
  const place = centre ?? city.stops.find(({ coords, isRough }) => coords && !isRough)?.coords;
  if (!place) throw new NowhereError(`Nobody knows where ${name} is.`);
  return loadPlace({ lat: Number(place[0].toFixed(4)), lng: Number(place[1].toFixed(4)), half: stepFor(city) });
};
