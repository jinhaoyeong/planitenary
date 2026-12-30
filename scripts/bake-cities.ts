/**
 * Reads the well-known cities from the open map and saves them in
 * public/cities, so the app shows them at once and without the map's servers.
 *
 *   npm run bake-cities            every city
 *   npm run bake-cities -- Tokyo   only these
 *
 * Map data © OpenStreetMap contributors, served by OpenFreeMap; heights from
 * the Terrain Tiles on AWS; what there is to see from Wikidata. What was fetched
 * is kept in .bake (not in git).
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { EXTENT, packCityMap, placeOn } from '../src/lib/cityMap/format';
import { GROUND_DETAIL, frameAround, groundAround } from '../src/lib/cityMap/frame';
import { MAP_TILES, GROUND_TILES } from '../src/lib/cityMap/loadMap';
import { readCityMap, type MapSources } from '../src/lib/cityMap/readMap';
import { chooseSights, readSights, sightsAddress } from '../src/lib/cityMap/sights';
import { cityFile, famousCityNames, groundFile, placesIn } from '../src/lib/cityPlaces';

const KEPT = '.bake';
mkdirSync(KEPT, { recursive: true });
mkdirSync('public/cities', { recursive: true });

let busy = 0;
const waiting: (() => void)[] = [];
/** A few at a time, to go easy on servers that are free for everyone. */
const fetchKept = async (url: string, name: string): Promise<Uint8Array | null> => {
  const file = `${KEPT}/${name}`;
  if (existsSync(file)) {
    const kept = readFileSync(file);
    return kept.length ? new Uint8Array(kept) : null;
  }
  while (busy >= 5) await new Promise<void>((go) => waiting.push(go));
  busy += 1;
  try {
    for (let attempt = 0; ; attempt += 1) {
      const response = await fetch(url, { headers: { 'User-Agent': 'city-model-build/1.0' } });
      if (response.status === 404 || response.status === 204) {
        writeFileSync(file, '');
        return null;
      }
      if (response.ok) {
        const bytes = new Uint8Array(await response.arrayBuffer());
        writeFileSync(file, bytes);
        return bytes;
      }
      if (attempt > 3) throw new Error(`${response.status} for ${url}`);
      await new Promise((go) => setTimeout(go, 2000 * (attempt + 1)));
    }
  } finally {
    busy -= 1;
    waiting.shift()?.();
  }
};

/** The pixels of a plain 8-bit PNG without interlacing, which is all the height tiles are. */
const readPng = (bytes: Uint8Array) => {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const [width, height] = [view.getUint32(16), view.getUint32(20)];
  const channels = { 2: 3, 6: 4 }[bytes[25]];
  if (!channels || bytes[24] !== 8) throw new Error('Not the kind of picture expected.');
  const parts: Uint8Array[] = [];
  for (let at = 8; at < bytes.length;) {
    const length = view.getUint32(at);
    if (String.fromCharCode(...bytes.subarray(at + 4, at + 8)) === 'IDAT') parts.push(bytes.subarray(at + 8, at + 8 + length));
    at += length + 12;
  }
  const raw = inflateSync(Buffer.concat(parts));
  const row = width * channels;
  const pixels = new Uint8Array(row * height);
  for (let y = 0; y < height; y += 1) {
    const filter = raw[y * (row + 1)];
    for (let i = 0; i < row; i += 1) {
      const left = i >= channels ? pixels[y * row + i - channels] : 0;
      const up = y ? pixels[(y - 1) * row + i] : 0;
      const corner = y && i >= channels ? pixels[(y - 1) * row + i - channels] : 0;
      const guess = left + up - corner;
      const [dl, du, dc] = [Math.abs(guess - left), Math.abs(guess - up), Math.abs(guess - corner)];
      const add = [0, left, up, (left + up) >> 1, dl <= du && dl <= dc ? left : du <= dc ? up : corner][filter];
      pixels[y * row + i] = raw[y * (row + 1) + 1 + i] + add;
    }
  }
  return { pixels, channels };
};

const { tiles: [tileUrl] } = (await (await fetch(MAP_TILES)).json()) as { tiles: string[] };
const at = (url: string, z: number, x: number, y: number) => url.replace('{z}', String(z)).replace('{x}', String(x)).replace('{y}', String(y));
const sources: MapSources = {
  tile: (z, x, y) => fetchKept(at(tileUrl, z, x, y), `map-${z}-${x}-${y}`),
  ground: async (z, x, y) => {
    const bytes = await fetchKept(at(GROUND_TILES, z, x, y), `ground-${z}-${x}-${y}`);
    return bytes && readPng(bytes);
  },
};

const wanted = process.argv.slice(2);
let total = 0;
for (const name of wanted.length ? wanted : famousCityNames()) {
  const file = cityFile(name);
  const frame = frameAround(placesIn(name).flatMap(({ coords }) => (coords ? [coords] : [])));
  if (!file || !frame) {
    console.log(`${name}: not a city the app knows`);
    continue;
  }
  const isOurs = file === 'chongqing' || file === 'chengdu';
  const map = await readCityMap(frame, sources, { fine: isOurs ? 20000 : 4500, most: isOurs ? 12000 : 9000, single: isOurs, sightsAt: placesIn(name).flatMap(({ coords }) => (coords ? [coords] : [])) });
  const answer = await fetchKept(sightsAddress(frame, 4), `sights-${file}-${frame.lat.toFixed(3)},${frame.lng.toFixed(3)},${frame.half}.json`);
  if (!answer) throw new Error(`Nothing was said about the sights of ${name}.`);
  // The two cities made by hand already have everything there is to see.
  map.sights = chooseSights(readSights(JSON.parse(new TextDecoder().decode(answer))), frame, placesIn(name), isOurs ? 26 : 24);
  const bytes = packCityMap(map);
  writeFileSync(`public/cities/${file}.bin`, bytes);
  total += bytes.length;
  const heights = [...map.ground].sort((a, b) => a - b);
  console.log(`${name}: ${(frame.half * 2 / 1000).toFixed(1)} km across, ${Math.round(bytes.length / 1024)} KB, ${map.buildings.length} buildings (${map.buildings.filter(({ isGuess }) => isGuess).length} filled in), ${map.roads.length} roads, ${map.rails.length} railways, ${map.cables.length} cable cars, ${map.boats.length} boat routes, ${map.sights.filter(({ isListed }) => !isListed).length} more sights, land ${Math.round(heights[0])} to ${Math.round(heights[heights.length - 1])} m`);
  // Places beyond the city's square come with a small piece of the map of their own.
  const place = placeOn(frame);
  const edge = EXTENT * 0.012;
  for (const { id, name: placeName, coords } of placesIn(name)) {
    if (!coords || place(coords).every((value) => value > edge && value < EXTENT - edge)) continue;
    const ground = await readCityMap(groundAround(coords, placeName), sources, GROUND_DETAIL);
    const packed = packCityMap(ground);
    writeFileSync(`public/cities/${groundFile(name, id)}.bin`, packed);
    total += packed.length;
    console.log(`  ${placeName}: ${Math.round(packed.length / 1024)} KB, ${ground.buildings.length} buildings, ${ground.roads.length} roads, ${ground.airfield.runways.length} runways, ${ground.airfield.taxiways.length} taxiways`);
  }
}
console.log(`${Math.round(total / 1024)} KB in all`);
