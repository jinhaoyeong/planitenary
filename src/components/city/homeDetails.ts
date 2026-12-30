import type { Builder, Kit } from './kit';
import type { Spot } from './land';
import { bush } from './models/parts';
import { SHOP, HALL, BLOCK, type House } from './town';
import { STOREY, type TownLook } from './townLooks';

/**
 * What people put on and round their houses: water tanks, solar heaters,
 * cooling units, chimneys and gardens on the roofs, awnings and lit signs over
 * the shops. Only seen from near by. Each is one step wide and stands on its
 * own middle.
 */

const tank: Builder = (k) => {
  for (const [x, z] of [[-0.28, -0.28], [0.28, -0.28], [0.28, 0.28], [-0.28, 0.28]]) k.use('metal', '#6d6f73').block(x, -0.1, z, 0.07, 0.42, 0.07);
  k.use('plain', '#ffffff').lathe(0, 0, [[0.4, 0.3], [0.42, 0.42], [0.42, 0.9], [0.34, 1.02], [0.1, 1.08], [0, 1.09]], 10);
};
const solar: Builder = (k) => {
  k.use('metal', '#8a8c90').block(-0.3, -0.1, 0.3, 0.05, 0.62, 0.05).block(0.3, -0.1, 0.3, 0.05, 0.62, 0.05);
  k.lean(0, 0.3, 0, [-0.62, 0, 0], 1, (panel) => panel.use('glass', '#22385c').block(0, -0.02, 0, 0.86, 0.05, 0.84));
  k.lean(-0.45, 0.62, 0.36, [0, 0, -Math.PI / 2], 1, (barrel) => barrel.use('metal', '#d4d7da').round(0, 0, 0, 0.12, 0.12, 0.9, 8));
};
const units: Builder = (k) => {
  for (const x of [-0.27, 0.27]) {
    k.use('plain', '#f1efea').block(x, -0.08, 0, 0.44, 0.52, 0.36).use('metal', '#4b4e54').round(x, 0.44, 0, 0.14, 0.14, 0.03, 8);
  }
  k.use('metal', '#a7abb0').block(0, 0.02, 0.3, 0.9, 0.08, 0.1);
};
const garden: Builder = (k) => {
  k.use('wood', '#8a6a4c').block(0, -0.08, 0, 1.1, 0.2, 0.8).use('leaves', '#6f9a4e');
  bush(k, -0.32, 0.1, 0.24, '#74a052', 0.1);
  bush(k, 0.06, -0.14, 0.28, '#5f8c48', 0.1);
  bush(k, 0.36, 0.14, 0.2, '#e59ab4', 0.1);
};
const dish: Builder = (k) => {
  k.use('metal', '#7a7d82').block(0, -0.1, 0, 0.07, 0.5, 0.07);
  k.lean(0, 0.44, 0.04, [0.9, 0, 0], 1, (bowl) => bowl.use('plain', '#f4f3f0').lathe(0, 0, [[0.05, 0], [0.26, 0.07], [0.4, 0.2], [0.37, 0.2], [0.22, 0.1], [0, 0.05]], 10));
};
const chimney: Builder = (k) => {
  k.use('brick', '#a4604a').block(0, -0.9, 0, 0.46, 1.7, 0.34).use('stone', '#cfc6b8').block(0, 0.78, 0, 0.56, 0.09, 0.44);
  for (const x of [-0.12, 0.12]) k.use('plain', '#c07a5a').round(x, 0.86, 0, 0.06, 0.075, 0.2, 6);
};
const hatch: Builder = (k) => {
  k.use('plain', '#e9e3d8').block(0, -0.08, 0, 0.7, 0.72, 0.6).use('wood', '#6b4a36').block(0.1, 0, 0.3, 0.2, 0.48, 0.03).use('metal', '#7d8186').block(0, 0.64, 0.02, 0.82, 0.05, 0.74);
};
/** On a wall, with its back at 0. */
const cooler: Builder = (k) => {
  k.use('plain', '#f3f1ec').block(0, 0, 0.17, 0.9, 0.62, 0.34).use('metal', '#54575d').block(-0.12, 0.08, 0.345, 0.5, 0.46, 0.02).use('metal', '#8d9095').block(0, -0.06, 0.16, 1, 0.05, 0.3);
};
/** One step wide along the wall, half a step out from it. */
const awning: Builder = (k) => {
  for (let i = 0; i < 7; i += 1) {
    const [a, b] = [-0.5 + i / 7, -0.5 + (i + 1) / 7];
    // Every other stripe is in the shop's own colour.
    k.use(i % 2 ? 'skin' : 'plain', i % 2 ? '#f6efe2' : '#ffffff').face([[a, 0.34, 0], [a, 0.08, 0.5], [b, 0.08, 0.5], [b, 0.34, 0]]).face([[a, 0.08, 0.5], [a, -0.04, 0.5], [b, -0.04, 0.5], [b, 0.08, 0.5]]);
  }
};
/** Stands out from the wall, one step high. */
const sign = (tone: string): Builder => (k) => {
  k.use('metal', '#4a4c52').block(0, 0.86, 0.09, 0.03, 0.03, 0.2).block(0, 0.12, 0.09, 0.03, 0.03, 0.2);
  k.use('metal', '#55575e').block(0, 0, 0.24, 0.085, 1, 0.25).use('lamp', tone).block(0, 0.04, 0.24, 0.1, 0.92, 0.2);
};
export const pole: Builder = (k: Kit) => {
  k.use('wood', '#8d8478').round(0, -0.1, 0, 0.022, 0.034, 1.1, 6).block(0, 0.9, 0, 0.36, 0.024, 0.024).block(0, 0.78, 0, 0.28, 0.024, 0.024);
  for (const x of [-0.15, 0, 0.15]) k.use('plain', '#e8e4dc').block(x, 0.92, 0, 0.022, 0.04, 0.022);
  k.use('metal', '#9aa0a4').round(0.06, 0.58, 0.03, 0.045, 0.045, 0.13, 6);
};

