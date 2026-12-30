import { around, corners, ring, soft, vec, type Builder, type Kit, type P2 } from '../kit';
import { TONE, house, people, person, streetLamp, tree } from './parts';
import { REGIONS, type Region } from './regions';

/** Small things there are many of: trees, cars, trains, boats, and the houses and towers of the lists. */

/* ---------- Trees, one step tall ---------- */

const trunk = (k: Kit, h: number, tone = '#7d6048') => k.use('thatch', tone).round(0, -0.05, 0, 0.026, 0.045, h, 5);
const leafy = (tone: string, seed = 0): Builder => (k) => {
  trunk(k, 0.5);
  k.use('leaves', tone).lump(0, 0.68, 0, 0.3, 0.3, 0.29, 0.2, seed, 1).lump(0.17, 0.52, 0.08, 0.19, 0.17, 0.19, 0.12, seed + 2, 0).lump(-0.16, 0.55, -0.07, 0.19, 0.17, 0.18, 0.12, seed + 4, 0);
};
/** The same with fewer faces, for the many that are small. */
const leafyFew = (tone: string, seed = 0): Builder => (k) => {
  k.use('thatch', '#7d6048').round(0, -0.05, 0, 0.03, 0.05, 0.5, 3).use('leaves', tone).lump(0, 0.62, 0, 0.32, 0.34, 0.31, 0.16, seed, 0).lump(0.13, 0.46, 0.08, 0.22, 0.19, 0.22, 0.12, seed + 2, 0);
};
const firFew = (tone: string): Builder => (k) => {
  k.use('thatch', '#7d6048').round(0, -0.05, 0, 0.03, 0.05, 0.25, 3).use('leaves', tone);
  for (const [y, r, h] of [[0.12, 0.27, 0.56], [0.46, 0.18, 0.56]]) k.lathe(0, 0, [[r, y], [0, y + h]], 6);
};
const fir = (tone: string): Builder => (k) => {
  trunk(k, 0.25);
  k.use('leaves', tone);
  for (const [y, r, h] of [[0.14, 0.27, 0.4], [0.36, 0.21, 0.36], [0.58, 0.14, 0.42]]) k.lathe(0, 0, [[0.02, y + 0.03], [r, y], [r * 0.45, y + h * 0.5], [0, y + h]], 7);
};
const cypress: Builder = (k) => k.use('leaves', '#48694a').lathe(0, 0, [[0.03, 0], [0.1, 0.12], [0.12, 0.35], [0.08, 0.72], [0, 1.05]], 7);
const palm: Builder = (k) => {
  const top = vec(0.08, 0.74, 0.03);
  k.use('thatch', '#a08a6a').tube([vec(0, -0.05, 0), vec(0.02, 0.36, 0), top], (t) => 0.036 - t * 0.014, 5).use('leaves', '#6d9a4c');
  around(8, (x, z, _, i) => {
    const far = 0.36 + (i % 3) * 0.05;
    const [a, b] = [vec(top.x + x * far * 0.55, top.y + 0.1, top.z + z * far * 0.55), vec(top.x + x * far, top.y - 0.12 - (i % 2) * 0.05, top.z + z * far)];
    const wide = 0.055;
    const leaf: [number, number, number][][] = [
      [[top.x, top.y, top.z], [a.x - z * wide, a.y, a.z + x * wide], [a.x + z * wide, a.y, a.z - x * wide]],
      [[a.x - z * wide, a.y, a.z + x * wide], [b.x, b.y, b.z], [a.x + z * wide, a.y, a.z - x * wide]],
    ];
    for (const face of leaf) k.face(face).face([...face].reverse());
  });
};
const thorn: Builder = (k) => {
  trunk(k, 0.6);
  k.use('leaves', '#8a9f52').lump(0, 0.66, 0, 0.42, 0.1, 0.4, 0.14, 1, 1).lump(0.2, 0.55, 0.1, 0.24, 0.07, 0.22, 0.12, 3, 0);
};
const BLOSSOM = leafy('#f0aebf', 5);

