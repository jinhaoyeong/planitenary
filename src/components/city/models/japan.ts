import { around, corners, mix, rect, ring, vec, type Builder, type Kit, type P2, type P3 } from '../kit';
import { deer, fox, lionHead, sittingBuddha } from './figures';
import { FRUIT, LOOKS, TONE, arch, bambooStalk, box, bush, cloudPine, dormer, hall, hill, lantern, lanternString, pagoda, people, plot, pond, railing, riseOf, rockAt, sign, slopeOff, stairs, stall, stoneLantern, torii, tree } from './parts';

/** Japan: castles, shrines, temples and the lights of Osaka. */

/** A castle's stone base, which flares out towards the ground. */
export const stoneBase = (k: Kit, w: number, d: number, h: number, flare = 0.6, x = 0, z = 0, tone = '#a9a094') =>
  k.use('stone', tone).stack(Array.from({ length: 7 }, (_, i): [P2[], number] => { const t = i / 6; const grow = flare * (1 - t) ** 1.9; return [rect(w + grow, d + grow), mix(-0.14, h, t)]; }), x, z);

interface KeepOptions { floors: [w: number, d: number, h: number][]; stone: number; tile: string; ridge: string; wall: string; gold?: boolean; darkTop?: boolean }
/** The keep of a Japanese castle: white storeys, a roof at each, gables breaking out of them. */
export const keep = (k: Kit, x: number, z: number, { floors, stone, tile, ridge, wall, gold = false, darkTop = false }: KeepOptions) => k.at(x, 0, z, 0, 1, (a) => {
  stoneBase(a, floors[0][0] + 0.06, floors[0][1] + 0.06, stone);
  const look = { tile, ridge, under: '#ece4d4', gable: wall, horns: gold ? '#efbd4c' : ridge };
  let y = stone;
  floors.forEach(([w, d, h], i) => {
    const isTop = i === floors.length - 1;
    const isDark = isTop && darkTop;
    a.use('plain', isDark ? '#38302c' : wall).block(0, y, 0, w, h, d);
    a.use('wood', '#4b3b32').block(0, y, 0, w + 0.014, h * 0.2, d + 0.014).use('plain', isDark ? TONE.gold : '#ded4c2').block(0, y + h * 0.84, 0, w + 0.012, h * 0.05, d + 0.012);
    for (const [length, half, turn] of [[w, d / 2, 0], [d, w / 2, Math.PI / 2], [w, d / 2, Math.PI], [d, w / 2, -Math.PI / 2]] as const) {
      a.at(Math.sin(turn) * half, y, Math.cos(turn) * half, turn, 1, (b) => {
        const count = Math.max(2, Math.round(length / 0.24));
        for (let j = 0; j < count; j += 1) {
          const px = ((j + 0.5) / count - 0.5) * length * 0.94;
          b.use('plain', '#2a2526').block(px, h * 0.32, 0, 0.1, h * 0.4, 0.014).use('plain', isDark ? TONE.gold : '#f7f2e6').block(px, h * 0.29, 0.004, 0.125, h * 0.045, 0.03);
          for (let bar = -1; bar <= 1; bar += 1) b.block(px + bar * 0.027, h * 0.32, 0.006, 0.01, h * 0.4, 0.014);
        }
      });
    }
    if (isTop) {
      a.use('wood', gold ? '#8e2f26' : '#5b4433');
      const line = rect(w + 0.13, d + 0.13);
      railing(a, [...line, line[0]], y, 0.09, 0.1);
      a.block(0, y - 0.02, 0, w + 0.16, 0.025, d + 0.16);
    }
    y += h;
    const out = 0.17;
    const next = floors[i + 1];
    if (!next) {
      a.swept(0, y, 0, w + out * 2, 0.46, d + out * 2, { tile, ridgeTone: ridge, under: look.under, gable: wall, horns: look.horns, sweep: 0.12, sag: 0.72 });
      if (gold) for (const side of [-1, 1]) a.use('metal', '#efbd4c').lean(side * (w * 0.5 - 0.05), y + 0.46, 0, [0, 0, side * -0.25], 1, (b) => b.lathe(0, 0, [[0.03, 0], [0.05, 0.05], [0.035, 0.12], [0.012, 0.19], [0.03, 0.24], [0, 0.26]], 8));
      return;
    }
    const rise = 0.36;
    a.swept(0, y, 0, w + out * 2, rise, d + out * 2, { tile, ridgeTone: ridge, under: look.under, gable: wall, horns: false, ends: 'hip', sweep: 0.1, sag: 0.7 });
    if (i % 2 === 0) for (const turn of [0, Math.PI]) dormer(a, 0, y + 0.035, Math.cos(turn) * (d / 2 - 0.13), w * 0.46, 0.36, 0.52, turn, look);
    else {
      for (const turn of [Math.PI / 2, -Math.PI / 2]) dormer(a, Math.sin(turn) * (w / 2 - 0.13), y + 0.035, 0, d * 0.5, 0.36, 0.52, turn, look);
      if (w > 1.2) for (const side of [-1, 1]) dormer(a, side * w * 0.24, y + 0.035, d / 2 - 0.1, w * 0.26, 0.24, 0.42, 0, look);
    }
    y += rise * riseOf(1 - next[1] / (d + out * 2), 0.7) - 0.03;
  });
});

export const osakaCastle: Builder = (k) => {
  plot(k, ring(28, 2.15, 0), '#b9bf93', 0.03);
  k.use('water', '#6a9d9a').lid(ring(28, 2.05, 0), 0.035);
  stoneBase(k, 3, 2.75, 0.3, 0.24);
  k.use('ground', '#d8cbb3').lid(rect(2.96, 2.7), 0.302);
  keep(k, 0, -0.12, { floors: [[1.72, 1.46, 0.36], [1.46, 1.23, 0.3], [1.2, 1, 0.29], [0.97, 0.8, 0.26], [0.78, 0.64, 0.33]], stone: 0.86, tile: '#6fa595', ridge: '#8dbdaa', wall: '#f4efe4', gold: true, darkTop: true });
  stairs(k, 0, 0.92, 0.42, 0.52, 0.5, 0.3, '#beb5a7');
  // The way in over the moat.
  k.use('stone', '#b4ab9d').block(0, -0.05, 1.7, 0.36, 0.34, 0.75);
  hall(k, 0, 1.24, 0.62, 0.3, { look: 'jp', base: 0, y: 0.3, h: 0.24, eave: 0.12, roof: 0.2, ends: 'half', steps: false });
  for (const [x, z] of [[-1.25, 0.95], [1.28, 0.9], [-1.3, -1], [1.25, -1.05]]) cloudPine(k, x, z, 0.62, 0.3, x > 0 ? -1 : 1);
  tree(k, -0.75, 1.12, 0.46, TONE.blossom, 0.3);
  tree(k, 0.8, 1.12, 0.42, TONE.blossom, 0.3);
  people(k, 7, 0, 1.05, 1.5, 0.3, 0.3);
};
export const himeji: Builder = (k) => {
  stoneBase(k, 3.1, 2.7, 0.34, 0.3);
  k.use('ground', '#cfc4aa').lid(rect(3.06, 2.66), 0.342);
  keep(k, 0.2, -0.1, { floors: [[1.6, 1.3, 0.38], [1.38, 1.1, 0.32], [1.14, 0.9, 0.31], [0.9, 0.7, 0.29], [0.72, 0.56, 0.32]], stone: 0.78, tile: '#69727b', ridge: '#dfe1de', wall: '#faf7f0' });
  keep(k, -1.12, 0.35, { floors: [[0.62, 0.62, 0.3], [0.46, 0.46, 0.26]], stone: 0.52, tile: '#69727b', ridge: '#dfe1de', wall: '#faf7f0' });
  k.use('plain', '#faf7f0').block(-0.66, 0.34, 0.5, 0.6, 0.38, 0.12).use('tile', '#69727b').gable(-0.66, 0.72, 0.5, 0.62, 0.1, 0.24);
  for (const [x, z] of [[1.28, 0.95], [0.75, 1.1], [-1.3, -0.95]]) tree(k, x, z, 0.52, TONE.blossom, 0.34);
  cloudPine(k, 1.3, -0.9, 0.6, 0.34);
};

