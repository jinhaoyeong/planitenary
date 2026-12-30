import { Color } from 'three';
import type { Builder, Kit } from './kit';
import type { Spot } from './land';
import { bush } from './models/parts';
import { BLOCK, FLATS, HALL, OFFICE, SHOP, type House } from './town';
import { STOREY, type TownLook } from './townLooks';

/**
 * What people put on and round their houses: water tanks, solar heaters,
 * cooling units, chimneys and gardens on the roofs, balconies, flower boxes
 * and coolers at the windows, doorsteps, awnings and lit signs over the shops.
 * Only seen from near by. Each is one step wide and stands on its own middle.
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
/** On a wall, with its back at 0: one step wide, high and deep. */
const slab = (k: Kit) => k.use('plain', '#ffffff').block(0, -0.12, 0.5, 1, 0.17, 1);
const balcony: Builder = (k) => {
  slab(k).block(0, 0.05, 0.96, 1, 0.95, 0.08);
  for (const x of [-0.475, 0.475]) k.block(x, 0.05, 0.46, 0.05, 0.95, 0.92);
  k.use('stone', '#e4dfd6').block(0, 1, 0.95, 1.02, 0.06, 0.14);
};
const balconyGlass: Builder = (k) => {
  slab(k).use('glass', '#a9c6ca').block(0, 0.08, 0.97, 0.98, 0.84, 0.03);
  for (const x of [-0.485, 0.485]) k.block(x, 0.08, 0.47, 0.015, 0.84, 0.92);
  k.use('metal', '#d5d8da').block(0, 0.94, 0.97, 1.02, 0.06, 0.07).block(-0.485, 0.94, 0.47, 0.03, 0.06, 0.94).block(0.485, 0.94, 0.47, 0.03, 0.06, 0.94);
};
const balconyBars: Builder = (k) => {
  slab(k).use('metal', '#4a4d52').block(0, 0.94, 0.96, 1.02, 0.06, 0.07).block(-0.485, 0.94, 0.47, 0.03, 0.06, 0.94).block(0.485, 0.94, 0.47, 0.03, 0.06, 0.94);
  for (let i = 0; i <= 10; i += 1) k.block((i / 10 - 0.5) * 0.97, 0.05, 0.96, 0.014, 0.9, 0.03);
  for (const x of [-0.485, 0.485]) for (const z of [0.3, 0.62]) k.block(x, 0.05, z, 0.014, 0.9, 0.03);
};
/** Things in pots on a balcony, a step wide. */
const pots: Builder = (k) => {
  for (const [x, size, tone] of [[-0.3, 0.2, '#5f9148'], [0.02, 0.26, '#74a352'], [0.32, 0.18, '#e88fae']] as const) {
    k.use('brick', '#b96f4e').round(x, 0, 0, size * 0.6, size * 0.45, 0.24, 6);
    bush(k, x, 0, size, tone, 0.24);
  }
};
const flowerBox: Builder = (k) => {
  k.use('wood', '#8a5f43').block(0, 0, 0.13, 0.96, 0.2, 0.24);
  k.use('leaves', '#5d8f47').block(0, 0.18, 0.13, 0.94, 0.09, 0.26);
  ['#e4577f', '#f6c453', '#ffffff', '#e4577f', '#f08a5a'].forEach((tone, i) => k.use('leaves', i % 2 ? '#74a352' : '#5d8f47').ball(-0.38 + i * 0.19, 0.27, 0.14, 0.11, 0.1, 0.12, 5).use('skin', tone).ball(-0.36 + i * 0.18, 0.36, 0.17, 0.055, 0.05, 0.055, 5));
};
/** Two steps up to a door, a small roof over it and a lamp beside it; one storey high. */
const porch: Builder = (k) => {
  k.use('stone', '#cfc8bc').block(0, -0.2, 0.2, 1.1, 0.23, 0.4).block(0, -0.2, 0.13, 0.94, 0.27, 0.26);
  k.use('plain', '#ffffff').block(0, 0.865, 0.24, 1.12, 0.05, 0.48).use('metal', '#4a4d52').block(-0.46, 0.76, 0.12, 0.035, 0.11, 0.24).block(0.46, 0.76, 0.12, 0.035, 0.11, 0.24);
  k.use('metal', '#3d4045').block(0.62, 0.56, 0.04, 0.09, 0.03, 0.09).use('lamp', '#ffd48a').block(0.62, 0.46, 0.05, 0.075, 0.1, 0.075);
};
const planter: Builder = (k) => {
  k.use('stone', '#bdb5a8').block(0, -0.1, 0, 0.7, 0.44, 0.7);
  bush(k, 0, 0, 0.44, '#5b8d47', 0.36);
  bush(k, 0.08, 0.05, 0.28, '#79a856', 0.78);
};
export const pole: Builder = (k: Kit) => {
  k.use('wood', '#8d8478').round(0, -0.1, 0, 0.022, 0.034, 1.1, 6).block(0, 0.9, 0, 0.36, 0.024, 0.024).block(0, 0.78, 0, 0.28, 0.024, 0.024);
  for (const x of [-0.15, 0, 0.15]) k.use('plain', '#e8e4dc').block(x, 0.92, 0, 0.022, 0.04, 0.022);
  k.use('metal', '#9aa0a4').round(0.06, 0.58, 0.03, 0.045, 0.045, 0.13, 6);
};