/** The trees that grow there, and how large a share each has. */
const WOODS: Record<Region, [Builder, number][]> = {
  japan: [[leafy('#6f9c55'), 0.42], [BLOSSOM, 0.33], [fir('#4d7252'), 0.25]],
  china: [[leafy('#6f9c55'), 0.55], [leafy('#8aa757', 7), 0.33], [BLOSSOM, 0.12]],
  korea: [[leafy('#7ba055'), 0.5], [fir('#4d7252'), 0.3], [BLOSSOM, 0.2]],
  tropics: [[palm, 0.45], [leafy('#5d9449'), 0.55]],
  india: [[leafy('#5d8a4d'), 0.7], [palm, 0.3]],
  desert: [[palm, 0.8], [leafy('#8a9f5c'), 0.2]],
  africa: [[thorn, 0.6], [palm, 0.15], [leafy('#7f9650'), 0.25]],
  south: [[cypress, 0.35], [leafy('#8aa35a'), 0.65]],
  north: [[leafy('#7ba055'), 0.6], [leafy('#93a94f', 7), 0.25], [fir('#4d7252'), 0.15]],
  snow: [[fir('#4a6f55'), 0.75], [leafy('#93a94f'), 0.25]],
  america: [[leafy('#7ba055'), 0.7], [leafy('#c08a4a', 7), 0.15], [fir('#4d7252'), 0.15]],
  latin: [[palm, 0.4], [leafy('#6a9a4c'), 0.6]],
  pacific: [[leafy('#7f9f62'), 0.6], [palm, 0.25], [fir('#54785a'), 0.15]],
};
export const woodsOf = (region: Region) => WOODS[region];
/** What stands along the streets and in the yards. */
const YARDS: Partial<Record<Region, [Builder, number][]>> & { other: [Builder, number][] } = {
  other: [[leafyFew('#74994f'), 0.55], [leafyFew('#8aa352', 7), 0.33], [firFew('#4f7452'), 0.12]],
  japan: [[leafyFew('#6b9450'), 0.5], [leafyFew('#eeb0c0', 5), 0.14], [firFew('#4b6f50'), 0.36]],
  china: [[leafyFew('#6a9450'), 0.6], [leafyFew('#87a354', 7), 0.34], [leafyFew('#eeb0c0', 5), 0.06]],
  korea: [[leafyFew('#74994f'), 0.55], [firFew('#4b6f50'), 0.35], [leafyFew('#eeb0c0', 5), 0.1]],
  tropics: [[palm, 0.35], [leafyFew('#588f46'), 0.65]],
  india: [[leafyFew('#58854a'), 0.75], [palm, 0.25]],
  desert: [[palm, 0.85], [leafyFew('#8a9f5c'), 0.15]],
  africa: [[thorn, 0.5], [leafyFew('#7a924e'), 0.5]],
  south: [[cypress, 0.4], [leafyFew('#849d57'), 0.6]],
  snow: [[firFew('#4a6f55'), 0.65], [leafyFew('#8ea34d'), 0.35]],
  latin: [[palm, 0.35], [leafyFew('#66954a'), 0.65]],
};
export const yardTreesOf = (region: Region) => YARDS[region] ?? YARDS.other;

/* ---------- Traffic: each points along x and is about one step long ---------- */