/** A low palace of a shogun, with its gilded gate. */
export const nijo: Builder = (k) => {
  plot(k, rect(3.7, 3.1), '#d9ccb2', 0.04);
  for (const [x, z, w, d] of [[-0.75, -0.6, 1.3, 0.95], [0.1, -0.15, 1.05, 0.85], [0.85, 0.35, 0.95, 0.75]] as const) hall(k, x, z, w, d, { look: { ...LOOKS.jp, horns: TONE.gold, gable: '#f3e7cc' }, h: 0.34, base: 0.1, roof: 0.5, eave: 0.2, steps: false, y: 0.03 });
  // The gate with its curling gable.
  k.at(-0.35, 0.04, 1.12, 0, 1, (g) => {
    hall(g, 0, 0, 0.78, 0.34, { look: { ...LOOKS.gold, tile: '#6b5a49' }, h: 0.42, base: 0.04, walls: 'open', roof: 0.34, eave: 0.18, steps: false });
    g.use('thatch', '#6b5a49').sheet(14, 1, (s, t) => { const a = s * 2 - 1; return [a * 0.32, 0.6 + 0.12 * Math.cos(a * 2.6), 0.24 + t * 0.12]; }, undefined, true);
    g.use('metal', TONE.gold).slab(Array.from({ length: 15 }, (_, i): P2 => { const a = (i / 14) * 2 - 1; return [a * 0.32, 0.585 + 0.12 * Math.cos(a * 2.6)]; }).concat([[0.2, 0.52], [-0.2, 0.52]]), 0.02);
  });
  for (const [x, w] of [[-1.28, 1.02], [0.95, 1.7]]) k.use('plain', '#f4eee1').block(x, 0.04, 1.12, w, 0.24, 0.07).use('tile', '#5a626a').gable(x, 0.28, 1.12, w + 0.02, 0.07, 0.17);
  pond(k, 1.1, -0.85, 1, 0.8);
  rockAt(k, 1.1, -0.8, 0.13, 0.06);
  rockAt(k, 1.4, -1.02, 0.1, 0.06);
  for (const [x, z] of [[-1.55, 0.6], [1.6, -0.25], [0.55, -1.25], [-1.5, -1.25]]) cloudPine(k, x, z, 0.66, 0.03, x > 0 ? -1 : 1);
  people(k, 5, -0.3, 0.75, 1, 0.3, 0.04);
};

export const kinkakuji: Builder = (k) => {
  hill(k, 0, -1.25, 3.6, 1.7, (x, z) => 0.62 * slopeOff(x, z, 3.6, 1.7) - 0.1, '#7f9f5c');
  pond(k, 0, 0.45, 3.7, 2.5, 0.02, 0.07);
  for (let i = 0; i < 11; i += 1) tree(k, (i - 5) * 0.32, -1.28 + (i % 3) * 0.16, 0.62 + (i % 4) * 0.09, i % 4 === 1 ? '#c8693e' : i % 3 ? '#5f8a52' : '#7aa052', 0.3);
  // The gilded pavilion stands at the water's edge.
  k.use('stone', '#a59d92').stack([[rect(2, 1.7), -0.1], [rect(1.96, 1.66), 0.14]], 0, -0.25);
  const y = 0.14;
  k.use('lattice', '#6a4a36').block(0, y, -0.25, 1.24, 0.36, 0.94);
  k.use('wood', '#6a4a36');
  for (let i = 0; i <= 5; i += 1) for (const side of [-1, 1]) k.round((i / 5 - 0.5) * 1.42, y, -0.25 + side * 0.56, 0.018, 0.02, 0.42, 7);
  for (let i = 1; i < 4; i += 1) for (const side of [-1, 1]) k.round(side * 0.71, y, -0.25 + (i / 4 - 0.5) * 1.12, 0.018, 0.02, 0.42, 7);
  k.block(0, y + 0.01, -0.25, 1.56, 0.03, 1.26);
  const deck = rect(1.54, 1.24).map(([px, pz]): P2 => [px, pz - 0.25]);
  railing(k, [...deck, deck[0]], y + 0.03, 0.08, 0.13);
  k.block(0, y + 0.4, -0.25, 1.5, 0.04, 1.2);
  let level = hall(k, 0, -0.25, 1.4, 1.1, { look: 'gold', base: 0, y: y + 0.44, h: 0.37, floors: 1, eave: 0.24, ends: 'hip', roof: 0.4, ridge: 0.35 }) - 0.22;
  k.use('metal', '#e2ae42').block(0, level - 0.05, -0.25, 0.84, 0.36, 0.76);
  k.use('plain', '#4c3527');
  for (const [turn, half] of [[0, 0.38], [Math.PI / 2, 0.42], [Math.PI, 0.38], [-Math.PI / 2, 0.42]]) k.at(Math.sin(turn) * half, level + 0.03, -0.25 + Math.cos(turn) * half, turn, 1, (a) => { a.use('plain', '#4c3527').slab(arch(0.14, 0.19, 0, 0), 0.014).slab(arch(0.11, 0.17, 0.23, 0.01), 0.014).slab(arch(0.11, 0.17, -0.23, 0.01), 0.014); });
  k.use('metal', '#e2ae42');
  const upper = rect(1.02, 0.94).map(([px, pz]): P2 => [px, pz - 0.25]);
  railing(k, [...upper, upper[0]], level, 0.075, 0.12);
  level += 0.31;
  k.swept(0, level, -0.25, 1.3, 0.42, 1.2, { ends: 'hip', ridge: 0, tile: '#75604c', stuff: 'thatch', under: '#d5a03a', ridgeTone: '#5a4838', horns: TONE.gold, sweep: 0.13, sag: 0.8 });
  // A phoenix at the very top.
  k.use('metal', '#f0c052').lathe(0, -0.25, [[0.03, level + 0.55], [0.012, level + 0.6], [0.035, level + 0.66], [0, level + 0.74]], 8);
  for (const side of [-1, 1]) k.beam(vec(0, level + 0.67, -0.25), vec(side * 0.11, level + 0.79, -0.27), 0.012, 0.05);
  k.beam(vec(0, level + 0.67, -0.25), vec(0, level + 0.8, -0.38), 0.012, 0.05);
  for (const [x, z, r] of [[-1.05, 0.95, 0.26], [0.95, 1, 0.22], [0.25, 1.28, 0.17]]) { rockAt(k, x, z, r, 0.02); k.use('leaves', '#86a75c').ball(x, 0.08, z, r * 0.95, 0.09, r * 0.8, 10); cloudPine(k, x, z, r * 1.9, 0.12, x > 0 ? -1 : 1); }
  for (const [x, z] of [[-0.45, 0.8], [0.62, 0.68], [-1.4, 0.35], [1.42, 0.28]]) rockAt(k, x, z, 0.09, 0.02);
};

