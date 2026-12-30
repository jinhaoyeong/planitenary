import { TAU, around, corners, mix, rect, ring, vec, type Kit, type P2, type P3, type RoofOptions } from '../kit';
import { anyWay, folk, someone } from './folk';

/** The parts models share: trees, columns, arches, halls, pagodas, houses and stalls. */

export const TONE = {
  plaster: '#f1ebe0', cream: '#efdfc2', stone: '#cbc4b8', granite: '#a7a4a1', sand: '#dbc297', marble: '#f3eee6',
  brick: '#ab5b41', lacquer: '#b0342a', vermilion: '#d8482c', timber: '#6d4931', dark: '#3d2c24', gold: '#e4b34c', bronze: '#8d7146', copper: '#74a891',
  steel: '#929ba3', white: '#f6f4f0', black: '#2b2c30', glass: '#7ea9c2', deep: '#41607a', grass: '#93ad6b', leaf: '#6a9450', pine: '#446f4c', blossom: '#f2a9c0',
  slate: '#5d6671', clay: '#c36d47', water: '#5da4b6', rock: '#9b8f84', red: '#a84b38', path: '#d9ccb8',
} as const;

/* ---------- Growing things ---------- */

export const tree = (k: Kit, x: number, z: number, h = 0.8, tone: string = TONE.leaf, y = 0) => {
  const seed = x * 7.3 + z * 13.1;
  const [dx, dz] = [Math.sin(seed) * h * 0.06, Math.cos(seed * 1.3) * h * 0.06];
  const r = h * 0.27;
  k.use('thatch', '#75543c').tube([vec(x, y - 0.03, z), vec(x + dx * 0.4, y + h * 0.28, z + dz * 0.4), vec(x + dx, y + h * 0.6, z + dz)], (t) => h * mix(0.05, 0.026, t), 6);
  // Boughs of leaves on three levels, no two alike.
  k.use('leaves', tone).lump(x + dx, y + h * 0.68, z + dz, r * 0.82, r * 0.72, r * 0.82, 0.2, seed, 1);
  around(5, (cx, cz, _, i) => k.lump(x + dx + cx * r * 0.82, y + h * (0.5 + ((i * 3) % 5) * 0.028), z + dz + cz * r * 0.82, r * (0.5 + (i % 3) * 0.07), r * 0.4, r * (0.56 - (i % 2) * 0.08), 0.24, seed + i, 1), seed);
  around(3, (cx, cz, _, i) => k.lump(x + dx + cx * r * 0.42, y + h * (0.79 + i * 0.035), z + dz + cz * r * 0.42, r * 0.5, r * 0.42, r * 0.48, 0.24, seed + i * 2 + 7, 1), seed + 0.6);
};
/** What stands on the flat roof of a tall building: a rim, the stairhead, coolers with their fans, a tank on legs, pipes and an aerial. */
export const rooftop = (k: Kit, x: number, y: number, z: number, w: number, d: number, seed = 0, tone = '#e9e3d9') => k.at(x, y, z, 0, 1, (r) => {
  r.use('plain', tone);
  for (const s of [-1, 1]) r.block(0, 0, s * (d / 2 - 0.012), w, 0.05, 0.024).block(s * (w / 2 - 0.012), 0, 0, 0.024, 0.05, d);
  const [side, back] = [seed % 2 ? 1 : -1, seed % 3 ? -1 : 1];
  r.use('plain', '#ddd6ca').block(side * w * 0.24, 0, back * d * 0.22, w * 0.26, 0.12, d * 0.24).use('stone', '#b9b2a6').block(side * w * 0.24, 0.12, back * d * 0.22, w * 0.29, 0.014, d * 0.27);
  r.use('wood', '#6d4a38').block(side * w * 0.24, 0, back * d * 0.22 - back * (d * 0.12 + 0.003), 0.045, 0.085, 0.006);
  for (let i = 0; i < 3; i += 1) {
    const [cx, cz] = [-side * w * (0.08 + i * 0.13), back * d * 0.28];
    r.use('plain', '#f0ede6').block(cx, 0.012, cz, 0.07, 0.06, 0.075).use('metal', '#4b4e54').round(cx, 0.072, cz, 0.024, 0.024, 0.006, 8);
  }
  r.use('metal', '#a9adb1').block(-side * w * 0.1, 0.01, back * d * 0.12, w * 0.5, 0.014, 0.014).block(-side * w * 0.34, 0.01, 0, 0.014, 0.014, d * 0.42);
  const [tx, tz] = [-side * w * 0.26, -back * d * 0.24];
  for (const [lx, lz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) r.use('metal', '#6d6f73').block(tx + lx * 0.028, 0, tz + lz * 0.028, 0.008, 0.05, 0.008);
  r.use('plain', seed % 2 ? '#8fb0c4' : '#d9dcdd').lathe(tx, tz, [[0.045, 0.05], [0.048, 0.06], [0.048, 0.13], [0.035, 0.145], [0, 0.15]], 10);
  r.use('leaves', '#7a9f55').block(side * w * 0.22, 0.004, -back * d * 0.26, w * 0.3, 0.02, d * 0.2);
  for (let i = 0; i < 3; i += 1) r.lump(side * w * (0.12 + i * 0.1), 0.035, -back * d * 0.26, 0.03, 0.03, 0.03, 0.2, seed + i, 1);
  r.use('metal', '#8b8f94').round(side * w * 0.3, 0.13, back * d * 0.22, 0.003, 0.006, 0.24, 5).block(side * w * 0.3, 0.3, back * d * 0.22, 0.06, 0.004, 0.004).block(side * w * 0.3, 0.26, back * d * 0.22, 0.08, 0.004, 0.004);
});
/** A fir or cypress in skirts of needles. */
export const fir = (k: Kit, x: number, z: number, h = 0.9, tone: string = TONE.pine, y = 0) => {
  k.use('thatch', '#66492f').round(x, y - 0.03, z, h * 0.025, h * 0.035, h * 0.3, 6).use('leaves', tone);
  for (let i = 0; i < 4; i += 1) {
    const [low, r] = [y + h * (0.16 + i * 0.2), h * (0.25 - i * 0.052)];
    k.sheet(10, 2, (s, t) => {
      const angle = -s * TAU + i;
      const jag = t < 0.1 ? (Math.round(s * 10) % 2 ? 0.8 : 1.1) : 1;
      const out = r * (1 - t) * jag;
      return [x + Math.cos(angle) * out, low + h * 0.27 * t - (t < 0.1 && jag > 1 ? h * 0.025 : 0), z + Math.sin(angle) * out];
    }).lid(ring(10, r * 0.8), low + h * 0.012, x, z, true);
  }
};
export const cypress = (k: Kit, x: number, z: number, h = 1, y = 0) => k.use('leaves', '#48694a').lathe(x, z, [[0.02, y], [h * 0.1, y + h * 0.12], [h * 0.115, y + h * 0.32], [h * 0.08, y + h * 0.7], [0, y + h]], 9);
/** A pine as gardeners trim it: a bent trunk and flat clouds of needles. */
export const cloudPine = (k: Kit, x: number, z: number, h = 0.8, y = 0, lean = 1) => {
  k.use('thatch', '#6a4a36').tube([vec(x, y - 0.02, z), vec(x + h * 0.1 * lean, y + h * 0.3, z), vec(x - h * 0.05 * lean, y + h * 0.6, z + h * 0.05), vec(x + h * 0.06 * lean, y + h * 0.86, z)], (t) => h * mix(0.05, 0.02, t), 6);
  k.use('leaves', '#4b7650');
  ([[0.28, 0.42, 0.04, 0.2], [-0.24, 0.58, -0.05, 0.19], [0.16, 0.74, 0.14, 0.17], [0.04, 0.94, 0, 0.19], [-0.1, 0.46, 0.2, 0.15]] as const).forEach(([dx, dy, dz, r], i) =>
    k.lump(x + dx * h * lean, y + dy * h, z + dz * h, r * h, r * h * 0.4, r * h * 0.86, 0.16, x + i, 1));
};
export const palm = (k: Kit, x: number, z: number, h = 1, y = 0) => {
  const seed = x * 5.1 + z * 3.3;
  const [dx, dz] = [Math.cos(seed) * h * 0.16, Math.sin(seed) * h * 0.16];
  k.use('thatch', '#94765a').tube(Array.from({ length: 6 }, (_, i) => { const t = i / 5; return vec(x + dx * t * t, y - 0.03 + (h + 0.03) * t, z + dz * t * t); }), (t) => h * mix(0.042, 0.024, t), 6);
  k.use('leaves', '#6c9b51');
  around(9, (cx, cz, _, i) => {
    const [long, rise] = [h * (0.4 + (i % 3) * 0.05), h * (0.13 + (i % 2) * 0.07)];
    const spot = (s: number, t: number): P3 => {
      const across = (s - 0.5) * h * 0.17 * Math.sin(Math.min(1, t * 1.1 + 0.08) * Math.PI) ;
      const out = long * t;
      return [x + dx + cx * out - cz * across, y + h + rise * Math.sin(t * Math.PI * 0.72) * 1.5 - h * 0.34 * t * t - Math.abs(s - 0.5) * h * 0.05, z + dz + cz * out + cx * across];
    };
    k.sheet(2, 5, spot).sheet(2, 5, spot, undefined, true);
  }, seed);
};
export const bush = (k: Kit, x: number, z: number, r = 0.14, tone: string = TONE.leaf, y = 0) => k.use('leaves', tone).lump(x, y + r * 0.55, z, r, r * 0.8, r, 0.15, x * 9 + z, 1);
export const bambooStalk = (k: Kit, x: number, z: number, h = 1.5, y = 0) => {
  const seed = x * 11.7 + z * 5.9;
  const [dx, dz] = [Math.sin(seed) * h * 0.09, Math.cos(seed * 1.7) * h * 0.09];
  k.use('wood', '#8fae5a').tube([vec(x, y - 0.02, z), vec(x + dx * 0.2, y + h * 0.5, z + dz * 0.2), vec(x + dx, y + h, z + dz)], (t) => h * mix(0.018, 0.008, t), 6);
  k.use('leaves', '#86ad55');
  for (let i = 0; i < 4; i += 1) k.lump(x + dx * (0.3 + i * 0.25) + Math.sin(seed + i * 2) * h * 0.06, y + h * (0.55 + i * 0.15), z + dz * (0.3 + i * 0.25) + Math.cos(seed + i * 2) * h * 0.06, h * 0.075, h * 0.095, h * 0.075, 0.34, seed + i, 1);
};
export const rockAt = (k: Kit, x: number, z: number, r = 0.2, y = 0, tone: string = TONE.rock) => k.use('rock', tone).lump(x, y + r * 0.3, z, r, r * 0.75, r * 0.85, 0.24, x * 3 + z * 5, 1);

/* ---------- Ground, water, stairs, rails ---------- */

/** A thin sheet of ground of its own, a little above the land. */
export const plot = (k: Kit, outline: P2[], tone: string = TONE.path, h = 0.05, stuff: 'ground' | 'stone' | 'leaves' = 'ground') => k.use(stuff, tone).stack([[outline, -0.12], [outline, h]]);
/** A piece of hill: `height` gives how tall it is at each spot, below nothing at its edges. */
export const hill = (k: Kit, x: number, z: number, w: number, d: number, height: (x: number, z: number) => number, tone: string = TONE.grass, stuff: 'leaves' | 'ground' | 'stone' = 'leaves', cells = 20) =>
  k.use(stuff === 'leaves' ? 'turf' : stuff, tone).sheet(cells, cells, (s, t) => { const [px, pz] = [(s - 0.5) * w, (0.5 - t) * d]; return [x + px, height(px, pz), z + pz]; });
/** 1 in the middle and 0 at the edge, for a hill of this size. */
export const slopeOff = (x: number, z: number, w: number, d: number) => { const r = Math.min(1, Math.hypot(x / (w / 2), z / (d / 2))); return (1 - r * r) ** 2 * (1 + 2 * r * r); };
/** A small roof that breaks out of a larger one, its gable to the front. */
export const dormer = (k: Kit, x: number, y: number, z: number, w: number, h: number, long: number, turn: number, look: { tile: string; ridge: string; under: string; gable: string; horns: string }, sweep = 0.05) => k.at(x, y, z, turn, 1, (a) => {
  a.at(0, 0, 0, Math.PI / 2, 1, (b) => b.swept(0, 0, 0, long, h, w, { ends: 'gable', tile: look.tile, ridgeTone: look.ridge, under: look.under, gable: look.gable, horns: false, sweep, sag: 0.7 }));
  a.use('metal', look.horns).ball(0, h * 0.62, long * 0.478, w * 0.045, w * 0.06, 0.012, 8).ball(0, h + 0.03, long * 0.49, 0.025, 0.04, 0.02, 8);
});
/** A pond with a stone rim. */
export const pond = (k: Kit, x: number, z: number, w: number, d: number, y = 0.05, wobble = 0.12) => {
  const at = (grow: number): P2[] => Array.from({ length: 30 }, (_, i) => {
    const angle = (i / 30) * TAU;
    const r = 1 + wobble * Math.sin(angle * 3 + x) + wobble * 0.6 * Math.sin(angle * 5 + z);
    return [x + Math.cos(angle) * (w / 2) * r * grow, z + Math.sin(angle) * (d / 2) * r * grow];
  });
  k.use('stone', TONE.rock).stack([[at(1.05), y - 0.1], [at(1.05), y + 0.025]]);
  k.use('water', TONE.water).lid(at(0.98), y + 0.032);
};
export const stairs = (k: Kit, x: number, z: number, w: number, h: number, d: number, y = 0, tone?: string) => {
  if (tone) k.use('stone', tone);
  const steps = Math.max(3, Math.min(12, Math.round(h / 0.035)));
  for (let i = 0; i < steps; i += 1) k.block(x, y, z + d - ((i + 0.5) * d) / steps, w, (h * (i + 1)) / steps, d / steps);
};
/** Posts and rails along a line; closed when it ends where it began. */
export const railing = (k: Kit, line: P2[], y: number, h = 0.12, gap = 0.16) => {
  for (let i = 1; i < line.length; i += 1) {
    const [[ax, az], [bx, bz]] = [line[i - 1], line[i]];
    const length = Math.hypot(bx - ax, bz - az);
    const count = Math.max(1, Math.round(length / gap));
    k.beam(vec(ax, y + h, az), vec(bx, y + h, bz), 0.016).beam(vec(ax, y + h * 0.5, az), vec(bx, y + h * 0.5, bz), 0.01);
    for (let j = 0; j < count; j += 1) k.block(mix(ax, bx, j / count), y, mix(az, bz, j / count), 0.018, h + 0.02, 0.018);
  }
};
const loop = (w: number, d: number): P2[] => [...rect(w, d), rect(w, d)[0]];

/* ---------- Stonework ---------- */

/** The outline of an opening on the level y, its top an arch. */
export const arch = (w: number, h: number, x = 0, y = 0, kind: 'round' | 'pointed' | 'horseshoe' = 'round', steps = 8): P2[] => {
  const r = w / 2;
  const top = kind === 'round' ? r : r * 1.732;
  const spring = y + Math.max(0.01, h - top);
  const half = Array.from({ length: steps + 1 }, (_, i): P2 => {
    const t = i / steps;
    if (kind === 'round') return [Math.cos((t * Math.PI) / 2) * r, Math.sin((t * Math.PI) / 2) * r];
    const angle = (t * Math.PI) / 3;
    return [(-r + 2 * r * Math.cos(angle)) * (kind === 'horseshoe' ? 1 + 0.16 * Math.sin(t * Math.PI) : 1), 2 * r * Math.sin(angle)];
  });
  return [[x + r, y], ...half.map(([px, py]): P2 => [x + px, spring + py]), ...half.slice(0, -1).reverse().map(([px, py]): P2 => [x - px, spring + py]), [x - r, y]];
};
export const box = (x: number, y: number, w: number, h: number): P2[] => [[x - w / 2, y], [x + w / 2, y], [x + w / 2, y + h], [x - w / 2, y + h]];
/** A row of arches in a wall, with something behind them. */
export const arcade = (k: Kit, x: number, y: number, z: number, w: number, h: number, count: number, options: { turn?: number; depth?: number; kind?: 'round' | 'pointed' | 'horseshoe'; open?: number; tall?: number; behind?: string | false; behindStuff?: 'glass' | 'plain' | 'windows' } = {}) => {
  const { turn = 0, depth = 0.1, kind = 'round', open = 0.62, tall = 0.78, behind = '#4a4440', behindStuff = 'plain' } = options;
  k.at(x, y, z, turn, 1, (a) => {
    const step = w / count;
    a.slab(box(0, 0, w, h), depth, Array.from({ length: count }, (_, i) => arch(step * open, h * tall, (i - (count - 1) / 2) * step, h * 0.03, kind, 5)));
    if (behind) a.use(behindStuff, behind).block(0, 0.005, -depth * 0.3, w - 0.02, h * 0.97, depth * 0.3);
  });
};
/** A column of the classical orders. */
export const column = (k: Kit, x: number, z: number, h: number, r = 0.06, y = 0, sides = 12) => {
  k.block(x, y, z, r * 2.6, r * 0.6, r * 2.6);
  k.lathe(x, z, [[r * 1.22, y + r * 0.6], [r * 1.25, y + r * 0.9], [r * 1.02, y + r * 1.15], [r, y + r * 1.4], [r * 0.99, y + h * 0.4], [r * 0.84, y + h - r * 1.6], [r * 0.95, y + h - r * 1.3], [r * 1.3, y + h - r * 0.6]], sides);
  k.block(x, y + h - r * 0.6, z, r * 2.7, r * 0.6, r * 2.7);
};
/** A row of columns round a rectangle. */
export const colonnade = (k: Kit, w: number, d: number, across: number, along: number, h: number, r: number, y = 0, x = 0, z = 0) => {
  for (let i = 0; i < across; i += 1) for (const side of [-1, 1]) column(k, x + (i / (across - 1) - 0.5) * w, z + (side * d) / 2, h, r, y);
  for (let j = 1; j < along - 1; j += 1) for (const side of [-1, 1]) column(k, x + (side * w) / 2, z + (j / (along - 1) - 0.5) * d, h, r, y);
};
/** Mouldings that run round a wall. */
export const cornice = (k: Kit, w: number, d: number, y: number, out = 0.06, h = 0.07, x = 0, z = 0) =>
  k.stack([[rect(w, d), y], [rect(w + out * 0.8, d + out * 0.8), y + h * 0.35], [rect(w + out * 0.8, d + out * 0.8), y + h * 0.55], [rect(w + out * 2, d + out * 2), y + h * 0.8], [rect(w + out * 2, d + out * 2), y + h]], x, z);
/** A low triangle over a temple front, with its frame. */
export const pediment = (k: Kit, x: number, y: number, z: number, w: number, h: number, depth: number) => k.at(x, y, z, 0, 1, (p) => {
  p.slab([[-w / 2, 0], [w / 2, 0], [0, h]], depth * 0.86);
  for (const side of [-1, 1]) p.beam(vec((side * w) / 2, 0.01, 0), vec(0, h + 0.01, 0), depth, h * 0.16);
  p.block(0, -h * 0.1, 0, w + 0.04, h * 0.12, depth);
});
/** Battlements round a rectangle. */
export const merlons = (k: Kit, w: number, d: number, y: number, x = 0, z = 0, size = 0.09) => {
  const run = (length: number) => Math.max(2, Math.round(length / (size * 1.9)));
  for (const [length, other, isAlong] of [[w, d, false], [d, w, true]] as const) {
    const count = run(length);
    for (let i = 0; i <= count; i += 1) for (const side of [-1, 1]) {
      const [a, b] = [(i / count - 0.5) * (length - size * 0.6), side * (other / 2 - size * 0.3)];
      k.block(x + (isAlong ? b : a), y, z + (isAlong ? a : b), isAlong ? size * 0.6 : size, size, isAlong ? size : size * 0.6);
    }
  }
};
export const roundMerlons = (k: Kit, x: number, z: number, r: number, y: number, size = 0.08) => {
  const count = Math.max(8, Math.round((r * TAU) / (size * 2)));
  around(count, (cx, cz, angle) => k.block(x + cx * (r - size * 0.3), y, z + cz * (r - size * 0.3), size, size, size * 0.6, -angle + Math.PI / 2));
};

/* ---------- Windows, houses ---------- */

/** One window: a frame, panes and a sill, on a wall that faces z. */
export const pane = (k: Kit, x: number, y: number, z: number, w = 0.1, h = 0.15, frame: string = TONE.white, glass = '#5a7286') => {
  k.use('plain', frame).block(x, y, z, w * 1.24, h * 1.12, 0.022).block(x, y - h * 0.06, z + 0.006, w * 1.45, h * 0.09, 0.045);
  k.use('glass', glass).block(x, y + h * 0.05, z + 0.004, w * 0.42, h * 0.98, 0.022).block(x - w * 0.27, y + h * 0.05, z + 0.0035, w * 0.42, h * 0.98, 0.022).block(x + w * 0.27, y + h * 0.05, z + 0.0035, w * 0.42, h * 0.98, 0.022);
};
export interface HouseLook { wall: string; roof: string; frame?: string; trim?: string; door?: string; gable?: 'pitched' | 'front' | 'step' | 'bell' | 'mansard' | 'flat' | 'hip'; shop?: string | false; shutters?: string | false; stuff?: 'plain' | 'brick' | 'stone' }
/** A house in a street, its front to z. */
export const house = (k: Kit, x: number, z: number, w: number, d: number, floors: number, look: HouseLook, turn = 0, y = 0, floor = 0.27) => k.at(x, y, z, turn, 1, (a) => {
  const { wall, roof, frame = TONE.white, trim = TONE.white, door = '#5b3a2a', gable = 'pitched', shop = false, shutters = false, stuff = 'plain' } = look;
  const h = floors * floor + (shop ? 0.06 : 0.02);
  const front = d / 2;
  a.use(stuff, wall).block(0, -0.15, 0, w, h + 0.15, d);
  const across = Math.max(1, Math.round(w / 0.21));
  for (let f = shop ? 1 : 0; f < floors; f += 1) {
    for (let i = 0; i < across; i += 1) {
      const px = ((i + 0.5) / across - 0.5) * w * 0.94;
      const py = f * floor + (shop ? 0.06 : 0) + floor * 0.26;
      if (f === 0 && i === Math.floor(across / 2)) continue;
      pane(a, px, py, front, 0.09, floor * 0.56, frame);
      if (shutters) a.use('wood', shutters).block(px - 0.082, py, front + 0.008, 0.042, floor * 0.6, 0.018).block(px + 0.082, py, front + 0.008, 0.042, floor * 0.6, 0.018);
      if (i < Math.max(1, Math.round(d / 0.3))) for (const side of [-1, 1]) a.at((side * w) / 2, 0, 0, (side * Math.PI) / 2, 1, (b) => pane(b, ((i + 0.5) / Math.max(1, Math.round(d / 0.3)) - 0.5) * d * 0.9, py, 0, 0.085, floor * 0.52, frame));
    }
    if (f) a.use('plain', trim).block(0, f * floor + (shop ? 0.05 : 0), 0, w + 0.025, 0.018, d + 0.025);
  }
  // The back has windows too, and a door to the yard.
  a.at(0, 0, 0, Math.PI, 1, (b) => {
    const behind = Math.max(1, Math.round(w / 0.27));
    for (let f = 0; f < floors; f += 1) for (let i = 0; i < behind; i += 1) if (f || i) pane(b, ((i + 0.5) / behind - 0.5) * w * 0.9, f * floor + (shop && f ? 0.06 : 0) + floor * 0.26, front, 0.085, floor * 0.52, frame);
    b.use('wood', door).block((0.5 / behind - 0.5) * w * 0.9, 0, front, 0.095, floor * 0.68, 0.02);
  });
  if (shop) {
    a.use('glass', '#6b7f86').block(0, 0.02, front - 0.02, w * 0.86, floor * 0.74, 0.06);
    a.use('wood', door).block(0, 0, front + 0.005, w * 0.025, floor * 0.76, 0.04).block(-w * 0.44, 0, front + 0.005, w * 0.05, floor * 0.8, 0.04).block(w * 0.44, 0, front + 0.005, w * 0.05, floor * 0.8, 0.04);
    awning(a, 0, floor * 0.76, front, w * 0.95, 0.17, 0.09, shop);
  } else a.use('wood', door).block(0, 0, front, 0.1, floor * 0.68, 0.03).use('plain', trim).block(0, floor * 0.68, front, 0.14, 0.02, 0.05).use('stone', TONE.stone).block(0, 0, front + 0.05, 0.16, 0.025, 0.1);
  a.use('plain', trim).block(0, h - 0.015, 0, w + 0.05, 0.035, d + 0.05);
  const slope = 0.3 + w * 0.22;
  if (gable === 'pitched') a.use('tile', roof).gable(0, h + 0.02, 0, w + 0.05, d * 0.42, d + 0.12, wall);
  else if (gable === 'hip') a.use('tile', roof).hip(0, h + 0.02, 0, w + 0.14, d * 0.34, d + 0.14);
  else if (gable === 'mansard') {
    a.use('tile', roof).stack([[rect(w + 0.02, d + 0.02), h + 0.02], [rect(w * 0.84, d * 0.8), h + 0.26], [rect(w * 0.6, d * 0.4), h + 0.33]]);
    for (let i = 0; i < across; i += 1) a.at(((i + 0.5) / across - 0.5) * w * 0.86, h + 0.04, d * 0.44, 0, 1, (b) => { pane(b, 0, 0.02, 0.02, 0.07, 0.11, frame); b.use('plain', trim).block(0, 0, -0.03, 0.11, 0.15, 0.1); });
  } else if (gable === 'flat') a.use('plain', wall).block(0, h, 0, w, 0.09, d).use('plain', trim).block(0, h + 0.08, 0, w + 0.03, 0.02, d + 0.03);
  else {
    // The roof runs back from a tall front.
    a.use('tile', roof).at(0, h + 0.01, -0.02, Math.PI / 2, 1, (b) => b.gable(0, 0, 0, d - 0.03, slope * 0.92, w + 0.03));
    const top: P2[] = gable === 'step'
      ? [[-w / 2, 0], [w / 2, 0], [w / 2, slope * 0.3], [w * 0.36, slope * 0.3], [w * 0.36, slope * 0.58], [w * 0.22, slope * 0.58], [w * 0.22, slope * 0.86], [w * 0.09, slope * 0.86], [w * 0.09, slope * 1.1], [-w * 0.09, slope * 1.1], [-w * 0.09, slope * 0.86], [-w * 0.22, slope * 0.86], [-w * 0.22, slope * 0.58], [-w * 0.36, slope * 0.58], [-w * 0.36, slope * 0.3], [-w / 2, slope * 0.3]]
      : gable === 'bell'
        ? [[-w / 2, 0], [w / 2, 0], [w * 0.5, slope * 0.1], [w * 0.4, slope * 0.2], [w * 0.29, slope * 0.42], [w * 0.25, slope * 0.74], [w * 0.2, slope * 0.92], [w * 0.1, slope * 1.05], [0, slope * 1.1], [-w * 0.1, slope * 1.05], [-w * 0.2, slope * 0.92], [-w * 0.25, slope * 0.74], [-w * 0.29, slope * 0.42], [-w * 0.4, slope * 0.2], [-w * 0.5, slope * 0.1]]
        : [[-w / 2, 0], [w / 2, 0], [0, slope]];
    a.at(0, h, d / 2 - 0.02, 0, 1, (b) => { b.use(stuff, wall).slab(top, 0.05); pane(b, 0, slope * 0.28, 0.025, 0.08, slope * 0.3, frame); });
  }
  if (gable !== 'flat') a.use('brick', '#a5654e').block(w * 0.3, h, -d * 0.16, 0.07, d * 0.36 + 0.14, 0.07).use('plain', '#6b5a50').round(w * 0.3, h + d * 0.36 + 0.14, -d * 0.16, 0.018, 0.022, 0.05, 6);
});

/** A striped awning that leans out from a wall. */
export const awning = (k: Kit, x: number, y: number, z: number, w: number, d: number, h: number, tone: string, other: string = TONE.white) => {
  const count = Math.max(4, Math.round(w / 0.055));
  for (let i = 0; i < count; i += 1) {
    const [a, b] = [x + (i / count - 0.5) * w, x + ((i + 1) / count - 0.5) * w];
    k.use('plain', i % 2 ? other : tone);
    k.face([[a, y, z + d], [b, y, z + d], [b, y + h, z], [a, y + h, z]]).face([[b, y - 0.004, z + d], [a, y - 0.004, z + d], [a, y + h - 0.004, z], [b, y + h - 0.004, z]]);
    k.face([[a, y - 0.03, z + d], [b, y - 0.03, z + d], [b, y, z + d], [a, y, z + d]]).face([[b, y - 0.03, z + d - 0.002], [a, y - 0.03, z + d - 0.002], [a, y, z + d - 0.002], [b, y, z + d - 0.002]]);
  }
};
/** Somebody standing about, in a top of this colour. */
export const person = (k: Kit, x: number, z: number, tone = '#d2527b', y = 0, h = 0.15, turn?: number) => {
  const seed = Math.round(x * 131 + z * 57) + 7;
  folk(k, x, y, z, h, { ...someone(seed), top: tone }, { few: true, turn: turn ?? anyWay(seed), legs: seed % 3 ? 'step' : 'stand', arms: seed % 3 ? [0.35, -0.3] : [0.1, 0.1] });
};
/** A few people about, always the same ones in the same place. */
export const people = (k: Kit, count: number, x: number, z: number, w: number, d: number, y = 0, h = 0.155) => {
  for (let i = 0; i < count; i += 1) {
    const [a, b] = [Math.sin(i * 12.9 + x * 7 + 1) * 43758.5, Math.sin(i * 78.2 + z * 5 + 2) * 23421.6];
    const seed = i * 7 + Math.round(Math.abs(x * 13 + z * 29));
    folk(k, x + (a - Math.floor(a) - 0.5) * w, y, z + (b - Math.floor(b) - 0.5) * d, h * (0.94 + (seed % 4) * 0.03), someone(seed), { few: true, turn: anyWay(seed), legs: seed % 4 ? 'step' : 'stand', arms: seed % 4 ? [0.35, -0.3] : [0.1, 0.12] });
  }
};
export const lantern = (k: Kit, x: number, y: number, z: number, r = 0.05, tone = '#e2412f') => {
  k.use('lamp', tone).lathe(x, z, [[r * 0.5, y - r * 0.95], [r * 0.92, y - r * 0.55], [r, y], [r * 0.92, y + r * 0.55], [r * 0.5, y + r * 0.95]], 10);
  k.use('wood', '#3b2a24').round(x, y + r * 0.9, z, r * 0.5, r * 0.5, r * 0.22, 8).round(x, y - r * 1.15, z, r * 0.5, r * 0.5, r * 0.22, 8);
};
export const lanternString = (k: Kit, from: P3, to: P3, count = 6, tone = '#e2412f', r = 0.035) => {
  const [a, b] = [vec(...from), vec(...to)];
  const sag = a.distanceTo(b) * 0.08;
  k.use('plain', '#4a3a36').cable(a, b, sag, 0.004, 8);
  for (let i = 0; i < count; i += 1) {
    const t = (i + 0.5) / count;
    lantern(k, mix(a.x, b.x, t), mix(a.y, b.y, t) - 4 * t * (1 - t) * sag - r * 1.2, mix(a.z, b.z, t), r, tone);
  }
};
export const streetLamp = (k: Kit, x: number, z: number, h = 0.5, y = 0) => {
  k.use('metal', '#43474c').lathe(x, z, [[0.03, y], [0.022, y + 0.05], [0.01, y + 0.08], [0.009, y + h]], 7);
  k.use('lamp', '#ffe2ae').ball(x, y + h + 0.03, z, 0.034, 0.042, 0.034, 8);
};
/** A stall with a striped cloth roof and its goods on the counter. */
export const stall = (k: Kit, x: number, z: number, tone: string, goods: string[], turn = 0, w = 0.52) => k.at(x, 0, z, turn, 1, (s) => {
  s.use('wood', '#8a623f').block(0, 0, 0.08, w, 0.15, 0.2).block(0, 0.15, 0.08, w + 0.04, 0.018, 0.24);
  corners(w / 2, 0.19, (px, pz) => s.block(px, 0, pz, 0.018, 0.44, 0.018));
  awning(s, 0, 0.4, 0, w + 0.12, 0.27, 0.1, tone);
  s.at(0, 0, 0, Math.PI, 1, (b) => awning(b, 0, 0.4, 0, w + 0.12, 0.23, 0.1, tone));
  goods.forEach((good, i) => {
    const px = ((i + 0.5) / goods.length - 0.5) * w * 0.94;
    s.use('wood', '#b98d5c').block(px, 0.168, 0.09, (w / goods.length) * 0.86, 0.03, 0.19).use('plain', good);
    for (let j = 0; j < 6; j += 1) s.ball(px + ((j % 3) - 1) * (w / goods.length) * 0.26, 0.212 + (j > 2 ? 0.008 : 0), 0.05 + Math.floor(j / 3) * 0.075, 0.026, 0.024, 0.026, 6);
  });
  lantern(s, 0, 0.36, 0.2, 0.026, '#ffcf7a');
  person(s, 0.08, -0.1, tone);
});
export const FRUIT = ['#e2583e', '#f0a63a', '#8fb04a', '#d3476f', '#f2d25c', '#7a4a86'];
/** A flag on a pole. */
export const flag = (k: Kit, x: number, y: number, z: number, h: number, tone: string) => {
  k.use('metal', '#cfd3d6').round(x, y, z, 0.007, 0.01, h, 6).use('cloth', tone);
  // Flat here: the wind makes its waves (SWAY in materials.ts), which needs to know the way to the pole.
  const long = h * 0.36 * k.size;
  const cloth = (s: number, t: number): P3 => [x + s * h * 0.36, y + h * (0.72 + t * 0.25), z];
  k.sheet(8, 1, cloth, (s) => [s * long, long]).sheet(8, 1, cloth, (s) => [s * long, -long], true);
};
/** A sign that lights up, its face to z. */
export const sign = (k: Kit, x: number, y: number, z: number, w: number, h: number, tone: string, turn = 0) => k.at(x, y, z, turn, 1, (s) => {
  s.use('metal', '#3a3d44').block(0, 0, 0, w + 0.03, h + 0.03, 0.05).use('screen', tone).block(0, 0.015, 0.012, w, h, 0.045);
});

/* ---------- Halls and pagodas ---------- */

export interface HallLook { pillar: string; wall: string; door: string; bracket: string; tile: string; ridge: string; under: string; base: string; gable: string; horns: string; sweep: number; sag: number; stuff?: RoofOptions['stuff'] }
export const LOOKS = {
  /** Dark timber, white plaster and grey tiles: Japan. */
  jp: { pillar: '#5c3d2b', wall: '#f1e8d8', door: '#5b412f', bracket: '#73503a', tile: '#5a626a', ridge: '#4a5158', under: '#7a563f', base: '#b9b2a7', gable: '#f1e8d8', horns: '#4a5158', sweep: 0.1, sag: 0.72 },
  /** A vermilion shrine under a roof of cypress bark. */
  shrine: { pillar: '#d6472b', wall: '#f5eee1', door: '#c2442c', bracket: '#d6472b', tile: '#6e5a48', ridge: '#d9a441', under: '#cf5a3c', base: '#c4bdb1', gable: '#f5eee1', horns: '#d9a441', sweep: 0.13, sag: 0.78, stuff: 'thatch' },
  gold: { pillar: '#dca93f', wall: '#e8bb52', door: '#dba53a', bracket: '#c7912e', tile: '#75604c', ridge: '#5a4838', under: '#d5a03a', base: '#b9b2a7', gable: '#e8bb52', horns: '#e4b34c', sweep: 0.12, sag: 0.78, stuff: 'thatch' },
  /** Red walls and yellow glazed tiles: the palaces of Beijing. */
  palace: { pillar: '#ab3325', wall: '#a63a2b', door: '#93301f', bracket: '#3f8780', tile: '#e0a02c', ridge: '#cf8c22', under: '#4a8a80', base: '#ece6db', gable: '#ab3325', horns: '#d9962a', sweep: 0.19, sag: 0.6 },
  /** Red timber and dark tiles: temples and guild halls of the south. */
  cn: { pillar: '#9f3325', wall: '#e9dcc6', door: '#7d2f22', bracket: '#a8472f', tile: '#5b636a', ridge: '#474f56', under: '#7c4433', base: '#c5beb2', gable: '#e6d9c3', horns: '#474f56', sweep: 0.26, sag: 0.62 },
  green: { pillar: '#a93626', wall: '#a63a2b', door: '#8a2d20', bracket: '#3f8780', tile: '#3c8468', ridge: '#d9a23a', under: '#4a8a80', base: '#e6dfd2', gable: '#a93626', horns: '#d9a23a', sweep: 0.2, sag: 0.6 },
  kr: { pillar: '#9a3c2d', wall: '#ecdfc8', door: '#4a8672', bracket: '#3d917a', tile: '#565d65', ridge: '#e6e1d6', under: '#3f8f7a', base: '#c9c3b8', gable: '#ecdfc8', horns: '#565d65', sweep: 0.17, sag: 0.66 },
  vn: { pillar: '#8c3426', wall: '#e8cf8e', door: '#7a3323', bracket: '#9a4530', tile: '#b9603c', ridge: '#d8a05a', under: '#8a4a35', base: '#c4bba9', gable: '#e8cf8e', horns: '#c97f45', sweep: 0.2, sag: 0.66 },
  /** Orange and green tiles in steep steps, gilded edges: Thailand. */
  thai: { pillar: '#f4efe4', wall: '#f7f3ea', door: '#b98a34', bracket: '#d9a83f', tile: '#d0642f', ridge: '#3f8059', under: '#a83f2f', base: '#eee8dc', gable: '#e0ad45', horns: '#e7b84e', sweep: 0.05, sag: 0.8 },
  ryukyu: { pillar: '#b13a2a', wall: '#b5402f', door: '#8f3020', bracket: '#c2543a', tile: '#a8472f', ridge: '#e8dcc6', under: '#7a3022', base: '#d8cfbd', gable: '#b5402f', horns: '#c9a64a', sweep: 0.16, sag: 0.66 },
} satisfies Record<string, HallLook>;
export type LookName = keyof typeof LOOKS;

export interface HallOptions { look?: LookName | HallLook; floors?: number; h?: number; base?: number; bays?: number; eave?: number; roof?: number; shrink?: number; ends?: RoofOptions['ends']; steps?: boolean; y?: number; turn?: number; ridge?: number; walls?: 'doors' | 'open' | 'solid'; rails?: boolean }
export const riseOf = (t: number, sag: number) => t * (1 - sag * 0.55) + t * t * sag * 0.55;
/** A timber hall on a stone terrace: columns, lattice doors, brackets, and a swept roof for each storey. Gives its height. */
export const hall = (k: Kit, x: number, z: number, w: number, d: number, options: HallOptions = {}) => {
  const { floors = 1, h = 0.42, base = 0.16, eave = 0.24, shrink = 0.8, ends = 'half', steps = true, y: ground = 0, turn = 0, walls = 'doors', rails = false } = options;
  const look: HallLook = typeof options.look === 'object' ? options.look : LOOKS[options.look ?? 'cn'];
  let top = 0;
  k.at(x, ground, z, turn, 1, (a) => {
    let y = 0;
    if (base) {
      const step = (grow: number): P2[] => rect(w + grow, d + grow);
      a.use('stone', look.base).stack([[step(0.46), -0.12], [step(0.46), base * 0.24], [step(0.36), base * 0.34], [step(0.36), base * 0.72], [step(0.48), base * 0.84], [step(0.48), base]]);
      if (steps) stairs(a, 0, d / 2 + 0.23, Math.min(0.56, w * 0.32), base, base * 1.5);
      if (rails) { a.use('stone', look.base); railing(a, loop(w + 0.42, d + 0.42), base, 0.1, 0.17); }
      y = base;
    }
    for (let floor = 0; floor < floors; floor += 1) {
      const isTop = floor === floors - 1;
      const less = (1 - shrink) * Math.min(w, d) * floor;
      const [wide, deep, tall] = [w - less, d - less, floor ? h * 0.78 : h];
      const inner = 0.2;
      if (walls !== 'open') {
        a.use(walls === 'solid' ? 'plain' : 'lattice', walls === 'solid' ? look.wall : look.door).block(0, y, 0, wide - inner, tall, deep - inner);
        a.use('wood', look.door).block(0, y, 0, wide - inner + 0.02, tall * 0.24, deep - inner + 0.02).block(0, y + tall * 0.68, 0, wide - inner + 0.02, tall * 0.06, deep - inner + 0.02);
        a.use('plain', look.wall);
        for (const side of [-1, 1]) a.block(side * (wide / 2 - 0.1), y + tall * 0.24, 0, 0.024, tall * 0.76, deep - inner + 0.024);
      }
      const across = options.bays ?? Math.max(3, Math.round(wide / 0.32));
      const along = Math.max(2, Math.round(deep / 0.36));
      a.use('wood', look.pillar);
      const thick = Math.min(0.03, wide * 0.022);
      for (const side of [-1, 1]) {
        for (let i = 0; i <= across; i += 1) a.round((i / across - 0.5) * (wide - 0.05), y, side * (deep / 2 - 0.025), thick * 0.9, thick, tall, 8);
        for (let j = 1; j < along; j += 1) a.round(side * (wide / 2 - 0.025), y, (j / along - 0.5) * (deep - 0.05), thick * 0.9, thick, tall, 8);
      }
      if (floor) { a.use('wood', look.pillar); railing(a, loop(wide + 0.05, deep + 0.05), y, 0.085, 0.13); }
      // The beams, and brackets that carry the eaves out.
      a.use('wood', look.bracket).block(0, y + tall - 0.06, 0, wide, 0.06, deep).stack([[rect(wide - 0.02, deep - 0.02), y + tall], [rect(wide + 0.16, deep + 0.16), y + tall + 0.07]]);
      const teeth = across * 2;
      for (const side of [-1, 1]) {
        for (let i = 0; i <= teeth; i += 1) a.block((i / teeth - 0.5) * wide, y + tall - 0.015, side * (deep / 2 + 0.035), 0.032, 0.075, 0.1);
        for (let j = 1; j < along * 2; j += 1) a.block(side * (wide / 2 + 0.035), y + tall - 0.015, (j / (along * 2) - 0.5) * deep, 0.1, 0.075, 0.032);
      }
      y += tall + 0.055;
      const out = eave * (isTop ? 1 : 0.92);
      const full: RoofOptions = { tile: look.tile, ridgeTone: look.ridge, under: look.under, gable: look.gable, horns: look.horns, sweep: look.sweep * Math.min(1.3, 0.5 + wide * 0.3), sag: look.sag, stuff: look.stuff ?? 'tile' };
      if (isTop) {
        const rise = options.roof ?? Math.min(wide, deep) * 0.44 + 0.08;
        a.swept(0, y, 0, wide + out * 2, rise, deep + out * 2, { ...full, ends, ridge: options.ridge });
        top = y + rise;
      } else {
        const rise = Math.min(deep, wide) * 0.3 + 0.05;
        a.swept(0, y, 0, wide + out * 2, rise, deep + out * 2, { ...full, ends: 'hip', horns: false });
        const next = deep - (1 - shrink) * Math.min(w, d);
        y += rise * riseOf(1 - next / (deep + out * 2), look.sag) - 0.02;
      }
    }
  });
  return ground + top;
};

export interface PagodaOptions { look?: LookName | HallLook; sides?: number; r?: number; floors?: number; h?: number; shrink?: number; eave?: number; roof?: number; base?: number; y?: number; spire?: 'rings' | 'gourd' | false; body?: 'lattice' | 'brick' | 'stone' | 'plain'; rails?: boolean; turn?: number }
/** A tower of roofs. Gives its height without the spire. */
export const pagoda = (k: Kit, x: number, z: number, options: PagodaOptions = {}) => {
  const { sides = 8, r = 0.62, floors = 7, h = 0.4, shrink = 0.92, eave = 0.2, roof = 0.16, base = 0.18, y: ground = 0, spire = 'gourd', body = 'lattice', rails = true, turn = 0 } = options;
  const look: HallLook = typeof options.look === 'object' ? options.look : LOOKS[options.look ?? 'cn'];
  let y = base;
  k.at(x, ground, z, turn, 1, (a) => {
    if (base) {
      a.use('stone', look.base).stack([[ring(sides, r + 0.42), -0.12], [ring(sides, r + 0.42), base * 0.42], [ring(sides, r + 0.3), base * 0.46], [ring(sides, r + 0.3), base]]);
      stairs(a, 0, (r + 0.34) * Math.cos(Math.PI / sides), 0.3, base, base * 1.4, 0);
    }
    for (let floor = 0; floor < floors; floor += 1) {
      const [now, next] = [r * shrink ** floor, r * shrink ** (floor + 1)];
      const tall = h * (floor ? 0.96 ** floor * 0.86 : 1.1);
      const isTop = floor === floors - 1;
      const walls = ring(sides, now * 0.88);
      a.use(body, body === 'lattice' ? look.door : look.wall).stack([[walls, y], [walls, y + tall]]);
      if (body !== 'lattice') a.use('plain', '#4b3a32');
      if (body !== 'lattice') around(sides, (cx, cz, angle) => a.at(cx * now * 0.88 * Math.cos(Math.PI / sides), y + tall * 0.16, cz * now * 0.88 * Math.cos(Math.PI / sides), Math.PI / 2 - angle, 1, (b) => b.slab(arch(now * 0.26, tall * 0.62), 0.02)));
      a.use('wood', look.pillar);
      ring(sides, now * 0.96).forEach(([px, pz]) => a.round(px, y, pz, 0.018, 0.02, tall, 6));
      if (floor && rails) { const edge = ring(sides, now * 1.06); railing(a, [...edge, edge[0]], y, 0.07, 0.13); }
      a.use('wood', look.bracket).stack([[ring(sides, now * 0.96), y + tall - 0.05], [ring(sides, now * 0.96), y + tall], [ring(sides, now + eave * 0.42), y + tall + 0.055]]);
      y += tall + 0.045;
      a.canopy(0, y, 0, sides, now + eave * (0.94 ** floor) + (sides === 4 ? 0.12 : 0), isTop ? roof * 2.3 : roof, isTop ? 0 : next * 0.9, { tile: look.tile, ridgeTone: look.ridge, under: look.under, sweep: look.sweep * 0.62, sag: look.sag, stuff: look.stuff ?? 'tile' });
      y += isTop ? roof * 2.3 : roof - 0.015;
    }
    if (spire === 'rings') {
      a.use('metal', '#a08a52').lathe(0, 0, [[0.07, y - 0.05], [0.07, y + 0.03], [0.03, y + 0.06], [0.012, y + 0.1], [0.01, y + 0.85], [0, y + 0.95]], 8);
      for (let i = 0; i < 9; i += 1) a.lathe(0, 0, [[0.012, y + 0.16 + i * 0.062], [0.068 - i * 0.004, y + 0.17 + i * 0.062], [0.068 - i * 0.004, y + 0.185 + i * 0.062], [0.012, y + 0.195 + i * 0.062]], 12);
    } else if (spire === 'gourd') a.use('metal', TONE.gold).lathe(0, 0, [[0.07, y - 0.04], [0.045, y + 0.02], [0.085, y + 0.09], [0.075, y + 0.14], [0.03, y + 0.18], [0.055, y + 0.23], [0.045, y + 0.27], [0.015, y + 0.31], [0.008, y + 0.42], [0, y + 0.5]], 12);
  });
  return ground + y;
};

/** A Shinto gate, its lintel curving up at the ends. */
export const torii = (k: Kit, x: number, z: number, w: number, h: number, options: { turn?: number; y?: number; tone?: string; stuff?: 'wood' | 'stone'; plaque?: boolean } = {}) => {
  const { turn = 0, y = 0, tone = '#d8482c', stuff = 'wood', plaque = true } = options;
  k.at(x, y, z, turn, 1, (t) => {
    const r = h * 0.045;
    for (const side of [-1, 1]) {
      t.use(stuff, tone).tube([vec(side * w * 0.43, h * 0.08, 0), vec(side * w * 0.4, h * 0.9, 0)], r, 10);
      t.use('stone', stuff === 'stone' ? tone : '#2e2b2c').round(side * w * 0.432, -0.05, 0, r * 1.15, r * 1.3, h * 0.13 + 0.05, 10);
    }
    const lintel = (low: number, high: number, wide: number): P2[] => {
      const steps = 10;
      const curve = (s: number, lift: number): P2 => [s * wide * 0.5, h * lift + h * 0.07 * Math.abs(s) ** 2.6];
      const row = Array.from({ length: steps + 1 }, (_, i) => (i / steps) * 2 - 1);
      return [...row.map((s) => curve(s * 0.97, low)), ...row.reverse().map((s) => curve(s, high))];
    };
    t.use(stuff, tone).block(0, h * 0.68, 0, w * 1.04, h * 0.065, r * 1.5).slab(lintel(0.88, 0.94, w * 1.2), r * 2.2);
    t.use(stuff, stuff === 'stone' ? tone : '#2e2b2c').slab(lintel(0.94, 0.985, w * 1.26), r * 2.9);
    if (plaque) t.use(stuff, tone).block(0, h * 0.74, 0, h * 0.1, h * 0.15, r).use('plain', '#2e2b2c').block(0, h * 0.755, r * 0.3, h * 0.065, h * 0.12, r);
  });
};
/** A Chinese memorial gate: columns, carved beams and three little roofs. */
export const paifang = (k: Kit, x: number, z: number, w: number, h: number, options: { turn?: number; look?: LookName; y?: number } = {}) => {
  const look = LOOKS[options.look ?? 'palace'];
  k.at(x, options.y ?? 0, z, options.turn ?? 0, 1, (g) => {
    const posts = [-0.5, -0.19, 0.19, 0.5];
    posts.forEach((at, i) => {
      const tall = i % 3 ? h * 0.72 : h * 0.54;
      g.use('stone', '#dcd5c8').block(at * w, -0.05, 0, 0.12, 0.16, 0.24).use('wood', look.pillar).round(at * w, 0.08, 0, 0.034, 0.038, tall, 10);
    });
    for (const [from, to, low] of [[-0.5, -0.19, 0.4], [-0.19, 0.19, 0.55], [0.19, 0.5, 0.4]]) {
      const [mid, wide] = [((from + to) / 2) * w, (to - from) * w];
      g.use('wood', look.bracket).block(mid, h * low, 0, wide, h * 0.05, 0.06).use('wood', '#3f6fa0').block(mid, h * (low + 0.05), 0, wide, h * 0.055, 0.045).use('wood', TONE.gold).block(mid, h * (low + 0.063), 0, wide * 0.5, h * 0.03, 0.055).use('wood', look.bracket).block(mid, h * (low + 0.105), 0, wide, h * 0.045, 0.06);
      g.swept(mid, h * (low + 0.155), 0, wide + 0.26, h * 0.13, 0.38, { tile: look.tile, ridgeTone: look.ridge, under: look.under, gable: look.gable, horns: look.horns, sweep: 0.08, sag: 0.6 });
    }
  });
};
/** A stone lantern of a Japanese garden. */
export const stoneLantern = (k: Kit, x: number, z: number, h = 0.3, y = 0) => {
  k.use('stone', '#aca69b').lathe(x, z, [[h * 0.2, y - 0.02], [h * 0.18, y + h * 0.08], [h * 0.07, y + h * 0.14], [h * 0.07, y + h * 0.5], [h * 0.18, y + h * 0.58], [h * 0.16, y + h * 0.62]], 6);
  k.use('lamp', '#ffd48a').round(x, y + h * 0.62, z, h * 0.1, h * 0.1, h * 0.16, 6).use('stone', '#aca69b').lathe(x, z, [[h * 0.27, y + h * 0.78], [h * 0.12, y + h * 0.9], [h * 0.05, y + h * 0.95], [h * 0.05, y + h], [0, y + h * 1.06]], 6);
};
/** An open pavilion to sit in. */
export const gazebo = (k: Kit, x: number, z: number, r = 0.4, options: { sides?: number; look?: LookName | HallLook; y?: number; floors?: number; h?: number } = {}) => {
  const { sides = 6, y = 0, floors = 1, h = 0.42 } = options;
  const named = options.look ?? 'cn';
  const look: HallLook = typeof named === 'string' ? LOOKS[named] : named;
  k.at(x, y, z, 0, 1, (g) => {
    g.use('stone', look.base).stack([[ring(sides, r + 0.12), -0.1], [ring(sides, r + 0.12), 0.07]]);
    g.use('wood', look.pillar);
    ring(sides, r * 0.92).forEach(([px, pz]) => g.round(px, 0.07, pz, 0.02, 0.023, h, 8));
    const edge = ring(sides, r * 0.92);
    railing(g, [...edge, edge[0]], 0.07, 0.09, 0.1);
    let level = 0.07 + h;
    g.use('wood', look.bracket).stack([[ring(sides, r * 0.9), level - 0.045], [ring(sides, r * 0.94), level - 0.045], [ring(sides, r * 1.06), level + 0.02]]);
    for (let i = 0; i < floors; i += 1) {
      const isTop = i === floors - 1;
      const [now, next] = [r * 0.72 ** i, r * 0.72 ** (i + 1)];
      g.canopy(0, level, 0, sides, now + 0.17, isTop ? r * 0.62 : 0.15, isTop ? 0 : next * 0.86, { tile: look.tile, ridgeTone: look.ridge, under: look.under, sweep: look.sweep * 0.7, sag: 0.75 });
      level += isTop ? r * 0.62 : 0.14;
      if (!isTop) { g.use('lattice', look.door).round(0, level - 0.02, 0, next * 0.86, next * 0.86, 0.14, sides); level += 0.12; }
    }
    g.use('metal', look.horns).lathe(0, 0, [[0.035, level - 0.03], [0.05, level + 0.03], [0.02, level + 0.07], [0.03, level + 0.1], [0, level + 0.16]], 8);
  });
};
