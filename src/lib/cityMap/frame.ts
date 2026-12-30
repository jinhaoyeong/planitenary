import { metresBetween, type MapFrame } from './format';

/** The model shows no less than this around its middle, and a city no more than that. */
const LEAST = 3600;
export const CITY = 9000;
/** An island or a stretch of coast, where the places to see lie far apart. */
const REGION = 38000;

/** How much of the real map a place far from its city stands on: an airport comes with its runways. */
export const groundAround = ([lat, lng]: [number, number], name: string): MapFrame => ({
  lat: Number(lat.toFixed(4)),
  lng: Number(lng.toFixed(4)),
  half: /airport|\bfly\b|flight/i.test(name) ? 2300 : /palm|island/i.test(name) ? 3400 : 1100,
});
/** How such a small piece is read. */
export const GROUND_DETAIL = { fine: 6000, most: 2500, single: true };

const middle = (values: number[]) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];

/** The square that takes in these places. The odd one far away is left outside it. */
export const frameAround = (places: [number, number][]): MapFrame | null => {
  if (!places.length) return null;
  const heart: [number, number] = [middle(places.map(([lat]) => lat)), middle(places.map(([, lng]) => lng))];
  const near = [...places].sort((a, b) => metresBetween(a, heart) - metresBetween(b, heart));
  const around = (some: [number, number][]): MapFrame => {
    const [lats, lngs] = [some.map(([lat]) => lat), some.map(([, lng]) => lng)];
    const [south, north, west, east] = [Math.min(...lats), Math.max(...lats), Math.min(...lngs), Math.max(...lngs)];
    const [lat, lng] = [(south + north) / 2, (west + east) / 2];
    const reach = Math.max(metresBetween([south, lng], [north, lng]), metresBetween([lat, west], [lat, east])) / 2;
    return { lat, lng, half: Math.round(Math.max(LEAST, reach * 1.1 + 700)) };
  };
  const most = (limit: number) => {
    let kept = near.length;
    while (kept > 1 && around(near.slice(0, kept)).half > limit) kept -= 1;
    return near.slice(0, kept);
  };
  const city = most(CITY);
  return around(city.length >= near.length * 0.55 ? city : most(REGION));
};