export const kiyomizu: Builder = (k) => {
  const [w, d] = [4.2, 3.4];
  const height = (x: number, z: number) => (0.24 + 1.08 / (1 + Math.exp((z - 0.05) * 5.5))) * slopeOff(x, z, w, d) ** 0.55 - 0.1;
  hill(k, 0, 0, w, d, height, '#87a263', 'leaves', 24);
  // The stage: a lattice of pillars, taller than a house, without a nail.
  const [level, front] = [1.22, 0.94];
  k.use('wood', '#8a5f42');
  for (let i = 0; i < 8; i += 1) {
    for (let j = 0; j < 4; j += 1) k.round((i / 7 - 0.5) * 2, Math.max(0, height((i / 7 - 0.5) * 2, front - j * 0.24)) - 0.06, front - j * 0.24, 0.026, 0.03, level - Math.max(0, height((i / 7 - 0.5) * 2, front - j * 0.24)) + 0.06, 7);
    k.block((i / 7 - 0.5) * 2, 0.95, front - 0.36, 0.028, 0.045, 0.78).block((i / 7 - 0.5) * 2, 0.62, front - 0.3, 0.028, 0.045, 0.66);
  }
  for (const y of [0.32, 0.55, 0.78, 1.02]) for (let j = 0; j < 2; j += 1) k.block(0, y, front - j * 0.24, 2.14, 0.045, 0.03);
  k.use('wood', '#b08a63').block(0, level, 0.52, 2.3, 0.05, 1.02);
  k.use('wood', '#8a5f42');
  railing(k, [[-1.13, 0.1], [-1.13, 1.01], [1.13, 1.01], [1.13, 0.1]], level + 0.05, 0.11, 0.12);
  hall(k, 0, -0.32, 1.9, 1, { look: { ...LOOKS.jp, tile: '#75604c', stuff: 'thatch', ridge: '#4f4136' }, base: 0, y: level + 0.03, h: 0.46, roof: 0.78, eave: 0.3, ends: 'hip', ridge: 0.95, steps: false });
  hall(k, -1.12, 0.32, 0.52, 0.62, { look: { ...LOOKS.jp, tile: '#75604c', stuff: 'thatch' }, base: 0, y: level + 0.03, h: 0.32, walls: 'open', roof: 0.28, eave: 0.14, steps: false });
  people(k, 9, 0.25, 0.72, 1.7, 0.42, level + 0.05);
  pagoda(k, 1.5, -0.62, { look: 'shrine', sides: 4, r: 0.36, floors: 3, h: 0.27, shrink: 0.9, eave: 0.2, roof: 0.12, base: 0.08, y: height(1.5, -0.62), spire: 'rings' });
  for (const [x, z, h, tone] of [[-1.55, 0.35, 0.72, '#d06a3c'], [-1.35, 1, 0.62, '#e08b45'], [1.42, 0.62, 0.66, '#d9723f'], [0.95, 1.32, 0.5, TONE.blossom], [-0.75, 1.32, 0.52, '#c9552f'], [-1.6, -0.5, 0.7, '#6f9a55'], [0.1, 1.42, 0.44, '#e39a4c'], [1.75, 0.05, 0.6, '#7ba55a'], [-0.95, -1.15, 0.72, '#5f8a52'], [0.35, -1.25, 0.7, '#76a05a'], [1.15, -1.2, 0.62, '#5f8a52']] as const) tree(k, x, z, h, tone, Math.max(0, height(x, z)) - 0.02);
};

/** Shrine gates one behind the other up the hill. */
export const inari: Builder = (k) => {
  const [w, d] = [3.9, 3.7];
  const height = (x: number, z: number) => (0.12 + 0.95 / (1 + Math.exp((z + 0.25) * 2.6))) * slopeOff(x, z, w, d) ** 0.6 - 0.1;
  hill(k, 0, 0, w, d, height, '#6f9455', 'leaves', 22);
  const path = (t: number): [number, number] => [Math.sin(t * 4.4) * 0.52 * t + 0.05, mix(1.15, -1.35, t)];
  k.use('stone', '#bdb4a6');
  for (let i = 0; i < 34; i += 1) { const [x, z] = path(i / 33); const y = Math.max(0.03, height(x, z)); k.block(x, y - 0.1, z, 0.46, 0.13, 0.09, Math.sin(i * 0.13) * 0.3); }
  for (let i = 0; i < 17; i += 1) {
    const t = 0.1 + (i / 16) * 0.88;
    const [x, z] = path(t);
    const [ahead] = path(t + 0.02);
    torii(k, x, z, 0.52, 0.64, { y: Math.max(0.02, height(x, z)), turn: Math.atan2(ahead - x, -0.05) + Math.PI, tone: '#dc4a2c', plaque: i === 0 });
  }
  torii(k, 0.05, 1.42, 1.15, 1.12, { y: 0, tone: '#dc4a2c' });
  k.use('stone', '#c9c1b4').block(-0.62, 0, 1.3, 0.24, 0.24, 0.24).block(0.72, 0, 1.3, 0.24, 0.24, 0.24);
  k.use('stone', '#efe9dc').at(-0.62, 0.24, 1.3, 0.35, 0.36, fox).at(0.72, 0.24, 1.3, -0.35, 0.36, fox);
  k.use('plain', '#d6402c').ball(-0.6, 0.45, 1.36, 0.045, 0.026, 0.045, 8).ball(0.7, 0.45, 1.36, 0.045, 0.026, 0.045, 8);
  hall(k, -1.12, 0.28, 0.78, 0.62, { look: 'shrine', h: 0.32, base: 0.1, roof: 0.42, eave: 0.18, y: Math.max(0, height(-1.12, 0.4)) });
  for (const [x, z, h] of [[-1.35, -0.5, 0.9], [-0.95, -1, 0.95], [1, 0.4, 0.85], [1.4, -0.1, 0.9], [1.12, -0.75, 1], [-0.45, -1.35, 0.8], [0.75, -1.3, 0.85], [-1.5, 0.85, 0.55], [1.45, 0.95, 0.6], [-0.55, 0.15, 0.62], [-0.6, -0.55, 0.8]]) tree(k, x, z, h, h > 0.8 ? '#4f7d4a' : '#6f9d55', Math.max(0, height(x, z)) - 0.02);
  for (const side of [-1, 1]) stoneLantern(k, 0.05 + side * 0.36, 1.12, 0.32, 0.02);
  people(k, 4, 0.05, 1.28, 0.5, 0.3, 0.04);
};

