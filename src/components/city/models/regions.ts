import type { Kit } from '../kit';
import { TONE, cloudPine, cypress, fir, palm, tree, type HouseLook } from './parts';

/** How ordinary streets, trees and roofs look in each part of the world. */

export type Region = 'japan' | 'china' | 'korea' | 'tropics' | 'india' | 'desert' | 'africa' | 'south' | 'north' | 'snow' | 'america' | 'latin' | 'pacific';

const COUNTRIES: Record<Region, string> = {
  japan: 'JP', china: 'CN TW HK MO', korea: 'KR KP',
  tropics: 'VN TH KH LA MM MY ID PH SG BN TL MV',
  india: 'IN LK NP BD BT PK',
  desert: 'AE SA QA KW BH OM YE IR IQ SY JO LB IL PS EG LY TN DZ MA EH SD MR UZ TM TJ AF TR AZ',
  africa: 'NG GH KE TZ UG RW ET ER DJ SO SN GM GN GW SL LR CI ML BF NE TD CM GA CG CD CF GQ ST AO ZM ZW MW MZ BW NA ZA LS SZ MG MU SC KM RE BI TG BJ SS CV YT',
  south: 'IT ES PT GR HR MT CY SM VA MC AL ME MK BA RS SI GI AD BG',
  north: 'GB IE FR DE NL BE LU CH AT LI CZ SK PL HU RO MD UA BY LT LV EE DK GE AM',
  snow: 'NO SE FI IS RU KZ KG MN GL FO',
  america: 'US CA BM',
  latin: 'MX GT BZ HN SV NI CR PA CU DO HT JM PR BS TT BB LC GD VC AG KN DM CO VE EC PE BO BR PY UY AR CL GY SR GF AW CW KY TC GP MQ',
  pacific: 'AU NZ FJ PF WS TO VU SB PG NC GU FM PW MH KI NR TV CK MP AS',
};
const BY_COUNTRY = new Map(Object.entries(COUNTRIES).flatMap(([region, codes]) => codes.split(' ').map((code) => [code, region as Region])));

/** Boxes of latitude and longitude, the first that fits first: for a city whose country isn't known. */
const BOXES: [Region, south: number, north: number, west: number, east: number][] = [
  ['korea', 33, 38.7, 125.8, 129.7], ['japan', 24, 46, 122.8, 146],
  ['tropics', -11, 20.4, 97.4, 127], ['tropics', 20.4, 23.4, 102, 107.6], ['tropics', 10, 28, 92.4, 98], ['tropics', -11, 0, 95, 141],
  ['china', 18, 42.5, 98, 125.8], ['china', 42.5, 53, 117, 135], ['china', 28, 49, 80, 98], ['india', 5, 35.5, 61.5, 97.5],
  ['desert', 12, 41.9, 26, 61.5], ['desert', 35, 42, 52, 74], ['desert', 18, 34.9, -17, 26], ['desert', 34.9, 37.4, -2, 11.6], ['africa', -35, 18, -18, 52],
  ['south', 35.8, 43.4, -9.6, 26], ['south', 43.4, 46.2, 7.5, 19], ['snow', 57, 81, -25, 180], ['snow', 45, 81, 40, 180], ['snow', 59, 84, -73, -12], ['north', 43.4, 60, -11, 40],
  ['latin', 14, 25.4, -115, -59], ['latin', 25.4, 32.5, -117.1, -99.5], ['latin', -56, 14, -92, -34], ['america', 24, 72, -170, -52], ['pacific', -50, 24, 110, 180], ['pacific', -50, 24, -180, -130],
];
export const regionOf = (country: string | undefined, at?: [lat: number, lng: number]): Region => {
  const known = country && BY_COUNTRY.get(country.toUpperCase());
  if (known) return known;
  return (at && BOXES.find(([, south, north, west, east]) => at[0] >= south && at[0] <= north && at[1] >= west && at[1] <= east)?.[0]) || 'north';
};

/** Where they drive on the left: by country, and for a city without one by where it lies. */
const KEEP_LEFT = new Set('GB IE JP HK MO TH MY SG ID BN TL IN NP BT BD LK PK MV AU NZ PG FJ SB WS TO ZA NA BW ZW ZM MW MZ TZ KE UG LS SZ MU SC CY MT JM TT BB BS GY SR'.split(' '));
const LEFT_BOXES: [south: number, north: number, west: number, east: number][] = [
  [49.8, 61, -11, 2], [24, 46, 129.4, 146], [22.1, 22.6, 113.5, 114.5], [5.6, 20.5, 97.3, 105.7], [-11, 7.4, 95, 141], [5.5, 30.5, 67, 92.8], [23.5, 37, 61, 75], [-48, -10, 112, 180], [-35, -8.5, 11.5, 41], [-12, 4.3, 29.5, 42], [34.5, 35.8, 32, 34.7], [35.7, 36.1, 14.1, 14.6],
];
export const keepsLeft = (country: string | undefined, [lat, lng]: [lat: number, lng: number]): boolean =>
  (country ? KEEP_LEFT.has(country.toUpperCase()) : LEFT_BOXES.some(([south, north, west, east]) => lat >= south && lat <= north && lng >= west && lng <= east));

