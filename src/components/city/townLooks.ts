import type { Region } from './models/regions';

/** How high one storey is. A little more than life, like the landmarks, so the two go together. */
export const STOREY = 0.034;

/** How a roof is built: with gables, slopes all round, the two together as on old houses in East Asia, steep with rooms in it, or flat behind a low wall. */
export type Roof = 'gable' | 'hip' | 'temple' | 'mansard' | 'flat';

/** What people build in a part of the world: the houses along its streets, and what stands behind them. */
export interface TownLook {
  walls: string[];
  roofs: string[];
  /** Each kind of roof and how common it is. */
  tops: [Roof, number][];
  /** How wide and how deep a house is, and the room between two; none where they stand wall to wall. */
  wide: [number, number];
  deep: [number, number];
  gap: [number, number];
  /** Storeys at the edge of town and in its middle. */
  floors: [number, number];
  /** Rows of houses behind each other along a street. */
  rows: number;
  /** How many of the houses on a main street are shops, and whether those have lit signs that stand out from the wall. */
  shops: number;
  signs?: boolean;
  /** Long blocks of flats in rows, all facing the sun, inside the larger blocks. */
  slabs?: [low: number, high: number];
  /** How many houses are of brick and how many of small tiles, and the colour of the brick; the others are rendered. */
  brick?: [bricks: number, tiles: number];
  brickTone?: string;
  /** Shutters beside the windows; timber fronts on the ground floor. */
  shutters?: number;
  timber?: number;
  /** What is on the roofs and walls, and in the yards. */
  roofTop: ('tank' | 'solar' | 'units' | 'garden' | 'dish' | 'chimney' | 'hatch')[];
  yard: number;
  poles?: boolean;
}