/** A townhouse of old Kyoto: lattice below, plaster above, a curtain at the door. */
export const machiya = (k: Kit, x: number, z: number, w: number, d: number, turn = 0, y = 0, cloth = '#3e5273', tall = 1) => k.at(x, y, z, turn, 1, (a) => {
  const f = d / 2;
  const [low, high] = [0.3, 0.26 * tall];
  a.use('wood', '#4d382c').block(0, -0.12, 0, w - 0.04, low + 0.12, d).use('lattice', '#5b4233').block(-w * 0.18, 0.03, f - 0.005, w * 0.5, low * 0.74, 0.03);
  a.use('lamp', '#ffd9a0').block(w * 0.28, 0.02, f - 0.012, w * 0.24, low * 0.76, 0.03).use('plain', cloth);
  for (let i = 0; i < 3; i += 1) a.block(w * 0.28 + (i - 1) * w * 0.08, low * 0.5, f + 0.012, w * 0.07, low * 0.34, 0.008);
  a.use('wood', '#3f2e25').block(0, 0, f + 0.005, 0.03, low, 0.03).block(-w * 0.47, 0, f + 0.005, 0.03, low, 0.03).block(w * 0.47, 0, f + 0.005, 0.03, low, 0.03);
  a.use('tile', '#586068').face([[-w / 2, low + 0.005, f + 0.17], [w / 2, low + 0.005, f + 0.17], [w / 2, low + 0.085, f - 0.02], [-w / 2, low + 0.085, f - 0.02]]).use('wood', '#4d382c').block(0, low - 0.012, f + 0.07, w, 0.018, 0.19);
  a.use('plain', '#efe5d2').block(0, low, -0.03, w - 0.05, high + 0.03, d - 0.06).use('lattice', '#5b4233').block(0, low + high * 0.36, f - 0.055, w * 0.74, high * 0.42, 0.02).use('wood', '#4d382c').block(0, low + high * 0.9, -0.03, w - 0.03, 0.025, d - 0.04);
  a.use('tile', '#586068').gable(0, low + high + 0.02, -0.03, w + 0.04, d * 0.36, d + 0.16, '#efe5d2').use('plain', '#474f56').block(0, low + high + d * 0.36 + 0.03, -0.03, w + 0.07, 0.035, 0.05);
  lantern(a, w * 0.46, low * 0.72, f + 0.09, 0.034, '#e8462f');
});

export const gion: Builder = (k) => {
  plot(k, rect(3.4, 3.5), '#cfc5b4', 0.03, 'stone');
  for (let i = 0; i < 4; i += 1) {
    machiya(k, -0.92, 1.22 - i * 0.68, 0.66, 0.8, Math.PI / 2, 0.02, ['#3e5273', '#a13f3a', '#5a7350', '#6b4a63'][i]);
    machiya(k, 0.92, 1.22 - i * 0.68, 0.66, 0.8, -Math.PI / 2, 0.02, ['#a13f3a', '#5a7350', '#3e5273', '#8a6a3a'][i]);
  }
  pagoda(k, 0, -1.22, { look: 'jp', sides: 4, r: 0.52, floors: 5, h: 0.38, shrink: 0.9, eave: 0.27, roof: 0.15, base: 0.1, spire: 'rings', y: 0.02 });
  for (const [x, z] of [[-0.62, -1.25], [0.72, -1.35], [-1.35, -1.35]]) tree(k, x, z, 0.66, TONE.blossom, 0.02);
  for (let i = 0; i < 3; i += 1) stoneLantern(k, (i % 2 ? 1 : -1) * 0.36, 1.35 - i * 0.8, 0.26, 0.02);
  people(k, 11, 0, 0.35, 0.6, 2.3, 0.03);
  k.use('plain', '#c8433b').lean(0.12, 0.2, 0.8, [0.1, 0, 0.1], 1, (u) => u.canopy(0, 0, 0, 14, 0.12, 0.05, 0, { stuff: 'plain', tile: '#c8433b', under: '#8a3a30' }));
};
export const yasaka: Builder = (k) => {
  plot(k, rect(2.9, 2.9), '#cfc5b4', 0.03, 'stone');
  pagoda(k, 0, -0.45, { look: 'jp', sides: 4, r: 0.68, floors: 5, h: 0.46, shrink: 0.9, eave: 0.32, roof: 0.18, base: 0.14, spire: 'rings', y: 0.02 });
  k.use('plain', '#efe5d2').block(-0.92, 0, 0.42, 0.95, 0.26, 0.07).block(0.92, 0, 0.42, 0.95, 0.26, 0.07).use('tile', '#586068').gable(-0.92, 0.26, 0.42, 0.98, 0.07, 0.18).gable(0.92, 0.26, 0.42, 0.98, 0.07, 0.18);
  hall(k, 0, 0.42, 0.72, 0.24, { look: 'jp', h: 0.34, base: 0, walls: 'open', roof: 0.2, eave: 0.12, ends: 'gable', steps: false });
  machiya(k, -0.98, 1.05, 0.72, 0.72, Math.PI / 2, 0.02, '#a13f3a');
  machiya(k, 0.98, 1.05, 0.72, 0.72, -Math.PI / 2, 0.02);
  for (const [x, z] of [[-1.12, -0.35], [1.12, -0.25], [1.05, -1.1], [-1.05, -1.12]]) tree(k, x, z, 0.68, x > 0 ? TONE.blossom : '#6f9d55', 0.02);
  people(k, 7, 0, 1, 0.8, 0.8, 0.03);
};
export const toji: Builder = (k) => {
  plot(k, rect(3.1, 2.8), '#d6cab3', 0.03);
  pagoda(k, 0.7, -0.35, { look: { ...LOOKS.jp, pillar: '#7a4a33' }, sides: 4, r: 0.6, floors: 5, h: 0.44, shrink: 0.92, eave: 0.32, roof: 0.17, base: 0.14, spire: 'rings', y: 0.02 });
  hall(k, -0.78, 0.05, 1.15, 0.85, { look: 'jp', floors: 2, h: 0.4, base: 0.14, eave: 0.26, y: 0.02 });
  pond(k, 0.75, 0.92, 1.35, 0.62);
  for (const [x, z] of [[-1.3, 0.95], [0, 1.05], [1.38, 0.35]]) tree(k, x, z, 0.62, TONE.blossom, 0.02);
  cloudPine(k, 0.05, -1.05, 0.62);
};
export const japanPagoda = toji;

export const ginkaku: Builder = (k) => {
  hill(k, 0.2, -1.05, 3.3, 1.7, (x, z) => 0.55 * slopeOff(x, z, 3.3, 1.7) - 0.1, '#7f9f5c');
  plot(k, ring(26, 1.65, 0, 0.86), '#e4dccb', 0.04);
  pond(k, 0.75, 0.5, 1.3, 1);
  k.at(0, 0.04, 0, 0.12, 1, (a) => {
    hall(a, -0.15, -0.25, 1.05, 0.9, { look: { ...LOOKS.jp, tile: '#6d5b4a', stuff: 'thatch' }, floors: 2, h: 0.4, shrink: 0.74, base: 0.08, eave: 0.28, ends: 'hip', ridge: 0, roof: 0.42 });
  });
  // The raked cone of sand, and lines in the gravel.
  k.use('ground', '#f0e9da').round(-0.95, 0.04, 0.72, 0.1, 0.3, 0.28, 22);
  for (let i = 0; i < 5; i += 1) k.block(-0.35, 0.04, 0.85 + i * 0.09, 1.05, 0.014, 0.035);
  for (const [x, z] of [[1.35, -0.2], [0.35, 1.18], [-1.3, 0]]) cloudPine(k, x, z, 0.6, 0.04, x > 0 ? -1 : 1);
  for (let i = 0; i < 8; i += 1) tree(k, -1.1 + i * 0.36, -1.15 + (i % 2) * 0.22, 0.6, i % 3 ? '#5f8a52' : '#c9693f', 0.3);
  rockAt(k, 0.72, 0.5, 0.12, 0.05);
};