const wheels = (k: Kit, at: number[], z: number, r: number) => {
  k.use('plain', '#2a272c');
  for (const x of at) for (const side of [-1, 1]) k.lean(x, r, side * z, [Math.PI / 2, 0, 0], 1, (w) => w.round(0, -0.03, 0, r, r, 0.06, 8));
};
const outline = (length: number, width: number, r: number, x = 0): P2[] => soft(length, width, r, 2).map(([a, b]) => [a + x, b]);
export const car: Builder = (k) => {
  k.use('plain', '#ffffff').stack([[outline(0.98, 0.42, 0.09), 0.08], [outline(1, 0.44, 0.1), 0.15], [outline(0.97, 0.42, 0.1), 0.27]]);
  k.use('metal', '#2b3a46').stack([[outline(0.6, 0.38, 0.06, -0.05), 0.27], [outline(0.4, 0.32, 0.06, -0.06), 0.41]]).use('plain', '#ffffff').lid(outline(0.4, 0.32, 0.06, -0.06), 0.415);
  wheels(k, [-0.3, 0.3], 0.2, 0.085);
  k.use('lamp', '#fff2cf').block(0.49, 0.17, 0.14, 0.02, 0.05, 0.08).block(0.49, 0.17, -0.14, 0.02, 0.05, 0.08).use('lamp', '#ff4a3a').block(-0.49, 0.18, 0.15, 0.02, 0.04, 0.07).block(-0.49, 0.18, -0.15, 0.02, 0.04, 0.07);
};
export const bus: Builder = (k) => {
  k.use('plain', '#ffffff').stack([[outline(1, 0.27, 0.04), 0.05], [outline(1, 0.27, 0.04), 0.16]]).use('metal', '#2b3a46').stack([[outline(0.985, 0.262, 0.04), 0.16], [outline(0.98, 0.258, 0.04), 0.28]]).use('plain', '#ffffff').stack([[outline(0.99, 0.265, 0.04), 0.28], [outline(0.96, 0.24, 0.04), 0.33]]);
  wheels(k, [-0.32, 0.32], 0.12, 0.05);
  k.use('lamp', '#fff2cf').block(0.495, 0.08, 0.08, 0.012, 0.03, 0.04).block(0.495, 0.08, -0.08, 0.012, 0.03, 0.04);
};
export const carriage: Builder = (k) => {
  k.use('metal', '#e9e6e4').stack([[outline(0.98, 0.28, 0.05), 0.03], [outline(0.98, 0.3, 0.06), 0.1], [outline(0.98, 0.3, 0.06), 0.3], [outline(0.95, 0.22, 0.06), 0.36]]).use('skin', '#dc4a7c').block(0, 0.105, 0, 0.985, 0.045, 0.306).use('lamp', '#ffe3ae').block(0, 0.185, 0, 0.9, 0.075, 0.304).use('metal', '#dcd8d6');
  for (let i = 0; i < 7; i += 1) k.block(-0.39 + i * 0.13, 0.18, 0, 0.028, 0.085, 0.31);
};
export const ferry: Builder = (k) => {
  const hull = (l: number, w: number): P2[] => [[l * 0.62, 0], [l * 0.36, w / 2], [-l * 0.42, w / 2], [-l * 0.5, w * 0.3], [-l * 0.5, -w * 0.3], [-l * 0.42, -w / 2], [l * 0.36, -w / 2]];
  k.use('skin', '#dc4a7c').stack([[hull(0.62, 0.18), -0.05], [hull(0.7, 0.23), 0.04]]).use('skin', '#f7f3ec').stack([[hull(0.7, 0.23), 0.04], [hull(0.76, 0.26), 0.1]]);
  k.use('windows', '#f7f3ec').block(-0.06, 0.1, 0, 0.44, 0.1, 0.18).use('wood', '#c9a57a').block(-0.06, 0.2, 0, 0.5, 0.014, 0.21).use('windows', '#f7f3ec').block(-0.02, 0.214, 0, 0.24, 0.075, 0.13).use('skin', '#e9e2d8').block(-0.02, 0.289, 0, 0.29, 0.014, 0.16).use('metal', '#4a4a52').round(-0.16, 0.21, 0, 0.022, 0.026, 0.11, 8);
  k.use('lamp', '#ffd890');
  for (let i = 0; i < 6; i += 1) for (const side of [-1, 1]) k.block(-0.27 + i * 0.085, 0.202, side * 0.108, 0.014, 0.014, 0.008);
};
export const cabin: Builder = (k) => {
  k.use('metal', '#6a7076').round(0, -0.17, 0, 0.008, 0.008, 0.19, 5).block(0, -0.01, 0, 0.08, 0.02, 0.02).use('skin', '#dc4a7c').stack([[soft(0.2, 0.13, 0.04, 2), -0.35], [soft(0.24, 0.16, 0.05, 2), -0.3]]).use('glass', '#5f8296').stack([[soft(0.24, 0.16, 0.05, 2), -0.3], [soft(0.22, 0.145, 0.05, 2), -0.2]]).use('skin', '#f4efe8').stack([[soft(0.235, 0.155, 0.05, 2), -0.2], [soft(0.16, 0.1, 0.04, 2), -0.165]]);
};