export const TOWNS: Record<Region, TownLook> = {
  japan: {
    walls: ['#f2ead9', '#faf6ee', '#dcccb2', '#a5835f', '#d5d6d2', '#c6d2d6', '#dbb48e', '#7d6a58'],
    roofs: ['#6b747b', '#575f67', '#7f7062', '#8d9396', '#735a4e', '#5d6c76'],
    tops: [['temple', 0.3], ['gable', 0.34], ['hip', 0.14], ['flat', 0.22]],
    wide: [0.062, 0.1], deep: [0.06, 0.084], gap: [0.006, 0.02], floors: [1.7, 4.2], rows: 3, shops: 0.75, signs: true,
    brick: [0.04, 0.4], timber: 1,
    roofTop: ['units', 'tank', 'garden', 'hatch', 'solar'], yard: 0.6, poles: true,
  },
  china: {
    walls: ['#f0e9dc', '#e4d5bd', '#cfae98', '#e2cba9', '#d3d7d6', '#aa877a', '#f4f0e8', '#bcc6ca'],
    roofs: ['#737a80', '#5f676e', '#94705f', '#90959a', '#64767b', '#7f6a5c'],
    tops: [['flat', 0.42], ['temple', 0.26], ['gable', 0.18], ['hip', 0.14]],
    wide: [0.08, 0.15], deep: [0.058, 0.08], gap: [0.004, 0.022], floors: [2, 6], rows: 2, shops: 0.85, signs: true, slabs: [5, 17],
    brick: [0.24, 0.3], brickTone: '#a67c6e', timber: 0.45,
    roofTop: ['solar', 'tank', 'units', 'solar', 'garden', 'hatch'], yard: 0.75,
  },
  korea: {
    walls: ['#efe4d0', '#d9a88c', '#c19684', '#e4dfd5', '#f5f0e6', '#cfd6d8', '#b28577', '#e6cba6'],
    roofs: ['#63a37c', '#65717b', '#5a9484', '#8f979b', '#a8604a', '#566570'],
    tops: [['flat', 0.58], ['temple', 0.2], ['hip', 0.12], ['gable', 0.1]],
    wide: [0.066, 0.12], deep: [0.06, 0.082], gap: [0.006, 0.02], floors: [2, 5.5], rows: 3, shops: 0.8, signs: true, slabs: [9, 20],
    brick: [0.55, 0.15], brickTone: '#af8374',
    roofTop: ['tank', 'garden', 'units', 'hatch'], yard: 0.6,
  },
  tropics: {
    walls: ['#f4d78c', '#a9d5c8', '#f0b4a2', '#f8f3e8', '#b9d3e4', '#e9c3a0', '#d9e0b0', '#e8a07f'],
    roofs: ['#bd6442', '#cf8f66', '#87979e', '#ab5b41', '#5f9088', '#c9785a'],
    tops: [['gable', 0.42], ['hip', 0.28], ['flat', 0.3]],
    wide: [0.05, 0.1], deep: [0.066, 0.1], gap: [0, 0.016], floors: [1.8, 4.6], rows: 2, shops: 0.85, signs: true,
    brick: [0.05, 0.2], shutters: 1,
    roofTop: ['tank', 'units', 'hatch', 'dish'], yard: 0.85,
  },
  india: {
    walls: ['#eeb092', '#f3d592', '#d08565', '#a4ccd8', '#f4ead6', '#d9b9d0', '#b7d3a8', '#e6c39a'],
    roofs: ['#cf9270', '#c0785a', '#d6b48e', '#b8a690', '#c98763', '#a9968a'],
    tops: [['flat', 0.84], ['gable', 0.1], ['hip', 0.06]],
    wide: [0.056, 0.096], deep: [0.06, 0.09], gap: [0, 0.014], floors: [1.8, 4.6], rows: 3, shops: 0.85, signs: true,
    brick: [0.2, 0.05], brickTone: '#b38574',
    roofTop: ['tank', 'tank', 'garden', 'hatch', 'dish'], yard: 0.6,
  },
  desert: {
    walls: ['#e3c896', '#eedcb8', '#d6b184', '#f3e8d0', '#dcbb93', '#cda57a', '#e9d2a8', '#c9b79c'],
    roofs: ['#d3b886', '#c9a673', '#dcc79c', '#bfa27a', '#e0cda6', '#b8946a'],
    tops: [['flat', 0.95], ['hip', 0.05]],
    wide: [0.066, 0.11], deep: [0.064, 0.096], gap: [0, 0.018], floors: [1.6, 4.4], rows: 3, shops: 0.6,
    brick: [0.12, 0], brickTone: '#c2a88e',
    roofTop: ['tank', 'dish', 'units', 'hatch'], yard: 0.4,
  },
  africa: {
    walls: ['#e6ad72', '#f3e0b4', '#94c5ca', '#dd9366', '#f6f0e2', '#c98a62', '#d9c79a', '#a9b98c'],
    roofs: ['#b05f43', '#98a1a6', '#c07a56', '#8c5a45', '#7f8f8c', '#a86f52'],
    tops: [['gable', 0.4], ['hip', 0.34], ['flat', 0.26]],
    wide: [0.06, 0.1], deep: [0.06, 0.084], gap: [0.014, 0.05], floors: [1.3, 3.4], rows: 2, shops: 0.6,
    brick: [0.12, 0], shutters: 1,
    roofTop: ['tank', 'dish', 'hatch'], yard: 0.9,
  },
  south: {
    walls: ['#edbe90', '#f3e0b4', '#e8a98f', '#f8f1e2', '#e2c18e', '#d99a78', '#f0cfa6', '#cfc0a4'],
    roofs: ['#b9735a', '#a9664f', '#c08466', '#9a6250', '#b67c62', '#a6705b'],
    tops: [['hip', 0.42], ['gable', 0.38], ['flat', 0.2]],
    wide: [0.06, 0.11], deep: [0.064, 0.09], gap: [0, 0.008], floors: [2.4, 5], rows: 2, shops: 0.7,
    brick: [0.08, 0], brickTone: '#bc9d89', shutters: 1,
    roofTop: ['chimney', 'garden', 'dish', 'hatch'], yard: 0.8,
  },
  north: {
    walls: ['#ecd9b4', '#e8e0d0', '#ad8b7e', '#c6d0d2', '#dcbd98', '#f0eadd', '#c4a897', '#d8d2bd'],
    roofs: ['#66717d', '#8f6353', '#59646f', '#7c5f56', '#747f88', '#6d7680'],
    tops: [['mansard', 0.4], ['gable', 0.44], ['hip', 0.08], ['flat', 0.08]],
    wide: [0.05, 0.1], deep: [0.062, 0.086], gap: [0, 0.006], floors: [2.4, 5.4], rows: 2, shops: 0.7,
    brick: [0.4, 0], brickTone: '#a77b6d', shutters: 1,
    roofTop: ['chimney', 'chimney', 'garden', 'hatch'], yard: 0.95,
  },
  snow: {
    walls: ['#b9625a', '#e8b950', '#56889f', '#f3eddf', '#7a9a72', '#d9c7a6', '#ae6351', '#9db4bf'],
    roofs: ['#56606a', '#6f4d3d', '#66717b', '#a5563f', '#4e5a5f', '#8a8f92'],
    tops: [['gable', 0.84], ['hip', 0.08], ['flat', 0.08]],
    wide: [0.05, 0.078], deep: [0.066, 0.1], gap: [0.02, 0.05], floors: [1.7, 3.8], rows: 2, shops: 0.5,
    roofTop: ['chimney', 'chimney', 'hatch'], yard: 0.95,
  },
  america: {
    walls: ['#af7a6c', '#ecd0a6', '#9a6e61', '#dcd7cb', '#c3a592', '#f3ecdf', '#a8b9c0', '#c6b19d'],
    roofs: ['#75675f', '#8f8a84', '#5f5752', '#9d9890', '#7d5a4a', '#6d7378'],
    tops: [['flat', 0.6], ['gable', 0.3], ['hip', 0.1]],
    wide: [0.056, 0.11], deep: [0.07, 0.1], gap: [0, 0.02], floors: [2, 6], rows: 2, shops: 0.75, signs: true,
    brick: [0.4, 0], brickTone: '#ab8073',
    roofTop: ['tank', 'units', 'garden', 'hatch', 'chimney'], yard: 0.9,
  },
  latin: {
    walls: ['#f2ab42', '#e56c84', '#54adb5', '#f8f2e4', '#e8d06a', '#c98a62', '#8fbf8a', '#ef8d62'],
    roofs: ['#bd6644', '#c9805a', '#a85a42', '#a59a8e', '#d0906a', '#b0705a'],
    tops: [['gable', 0.36], ['flat', 0.5], ['hip', 0.14]],
    wide: [0.056, 0.1], deep: [0.064, 0.09], gap: [0, 0.012], floors: [1.6, 4], rows: 2, shops: 0.8,
    brick: [0.06, 0.05], shutters: 1,
    roofTop: ['tank', 'tank', 'garden', 'dish', 'hatch'], yard: 0.8,
  },
  pacific: {
    walls: ['#f3ead7', '#bcab90', '#b1cace', '#b18374', '#e6d6b8', '#f8f4ea', '#c9b08c', '#9fb39a'],
    roofs: ['#8f5f49', '#65707b', '#97a1a6', '#a8604a', '#7c8a84', '#5c6a74'],
    tops: [['hip', 0.42], ['gable', 0.44], ['flat', 0.14]],
    wide: [0.064, 0.1], deep: [0.062, 0.088], gap: [0.02, 0.05], floors: [1.3, 3.6], rows: 2, shops: 0.6,
    brick: [0.36, 0], brickTone: '#a98172',
    roofTop: ['chimney', 'solar', 'units', 'hatch'], yard: 1,
  },
};