export const bambooGrove: Builder = (k) => {
  plot(k, ring(26, 1.7, 0, 0.94), '#8fa560', 0.03);
  const path = (t: number) => Math.sin(t * 2.6) * 0.42;
  k.use('ground', '#d9cbae').sheet(1, 16, (s, t) => [path(t) + (s - 0.5) * 0.52, 0.045, mix(1.5, -1.5, t)]);
  k.use('wood', '#a88a55');
  for (const side of [-1, 1]) for (let i = 0; i < 26; i += 1) { const t = i / 25; k.block(path(t) + side * 0.31, 0.02, mix(1.45, -1.45, t), 0.03, 0.2, 0.05); }
  for (let i = 0; i < 74; i += 1) {
    const side = i % 2 ? 1 : -1;
    const t = ((i * 0.618) % 1);
    const [x, z] = [path(t) + side * (0.42 + ((i * 0.37) % 1) * 0.92), mix(1.35, -1.4, t)];
    if (Math.hypot(x / 1.6, z / 1.55) < 1) bambooStalk(k, x, z, 1.55 + ((i * 7) % 5) * 0.16, 0.02);
  }
  people(k, 5, 0.1, 0.4, 0.24, 1.8, 0.05);
  stoneLantern(k, 0.02, 1.42, 0.3, 0.03);
};

/** A great shrine in the woods. */
export const shrine: Builder = (k) => {
  plot(k, ring(30, 1.85, 0, 0.98), '#93a76a', 0.03);
  k.use('ground', '#ded3bd').block(0, 0, 0.62, 0.55, 0.04, 2.2).block(0, 0, -0.35, 1.9, 0.04, 1.2);
  torii(k, 0, 1.28, 1.2, 1.25, { tone: '#8a6148', y: 0.03 });
  hall(k, 0, -0.55, 1.45, 0.8, { look: { ...LOOKS.jp, tile: '#6f9b8a', ridge: '#b99a58', horns: TONE.gold }, h: 0.42, base: 0.14, roof: 0.56, eave: 0.3, y: 0.04 });
  for (const side of [-1, 1]) { hall(k, side * 1.12, -0.2, 0.5, 0.42, { look: { ...LOOKS.jp, tile: '#6f9b8a' }, h: 0.28, base: 0.06, eave: 0.14, y: 0.04, turn: side * -0.4, steps: false }); stoneLantern(k, side * 0.36, 0.66, 0.36, 0.03); }
  for (const [x, z, h] of [[-1.25, 0.5, 1], [1.25, 0.55, 0.95], [-0.85, 1.12, 0.8], [0.95, 1.1, 0.85], [-1.35, -0.85, 0.95], [1.3, -0.95, 1], [-0.6, -1.4, 0.9], [0.55, -1.42, 0.95], [-1.5, -0.1, 0.8]]) tree(k, x, z, h, h > 0.9 ? '#4d7a48' : '#658f50', 0.02);
  people(k, 7, 0, 0.75, 0.42, 1.2, 0.04);
};
/** Itsukushima and shrines like it, by the lake or the sea. */
export const redShrine: Builder = (k) => {
  plot(k, ring(30, 1.85, 0, 0.98), '#a9b783', 0.03);
  k.use('ground', '#ded3bd').block(0, 0, 0.5, 0.5, 0.04, 2.3);
  torii(k, 0, 1.38, 1.1, 1.05, { y: 0.03 });
  hall(k, 0, 0.42, 0.95, 0.5, { look: 'shrine', floors: 2, h: 0.36, base: 0.08, walls: 'open', eave: 0.18, y: 0.04, steps: false });
  hall(k, 0, -0.75, 1.5, 0.72, { look: 'shrine', h: 0.36, base: 0.12, roof: 0.5, eave: 0.26, y: 0.04 });
  for (const side of [-1, 1]) {
    k.use('wood', '#d6472b');
    for (let i = 0; i < 6; i += 1) k.round(side * 1.05, 0.04, 0.35 - i * 0.2, 0.018, 0.018, 0.34, 6);
    k.use('thatch', '#6e5a48').at(side * 1.05, 0.38, -0.15, Math.PI / 2, 1, (g) => g.gable(0, 0, 0, 1.2, 0.13, 0.32));
    for (let i = 0; i < 4; i += 1) stoneLantern(k, side * 0.36, 1.05 - i * 0.32, 0.26, 0.03);
  }
  for (const [x, z, h] of [[-1.35, 0.75, 0.85], [1.38, 0.7, 0.8], [-1.4, -0.7, 0.95], [1.4, -0.75, 0.9], [0.65, -1.45, 0.8], [-0.65, -1.45, 0.85]]) tree(k, x, z, h, '#5d8a4d', 0.02);
  people(k, 6, 0, 0.95, 0.4, 0.7, 0.04);
};