/* ---------- Checklist: a house for every thing that is done ---------- */

export const HOUSE_KINDS = 9;
/** A house on its own small plot, about a step and a half wide. */
export const plotHouse = (region: Region, kind: number): Builder => (k) => {
  const { houses, cloth, tree: local } = REGIONS[region];
  const look = houses[kind % houses.length];
  k.use('ground', '#cfc3b2').block(0.05, 0, 0.62, 0.24, 0.02, 0.34);
  if (kind === 6) {
    k.use('windows', look.wall).stack([[soft(1, 0.86, 0.08, 2), 0], [soft(1, 0.86, 0.08, 2), 1.75]]).use('stone', '#d8cfc4').stack([[soft(1.06, 0.92, 0.1, 2), 1.75], [soft(1.06, 0.92, 0.1, 2), 1.81]]).use('windows', look.wall).stack([[soft(0.66, 0.56, 0.06, 2), 1.81], [soft(0.66, 0.56, 0.06, 2), 2.14]]).use('stone', '#d8cfc4').stack([[soft(0.72, 0.62, 0.06, 2), 2.14], [soft(0.72, 0.62, 0.06, 2), 2.19]]);
    k.use('wood', '#8a5a42').round(0.2, 2.19, 0, 0.1, 0.1, 0.2, 10).use('metal', '#6a7076').round(0.2, 2.39, 0, 0.01, 0.11, 0.09, 10);
    for (const x of [-0.42, 0.42]) tree(k, x * 1.25, 0.62, 0.5, '#7ba055');
  } else if (kind === 7) {
    k.use('leaves', '#7f9560').stack([[soft(1.5, 1.5, 0.3, 2), 0], [soft(1.5, 1.5, 0.3, 2), 0.03]]).use('ground', '#d6cab4').stack([[ring(20, 0.36, 0), 0.03], [ring(20, 0.36, 0), 0.04]]);
    k.use('stone', '#d8d0c4').lathe(0, 0, [[0.27, 0.03], [0.27, 0.11], [0.23, 0.11], [0.23, 0.07], [0, 0.07]], 20).lathe(0, 0, [[0.05, 0.06], [0.03, 0.2], [0.12, 0.25], [0.12, 0.27], [0, 0.27]], 14).use('water', '#7fbcc4').lathe(0, 0, [[0.23, 0.085], [0, 0.09]], 20);
    around(6, (x, z, _, i) => local(k, x * 0.58, z * 0.58, 0.62 + (i % 3) * 0.1, 0.03), 0.4);
    for (const [x, z] of [[0.36, 0.36], [-0.4, 0.3], [0.1, -0.42]]) person(k, x, z, cloth[0], 0.04, 0.12);
  } else {
    const floors = 1 + (kind % 3);
    house(k, -0.06, -0.08, 0.98, 0.72, floors, { ...look, shop: kind % 2 ? cloth[kind % cloth.length] : false }, 0, 0, 0.32);
    if (kind === 4) house(k, 0.48, 0.1, 0.42, 0.5, 1, houses[(kind + 1) % houses.length], 0, 0, 0.3);
    local(k, 0.56, 0.5, 0.56);
    if (kind % 2 === 0) local(k, -0.62, 0.42, 0.44);
    k.use('leaves', '#7ba055');
    for (let i = 0; i < 5; i += 1) k.lump(-0.52 + i * 0.13, 0.05, 0.44, 0.07, 0.07, 0.06, 0.2, i, 0);
    if (kind === 1 || kind === 5) people(k, 3, 0.1, 0.62, 0.7, 0.12, 0);
  }
};