export const HOME_PARTS = {
  tank, solar, units, garden, dish, chimney, hatch, cooler, awning,
  signRed: sign('#ff5a48'), signBlue: sign('#58b4ff'), signGold: sign('#ffc65a'),
} satisfies Record<string, Builder>;
export type HomePart = keyof typeof HOME_PARTS;
/** How many of each are kept at most. */
export const PART_ROOM: Record<HomePart, number> = { tank: 900, solar: 900, units: 1100, garden: 600, dish: 500, chimney: 900, hatch: 700, cooler: 2600, awning: 900, signRed: 420, signBlue: 320, signGold: 420 };
const SIGNS: HomePart[] = ['signRed', 'signBlue', 'signGold'];
const CLOTH = ['#c8453a', '#2f6f8f', '#d9983a', '#3f7d56', '#a8436a', '#5a6470'];

const isInside = (outline: Spot[], x: number, z: number) => {
  let inside = false;
  for (let i = 0, j = outline.length - 1; i < outline.length; j = i, i += 1) {
    const [[ax, az], [bx, bz]] = [outline[i], outline[j]];
    if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax) inside = !inside;
  }
  return inside;
};
/** A number of its own for the nth thing on a house. */
const numberOf = (own: number, n: number) => {
  const value = Math.sin((own + 0.137) * 917.3 + n * 71.7) * 43758.5453;
  return value - Math.floor(value);
};

/** `turn` faces its front that way; `wide`, `tall` and `deep` are its size. */
export type PutPart = (part: HomePart, x: number, y: number, z: number, turn: number, wide: number, tall: number, deep: number, tone?: string) => void;