export const HOME_PARTS = {
  tank, solar, units, garden, dish, chimney, hatch, cooler, awning, balcony, balconyGlass, balconyBars, pots, flowerBox, porch, planter,
  signRed: sign('#ff5a48'), signBlue: sign('#58b4ff'), signGold: sign('#ffc65a'),
} satisfies Record<string, Builder>;
export type HomePart = keyof typeof HOME_PARTS;
/** How many of each are kept at most. */
export const PART_ROOM: Record<HomePart, number> = { tank: 900, solar: 900, units: 1100, garden: 600, dish: 500, chimney: 900, hatch: 700, cooler: 2600, awning: 1300, balcony: 1700, balconyGlass: 1200, balconyBars: 1300, pots: 900, flowerBox: 1100, porch: 1100, planter: 700, signRed: 420, signBlue: 320, signGold: 420 };
const SIGNS: HomePart[] = ['signRed', 'signBlue', 'signGold'];
const CLOTH = ['#c8453a', '#2f6f8f', '#d9983a', '#3f7d56', '#a8436a', '#5a6470'];

export const isInside = (outline: Spot[], x: number, z: number) => {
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
export type PutPart = (part: HomePart, x: number, y: number, z: number, turn: number, wide: number, tall: number, deep: number, tone?: string | Color) => void;

const fract = (value: number) => value - Math.floor(value);
const tint = new Color();
const [RENDER, PAPER] = [new Color(0.84, 0.82, 0.78), new Color('#e9e2d6')];
/** What stands out from the walls, on the same bays as the windows in townPaint.ts. `near` is how far it has grown out, from 0 to 1. */
const dress = (house: House, look: TownLook, near: number, put: PutPart, pick: (n: number) => number) => {
  const { outline, use, front } = house;
  // As the walls know it: in 255 steps.
  const own = Math.floor(house.own * 256) / 255;
  const ground = house.y + 0.05;
  const high = (house.top - ground) / STOREY;
  const isShop = use === SHOP || ((use === FLATS || use === OFFICE) && own > 0.55);
  const base = isShop && high > 1.7 ? 1.25 : 0;
  const floors = Math.max(1, Math.floor(high - base + 0.3));
  const storey = (high - base) / floors;
  const walls = outline.map(([ax, az], i) => {
    const [bx, bz] = outline[(i + 1) % outline.length];
    const length = Math.hypot(bx - ax, bz - az) || 1;
    return { ax, az, ux: (bx - ax) / length, uz: (bz - az) / length, long: length / STOREY };
  });
  const longest = Math.max(...walls.map(({ long }) => long));
  const wallTone = look.walls[Math.floor(own * 7.99) % look.walls.length];
  walls.forEach(({ ax, az, ux, uz, long }, w) => {
    const turn = Math.atan2(uz, -ux);
    /** Something at a spot of this wall, in storeys along it and up from its foot. */
    const on = (part: HomePart, along: number, up: number, wide: number, tall: number, deep: number, tone?: string | Color, out = 0) =>
      put(part, ax + (ux * along + uz * out) * STOREY, ground + up * STOREY, az + (uz * along - ux * out) * STOREY, turn, wide * STOREY, tall * STOREY, deep * STOREY * near, tone);
    const chance = (floor: number, bay: number, n: number) => pick(1000 + w * 613 + floor * 41 + bay * 7 + n * 0.37);
    const isBack = front ? uz * front[0] - ux * front[1] < 0.2 : false;
    if (isShop && long > 0.7) {
      const count = Math.max(1, Math.floor(long / (1.9 + 0.7 * fract(own * 2.3)) + 0.5));
      const sill = (base || high - 0.1) - 0.36;
      for (let bay = 0; bay < count; bay += 1) {
        const [wide, mid] = [long / count, ((bay + 0.5) * long) / count];
        if (!isBack && chance(0, bay, 1) < 0.5) on('awning', mid, sill - 0.16, wide * 0.92, 0.55, 0.95, CLOTH[Math.floor(chance(0, bay, 2) * CLOTH.length)]);
        if (!isBack && chance(0, bay, 3) < 0.3) on('planter', mid + wide * 0.4, 0, 0.3, 0.42, 0.3 / Math.max(0.2, near), undefined, 0.26);
      }
    }
    if (use === OFFICE || use === HALL) return;
    const isFlats = use === FLATS;
    const count = Math.floor(long / (isFlats ? 1.45 + 0.4 * fract(own * 3.7) : 1.15 + 0.35 * fract(own * 5.1)) + 0.5);
    if (count < 1) return;
    const cell = long / count;
    const doorAt = !base && count > 1 ? Math.floor(count * fract(own * 7.7)) : -1;
    if (doorAt >= 0) on('porch', (doorAt + 0.5) * cell, 0, isFlats ? 0.95 : 0.6, storey, 0.9, isFlats ? PAPER : look.roofs[Math.floor(fract(own * 3.9) * 5.99) % look.roofs.length]);
    const kind = fract(own * 11.3);
    const style = fract(own * 17.1);
    const hasBalconies = isFlats && kind < 0.5 && long > longest * 0.5 && fract(own * 19.3) < 0.8;
    const isCooled = look.roofTop.includes('units');
    for (let floor = 0; floor < floors; floor += 1) {
      const foot = base + floor * storey;
      if (ground + (foot + storey * 0.9) * STOREY > house.low) break;
      const isGround = !base && !floor;
      for (let bay = 0; bay < count; bay += 1) {
        const mid = (bay + 0.5) * cell;
        if (isGround && bay === doorAt) continue;
        if (isFlats && kind < 0.5) {
          if (isGround || !hasBalconies) continue;
          tint.set(wallTone).lerp(RENDER, 0.5);
          if (style < 0.24) tint.set(look.roofs[Math.floor(fract(own * 3.9) * 5.99) % look.roofs.length]).multiplyScalar(0.9);
          on(style < 0.42 ? 'balcony' : style < 0.7 ? 'balconyGlass' : 'balconyBars', mid, foot, cell - 0.05, 0.36, 0.42, tint);
          if (chance(floor, bay, 4) < 0.2) on('pots', mid + (chance(floor, bay, 5) - 0.5) * cell * 0.3, foot + 0.02, 0.62, 0.62, 0.62, undefined, 0.24 * near);
        } else if (isCooled && !isGround && chance(floor, bay, 6) < (isFlats ? 0.42 : 0.2)) on('cooler', mid + (isFlats ? -0.1 : 0), foot + 0.03 * storey, 0.34, 0.32, 0.5);
        else if (!isFlats && !isGround && chance(floor, bay, 7) < (look.shutters ? 0.3 : 0.12)) on('flowerBox', mid, foot + 0.3 * storey - 0.02, Math.min(0.56, cell * 0.6), 0.42, 0.62);
      }
    }
  });
};

/** Everything on one house. */
export const furnish = (house: House, look: TownLook, grown: number, near: number, put: PutPart) => {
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
  if (near > 0) dress(house, look, near, put, pick);
  if (!front || !look.signs || use !== SHOP || pick(7) > 0.8) return;
  const floors = Math.max(1, Math.floor((top - y) / STOREY));
  if (floors < 2) return;
  /** How far its front lies from its middle, and how wide that is. */
  let [ahead, half] = [0, 0];
  for (const [px, pz] of outline) {
    ahead = Math.max(ahead, (px - x) * front[0] + (pz - z) * front[1]);
    half = Math.max(half, Math.abs((px - x) * front[1] - (pz - z) * front[0]));
  }
  const across = (pick(8) < 0.5 ? -1 : 1) * half * 0.84;
  const tall = Math.min(floors - 0.7, 1 + pick(9) * 2.4) * STOREY;
  put(SIGNS[Math.floor(pick(10) * SIGNS.length)], x + front[0] * ahead + front[1] * across, y + STOREY * 1.5, z + front[1] * ahead - front[0] * across, Math.atan2(front[0], front[1]), 0.05, tall, 0.05 * grown);
};