/** Senso-ji: the gate with its great lantern, stalls, the hall and the pagoda. */
export const sensoji: Builder = (k) => {
  plot(k, rect(3.1, 3.7), '#d3c9b7', 0.03, 'stone');
  hall(k, 0, 1.3, 1.25, 0.4, { look: { ...LOOKS.shrine, tile: '#5a626a', ridge: '#474e55', stuff: 'tile' }, h: 0.52, base: 0.05, walls: 'open', bays: 3, roof: 0.36, eave: 0.2, steps: false, y: 0.02 });
  k.use('lamp', '#d8362a').lathe(0, 1.3, [[0.1, 0.2], [0.19, 0.25], [0.21, 0.37], [0.19, 0.49], [0.1, 0.54]], 16).use('plain', '#201d1f').round(0, 0.17, 1.3, 0.11, 0.11, 0.04, 14).round(0, 0.54, 1.3, 0.11, 0.11, 0.04, 14);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 4; i += 1) stall(k, side * 0.58, 0.88 - i * 0.32, ['#d8483a', '#3d6f94', '#d99a35', '#4f8a5f'][i], [FRUIT[i], FRUIT[(i + 2) % 6], FRUIT[(i + 4) % 6]], side * -Math.PI / 2, 0.29);
    tree(k, side * 1.25, 0.65, 0.6, side > 0 ? TONE.blossom : '#6f9d55', 0.02);
  }
  hall(k, -0.15, -0.95, 1.65, 1.05, { look: { ...LOOKS.shrine, tile: '#5a626a', ridge: '#474e55', stuff: 'tile', horns: TONE.gold }, h: 0.46, base: 0.2, roof: 0.85, eave: 0.3, y: 0.02 });
  pagoda(k, 1.18, -0.35, { look: { ...LOOKS.shrine, tile: '#5a626a', ridge: '#474e55', stuff: 'tile' }, sides: 4, r: 0.4, floors: 5, h: 0.32, shrink: 0.92, eave: 0.2, roof: 0.12, base: 0.1, spire: 'rings', y: 0.02 });
  people(k, 14, 0, 0.5, 0.6, 1.6, 0.03);
};
/** Todai-ji: the great hall of Nara, its Buddha behind the open doors, deer on the grass. */
export const todaiji: Builder = (k) => {
  plot(k, ring(32, 2.05, 0, 0.92), '#a3b677', 0.03);
  k.use('ground', '#ddd2bb').block(0, 0, 0.9, 0.5, 0.04, 1.5);
  hall(k, 0, -0.45, 2.15, 1.25, { look: { ...LOOKS.jp, horns: TONE.gold }, floors: 2, h: 0.62, shrink: 0.76, base: 0.16, bays: 7, eave: 0.34, roof: 0.68, y: 0.03 });
  k.use('metal', '#a37b3c').at(0, 0.36, 0.2, 0, 0.42, sittingBuddha);
  k.use('metal', '#8a7244').lathe(0, 0.72, [[0.1, 0.03], [0.05, 0.12], [0.04, 0.24], [0.1, 0.3], [0.1, 0.42], [0.14, 0.46], [0, 0.56]], 8);
  for (const [x, z, t] of [[-1.1, 0.95, 0.6], [-0.75, 1.3, 2.2], [1.05, 1.05, -0.8], [1.35, 0.62, 1.4], [0.55, 1.42, -2]]) k.use('plain', '#b98556').at(x, 0.03, z, t, 0.21, deer);
  for (const [x, z, tone] of [[-1.6, 0.35, TONE.blossom], [1.65, 0.1, '#6f9d55'], [-1.45, -1, '#5d8a4d'], [1.5, -1.05, TONE.blossom], [-1.3, 1.12, '#7ba55a']] as const) tree(k, x, z, 0.72, tone, 0.02);
  people(k, 6, 0, 1.05, 0.5, 0.8, 0.04);
};
export const deerPark: Builder = (k) => {
  plot(k, ring(32, 1.9, 0, 0.94), '#a3b677', 0.03);
  pond(k, 0.6, 0.55, 1.5, 0.95);
  pagoda(k, -0.75, -0.75, { look: 'jp', sides: 4, r: 0.42, floors: 5, h: 0.34, shrink: 0.9, eave: 0.24, roof: 0.13, base: 0.1, spire: 'rings', y: 0.02 });
  hall(k, 0.7, 0.48, 0.42, 0.42, { look: { ...LOOKS.jp, tile: '#75604c', stuff: 'thatch' }, h: 0.28, base: 0.08, walls: 'open', roof: 0.26, eave: 0.14, ridge: 0, ends: 'hip', steps: false, y: 0.03 });
  k.use('wood', '#8a5f42').block(0.2, 0.09, 0.5, 0.62, 0.02, 0.13);
  for (const [x, z, t, s] of [[-0.75, 0.75, 0.6, 0.3], [-0.35, 1.12, 2.4, 0.28], [-1.2, 0.35, -0.8, 0.27], [0.1, -0.55, 1.4, 0.3], [0.9, -0.85, -2, 0.27], [-0.95, 1.05, 1.2, 0.2]]) k.use('plain', '#b98556').at(x, 0.03, z, t, s, deer);
  for (const [x, z, tone] of [[-1.45, 0, TONE.blossom], [1.45, -0.3, '#6f9d55'], [0.3, -1.35, TONE.blossom], [1.2, -1.1, '#5d8a4d'], [1.5, 0.85, '#7ba55a'], [-0.2, 1.5, TONE.blossom], [-1.45, -0.9, '#5d8a4d']] as const) tree(k, x, z, 0.76, tone, 0.02);
};

/** The canal at Dotonbori: signs, lanterns, the bridge and a crab. */
export const dotonbori: Builder = (k) => {
  plot(k, rect(3.9, 2.9), '#c9bfb4', 0.05, 'stone');
  k.use('water', '#47798c').block(0, 0.02, 0.42, 3.92, 0.045, 0.62).use('stone', '#a8a096').block(0, 0, 0.09, 3.9, 0.11, 0.05).block(0, 0, 0.75, 3.9, 0.11, 0.05);
  const row: [x: number, w: number, h: number, tone: string][] = [[-1.6, 0.6, 1.65, '#d8d2ca'], [-0.98, 0.6, 2.25, '#b9c2c9'], [-0.3, 0.72, 1.85, '#e3dbd0'], [0.42, 0.68, 2.5, '#c7ccd2'], [1.08, 0.58, 1.75, '#d9cfc6'], [1.62, 0.46, 2.1, '#bcc4c8']];
  row.forEach(([x, w, h, tone], i) => {
    k.use('windows', tone).block(x, 0, -0.55, w - 0.03, h, 0.9).use('plain', '#e8e2d8').block(x, h, -0.55, w + 0.01, 0.045, 0.94);
    k.use('metal', '#9aa1a6').block(x - w * 0.2, h + 0.04, -0.7, 0.14, 0.1, 0.16).round(x + w * 0.22, h + 0.04, -0.75, 0.07, 0.07, 0.16, 10).round(x + w * 0.1, h, -0.4, 0.006, 0.008, 0.34, 5);
    k.use('lamp', '#ffe0a6').block(x, 0.05, -0.095, w * 0.82, 0.2, 0.03);
    sign(k, x + w * (i % 2 ? 0.36 : -0.36), 0.36 + (i % 3) * 0.1, -0.05, 0.12, h * 0.5, ['#e23d5e', '#f2a51f', '#2f9ad0', '#e7472e', '#8a4fc2', '#22a884'][i]);
  });
  sign(k, -0.98, 1.35, -0.08, 0.5, 0.66, '#f4a21c');
  sign(k, 1.08, 0.95, -0.08, 0.44, 0.5, '#d9304f');
  sign(k, 0.42, 0.42, -0.08, 0.36, 0.3, '#27a6d8');
  // The runner with his arms in the air.
  k.at(0.42, 0.92, -0.08, 0, 1, (b) => {
    b.use('metal', '#3a3d44').block(0, 0, 0, 0.6, 1.24, 0.05).use('lamp', '#3f9be0').block(0, 0.03, 0.012, 0.54, 1.18, 0.045);
    b.use('lamp', '#f3f0e8').slab([[-0.045, 0.52], [-0.16, 0.42], [-0.13, 0.36], [-0.02, 0.42], [0.03, 0.22], [0.13, 0.12], [0.17, 0.17], [0.09, 0.26], [0.07, 0.5], [0.075, 0.72], [0.17, 1], [0.13, 1.02], [0.03, 0.82], [-0.03, 0.82], [-0.13, 1.02], [-0.17, 1], [-0.065, 0.72]], 0.075);
    b.use('lamp', '#f0c39d').ball(0, 0.92, 0.036, 0.055, 0.065, 0.02, 12).use('lamp', '#d8362a').block(0, 0.3, 0.035, 0.5, 0.03, 0.02);
  });
  // The crab above the door.
  k.at(-0.3, 0.72, -0.02, 0, 1, (c) => {
    c.use('plain', '#e2472f').lump(0, 0, 0.03, 0.22, 0.14, 0.09, 0.08, 3).lump(0, 0.05, 0.06, 0.15, 0.08, 0.07, 0.12, 5);
    for (const side of [-1, 1]) {
      for (let i = 0; i < 4; i += 1) c.tube([vec(side * 0.17, 0.04 - i * 0.045, 0.04), vec(side * (0.3 + i * 0.012), 0.12 - i * 0.075, 0.1), vec(side * (0.38 - i * 0.02), 0 - i * 0.075, 0.07)], (t) => mix(0.022, 0.007, t), 6);
      c.tube([vec(side * 0.15, 0.09, 0.05), vec(side * 0.27, 0.22, 0.1), vec(side * 0.21, 0.33, 0.12)], 0.026, 7).lump(side * 0.18, 0.37, 0.12, 0.055, 0.085, 0.04, 0.1, 1, 1).lump(side * 0.25, 0.36, 0.12, 0.026, 0.065, 0.03, 0.1, 1, 1);
      c.use('plain', '#f7f3ea').ball(side * 0.05, 0.15, 0.09, 0.024, 0.03, 0.022, 8).use('plain', '#e2472f');
    }
  });
  // An arched bridge, and boats with lanterns.
  k.use('stone', '#ded6c9').sheet(1, 14, (s, t) => [1.05 + (s - 0.5) * -0.42, 0.1 + 0.17 * Math.sin(t * Math.PI), mix(-0.02, 0.86, t)]).sheet(1, 14, (s, t) => [1.05 + (s - 0.5) * 0.42, 0.06 + 0.17 * Math.sin(t * Math.PI), mix(-0.02, 0.86, t)]);
  k.use('metal', '#4a4f55');
  for (const side of [-1, 1]) for (let i = 0; i <= 10; i += 1) { const t = i / 10; const z = mix(0, 0.84, t); const y = 0.1 + 0.17 * Math.sin(t * Math.PI); k.block(1.05 + side * 0.2, y, z, 0.014, 0.11, 0.014); if (i) k.beam(vec(1.05 + side * 0.2, 0.21 + 0.17 * Math.sin(((i - 1) / 10) * Math.PI), mix(0, 0.84, (i - 1) / 10)), vec(1.05 + side * 0.2, y + 0.11, z), 0.016); }
  k.at(-0.75, 0.07, 0.42, 0, 1, (b) => { b.use('wood', '#c04a38').stack([[[[-0.32, 0], [-0.22, -0.07], [0.22, -0.07], [0.36, 0], [0.22, 0.07], [-0.22, 0.07]], 0], [[[-0.36, 0], [-0.25, -0.1], [0.24, -0.1], [0.42, 0], [0.24, 0.1], [-0.25, 0.1]], 0.08]]).use('wood', '#f0e6d2').block(-0.02, 0.2, 0, 0.44, 0.02, 0.2); corners(0.2, 0.08, (x, z) => b.round(x, 0.07, z, 0.006, 0.006, 0.14, 5)); people(b, 5, 0, 0, 0.34, 0.08, 0.06); for (let i = 0; i < 4; i += 1) lantern(b, -0.17 + i * 0.12, 0.165, 0.1, 0.022, '#ff7a4a'); });
  // The near side is lower.
  for (let i = 0; i < 5; i += 1) {
    const x = -1.62 + i * 0.8;
    if (i === 3) continue;
    k.use('windows', ['#e6d6c2', '#cfd6d8', '#e9c9b8', '', '#d8d0c2'][i]).block(x, 0, 1.16, 0.7, 0.5 + (i % 2) * 0.22, 0.5).use('plain', '#efe9de').block(x, 0.5 + (i % 2) * 0.22, 1.16, 0.74, 0.04, 0.54);
    k.at(x, 0, 0.91, Math.PI, 1, (b) => { sign(b, 0, 0.26, 0.012, 0.56, 0.13, ['#e7472e', '#f2a51f', '#22a884', '', '#d9304f'][i]); });
  }
  lanternString(k, [-1.9, 0.62, 0.02], [0.3, 0.62, 0.02], 11);
  lanternString(k, [-1.9, 0.44, 0.8], [0.7, 0.44, 0.8], 13, '#ffb35c');
  people(k, 12, -0.3, -0.02, 2.6, 0.1, 0.06);
  people(k, 5, 1.05, 0.42, 0.24, 0.5, 0.26);
};