/** Everything on one house. */
export const furnish = (house: House, look: TownLook, grown: number, put: PutPart) => {
  const { outline, top, y, own, use, roof, front, x, z, reach } = house;
  if (use === HALL || reach < 0.03) return;
  const [[ax, az], [bx, bz]] = outline;
  const along = Math.atan2(bz - az, bx - ax);
  const [cos, sin] = [Math.cos(along), Math.sin(along)];
  const pick = (n: number) => numberOf(own + x * 3.1 + z * 1.7, n);
  const things = look.roofTop;

  if (roof === 'flat') {
    const area = Math.abs(outline.reduce((sum, [px, pz], i) => sum + px * outline[(i + 1) % outline.length][1] - outline[(i + 1) % outline.length][0] * pz, 0)) / 2;
    const count = Math.min(use === BLOCK ? 7 : 4, Math.max(1, Math.round(area / 0.0048)));
    for (let n = 0; n < count; n += 1) {
      const part = things[Math.floor(pick(n) * things.length)];
      if (part === 'chimney' && use > SHOP) continue;
      const size = (part === 'hatch' ? 0.042 : part === 'garden' ? 0.046 : 0.036) * grown;
      const [a, b] = [(pick(n + 20) - 0.5) * reach * 1.3, (pick(n + 40) - 0.5) * reach * 1.3];
      const [px, pz] = [x + a * cos - b * sin, z + a * sin + b * cos];
      const room = size * 0.75;
      // Whole on the roof, and not over its edge.
      if (![[room, room], [-room, room], [room, -room], [-room, -room]].every(([dx, dz]) => isInside(outline, px + dx, pz + dz))) continue;
      put(part, px, top - 0.006, pz, -along + (part === 'solar' ? 0 : Math.floor(pick(n + 60) * 4) * (Math.PI / 2)), size, size, size, part === 'tank' ? (pick(n + 80) < 0.5 ? '#dfe3e6' : pick(n + 80) < 0.75 ? '#7fa8c4' : '#4d5156') : undefined);
    }
  } else if (things.includes('chimney') && pick(1) < 0.75) {
    const size = 0.032 * grown;
    put('chimney', x + cos * reach * 0.34, top + 0.012, z + sin * reach * 0.34, -along, size, size * 1.15, size);
  } else if (things.includes('dish') && pick(2) < 0.35) {
    put('dish', x + cos * reach * 0.3, top + 0.008, z + sin * reach * 0.3, pick(3) * 0.8, 0.022 * grown, 0.03 * grown, 0.022 * grown);
  }
  if (!front) return;

  const turn = Math.atan2(front[0], front[1]);
  /** How far its front lies from its middle, and how wide that is. */
  let [ahead, half] = [0, 0];
  for (const [px, pz] of outline) {
    ahead = Math.max(ahead, (px - x) * front[0] + (pz - z) * front[1]);
    half = Math.max(half, Math.abs((px - x) * front[1] - (pz - z) * front[0]));
  }
  const onFront = (across: number, out = 0): Spot => [x + front[0] * (ahead + out) + front[1] * across, z + front[1] * (ahead + out) - front[0] * across];
  const floors = Math.max(1, Math.floor((top - y) / STOREY));
  if (use === SHOP) {
    if (pick(5) < 0.7) {
      const [px, pz] = onFront(0);
      put('awning', px, y + STOREY * 0.86, pz, turn, half * 1.8, 0.03, 0.036 * grown, CLOTH[Math.floor(pick(6) * CLOTH.length)]);
    }
    if (look.signs && floors > 1 && pick(7) < 0.8) {
      const [px, pz] = onFront((pick(8) < 0.5 ? -1 : 1) * half * 0.84);
      const tall = Math.min(floors - 0.7, 1 + pick(9) * 2.4) * STOREY;
      put(SIGNS[Math.floor(pick(10) * SIGNS.length)], px, y + STOREY * 1.15, pz, turn, 0.05, tall, 0.05 * grown);
    }
  } else if (things.includes('units')) {
    // A cooler under some of the windows, in front and behind.
    const count = Math.min(5, Math.round(floors * half * 14 * pick(11)));
    for (let n = 0; n < count; n += 1) {
      const floor = 1 + Math.floor(pick(n + 100) * Math.max(1, floors - 1));
      const isBehind = pick(n + 120) < 0.4;
      const across = (pick(n + 140) - 0.5) * half * 1.6;
      const [px, pz] = isBehind ? [x - front[0] * ahead + front[1] * across, z - front[1] * ahead - front[0] * across] : onFront(across);
      if (y + floor * STOREY > top - STOREY * 0.6) continue;
      put('cooler', px, y + floor * STOREY + 0.003, pz, isBehind ? turn + Math.PI : turn, 0.017 * grown, 0.017 * grown, 0.017 * grown);
    }
  }
};