export interface RegionLook {
  houses: HouseLook[];
  /** How many floors its streets have. */
  floors: number;
  paving: string;
  tree: (k: Kit, x: number, z: number, h: number, y?: number) => unknown;
  /** The colours of its shop signs and awnings. */
  cloth: string[];
  lanterns: boolean;
}
const leafy = (tone: string) => (k: Kit, x: number, z: number, h: number, y = 0) => tree(k, x, z, h, tone, y);
const palms = (k: Kit, x: number, z: number, h: number, y = 0) => palm(k, x, z, h * 1.1, y);

export const REGIONS: Record<Region, RegionLook> = {
  japan: { floors: 2, paving: '#cbc3b7', lanterns: true, cloth: ['#3e5273', '#b8433f', '#5a7350', '#c98a2f'], tree: (k, x, z, h, y = 0) => (Math.round((x + z) * 10) % 2 ? tree(k, x, z, h, TONE.blossom, y) : cloudPine(k, x, z, h, y)),
    houses: [{ wall: '#efe6d6', roof: '#565e66', frame: '#5b412f', trim: '#6d4931' }, { wall: '#8a6a50', roof: '#4d555c', frame: '#4a3426', trim: '#5b412f' }, { wall: '#d9d2c5', roof: '#5f676e', gable: 'flat' }] },
  china: { floors: 2, paving: '#c9c1b4', lanterns: true, cloth: ['#c8433b', '#d99a3a', '#3f7a5a', '#8a3a2a'], tree: leafy('#6f9c55'),
    houses: [{ wall: '#efe7d8', roof: '#565e66', frame: '#7a3226', trim: '#7a3226', door: '#7a3226' }, { wall: '#7a4a38', roof: '#4d555c', frame: '#4a2a20', trim: '#5b3428', door: '#8a3a2a' }, { wall: '#d8d0c2', roof: '#5f676e', frame: '#7a3226', trim: '#9f3325' }] },
  korea: { floors: 2, paving: '#cdc5b8', lanterns: true, cloth: ['#4a8672', '#c8433b', '#3e5273', '#e2a94f'], tree: leafy('#7ba055'),
    houses: [{ wall: '#ecdfc8', roof: '#565d65', frame: '#6d4931', trim: '#9a3c2d' }, { wall: '#d9d4ca', roof: '#6b737a', gable: 'flat' }, { wall: '#c98a6a', roof: '#565d65', gable: 'flat', stuff: 'brick' }] },
  tropics: { floors: 2, paving: '#cfc4b0', lanterns: true, cloth: ['#d9775f', '#3f8fb0', '#e2a94f', '#4a8a6a'], tree: palms,
    houses: [{ wall: '#f2d48a', roof: '#b8603f', shutters: '#3f7a6a', gable: 'pitched' }, { wall: '#a8d0c4', roof: '#a8583f', shutters: '#f2ede2', gable: 'pitched' }, { wall: '#eeb0a0', roof: '#b8603f', shutters: '#4f6f8a', gable: 'pitched' }, { wall: '#f6f1e6', roof: '#a8583f', shutters: '#7a4a38', gable: 'pitched' }] },
  india: { floors: 2, paving: '#d3c4a8', lanterns: false, cloth: ['#e08a3a', '#c23a5a', '#3f8f7a', '#7a4a96'], tree: leafy('#5d8a4d'),
    houses: [{ wall: '#e8a88a', roof: '#c98763', gable: 'flat', shutters: '#4f7f8a' }, { wall: '#efcf8a', roof: '#c98763', gable: 'flat', shutters: '#8a4a5a' }, { wall: '#c8775a', roof: '#b8684a', gable: 'flat', frame: '#f0e2cc', trim: '#f0e2cc', stuff: 'stone' }, { wall: '#9ec4cf', roof: '#c98763', gable: 'flat' }] },
  desert: { floors: 2, paving: '#dcc79c', lanterns: false, cloth: ['#b8433f', '#3f6f8a', '#d99a3a', '#6a7a4a'], tree: palms,
    houses: [{ wall: '#dcc08e', roof: '#cbae7c', gable: 'flat', frame: '#8a623f', trim: '#e8d3a8', shutters: '#6d8a8f', stuff: 'plain' }, { wall: '#e8d5b0', roof: '#cbae7c', gable: 'flat', frame: '#8a623f', trim: '#f2e4c6' }, { wall: '#cfa877', roof: '#c49a68', gable: 'flat', frame: '#6d4931', trim: '#e0c494' }] },
  africa: { floors: 1, paving: '#d6b98a', lanterns: false, cloth: ['#e08a3a', '#3f8f5a', '#c8433b', '#e2c23a'], tree: (k, x, z, h, y = 0) => (Math.round((x - z) * 10) % 2 ? acacia(k, x, z, h, y) : palm(k, x, z, h * 1.1, y)),
    houses: [{ wall: '#e0a56a', roof: '#a8583f', gable: 'hip', shutters: '#3f7a6a' }, { wall: '#f0dcae', roof: '#8f979c', gable: 'pitched', shutters: '#b8433f' }, { wall: '#8fbfc4', roof: '#a8583f', gable: 'hip' }, { wall: '#d98a5f', roof: '#8f979c', gable: 'pitched' }] },
  south: { floors: 3, paving: '#d6c9b2', lanterns: false, cloth: ['#b8433f', '#f0e6d2', '#3f7a5a', '#c98a2f'], tree: (k, x, z, h, y = 0) => (Math.round((x + z) * 10) % 2 ? cypress(k, x, z, h * 1.2, y) : tree(k, x, z, h, '#8aa35a', y)),
    houses: [{ wall: '#e9b98a', roof: '#c06a45', gable: 'hip', shutters: '#5a7a5e' }, { wall: '#f0dcae', roof: '#c06a45', gable: 'hip', shutters: '#8a5a45' }, { wall: '#e3a48c', roof: '#c06a45', gable: 'hip', shutters: '#5a7a5e' }, { wall: '#f6efe0', roof: '#c06a45', gable: 'hip', shutters: '#4f7f9a' }] },
  north: { floors: 3, paving: '#c9c1b4', lanterns: false, cloth: ['#b8433f', '#3f6f8a', '#3f7a5a', '#c98a2f'], tree: leafy('#7ba055'),
    houses: [{ wall: '#efcf9a', roof: '#a5573f', gable: 'step' }, { wall: '#e8e0d0', roof: '#5d6671', gable: 'mansard' }, { wall: '#a8604a', roof: '#5d6671', gable: 'front', stuff: 'brick' }, { wall: '#b9c8cf', roof: '#a5573f', gable: 'bell' }] },
  snow: { floors: 2, paving: '#c4c2bd', lanterns: false, cloth: ['#b8433f', '#3f6f8a', '#e2b04a', '#3f7a5a'], tree: (k, x, z, h, y = 0) => fir(k, x, z, h * 1.1, undefined, y),
    houses: [{ wall: '#b8433a', roof: '#4d555c', gable: 'front', stuff: 'plain' }, { wall: '#e2b04a', roof: '#4d555c', gable: 'front' }, { wall: '#4f7f9a', roof: '#4d555c', gable: 'front' }, { wall: '#efe9dc', roof: '#6a4a3a', gable: 'pitched' }] },
  america: { floors: 3, paving: '#c4beb4', lanterns: false, cloth: ['#b8433f', '#3f7a5a', '#2f5f8a', '#e2a94f'], tree: leafy('#7ba055'),
    houses: [{ wall: '#a8503c', roof: '#5a4038', gable: 'flat', stuff: 'brick' }, { wall: '#e8c9a0', roof: '#5a4038', gable: 'flat' }, { wall: '#7a4a3c', roof: '#5a4038', gable: 'flat', stuff: 'brick' }, { wall: '#d6d0c4', roof: '#5a4038', gable: 'mansard' }] },
  latin: { floors: 2, paving: '#cfbfa2', lanterns: false, cloth: ['#e2583e', '#f0b83a', '#3f9a8a', '#c23a7a'], tree: palms,
    houses: [{ wall: '#f0a63a', roof: '#b8603f', gable: 'pitched', shutters: '#3f7a8a' }, { wall: '#e2607a', roof: '#b8603f', gable: 'flat' }, { wall: '#4fa8b0', roof: '#b8603f', gable: 'pitched', shutters: '#f2ede2' }, { wall: '#f6efe0', roof: '#b8603f', gable: 'flat', shutters: '#b8433f' }] },
  pacific: { floors: 2, paving: '#cdc6b8', lanterns: false, cloth: ['#3f8fb0', '#e08a3a', '#3f7a5a', '#b8433f'], tree: (k, x, z, h, y = 0) => (Math.round((x + z) * 10) % 2 ? palm(k, x, z, h * 1.1, y) : tree(k, x, z, h, '#7f9f62', y)),
    houses: [{ wall: '#f0e6d2', roof: '#8a5a45', gable: 'front', shutters: '#4f7f8a' }, { wall: '#b8a58a', roof: '#5d6671', gable: 'pitched', stuff: 'stone' }, { wall: '#a9c4c9', roof: '#8f979c', gable: 'pitched' }, { wall: '#a8604a', roof: '#5d6671', gable: 'flat', stuff: 'brick' }] },
};

/** A flat-topped tree of the savanna. */
export function acacia(k: Kit, x: number, z: number, h = 0.8, y = 0) {
  k.use('thatch', '#7d6048').lean(x, y, z, [0.06, 0, 0.08], 1, (a) => a.round(0, -0.03, 0, h * 0.025, h * 0.045, h * 0.62, 6));
  for (const [dx, dz, r, up] of [[0, 0, 0.36, 0.7], [0.2, 0.1, 0.27, 0.64], [-0.22, 0.04, 0.26, 0.66], [0.02, -0.2, 0.24, 0.62]]) k.use('leaves', '#8a9f52').lump(x + dx * h, y + up * h, z + dz * h, r * h, r * h * 0.26, r * h, 0.16, x + dx, 1);
}