/** Cities that do not look like the rest of their part of the world, by their ordinary streets as much as by their sights. */
const CITIES: Record<string, Partial<TownLook>> = {
  // Grey brick and grey tiles, low lanes with courtyards, and here and there a red wall.
  beijing: {
    walls: ['#ddd6ca', '#f0e2c8', '#c4bfb5', '#f3e9d8', '#ceb5ab', '#f8f1e4', '#e2bfa0', '#cfd0cc'], roofs: ['#6f757a', '#636a6f', '#7c8185', '#888e92', '#6a7074', '#8a6a5c'],
    tops: [['temple', 0.34], ['gable', 0.34], ['flat', 0.26], ['hip', 0.06]], floors: [1.5, 5.2], brick: [0.3, 0.16], brickTone: '#a5a19b', timber: 0.7,
  },
  // Brick lane houses in rows, plaster villas, flats of tile.
  shanghai: {
    walls: ['#e9ddc6', '#c8a695', '#d9cdb8', '#b79286', '#f0e8d8', '#a89f95', '#d6c2ad', '#ccd2d2'], roofs: ['#8f5d4a', '#6d6f73', '#a06a52', '#7d6a60', '#62686d', '#8a6656'],
    tops: [['gable', 0.44], ['flat', 0.34], ['hip', 0.18], ['temple', 0.04]], brick: [0.3, 0.24], brickTone: '#a77769', timber: 0.15,
  },
  // Streets that Europeans built: brick, cream plaster and steep roofs.
  tianjin: {
    walls: ['#c7a896', '#e6d3ac', '#ba9588', '#d9cfba', '#efe6d4', '#b4a195', '#d2bea7', '#e2dcd0'], roofs: ['#8c5a47', '#6a6f75', '#9c6850', '#7a5c50', '#5f666d', '#87695a'],
    tops: [['mansard', 0.28], ['gable', 0.36], ['hip', 0.18], ['flat', 0.18]], brick: [0.38, 0.06], brickTone: '#a87565', timber: 0, shutters: 0.6,
  },
  // White walls under dark roofs, by the water.
  hangzhou: {
    walls: ['#f4f1ea', '#eae7df', '#f8f6f0', '#dcd8ce', '#efebe1', '#e3ddcf', '#f3efe6', '#cfd2cf'], roofs: ['#50555a', '#454a4f', '#5b6064', '#4c5154', '#646a6e', '#494e52'],
    tops: [['gable', 0.52], ['temple', 0.22], ['flat', 0.22], ['hip', 0.04]], floors: [1.7, 4.8], brick: [0.05, 0.14], timber: 0.7,
  },
  chongqing: { walls: ['#d9cfc0', '#bea599', '#e6dac6', '#a5a39d', '#cfc0b2', '#e9e2d4', '#a89389', '#c3c9c8'], brick: [0.2, 0.46], brickTone: '#a07368', floors: [2.4, 7], timber: 0.4 },
  chengdu: {
    walls: ['#e6ddcb', '#c9bca6', '#efe8da', '#a99d8b', '#d8c4a4', '#8f8a80', '#f1ebdf', '#ccbfad'], roofs: ['#5f6468', '#6e6a63', '#53595d', '#7b7469', '#686e70', '#5c5b57'],
    tops: [['temple', 0.38], ['flat', 0.36], ['gable', 0.22], ['hip', 0.04]], timber: 0.9, brick: [0.26, 0.2], brickTone: '#9c9a97',
  },
  'xi-an': { walls: ['#b9b0a2', '#d9cbb0', '#a29d94', '#ccbdab', '#e2d8c4', '#8f8b84', '#d1c7b6', '#beaa9d'], roofs: ['#61666a', '#565b5f', '#70757a', '#6b655f', '#5a5f63', '#7b7f82'], tops: [['temple', 0.42], ['flat', 0.34], ['gable', 0.24]], brick: [0.5, 0.16], brickTone: '#9c9a97', timber: 0.7 },
  harbin: { walls: ['#e2d4b0', '#c8a895', '#f0e2be', '#b89183', '#d8ccb6', '#e8dcc6', '#a9b9b6', '#d5baa3'], roofs: ['#5f7b70', '#7a5a4c', '#66707a', '#8a6150', '#5a656d', '#6f7f78'], tops: [['hip', 0.36], ['mansard', 0.34], ['gable', 0.18], ['flat', 0.12]], brick: [0.4, 0], brickTone: '#a77769', timber: 0 },
  // Dark timber, low roofs close together.
  kyoto: {
    walls: ['#9c836f', '#e6dcc9', '#a9947f', '#907a67', '#d8ccb6', '#a48a6d', '#efe7d8', '#857264'], roofs: ['#555b61', '#4b5156', '#61676c', '#50565b', '#6a6f73', '#5a5752'],
    tops: [['gable', 0.5], ['temple', 0.34], ['hip', 0.08], ['flat', 0.08]], floors: [1.6, 3], brick: [0, 0.2],
  },
  'hong-kong': { walls: ['#e8d6c0', '#cfe0dc', '#f0c9b4', '#d6d9d6', '#f2e6c4', '#b9cfd6', '#e6e2da', '#d9b8a6'], tops: [['flat', 0.94], ['hip', 0.06]], floors: [4, 11], slabs: [14, 26], brick: [0.02, 0.62], timber: 0 },
  paris: { walls: ['#e9dfc9', '#e2d5bb', '#efe7d6', '#dccfb5', '#e6dbc6', '#d8c8aa', '#ece3d0', '#e4d8c0'], roofs: ['#76828c', '#6a757f', '#84909a', '#707b84', '#5f6a73', '#7e8890'], tops: [['mansard', 0.86], ['hip', 0.08], ['flat', 0.06]], floors: [4, 6], brick: [0.03, 0], shutters: 0.5 },
  london: { walls: ['#bda593', '#efe8da', '#af9184', '#d9c9a8', '#c5b29d', '#f4efe4', '#a68174', '#dcd3c2'], tops: [['gable', 0.5], ['mansard', 0.3], ['flat', 0.2]], brick: [0.66, 0], brickTone: '#a98f7e', shutters: 0 },
  amsterdam: { walls: ['#a2776b', '#8f6c62', '#af8f82', '#e9e0cf', '#87675c', '#bda091', '#9f7868', '#d9cbb4'], tops: [['gable', 0.84], ['mansard', 0.1], ['flat', 0.06]], floors: [3, 4.6], brick: [0.85, 0], brickTone: '#90665a', shutters: 0.2 },
};
/** Its mountain towns and old capitals are built like Kyoto, the towns on its canals like Hangzhou. */
const LIKE: Record<string, string> = { nara: 'kyoto', kanazawa: 'kyoto', takayama: 'kyoto', nikko: 'kyoto', hakone: 'kyoto', suzhou: 'hangzhou', nanjing: 'hangzhou', luoyang: 'xi-an', qingdao: 'tianjin', wuhan: 'shanghai', macau: 'hong-kong' };

/** How people build in a city. */
export const lookOf = (region: Region, city = ''): TownLook => {
  const key = city.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z]+/g, '-');
  return { ...TOWNS[region], ...CITIES[LIKE[key] ?? key] };
};