/** Two glass towers joined at the top by a garden in the air. */
export const umedaSky: Builder = (k) => {
  plot(k, rect(3, 2.3), '#c7ccb2', 0.04);
  k.use('stone', '#cfcac0').block(0, 0, 0, 2.5, 0.1, 1.45);
  for (const side of [-1, 1]) {
    k.use('glass', '#7fa9c4').block(side * 0.82, 0.1, 0, 0.72, 3.55, 0.82).use('metal', '#c3c9ce').block(side * 0.45, 0.1, 0, 0.035, 3.55, 0.3).block(side * 1.19, 0.1, 0, 0.035, 3.55, 0.3);
    corners(0.36, 0.41, (x, z) => k.block(side * 0.82 + x, 0.1, z, 0.045, 3.55, 0.045));
    for (let i = 1; i < 5; i += 1) k.block(side * 0.82, 0.1 + i * 0.7, 0, 0.75, 0.035, 0.85);
  }
  k.use('metal', '#c9ced2').lean(0, 3.68, 0, [-Math.PI / 2, 0, 0], 1, (a) => a.slab(rect(2.42, 0.98), 0.12, [ring(28, 0.36, 0)]).use('glass', '#86b0c8').at(0, 0, 0.15, 0, 1, (b) => b.slab(rect(2.3, 0.86), 0.2, [ring(28, 0.37, 0)])).use('metal', '#dde1e3').at(0, 0, 0.27, 0, 1, (b) => b.slab(rect(2.42, 0.98), 0.045, [ring(28, 0.4, 0)])));
  k.use('metal', '#aeb6bc').lean(0, 3.97, 0, [Math.PI / 2, 0, 0], 1, (a) => a.hoop(0, 0, 0, 0.42, 0.02));
  around(20, (x, z) => k.round(x * 0.44, 3.94, z * 0.44, 0.006, 0.006, 0.09, 4));
  // The escalators that cross the gap.
  for (const side of [-1, 1]) k.use('glass', '#a9c6d4').beam(vec(side * -0.48, 2.95, side * 0.13), vec(side * 0.3, 3.64, side * 0.13), 0.1);
  k.use('metal', '#c3c9ce').block(0, 2.9, 0, 0.95, 0.05, 0.38).block(0, 1.55, 0, 0.95, 0.05, 0.2);
  for (const [x, z] of [[-1.28, 0.95], [-0.8, 1], [0.82, 0.98], [1.28, 0.92], [0, 1.02], [-1.3, -0.92], [1.3, -0.92]]) tree(k, x, z, 0.42, '#6f9d55', 0.03);
  people(k, 6, 0, 0.6, 1.4, 0.3, 0.1);
};

