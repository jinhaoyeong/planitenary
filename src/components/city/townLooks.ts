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
    roofTop: ['units', 'tank', 'garden', 'hatch', 'solar'], yard: 0.6, poles: true,
  },
  china: {
    walls: ['#f0e9dc', '#e4d5bd', '#cfae98', '#e2cba9', '#d3d7d6', '#a97a68', '#f4f0e8', '#bcc6ca'],
    roofs: ['#737a80', '#5f676e', '#94705f', '#90959a', '#64767b', '#7f6a5c'],
    tops: [['flat', 0.42], ['temple', 0.26], ['gable', 0.18], ['hip', 0.14]],
    wide: [0.08, 0.15], deep: [0.058, 0.08], gap: [0.004, 0.022], floors: [2, 6], rows: 2, shops: 0.85, signs: true, slabs: [5, 17],
    roofTop: ['solar', 'tank', 'units', 'solar', 'garden', 'hatch'], yard: 0.75,
  },
  korea: {
    walls: ['#efe4d0', '#d9a88c', '#c98568', '#e4dfd5', '#f5f0e6', '#cfd6d8', '#b8705a', '#e6cba6'],
    roofs: ['#63a37c', '#65717b', '#5a9484', '#8f979b', '#a8604a', '#566570'],
    tops: [['flat', 0.58], ['temple', 0.2], ['hip', 0.12], ['gable', 0.1]],
    wide: [0.066, 0.12], deep: [0.06, 0.082], gap: [0.006, 0.02], floors: [2, 5.5], rows: 3, shops: 0.8, signs: true, slabs: [9, 20],
    roofTop: ['tank', 'garden', 'units', 'hatch'], yard: 0.6,
  },
  tropics: {
    walls: ['#f4d78c', '#a9d5c8', '#f0b4a2', '#f8f3e8', '#b9d3e4', '#e9c3a0', '#d9e0b0', '#e8a07f'],
    roofs: ['#bd6442', '#cf8f66', '#87979e', '#ab5b41', '#5f9088', '#c9785a'],
    tops: [['gable', 0.42], ['hip', 0.28], ['flat', 0.3]],
    wide: [0.05, 0.1], deep: [0.066, 0.1], gap: [0, 0.016], floors: [1.8, 4.6], rows: 2, shops: 0.85, signs: true,
    roofTop: ['tank', 'units', 'hatch', 'dish'], yard: 0.85,
  },
  india: {
    walls: ['#eeb092', '#f3d592', '#d08565', '#a4ccd8', '#f4ead6', '#d9b9d0', '#b7d3a8', '#e6c39a'],
    roofs: ['#cf9270', '#c0785a', '#d6b48e', '#b8a690', '#c98763', '#a9968a'],
    tops: [['flat', 0.84], ['gable', 0.1], ['hip', 0.06]],
    wide: [0.056, 0.096], deep: [0.06, 0.09], gap: [0, 0.014], floors: [1.8, 4.6], rows: 3, shops: 0.85, signs: true,
    roofTop: ['tank', 'tank', 'garden', 'hatch', 'dish'], yard: 0.6,
  },
  desert: {
    walls: ['#e3c896', '#eedcb8', '#d6b184', '#f3e8d0', '#dcbb93', '#cda57a', '#e9d2a8', '#c9b79c'],
    roofs: ['#d3b886', '#c9a673', '#dcc79c', '#bfa27a', '#e0cda6', '#b8946a'],
    tops: [['flat', 0.95], ['hip', 0.05]],
    wide: [0.066, 0.11], deep: [0.064, 0.096], gap: [0, 0.018], floors: [1.6, 4.4], rows: 3, shops: 0.6,
    roofTop: ['tank', 'dish', 'units', 'hatch'], yard: 0.4,
  },
  africa: {
    walls: ['#e6ad72', '#f3e0b4', '#94c5ca', '#dd9366', '#f6f0e2', '#c98a62', '#d9c79a', '#a9b98c'],
    roofs: ['#b05f43', '#98a1a6', '#c07a56', '#8c5a45', '#7f8f8c', '#a86f52'],
    tops: [['gable', 0.4], ['hip', 0.34], ['flat', 0.26]],
    wide: [0.06, 0.1], deep: [0.06, 0.084], gap: [0.014, 0.05], floors: [1.3, 3.4], rows: 2, shops: 0.6,
    roofTop: ['tank', 'dish', 'hatch'], yard: 0.9,
  },
  south: {
    walls: ['#edbe90', '#f3e0b4', '#e8a98f', '#f8f1e2', '#e2c18e', '#d99a78', '#f0cfa6', '#cfc0a4'],
    roofs: ['#b9735a', '#a9664f', '#c08466', '#9a6250', '#b67c62', '#a6705b'],
    tops: [['hip', 0.42], ['gable', 0.38], ['flat', 0.2]],
    wide: [0.06, 0.11], deep: [0.064, 0.09], gap: [0, 0.008], floors: [2.4, 5], rows: 2, shops: 0.7,
    roofTop: ['chimney', 'garden', 'dish', 'hatch'], yard: 0.8,
  },
  north: {
    walls: ['#ecd9b4', '#e8e0d0', '#ab7763', '#c6d0d2', '#dcbd98', '#f0eadd', '#c49a80', '#d8d2bd'],
    roofs: ['#66717d', '#8f6353', '#59646f', '#7c5f56', '#747f88', '#6d7680'],
    tops: [['mansard', 0.4], ['gable', 0.44], ['hip', 0.08], ['flat', 0.08]],
    wide: [0.05, 0.1], deep: [0.062, 0.086], gap: [0, 0.006], floors: [2.4, 5.4], rows: 2, shops: 0.7,
    roofTop: ['chimney', 'chimney', 'garden', 'hatch'], yard: 0.95,
  },
  snow: {
    walls: ['#bf4a3f', '#e8b950', '#56889f', '#f3eddf', '#7a9a72', '#d9c7a6', '#a9543f', '#9db4bf'],
    roofs: ['#56606a', '#6f4d3d', '#66717b', '#a5563f', '#4e5a5f', '#8a8f92'],
    tops: [['gable', 0.84], ['hip', 0.08], ['flat', 0.08]],
    wide: [0.05, 0.078], deep: [0.066, 0.1], gap: [0.02, 0.05], floors: [1.7, 3.8], rows: 2, shops: 0.5,
    roofTop: ['chimney', 'chimney', 'hatch'], yard: 0.95,
  },
  america: {
    walls: ['#b0573f', '#ecd0a6', '#8a5140', '#dcd7cb', '#c98f6c', '#f3ecdf', '#a8b9c0', '#caa27c'],
    roofs: ['#75675f', '#8f8a84', '#5f5752', '#9d9890', '#7d5a4a', '#6d7378'],
    tops: [['flat', 0.6], ['gable', 0.3], ['hip', 0.1]],
    wide: [0.056, 0.11], deep: [0.07, 0.1], gap: [0, 0.02], floors: [2, 6], rows: 2, shops: 0.75, signs: true,
    roofTop: ['tank', 'units', 'garden', 'hatch', 'chimney'], yard: 0.9,
  },
  latin: {
    walls: ['#f2ab42', '#e56c84', '#54adb5', '#f8f2e4', '#e8d06a', '#c98a62', '#8fbf8a', '#ef8d62'],
    roofs: ['#bd6644', '#c9805a', '#a85a42', '#a59a8e', '#d0906a', '#b0705a'],
    tops: [['gable', 0.36], ['flat', 0.5], ['hip', 0.14]],
    wide: [0.056, 0.1], deep: [0.064, 0.09], gap: [0, 0.012], floors: [1.6, 4], rows: 2, shops: 0.8,
    roofTop: ['tank', 'tank', 'garden', 'dish', 'hatch'], yard: 0.8,
  },
  pacific: {
    walls: ['#f3ead7', '#bcab90', '#b1cace', '#b56a52', '#e6d6b8', '#f8f4ea', '#c9b08c', '#9fb39a'],
    roofs: ['#8f5f49', '#65707b', '#97a1a6', '#a8604a', '#7c8a84', '#5c6a74'],
    tops: [['hip', 0.42], ['gable', 0.44], ['flat', 0.14]],
    wide: [0.064, 0.1], deep: [0.062, 0.088], gap: [0.02, 0.05], floors: [1.3, 3.6], rows: 2, shops: 0.6,
    roofTop: ['chimney', 'solar', 'units', 'hatch'], yard: 1,
  },
};