/* ---------- Budget: a tower for each part, the same all the way up ---------- */

const FACES = [
  { stuff: 'glass', wall: '#4f7f9a', trim: '#f0ebe4' }, { stuff: 'windows', wall: '#d99a7c', trim: '#f6e9da' }, { stuff: 'windows', wall: '#e2c07a', trim: '#fbf2dc' },
  { stuff: 'glass', wall: '#5f9a8c', trim: '#eef0e6' }, { stuff: 'windows', wall: '#c56a7c', trim: '#fbe6e6' }, { stuff: 'glass', wall: '#8a7fae', trim: '#f0eaf4' },
] as const;
export const TOWER_TOP = 9.7;
export const budgetTower = (kind: number): Builder => (k) => {
  const { stuff, wall, trim } = FACES[kind % FACES.length];
  const body = kind % 2 ? soft(2.06, 2.06, 0.12, 2) : soft(2.06, 2.06, 0.5, 5);
  const ledge = body.map(([x, z]): P2 => [x * 1.045, z * 1.045]);
  k.use(stuff, wall).stack([[body, 0], [body, TOWER_TOP]]).use('skin', trim);
  for (let y = 0.62; y < TOWER_TOP; y += 0.66) k.stack([[ledge, y], [ledge, y + 0.055]]);
  if (kind % 3 !== 2) for (const [x, z] of body) if (kind % 2 === 0 || Math.abs(x) + Math.abs(z) > 1.95) k.block(x * 1.02, 0, z * 1.02, 0.05, TOWER_TOP, 0.05);
};
/** What stands on its roof, wherever that is just now. */
export const towerRoof = (kind: number): Builder => (k) => {
  const { wall, trim } = FACES[kind % FACES.length];
  const body = kind % 2 ? soft(2.2, 2.2, 0.14, 2) : soft(2.2, 2.2, 0.54, 5);
  k.use('skin', trim).stack([[body, -0.03], [body, 0.05]]).use('stone', '#cfc6ba').lid(body.map(([x, z]): P2 => [x * 0.93, z * 0.93]), 0.055);
  k.use('skin', trim);
  body.forEach(([x, z], i) => { const [bx, bz] = body[(i + 1) % body.length]; if (Math.hypot(bx - x, bz - z) > 0.02) k.beam(vec(x * 0.965, 0.09, z * 0.965), vec(bx * 0.965, 0.09, bz * 0.965), 0.05, 0.08); });
  if (kind % 3 === 0) {
    k.use('leaves', '#7f9560').stack([[soft(1.5, 1.4, 0.3, 3), 0.05], [soft(1.5, 1.4, 0.3, 3), 0.085]], 0, -0.1);
    for (const [x, z, h] of [[-0.5, -0.5, 0.52], [0.45, -0.45, 0.46], [-0.52, 0.32, 0.4]]) tree(k, x, z, h, '#7ba055', 0.08);
    k.use('water', '#6fb8c4').lid(soft(0.7, 0.4, 0.1, 3), 0.095, 0.3, 0.3).use('wood', '#b98a5a').block(0.3, 0.05, 0.68, 0.9, 0.05, 0.22);
  } else if (kind % 3 === 1) {
    k.use('metal', '#8a9298').block(-0.35, 0.05, -0.35, 0.6, 0.24, 0.45).block(0.4, 0.05, -0.45, 0.4, 0.17, 0.35).use('plain', '#4a4f55').round(-0.5, 0.29, -0.35, 0.09, 0.09, 0.02, 12).round(-0.2, 0.29, -0.35, 0.09, 0.09, 0.02, 12);
    k.use('wood', '#8a5a42').round(0.42, 0.16, 0.36, 0.2, 0.2, 0.34, 14).use('metal', wall).round(0.42, 0.5, 0.36, 0.015, 0.22, 0.15, 14);
  } else {
    k.use('stone', '#8f8a90').stack([[ring(28, 0.7, 0), 0.05], [ring(28, 0.7, 0), 0.08]]).use('skin', '#ffffff').stack([[ring(28, 0.6, 0), 0.08], [ring(28, 0.6, 0), 0.084]]).use('stone', '#8f8a90').lid(ring(28, 0.52, 0), 0.087).use('skin', '#ffffff').block(-0.14, 0.085, 0, 0.07, 0.006, 0.44).block(0.14, 0.085, 0, 0.07, 0.006, 0.44).block(0, 0.085, 0, 0.24, 0.006, 0.07);
    k.use('lamp', '#ff6a5a');
    around(8, (x, z) => k.block(x * 0.66, 0.08, z * 0.66, 0.035, 0.03, 0.035));
  }
};
/** The square the budget's towers stand on. */
export const budgetGround = (w: number, d: number): Builder => (k) => {
  k.use('ground', '#d8ccbe').stack([[soft(w, d, 0.5, 5), 0], [soft(w, d, 0.5, 5), 0.06]]).use('ground', '#a59ca2').block(0, 0.05, 0, w * 0.99, 0.02, 1);
  for (let i = 0; i < 14; i += 1) k.use('skin', '#fbf7f0').block(-w / 2 + 0.9 + (i * (w - 1.8)) / 13, 0.07, 0, 0.5, 0.004, 0.05);
  for (const x of [-2.8, 2.8]) k.use('ground', '#a59ca2').block(x, 0.045, 0, 0.72, 0.02, d * 0.97);
  for (let i = 0; i < 6; i += 1) {
    const [x, z] = [(i % 3 - 1) * 5.6, (i < 3 ? -1 : 1) * 2.9];
    k.use('leaves', '#849a64').stack([[soft(4.5, 4.4, 0.4, 3), 0.05], [soft(4.5, 4.4, 0.4, 3), 0.09]], x, z).use('stone', '#d0c6b9').stack([[soft(3, 3, 0.3, 3), 0.05], [soft(3, 3, 0.3, 3), 0.11]], x, z);
    corners(1.85, 1.82, (cx, cz, corner) => tree(k, x + cx, z + cz, 0.72 + ((i + corner) % 3) * 0.12, ['#6f9c55', '#7ba055', TONE.blossom][(i + corner) % 3], 0.08));
    corners(1.9, 0.5, (cx, cz) => streetLamp(k, x + cx, z + cz, 0.5, 0.08));
    people(k, 5, x, z + (i < 3 ? 1.75 : -1.75), 2.6, 0.2, 0.1);
  }
  for (let i = 0; i < 6; i += 1) k.at(-7 + i * 2.7, 0.07, i % 2 ? 0.24 : -0.24, i % 2 ? 0 : Math.PI, 0.62, (c) => (i === 2 ? bus : car)(c));
};
/** The lawn and lanes the checklist's houses stand on. */
export const townGround = (across: number, rows: number, step: number, region: Region): Builder => (k) => {
  const [w, d] = [across * step + 1.5, rows * step + 1.5];
  k.use('leaves', '#849a64').stack([[soft(w, d, 0.5, 5), 0], [soft(w, d, 0.5, 5), 0.06]]).use('ground', '#cdbfae');
  for (let row = 0; row <= rows; row += 1) k.block(0, 0.045, (row - rows / 2) * step, w - 0.7, 0.022, 0.34);
  for (let column = 0; column <= across; column += 1) k.block((column - across / 2) * step, 0.043, 0, 0.3, 0.022, d - 0.7);
  for (let i = 0; i < across * 2; i += 1) {
    const side = i % 2 ? 1 : -1;
    REGIONS[region].tree(k, (Math.floor(i / 2) - (across - 1) / 2) * step + 0.3, side * (d / 2 - 0.3), 0.62 + (i % 3) * 0.12, 0.05);
  }
  for (let row = 0; row <= rows; row += 2) people(k, across, 0, (row - rows / 2) * step, w - 1.4, 0.16, 0.07);
};