/** The old tower of Shinsekai, over its street of signs. */
export const tsutenkaku: Builder = (k) => {
  plot(k, rect(2.9, 2.9), '#cbc2b6', 0.04, 'stone');
  k.use('plain', '#e6e0d6');
  k.at(0, 0.03, 0, 0, 1, (a) => { for (const turn of [0, Math.PI / 2]) a.at(0, 0, 0, turn, 1, (b) => b.slab(box(0, 0, 1.02, 0.86), 1.02, [arch(0.6, 0.66, 0, 0.004)])); });
  k.use('plain', '#d9d1c4').block(0, 0.86, 0, 1.1, 0.07, 1.1);
  const legs: [number, number][] = [[0.43, 0.93], [0.31, 1.5], [0.23, 2.1], [0.19, 2.66]];
  k.use('metal', '#b9bfc4');
  corners(1, 1, (sx, sz) => { for (let i = 1; i < legs.length; i += 1) k.beam(vec(sx * legs[i - 1][0], legs[i - 1][1], sz * legs[i - 1][0]), vec(sx * legs[i][0], legs[i][1], sz * legs[i][0]), 0.055); });
  for (let i = 0; i < 9; i += 1) {
    const at = (t: number) => { const n = Math.min(2, Math.floor(t * 3)); const f = t * 3 - n; return [mix(legs[n][0], legs[n + 1][0], f), mix(legs[n][1], legs[n + 1][1], f)]; };
    const [[a, y0], [b, y1]] = [at(i / 9), at((i + 1) / 9)];
    for (const [dx, dz, ox, oz] of [[1, 0, 0, 1], [1, 0, 0, -1], [0, 1, 1, 0], [0, 1, -1, 0]]) {
      k.beam(vec(-dx * a + ox * a, y0, -dz * a + oz * a), vec(dx * b + ox * b, y1, dz * b + oz * b), 0.022).beam(vec(dx * a + ox * a, y0, dz * a + oz * a), vec(-dx * b + ox * b, y1, -dz * b + oz * b), 0.022).block(ox * b, y1 - 0.01, oz * b, dx ? b * 2 : 0.026, 0.026, dz ? b * 2 : 0.026);
    }
  }
  sign(k, 0, 1.05, 0.42, 0.34, 1.35, '#e23d5e');
  k.use('plain', '#e9e4da').round(0, 2.6, 0, 0.44, 0.3, 0.16, 8).use('glass', '#6f97ad').round(0, 2.76, 0, 0.46, 0.44, 0.2, 8).use('plain', '#e9e4da').round(0, 2.96, 0, 0.48, 0.48, 0.05, 8).use('metal', TONE.gold).round(0, 3.01, 0, 0.3, 0.34, 0.14, 8).use('plain', '#e9e4da').round(0, 3.15, 0, 0.34, 0.34, 0.04, 8);
  k.use('lamp', '#7fd0e8').round(0, 3.19, 0, 0.18, 0.22, 0.16, 8).use('metal', '#c9ced2').round(0, 3.35, 0, 0.02, 0.06, 0.16, 8).round(0, 3.5, 0, 0.004, 0.012, 0.42, 6);
  for (const side of [-1, 1]) for (let i = 0; i < 3; i += 1) {
    const h = 0.55 + ((i * 3 + side + 1) % 3) * 0.16;
    k.use('windows', ['#e3cdb4', '#cfd6d8', '#e6bfae'][i]).block(side * 1.08, 0, 0.95 - i * 0.82, 0.6, h, 0.72).use('plain', '#efe9de').block(side * 1.08, h, 0.95 - i * 0.82, 0.64, 0.035, 0.76);
    sign(k, side * 0.77, 0.2, 0.95 - i * 0.82, 0.56, 0.24, ['#f2a51f', '#e7472e', '#2f9ad0'][(i + (side > 0 ? 1 : 0)) % 3], side * -Math.PI / 2);
    lantern(k, side * 0.7, 0.14, 1.2 - i * 0.82, 0.05, '#ff7a4a');
  }
  people(k, 10, 0, 0.95, 0.9, 0.7, 0.04);
};

/** Osaka's oldest shrine, with its steep red bridge. */
export const drumBridge: Builder = (k) => {
  plot(k, ring(30, 1.75, 0, 0.96), '#a9b783', 0.03);
  k.use('water', TONE.water).block(0, 0.015, 0.55, 3.1, 0.03, 0.72);
  const at = (t: number): P3 => [0, 0.05 + 0.62 * Math.sin(t * Math.PI), mix(1.18, -0.08, t)];
  k.use('wood', '#c98f6a').sheet(1, 18, (s, t) => { const [, y, z] = at(t); return [(s - 0.5) * 0.46, y, z]; });
  k.use('wood', '#d6472b').sheet(1, 18, (s, t) => { const [, y, z] = at(t); return [(0.5 - s) * 0.46, y - 0.05, z]; });
  for (const side of [-1, 1]) {
    k.tube(Array.from({ length: 19 }, (_, i) => { const [, y, z] = at(i / 18); return vec(side * 0.24, y + 0.16, z); }), 0.016, 6).tube(Array.from({ length: 19 }, (_, i) => { const [, y, z] = at(i / 18); return vec(side * 0.24, y - 0.02, z); }), 0.03, 6);
    for (let i = 0; i < 10; i += 1) { const [, y, z] = at((i + 0.5) / 10); k.round(side * 0.24, y, z, 0.013, 0.013, 0.17, 6); }
    for (const z of [0.38, 0.72]) k.round(side * 0.18, -0.05, z, 0.026, 0.026, 0.68, 8);
  }
  hall(k, -0.62, -0.72, 0.82, 0.6, { look: 'shrine', h: 0.34, base: 0.1, roof: 0.46, eave: 0.18, y: 0.03 });
  hall(k, 0.62, -0.72, 0.82, 0.6, { look: 'shrine', h: 0.34, base: 0.1, roof: 0.46, eave: 0.18, y: 0.03 });
  torii(k, 0, 1.42, 0.8, 0.78, { tone: '#b7aea0', stuff: 'stone', y: 0.02 });
  for (const [x, z] of [[-1.3, 0.05], [1.32, 0.02], [-1.15, 1.12], [1.12, 1.15], [0, -1.35]]) tree(k, x, z, 0.7, x > 0 ? '#5d8a4d' : TONE.blossom, 0.02);
  for (const side of [-1, 1]) stoneLantern(k, side * 0.5, 1.2, 0.32, 0.03);
};
/** A stage in the shape of a roaring lion. */
export const lionShrine: Builder = (k) => {
  plot(k, ring(28, 1.55, 0), '#d6cab3', 0.03);
  k.use('stone', '#b9b2a7').block(0, 0, -0.28, 1.7, 0.16, 1.4).at(0, 0.16, -0.25, 0, 1.18, lionHead);
  stairs(k, 0, 0.42, 0.7, 0.16, 0.24, 0, '#c9c1b4');
  hall(k, 1.05, 0.55, 0.5, 0.42, { look: 'jp', h: 0.3, base: 0.08, eave: 0.14, turn: -0.5, y: 0.03 });
  torii(k, 0, 1.25, 0.85, 0.82, { tone: '#b7aea0', stuff: 'stone', y: 0.02 });
  for (const [x, z] of [[-1.15, 0.35], [-0.95, -0.95], [1.15, -0.6]]) tree(k, x, z, 0.72, TONE.blossom, 0.02);
  people(k, 5, 0, 0.9, 0.9, 0.4, 0.03);
};
/** Hot springs, inns and quiet gardens. */
export const zenGarden: Builder = (k) => {
  plot(k, rect(3, 2.5), '#a9b783', 0.03);
  k.use('ground', '#ebe4d6').block(0, 0, 0.42, 2.5, 0.05, 1.2);
  for (let i = 0; i < 12; i += 1) k.block(0, 0.05, -0.08 + i * 0.09, 2.36, 0.012, 0.03);
  for (const [x, z, r] of [[-0.7, 0.35, 0.17], [0.15, 0.62, 0.13], [0.8, 0.25, 0.2]]) { k.use('leaves', '#86a75c').ball(x, 0.05, z, r * 1.6, 0.045, r * 1.4, 14); rockAt(k, x, z, r, 0.05); }
  hall(k, 0, -0.68, 2, 0.7, { look: 'jp', h: 0.34, base: 0.1, roof: 0.44, eave: 0.24, steps: false, y: 0.03 });
  for (const [x, z] of [[-1.3, 0.95], [1.3, 0.92], [1.28, -0.95]]) cloudPine(k, x, z, 0.7, 0.03, x > 0 ? -1 : 1);
  tree(k, -1.3, -0.85, 0.75, '#cf6a3d', 0.02);
  stoneLantern(k, 1.1, 0.72, 0.34, 0.03);
  bush(k, -1.05, 1.02, 0.15);
};
